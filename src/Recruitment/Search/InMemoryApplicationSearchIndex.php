<?php

declare(strict_types=1);

namespace App\Recruitment\Search;

use App\Shared\Api\Scalar;

/**
 * Double de test de l'index : câblé uniquement dans l'environnement test (config/services.yaml).
 * Recherche par sous-chaînes insensibles à la casse et aux accents ; n'imite pas l'analyseur français.
 */
final class InMemoryApplicationSearchIndex implements ApplicationSearchIndex
{
    /**
     * @var array<string, array<string, mixed>>
     */
    private array $documents = [];

    private bool $unavailable = false;

    /** Simule une panne d'Elasticsearch (BR-66). */
    public function setUnavailable(bool $unavailable): void
    {
        $this->unavailable = $unavailable;
    }

    public function ensureIndex(): void
    {
    }

    public function index(array $document): void
    {
        $this->assertAvailable();
        $this->documents[Scalar::string($document['id'])] = $document;
    }

    public function delete(string $id): void
    {
        unset($this->documents[$id]);
    }

    public function search(string $ownerId, string $query, int $limit): array
    {
        $this->assertAvailable();
        $needle = self::normalize($query);
        $ids = [];
        foreach ($this->documents as $id => $document) {
            if (Scalar::string($document['owner_id']) !== $ownerId) {
                continue;
            }
            $haystack = self::normalize(implode(' ', array_filter(array_map(
                static fn ($value) => \is_scalar($value) ? (string) $value : null,
                $document,
            ))));
            if ('' !== $needle && str_contains($haystack, $needle)) {
                $ids[] = (string) $id;
            }
        }

        return \array_slice($ids, 0, $limit);
    }

    private function assertAvailable(): void
    {
        if ($this->unavailable) {
            throw new SearchUnavailable('Recherche indisponible (simulation).');
        }
    }

    /** Repli des accents français, déterministe quelle que soit la locale système. */
    private static function normalize(string $value): string
    {
        return strtr(mb_strtolower(trim($value)), [
            'à' => 'a', 'â' => 'a', 'ä' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
            'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ö' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u',
            'ç' => 'c', 'œ' => 'oe', 'æ' => 'ae',
        ]);
    }
}
