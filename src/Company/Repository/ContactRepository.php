<?php

declare(strict_types=1);

namespace App\Company\Repository;

use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Identity\Entity\User;
use App\Shared\Api\Page;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;
use App\Shared\Persistence\QueryResults;

/** @extends ServiceEntityRepository<Contact> */
class ContactRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Contact::class);
    }

    public function findOwned(User $owner, string $id): ?Contact
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * @return array{0: list<Contact>, 1: int}
     */
    public function paginate(User $owner, ?string $query, ?Company $company, int $page, int $perPage): array
    {
        $qb = $this->createQueryBuilder('c')->where('c.owner = :owner')->setParameter('owner', $owner);
        if (null !== $query && '' !== trim($query)) {
            $qb->andWhere('(LOWER(c.lastName) LIKE :q OR LOWER(c.firstName) LIKE :q)')
                ->setParameter('q', '%'.mb_strtolower(trim($query)).'%');
        }
        if (null !== $company) {
            $qb->andWhere('c.company = :company')->setParameter('company', $company);
        }
        $total = (int) (clone $qb)->select('COUNT(c.id)')->getQuery()->getSingleScalarResult();
        $items = QueryResults::entities($qb->orderBy('c.lastName', 'ASC')
            ->setFirstResult(Page::offset($page, $perPage))
            ->setMaxResults($perPage)
            ->getQuery()->getResult(), Contact::class);

        return [$items, $total];
    }

    /**
     * @return list<Contact>
     * @param list<string> $ids
     */
    public function findByIdsForOwner(User $owner, array $ids): array
    {
        if ([] === $ids) {
            return [];
        }

        return QueryResults::entities($this->createQueryBuilder('c')
            ->where('c.owner = :owner')->andWhere('c.id IN (:ids)')
            ->setParameter('owner', $owner)->setParameter('ids', $ids)
            ->getQuery()->getResult(), Contact::class);
    }
}
