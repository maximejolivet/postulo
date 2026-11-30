<?php

declare(strict_types=1);

namespace App\Recruitment\Repository;

use App\Company\Entity\Company;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\PipelineStage;
use App\Shared\Api\Page;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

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

        return $qb->getQuery()->getResult();
    }

    /** Toutes les candidatures non archivées de l'utilisateur, pour le tableau Kanban. @return list<Application> */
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

        return $qb->getQuery()->getResult();
    }

    /**
     * Liste filtrée et paginée pour la vue tableau.
     * @param list<string>|null $ids restriction issue de la recherche plein texte (null = pas de recherche)
     * @return array{0: list<Application>, 1: int}
     */
    public function paginate(User $owner, ?array $ids, ?PipelineStage $stage, ?bool $archived, ?bool $closed, int $page, int $perPage): array
    {
        $qb = $this->createQueryBuilder('a')->where('a.owner = :owner')->setParameter('owner', $owner);
        if (null !== $ids) {
            if ([] === $ids) {
                return [[], 0];
            }
            $qb->andWhere('a.id IN (:ids)')->setParameter('ids', $ids);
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
        $total = (int) (clone $qb)->select('COUNT(a.id)')->getQuery()->getSingleScalarResult();
        $items = $qb->orderBy('a.updatedAt', 'DESC')->addOrderBy('a.id', 'DESC')
            ->setFirstResult(Page::offset($page, $perPage))
            ->setMaxResults($perPage)
            ->getQuery()->getResult();

        return [$items, $total];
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

        return $qb->getQuery()->getResult();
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

    /** @return list<Application> toutes les candidatures (commande de réindexation) */
    public function findAllForIndexing(): array
    {
        return $this->findBy([], ['id' => 'ASC']);
    }
}
