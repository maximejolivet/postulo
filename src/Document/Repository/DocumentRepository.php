<?php

declare(strict_types=1);

namespace App\Document\Repository;

use App\Document\Entity\Document;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/** @extends ServiceEntityRepository<Document> */
class DocumentRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Document::class);
    }

    public function findOwned(User $owner, string $id): ?Document
    {
        return $this->findOneBy(['id' => $id, 'owner' => $owner]);
    }

    /**
     * @return list<Document>
     */
    public function findForApplication(Application $application): array
    {
        return $this->findBy(['application' => $application], ['uploadedAt' => 'DESC', 'id' => 'DESC']);
    }

    /**
     * Bibliothèque de l'utilisateur, ou documents d'une candidature.
     * @return list<Document>
     */
    public function findLibrary(User $owner, ?Application $application): array
    {
        $criteria = ['owner' => $owner];
        if (null !== $application) {
            $criteria['application'] = $application;
        }

        return $this->findBy($criteria, ['uploadedAt' => 'DESC', 'id' => 'DESC']);
    }

    /**
     * @return list<Document> documents rattachés à une offre
     */
    public function findForJobOffer(User $owner, \App\Company\Entity\JobOffer $offer): array
    {
        return $this->findBy(['owner' => $owner, 'jobOffer' => $offer], ['uploadedAt' => 'DESC', 'id' => 'DESC']);
    }

    /**
     * Médiathèque d'une entreprise : documents de l'utilisateur rattachés à cette entreprise.
     * @return list<Document>
     */
    public function findForCompany(User $owner, \App\Company\Entity\Company $company): array
    {
        return $this->findBy(['owner' => $owner, 'company' => $company], ['uploadedAt' => 'DESC', 'id' => 'DESC']);
    }

    /**
     * @return list<Document> tous les documents d'un utilisateur, pour l'export et la suppression de compte
     */
    public function findAllForOwner(User $owner): array
    {
        return $this->findBy(['owner' => $owner], ['id' => 'ASC']);
    }
}
