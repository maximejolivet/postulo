<?php

declare(strict_types=1);

namespace App\Recruitment\Entity;

use App\Identity\Entity\User;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Historique append-only des changements d'étape (BR-16, BR-23). */
#[ORM\Entity]
#[ORM\Table(name: 'stage_history')]
#[ORM\Index(name: 'stage_history_application_idx', columns: ['application_id', 'changed_at'])]
class StageHistory
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT)]
    private ?string $id = null;

    #[ORM\ManyToOne(targetEntity: Application::class)]
    #[ORM\JoinColumn(name: 'application_id', nullable: false, onDelete: 'CASCADE')]
    private Application $application;

    #[ORM\ManyToOne(targetEntity: PipelineStage::class)]
    #[ORM\JoinColumn(name: 'from_stage_id', nullable: true, onDelete: 'RESTRICT')]
    private ?PipelineStage $fromStage;

    #[ORM\ManyToOne(targetEntity: PipelineStage::class)]
    #[ORM\JoinColumn(name: 'to_stage_id', nullable: false, onDelete: 'RESTRICT')]
    private PipelineStage $toStage;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'changed_by_id', nullable: false, onDelete: 'RESTRICT')]
    private User $changedBy;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $changedAt;

    public function __construct(Application $application, ?PipelineStage $fromStage, PipelineStage $toStage, User $changedBy, \DateTimeImmutable $changedAt)
    {
        $this->application = $application;
        $this->fromStage = $fromStage;
        $this->toStage = $toStage;
        $this->changedBy = $changedBy;
        $this->changedAt = $changedAt;
    }

    public function getId(): ?string { return $this->id; }
    public function getApplication(): Application { return $this->application; }
    public function getFromStage(): ?PipelineStage { return $this->fromStage; }
    public function getToStage(): PipelineStage { return $this->toStage; }
    public function getChangedAt(): \DateTimeImmutable { return $this->changedAt; }
}
