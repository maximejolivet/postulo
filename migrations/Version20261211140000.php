<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Tâches de suivi automatiques : drapeau ajouté pour exclure ces tâches de la règle BR-70. */
final class Version20261211140000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Ajoute task.automatic (tâches de suivi créées automatiquement).';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE task ADD automatic TINYINT DEFAULT 0 NOT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE task DROP automatic');
    }
}
