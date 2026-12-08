<?php

declare(strict_types=1);

namespace App\Task\Controller;

use App\Company\Entity\Company;
use App\Company\Repository\CompanyRepository;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Repository\ApplicationRepository;
use App\Shared\Api\ApiInput;
use App\Shared\Api\Clock;
use App\Shared\Api\DomainRuleViolation;
use App\Shared\Api\Page;
use App\Task\Entity\Task;
use App\Task\Enum\TaskType;
use App\Task\Repository\TaskRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\Validator\Constraint;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraints as Assert;
use App\Shared\Api\Scalar;

/** Tâches et relances (UC-08, BR-27 à BR-30). */
final class TaskController extends AbstractController
{
    public function __construct(
        private readonly TaskRepository $tasks,
        private readonly ApplicationRepository $applications,
        private readonly CompanyRepository $companies,
        private readonly EntityManagerInterface $entityManager,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/tasks', name: 'api_tasks_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $page = max(1, $request->query->getInt('page', 1));
        $perPage = Page::normalizePerPage($request->query->getInt('perPage', 25));
        $application = $request->query->has('applicationId') ? $this->ownedApplication($request->query->getString('applicationId')) : null;
        [$items, $total] = $this->tasks->paginate($user, $request->query->getString('status', 'all'), $application, $page, $perPage);
        $today = Clock::today($user);

        return $this->json((new Page(array_map(fn (Task $t) => $this->serialize($t, $today), $items), $total, $page, $perPage))->toArray());
    }

    #[Route('/api/tasks', name: 'api_tasks_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $data = $this->input->validate($this->input->body($request), $this->constraints(true));
        $application = isset($data['applicationId']) ? $this->ownedApplication(Scalar::string($data['applicationId'])) : null;
        $company = isset($data['companyId']) ? $this->ownedCompany(Scalar::string($data['companyId'])) : null;

        $task = new Task($user, Scalar::string($data['title']), TaskType::from(Scalar::string($data['type'])), $this->day($data['dueOn']), $application, $company, Clock::nowUtc());
        $this->entityManager->persist($task);
        $this->entityManager->flush();

        return $this->json($this->serialize($task, Clock::today($user)), Response::HTTP_CREATED);
    }

    #[Route('/api/tasks/{id}', name: 'api_tasks_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function update(string $id, Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $task = $this->owned($id);
        $data = $this->input->validate($this->input->body($request), $this->constraints(false));
        $task->update(
            Scalar::string($data['title'] ?? $task->getTitle()),
            isset($data['type']) ? TaskType::from(Scalar::string($data['type'])) : $task->getType(),
            isset($data['dueOn']) ? $this->day($data['dueOn']) : $task->getDueOn(),
            Clock::nowUtc(),
        );
        $this->entityManager->flush();

        return $this->json($this->serialize($task, Clock::today($user)));
    }

    #[Route('/api/tasks/{id}/complete', name: 'api_tasks_complete', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function complete(string $id): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $task = $this->owned($id);
        $task->complete(Clock::nowUtc());
        $this->entityManager->flush();

        return $this->json($this->serialize($task, Clock::today($user)));
    }

    #[Route('/api/tasks/{id}/reopen', name: 'api_tasks_reopen', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function reopen(string $id): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $task = $this->owned($id);
        $task->reopen(Clock::nowUtc());
        $this->entityManager->flush();

        return $this->json($this->serialize($task, Clock::today($user)));
    }

    #[Route('/api/tasks/{id}', name: 'api_tasks_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(string $id): Response
    {
        $this->entityManager->remove($this->owned($id));
        $this->entityManager->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    private function owned(string $id): Task
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->tasks->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedApplication(string $id): Application
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->applications->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedCompany(string $id): Company
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->companies->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function day(mixed $value): \DateTimeImmutable
    {
        return new \DateTimeImmutable(Scalar::string($value), new \DateTimeZone('UTC'));
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(Task $task, \DateTimeImmutable $today): array
    {
        return [
            'id' => $task->getId(),
            'title' => $task->getTitle(),
            'type' => $task->getType()->value,
            'status' => $task->getStatus()->value,
            'dueOn' => $task->getDueOn()->format('Y-m-d'),
            'overdue' => $task->isOverdue($today),
            'completedAt' => $task->getCompletedAt()?->format(\DATE_ATOM),
            'application' => $task->getApplication() ? ['id' => $task->getApplication()->getId(), 'title' => $task->getApplication()->getTitle()] : null,
            'company' => $task->getCompany() ? ['id' => $task->getCompany()->getId(), 'name' => $task->getCompany()->getName()] : null,
        ];
    }

    private function constraints(bool $creating): Assert\Collection
    {
        $required = static fn (Constraint ...$c) => $creating ? new Assert\Required($c) : new Assert\Optional($c);

        return new Assert\Collection(
            fields: [
                'title' => $required(new Assert\NotBlank(message: 'L’intitulé est obligatoire.'), new Assert\Length(max: 200)),
                'type' => $required(new Assert\NotBlank(message: 'Le type est obligatoire.'), new Assert\Choice(choices: array_column(TaskType::cases(), 'value'), message: 'Type inconnu.')),
                'dueOn' => $required(new Assert\NotBlank(message: 'L’échéance est obligatoire.'), new Assert\Date(message: 'Date invalide (AAAA-MM-JJ).')),
                'applicationId' => new Assert\Optional([new Assert\Regex(pattern: '/^\d+$/', message: 'Identifiant invalide.')]),
                'companyId' => new Assert\Optional([new Assert\Regex(pattern: '/^\d+$/', message: 'Identifiant invalide.')]),
            ],
            allowExtraFields: false,
        );
    }
}
