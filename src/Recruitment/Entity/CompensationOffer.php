<?php

declare(strict_types=1);

namespace App\Recruitment\Entity;

use App\Identity\Entity\User;
use App\Recruitment\Enum\CompensationStatus;
use App\Recruitment\Enum\EmployeeCategory;
use App\Recruitment\Repository\CompensationOfferRepository;
use App\Shared\Api\DomainRuleViolation;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * Proposition salariale (UC-15, BR-35 à BR-39). Append-only : une nouvelle proposition ne remplace jamais
 * une précédente, et seul un brouillon reste modifiable.
 */
#[ORM\Entity(repositoryClass: CompensationOfferRepository::class)]
#[ORM\Table(name: 'compensation_offer')]
#[ORM\Index(name: 'compensation_application_idx', columns: ['application_id', 'received_on'])]
class CompensationOffer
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

    #[ORM\Column(type: 'string', enumType: CompensationStatus::class, length: 20)]
    private CompensationStatus $status = CompensationStatus::Brouillon;

    /** Décimal exact, chaîne côté PHP (BR-36). */
    #[ORM\Column(type: Types::DECIMAL, precision: 12, scale: 2, nullable: true)]
    private ?string $fixedSalaryAnnual = null;

    #[ORM\Column(length: 3, options: ['fixed' => true])]
    private string $currency = 'EUR';

    #[ORM\Column(type: Types::DECIMAL, precision: 12, scale: 2, nullable: true)]
    private ?string $variableAmount = null;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $variableDescription = null;

    #[ORM\Column(type: 'string', enumType: EmployeeCategory::class, length: 10)]
    private EmployeeCategory $employeeCategory = EmployeeCategory::Inconnu;

    #[ORM\Column(length: 200, nullable: true)]
    private ?string $collectiveAgreement = null;

    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    private ?int $remoteDaysPerWeek = null;

    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    private ?int $paidLeaveDays = null;

    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    private ?int $rttDays = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $benefits = null;

    #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $receivedOn = null;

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
    public function getStatus(): CompensationStatus { return $this->status; }
    public function getFixedSalaryAnnual(): ?string { return $this->fixedSalaryAnnual; }
    public function getCurrency(): string { return $this->currency; }
    public function getVariableAmount(): ?string { return $this->variableAmount; }
    public function getVariableDescription(): ?string { return $this->variableDescription; }
    public function getEmployeeCategory(): EmployeeCategory { return $this->employeeCategory; }
    public function getCollectiveAgreement(): ?string { return $this->collectiveAgreement; }
    public function getRemoteDaysPerWeek(): ?int { return $this->remoteDaysPerWeek; }
    public function getPaidLeaveDays(): ?int { return $this->paidLeaveDays; }
    public function getRttDays(): ?int { return $this->rttDays; }
    public function getBenefits(): ?string { return $this->benefits; }
    public function getReceivedOn(): ?\DateTimeImmutable { return $this->receivedOn; }
    public function getUpdatedAt(): \DateTimeImmutable { return $this->updatedAt; }

    /** Modifie le contenu d'une proposition : uniquement au statut brouillon (BR-35). */
    public function update(
        CompensationStatus $status,
        ?string $fixedSalaryAnnual,
        string $currency,
        ?string $variableAmount,
        ?string $variableDescription,
        EmployeeCategory $employeeCategory,
        ?string $collectiveAgreement,
        ?int $remoteDaysPerWeek,
        ?int $paidLeaveDays,
        ?int $rttDays,
        ?string $benefits,
        ?\DateTimeImmutable $receivedOn,
        \DateTimeImmutable $now,
    ): void {
        if (CompensationStatus::Brouillon !== $this->status) {
            throw new DomainRuleViolation('Une proposition enregistrée ne se modifie plus : créez une nouvelle proposition.');
        }
        if (CompensationStatus::Brouillon !== $status && null === $fixedSalaryAnnual) {
            throw new DomainRuleViolation('Le salaire fixe brut annuel est obligatoire hors brouillon.');
        }
        if (null !== $remoteDaysPerWeek && ($remoteDaysPerWeek < 0 || $remoteDaysPerWeek > 7)) {
            throw new DomainRuleViolation('Le télétravail doit être compris entre 0 et 7 jours par semaine.');
        }

        $this->status = $status;
        $this->fixedSalaryAnnual = \App\Shared\Api\Money::normalize($fixedSalaryAnnual);
        $this->currency = $currency;
        $this->variableAmount = \App\Shared\Api\Money::normalize($variableAmount);
        $this->variableDescription = self::nullIfBlank($variableDescription);
        $this->employeeCategory = $employeeCategory;
        $this->collectiveAgreement = self::nullIfBlank($collectiveAgreement);
        $this->remoteDaysPerWeek = $remoteDaysPerWeek;
        $this->paidLeaveDays = $paidLeaveDays;
        $this->rttDays = $rttDays;
        $this->benefits = self::nullIfBlank($benefits);
        $this->receivedOn = $receivedOn;
        $this->updatedAt = $now;
    }

    /** Hors brouillon, seul le statut évolue : le contenu chiffré reste figé (BR-35). */
    public function changeStatus(CompensationStatus $status, \DateTimeImmutable $now): void
    {
        if (CompensationStatus::Brouillon !== $this->status && CompensationStatus::Brouillon === $status) {
            throw new DomainRuleViolation('Une proposition enregistrée ne peut pas revenir au brouillon.');
        }
        $this->status = $status;
        $this->updatedAt = $now;
    }

    private static function nullIfBlank(?string $value): ?string
    {
        return null === $value || '' === trim($value) ? null : trim($value);
    }
}
