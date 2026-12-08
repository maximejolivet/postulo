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
