<?php

declare(strict_types=1);

namespace App\Recruitment\Entity;

use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Company\Entity\JobOffer;
use App\Identity\Entity\User;
use App\Recruitment\Enum\ClosingReason;
use App\Recruitment\Enum\Channel;
use App\Recruitment\Enum\Origin;
use App\Recruitment\Enum\Priority;
use App\Recruitment\Enum\RecruitmentMode;
use App\Recruitment\Repository\ApplicationRepository;
use App\Shared\Api\DomainRuleViolation;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * Candidature (CLAUDE.md, « Modèle métier »). Une seule étape courante (BR-15).
 * La position Kanban est gérée par ApplicationPipeline, dans une transaction.
 */
#[ORM\Entity(repositoryClass: ApplicationRepository::class)]
#[ORM\Table(name: 'application')]
#[ORM\Index(name: 'application_board_idx', columns: ['owner_id', 'stage_id', 'kanban_position'])]
#[ORM\Index(name: 'application_state_idx', columns: ['owner_id', 'archived_at', 'closed_at'])]
class Application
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

    /** Client final facultatif, distinct de l'entreprise recruteuse (BR-13). */
    #[ORM\ManyToOne(targetEntity: Company::class)]
    #[ORM\JoinColumn(name: 'end_client_company_id', nullable: true, onDelete: 'RESTRICT')]
    private ?Company $endClientCompany = null;

    #[ORM\ManyToOne(targetEntity: JobOffer::class)]
    #[ORM\JoinColumn(name: 'job_offer_id', nullable: true, onDelete: 'SET NULL')]
    private ?JobOffer $jobOffer = null;

    #[ORM\Column(length: 200)]
    private string $title;

    #[ORM\Column(type: 'string', enumType: Origin::class, length: 20)]
    private Origin $origin;

    #[ORM\Column(type: 'string', enumType: Channel::class, length: 20)]
    private Channel $channel;

    #[ORM\Column(type: 'string', enumType: RecruitmentMode::class, length: 20)]
    private RecruitmentMode $recruitmentMode;

    #[ORM\ManyToOne(targetEntity: PipelineStage::class)]
    #[ORM\JoinColumn(name: 'stage_id', nullable: false, onDelete: 'RESTRICT')]
    private PipelineStage $stage;

    #[ORM\Column(type: 'string', enumType: Priority::class, length: 10)]
    private Priority $priority = Priority::Normale;

    #[ORM\Column(name: 'kanban_position', type: Types::INTEGER)]
    private int $kanbanPosition = 0;

    /** Date d'envoi, sans heure, facultative (BR-08). */
    #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $sentOn = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $notes = null;

    #[ORM\Column(type: 'string', enumType: ClosingReason::class, length: 30, nullable: true)]
    private ?ClosingReason $closingReason = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $closedAt = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $archivedAt = null;

    /** CV envoyé pour cette candidature (facultatif, supprimé avec le document : SET NULL). */
    #[ORM\ManyToOne(targetEntity: \App\Document\Entity\Document::class)]
    #[ORM\JoinColumn(name: 'cv_document_id', nullable: true, onDelete: 'SET NULL')]
    private ?\App\Document\Entity\Document $cvDocument = null;

    /**
     * @var Collection<int, Contact>
     */
    #[ORM\ManyToMany(targetEntity: Contact::class)]
    #[ORM\JoinTable(name: 'application_contact')]
    #[ORM\JoinColumn(name: 'application_id', onDelete: 'CASCADE')]
    #[ORM\InverseJoinColumn(name: 'contact_id', onDelete: 'CASCADE')]
    private Collection $contacts;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    public function __construct(
        User $owner,
        Company $company,
        string $title,
        Origin $origin,
        Channel $channel,
        RecruitmentMode $recruitmentMode,
        PipelineStage $stage,
        \DateTimeImmutable $now,
    ) {
        $this->owner = $owner;
        $this->company = $company;
        $this->title = trim($title);
        $this->origin = $origin;
        $this->channel = $channel;
        $this->recruitmentMode = $recruitmentMode;
        $this->stage = $stage;
        $this->contacts = new ArrayCollection();
        $this->createdAt = $this->updatedAt = $now;
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getCompany(): Company { return $this->company; }
    public function getEndClientCompany(): ?Company { return $this->endClientCompany; }
    public function getJobOffer(): ?JobOffer { return $this->jobOffer; }
    public function getTitle(): string { return $this->title; }
    public function getOrigin(): Origin { return $this->origin; }
    public function getChannel(): Channel { return $this->channel; }
    public function getRecruitmentMode(): RecruitmentMode { return $this->recruitmentMode; }
    public function getStage(): PipelineStage { return $this->stage; }
    public function getPriority(): Priority { return $this->priority; }
    public function getKanbanPosition(): int { return $this->kanbanPosition; }
    public function getSentOn(): ?\DateTimeImmutable { return $this->sentOn; }
    public function getNotes(): ?string { return $this->notes; }
    public function getClosingReason(): ?ClosingReason { return $this->closingReason; }
    public function getClosedAt(): ?\DateTimeImmutable { return $this->closedAt; }
    public function getArchivedAt(): ?\DateTimeImmutable { return $this->archivedAt; }
    /**
     * @return Collection<int, Contact>
     */
    public function getContacts(): Collection { return $this->contacts; }
    public function getCreatedAt(): \DateTimeImmutable { return $this->createdAt; }
    public function getUpdatedAt(): \DateTimeImmutable { return $this->updatedAt; }
    public function getCvDocument(): ?\App\Document\Entity\Document { return $this->cvDocument; }

    public function setCvDocument(?\App\Document\Entity\Document $document, \DateTimeImmutable $now): void
    {
        $this->cvDocument = $document;
        $this->updatedAt = $now;
    }

    /** Changement de priorité seul (actions groupées), sans toucher aux autres champs. */
    public function changePriority(Priority $priority, \DateTimeImmutable $now): void
    {
        $this->priority = $priority;
        $this->updatedAt = $now;
    }

    public function isClosed(): bool { return null !== $this->closedAt; }
    public function isArchived(): bool { return null !== $this->archivedAt; }

    /** Une candidature est « active » si elle n'est ni clôturée ni archivée (BR-52). */
    public function isActive(): bool { return !$this->isClosed() && !$this->isArchived(); }

    /**
     * Met à jour les champs éditables. Une entreprise cliente finale distincte de la recruteuse (BR-13).
     * @param list<Contact> $contacts
     */
    public function update(
        string $title,
        Origin $origin,
        Channel $channel,
        RecruitmentMode $recruitmentMode,
        Priority $priority,
        ?Company $endClientCompany,
        ?JobOffer $jobOffer,
        ?\DateTimeImmutable $sentOn,
        ?string $notes,
        array $contacts,
        \DateTimeImmutable $now,
    ): void {
        if (null !== $endClientCompany && $endClientCompany->getId() === $this->company->getId()) {
            throw new DomainRuleViolation("L'entreprise cliente finale doit être distincte de l'entreprise recruteuse.");
        }
        if (null !== $sentOn && $sentOn > $now->setTime(23, 59, 59)) {
            throw new DomainRuleViolation("La date d'envoi ne peut pas être dans le futur.");
        }

        $this->title = trim($title);
        $this->origin = $origin;
        $this->channel = $channel;
        $this->recruitmentMode = $recruitmentMode;
        $this->priority = $priority;
        $this->endClientCompany = $endClientCompany;
        $this->jobOffer = $jobOffer;
        $this->sentOn = $sentOn;
        $this->notes = null === $notes || '' === trim($notes) ? null : trim($notes);
        $this->contacts->clear();
        foreach ($contacts as $contact) {
            $this->contacts->add($contact);
        }
        $this->updatedAt = $now;
    }

    /**
     * Change d'étape (BR-17 : toute étape est atteignable). Les étapes de clôture exigent un motif (BR-19).
     * La réouverture efface la clôture (contrainte de cohérence en base).
     */
    public function changeStage(PipelineStage $target, ?ClosingReason $reason, \DateTimeImmutable $now): void
    {
        if ($target->getCategory()->closesApplication()) {
            if (null === $reason) {
                throw new DomainRuleViolation('Un motif de clôture est requis pour cette étape.');
            }
            $this->closedAt = $now;
            $this->closingReason = $reason;
        } else {
            $this->closedAt = null;
            $this->closingReason = null;
        }

        $this->stage = $target;
        $this->updatedAt = $now;
    }

    /** Déplacement dans la même étape : seule la position change, sans historique (BR-16). */
    public function setKanbanPosition(int $position): void
    {
        $this->kanbanPosition = $position;
    }

    public function archive(\DateTimeImmutable $now): void
    {
        $this->archivedAt = $now;
        $this->updatedAt = $now;
    }

    public function restore(\DateTimeImmutable $now): void
    {
        $this->archivedAt = null;
        $this->updatedAt = $now;
    }
}
