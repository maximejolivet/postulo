<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Modèles de messages (UC-24) : table message_template.
 */
final class Version20261209131921 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        $this->addSql(<<<'SQL'
            CREATE TABLE message_template (
                id BIGINT AUTO_INCREMENT NOT NULL,
                name VARCHAR(100) NOT NULL,
                body LONGTEXT NOT NULL,
                updated_at DATETIME NOT NULL,
                owner_id BIGINT NOT NULL,
                INDEX message_template_owner_idx (owner_id),
                PRIMARY KEY (id)
            ) DEFAULT CHARACTER SET utf8mb4
        SQL);
        $this->addSql(<<<'SQL'
            ALTER TABLE
                message_template
            ADD
                CONSTRAINT FK_9E46DB927E3C61F9 FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE
        SQL);
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE message_template DROP FOREIGN KEY FK_9E46DB927E3C61F9');
        $this->addSql('DROP TABLE message_template');
    }
}
