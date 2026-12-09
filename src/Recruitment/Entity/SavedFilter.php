<?php

declare(strict_types=1);

namespace App\Recruitment\Entity;

use App\Identity\Entity\User;
use App\Recruitment\Repository\SavedFilterRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * Filtre enregistré d'une liste (ex. candidatures) : une combinaison de paramètres d'URL, propre à un utilisateur.
 */
#[ORM\Entity(repositoryClass: SavedFilterRepository::class)]
#[ORM\Table(name: 'saved_filter')]
#[ORM\Index(name: 'saved_filter_owner_scope_idx', columns: ['owner_id', 'scope'])]
class SavedFilter
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT)]
    private ?string $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'owner_id', nullable: false, onDelete: 'CASCADE')]
    private User $owner;

    #[ORM\Column(length: 40)]
    private string $scope;

    #[ORM\Column(length: 100)]
    private string $name;

    #[ORM\Column(name: 'query_string', length: 500)]
    private string $queryString;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    public function __construct(User $owner, string $scope, string $name, string $queryString, \DateTimeImmutable $now)
    {
        $this->owner = $owner;
        $this->scope = $scope;
        $this->name = $name;
        $this->queryString = $queryString;
        $this->createdAt = $now;
    }

    public function getId(): ?string { return $this->id; }
    public function getOwner(): User { return $this->owner; }
    public function getScope(): string { return $this->scope; }
    public function getName(): string { return $this->name; }
    public function getQueryString(): string { return $this->queryString; }
    public function getCreatedAt(): \DateTimeImmutable { return $this->createdAt; }
}
