<?php

declare(strict_types=1);

namespace App\Recruitment\Service;

use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\PipelineStage;
use App\Recruitment\Entity\StageHistory;
use App\Recruitment\Enum\ClosingReason;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Search\ApplicationIndexer;
use App\Shared\Api\DomainRuleViolation;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Changement d'étape et de position Kanban, persistés dans une seule transaction (BR-16).
 * Les positions d'une colonne sont toujours numérotées de 0 à n-1 sans trou.
 */
final class ApplicationPipeline
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly ApplicationRepository $applications,
        private readonly ApplicationIndexer $indexer,
    ) {
    }

    public function move(Application $application, PipelineStage $target, int $position, ?ClosingReason $reason, User $actor, \DateTimeImmutable $now): void
    {
        if (!$target->isActive()) {
            throw new DomainRuleViolation('Cette étape est désactivée.');
        }
        if ($application->isArchived()) {
            throw new DomainRuleViolation('Une candidature archivée doit être restaurée avant d’être déplacée.');
        }

        $this->entityManager->wrapInTransaction(function () use ($application, $target, $position, $reason, $actor, $now): void {
            $source = $application->getStage();
            $stageChanged = $source->getId() !== $target->getId();

            if ($stageChanged) {
                $application->changeStage($target, $reason, $now);
                $this->entityManager->persist(new StageHistory($application, $source, $target, $actor, $now));
                $this->renumber($this->applications->findBoardColumn($source, $application));
            }

            $column = $this->applications->findBoardColumn($target, $application);
            $position = max(0, min($position, \count($column)));
            array_splice($column, $position, 0, [$application]);
            $this->renumber($column);

            $this->entityManager->flush();
        });

        $this->indexer->reindex($application);
    }

    /**
     * @param list<Application> $column
     */
    private function renumber(array $column): void
    {
        foreach ($column as $index => $item) {
            $item->setKanbanPosition($index);
        }
    }
}
