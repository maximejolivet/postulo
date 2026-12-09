<?php

declare(strict_types=1);

namespace App\Recruitment\Search;

use App\Shared\Search\FrenchSearch;
use App\Shared\Search\IndexDefinition;

/** Index `applications` (ARCHITECTURE §16.2). */
final class ApplicationIndexDefinition
{
    public static function definition(): IndexDefinition
    {
        return new IndexDefinition(
            name: 'applications',
            properties: [
                'owner_id' => ['type' => 'keyword'],
                'title' => FrenchSearch::text(),
                'company_name' => FrenchSearch::text(),
                'end_client_company_name' => FrenchSearch::text(),
                'offer_title' => FrenchSearch::text(),
                'contact_names' => FrenchSearch::text(),
                'notes' => FrenchSearch::text(),
                'updated_at' => ['type' => 'date'],
            ],
            searchFields: ['title^3', 'company_name^2', 'end_client_company_name', 'offer_title', 'contact_names', 'notes'],
        );
    }
}
