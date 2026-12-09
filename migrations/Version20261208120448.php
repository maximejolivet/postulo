<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261208120448 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE activity (id BIGINT AUTO_INCREMENT NOT NULL, type VARCHAR(20) NOT NULL, occurred_at DATETIME NOT NULL, content LONGTEXT DEFAULT NULL, created_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, application_id BIGINT DEFAULT NULL, company_id BIGINT DEFAULT NULL, INDEX activity_application_idx (application_id, occurred_at), INDEX IDX_AC74095A7E3C61F9 (owner_id), INDEX IDX_AC74095A3E030ACD (application_id), INDEX IDX_AC74095A979B1AD6 (company_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE activity_contact (activity_id BIGINT NOT NULL, contact_id BIGINT NOT NULL, INDEX IDX_4C3090D881C06096 (activity_id), INDEX IDX_4C3090D8E7A1254A (contact_id), PRIMARY KEY (activity_id, contact_id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE app_user (id BIGINT AUTO_INCREMENT NOT NULL, email VARCHAR(180) NOT NULL, roles JSON NOT NULL, password VARCHAR(255) NOT NULL, display_name VARCHAR(120) NOT NULL, timezone VARCHAR(64) NOT NULL, theme VARCHAR(10) NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, last_login_at DATETIME DEFAULT NULL, UNIQUE INDEX UNIQ_88BDF3E9E7927C74 (email), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE application (id BIGINT AUTO_INCREMENT NOT NULL, title VARCHAR(200) NOT NULL, origin VARCHAR(20) NOT NULL, channel VARCHAR(20) NOT NULL, recruitment_mode VARCHAR(20) NOT NULL, priority VARCHAR(10) NOT NULL, kanban_position INT NOT NULL, sent_on DATE DEFAULT NULL, notes LONGTEXT DEFAULT NULL, closing_reason VARCHAR(30) DEFAULT NULL, closed_at DATETIME DEFAULT NULL, archived_at DATETIME DEFAULT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, company_id BIGINT NOT NULL, end_client_company_id BIGINT DEFAULT NULL, job_offer_id BIGINT DEFAULT NULL, stage_id BIGINT NOT NULL, INDEX application_board_idx (owner_id, stage_id, kanban_position), INDEX application_state_idx (owner_id, archived_at, closed_at), INDEX IDX_A45BDDC17E3C61F9 (owner_id), INDEX IDX_A45BDDC1979B1AD6 (company_id), INDEX IDX_A45BDDC1B7675819 (end_client_company_id), INDEX IDX_A45BDDC13481D195 (job_offer_id), INDEX IDX_A45BDDC12298D193 (stage_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE application_contact (application_id BIGINT NOT NULL, contact_id BIGINT NOT NULL, INDEX IDX_A7DCE30B3E030ACD (application_id), INDEX IDX_A7DCE30BE7A1254A (contact_id), PRIMARY KEY (application_id, contact_id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE company (id BIGINT AUTO_INCREMENT NOT NULL, name VARCHAR(200) NOT NULL, type VARCHAR(30) NOT NULL, website VARCHAR(2048) DEFAULT NULL, sector VARCHAR(120) DEFAULT NULL, city VARCHAR(120) DEFAULT NULL, country VARCHAR(120) DEFAULT NULL, notes LONGTEXT DEFAULT NULL, logo_path VARCHAR(80) DEFAULT NULL, logo_mime VARCHAR(60) DEFAULT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, INDEX company_owner_name_idx (owner_id, name), INDEX IDX_4FBF094F7E3C61F9 (owner_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE compensation_offer (id BIGINT AUTO_INCREMENT NOT NULL, status VARCHAR(20) NOT NULL, fixed_salary_annual NUMERIC(12, 2) DEFAULT NULL, currency CHAR(3) NOT NULL, variable_amount NUMERIC(12, 2) DEFAULT NULL, variable_description VARCHAR(255) DEFAULT NULL, employee_category VARCHAR(10) NOT NULL, collective_agreement VARCHAR(200) DEFAULT NULL, remote_days_per_week SMALLINT DEFAULT NULL, paid_leave_days SMALLINT DEFAULT NULL, rtt_days SMALLINT DEFAULT NULL, benefits LONGTEXT DEFAULT NULL, received_on DATE DEFAULT NULL, updated_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, application_id BIGINT NOT NULL, INDEX compensation_application_idx (application_id, received_on), INDEX IDX_188FDB337E3C61F9 (owner_id), INDEX IDX_188FDB333E030ACD (application_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE contact (id BIGINT AUTO_INCREMENT NOT NULL, first_name VARCHAR(120) DEFAULT NULL, last_name VARCHAR(120) NOT NULL, job_title VARCHAR(160) DEFAULT NULL, email VARCHAR(180) DEFAULT NULL, phone VARCHAR(40) DEFAULT NULL, linkedin_url VARCHAR(2048) DEFAULT NULL, notes LONGTEXT DEFAULT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, company_id BIGINT NOT NULL, INDEX IDX_4C62E6387E3C61F9 (owner_id), INDEX IDX_4C62E638979B1AD6 (company_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE document (id BIGINT AUTO_INCREMENT NOT NULL, type VARCHAR(30) NOT NULL, label VARCHAR(200) NOT NULL, storage_path VARCHAR(255) NOT NULL, original_name VARCHAR(255) NOT NULL, size_bytes INT NOT NULL, mime_type VARCHAR(100) NOT NULL, sha256 VARCHAR(64) NOT NULL, uploaded_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, application_id BIGINT DEFAULT NULL, job_offer_id BIGINT DEFAULT NULL, UNIQUE INDEX UNIQ_D8698A76279401A (storage_path), INDEX document_owner_application_idx (owner_id, application_id), INDEX IDX_D8698A767E3C61F9 (owner_id), INDEX IDX_D8698A763E030ACD (application_id), INDEX IDX_D8698A763481D195 (job_offer_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE interview (id BIGINT AUTO_INCREMENT NOT NULL, type VARCHAR(12) NOT NULL, status VARCHAR(12) NOT NULL, starts_at DATETIME NOT NULL, ends_at DATETIME DEFAULT NULL, location VARCHAR(500) DEFAULT NULL, report LONGTEXT DEFAULT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, application_id BIGINT NOT NULL, INDEX interview_owner_start_idx (owner_id, starts_at), INDEX IDX_CF1D3C347E3C61F9 (owner_id), INDEX IDX_CF1D3C343E030ACD (application_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE interview_participant (interview_id BIGINT NOT NULL, contact_id BIGINT NOT NULL, INDEX IDX_953CB8E55D69D95 (interview_id), INDEX IDX_953CB8EE7A1254A (contact_id), PRIMARY KEY (interview_id, contact_id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE job_offer (id BIGINT AUTO_INCREMENT NOT NULL, title VARCHAR(200) NOT NULL, source_url VARCHAR(2048) DEFAULT NULL, description LONGTEXT DEFAULT NULL, location VARCHAR(200) DEFAULT NULL, contract_type VARCHAR(30) DEFAULT NULL, announced_salary_min NUMERIC(12, 2) DEFAULT NULL, announced_salary_max NUMERIC(12, 2) DEFAULT NULL, currency CHAR(3) NOT NULL, published_on DATE DEFAULT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, company_id BIGINT NOT NULL, INDEX IDX_288A3A4E7E3C61F9 (owner_id), INDEX IDX_288A3A4E979B1AD6 (company_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE pipeline_stage (id BIGINT AUTO_INCREMENT NOT NULL, label VARCHAR(80) NOT NULL, position SMALLINT NOT NULL, category VARCHAR(12) NOT NULL, archived_at DATETIME DEFAULT NULL, owner_id BIGINT NOT NULL, UNIQUE INDEX pipeline_stage_owner_position_key (owner_id, position), INDEX IDX_69097D267E3C61F9 (owner_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE stage_history (id BIGINT AUTO_INCREMENT NOT NULL, changed_at DATETIME NOT NULL, application_id BIGINT NOT NULL, from_stage_id BIGINT DEFAULT NULL, to_stage_id BIGINT NOT NULL, changed_by_id BIGINT NOT NULL, INDEX stage_history_application_idx (application_id, changed_at), INDEX IDX_AD4330063E030ACD (application_id), INDEX IDX_AD43300664773109 (from_stage_id), INDEX IDX_AD433006EFC14F3D (to_stage_id), INDEX IDX_AD433006828AD0A0 (changed_by_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE task (id BIGINT AUTO_INCREMENT NOT NULL, title VARCHAR(200) NOT NULL, type VARCHAR(20) NOT NULL, status VARCHAR(12) NOT NULL, due_on DATE NOT NULL, completed_at DATETIME DEFAULT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, application_id BIGINT DEFAULT NULL, company_id BIGINT DEFAULT NULL, INDEX task_due_idx (owner_id, status, due_on), INDEX IDX_527EDB257E3C61F9 (owner_id), INDEX IDX_527EDB253E030ACD (application_id), INDEX IDX_527EDB25979B1AD6 (company_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE technical_test (id BIGINT AUTO_INCREMENT NOT NULL, platform VARCHAR(120) DEFAULT NULL, instructions LONGTEXT DEFAULT NULL, due_on DATE DEFAULT NULL, status VARCHAR(12) NOT NULL, result VARCHAR(16) NOT NULL, notes LONGTEXT DEFAULT NULL, updated_at DATETIME NOT NULL, owner_id BIGINT NOT NULL, application_id BIGINT NOT NULL, INDEX IDX_F47A304F7E3C61F9 (owner_id), INDEX IDX_F47A304F3E030ACD (application_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE activity ADD CONSTRAINT FK_AC74095A7E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE activity ADD CONSTRAINT FK_AC74095A3E030ACD FOREIGN KEY (application_id) REFERENCES application (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE activity ADD CONSTRAINT FK_AC74095A979B1AD6 FOREIGN KEY (company_id) REFERENCES company (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE activity_contact ADD CONSTRAINT FK_4C3090D881C06096 FOREIGN KEY (activity_id) REFERENCES activity (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE activity_contact ADD CONSTRAINT FK_4C3090D8E7A1254A FOREIGN KEY (contact_id) REFERENCES contact (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE application ADD CONSTRAINT FK_A45BDDC17E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE application ADD CONSTRAINT FK_A45BDDC1979B1AD6 FOREIGN KEY (company_id) REFERENCES company (id) ON DELETE RESTRICT');
        $this->addSql('ALTER TABLE application ADD CONSTRAINT FK_A45BDDC1B7675819 FOREIGN KEY (end_client_company_id) REFERENCES company (id) ON DELETE RESTRICT');
        $this->addSql('ALTER TABLE application ADD CONSTRAINT FK_A45BDDC13481D195 FOREIGN KEY (job_offer_id) REFERENCES job_offer (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE application ADD CONSTRAINT FK_A45BDDC12298D193 FOREIGN KEY (stage_id) REFERENCES pipeline_stage (id) ON DELETE RESTRICT');
        $this->addSql('ALTER TABLE application_contact ADD CONSTRAINT FK_A7DCE30B3E030ACD FOREIGN KEY (application_id) REFERENCES application (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE application_contact ADD CONSTRAINT FK_A7DCE30BE7A1254A FOREIGN KEY (contact_id) REFERENCES contact (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE company ADD CONSTRAINT FK_4FBF094F7E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE compensation_offer ADD CONSTRAINT FK_188FDB337E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE compensation_offer ADD CONSTRAINT FK_188FDB333E030ACD FOREIGN KEY (application_id) REFERENCES application (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE contact ADD CONSTRAINT FK_4C62E6387E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE contact ADD CONSTRAINT FK_4C62E638979B1AD6 FOREIGN KEY (company_id) REFERENCES company (id) ON DELETE RESTRICT');
        $this->addSql('ALTER TABLE document ADD CONSTRAINT FK_D8698A767E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE document ADD CONSTRAINT FK_D8698A763E030ACD FOREIGN KEY (application_id) REFERENCES application (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE document ADD CONSTRAINT FK_D8698A763481D195 FOREIGN KEY (job_offer_id) REFERENCES job_offer (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE interview ADD CONSTRAINT FK_CF1D3C347E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE interview ADD CONSTRAINT FK_CF1D3C343E030ACD FOREIGN KEY (application_id) REFERENCES application (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE interview_participant ADD CONSTRAINT FK_953CB8E55D69D95 FOREIGN KEY (interview_id) REFERENCES interview (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE interview_participant ADD CONSTRAINT FK_953CB8EE7A1254A FOREIGN KEY (contact_id) REFERENCES contact (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE job_offer ADD CONSTRAINT FK_288A3A4E7E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE job_offer ADD CONSTRAINT FK_288A3A4E979B1AD6 FOREIGN KEY (company_id) REFERENCES company (id) ON DELETE RESTRICT');
        $this->addSql('ALTER TABLE pipeline_stage ADD CONSTRAINT FK_69097D267E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE stage_history ADD CONSTRAINT FK_AD4330063E030ACD FOREIGN KEY (application_id) REFERENCES application (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE stage_history ADD CONSTRAINT FK_AD43300664773109 FOREIGN KEY (from_stage_id) REFERENCES pipeline_stage (id) ON DELETE RESTRICT');
        $this->addSql('ALTER TABLE stage_history ADD CONSTRAINT FK_AD433006EFC14F3D FOREIGN KEY (to_stage_id) REFERENCES pipeline_stage (id) ON DELETE RESTRICT');
        $this->addSql('ALTER TABLE stage_history ADD CONSTRAINT FK_AD433006828AD0A0 FOREIGN KEY (changed_by_id) REFERENCES app_user (id) ON DELETE RESTRICT');
        $this->addSql('ALTER TABLE task ADD CONSTRAINT FK_527EDB257E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE task ADD CONSTRAINT FK_527EDB253E030ACD FOREIGN KEY (application_id) REFERENCES application (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE task ADD CONSTRAINT FK_527EDB25979B1AD6 FOREIGN KEY (company_id) REFERENCES company (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE technical_test ADD CONSTRAINT FK_F47A304F7E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE technical_test ADD CONSTRAINT FK_F47A304F3E030ACD FOREIGN KEY (application_id) REFERENCES application (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE activity DROP FOREIGN KEY FK_AC74095A7E3C61F9');
        $this->addSql('ALTER TABLE activity DROP FOREIGN KEY FK_AC74095A3E030ACD');
        $this->addSql('ALTER TABLE activity DROP FOREIGN KEY FK_AC74095A979B1AD6');
        $this->addSql('ALTER TABLE activity_contact DROP FOREIGN KEY FK_4C3090D881C06096');
        $this->addSql('ALTER TABLE activity_contact DROP FOREIGN KEY FK_4C3090D8E7A1254A');
        $this->addSql('ALTER TABLE application DROP FOREIGN KEY FK_A45BDDC17E3C61F9');
        $this->addSql('ALTER TABLE application DROP FOREIGN KEY FK_A45BDDC1979B1AD6');
        $this->addSql('ALTER TABLE application DROP FOREIGN KEY FK_A45BDDC1B7675819');
        $this->addSql('ALTER TABLE application DROP FOREIGN KEY FK_A45BDDC13481D195');
        $this->addSql('ALTER TABLE application DROP FOREIGN KEY FK_A45BDDC12298D193');
        $this->addSql('ALTER TABLE application_contact DROP FOREIGN KEY FK_A7DCE30B3E030ACD');
        $this->addSql('ALTER TABLE application_contact DROP FOREIGN KEY FK_A7DCE30BE7A1254A');
        $this->addSql('ALTER TABLE company DROP FOREIGN KEY FK_4FBF094F7E3C61F9');
        $this->addSql('ALTER TABLE compensation_offer DROP FOREIGN KEY FK_188FDB337E3C61F9');
        $this->addSql('ALTER TABLE compensation_offer DROP FOREIGN KEY FK_188FDB333E030ACD');
        $this->addSql('ALTER TABLE contact DROP FOREIGN KEY FK_4C62E6387E3C61F9');
        $this->addSql('ALTER TABLE contact DROP FOREIGN KEY FK_4C62E638979B1AD6');
        $this->addSql('ALTER TABLE document DROP FOREIGN KEY FK_D8698A767E3C61F9');
        $this->addSql('ALTER TABLE document DROP FOREIGN KEY FK_D8698A763E030ACD');
        $this->addSql('ALTER TABLE document DROP FOREIGN KEY FK_D8698A763481D195');
        $this->addSql('ALTER TABLE interview DROP FOREIGN KEY FK_CF1D3C347E3C61F9');
        $this->addSql('ALTER TABLE interview DROP FOREIGN KEY FK_CF1D3C343E030ACD');
        $this->addSql('ALTER TABLE interview_participant DROP FOREIGN KEY FK_953CB8E55D69D95');
        $this->addSql('ALTER TABLE interview_participant DROP FOREIGN KEY FK_953CB8EE7A1254A');
        $this->addSql('ALTER TABLE job_offer DROP FOREIGN KEY FK_288A3A4E7E3C61F9');
        $this->addSql('ALTER TABLE job_offer DROP FOREIGN KEY FK_288A3A4E979B1AD6');
        $this->addSql('ALTER TABLE pipeline_stage DROP FOREIGN KEY FK_69097D267E3C61F9');
        $this->addSql('ALTER TABLE stage_history DROP FOREIGN KEY FK_AD4330063E030ACD');
        $this->addSql('ALTER TABLE stage_history DROP FOREIGN KEY FK_AD43300664773109');
        $this->addSql('ALTER TABLE stage_history DROP FOREIGN KEY FK_AD433006EFC14F3D');
        $this->addSql('ALTER TABLE stage_history DROP FOREIGN KEY FK_AD433006828AD0A0');
        $this->addSql('ALTER TABLE task DROP FOREIGN KEY FK_527EDB257E3C61F9');
        $this->addSql('ALTER TABLE task DROP FOREIGN KEY FK_527EDB253E030ACD');
        $this->addSql('ALTER TABLE task DROP FOREIGN KEY FK_527EDB25979B1AD6');
        $this->addSql('ALTER TABLE technical_test DROP FOREIGN KEY FK_F47A304F7E3C61F9');
        $this->addSql('ALTER TABLE technical_test DROP FOREIGN KEY FK_F47A304F3E030ACD');
        $this->addSql('DROP TABLE activity');
        $this->addSql('DROP TABLE activity_contact');
        $this->addSql('DROP TABLE app_user');
        $this->addSql('DROP TABLE application');
        $this->addSql('DROP TABLE application_contact');
        $this->addSql('DROP TABLE company');
        $this->addSql('DROP TABLE compensation_offer');
        $this->addSql('DROP TABLE contact');
        $this->addSql('DROP TABLE document');
        $this->addSql('DROP TABLE interview');
        $this->addSql('DROP TABLE interview_participant');
        $this->addSql('DROP TABLE job_offer');
        $this->addSql('DROP TABLE pipeline_stage');
        $this->addSql('DROP TABLE stage_history');
        $this->addSql('DROP TABLE task');
        $this->addSql('DROP TABLE technical_test');
    }
}
