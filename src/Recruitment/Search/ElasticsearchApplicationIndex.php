<?php

declare(strict_types=1);

namespace App\Recruitment\Search;

use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Contracts\HttpClient\Exception\ExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use App\Shared\Api\Scalar;
use App\Shared\Persistence\QueryResults;

/**
 * Implémentation Elasticsearch de l'index des candidatures.
 * Analyseur français : élisions, mots vides, racinisation, repli des accents (BR-67).
 */
final class ElasticsearchApplicationIndex implements ApplicationSearchIndex
{
    public const INDEX = 'applications';

    private const SEARCH_FIELDS = [
        'title^3', 'company_name^2', 'end_client_company_name', 'offer_title', 'contact_names', 'notes',
    ];

    private const MAPPING = [
        'settings' => [
            'analysis' => [
                'filter' => [
                    'french_elision' => [
                        'type' => 'elision',
                        'articles_case' => true,
                        'articles' => ['l', 'm', 't', 'qu', 'n', 's', 'j', 'd', 'c', 'jusqu', 'quoiqu', 'lorsqu', 'puisqu'],
                    ],
                    'french_stop' => ['type' => 'stop', 'stopwords' => '_french_'],
                    'french_stemmer' => ['type' => 'stemmer', 'language' => 'light_french'],
                ],
                'analyzer' => [
                    'francais_recherche' => [
                        'tokenizer' => 'standard',
                        'filter' => ['french_elision', 'lowercase', 'french_stop', 'french_stemmer', 'asciifolding'],
                    ],
                ],
            ],
        ],
        'mappings' => [
            'properties' => [
                'owner_id' => ['type' => 'keyword'],
                'title' => ['type' => 'text', 'analyzer' => 'francais_recherche'],
                'company_name' => ['type' => 'text', 'analyzer' => 'francais_recherche'],
                'end_client_company_name' => ['type' => 'text', 'analyzer' => 'francais_recherche'],
                'offer_title' => ['type' => 'text', 'analyzer' => 'francais_recherche'],
                'contact_names' => ['type' => 'text', 'analyzer' => 'francais_recherche'],
                'notes' => ['type' => 'text', 'analyzer' => 'francais_recherche'],
                'updated_at' => ['type' => 'date'],
            ],
        ],
    ];

    public function __construct(
        #[Target('elasticsearch')]
        private readonly HttpClientInterface $client,
    ) {
    }

    public function ensureIndex(): void
    {
        try {
            $exists = $this->client->request('HEAD', '/'.self::INDEX)->getStatusCode();
            if (200 === $exists) {
                return;
            }
            $response = $this->client->request('PUT', '/'.self::INDEX, ['json' => self::MAPPING]);
            $response->getStatusCode();
        } catch (ExceptionInterface $e) {
            throw new SearchUnavailable('Recherche indisponible.', 0, $e);
        }
    }

    public function index(array $document): void
    {
        $id = rawurlencode(Scalar::string($document['id']));
        $this->send('PUT', '/'.self::INDEX.'/_doc/'.$id.'?refresh=wait_for', $document);
    }

    public function delete(string $id): void
    {
        try {
            $this->client->request('DELETE', '/'.self::INDEX.'/_doc/'.rawurlencode($id).'?refresh=wait_for')->getStatusCode();
        } catch (ExceptionInterface $e) {
            throw new SearchUnavailable('Recherche indisponible.', 0, $e);
        }
    }

    public function search(string $ownerId, string $query, int $limit): array
    {
        $body = [
            'size' => $limit,
            '_source' => false,
            'query' => [
                'bool' => [
                    'filter' => [['term' => ['owner_id' => $ownerId]]],
                    'must' => [[
                        'multi_match' => [
                            'query' => $query,
                            'fields' => self::SEARCH_FIELDS,
                            'operator' => 'and',
                            'fuzziness' => 'AUTO',
                        ],
                    ]],
                ],
            ],
        ];
        $data = $this->send('POST', '/'.self::INDEX.'/_search', $body);

        $hits = \is_array($data['hits'] ?? null) ? ($data['hits']['hits'] ?? []) : [];
        return array_map(static fn (array $hit): string => Scalar::string($hit['_id']), QueryResults::arrays($hits));
    }

    /**
     * @return array<string, mixed>
     * @param array<string, mixed> $body
     */
    private function send(string $method, string $path, array $body): array
    {
        try {
            $response = $this->client->request($method, $path, ['json' => $body]);
            if ($response->getStatusCode() >= 400) {
                throw new SearchUnavailable('Recherche indisponible.');
            }

            return $response->toArray(false);
        } catch (ExceptionInterface $e) {
            throw new SearchUnavailable('Recherche indisponible.', 0, $e);
        }
    }
}
