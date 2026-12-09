<?php

declare(strict_types=1);

namespace App\Recruitment\Entity;

use App\Identity\Entity\User;
use App\Recruitment\Enum\StageCategory;
use App\Recruitment\Repository\PipelineStageRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Étape du pipeline, configurable par utilisateur (BR-18, BR-20). */
#[ORM\Entity(repositoryClass: PipelineStageRepository::class)]
#[ORM\Table(name: 'pipeline_stage')]
#[ORM\UniqueConstraint(name: 'pipeline_stage_owner_position_key', columns: ['owner_id', 'position'])]
class PipelineStage
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT)]
    private ?string $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'owner_id', nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\Column(length: 80)]
    private string $label;

    #[ORM\Column(type: Types::SMALLINT)]
    private int $position;

    #[ORM\Column(type: 'string', enumType: StageCategory::class, length: 12)]
    private StageCategory $category;

    /** Désactivation (et non suppression) : l'historique reste lisible (BR-20). */
    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $archivedAt = null;

    /** Avertissement BR-22 : une candidature à cette étape doit avoir une date d'envoi. */
    #[ORM\Column(type: Types::BOOLEAN, options: ['default' => true])]
    private bool $sentDateRequired = true;

    public function __construct(User $owner, string $label, int $position, StageCategory $category, bool $sentDateRequired = true)
    {
        $this->owner = $owner;
        $this->label = $label;
        $this->position = $position;
        $this->category = $category;
        $this->sentDateRequired = $sentDateRequired;
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getLabel(): string { return $this->label; }
    public function getPosition(): int { return $this->position; }
    public function getCategory(): StageCategory { return $this->category; }
    public function getArchivedAt(): ?\DateTimeImmutable { return $this->archivedAt; }
    public function isActive(): bool { return null === $this->archivedAt; }
    public function isSentDateRequired(): bool { return $this->sentDateRequired; }

    public function setSentDateRequired(bool $required): void { $this->sentDateRequired = $required; }
    public function rename(string $label): void { $this->label = $label; }
    public function moveTo(int $position): void { $this->position = $position; }
    public function archive(\DateTimeImmutable $now): void { $this->archivedAt = $now; }
    public function restore(): void { $this->archivedAt = null; }
}
