<?php

declare(strict_types=1);

namespace App\Task\Entity;

use App\Company\Entity\Company;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Shared\Api\DomainRuleViolation;
use App\Task\Enum\TaskStatus;
use App\Task\Enum\TaskType;
use App\Task\Repository\TaskRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * Tâche, relance ou échéance (BR-27 à BR-29). Rattachée à une candidature ou une entreprise.
 * Indépendante de l'étape (BR-34).
 */
#[ORM\Entity(repositoryClass: TaskRepository::class)]
#[ORM\Table(name: 'task')]
#[ORM\Index(name: 'task_due_idx', columns: ['owner_id', 'status', 'due_on'])]
class Task
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT)]
    private ?string $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'owner_id', nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\ManyToOne(targetEntity: Application::class)]
    #[ORM\JoinColumn(name: 'application_id', nullable: true, onDelete: 'CASCADE')]
    private ?Application $application = null;

    #[ORM\ManyToOne(targetEntity: Company::class)]
    #[ORM\JoinColumn(name: 'company_id', nullable: true, onDelete: 'CASCADE')]
    private ?Company $company = null;

    #[ORM\Column(length: 200)]
    private string $title;

    /** Tâche de suivi créée automatiquement (ne compte pas comme action réelle pour BR-70). */
    #[ORM\Column(options: ['default' => false])]
    private bool $automatic = false;

    #[ORM\Column(type: 'string', enumType: TaskType::class, length: 20)]
    private TaskType $type;

    #[ORM\Column(type: 'string', enumType: TaskStatus::class, length: 12)]
    private TaskStatus $status = TaskStatus::AFaire;

    /** Échéance sans heure (BR-40). */
    #[ORM\Column(type: Types::DATE_IMMUTABLE)]
    private \DateTimeImmutable $dueOn;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $completedAt = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    public function __construct(User $owner, string $title, TaskType $type, \DateTimeImmutable $dueOn, ?Application $application, ?Company $company, \DateTimeImmutable $now)
    {
        if (null === $application && null === $company) {
            throw new DomainRuleViolation('Une tâche doit être rattachée à une candidature ou à une entreprise.');
        }
        $this->owner = $owner;
        $this->title = trim($title);
        $this->type = $type;
        $this->dueOn = $dueOn;
        $this->application = $application;
        $this->company = $company;
        $this->createdAt = $this->updatedAt = $now;
    }

    public function markAutomatic(): void { $this->automatic = true; }
    public function isAutomatic(): bool { return $this->automatic; }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getApplication(): ?Application { return $this->application; }
    public function getCompany(): ?Company { return $this->company; }
    public function getTitle(): string { return $this->title; }
    public function getType(): TaskType { return $this->type; }
    public function getStatus(): TaskStatus { return $this->status; }
    public function getDueOn(): \DateTimeImmutable { return $this->dueOn; }
    public function getCompletedAt(): ?\DateTimeImmutable { return $this->completedAt; }
    public function getCreatedAt(): \DateTimeImmutable { return $this->createdAt; }
    public function getUpdatedAt(): \DateTimeImmutable { return $this->updatedAt; }

    public function isOpen(): bool { return TaskStatus::AFaire === $this->status; }

    /** En retard : à faire et échéance antérieure au jour courant (BR-29). */
    public function isOverdue(\DateTimeImmutable $today): bool
    {
        return $this->isOpen() && $this->dueOn < $today;
    }

    public function update(string $title, TaskType $type, \DateTimeImmutable $dueOn, \DateTimeImmutable $now): void
    {
        $this->title = trim($title);
        $this->type = $type;
        $this->dueOn = $dueOn;
        $this->updatedAt = $now;
    }

    /** BR-28 : la date de réalisation est renseignée à la transition vers « terminée ». */
    public function complete(\DateTimeImmutable $now): void
    {
        $this->status = TaskStatus::Terminee;
        $this->completedAt = $now;
        $this->updatedAt = $now;
    }

    public function reopen(\DateTimeImmutable $now): void
    {
        $this->status = TaskStatus::AFaire;
        $this->completedAt = null;
        $this->updatedAt = $now;
    }

    public function cancel(\DateTimeImmutable $now): void
    {
        $this->status = TaskStatus::Annulee;
        $this->completedAt = null;
        $this->updatedAt = $now;
    }
}
