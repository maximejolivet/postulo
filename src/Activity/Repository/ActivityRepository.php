<?php

declare(strict_types=1);

namespace App\Activity\Repository;

use App\Activity\Entity\Activity;
use App\Activity\Enum\ActivityType;
use App\Company\Entity\Company;
use App\Recruitment\Entity\Application;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<Activity> */
class ActivityRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Activity::class);
    }

    /**
     * @return list<Activity> chronologie inverse (la plus récente d'abord)
     */
    public function findForApplication(Application $application): array
    {
        return $this->findBy(['application' => $application], ['occurredAt' => 'DESC', 'id' => 'DESC']);
    }

    /** Date du dernier échange (hors notes) sur les candidatures de l'entreprise, recruteuse ou cliente finale (UC-23). */
    public function lastExchangeAt(Company $company): ?\DateTimeImmutable
    {
        $value = $this->createQueryBuilder('a')
            ->select('MAX(a.occurredAt)')
            ->join('a.application', 'app')
            ->where('app.company = :company OR app.endClientCompany = :company')
            ->andWhere('a.type != :note')
            ->setParameter('company', $company)
            ->setParameter('note', ActivityType::Note)
            ->getQuery()->getSingleScalarResult();

        return null === $value ? null : new \DateTimeImmutable((string) $value, new \DateTimeZone('UTC'));
    }
}
