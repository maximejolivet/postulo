<?php

declare(strict_types=1);

namespace App\Recruitment\Service;

use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\PipelineStage;
use App\Recruitment\Entity\StageHistory;
use App\Recruitment\Enum\StageCategory;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Repository\PipelineStageRepository;
use App\Recruitment\Search\ApplicationIndexer;
use App\Shared\Api\DomainRuleViolation;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Configuration des étapes du pipeline (US-125, BR-20). Aucune suppression définitive :
 * une étape se désactive, et ses candidatures sont réaffectées explicitement avant.
 */
final class PipelineStageConfigurator
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly PipelineStageRepository $stages,
        private readonly ApplicationRepository $applications,
        private readonly ApplicationIndexer $indexer,
    ) {
    }

    public function create(User $owner, string $label, StageCategory $category, bool $sentDateRequired): PipelineStage
    {
        // Positions contiguës de 0 à n-1 : la nouvelle étape va en fin de liste.
        $stage = new PipelineStage($owner, $label, $this->stages->countForOwner($owner), $category, $sentDateRequired);
        $this->entityManager->persist($stage);
        $this->entityManager->flush();

        return $stage;
    }

    public function update(PipelineStage $stage, ?string $label, ?bool $sentDateRequired): void
    {
        if (null !== $label) {
            $stage->rename($label);
        }
        if (null !== $sentDateRequired) {
            $stage->setSentDateRequired($sentDateRequired);
        }
        $this->entityManager->flush();
    }

    /**
     * @param list<string> $orderedIds identifiants de toutes les étapes de l'utilisateur, dans le nouvel ordre
     */
    public function reorder(User $owner, array $orderedIds): void
    {
        $byId = [];
        foreach ($this->stages->findAllForOwner($owner) as $stage) {
            $byId[(string) $stage->getId()] = $stage;
        }
        if (\count($orderedIds) !== \count($byId) || array_diff(array_keys($byId), $orderedIds) !== [] || \count(array_unique($orderedIds)) !== \count($orderedIds)) {
            throw new DomainRuleViolation('La liste doit contenir chaque étape de votre pipeline exactement une fois.');
        }

        $this->entityManager->wrapInTransaction(function () use ($orderedIds, $byId): void {
            // Deux passes : la contrainte d'unicité (owner, position) interdit d'écrire directement les positions finales.
            foreach ($orderedIds as $index => $id) {
                $byId[$id]->moveTo(-1 - $index);
            }
            $this->entityManager->flush();
            foreach ($orderedIds as $index => $id) {
                $byId[$id]->moveTo($index);
            }
            $this->entityManager->flush();
        });
    }

    /**
     * Désactive une étape. Si des candidatures y sont, elles sont réaffectées à $target (historique écrit).
     */
    public function disable(PipelineStage $stage, ?PipelineStage $target, User $actor, \DateTimeImmutable $now): void
    {
        if (!$stage->isActive()) {
            throw new DomainRuleViolation('Cette étape est déjà désactivée.');
        }
        $otherActive = array_filter(
            $this->stages->findActiveForOwner($actor),
            static fn (PipelineStage $other): bool => $other->getId() !== $stage->getId(),
        );
        if ([] === $otherActive) {
            throw new DomainRuleViolation('Au moins une étape active est requise.');
        }

        $used = $this->applications->findBy(['stage' => $stage]);
        if ([] !== $used) {
            if (null === $target || $target->getId() === $stage->getId() || !$target->isActive()) {
                throw new DomainRuleViolation(\sprintf('%d candidature(s) utilisent cette étape : choisissez une étape active de réaffectation.', \count($used)));
            }
        }

        $this->entityManager->wrapInTransaction(function () use ($stage, $target, $used, $actor, $now): void {
            if ([] !== $used) {
                $this->reassign($used, $target, $actor, $now);
            }
            $stage->archive($now);
            $this->entityManager->flush();
        });
    }

    public function restore(PipelineStage $stage): void
    {
        if ($stage->isActive()) {
            throw new DomainRuleViolation('Cette étape est déjà active.');
        }
        $stage->restore();
        $this->entityManager->flush();
    }

    /**
     * @param list<Application> $applications
     */
    private function reassign(array $applications, PipelineStage $target, User $actor, \DateTimeImmutable $now): void
    {
        $position = \count($this->applications->findBoardColumn($target));
        foreach ($applications as $application) {
            $closingReason = $application->getClosingReason();
            if ($target->getCategory()->closesApplication() && null === $closingReason) {
                throw new DomainRuleViolation(\sprintf('« %s » n’est pas une étape de clôture : réaffectez plutôt vers une étape ouverte.', $application->getTitle()));
            }

            $from = $application->getStage();
            $application->changeStage($target, $closingReason, $now);
            $application->setKanbanPosition($position++);
            $this->entityManager->persist(new StageHistory($application, $from, $target, $actor, $now));
        }
        $this->entityManager->flush();

        foreach ($applications as $application) {
            $this->indexer->reindex($application);
        }
    }
}
