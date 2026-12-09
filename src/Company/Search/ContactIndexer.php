<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Company\Entity\Contact;
use App\Shared\Search\SearchUnavailable;
use Psr\Log\LoggerInterface;

/** Indexe un contact à partir de MariaDB (BR-62, BR-65 : échec journalisé, écriture préservée). */
final class ContactIndexer
{
    public function __construct(
        private readonly ContactSearchIndex $index,
        private readonly LoggerInterface $logger,
    ) {
    }

    public function reindex(Contact $contact): void
    {
        try {
            $this->index->index($this->document($contact));
        } catch (SearchUnavailable) {
            $this->logger->warning('Indexation de recherche différée : index indisponible.', ['contact_id' => $contact->getId()]);
        }
    }

    public function remove(Contact $contact): void
    {
        try {
            $this->index->delete((string) $contact->getId());
        } catch (SearchUnavailable) {
            $this->logger->warning('Suppression de l\'index de recherche différée : index indisponible.', ['contact_id' => $contact->getId()]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function document(Contact $contact): array
    {
        return [
            'id' => (string) $contact->getId(),
            'owner_id' => (string) $contact->getOwner()->getId(),
            'full_name' => $contact->getDisplayName(),
            'job_title' => $contact->getJobTitle(),
            'company_name' => $contact->getCompany()->getName(),
            'notes' => $contact->getNotes(),
            'updated_at' => $contact->getUpdatedAt()->format(\DATE_ATOM),
        ];
    }
}
