<?php

declare(strict_types=1);

namespace App\Recruitment\Repository;

use App\Company\Entity\Company;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\PipelineStage;
use App\Shared\Api\Page;
use App\Shared\Api\Scalar;
use App\Task\Entity\Task;
use App\Task\Enum\TaskStatus;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use App\Shared\Persistence\QueryResults;

/** @extends ServiceEntityRepository<Application> */
class ApplicationRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Application::class);
    }

    public function findOwned(User $owner, string $id): ?Application
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * Cartes d'une étape (hors archivées), dans l'ordre Kanban, à l'exclusion éventuelle d'une candidature.
     * @return list<Application>
     */
    public function findBoardColumn(PipelineStage $stage, ?Application $excluding = null): array
    {
        $qb = $this->createQueryBuilder('a')
            ->where('a.stage = :stage')->andWhere('a.archivedAt IS NULL')
            ->setParameter('stage', $stage)
            ->orderBy('a.kanbanPosition', 'ASC')->addOrderBy('a.id', 'ASC');
        if (null !== $excluding) {
            $qb->andWhere('a.id <> :excluded')->setParameter('excluded', $excluding->getId());
        }

        return QueryResults::entities($qb->getQuery()->getResult(), Application::class);
    }

    /**
     * Toutes les candidatures non archivées de l'utilisateur, pour le tableau Kanban.
     * @return list<Application>
     * @param list<string>|null $ids
     */
    public function findBoardForOwner(User $owner, ?array $ids = null): array
    {
        $qb = $this->createQueryBuilder('a')
            ->where('a.owner = :owner')->andWhere('a.archivedAt IS NULL')
            ->setParameter('owner', $owner)
            ->orderBy('a.kanbanPosition', 'ASC')->addOrderBy('a.id', 'ASC');
        if (null !== $ids) {
            if ([] === $ids) {
                return [];
            }
            $qb->andWhere('a.id IN (:ids)')->setParameter('ids', $ids);
        }

        return QueryResults::entities($qb->getQuery()->getResult(), Application::class);
    }

    /**
     * Liste filtrée et paginée pour la vue tableau.
     * @param list<string>|null $ids restriction issue de la recherche plein texte (null = pas de recherche)
     * @return array{0: list<Application>, 1: int}
     */
    public function paginate(User $owner, ?array $ids, ?PipelineStage $stage, ?bool $archived, ?bool $closed, int $page, int $perPage): array
    {
        $qb = $this->filtered($owner, $ids, $stage, $archived, $closed);
        $total = (int) (clone $qb)->select('COUNT(a.id)')->getQuery()->getSingleScalarResult();
        $items = QueryResults::entities($qb->orderBy('a.updatedAt', 'DESC')->addOrderBy('a.id', 'DESC')
            ->setFirstResult(Page::offset($page, $perPage))
            ->setMaxResults($perPage)
            ->getQuery()->getResult(), Application::class);

        return [$items, $total];
    }

    /**
     * Toutes les candidatures correspondant aux filtres, pour l'export CSV (BR-50).
     * @return list<Application>
     * @param list<string>|null $ids
     */
    public function findAllFiltered(User $owner, ?array $ids, ?PipelineStage $stage, ?bool $archived, ?bool $closed): array
    {
        return QueryResults::entities($this->filtered($owner, $ids, $stage, $archived, $closed)
            ->orderBy('a.updatedAt', 'DESC')->addOrderBy('a.id', 'DESC')
            ->getQuery()->getResult(), Application::class);
    }

    /**
     * @param list<string>|null $ids
     */
    private function filtered(User $owner, ?array $ids, ?PipelineStage $stage, ?bool $archived, ?bool $closed): \Doctrine\ORM\QueryBuilder
    {
        $qb = $this->createQueryBuilder('a')->where('a.owner = :owner')->setParameter('owner', $owner);
        if (null !== $ids) {
            // Recherche sans résultat : on force une condition vide plutôt que de ne rien filtrer.
            $qb->andWhere([] === $ids ? '1 = 0' : 'a.id IN (:ids)');
            if ([] !== $ids) {
                $qb->setParameter('ids', $ids);
            }
        }
        if (null !== $stage) {
            $qb->andWhere('a.stage = :stage')->setParameter('stage', $stage);
        }
        if (null !== $archived) {
            $qb->andWhere($archived ? 'a.archivedAt IS NOT NULL' : 'a.archivedAt IS NULL');
        }
        if (null !== $closed) {
            $qb->andWhere($closed ? 'a.closedAt IS NOT NULL' : 'a.closedAt IS NULL');
        }

        return $qb;
    }

    /**
     * Candidatures non archivées de même entreprise et intitulé normalisé (BR-11).
     * @return list<Application>
     */
    public function findPossibleDuplicates(User $owner, Company $company, string $title, ?Application $excluding = null): array
    {
        $qb = $this->createQueryBuilder('a')
            ->where('a.owner = :owner')->andWhere('a.company = :company')->andWhere('a.archivedAt IS NULL')
            ->andWhere('LOWER(a.title) = :title')
            ->setParameter('owner', $owner)->setParameter('company', $company)
            ->setParameter('title', mb_strtolower(trim($title)));
        if (null !== $excluding) {
            $qb->andWhere('a.id <> :excluded')->setParameter('excluded', $excluding->getId());
        }

        return QueryResults::entities($qb->getQuery()->getResult(), Application::class);
    }

    /** @return list<Application> candidatures où l'entreprise est recruteuse ou cliente finale */
    public function findForCompany(Company $company): array
    {
        return $this->createQueryBuilder('a')
            ->where('a.company = :company OR a.endClientCompany = :company')
            ->setParameter('company', $company)
            ->orderBy('a.id', 'ASC')
            ->getQuery()->getResult();
    }

    public function countForCompany(Company $company): int
    {
        return (int) $this->createQueryBuilder('a')
            ->select('COUNT(a.id)')
            ->where('a.company = :company OR a.endClientCompany = :company')
            ->setParameter('company', $company)
            ->getQuery()->getSingleScalarResult();
    }

    public function countForStage(PipelineStage $stage): int
    {
        return (int) $this->createQueryBuilder('a')
            ->select('COUNT(a.id)')->where('a.stage = :stage')->setParameter('stage', $stage)
            ->getQuery()->getSingleScalarResult();
    }

    /**
     * @return list<Application> toutes les candidatures (commande de réindexation)
     */
    public function findAllForIndexing(): array
    {
        return $this->findBy([], ['id' => 'ASC']);
    }

    /**
     * Candidatures envoyées dont la date d'envoi tombe dans la période (BR-53).
     * @return list<Application>
     */
    public function findSentBetween(User $owner, \DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        return QueryResults::entities($this->createQueryBuilder('a')
            ->where('a.owner = :owner')->andWhere('a.sentOn BETWEEN :from AND :to')
            ->setParameter('owner', $owner)->setParameter('from', $from)->setParameter('to', $to)
            ->orderBy('a.sentOn', 'ASC')->addOrderBy('a.id', 'ASC')
            ->getQuery()->getResult(), Application::class);
    }

    /**
     * Candidatures actives, non modifiées depuis `$before`, sans tâche ouverte : dormantes (BR-70).
     * @return list<Application>
     */
    public function findDormant(User $owner, \DateTimeImmutable $before): array
    {
        return QueryResults::entities($this->createQueryBuilder('a')
            ->where('a.owner = :owner')->andWhere('a.closedAt IS NULL')->andWhere('a.archivedAt IS NULL')
            ->andWhere('a.updatedAt < :before')
            ->andWhere('NOT EXISTS (SELECT t.id FROM '.Task::class.' t WHERE t.application = a AND t.status = :open AND t.automatic = false)')
            ->setParameter('owner', $owner)->setParameter('before', $before)->setParameter('open', TaskStatus::AFaire)
            ->orderBy('a.updatedAt', 'ASC')->addOrderBy('a.id', 'ASC')
            ->getQuery()->getResult(), Application::class);
    }

    /**
     * @return list<Application> candidatures d'un propriétaire auxquelles le contact participe.
     */
    public function findForContact(User $owner, \App\Company\Entity\Contact $contact): array
    {
        return QueryResults::entities($this->createQueryBuilder('a')
            ->join('a.contacts', 'c')
            ->where('a.owner = :owner')->andWhere('c = :contact')
            ->setParameter('owner', $owner)->setParameter('contact', $contact)
            ->orderBy('a.updatedAt', 'DESC')
            ->getQuery()->getResult(), Application::class);
    }

    /** Candidatures actives : ni clôturées ni archivées (BR-52). */
    public function countActive(User $owner): int
    {
        return (int) $this->createQueryBuilder('a')
            ->select('COUNT(a.id)')
            ->where('a.owner = :owner')->andWhere('a.closedAt IS NULL')->andWhere('a.archivedAt IS NULL')
            ->setParameter('owner', $owner)
            ->getQuery()->getSingleScalarResult();
    }

    /**
     * @return array<string, int> nombre de candidatures par identifiant d'étape, archivées comprises
     */
    public function countByStageForOwner(User $owner): array
    {
        $rows = $this->createQueryBuilder('a')
            ->select('IDENTITY(a.stage) AS stageId, COUNT(a.id) AS total')
            ->where('a.owner = :owner')->setParameter('owner', $owner)
            ->groupBy('a.stage')
            ->getQuery()->getArrayResult();

        $counts = [];
        foreach (QueryResults::arrays($rows) as $row) {
            $counts[Scalar::string($row['stageId'])] = Scalar::int($row['total']);
        }

        return $counts;
    }
}
