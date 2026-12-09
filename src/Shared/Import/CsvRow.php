<?php

declare(strict_types=1);

namespace App\Shared\Import;

/** Une ligne de données : numéro de ligne dans le fichier (en-tête = 1) et cellules trimées. */
final readonly class CsvRow
{
    /**
     * @param list<string> $cells
     */
    public function __construct(
        public int $number,
        public array $cells,
    ) {
    }
}
