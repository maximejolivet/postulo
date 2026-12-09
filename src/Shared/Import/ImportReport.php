<?php

declare(strict_types=1);

namespace App\Shared\Import;

/**
 * Bilan d'un import. En simulation (dryRun), rien n'est enregistré : « created » indique les lignes qui seraient créées.
 */
final class ImportReport
{
    private int $created = 0;

    /**
     * @var list<array{row: int, name: string}>
     */
    private array $duplicates = [];

    /**
     * @var list<array{row: int, message: string}>
     */
    private array $errors = [];

    /**
     * @param list<string> $ignoredColumns colonnes présentes mais non reconnues
     */
    public function __construct(
        private readonly bool $dryRun,
        private readonly int $total,
        private readonly array $ignoredColumns,
    ) {
    }

    public function recordCreated(): void
    {
        ++$this->created;
    }

    public function recordDuplicate(int $row, string $name): void
    {
        $this->duplicates[] = ['row' => $row, 'name' => $name];
    }

    public function recordError(int $row, string $message): void
    {
        $this->errors[] = ['row' => $row, 'message' => $message];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'dryRun' => $this->dryRun,
            'total' => $this->total,
            'created' => $this->created,
            'duplicates' => $this->duplicates,
            'errors' => $this->errors,
            'ignoredColumns' => $this->ignoredColumns,
        ];
    }
}
