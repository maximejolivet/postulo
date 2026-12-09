<?php

declare(strict_types=1);

namespace App\Task\Repository;

use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Shared\Api\Page;
use App\Task\Entity\Task;
use App\Task\Enum\TaskStatus;
use App\Task\Enum\TaskType;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use App\Shared\Persistence\QueryResults;
use App\Shared\Api\Scalar;

/** @extends ServiceEntityRepository<Task> */
class TaskRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Task::class);
    }

    public function findOwned(User $owner, string $id): ?Task
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * @return array{0: list<Task>, 1: int}
     */
    public function paginate(User $owner, ?string $status, ?Application $application, int $page, int $perPage): array
    {
        $qb = $this->createQueryBuilder('t')->where('t.owner = :owner')->setParameter('owner', $owner);
        if ('open' === $status) {
            $qb->andWhere('t.status = :status')->setParameter('status', TaskStatus::AFaire);
        } elseif ('done' === $status) {
            $qb->andWhere('t.status = :status')->setParameter('status', TaskStatus::Terminee);
        }
        if (null !== $application) {
            $qb->andWhere('t.application = :application')->setParameter('application', $application);
        }
        $total = (int) (clone $qb)->select('COUNT(t.id)')->getQuery()->getSingleScalarResult();
        $items = QueryResults::entities($qb->orderBy('t.dueOn', 'ASC')->addOrderBy('t.id', 'ASC')
            ->setFirstResult(Page::offset($page, $perPage))->setMaxResults($perPage)
            ->getQuery()->getResult(), Task::class);

        return [$items, $total];
    }

    /**
     * Tâches à faire dont l'échéance est antérieure à aujourd'hui (BR-29).
     * @return list<Task>
     */
    public function findOverdue(User $owner, \DateTimeImmutable $today): array
    {
        return QueryResults::entities($this->createQueryBuilder('t')
            ->where('t.owner = :owner')->andWhere('t.status = :open')->andWhere('t.dueOn < :today')
            ->setParameter('owner', $owner)->setParameter('open', TaskStatus::AFaire)->setParameter('today', $today)
            ->orderBy('t.dueOn', 'ASC')->addOrderBy('t.id', 'ASC')
            ->getQuery()->getResult(), Task::class);
    }

    /**
     * Tâches à faire dont l'échéance tombe dans l'intervalle, bornes incluses.
     * @return list<Task>
     */
    public function findOpenDueBetween(User $owner, \DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        return QueryResults::entities($this->createQueryBuilder('t')
            ->where('t.owner = :owner')->andWhere('t.status = :open')
            ->andWhere('t.dueOn BETWEEN :from AND :to')
            ->setParameter('owner', $owner)->setParameter('open', TaskStatus::AFaire)
            ->setParameter('from', $from)->setParameter('to', $to)
            ->orderBy('t.dueOn', 'ASC')->addOrderBy('t.id', 'ASC')
            ->getQuery()->getResult(), Task::class);
    }

    /**
     * Candidatures « À relancer » (BR-30) : ouvertes, non archivées, avec une relance à faire échue.
     * @return list<string> identifiants de candidatures
     */
    public function applicationIdsNeedingFollowUp(User $owner, \DateTimeImmutable $today): array
    {
        $rows = $this->createQueryBuilder('t')
            ->select('DISTINCT IDENTITY(t.application) AS applicationId')
            ->join('t.application', 'a')
            ->where('t.owner = :owner')->andWhere('t.type = :relance')->andWhere('t.status = :open')
            ->andWhere('t.dueOn <= :today')
            ->andWhere('a.archivedAt IS NULL')->andWhere('a.closedAt IS NULL')
            ->setParameter('owner', $owner)->setParameter('relance', TaskType::Relance)
            ->setParameter('open', TaskStatus::AFaire)->setParameter('today', $today)
            ->getQuery()->getArrayResult();

        return array_map(static fn (array $row): string => Scalar::string($row['applicationId']), QueryResults::arrays($rows));
    }

    /** Date d'échéance la plus proche des tâches ouvertes d'une candidature (« prochaine action »). */
    public function nextOpenDueDate(Application $application): ?\DateTimeImmutable
    {
        $task = $this->createQueryBuilder('t')
            ->where('t.application = :application')->andWhere('t.status = :open')
            ->setParameter('application', $application)->setParameter('open', TaskStatus::AFaire)
            ->orderBy('t.dueOn', 'ASC')->setMaxResults(1)
            ->getQuery()->getOneOrNullResult();

        return $task instanceof Task ? $task->getDueOn() : null;
    }

    /**
     * @return list<Task>
     */
    public function findForApplication(Application $application): array
    {
        return $this->findBy(['application' => $application], ['dueOn' => 'ASC', 'id' => 'ASC']);
    }

    /**
     * Compte des relances dues (échéance ≤ aujourd'hui) et en retard (< aujourd'hui) — BR-57.
     * @return array{due: int, overdue: int}
     */
    public function followUpCounts(User $owner, \DateTimeImmutable $today): array
    {
        $base = fn () => $this->createQueryBuilder('t')
            ->select('COUNT(t.id)')
            ->join('t.application', 'a')
            ->where('t.owner = :owner')->andWhere('t.type = :relance')->andWhere('t.status = :open')
            ->andWhere('a.archivedAt IS NULL')->andWhere('a.closedAt IS NULL')
            ->setParameter('owner', $owner)->setParameter('relance', TaskType::Relance)->setParameter('open', TaskStatus::AFaire);

        $due = (int) $base()->andWhere('t.dueOn <= :today')->setParameter('today', $today)->getQuery()->getSingleScalarResult();
        $overdue = (int) $base()->andWhere('t.dueOn < :today')->setParameter('today', $today)->getQuery()->getSingleScalarResult();

        return ['due' => $due, 'overdue' => $overdue];
    }
}
