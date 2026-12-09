<?php

declare(strict_types=1);

namespace App\Company\Entity;

use App\Company\Repository\ContactRepository;
use App\Identity\Entity\User;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Contact (BR-05). Rattachement facultatif à une entreprise. */
#[ORM\Entity(repositoryClass: ContactRepository::class)]
#[ORM\Table(name: 'contact')]
class Contact
{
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

    #[ORM\Column(length: 120, nullable: true)]
    private ?string $firstName = null;

    #[ORM\Column(length: 120)]
    private string $lastName;

    #[ORM\Column(length: 160, nullable: true)]
    private ?string $jobTitle = null;

    #[ORM\Column(length: 180, nullable: true)]
    private ?string $email = null;

    #[ORM\Column(length: 40, nullable: true)]
    private ?string $phone = null;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $linkedinUrl = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $notes = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    /** Date à laquelle reprendre contact (facultative, alimente l'agenda). */
    #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $recontactOn = null;

    public function __construct(User $owner, Company $company, string $lastName)
    {
        $this->owner = $owner;
        $this->company = $company;
        $this->lastName = trim($lastName);
        $this->createdAt = $this->updatedAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getCompany(): Company { return $this->company; }
    public function getFirstName(): ?string { return $this->firstName; }
    public function getLastName(): string { return $this->lastName; }
    public function getJobTitle(): ?string { return $this->jobTitle; }
    public function getEmail(): ?string { return $this->email; }
    public function getPhone(): ?string { return $this->phone; }
    public function getLinkedinUrl(): ?string { return $this->linkedinUrl; }
    public function getNotes(): ?string { return $this->notes; }
    public function getCreatedAt(): \DateTimeImmutable { return $this->createdAt; }
    public function getUpdatedAt(): \DateTimeImmutable { return $this->updatedAt; }
    public function getRecontactOn(): ?\DateTimeImmutable { return $this->recontactOn; }

    public function setRecontactOn(?\DateTimeImmutable $date, \DateTimeImmutable $now): void
    {
        $this->recontactOn = $date;
        $this->updatedAt = $now;
    }

    public function getDisplayName(): string
    {
        return trim(($this->firstName ?? '').' '.$this->lastName);
    }

    public function update(string $lastName, ?string $firstName, Company $company, ?string $jobTitle, ?string $email, ?string $phone, ?string $linkedinUrl, ?string $notes): void
    {
        $this->lastName = trim($lastName);
        $this->firstName = $this->nullIfBlank($firstName);
        $this->company = $company;
        $this->jobTitle = $this->nullIfBlank($jobTitle);
        $this->email = null === $this->nullIfBlank($email) ? null : mb_strtolower(trim((string) $email));
        $this->phone = $this->nullIfBlank($phone);
        $this->linkedinUrl = $this->nullIfBlank($linkedinUrl);
        $this->notes = $this->nullIfBlank($notes);
        $this->updatedAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    private function nullIfBlank(?string $value): ?string
    {
        $value = null === $value ? null : trim($value);

        return '' === $value || null === $value ? null : $value;
    }
}
