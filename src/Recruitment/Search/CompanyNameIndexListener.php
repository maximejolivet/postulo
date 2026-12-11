<?php

declare(strict_types=1);

namespace App\Recruitment\Search;

use App\Company\Entity\Company;
use App\Recruitment\Repository\ApplicationRepository;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsEntityListener;
use Doctrine\ORM\Events;

/** L'index des candidatures copie le nom de l'entreprise : on le réindexe quand l'entreprise change. */
#[AsEntityListener(event: Events::postUpdate, method: 'postUpdate', entity: Company::class)]
final class CompanyNameIndexListener
{
    public function __construct(
        private readonly ApplicationRepository $applications,
        private readonly ApplicationIndexer $indexer,
    ) {
    }

    public function postUpdate(Company $company): void
    {
        foreach ($this->applications->findForCompany($company) as $application) {
            $this->indexer->reindex($application);
        }
    }
}
