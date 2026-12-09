<?php

declare(strict_types=1);

namespace App\Interview\Controller;

use App\Company\Entity\Contact;
use App\Company\Repository\ContactRepository;
use App\Identity\Entity\User;
use App\Interview\Entity\Interview;
use App\Interview\Entity\TechnicalTest;
use App\Interview\Enum\InterviewStatus;
use App\Interview\Enum\InterviewType;
use App\Interview\Enum\TestResult;
use App\Interview\Enum\TestStatus;
use App\Interview\Repository\InterviewRepository;
use App\Interview\Repository\TechnicalTestRepository;
use App\Recruitment\Entity\Application;
use App\Recruitment\Repository\ApplicationRepository;
use App\Shared\Api\ApiInput;
use App\Shared\Api\Clock;
use App\Shared\Api\DomainRuleViolation;
use App\Shared\Api\Text;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraint;
use Symfony\Component\Validator\Constraints as Assert;
use App\Shared\Api\Scalar;

/** Entretiens et tests techniques d'une candidature (UC-09, UC-10). */
final class InterviewController extends AbstractController
{
    public function __construct(
        private readonly InterviewRepository $interviews,
        private readonly TechnicalTestRepository $tests,
        private readonly ApplicationRepository $applications,
        private readonly ContactRepository $contacts,
        private readonly EntityManagerInterface $entityManager,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/applications/{id}/interviews', name: 'api_interviews_list', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function listInterviews(string $id): JsonResponse
    {
        return $this->json(array_map([$this, 'serializeInterview'], $this->interviews->findForApplication($this->owned($id))));
    }

    #[Route('/api/applications/{id}/interviews', name: 'api_interviews_create', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function createInterview(string $id, Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $application = $this->owned($id);
        $data = $this->input->validate($this->input->body($request), $this->interviewConstraints(true));

        $interview = new Interview($user, $application, InterviewType::from(Scalar::string($data['type'])), $this->instant($data['startsAt']), $this->optionalInstant($data['endsAt'] ?? null), Clock::nowUtc());
        $this->applyInterview($interview, $data, true);
        $this->entityManager->persist($interview);
        $this->entityManager->flush();

        return $this->json($this->serializeInterview($interview), Response::HTTP_CREATED);
    }

    #[Route('/api/interviews/{id}', name: 'api_interviews_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function updateInterview(string $id, Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $interview = $this->ownedInterview($id);
        $data = $this->input->validate($this->input->body($request), $this->interviewConstraints(false));
        $this->applyInterview($interview, $data, false);
        $this->entityManager->flush();

        return $this->json($this->serializeInterview($interview));
    }

    #[Route('/api/interviews/{id}', name: 'api_interviews_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function deleteInterview(string $id): Response
    {
        $this->entityManager->remove($this->ownedInterview($id));
        $this->entityManager->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/api/applications/{id}/technical-tests', name: 'api_tests_list', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function listTests(string $id): JsonResponse
    {
        return $this->json(array_map([$this, 'serializeTest'], $this->tests->findForApplication($this->owned($id))));
    }

    #[Route('/api/applications/{id}/technical-tests', name: 'api_tests_create', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function createTest(string $id, Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $application = $this->owned($id);
        $data = $this->input->validate($this->input->body($request), $this->testConstraints(false));
        $test = new TechnicalTest($user, $application, Clock::nowUtc());
        $this->applyTest($test, $data);
        $this->entityManager->persist($test);
        $this->entityManager->flush();

        return $this->json($this->serializeTest($test), Response::HTTP_CREATED);
    }

    #[Route('/api/technical-tests/{id}', name: 'api_tests_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function updateTest(string $id, Request $request): JsonResponse
    {
        $test = $this->ownedTest($id);
        $this->applyTest($test, $this->input->validate($this->input->body($request), $this->testConstraints(true)));
        $this->entityManager->flush();

        return $this->json($this->serializeTest($test));
    }

    #[Route('/api/technical-tests/{id}', name: 'api_tests_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function deleteTest(string $id): Response
    {
        $this->entityManager->remove($this->ownedTest($id));
        $this->entityManager->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    /**
     * @param array<string, mixed> $data
     */
    private function applyInterview(Interview $interview, array $data, bool $creating): void
    {
        $get = static fn (string $key, mixed $current) => array_key_exists($key, $data) ? $data[$key] : $current;
        $participants = array_key_exists('participantIds', $data) ? $this->ownedContacts($data['participantIds']) : array_values($interview->getParticipants()->toArray());

        $interview->update(
            InterviewType::from(Scalar::string($get('type', $interview->getType()->value))),
            InterviewStatus::from(Scalar::string($get('status', $interview->getStatus()->value))),
            array_key_exists('startsAt', $data) ? $this->instant($data['startsAt']) : $interview->getStartsAt(),
            array_key_exists('endsAt', $data) ? $this->optionalInstant($data['endsAt']) : $interview->getEndsAt(),
            Text::nullIfBlank($get('location', $interview->getLocation())),
            Text::nullIfBlank($get('report', $interview->getReport())),
            $participants,
            Clock::nowUtc(),
        );
    }

    /**
     * @param array<string, mixed> $data
     */
    private function applyTest(TechnicalTest $test, array $data): void
    {
        $get = static fn (string $key, mixed $current) => array_key_exists($key, $data) ? $data[$key] : $current;
        $dueRaw = $get('dueOn', $test->getDueOn()?->format('Y-m-d'));
        $test->update(
            Text::nullIfBlank($get('platform', $test->getPlatform())),
            Text::nullIfBlank($get('instructions', $test->getInstructions())),
            null === $dueRaw ? null : new \DateTimeImmutable(Scalar::string($dueRaw), new \DateTimeZone('UTC')),
            TestStatus::from(Scalar::string($get('status', $test->getStatus()->value))),
            TestResult::from(Scalar::string($get('result', $test->getResult()->value))),
            Text::nullIfBlank($get('notes', $test->getNotes())),
            Clock::nowUtc(),
        );
    }

    private function owned(string $id): Application
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->applications->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedInterview(string $id): Interview
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->interviews->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedTest(string $id): TechnicalTest
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->tests->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    /**
     * @param list<mixed>|mixed $ids
     * @return list<Contact>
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
            throw new DomainRuleViolation('Un participant sélectionné est introuvable.');
        }

        return $found;
    }

    private function instant(mixed $value): \DateTimeImmutable
    {
        return (new \DateTimeImmutable(Scalar::string($value)))->setTimezone(new \DateTimeZone('UTC'));
    }

    private function optionalInstant(mixed $value): ?\DateTimeImmutable
    {
        return null === $value || '' === $value ? null : $this->instant($value);
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeInterview(Interview $interview): array
    {
        return [
            'id' => $interview->getId(),
            'type' => $interview->getType()->value,
            'status' => $interview->getStatus()->value,
            'startsAt' => $interview->getStartsAt()->format(\DATE_ATOM),
            'endsAt' => $interview->getEndsAt()?->format(\DATE_ATOM),
            'location' => $interview->getLocation(),
            'report' => $interview->getReport(),
            'participants' => array_values(array_map(static fn (Contact $c): array => ['id' => $c->getId(), 'displayName' => $c->getDisplayName()], $interview->getParticipants()->toArray())),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeTest(TechnicalTest $test): array
    {
        return [
            'id' => $test->getId(),
            'platform' => $test->getPlatform(),
            'instructions' => $test->getInstructions(),
            'dueOn' => $test->getDueOn()?->format('Y-m-d'),
            'status' => $test->getStatus()->value,
            'result' => $test->getResult()->value,
            'notes' => $test->getNotes(),
            'overdue' => $test->isOverdue(Clock::today($test->getOwner())),
        ];
    }

    private function interviewConstraints(bool $creating): Assert\Collection
    {
        $required = static fn (Constraint ...$c) => $creating ? new Assert\Required($c) : new Assert\Optional($c);

        return new Assert\Collection(
            fields: [
                'type' => $required(new Assert\NotBlank(message: 'Le type est obligatoire.'), new Assert\Choice(choices: array_column(InterviewType::cases(), 'value'), message: 'Type inconnu.')),
                'status' => new Assert\Optional([new Assert\Choice(choices: array_column(InterviewStatus::cases(), 'value'), message: 'Statut inconnu.')]),
                'startsAt' => $required(new Assert\NotBlank(message: 'Le début est obligatoire.'), new Assert\DateTime(format: \DATE_ATOM, message: 'Date invalide (ISO 8601).')),
                'endsAt' => new Assert\Optional([new Assert\DateTime(format: \DATE_ATOM, message: 'Date invalide (ISO 8601).')]),
                'location' => new Assert\Optional([new Assert\Length(max: 500)]),
                'report' => new Assert\Optional([new Assert\Length(max: 20000)]),
                'participantIds' => new Assert\Optional([new Assert\Type('array'), new Assert\All([new Assert\Regex(pattern: '/^\d+$/')])]),
            ],
            allowExtraFields: false,
        );
    }

    private function testConstraints(bool $partial): Assert\Collection
    {
        $optional = static fn (Constraint ...$c) => new Assert\Optional($c);

        return new Assert\Collection(
            fields: [
                'platform' => $optional(new Assert\Length(max: 120)),
                'instructions' => $optional(new Assert\Length(max: 20000)),
                'dueOn' => $optional(new Assert\Date(message: 'Date invalide (AAAA-MM-JJ).')),
                'status' => $optional(new Assert\Choice(choices: array_column(TestStatus::cases(), 'value'), message: 'Statut inconnu.')),
                'result' => $optional(new Assert\Choice(choices: array_column(TestResult::cases(), 'value'), message: 'Résultat inconnu.')),
                'notes' => $optional(new Assert\Length(max: 20000)),
            ],
            allowExtraFields: false,
        );
    }
}
