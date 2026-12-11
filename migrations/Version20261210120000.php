<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Préférence d'affichage « contraste élevé » (indépendante du thème clair/sombre). */
final class Version20261210120000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Ajoute la préférence de contraste élevé à app_user.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE app_user ADD high_contrast TINYINT(1) DEFAULT 0 NOT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE app_user DROP high_contrast');
    }
}
