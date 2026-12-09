<?php

declare(strict_types=1);

namespace App\Shared\Search;

/**
 * Définition d'un index : nom, champs indexés et champs interrogés par la recherche.
 * Chaque type d'entité fournit la sienne ; le mapping français est commun (FrenchSearch).
 */
final readonly class IndexDefinition
{
    /**
     * @param array<string, array<string, mixed>> $properties mapping des champs
     * @param list<string> $searchFields champs interrogés, avec pondération éventuelle (ex. 'title^3')
     */
    public function __construct(
        public string $name,
        public array $properties,
        public array $searchFields,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function mapping(): array
    {
        return ['settings' => FrenchSearch::settings(), 'mappings' => ['properties' => $this->properties]];
    }
}
