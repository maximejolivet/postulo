<?php

declare(strict_types=1);

namespace App\Shared\Search;

use App\Shared\Api\Scalar;
use App\Shared\Persistence\QueryResults;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Contracts\HttpClient\Exception\ExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Index Elasticsearch générique, décrit par une IndexDefinition (candidatures, entreprises, contacts).
 * Le filtre propriétaire est obligatoire à la recherche (BR-64).
 */
class ElasticsearchIndex implements SearchIndex
{
    public function __construct(
        #[Target('elasticsearch')]
        private readonly HttpClientInterface $client,
        private readonly IndexDefinition $definition,
    ) {
    }

    public function ensureIndex(): void
    {
        try {
            $exists = $this->client->request('HEAD', '/'.$this->definition->name)->getStatusCode();
            if (200 === $exists) {
                return;
            }
            $this->client->request('PUT', '/'.$this->definition->name, ['json' => $this->definition->mapping()])->getStatusCode();
        } catch (ExceptionInterface $e) {
            throw new SearchUnavailable('Recherche indisponible.', 0, $e);
        }
    }

    public function index(array $document): void
    {
        $id = rawurlencode(Scalar::string($document['id']));
        $this->send('PUT', '/'.$this->definition->name.'/_doc/'.$id.'?refresh=wait_for', $document);
    }

    public function delete(string $id): void
    {
        try {
            $this->client->request('DELETE', '/'.$this->definition->name.'/_doc/'.rawurlencode($id).'?refresh=wait_for')->getStatusCode();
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
                            'fields' => $this->definition->searchFields,
                            'operator' => 'and',
                            'fuzziness' => 'AUTO',
                        ],
                    ]],
                ],
            ],
        ];
        $data = $this->send('POST', '/'.$this->definition->name.'/_search', $body);

        $hits = \is_array($data['hits'] ?? null) ? ($data['hits']['hits'] ?? []) : [];

        return array_map(static fn (array $hit): string => Scalar::string($hit['_id']), QueryResults::arrays($hits));
    }

    /**
     * @param array<string, mixed> $body
     * @return array<string, mixed>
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
