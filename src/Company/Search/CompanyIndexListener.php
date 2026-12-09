<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Company\Entity\Company;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsEntityListener;
use Doctrine\ORM\Events;

/**
 * Maintient l'index des entreprises à chaque écriture, y compris l'import CSV et la fusion (UC-22).
 * Les écritures passent par l'ORM : aucun appel explicite n'est nécessaire dans les contrôleurs.
 */
#[AsEntityListener(event: Events::postPersist, method: 'postPersist', entity: Company::class)]
#[AsEntityListener(event: Events::postUpdate, method: 'postUpdate', entity: Company::class)]
#[AsEntityListener(event: Events::postRemove, method: 'postRemove', entity: Company::class)]
final class CompanyIndexListener
{
    public function __construct(private readonly CompanyIndexer $indexer)
    {
    }

    public function postPersist(Company $company): void
    {
        $this->indexer->reindex($company);
    }

    public function postUpdate(Company $company): void
    {
        $this->indexer->reindex($company);
    }

    public function postRemove(Company $company): void
    {
        $this->indexer->remove($company);
    }
}
