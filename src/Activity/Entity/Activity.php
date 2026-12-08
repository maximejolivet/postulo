<?php

declare(strict_types=1);

namespace App\Activity\Entity;

use App\Activity\Enum\ActivityType;
use App\Activity\Repository\ActivityRepository;
use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Shared\Api\DomainRuleViolation;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/** Activité (appel, email, note...) rattachée à une candidature et/ou une entreprise (BR-24, BR-25, BR-26). */
#[ORM\Entity(repositoryClass: ActivityRepository::class)]
#[ORM\Table(name: 'activity')]
#[ORM\Index(name: 'activity_application_idx', columns: ['application_id', 'occurred_at'])]
class Activity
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

    #[ORM\Column(type: 'string', enumType: ActivityType::class, length: 20)]
    private ActivityType $type;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $occurredAt;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $content = null;

    /**
     * @var Collection<int, Contact>
     */
    #[ORM\ManyToMany(targetEntity: Contact::class)]
    #[ORM\JoinTable(name: 'activity_contact')]
    #[ORM\JoinColumn(name: 'activity_id', onDelete: 'CASCADE')]
    #[ORM\InverseJoinColumn(name: 'contact_id', onDelete: 'CASCADE')]
    private Collection $contacts;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    public function __construct(User $owner, ?Application $application, ?Company $company, ActivityType $type, \DateTimeImmutable $occurredAt, ?string $content, \DateTimeImmutable $now)
    {
        if (null === $application && null === $company) {
            throw new DomainRuleViolation('Une activité doit être rattachée à une candidature ou à une entreprise.');
        }
        $this->owner = $owner;
        $this->application = $application;
        $this->company = $company;
        $this->type = $type;
        $this->occurredAt = $occurredAt;
        $this->content = null === $content || '' === trim($content) ? null : trim($content);
        $this->contacts = new ArrayCollection();
        $this->createdAt = $now;
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getApplication(): ?Application { return $this->application; }
    public function getCompany(): ?Company { return $this->company; }
    public function getType(): ActivityType { return $this->type; }
    public function getOccurredAt(): \DateTimeImmutable { return $this->occurredAt; }
    public function getContent(): ?string { return $this->content; }
    /**
     * @return Collection<int, Contact>
     */
    public function getContacts(): Collection { return $this->contacts; }
    public function getCreatedAt(): \DateTimeImmutable { return $this->createdAt; }
}
