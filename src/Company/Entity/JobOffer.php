<?php

declare(strict_types=1);

namespace App\Company\Entity;

use App\Company\Repository\JobOfferRepository;
use App\Identity\Entity\User;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Offre d'emploi (BR-06). Le texte de description est une donnée, jamais une instruction (BR-60). */
#[ORM\Entity(repositoryClass: JobOfferRepository::class)]
#[ORM\Table(name: 'job_offer')]
class JobOffer
{
    public const CONTRACT_TYPES = ['CDI', 'CDD', 'freelance', 'portage', 'alternance', 'stage', 'autre'];

    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT)]
    private ?string $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'owner_id', nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\ManyToOne(targetEntity: Company::class)]
    #[ORM\JoinColumn(name: 'company_id', nullable: false, onDelete: 'RESTRICT')]
    private Company $company;

    #[ORM\Column(length: 200)]
    private string $title;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $sourceUrl = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $description = null;

    #[ORM\Column(length: 200, nullable: true)]
    private ?string $location = null;

    #[ORM\Column(length: 30, nullable: true)]
    private ?string $contractType = null;

    /** Montants en décimal exact (BR-36) : chaîne côté PHP, jamais de flottant. */
    #[ORM\Column(type: Types::DECIMAL, precision: 12, scale: 2, nullable: true)]
    private ?string $announcedSalaryMin = null;

    #[ORM\Column(type: Types::DECIMAL, precision: 12, scale: 2, nullable: true)]
    private ?string $announcedSalaryMax = null;

    #[ORM\Column(length: 3, options: ['fixed' => true])]
    private string $currency = 'EUR';

    #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $publishedOn = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    /** Date limite de candidature (facultative, alimente « À traiter »). */
    #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $deadlineOn = null;

    public function __construct(User $owner, Company $company, string $title)
    {
        $this->owner = $owner;
        $this->company = $company;
        $this->title = trim($title);
        $this->createdAt = $this->updatedAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getCompany(): Company { return $this->company; }
    public function getTitle(): string { return $this->title; }
    public function getSourceUrl(): ?string { return $this->sourceUrl; }
    public function getDescription(): ?string { return $this->description; }
    public function getLocation(): ?string { return $this->location; }
    public function getContractType(): ?string { return $this->contractType; }
    public function getAnnouncedSalaryMin(): ?string { return $this->announcedSalaryMin; }
    public function getAnnouncedSalaryMax(): ?string { return $this->announcedSalaryMax; }
    public function getCurrency(): string { return $this->currency; }
    public function getPublishedOn(): ?\DateTimeImmutable { return $this->publishedOn; }
    public function getCreatedAt(): \DateTimeImmutable { return $this->createdAt; }
    public function getUpdatedAt(): \DateTimeImmutable { return $this->updatedAt; }
    public function getDeadlineOn(): ?\DateTimeImmutable { return $this->deadlineOn; }

    public function setDeadlineOn(?\DateTimeImmutable $date, \DateTimeImmutable $now): void
    {
        $this->deadlineOn = $date;
        $this->updatedAt = $now;
    }

    public function update(Company $company, string $title, ?string $sourceUrl, ?string $description, ?string $location, ?string $contractType, ?string $salaryMin, ?string $salaryMax, ?\DateTimeImmutable $publishedOn): void
    {
        $this->company = $company;
        $this->title = trim($title);
        $this->sourceUrl = $this->nullIfBlank($sourceUrl);
        $this->description = $this->nullIfBlank($description);
        $this->location = $this->nullIfBlank($location);
        $this->contractType = $this->nullIfBlank($contractType);
        $this->announcedSalaryMin = \App\Shared\Api\Money::normalize($salaryMin);
        $this->announcedSalaryMax = \App\Shared\Api\Money::normalize($salaryMax);
        $this->publishedOn = $publishedOn;
        $this->updatedAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    private function nullIfBlank(?string $value): ?string
    {
        $value = null === $value ? null : trim($value);

        return '' === $value || null === $value ? null : $value;
    }
}
