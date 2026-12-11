<?php

declare(strict_types=1);

namespace App\Company\Service;

use App\Activity\Entity\Activity;
use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Company\Entity\JobOffer;
use App\Company\Search\CompanyIndexer;
use App\Recruitment\Entity\Application;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Search\ApplicationIndexer;
use App\Shared\Api\DomainRuleViolation;
use App\Task\Entity\Task;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Fusion de deux entreprises en double : toutes les données rattachées à `$drop` passent à `$keep`,
 * puis `$drop` est supprimée, dans une seule transaction.
 */
final class CompanyMerger
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly CompanyIndexer $companyIndexer,
        private readonly ApplicationRepository $applications,
        private readonly ApplicationIndexer $applicationIndexer,
    ) {
    }

    public function merge(Company $keep, Company $drop): void
    {
        if ($keep->getId() === $drop->getId()) {
            throw new DomainRuleViolation('Choisissez deux entreprises différentes.');
        }
        // Le logo de l'entreprise supprimée serait sinon orphelin sur le disque.
        if ($drop->hasLogo()) {
            throw new DomainRuleViolation('Retirez d’abord le logo de l’entreprise à fusionner.');
        }

        $this->entityManager->wrapInTransaction(function () use ($keep, $drop): void {
            $params = ['keep' => $keep, 'drop' => $drop];
            $moves = [
                'UPDATE '.Application::class.' e SET e.company = :keep WHERE e.company = :drop',
                'UPDATE '.Application::class.' e SET e.endClientCompany = :keep WHERE e.endClientCompany = :drop',
                'UPDATE '.Contact::class.' e SET e.company = :keep WHERE e.company = :drop',
                'UPDATE '.JobOffer::class.' e SET e.company = :keep WHERE e.company = :drop',
                'UPDATE '.Activity::class.' e SET e.company = :keep WHERE e.company = :drop',
                'UPDATE '.Task::class.' e SET e.company = :keep WHERE e.company = :drop',
            ];
            foreach ($moves as $dql) {
                $this->entityManager->createQuery($dql)->setParameters($params)->execute();
            }
            $this->entityManager->remove($drop);
            $this->entityManager->flush();
        });
        // Les contacts rattachés à `$keep` ont été déplacés par DQL, sans événement ORM : on réindexe l'entreprise et ses contacts.
        $this->companyIndexer->reindex($keep);
        // Les candidatures déplacées gardaient le nom de `$drop` dans l'index des candidatures.
        foreach ($this->applications->findForCompany($keep) as $application) {
            $this->applicationIndexer->reindex($application);
        }
    }
}
