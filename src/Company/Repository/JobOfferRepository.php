<?php

declare(strict_types=1);

namespace App\Company\Repository;

use App\Company\Entity\Company;
use App\Company\Entity\JobOffer;
use App\Identity\Entity\User;
use App\Shared\Api\Page;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use App\Shared\Persistence\QueryResults;

/** @extends ServiceEntityRepository<JobOffer> */
class JobOfferRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, JobOffer::class);
    }

    /**
     * Offres dont la date limite tombe dans la période (alimente l'agenda).
     * @return list<JobOffer>
     */
    public function findDeadlineBetween(User $owner, \DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        return QueryResults::entities($this->createQueryBuilder('o')
            ->where('o.owner = :owner')->andWhere('o.deadlineOn BETWEEN :from AND :to')
            ->setParameter('owner', $owner)->setParameter('from', $from)->setParameter('to', $to)
            ->orderBy('o.deadlineOn', 'ASC')->addOrderBy('o.id', 'ASC')
            ->getQuery()->getResult(), JobOffer::class);
    }

    /**
     * Offres au même intitulé chez la même entreprise, hors `$excluding` : doublon potentiel, sans blocage (BR-11).
     * @return list<JobOffer>
     */
    public function findSimilar(User $owner, Company $company, string $title, ?JobOffer $excluding = null): array
    {
        $query = $this->createQueryBuilder('o')
            ->where('o.owner = :owner')->andWhere('o.company = :company')->andWhere('LOWER(o.title) = :title')
            ->setParameter('owner', $owner)->setParameter('company', $company)->setParameter('title', mb_strtolower(trim($title)));
        if (null !== $excluding) {
            $query->andWhere('o.id <> :excluded')->setParameter('excluded', $excluding->getId());
        }

        return QueryResults::entities($query->getQuery()->getResult(), JobOffer::class);
    }

    public function findOwned(User $owner, string $id): ?JobOffer
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * @return array{0: list<JobOffer>, 1: int}
     */
    public function paginate(User $owner, ?string $query, ?Company $company, int $page, int $perPage): array
    {
        $qb = $this->createQueryBuilder('o')->where('o.owner = :owner')->setParameter('owner', $owner);
        if (null !== $query && '' !== trim($query)) {
            $qb->andWhere('LOWER(o.title) LIKE :q')->setParameter('q', '%'.mb_strtolower(trim($query)).'%');
        }
        if (null !== $company) {
            $qb->andWhere('o.company = :company')->setParameter('company', $company);
        }
        $total = (int) (clone $qb)->select('COUNT(o.id)')->getQuery()->getSingleScalarResult();
        $items = QueryResults::entities($qb->orderBy('o.title', 'ASC')
            ->setFirstResult(Page::offset($page, $perPage))
            ->setMaxResults($perPage)
            ->getQuery()->getResult(), JobOffer::class);

        return [$items, $total];
    }

    /** Offres dont l'URL source est identique (détection de doublon, BR-11). */
    public function findBySourceUrl(User $owner, string $url): ?JobOffer
    {
        return $this->findOneBy(['owner' => $owner, 'sourceUrl' => $url]);
    }
}
