<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Étapes configurables (US-125) : indicateur « date d'envoi requise » par étape (BR-22). */
final class Version20261210100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Ajoute pipeline_stage.sent_date_required et le renseigne pour les étapes existantes (positions 0 à 2 = pré-envoi).';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE pipeline_stage ADD sent_date_required TINYINT(1) DEFAULT 1 NOT NULL');
        $this->addSql('UPDATE pipeline_stage SET sent_date_required = 0 WHERE position <= 2');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE pipeline_stage DROP sent_date_required');
    }
}
