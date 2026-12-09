<?php

declare(strict_types=1);

namespace App\Recruitment\Entity;

use App\Identity\Entity\User;
use App\Recruitment\Repository\MessageTemplateRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * Modèle de message (relance, remerciement) avec variables, propre à un utilisateur (UC-24).
 * Le texte est copié par l'utilisateur ; l'application n'envoie jamais de message.
 */
#[ORM\Entity(repositoryClass: MessageTemplateRepository::class)]
#[ORM\Table(name: 'message_template')]
#[ORM\Index(name: 'message_template_owner_idx', columns: ['owner_id'])]
class MessageTemplate
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT)]
    private ?string $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'owner_id', nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\Column(length: 100)]
    private string $name;

    #[ORM\Column(type: Types::TEXT)]
    private string $body;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    public function __construct(User $owner, string $name, string $body, \DateTimeImmutable $now)
    {
        $this->owner = $owner;
        $this->name = $name;
        $this->body = $body;
        $this->updatedAt = $now;
    }

    public function update(string $name, string $body, \DateTimeImmutable $now): void
    {
        $this->name = $name;
        $this->body = $body;
        $this->updatedAt = $now;
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getName(): string { return $this->name; }
    public function getBody(): string { return $this->body; }
    public function getUpdatedAt(): \DateTimeImmutable { return $this->updatedAt; }
}
