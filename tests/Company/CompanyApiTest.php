<?php

declare(strict_types=1);

namespace App\Tests\Company;

use App\Tests\Support\ApiTestCase;

/** Entreprises, contacts, offres : CRUD, validation, isolation (UC-02 à UC-04, BR-01, BR-07). */
final class CompanyApiTest extends ApiTestCase
{
    public function testCreatesAndUpdatesCompany(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $created = $this->api('POST', '/api/companies', ['name' => '  Acme  ', 'type' => 'ESN', 'city' => 'Lyon']);
        self::assertSame(201, $created['status']);
        self::assertSame('Acme', $created['data']['name']);
        self::assertSame('ESN', $created['data']['type']);

        $updated = $this->api('PATCH', '/api/companies/'.$created['data']['id'], ['sector' => '  ', 'type' => 'éditeur']);
        self::assertSame(200, $updated['status']);
        self::assertNull($updated['data']['sector'], 'une saisie vide devient null');
        self::assertSame('éditeur', $updated['data']['type']);
    }

    public function testRejectsInvalidCompanyWithFieldErrors(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $response = $this->api('POST', '/api/companies', ['name' => '', 'type' => 'inconnu', 'website' => 'pas une url']);

        self::assertSame(422, $response['status']);
        self::assertArrayHasKey('name', $response['data']['errors']);
        self::assertArrayHasKey('type', $response['data']['errors']);
    }

    public function testRefusesToDeleteCompanyLinkedToApplications(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data'];
        $this->api('POST', '/api/applications', [
            'title' => 'Développeur', 'companyId' => (string) $company['id'], 'stageId' => $this->stageIds()['À contacter'],
            'origin' => 'spontanée', 'channel' => 'email', 'recruitmentMode' => 'direct',
        ]);

        $response = $this->api('DELETE', '/api/companies/'.$company['id']);

        self::assertSame(422, $response['status']);
        self::assertStringContainsString('candidatures', (string) $response['data']['title']);
    }

    public function testDeletesUnlinkedCompany(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Vide', 'type' => 'autre'])['data'];

        self::assertSame(204, $this->api('DELETE', '/api/companies/'.$company['id'])['status']);
        self::assertSame(404, $this->api('GET', '/api/companies/'.$company['id'])['status']);
    }

    public function testOtherUsersCannotReadOrModifyCompany(): void
    {
        $owner = $this->createUser('owner@example.test');
        $intruder = $this->createUser('intrus@example.test');
        $this->loginAs($owner);
        $company = $this->api('POST', '/api/companies', ['name' => 'Secret SAS', 'type' => 'cabinet'])['data'];

        $this->loginAs($intruder);

        self::assertSame(404, $this->api('GET', '/api/companies/'.$company['id'])['status']);
        self::assertSame(404, $this->api('PATCH', '/api/companies/'.$company['id'], ['name' => 'Piraté'])['status']);
        self::assertSame(404, $this->api('DELETE', '/api/companies/'.$company['id'])['status']);
        $list = $this->api('GET', '/api/companies')['data'];
        self::assertSame(0, $list['total']);
    }

    public function testContactCanBeLinkedToCompanyOrStandAlone(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data'];

        $withCompany = $this->api('POST', '/api/contacts', ['lastName' => 'Dupont', 'firstName' => 'Marie', 'companyId' => (string) $company['id'], 'email' => 'Marie@Example.test']);
        $alone = $this->api('POST', '/api/contacts', ['lastName' => 'Martin']);

        self::assertSame(201, $withCompany['status']);
        self::assertSame('marie@example.test', $withCompany['data']['email'], 'email normalisé en minuscules');
        self::assertSame('Acme', $withCompany['data']['company']['name']);
        self::assertNull($alone['data']['company']);

        $filtered = $this->api('GET', '/api/contacts?companyId='.$company['id'])['data'];
        self::assertSame(1, $filtered['total']);
    }

    public function testOfferRequiresCompanyAndRejectsInvertedSalaryRange(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'éditeur'])['data'];

        $bad = $this->api('POST', '/api/offers', ['title' => 'Dev', 'companyId' => (string) $company['id'], 'announcedSalaryMin' => '60000.00', 'announcedSalaryMax' => '50000']);
        self::assertSame(422, $bad['status']);

        $ok = $this->api('POST', '/api/offers', ['title' => 'Dev', 'companyId' => (string) $company['id'], 'announcedSalaryMin' => '45000.50', 'announcedSalaryMax' => '52000', 'sourceUrl' => 'https://example.test/offre/1']);
        self::assertSame(201, $ok['status']);
        self::assertSame('45000.50', $ok['data']['announcedSalaryMin'], 'montant décimal exact conservé');
        self::assertSame([], $ok['data']['possibleDuplicateIds']);

        $duplicate = $this->api('POST', '/api/offers', ['title' => 'Dev bis', 'companyId' => (string) $company['id'], 'sourceUrl' => 'https://example.test/offre/1']);
        self::assertSame(201, $duplicate['status'], 'le doublon est signalé sans bloquer');
        self::assertCount(1, $duplicate['data']['possibleDuplicateIds']);
    }
}
