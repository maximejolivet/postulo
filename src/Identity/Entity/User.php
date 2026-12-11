<?php

declare(strict_types=1);

namespace App\Identity\Entity;

use App\Identity\Repository\UserRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;

/**
 * Compte utilisateur (BR-01, BR-02, BR-03).
 * Table nommée app_user : « user » est un mot réservé en PostgreSQL.
 */
#[ORM\Entity(repositoryClass: UserRepository::class)]
#[ORM\Table(name: 'app_user')]
class User implements UserInterface, PasswordAuthenticatedUserInterface
{
    public const DEFAULT_TIMEZONE = 'Europe/Paris';
    public const DEFAULT_THEME = 'system';

    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT)]
    private ?string $id = null;

    #[ORM\Column(length: 180, unique: true)]
    private string $email;

    /**
     * @var list<string>
     */
    #[ORM\Column(type: Types::JSON)]
    private array $roles = [];

    #[ORM\Column(type: Types::STRING)]
    private string $password = '';

    #[ORM\Column(length: 120)]
    private string $displayName;

    #[ORM\Column(length: 64)]
    private string $timezone = self::DEFAULT_TIMEZONE;

    #[ORM\Column(length: 10)]
    private string $theme = self::DEFAULT_THEME;

    #[ORM\Column(options: ['default' => false])]
    private bool $highContrast = false;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $lastLoginAt = null;

    public function __construct(string $email, string $displayName)
    {
        $this->email = mb_strtolower(trim($email));
        $this->displayName = trim($displayName);
        $this->createdAt = $this->updatedAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    public function getId(): ?string
    {
        return $this->id;
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    public function getUserIdentifier(): string
    {
        if ('' === $this->email) {
            throw new \LogicException('Un utilisateur sans adresse e-mail ne peut pas être identifié.');
        }

        return $this->email;
    }

    public function getDisplayName(): string
    {
        return $this->displayName;
    }

    public function getTimezone(): string
    {
        return $this->timezone;
    }

    public function getTheme(): string
    {
        return $this->theme;
    }

    public function isHighContrast(): bool
    {
        return $this->highContrast;
    }

    /**
     * @return list<string>
     */
    public function getRoles(): array
    {
        return array_values(array_unique([...$this->roles, 'ROLE_USER']));
    }

    public function getPassword(): string
    {
        return $this->password;
    }

    public function setPassword(string $hashedPassword): void
    {
        $this->password = $hashedPassword;
        $this->touch();
    }

    /** Préférences d'affichage (BR-03). */
    public function updatePreferences(string $timezone, string $theme, bool $highContrast): void
    {
        $this->timezone = $timezone;
        $this->theme = $theme;
        $this->highContrast = $highContrast;
        $this->touch();
    }

    public function isAdmin(): bool
    {
        return \in_array('ROLE_ADMIN', $this->roles, true);
    }

    public function grantAdmin(): void
    {
        if (!$this->isAdmin()) {
            $this->roles[] = 'ROLE_ADMIN';
            $this->touch();
        }
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getLastLoginAt(): ?\DateTimeImmutable
    {
        return $this->lastLoginAt;
    }

    /** Nouveau mot de passe, déjà haché (réinitialisation par un administrateur). */
    public function markLogin(): void
    {
        $this->lastLoginAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    public function eraseCredentials(): void
    {
    }

    private function touch(): void
    {
        $this->updatedAt = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }
}
