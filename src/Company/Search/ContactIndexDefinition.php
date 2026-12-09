<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Shared\Search\FrenchSearch;
use App\Shared\Search\IndexDefinition;

/** Index `contacts` (ARCHITECTURE §16.2 bis). */
final class ContactIndexDefinition
{
    public static function definition(): IndexDefinition
    {
        return new IndexDefinition(
            name: 'contacts',
            properties: [
                'owner_id' => ['type' => 'keyword'],
                'full_name' => FrenchSearch::text(),
                'job_title' => FrenchSearch::text(),
                'company_name' => FrenchSearch::text(),
                'notes' => FrenchSearch::text(),
                'updated_at' => ['type' => 'date'],
            ],
            searchFields: ['full_name^3', 'company_name^2', 'job_title', 'notes'],
        );
    }
}
