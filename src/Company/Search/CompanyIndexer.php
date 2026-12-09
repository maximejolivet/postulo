<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Company\Entity\Company;
use App\Company\Repository\ContactRepository;
use App\Shared\Search\SearchUnavailable;
use Psr\Log\LoggerInterface;

/**
 * Indexe une entreprise à partir de MariaDB. Un échec est journalisé sans contenu (BR-62) et n'annule jamais l'écriture (BR-65).
 * Renommer une entreprise met aussi à jour le nom affiché sur ses contacts.
 */
final class CompanyIndexer
{
    public function __construct(
        private readonly CompanySearchIndex $index,
        private readonly ContactRepository $contacts,
        private readonly ContactIndexer $contactIndexer,
        private readonly LoggerInterface $logger,
    ) {
    }

    public function reindex(Company $company): void
    {
        try {
            $this->index->index($this->document($company));
        } catch (SearchUnavailable) {
            $this->logger->warning('Indexation de recherche différée : index indisponible.', ['company_id' => $company->getId()]);
        }
        foreach ($this->contacts->findBy(['company' => $company]) as $contact) {
            $this->contactIndexer->reindex($contact);
        }
    }

    public function remove(Company $company): void
    {
        try {
            $this->index->delete((string) $company->getId());
        } catch (SearchUnavailable) {
            $this->logger->warning('Suppression de l\'index de recherche différée : index indisponible.', ['company_id' => $company->getId()]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function document(Company $company): array
    {
        return [
            'id' => (string) $company->getId(),
            'owner_id' => (string) $company->getOwner()->getId(),
            'type' => $company->getType()->value,
            'name' => $company->getName(),
            'sector' => $company->getSector(),
            'location' => trim(implode(' ', array_filter([$company->getCity(), $company->getCountry()]))),
            'notes' => $company->getNotes(),
            'updated_at' => $company->getUpdatedAt()->format(\DATE_ATOM),
        ];
    }
}
