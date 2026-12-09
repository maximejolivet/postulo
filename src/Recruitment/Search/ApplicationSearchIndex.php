<?php

declare(strict_types=1);

namespace App\Recruitment\Search;

/**
 * Index de recherche plein texte des candidatures (ARCHITECTURE §16, BR-63 à BR-67).
 * L'index est dérivé de MariaDB : il peut être reconstruit à tout moment.
 */
interface ApplicationSearchIndex
{
    /** Crée l'index avec son mapping français s'il n'existe pas. */
    public function ensureIndex(): void;

    /**
     * @param array<string, mixed> $document doit contenir 'id' et 'owner_id'
     */
    public function index(array $document): void;

    public function delete(string $id): void;

    /**
     * Identifiants des candidatures de l'utilisateur correspondant à la requête (BR-64 : filtre propriétaire obligatoire).
     * @return list<string>
     */
    public function search(string $ownerId, string $query, int $limit): array;
}
