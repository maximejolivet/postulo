<?php

declare(strict_types=1);

namespace App\Recruitment\Repository;

use App\Identity\Entity\User;
use App\Recruitment\Entity\MessageTemplate;
use App\Shared\Persistence\QueryResults;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<MessageTemplate> */
final class MessageTemplateRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, MessageTemplate::class);
    }

    /**
     * @return list<MessageTemplate>
     */
    public function findForOwner(User $owner): array
    {
        return QueryResults::entities($this->createQueryBuilder('m')
            ->where('m.owner = :owner')->setParameter('owner', $owner)
            ->orderBy('m.name', 'ASC')->addOrderBy('m.id', 'ASC')
            ->getQuery()->getResult(), MessageTemplate::class);
    }

    public function findOwned(User $owner, string $id): ?MessageTemplate
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }
}
