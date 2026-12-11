<?php

declare(strict_types=1);

namespace App\Document\Entity;

use App\Document\Enum\DocumentType;
use App\Document\Repository\DocumentRepository;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Document rattaché ou non à une candidature (BR-43 à BR-47). Le fichier vit hors de public/. */
#[ORM\Entity(repositoryClass: DocumentRepository::class)]
#[ORM\Table(name: 'document')]
#[ORM\Index(name: 'document_owner_application_idx', columns: ['owner_id', 'application_id'])]
class Document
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

    /** Offre d'emploi à laquelle le document se rattache (annonce, pièce jointe). */
    #[ORM\ManyToOne(targetEntity: \App\Company\Entity\JobOffer::class)]
    #[ORM\JoinColumn(name: 'job_offer_id', nullable: true, onDelete: 'SET NULL')]
    private ?\App\Company\Entity\JobOffer $jobOffer = null;

    /** Entreprise dont le document fait partie de la médiathèque (facultatif). */
    #[ORM\ManyToOne(targetEntity: \App\Company\Entity\Company::class)]
    #[ORM\JoinColumn(name: 'company_id', nullable: true, onDelete: 'RESTRICT')]
    private ?\App\Company\Entity\Company $company = null;

    #[ORM\Column(type: 'string', enumType: DocumentType::class, length: 30)]
    private DocumentType $type;

    #[ORM\Column(length: 200)]
    private string $label;

    /** Chemin relatif généré (UUID) : jamais le nom d'origine (BR-44). */
    #[ORM\Column(length: 255, unique: true)]
    private string $storagePath;

    #[ORM\Column(length: 255)]
    private string $originalName;

    #[ORM\Column(type: Types::INTEGER)]
    private int $sizeBytes;

    #[ORM\Column(length: 100)]
    private string $mimeType;

    #[ORM\Column(length: 64)]
    private string $sha256;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $uploadedAt;

    public function __construct(User $owner, ?Application $application, DocumentType $type, string $label, string $storagePath, string $originalName, int $sizeBytes, string $mimeType, string $sha256, \DateTimeImmutable $uploadedAt)
    {
        $this->owner = $owner;
        $this->application = $application;
        $this->type = $type;
        $this->label = $label;
        $this->storagePath = $storagePath;
        $this->originalName = $originalName;
        $this->sizeBytes = $sizeBytes;
        $this->mimeType = $mimeType;
        $this->sha256 = $sha256;
        $this->uploadedAt = $uploadedAt;
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getApplication(): ?Application { return $this->application; }
    public function getType(): DocumentType { return $this->type; }
    public function getJobOffer(): ?\App\Company\Entity\JobOffer { return $this->jobOffer; }
    public function linkToJobOffer(?\App\Company\Entity\JobOffer $offer): void { $this->jobOffer = $offer; }
    public function getCompany(): ?\App\Company\Entity\Company { return $this->company; }
    public function linkToCompany(?\App\Company\Entity\Company $company): void { $this->company = $company; }
    public function getLabel(): string { return $this->label; }
    public function getStoragePath(): string { return $this->storagePath; }
    public function getOriginalName(): string { return $this->originalName; }
    public function getSizeBytes(): int { return $this->sizeBytes; }
    public function getMimeType(): string { return $this->mimeType; }
    public function getSha256(): string { return $this->sha256; }
    public function getUploadedAt(): \DateTimeImmutable { return $this->uploadedAt; }
}
