<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Shared\Search\ElasticsearchIndex;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/** Index Elasticsearch `companies` (ARCHITECTURE §16.2 bis). */
final class ElasticsearchCompanyIndex extends ElasticsearchIndex implements CompanySearchIndex
{
    public function __construct(#[Target('elasticsearch')] HttpClientInterface $client)
    {
        parent::__construct($client, CompanyIndexDefinition::definition());
    }
}
