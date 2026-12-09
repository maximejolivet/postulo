<?php

declare(strict_types=1);

namespace App\Shared\Search;

/**
 * Index de recherche plein texte d'un type d'entité (ARCHITECTURE §16, BR-63 à BR-67).
 * Un index est dérivé de MariaDB : il peut être reconstruit à tout moment.
 */
interface SearchIndex
{
    /** Crée l'index avec son mapping français s'il n'existe pas. */
    public function ensureIndex(): void;

    /**
     * @param array<string, mixed> $document doit contenir 'id' et 'owner_id'
     */
    public function index(array $document): void;

    public function delete(string $id): void;

    /**
     * Identifiants des documents de l'utilisateur correspondant à la requête (BR-01, BR-64 : filtre propriétaire obligatoire).
     * @return list<string>
     */
    public function search(string $ownerId, string $query, int $limit): array;
}
