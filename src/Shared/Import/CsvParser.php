<?php

declare(strict_types=1);

namespace App\Shared\Import;

use App\Shared\Api\DomainRuleViolation;

/**
 * Lecture d'un CSV : UTF-8 (BOM accepté), séparateur « ; » ou « , » détecté sur la première ligne,
 * cellules entre guillemets pouvant contenir des retours à la ligne. Les lignes vides sont ignorées.
 * Le contenu reste du texte : il n'est jamais interprété (BR-60).
 */
final class CsvParser
{
    public const MAX_ROWS = 1000;

    private const BOM = "\xEF\xBB\xBF";

    public function parse(string $content): CsvTable
    {
        if (str_starts_with($content, self::BOM)) {
            $content = substr($content, \strlen(self::BOM));
        }
        if (!mb_check_encoding($content, 'UTF-8')) {
            throw new DomainRuleViolation('Le fichier doit être encodé en UTF-8.');
        }

        $delimiter = self::detectDelimiter($content);
        $stream = fopen('php://memory', 'r+');
        if (false === $stream) {
            throw new \RuntimeException('Flux mémoire indisponible pour la lecture du fichier.');
        }
        fwrite($stream, $content);
        rewind($stream);

        $headers = null;
        $rows = [];
        $line = 0;
        while (false !== ($cells = fgetcsv($stream, 0, $delimiter, '"', ''))) {
            ++$line;
            $cells = array_map(static fn (?string $cell): string => trim((string) $cell), $cells);
            if ('' === implode('', $cells)) {
                continue;
            }
            if (null === $headers) {
                $headers = $cells;
                continue;
            }
            $rows[] = new CsvRow($line, $cells);
        }
        fclose($stream);

        if (null === $headers) {
            throw new DomainRuleViolation('Le fichier est vide.');
        }
        $named = array_filter($headers, static fn (string $header): bool => '' !== $header);
        if (\count(array_unique($named)) !== \count($named)) {
            throw new DomainRuleViolation('Des colonnes portent le même nom dans l\'en-tête.');
        }
        if (\count($rows) > self::MAX_ROWS) {
            throw new DomainRuleViolation(sprintf('Le fichier dépasse %d lignes de données.', self::MAX_ROWS));
        }

        return new CsvTable($headers, $rows);
    }

    private static function detectDelimiter(string $content): string
    {
        $firstLine = preg_split('/\r\n|\r|\n/', $content, 2)[0] ?? '';

        return substr_count($firstLine, ';') >= substr_count($firstLine, ',') ? ';' : ',';
    }
}
