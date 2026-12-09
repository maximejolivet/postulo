<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Shared\Search\ElasticsearchIndex;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/** Index Elasticsearch `contacts` (ARCHITECTURE §16.2 bis). */
final class ElasticsearchContactIndex extends ElasticsearchIndex implements ContactSearchIndex
{
    public function __construct(#[Target('elasticsearch')] HttpClientInterface $client)
    {
        parent::__construct($client, ContactIndexDefinition::definition());
    }
}
