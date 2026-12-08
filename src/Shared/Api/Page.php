<?php

declare(strict_types=1);

namespace App\Shared\Api;

/** Page de résultats : items, total, numéro de page, taille (CLAUDE.md, API : pagination). */
final readonly class Page
{
    public const MAX_PER_PAGE = 100;

    /**
     * @param list<mixed> $items
     */
    public function __construct(
        public array $items,
        public int $total,
        public int $page,
        public int $perPage,
    ) {
    }

    /**
     * @return array{items: list<mixed>, total: int, page: int, perPage: int}
     */
    public function toArray(): array
    {
        return ['items' => $this->items, 'total' => $this->total, 'page' => $this->page, 'perPage' => $this->perPage];
    }

    public static function normalizePerPage(int $perPage): int
    {
        return max(1, min(self::MAX_PER_PAGE, $perPage));
    }

    public static function offset(int $page, int $perPage): int
    {
        return (max(1, $page) - 1) * $perPage;
    }
}
