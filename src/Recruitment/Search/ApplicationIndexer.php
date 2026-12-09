<?php

declare(strict_types=1);

namespace App\Recruitment\Search;

use App\Activity\Repository\ActivityRepository;
use App\Recruitment\Entity\Application;
use App\Shared\Search\SearchUnavailable;
use Psr\Log\LoggerInterface;

/**
 * Construit le document d'indexation à partir de MariaDB et l'envoie à l'index (BR-63, BR-65).
 * Un échec d'indexation est journalisé sans contenu (BR-62) et n'annule jamais l'écriture métier.
 */
final class ApplicationIndexer
{
    public function __construct(
        private readonly ApplicationSearchIndex $index,
        private readonly ActivityRepository $activities,
        private readonly LoggerInterface $logger,
    ) {
    }

    public function reindex(Application $application): void
    {
        try {
            $this->index->index($this->document($application));
        } catch (SearchUnavailable) {
            $this->logger->warning('Indexation de recherche différée : index indisponible.', ['application_id' => $application->getId()]);
        }
    }

    public function remove(Application $application): void
    {
        try {
            $this->index->delete((string) $application->getId());
        } catch (SearchUnavailable) {
            $this->logger->warning('Suppression de l\'index de recherche différée : index indisponible.', ['application_id' => $application->getId()]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function document(Application $application): array
    {
        $activityTexts = [];
        foreach ($this->activities->findForApplication($application) as $activity) {
            if (null !== $activity->getContent()) {
                $activityTexts[] = $activity->getContent();
            }
        }
        $contactNames = array_map(static fn ($contact): string => $contact->getDisplayName(), $application->getContacts()->toArray());

        return [
            'id' => (string) $application->getId(),
            'owner_id' => (string) $application->getOwner()->getId(),
            'title' => $application->getTitle(),
            'company_name' => $application->getCompany()->getName(),
            'end_client_company_name' => $application->getEndClientCompany()?->getName(),
            'offer_title' => $application->getJobOffer()?->getTitle(),
            'contact_names' => implode(' ', $contactNames),
            'notes' => trim(implode("\n", array_filter([$application->getNotes(), ...$activityTexts]))),
            'updated_at' => $application->getUpdatedAt()->format(\DATE_ATOM),
        ];
    }
}
