<?php

declare(strict_types=1);

namespace App\Recruitment\Search;

use App\Shared\Search\ElasticsearchIndex;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/** Index Elasticsearch `applications` (ARCHITECTURE §16.2). */
final class ElasticsearchApplicationIndex extends ElasticsearchIndex implements ApplicationSearchIndex
{
    public function __construct(#[Target('elasticsearch')] HttpClientInterface $client)
    {
        parent::__construct($client, ApplicationIndexDefinition::definition());
    }
}
