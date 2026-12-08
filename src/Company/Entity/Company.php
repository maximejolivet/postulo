<?php

declare(strict_types=1);

namespace App\Company\Entity;

use App\Company\Enum\CompanyType;
use App\Company\Repository\CompanyRepository;
use App\Identity\Entity\User;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Entreprise (BR-01, BR-04). Isolée par utilisateur. */
#[ORM\Entity(repositoryClass: CompanyRepository::class)]
#[ORM\Table(name: 'company')]
#[ORM\Index(name: 'company_owner_name_idx', columns: ['owner_id', 'name'])]
class Company
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT)]
    private ?string $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'owner_id', nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\Column(length: 200)]
    private string $name;

    #[ORM\Column(type: 'string', enumType: CompanyType::class, length: 30)]
    private CompanyType $type;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $website = null;

    #[ORM\Column(length: 120, nullable: true)]
    private ?string $sector = null;

    #[ORM\Column(length: 120, nullable: true)]
    private ?string $city = null;

    #[ORM\Column(length: 120, nullable: true)]
    private ?string $country = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $notes = null;

    /** Logo carré : nom physique dans le stockage privé (null = initiales affichées). */
    #[ORM\Column(length: 80, nullable: true)]
    private ?string $logoPath = null;

    #[ORM\Column(length: 60, nullable: true)]
    private ?string $logoMime = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    public function __construct(User $owner, string $name, CompanyType $type)
    {
        $this->owner = $owner;
        $this->name = trim($name);
        $this->type = $type;
        $this->createdAt = $this->updatedAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getName(): string { return $this->name; }
    public function getType(): CompanyType { return $this->type; }
    public function getWebsite(): ?string { return $this->website; }
    public function getSector(): ?string { return $this->sector; }
    public function getCity(): ?string { return $this->city; }
    public function getCountry(): ?string { return $this->country; }
    public function getNotes(): ?string { return $this->notes; }
    public function getCreatedAt(): \DateTimeImmutable { return $this->createdAt; }
    public function getUpdatedAt(): \DateTimeImmutable { return $this->updatedAt; }

    public function hasLogo(): bool { return null !== $this->logoPath; }
    public function getLogoPath(): ?string { return $this->logoPath; }
    public function getLogoMime(): ?string { return $this->logoMime; }

    /** Remplace le logo : renvoie l'ancien chemin pour suppression du fichier. */
    public function setLogo(string $path, string $mime, \DateTimeImmutable $now): ?string
    {
        $previous = $this->logoPath;
        $this->logoPath = $path;
        $this->logoMime = $mime;
        $this->updatedAt = $now;

        return $previous;
    }

    /** Retire le logo : renvoie l'ancien chemin pour suppression du fichier. */
    public function clearLogo(\DateTimeImmutable $now): ?string
    {
        $previous = $this->logoPath;
        $this->logoPath = null;
        $this->logoMime = null;
        $this->updatedAt = $now;

        return $previous;
    }

    public function update(string $name, CompanyType $type, ?string $website, ?string $sector, ?string $city, ?string $country, ?string $notes): void
    {
        $this->name = trim($name);
        $this->type = $type;
        $this->website = $this->nullIfBlank($website);
        $this->sector = $this->nullIfBlank($sector);
        $this->city = $this->nullIfBlank($city);
        $this->country = $this->nullIfBlank($country);
        $this->notes = $this->nullIfBlank($notes);
        $this->updatedAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    private function nullIfBlank(?string $value): ?string
    {
        $value = null === $value ? null : trim($value);

        return '' === $value || null === $value ? null : $value;
    }
}
