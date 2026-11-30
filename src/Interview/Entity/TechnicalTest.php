<?php

declare(strict_types=1);

namespace App\Interview\Entity;

use App\Identity\Entity\User;
use App\Interview\Enum\TestResult;
use App\Interview\Enum\TestStatus;
use App\Interview\Repository\TechnicalTestRepository;
use App\Recruitment\Entity\Application;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Test technique avec échéance, statut et résultat (BR-33). */
#[ORM\Entity(repositoryClass: TechnicalTestRepository::class)]
#[ORM\Table(name: 'technical_test')]
class TechnicalTest
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT)]
    private ?string $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'owner_id', nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\ManyToOne(targetEntity: Application::class)]
    #[ORM\JoinColumn(name: 'application_id', nullable: false, onDelete: 'CASCADE')]
    private Application $application;

    #[ORM\Column(length: 120, nullable: true)]
    private ?string $platform = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $instructions = null;

    #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $dueOn = null;

    #[ORM\Column(type: 'string', enumType: TestStatus::class, length: 12)]
    private TestStatus $status = TestStatus::AReealiser;

    #[ORM\Column(type: 'string', enumType: TestResult::class, length: 16)]
    private TestResult $result = TestResult::EnAttente;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $notes = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    public function __construct(User $owner, Application $application, \DateTimeImmutable $now)
    {
        $this->owner = $owner;
        $this->application = $application;
        $this->updatedAt = $now;
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getApplication(): Application { return $this->application; }
    public function getPlatform(): ?string { return $this->platform; }
    public function getInstructions(): ?string { return $this->instructions; }
    public function getDueOn(): ?\DateTimeImmutable { return $this->dueOn; }
    public function getStatus(): TestStatus { return $this->status; }
    public function getResult(): TestResult { return $this->result; }
    public function getNotes(): ?string { return $this->notes; }
    public function getUpdatedAt(): \DateTimeImmutable { return $this->updatedAt; }

    /** En retard : à réaliser et échéance dépassée (UC-10). */
    public function isOverdue(\DateTimeImmutable $today): bool
    {
        return TestStatus::AReealiser === $this->status && null !== $this->dueOn && $this->dueOn < $today;
    }

    public function update(?string $platform, ?string $instructions, ?\DateTimeImmutable $dueOn, TestStatus $status, TestResult $result, ?string $notes, \DateTimeImmutable $now): void
    {
        $this->platform = self::nullIfBlank($platform);
        $this->instructions = self::nullIfBlank($instructions);
        $this->dueOn = $dueOn;
        $this->status = $status;
        $this->result = $result;
        $this->notes = self::nullIfBlank($notes);
        $this->updatedAt = $now;
    }

    private static function nullIfBlank(?string $value): ?string
    {
        return null === $value || '' === trim($value) ? null : trim($value);
    }
}
