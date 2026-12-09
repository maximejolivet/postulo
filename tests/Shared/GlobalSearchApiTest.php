<?php

declare(strict_types=1);

namespace App\Tests\Shared;

use App\Company\Search\InMemoryCompanyIndex;
use App\Shared\Api\Scalar;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;

/** Recherche globale (UC-22) : groupes par type, isolation, mise à jour des index, dégradation (BR-01, BR-66). */
final class GlobalSearchApiTest extends ApiTestCase
{
    public function testFindsApplicationsCompaniesAndContactsGroupedByType(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $this->createApplication('Développeur Symfony', 'À contacter', null, 'Globex');
        $company = $this->api('POST', '/api/companies', ['name' => 'Initech', 'type' => 'ESN', 'city' => 'Lyon'])['data'];
        $this->api('POST', '/api/contacts', ['lastName' => 'Martin', 'firstName' => 'Claire', 'companyId' => Scalar::string($company['id'])]);

        $companies = $this->search('Initech');
        self::assertSame(['Initech'], array_column($companies['companies'], 'title'));
        self::assertSame([], $companies['applications']);

        self::assertSame(['Claire Martin'], array_column($this->search('Claire')['contacts'], 'title'));
        self::assertSame(['Développeur Symfony'], array_column($this->search('symfony')['applications'], 'title'));
    }

    public function testEmptyQueryReturnsEmptyGroups(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        self::assertSame(['applications' => [], 'companies' => [], 'contacts' => []], $this->search('   '));
    }

    public function testResultsAreLimitedToTheCurrentUser(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $this->api('POST', '/api/companies', ['name' => 'Initech', 'type' => 'ESN']);

        $this->loginAs($this->createUser('bob@example.test'));

        self::assertSame([], $this->search('Initech')['companies']);
    }

    public function testRenamingACompanyUpdatesTheIndex(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $id = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Initech', 'type' => 'ESN'])['data']['id']);

        $this->api('PATCH', '/api/companies/'.$id, ['name' => 'Hooli']);

        self::assertSame([], $this->search('Initech')['companies']);
        self::assertSame(['Hooli'], array_column($this->search('Hooli')['companies'], 'title'));
    }

    public function testSearchUnavailableReturns503(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        static::getContainer()->get(InMemoryCompanyIndex::class)->setUnavailable(true);

        $response = $this->api('GET', '/api/search?q=Initech');

        self::assertSame(503, $response['status']);
        static::getContainer()->get(InMemoryCompanyIndex::class)->setUnavailable(false);
    }

    /**
     * @return array<string, list<array<string, mixed>>>
     */
    private function search(string $query): array
    {
        $response = $this->api('GET', '/api/search?q='.rawurlencode($query));
        self::assertSame(200, $response['status']);

        return array_map(static fn (mixed $group): array => array_map(static fn (mixed $item): array => Json::arr($item), Json::arr($group)), Json::arr($response['data']));
    }
}
