<?php

declare(strict_types=1);

namespace App\Tests\Shared\Import;

use App\Shared\Api\DomainRuleViolation;
use App\Shared\Import\CsvParser;
use PHPUnit\Framework\TestCase;

/** Lecture CSV pure (sans base) : séparateur, encodage, guillemets, lignes vides, limites. */
final class CsvParserTest extends TestCase
{
    public function testDetectsSemicolonAndCommaDelimiters(): void
    {
        $semicolon = (new CsvParser())->parse("Nom;Type\nAcme;ESN\n");
        self::assertSame(['Nom', 'Type'], $semicolon->headers);
        self::assertSame(['Acme', 'ESN'], $semicolon->rows[0]->cells);

        $comma = (new CsvParser())->parse("Nom,Type\nAcme,ESN\n");
        self::assertSame(['Nom', 'Type'], $comma->headers);
        self::assertSame(['Acme', 'ESN'], $comma->rows[0]->cells);
    }

    public function testAcceptsUtf8BomAndTrimsCells(): void
    {
        $table = (new CsvParser())->parse("\xEF\xBB\xBFNom ; Type\r\n  Société Électrique  ; éditeur \r\n");

        self::assertSame(['Nom', 'Type'], $table->headers);
        self::assertSame(['Société Électrique', 'éditeur'], $table->rows[0]->cells);
    }

    public function testKeepsQuotedLinebreaksAndSemicolons(): void
    {
        $table = (new CsvParser())->parse("Nom;Notes\nAcme;\"Ligne 1\nLigne ; 2 avec \"\"guillemets\"\"\"\n");

        self::assertSame(["Ligne 1\nLigne ; 2 avec \"guillemets\""], [$table->rows[0]->cells[1]]);
        self::assertCount(1, $table->rows);
    }

    public function testSkipsBlankLinesAndKeepsSourceLineNumbers(): void
    {
        $table = (new CsvParser())->parse("Nom;Type\n\n;\nAcme;ESN\n\nBeta;agence\n");

        self::assertCount(2, $table->rows);
        self::assertSame(4, $table->rows[0]->number);
        self::assertSame(6, $table->rows[1]->number);
    }

    public function testRejectsNonUtf8Content(): void
    {
        $this->expectException(DomainRuleViolation::class);
        $this->expectExceptionMessage('UTF-8');

        (new CsvParser())->parse("Nom;Type\nSoci\xE9t\xE9;ESN\n");
    }

    public function testRejectsEmptyFile(): void
    {
        $this->expectException(DomainRuleViolation::class);
        $this->expectExceptionMessage('vide');

        (new CsvParser())->parse("\n  \n;;\n");
    }

    public function testRejectsDuplicateHeaders(): void
    {
        $this->expectException(DomainRuleViolation::class);
        $this->expectExceptionMessage('même nom');

        (new CsvParser())->parse("Nom;Nom\nAcme;Beta\n");
    }

    public function testRejectsMoreThanMaxRows(): void
    {
        $lines = ['Nom;Type'];
        for ($i = 0; $i <= CsvParser::MAX_ROWS; ++$i) {
            $lines[] = "Entreprise {$i};ESN";
        }

        $this->expectException(DomainRuleViolation::class);
        $this->expectExceptionMessage((string) CsvParser::MAX_ROWS);

        (new CsvParser())->parse(implode("\n", $lines));
    }
}
