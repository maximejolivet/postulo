<?php

declare(strict_types=1);

namespace App\Interview\Entity;

use App\Company\Entity\Contact;
use App\Identity\Entity\User;
use App\Interview\Enum\InterviewStatus;
use App\Interview\Enum\InterviewType;
use App\Interview\Repository\InterviewRepository;
use App\Recruitment\Entity\Application;
use App\Shared\Api\DomainRuleViolation;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Entretien (BR-31, BR-32). Ne change pas l'étape de la candidature. */
#[ORM\Entity(repositoryClass: InterviewRepository::class)]
#[ORM\Table(name: 'interview')]
#[ORM\Index(name: 'interview_owner_start_idx', columns: ['owner_id', 'starts_at'])]
class Interview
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

    #[ORM\Column(type: 'string', enumType: InterviewType::class, length: 12)]
    private InterviewType $type;

    #[ORM\Column(type: 'string', enumType: InterviewStatus::class, length: 12)]
    private InterviewStatus $status = InterviewStatus::Planifie;

    /** Instants en UTC (BR-40). */
    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $startsAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $endsAt = null;

    #[ORM\Column(length: 500, nullable: true)]
    private ?string $location = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $report = null;

    /**
     * @var Collection<int, Contact>
     */
    #[ORM\ManyToMany(targetEntity: Contact::class)]
    #[ORM\JoinTable(name: 'interview_participant')]
    #[ORM\JoinColumn(name: 'interview_id', onDelete: 'CASCADE')]
    #[ORM\InverseJoinColumn(name: 'contact_id', onDelete: 'CASCADE')]
    private Collection $participants;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    public function __construct(User $owner, Application $application, InterviewType $type, \DateTimeImmutable $startsAt, ?\DateTimeImmutable $endsAt, \DateTimeImmutable $now)
    {
        $this->owner = $owner;
        $this->application = $application;
        $this->type = $type;
        $this->assertPeriod($startsAt, $endsAt);
        $this->startsAt = $startsAt;
        $this->endsAt = $endsAt;
        $this->participants = new ArrayCollection();
        $this->createdAt = $this->updatedAt = $now;
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getApplication(): Application { return $this->application; }
    public function getType(): InterviewType { return $this->type; }
    public function getStatus(): InterviewStatus { return $this->status; }
    public function getStartsAt(): \DateTimeImmutable { return $this->startsAt; }
    public function getEndsAt(): ?\DateTimeImmutable { return $this->endsAt; }
    public function getLocation(): ?string { return $this->location; }
    public function getReport(): ?string { return $this->report; }
    /**
     * @return Collection<int, Contact>
     */
    public function getParticipants(): Collection { return $this->participants; }
    public function getUpdatedAt(): \DateTimeImmutable { return $this->updatedAt; }

    /**
     * @param list<Contact> $participants
     */
    public function update(InterviewType $type, InterviewStatus $status, \DateTimeImmutable $startsAt, ?\DateTimeImmutable $endsAt, ?string $location, ?string $report, array $participants, \DateTimeImmutable $now): void
    {
        $this->assertPeriod($startsAt, $endsAt);
        $this->type = $type;
        $this->status = $status;
        $this->startsAt = $startsAt;
        $this->endsAt = $endsAt;
        $this->location = null === $location || '' === trim($location) ? null : trim($location);
        $this->report = null === $report || '' === trim($report) ? null : trim($report);
        $this->participants->clear();
        foreach ($participants as $participant) {
            $this->participants->add($participant);
        }
        $this->updatedAt = $now;
    }

    private function assertPeriod(\DateTimeImmutable $startsAt, ?\DateTimeImmutable $endsAt): void
    {
        if (null !== $endsAt && $endsAt <= $startsAt) {
            throw new DomainRuleViolation('La fin de l’entretien doit être postérieure au début.');
        }
    }
}
