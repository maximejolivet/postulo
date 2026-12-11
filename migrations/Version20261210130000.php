<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Médiathèque par entreprise : rattachement facultatif d'un document à une entreprise. */
final class Version20261210130000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Ajoute le rattachement facultatif d’un document à une entreprise (médiathèque).';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE document ADD company_id BIGINT DEFAULT NULL');
        $this->addSql('ALTER TABLE document ADD CONSTRAINT FK_D8698A76979B1AD6 FOREIGN KEY (company_id) REFERENCES company (id) ON DELETE SET NULL');
        $this->addSql('CREATE INDEX IDX_D8698A76979B1AD6 ON document (company_id)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE document DROP FOREIGN KEY FK_D8698A76979B1AD6');
        $this->addSql('DROP INDEX IDX_D8698A76979B1AD6 ON document');
        $this->addSql('ALTER TABLE document DROP company_id');
    }
}
