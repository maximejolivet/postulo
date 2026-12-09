<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Shared\Search\FrenchSearch;
use App\Shared\Search\IndexDefinition;

/** Index `companies` (ARCHITECTURE §16.2 bis). */
final class CompanyIndexDefinition
{
    public static function definition(): IndexDefinition
    {
        return new IndexDefinition(
            name: 'companies',
            properties: [
                'owner_id' => ['type' => 'keyword'],
                'type' => ['type' => 'keyword'],
                'name' => FrenchSearch::text(),
                'sector' => FrenchSearch::text(),
                'location' => FrenchSearch::text(),
                'notes' => FrenchSearch::text(),
                'updated_at' => ['type' => 'date'],
            ],
            searchFields: ['name^3', 'sector', 'location', 'notes'],
        );
    }
}
