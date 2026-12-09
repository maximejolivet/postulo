<?php

declare(strict_types=1);

namespace App\Recruitment\Controller;

use App\Company\Entity\Company;
use App\Company\Entity\JobOffer;
use App\Company\Repository\CompanyRepository;
use App\Company\Repository\ContactRepository;
use App\Company\Repository\JobOfferRepository;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\PipelineStage;
use App\Recruitment\Entity\StageHistory;
use App\Recruitment\Enum\ClosingReason;
use App\Recruitment\Enum\Channel;
use App\Recruitment\Enum\Origin;
use App\Recruitment\Enum\Priority;
use App\Recruitment\Enum\RecruitmentMode;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Repository\PipelineStageRepository;
use App\Recruitment\Repository\StageHistoryRepository;
use App\Recruitment\Search\ApplicationIndexer;
use App\Recruitment\Search\ApplicationSearchIndex;
use App\Recruitment\Service\ApplicationPipeline;
use App\Shared\Api\Clock;
use App\Task\Repository\TaskRepository;
use App\Shared\Api\ApiInput;
use App\Shared\Api\DomainRuleViolation;
use App\Shared\Api\Page;
use App\Shared\Api\Text;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraints as Assert;
use App\Shared\Api\Scalar;

/**
 * Candidatures (UC-05, UC-06, UC-11, UC-13). Une seule étape courante, historisée (BR-15, BR-16).
 */
final class ApplicationController extends AbstractController
{
    private const SEARCH_LIMIT = 1000;
    /** Nombre maximal de candidatures dans une action groupée. */
    private const BULK_LIMIT = 200;
    /** Position de l'étape « Candidature envoyée » dans le pipeline initial (CLAUDE.md). */
    private const STAGE_POSITION_SENT = 2;

    public function __construct(
        private readonly ApplicationRepository $applications,
        private readonly StageHistoryRepository $history,
        private readonly PipelineStageRepository $stages,
        private readonly CompanyRepository $companies,
        private readonly ContactRepository $contacts,
        private readonly JobOfferRepository $offers,
        private readonly ApplicationPipeline $pipeline,
        private readonly ApplicationIndexer $indexer,
        private readonly ApplicationSearchIndex $searchIndex,
        private readonly EntityManagerInterface $entityManager,
        private readonly ApiInput $input,
        private readonly TaskRepository $tasks,
        private readonly \App\Document\Repository\DocumentRepository $documents,
        private readonly \App\Document\Service\DocumentStorage $documentStorage,
    ) {
    }

    #[Route('/api/applications', name: 'api_applications_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $page = max(1, $request->query->getInt('page', 1));
        $perPage = Page::normalizePerPage($request->query->getInt('perPage', 25));
        $ids = $this->searchIds($user, $request->query->getString('q'));
        $stage = $request->query->has('stageId') ? $this->ownedStage($request->query->getString('stageId')) : null;
        $archived = $request->query->has('archived') ? $request->query->getBoolean('archived') : null;
        $closed = $request->query->has('closed') ? $request->query->getBoolean('closed') : null;

        [$items, $total] = $this->applications->paginate($user, $ids, $stage, $archived, $closed, $page, $perPage);

        $followUps = $this->followUpIds($user);

        return $this->json((new Page(array_map(fn (Application $a) => $this->serializeSummary($a, $followUps), $items), $total, $page, $perPage))->toArray());
    }

    /** Tableau Kanban : colonnes des étapes actives, cartes non archivées, dans l'ordre (UC-06). */
    #[Route('/api/applications/board', name: 'api_applications_board', methods: ['GET'])]
    public function board(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $ids = $this->searchIds($user, $request->query->getString('q'));
        $cards = $this->applications->findBoardForOwner($user, $ids);
        $followUps = $this->followUpIds($user);

        $columns = [];
        foreach ($this->stages->findActiveForOwner($user) as $stage) {
            $columns[(string) $stage->getId()] = [
                'id' => $stage->getId(),
                'label' => $stage->getLabel(),
                'category' => $stage->getCategory()->value,
                'applications' => [],
            ];
        }
        foreach ($cards as $card) {
            $key = (string) $card->getStage()->getId();
            if (isset($columns[$key])) {
                $columns[$key]['applications'][] = $this->serializeSummary($card, $followUps);
            }
        }

        return $this->json(['columns' => array_values($columns)]);
    }

    #[Route('/api/applications', name: 'api_applications_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $data = $this->input->validate($this->input->body($request), $this->createConstraints());

        $company = $this->ownedCompany(Scalar::string($data['companyId']));
        $stage = $this->ownedStage(Scalar::string($data['stageId']));
        $offer = isset($data['jobOfferId']) ? $this->ownedOffer(Scalar::string($data['jobOfferId'])) : null;
        $origin = Origin::from(Scalar::string($data['origin']));
        $this->assertOfferLinked($offer, $origin);
        $title = Text::nullIfBlank($data['title'] ?? null) ?? $offer?->getTitle();
        if (null === $title) {
            throw new DomainRuleViolation('L\'intitulé est obligatoire lorsqu\'il n\'y a pas d\'offre liée.');
        }
        $now = $this->now();

        $application = new Application(
            $user,
            $company,
            $title,
            $origin,
            Channel::from(Scalar::string($data['channel'])),
            RecruitmentMode::from(Scalar::string($data['recruitmentMode'])),
            $stage,
            $now,
        );
        $this->applyFields($application, $data, $offer, $now);
        $application->setKanbanPosition(\count($this->applications->findBoardColumn($stage)));

        $this->entityManager->wrapInTransaction(function () use ($application, $stage, $user, $now, $data): void {
            $application->changeStage($stage, $this->closingReason($data), $now);
            $this->entityManager->persist($application);
            $this->entityManager->persist(new StageHistory($application, null, $stage, $user, $now));
            $this->entityManager->flush();
        });
        $this->indexer->reindex($application);

        $payload = $this->serializeDetail($application);
        // BR-11 : doublons potentiels signalés, sans blocage.
        $payload['possibleDuplicateIds'] = array_map(
            static fn (Application $other): string => (string) $other->getId(),
            $this->applications->findPossibleDuplicates($user, $company, $title, $application),
        );

        return $this->json($payload, Response::HTTP_CREATED);
    }

    #[Route('/api/applications/{id}', name: 'api_applications_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(string $id): JsonResponse
    {
        return $this->json($this->serializeDetail($this->owned($id)));
    }

    #[Route('/api/applications/{id}', name: 'api_applications_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function update(string $id, Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $application = $this->owned($id);
        $data = $this->input->validate($this->input->body($request), $this->updateConstraints());
        $offer = array_key_exists('jobOfferId', $data) && null !== $data['jobOfferId'] ? $this->ownedOffer(Scalar::string($data['jobOfferId'])) : null;
        // Contrôle seulement si la modification touche l'offre ou l'origine : les anciennes données sans offre restent éditables.
        if (array_key_exists('jobOfferId', $data) || array_key_exists('origin', $data)) {
            $this->assertOfferLinked($offer, Origin::from(Scalar::string($data['origin'] ?? $application->getOrigin()->value)));
        }

        $this->applyFields($application, $data, $offer, $this->now());
        $this->entityManager->flush();
        $this->indexer->reindex($application);

        return $this->json($this->serializeDetail($application));
    }

    /** Déplacement Kanban : étape et position, dans une transaction (BR-16). */
    #[Route('/api/applications/{id}/move', name: 'api_applications_move', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function move(string $id, Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $application = $this->owned($id);
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'stageId' => new Assert\Required([new Assert\NotBlank(message: 'L\'étape est obligatoire.'), new Assert\Regex(pattern: '/^\d+$/')]),
                'position' => new Assert\Required([new Assert\NotNull(), new Assert\Type('integer'), new Assert\PositiveOrZero()]),
                'closingReason' => new Assert\Optional([new Assert\Choice(choices: array_column(ClosingReason::cases(), 'value'))]),
            ],
            allowExtraFields: false,
        ));

        $this->pipeline->move(
            $application,
            $this->ownedStage(Scalar::string($data['stageId'])),
            Scalar::int($data['position']),
            $this->closingReason($data),
            $user,
            $this->now(),
        );

        return $this->json($this->serializeDetail($application));
    }

    #[Route('/api/applications/{id}/history', name: 'api_applications_history', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function history(string $id): JsonResponse
    {
        $application = $this->owned($id);

        return $this->json(array_map(
            static fn (StageHistory $entry): array => [
                'from' => $entry->getFromStage() ? ['id' => $entry->getFromStage()->getId(), 'label' => $entry->getFromStage()->getLabel()] : null,
                'to' => ['id' => $entry->getToStage()->getId(), 'label' => $entry->getToStage()->getLabel()],
                'changedAt' => $entry->getChangedAt()->format(\DATE_ATOM),
            ],
            $this->history->findForApplication($application),
        ));
    }

    /** Archivage : la candidature disparaît des vues actives, sans rien supprimer (BR-48). */
    #[Route('/api/applications/{id}/archive', name: 'api_applications_archive', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function archive(string $id): JsonResponse
    {
        $application = $this->owned($id);
        if ($application->isArchived()) {
            return $this->json($this->serializeDetail($application));
        }
        $stage = $application->getStage();
        $application->archive($this->now());
        $this->entityManager->flush();
        $this->renumber($this->applications->findBoardColumn($stage));

        return $this->json($this->serializeDetail($application));
    }

    #[Route('/api/applications/{id}/restore', name: 'api_applications_restore', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function restore(string $id): JsonResponse
    {
        $application = $this->owned($id);
        if (!$application->isArchived()) {
            return $this->json($this->serializeDetail($application));
        }
        $application->restore($this->now());
        // Restaurée en fin de colonne.
        $application->setKanbanPosition(\count($this->applications->findBoardColumn($application->getStage(), $application)));
        $this->entityManager->flush();

        return $this->json($this->serializeDetail($application));
    }

    /**
     * Actions groupées : archiver, restaurer ou changer la priorité de plusieurs candidatures, en une transaction.
     * Chaque candidature doit appartenir à l'utilisateur ; une seule absente fait échouer le lot entier.
     */
    #[Route('/api/applications/bulk', name: 'api_applications_bulk', methods: ['POST'])]
    public function bulk(Request $request): JsonResponse
    {
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'ids' => new Assert\Required([new Assert\Type('array'), new Assert\Count(min: 1, max: self::BULK_LIMIT), new Assert\All([new Assert\Regex(pattern: '/^\d+$/')])]),
                'action' => new Assert\Required([new Assert\Choice(choices: ['archive', 'restore', 'priority'], message: 'Action inconnue.')]),
                'priority' => new Assert\Optional([new Assert\Choice(choices: array_column(Priority::cases(), 'value'), message: 'Priorité inconnue.')]),
            ],
            allowExtraFields: false,
        ));
        $action = Scalar::string($data['action']);
        if ('priority' === $action && !isset($data['priority'])) {
            throw new DomainRuleViolation('Choisissez une priorité.');
        }
        $priority = isset($data['priority']) ? Priority::from(Scalar::string($data['priority'])) : null;
        $now = $this->now();

        $ids = array_values(array_unique(array_map(static fn ($id): string => Scalar::string($id), $data['ids'])));
        $applications = array_map(fn (string $id): Application => $this->owned($id), $ids);
        $stages = [];

        $this->entityManager->wrapInTransaction(function () use ($applications, $action, $priority, $now, &$stages): void {
            foreach ($applications as $application) {
                if ('archive' === $action && !$application->isArchived()) {
                    $application->archive($now);
                }
                if ('restore' === $action && $application->isArchived()) {
                    $application->restore($now);
                }
                if ('priority' === $action && null !== $priority) {
                    $application->changePriority($priority, $now);
                }
                $stages[(string) $application->getStage()->getId()] = $application->getStage();
            }
            $this->entityManager->flush();
        });
        foreach ($stages as $stage) {
            $this->renumber($this->applications->findBoardColumn($stage));
        }

        return $this->json(['updated' => \count($applications)]);
    }

    /** Suppression définitive : exige une confirmation explicite (BR-49). */
    #[Route('/api/applications/{id}', name: 'api_applications_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(string $id, Request $request): Response
    {
        $application = $this->owned($id);
        $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: ['confirm' => new Assert\Required([new Assert\IdenticalTo(true, message: 'Confirmation requise pour supprimer définitivement.')])],
            allowExtraFields: false,
        ));

        $stage = $application->getStage();
        // Fichiers des documents rattachés : supprimés après la base (BR-49).
        $paths = array_map(static fn ($d) => $d->getStoragePath(), $this->documents->findForApplication($application));
        $this->entityManager->remove($application);
        $this->entityManager->flush();
        foreach ($paths as $path) {
            $this->documentStorage->delete($path);
        }
        $this->renumber($this->applications->findBoardColumn($stage));
        $this->indexer->remove($application);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    /**
     * @return list<string>|null identifiants correspondant à la recherche plein texte, null sans recherche
     */
    private function searchIds(User $user, string $query): ?array
    {
        $query = trim($query);
        if ('' === $query) {
            return null;
        }

        return $this->searchIndex->search((string) $user->getId(), $query, self::SEARCH_LIMIT);
    }

    /**
     * @param list<Application> $column
     */
    private function renumber(array $column): void
    {
        foreach ($column as $index => $application) {
            $application->setKanbanPosition($index);
        }
        $this->entityManager->flush();
    }

    /**
     * @param array<string, mixed> $data
     */
    private function applyFields(Application $application, array $data, ?JobOffer $offer, \DateTimeImmutable $now): void
    {
        $get = static fn (string $key, mixed $current) => array_key_exists($key, $data) ? $data[$key] : $current;

        $endClient = $application->getEndClientCompany();
        if (array_key_exists('endClientCompanyId', $data)) {
            $endClient = null === $data['endClientCompanyId'] ? null : $this->ownedCompany(Scalar::string($data['endClientCompanyId']));
        }
        $jobOffer = array_key_exists('jobOfferId', $data) ? $offer : $application->getJobOffer();
        $contacts = array_key_exists('contactIds', $data) ? $this->ownedContacts($data['contactIds']) : $application->getContacts()->toArray();
        $sentOnRaw = $get('sentOn', $application->getSentOn()?->format('Y-m-d'));

        $application->update(
            Scalar::string($get('title', $application->getTitle())),
            Origin::from(Scalar::string($get('origin', $application->getOrigin()->value))),
            Channel::from(Scalar::string($get('channel', $application->getChannel()->value))),
            RecruitmentMode::from(Scalar::string($get('recruitmentMode', $application->getRecruitmentMode()->value))),
            Priority::from(Scalar::string($get('priority', $application->getPriority()->value))),
            $endClient,
            $jobOffer,
            null === $sentOnRaw ? null : new \DateTimeImmutable(Scalar::string($sentOnRaw)),
            Text::nullIfBlank($get('notes', $application->getNotes())),
            array_values($contacts),
            $now,
        );

        if (array_key_exists('cvDocumentId', $data)) {
            $cv = null === $data['cvDocumentId'] ? null : $this->ownedCv(Scalar::string($data['cvDocumentId']));
            $application->setCvDocument($cv, $now);
        }
    }

    /** Le CV rattaché doit appartenir à l'utilisateur et être de type « CV ». */
    private function ownedCv(string $id): \App\Document\Entity\Document
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $document = $this->documents->findOwned($user, $id) ?? throw new NotFoundHttpException();
        if (\App\Document\Enum\DocumentType::Cv !== $document->getType()) {
            throw new DomainRuleViolation('Le document rattaché doit être un CV.');
        }

        return $document;
    }

    /**
     * @return list<\App\Company\Entity\Contact>
     */
    private function ownedContacts(mixed $ids): array
    {
        if (null === $ids || [] === $ids) {
            return [];
        }
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $ids = array_values(array_map(static fn ($id): string => Scalar::string($id), (array) $ids));
        $found = $this->contacts->findByIdsForOwner($user, $ids);
        if (\count($found) !== \count(array_unique($ids))) {
            throw new DomainRuleViolation('Un contact sélectionné est introuvable.');
        }

        return $found;
    }

    private function owned(string $id): Application
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->applications->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedStage(string $id): PipelineStage
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $stage = $this->stages->findOwned($user, $id) ?? throw new NotFoundHttpException();
        if (!$stage->isActive()) {
            throw new DomainRuleViolation('Cette étape est désactivée.');
        }

        return $stage;
    }

    private function ownedCompany(string $id): Company
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->companies->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedOffer(string $id): JobOffer
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->offers->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    /**
     * @param array<string, mixed> $data
     */
    private function closingReason(array $data): ?ClosingReason
    {
        return isset($data['closingReason']) ? ClosingReason::from(Scalar::string($data['closingReason'])) : null;
    }

    private function now(): \DateTimeImmutable
    {
        return new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    /**
     * @return array<string, mixed>
     */
    /**
     * @return list<string> candidatures « À relancer » (BR-30)
     */
    private function followUpIds(User $user): array
    {
        return $this->tasks->applicationIdsNeedingFollowUp($user, Clock::today($user));
    }

    /**
     * @param list<string> $followUpIds
     * @return array<string, mixed>
     */
    private function serializeSummary(Application $application, array $followUpIds = []): array
    {
        $jobOffer = $application->getJobOffer();

        return [
            'needsFollowUp' => \in_array((string) $application->getId(), $followUpIds, true),
            'id' => $application->getId(),
            'title' => $application->getTitle(),
            'company' => ['id' => $application->getCompany()->getId(), 'name' => $application->getCompany()->getName()],
            'endClientCompany' => $application->getEndClientCompany() ? ['id' => $application->getEndClientCompany()->getId(), 'name' => $application->getEndClientCompany()->getName()] : null,
            'stage' => ['id' => $application->getStage()->getId(), 'label' => $application->getStage()->getLabel(), 'category' => $application->getStage()->getCategory()->value],
            'origin' => $application->getOrigin()->value,
            'jobOffer' => $jobOffer ? ['id' => $jobOffer->getId(), 'title' => $jobOffer->getTitle()] : null,
            'channel' => $application->getChannel()->value,
            'recruitmentMode' => $application->getRecruitmentMode()->value,
            'priority' => $application->getPriority()->value,
            'kanbanPosition' => $application->getKanbanPosition(),
            'sentOn' => $application->getSentOn()?->format('Y-m-d'),
            'closed' => $application->isClosed(),
            'closingReason' => $application->getClosingReason()?->value,
            'archived' => $application->isArchived(),
            'updatedAt' => $application->getUpdatedAt()->format(\DATE_ATOM),
            // Avertissement non bloquant (BR-22) : étape au-delà de l'envoi, date d'envoi absente.
            'sentDateMissing' => null === $application->getSentOn() && $application->getStage()->getPosition() > self::STAGE_POSITION_SENT,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeDetail(Application $application): array
    {
        $jobOffer = $application->getJobOffer();

        $user = $application->getOwner();
        $followUps = $this->followUpIds($user);
        $nextAction = $this->tasks->nextOpenDueDate($application);

        return array_merge($this->serializeSummary($application, $followUps), [
            'nextActionOn' => $nextAction?->format('Y-m-d'),
            'notes' => $application->getNotes(),
            'cvDocument' => $application->getCvDocument() ? ['id' => $application->getCvDocument()->getId(), 'label' => $application->getCvDocument()->getLabel()] : null,
            'jobOffer' => $jobOffer ? ['id' => $jobOffer->getId(), 'title' => $jobOffer->getTitle()] : null,
            'contacts' => array_values(array_map(
                static fn ($contact): array => ['id' => $contact->getId(), 'displayName' => $contact->getDisplayName()],
                $application->getContacts()->toArray(),
            )),
            'closedAt' => $application->getClosedAt()?->format(\DATE_ATOM),
            'archivedAt' => $application->getArchivedAt()?->format(\DATE_ATOM),
            'createdAt' => $application->getCreatedAt()->format(\DATE_ATOM),
        ]);
    }

    /** BR-09 : une offre est exigée, sauf pour une candidature spontanée ou une approche de recruteur (sans annonce). */
    private function assertOfferLinked(?JobOffer $offer, Origin $origin): void
    {
        if (null === $offer && !in_array($origin, [Origin::Spontanee, Origin::ApprocheRecruteur], true)) {
            throw new DomainRuleViolation('Une candidature doit être rattachée à une offre d\'emploi, sauf si elle est spontanée ou issue d\'une approche de recruteur.');
        }
    }

    /**
     * @return Assert\Collection
     */
    private function createConstraints(): Assert\Collection
    {
        return new Assert\Collection(
            fields: $this->commonFields() + [
                'companyId' => new Assert\Required([new Assert\NotBlank(message: 'L\'entreprise recruteuse est obligatoire.'), new Assert\Regex(pattern: '/^\d+$/')]),
                'stageId' => new Assert\Required([new Assert\NotBlank(message: 'L\'étape est obligatoire.'), new Assert\Regex(pattern: '/^\d+$/')]),
                'origin' => new Assert\Required([new Assert\Choice(choices: array_column(Origin::cases(), 'value'), message: 'Origine inconnue.')]),
                'channel' => new Assert\Required([new Assert\Choice(choices: array_column(Channel::cases(), 'value'), message: 'Canal inconnu.')]),
                'recruitmentMode' => new Assert\Required([new Assert\Choice(choices: array_column(RecruitmentMode::cases(), 'value'), message: 'Mode de recrutement inconnu.')]),
            ],
            allowExtraFields: false,
        );
    }

    private function updateConstraints(): Assert\Collection
    {
        return new Assert\Collection(
            fields: $this->commonFields() + [
                'origin' => new Assert\Optional([new Assert\Choice(choices: array_column(Origin::cases(), 'value'), message: 'Origine inconnue.')]),
                'channel' => new Assert\Optional([new Assert\Choice(choices: array_column(Channel::cases(), 'value'), message: 'Canal inconnu.')]),
                'recruitmentMode' => new Assert\Optional([new Assert\Choice(choices: array_column(RecruitmentMode::cases(), 'value'), message: 'Mode de recrutement inconnu.')]),
            ],
            allowExtraFields: false,
        );
    }

    /**
     * @return array<string, Assert\Required|Assert\Optional>
     */
    private function commonFields(): array
    {
        return [
            'title' => new Assert\Optional([new Assert\Length(max: 200)]),
            'jobOfferId' => new Assert\Optional([new Assert\Regex(pattern: '/^\d+$/')]),
            'endClientCompanyId' => new Assert\Optional([new Assert\Regex(pattern: '/^\d+$/')]),
            'priority' => new Assert\Optional([new Assert\Choice(choices: array_column(Priority::cases(), 'value'), message: 'Priorité inconnue.')]),
            'sentOn' => new Assert\Optional([new Assert\Date(message: 'Date invalide (AAAA-MM-JJ).')]),
            'notes' => new Assert\Optional([new Assert\Length(max: 20000)]),
            'cvDocumentId' => new Assert\Optional([new Assert\Regex(pattern: '/^\d+$/')]),
            'contactIds' => new Assert\Optional([new Assert\Type('array'), new Assert\All([new Assert\Regex(pattern: '/^\d+$/')])]),
            'closingReason' => new Assert\Optional([new Assert\Choice(choices: array_column(ClosingReason::cases(), 'value'))]),
        ];
    }
}
