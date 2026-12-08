<?php

declare(strict_types=1);

namespace App\Activity\Controller;

use App\Activity\Entity\Activity;
use App\Activity\Enum\ActivityType;
use App\Activity\Repository\ActivityRepository;
use App\Company\Repository\ContactRepository;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Search\ApplicationIndexer;
use App\Shared\Api\ApiInput;
use App\Shared\Api\DomainRuleViolation;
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

/** Journal d'activités et notes d'une candidature (UC-07). */
final class ActivityController extends AbstractController
{
    public function __construct(
        private readonly ActivityRepository $activities,
        private readonly ApplicationRepository $applications,
        private readonly ContactRepository $contacts,
        private readonly ApplicationIndexer $indexer,
        private readonly EntityManagerInterface $entityManager,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/applications/{id}/activities', name: 'api_activities_list', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function list(string $id): JsonResponse
    {
        $application = $this->owned($id);

        return $this->json(array_map([$this, 'serialize'], $this->activities->findForApplication($application)));
    }

    #[Route('/api/applications/{id}/activities', name: 'api_activities_create', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function create(string $id, Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $application = $this->owned($id);
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'type' => new Assert\Required([new Assert\NotBlank(message: 'Le type est obligatoire.'), new Assert\Choice(choices: array_column(ActivityType::cases(), 'value'), message: 'Type inconnu.')]),
                'occurredAt' => new Assert\Optional([new Assert\DateTime(format: \DATE_ATOM, message: 'Date invalide (format ISO 8601).')]),
                'content' => new Assert\Optional([new Assert\Length(max: 20000)]),
                'contactIds' => new Assert\Optional([new Assert\Type('array'), new Assert\All([new Assert\Regex(pattern: '/^\d+$/')])]),
            ],
            allowExtraFields: false,
        ));

        $now = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
        $occurredAt = isset($data['occurredAt']) ? (new \DateTimeImmutable(Scalar::string($data['occurredAt'])))->setTimezone(new \DateTimeZone('UTC')) : $now;
        $activity = new Activity($user, $application, null, ActivityType::from(Scalar::string($data['type'])), $occurredAt, Text::nullIfBlank($data['content'] ?? null), $now);

        foreach ($this->ownedContacts($data['contactIds'] ?? []) as $contact) {
            $activity->getContacts()->add($contact);
        }

        $this->entityManager->persist($activity);
        $this->entityManager->flush();
        // Le contenu d'une activité entre dans le document de recherche (ARCHITECTURE §16.2).
        $this->indexer->reindex($application);

        return $this->json($this->serialize($activity), Response::HTTP_CREATED);
    }

    private function owned(string $id): Application
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->applications->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    /**
     * @param mixed $ids
     * @return list<\App\Company\Entity\Contact>
     */
    private function ownedContacts(mixed $ids): array
    {
        if (!\is_array($ids) || [] === $ids) {
            return [];
        }
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $ids = array_values(array_unique(array_map(static fn ($id): string => Scalar::string($id), $ids)));
        $found = $this->contacts->findByIdsForOwner($user, $ids);
        if (\count($found) !== \count($ids)) {
            throw new DomainRuleViolation('Un contact sélectionné est introuvable.');
        }

        return $found;
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(Activity $activity): array
    {
        return [
            'id' => $activity->getId(),
            'type' => $activity->getType()->value,
            'occurredAt' => $activity->getOccurredAt()->format(\DATE_ATOM),
            'content' => $activity->getContent(),
            'contacts' => array_values(array_map(
                static fn ($contact): array => ['id' => $contact->getId(), 'displayName' => $contact->getDisplayName()],
                $activity->getContacts()->toArray(),
            )),
            'createdAt' => $activity->getCreatedAt()->format(\DATE_ATOM),
        ];
    }
}
