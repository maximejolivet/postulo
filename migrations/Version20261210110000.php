<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Types d'entreprise (BR-04) : valeurs stockées avec une majuscule initiale. */
final class Version20261210110000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Met en majuscule initiale les types d\'entreprise existants (agence, éditeur, client final, cabinet, autre).';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("UPDATE company SET type = CASE type WHEN 'agence' THEN 'Agence' WHEN 'éditeur' THEN 'Éditeur' WHEN 'client final' THEN 'Client final' WHEN 'cabinet' THEN 'Cabinet' WHEN 'autre' THEN 'Autre' ELSE type END");
    }

    public function down(Schema $schema): void
    {
        $this->addSql("UPDATE company SET type = CASE type WHEN 'Agence' THEN 'agence' WHEN 'Éditeur' THEN 'éditeur' WHEN 'Client final' THEN 'client final' WHEN 'Cabinet' THEN 'cabinet' WHEN 'Autre' THEN 'autre' ELSE type END");
    }
}
