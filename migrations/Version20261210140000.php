<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Médiathèque : un document bloque la suppression de son entreprise (pas de détachement silencieux). */
final class Version20261210140000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Documents de médiathèque : suppression de l’entreprise refusée tant qu’elle a des documents (ON DELETE RESTRICT).';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE document DROP FOREIGN KEY `FK_D8698A76979B1AD6`');
        $this->addSql('ALTER TABLE document ADD CONSTRAINT FK_D8698A76979B1AD6 FOREIGN KEY (company_id) REFERENCES company (id) ON DELETE RESTRICT');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE document DROP FOREIGN KEY FK_D8698A76979B1AD6');
        $this->addSql('ALTER TABLE document ADD CONSTRAINT `FK_D8698A76979B1AD6` FOREIGN KEY (company_id) REFERENCES company (id) ON DELETE SET NULL');
    }
}
