<?php

declare(strict_types=1);

namespace App\Tests\Company;

use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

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

        $updated = $this->api('PATCH', '/api/companies/'.Scalar::string($created['data']['id']), ['sector' => '  ', 'type' => 'Éditeur']);
        self::assertSame(200, $updated['status']);
        self::assertNull($updated['data']['sector'], 'une saisie vide devient null');
        self::assertSame('Éditeur', $updated['data']['type']);
    }

    public function testRejectsInvalidCompanyWithFieldErrors(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $response = $this->api('POST', '/api/companies', ['name' => '', 'type' => 'inconnu', 'website' => 'pas une url']);

        self::assertSame(422, $response['status']);
        self::assertArrayHasKey('name', Json::arr($response['data']['errors']));
        self::assertArrayHasKey('type', Json::arr($response['data']['errors']));
    }

    public function testRefusesToDeleteCompanyLinkedToApplications(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data'];
        $this->api('POST', '/api/applications', [
            'title' => 'Développeur', 'companyId' => Scalar::string($company['id']), 'jobOfferId' => $this->createOffer(Scalar::string($company['id'])), 'stageId' => $this->stageIds()['À contacter'],
            'origin' => 'spontanée', 'channel' => 'email', 'recruitmentMode' => 'direct',
        ]);

        $response = $this->api('DELETE', '/api/companies/'.Scalar::string($company['id']));

        self::assertSame(422, $response['status']);
        self::assertStringContainsString('candidatures', Scalar::string($response['data']['title']));
    }

    public function testDeletesUnlinkedCompany(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Vide', 'type' => 'Autre'])['data'];

        self::assertSame(204, $this->api('DELETE', '/api/companies/'.Scalar::string($company['id']))['status']);
        self::assertSame(404, $this->api('GET', '/api/companies/'.Scalar::string($company['id']))['status']);
    }

    public function testOtherUsersCannotReadOrModifyCompany(): void
    {
        $owner = $this->createUser('owner@example.test');
        $intruder = $this->createUser('intrus@example.test');
        $this->loginAs($owner);
        $company = $this->api('POST', '/api/companies', ['name' => 'Secret SAS', 'type' => 'Cabinet'])['data'];

        $this->loginAs($intruder);

        self::assertSame(404, $this->api('GET', '/api/companies/'.Scalar::string($company['id']))['status']);
        self::assertSame(404, $this->api('PATCH', '/api/companies/'.Scalar::string($company['id']), ['name' => 'Piraté'])['status']);
        self::assertSame(404, $this->api('DELETE', '/api/companies/'.Scalar::string($company['id']))['status']);
        $list = $this->api('GET', '/api/companies')['data'];
        self::assertSame(0, $list['total']);
    }

    public function testContactRequiresCompany(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data'];

        $withCompany = $this->api('POST', '/api/contacts', ['lastName' => 'Dupont', 'firstName' => 'Marie', 'companyId' => Scalar::string($company['id']), 'email' => 'Marie@Example.test']);
        $alone = $this->api('POST', '/api/contacts', ['lastName' => 'Martin']);
        $emptied = $this->api('PATCH', '/api/contacts/'.Scalar::string($withCompany['data']['id']), ['companyId' => null]);

        self::assertSame(201, $withCompany['status']);
        self::assertSame('marie@example.test', $withCompany['data']['email'], 'email normalisé en minuscules');
        self::assertSame('Acme', Json::arr($withCompany['data']['company'])['name']);
        self::assertSame(422, $alone['status'], 'un contact sans entreprise est refusé (BR-05)');
        self::assertSame(422, $emptied['status'], 'on ne peut pas détacher un contact de son entreprise');

        $filtered = $this->api('GET', '/api/contacts?companyId='.Scalar::string($company['id']))['data'];
        self::assertSame(1, $filtered['total']);
    }

    public function testCompanyWithContactsCannotBeDeleted(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data'];
        $this->api('POST', '/api/contacts', ['lastName' => 'Dupont', 'companyId' => Scalar::string($company['id'])]);

        $blocked = $this->api('DELETE', '/api/companies/'.Scalar::string($company['id']));

        self::assertSame(422, $blocked['status']);
        self::assertStringContainsString('contacts', Scalar::string($blocked['data']['title'] ?? ''));
    }

    public function testOfferRequiresCompanyAndRejectsInvertedSalaryRange(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'Éditeur'])['data'];

        $bad = $this->api('POST', '/api/offers', ['title' => 'Dev', 'companyId' => Scalar::string($company['id']), 'announcedSalaryMin' => '60000.00', 'announcedSalaryMax' => '50000']);
        self::assertSame(422, $bad['status']);

        $ok = $this->api('POST', '/api/offers', ['title' => 'Dev', 'companyId' => Scalar::string($company['id']), 'announcedSalaryMin' => '45000.50', 'announcedSalaryMax' => '52000', 'sourceUrl' => 'https://example.test/offre/1']);
        self::assertSame(201, $ok['status']);
        self::assertSame('45000.50', $ok['data']['announcedSalaryMin'], 'montant décimal exact conservé');
        self::assertSame([], $ok['data']['possibleDuplicateIds']);

        $duplicate = $this->api('POST', '/api/offers', ['title' => 'Dev bis', 'companyId' => Scalar::string($company['id']), 'sourceUrl' => 'https://example.test/offre/1']);
        self::assertSame(201, $duplicate['status'], 'le doublon est signalé sans bloquer');
        self::assertCount(1, Json::arr($duplicate['data']['possibleDuplicateIds']));
    }

    public function testPastedDescriptionIsSanitized(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $companyId = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);

        $html = '<h2>Poste</h2><p>Bonjour <strong>équipe</strong> <a href="https://www.example.test/offre" onclick="x()">lien</a></p><script>alert(1)</script><p><a href="javascript:alert(1)">piège</a></p><img src=x onerror=alert(1)>';
        $offer = $this->api('POST', '/api/offers', ['title' => 'Dev', 'companyId' => $companyId, 'description' => $html])['data'];

        self::assertStringContainsString('<strong>équipe</strong>', Scalar::string($offer['description']));
        self::assertStringContainsString('href="https://www.example.test/offre"', Scalar::string($offer['description']));
        self::assertStringNotContainsString('script', Scalar::string($offer['description']));
        self::assertStringNotContainsString('onclick', Scalar::string($offer['description']));
        self::assertStringNotContainsString('javascript:', Scalar::string($offer['description']));
        self::assertStringNotContainsString('onerror', Scalar::string($offer['description']));
    }

    public function testContactShowsOwnLinkedApplicationsOnly(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data'];
        $contact = $this->api('POST', '/api/contacts', ['lastName' => 'Dupont', 'companyId' => Scalar::string($company['id'])])['data'];
        $linked = $this->createApplication('Dev PHP', 'À contacter');
        $this->api('PATCH', '/api/applications/'.Scalar::string($linked['id']), ['contactIds' => [Scalar::string($contact['id'])]]);
        $this->createApplication('Autre poste');

        $list = $this->api('GET', '/api/contacts/'.Scalar::string($contact['id']).'/applications')['data'];

        self::assertCount(1, $list);
        self::assertSame('Dev PHP', Json::arr($list[0])['title']);
        self::assertSame('Acme', Json::arr($list[0])['company']);

        $this->loginAs($this->createUser('bob@example.test'));
        self::assertSame(404, $this->api('GET', '/api/contacts/'.Scalar::string($contact['id']).'/applications')['status'], 'un autre compte ne voit pas ce contact');
    }

    /** PNG 1×1 valide (le type est détecté sur le contenu, pas sur le nom). */
    public function testCompanyShowGivesLastExchangeWithoutNotesAndApplicationState(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Développeur', 'À contacter', null, 'Initech');
        $companyId = Scalar::string(Json::arr($app['company'])['id']);
        $path = '/api/applications/'.Scalar::string($app['id']).'/activities';
        $this->api('POST', $path, ['type' => 'appel', 'occurredAt' => '2026-11-20T09:00:00+01:00', 'content' => 'Échange']);
        $this->api('POST', $path, ['type' => 'note', 'occurredAt' => '2026-12-01T09:00:00+01:00', 'content' => 'Simple note']);

        $relations = Json::arr($this->api('GET', '/api/companies/'.$companyId)['data']['relations']);

        self::assertSame('2026-11-20T08:00:00+00:00', $relations['lastExchangeAt'], 'les notes ne comptent pas comme échange');
        self::assertFalse(Json::arr(Json::arr($relations['applications'])[0])['closed']);
    }

    public function testCompanyWithoutExchangeHasNullLastExchange(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Silencieuse', 'type' => 'Autre'])['data'];

        $relations = Json::arr($this->api('GET', '/api/companies/'.Scalar::string($company['id']))['data']['relations']);

        self::assertNull($relations['lastExchangeAt']);
    }

    private function pngBytes(): string
    {
        return (string) base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');
    }

    public function testCompanyLogoUploadDisplayAndDelete(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data'];
        $id = Scalar::string($company['id']);

        $sent = $this->upload('/api/companies/'.$id.'/logo', [], $this->tempFile($this->pngBytes(), 'logo.png', 'image/png'));
        self::assertSame(200, $sent['status']);
        self::assertTrue($sent['data']['hasLogo']);

        $this->client->request('GET', '/api/companies/'.$id.'/logo');
        $response = $this->client->getResponse();
        self::assertSame(200, $response->getStatusCode());
        self::assertSame('image/png', $response->headers->get('Content-Type'));
        self::assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        \assert($response instanceof \Symfony\Component\HttpFoundation\BinaryFileResponse);
        self::assertSame($this->pngBytes(), file_get_contents($response->getFile()->getPathname()));

        $removed = $this->api('DELETE', '/api/companies/'.$id.'/logo');
        self::assertSame(204, $removed['status']);
        $this->client->request('GET', '/api/companies/'.$id.'/logo');
        self::assertSame(404, $this->client->getResponse()->getStatusCode());
    }

    public function testCompanyLogoRejectsNonImageAndOtherAccounts(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data'];
        $id = Scalar::string($company['id']);

        $text = $this->upload('/api/companies/'.$id.'/logo', [], $this->tempFile('<script>alert(1)</script>', 'logo.svg', 'image/svg+xml'));
        self::assertSame(422, $text['status'], 'SVG et autres fichiers refusés');

        $this->upload('/api/companies/'.$id.'/logo', [], $this->tempFile($this->pngBytes(), 'logo.png', 'image/png'));
        $this->loginAs($this->createUser('bob@example.test'));
        $this->client->request('GET', '/api/companies/'.$id.'/logo');
        self::assertSame(404, $this->client->getResponse()->getStatusCode(), 'un autre compte ne voit pas le logo');
    }
}
