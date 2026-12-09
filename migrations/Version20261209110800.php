<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261209110800 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE saved_filter (id BIGINT AUTO_INCREMENT NOT NULL, scope VARCHAR(40) NOT NULL, name VARCHAR(100) NOT NULL, query_string VARCHAR(500) NOT NULL, created_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, INDEX saved_filter_owner_scope_idx (owner_id, scope), INDEX IDX_1BC224067E3C61F9 (owner_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE saved_filter ADD CONSTRAINT FK_1BC224067E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE application ADD cv_document_id BIGINT DEFAULT NULL');
        $this->addSql('ALTER TABLE application ADD CONSTRAINT FK_A45BDDC1DD417CCA FOREIGN KEY (cv_document_id) REFERENCES document (id) ON DELETE SET NULL');
        $this->addSql('CREATE INDEX IDX_A45BDDC1DD417CCA ON application (cv_document_id)');
        $this->addSql('ALTER TABLE contact ADD recontact_on DATE DEFAULT NULL');
        $this->addSql('ALTER TABLE job_offer ADD deadline_on DATE DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE saved_filter DROP FOREIGN KEY FK_1BC224067E3C61F9');
        $this->addSql('DROP TABLE saved_filter');
        $this->addSql('ALTER TABLE application DROP FOREIGN KEY FK_A45BDDC1DD417CCA');
        $this->addSql('DROP INDEX IDX_A45BDDC1DD417CCA ON application');
        $this->addSql('ALTER TABLE application DROP cv_document_id');
        $this->addSql('ALTER TABLE contact DROP recontact_on');
        $this->addSql('ALTER TABLE job_offer DROP deadline_on');
    }
}
