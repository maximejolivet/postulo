<?php

declare(strict_types=1);

namespace App\Shared\Import;

/** Fichier CSV lu : en-têtes (trimés) et lignes de données. */
final readonly class CsvTable
{
    /**
     * @param list<string> $headers
     * @param list<CsvRow> $rows
     */
    public function __construct(
        public array $headers,
        public array $rows,
    ) {
    }
}
