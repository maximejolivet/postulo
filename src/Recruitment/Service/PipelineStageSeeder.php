<?php

declare(strict_types=1);

namespace App\Recruitment\Service;

use App\Identity\Entity\User;
use App\Recruitment\Entity\PipelineStage;
use App\Recruitment\Enum\StageCategory;
use App\Recruitment\Repository\PipelineStageRepository;
use Doctrine\ORM\EntityManagerInterface;

/** Crée le pipeline initial de CLAUDE.md pour un nouvel utilisateur (une seule fois). */
final class PipelineStageSeeder
{
    /**
     * @var list<array{0: string, 1: StageCategory}>
     */
    public const DEFAULT_STAGES = [
        ['Entreprise identifiée', StageCategory::Ouverte],
        ['À contacter', StageCategory::Ouverte],
        ['Dossier de compétences', StageCategory::Ouverte],
        ['Candidature envoyée', StageCategory::Ouverte],
        ['En attente de réponse', StageCategory::Ouverte],
        ['Premier échange RH', StageCategory::Ouverte],
        ['Entretien technique', StageCategory::Ouverte],
        ['Test technique', StageCategory::Ouverte],
        ['Entretien final', StageCategory::Ouverte],
        ['Proposition salariale', StageCategory::Ouverte],
        ['Négociation', StageCategory::Ouverte],
        ['Embauché', StageCategory::Gagnee],
        ['Refusé', StageCategory::Perdue],
        ['Abandonné', StageCategory::Perdue],
        ['En pause / vivier', StageCategory::Suspendue],
    ];

    /** Position de « Candidature envoyée » dans le pipeline initial : pas de date d'envoi requise jusqu'ici. */
    public const LAST_PRE_SEND_POSITION = 3;

    public function __construct(
        private readonly PipelineStageRepository $stages,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    public function seedDefaults(User $owner): void
    {
        if ($this->stages->countForOwner($owner) > 0) {
            return;
        }
        foreach (self::DEFAULT_STAGES as $position => [$label, $category]) {
            // Les trois premières étapes (jusqu'à « Candidature envoyée » incluse) ne réclament pas de date d'envoi.
            $this->entityManager->persist(new PipelineStage($owner, $label, $position, $category, $position > self::LAST_PRE_SEND_POSITION));
        }
        $this->entityManager->flush();
    }
}
