<?php

declare(strict_types=1);

namespace App\Tests\Recruitment;

use App\Shared\Api\Scalar;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;

/** Actions groupées, filtres enregistrés, CV rattaché, reprises et dates limites, doublons d'offres. */
final class ProductivityFeaturesTest extends ApiTestCase
{
    private const PDF = "%PDF-1.4\n%test\n";

    public function testBulkActionsOnlyTouchOwnApplicationsAndAreAtomic(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $first = $this->createApplication('Premier', 'À contacter');
        $second = $this->createApplication('Second', 'À contacter');

        $archived = $this->api('POST', '/api/applications/bulk', ['ids' => [Scalar::string($first['id']), Scalar::string($second['id'])], 'action' => 'archive']);
        self::assertSame(200, $archived['status']);
        self::assertSame(2, Json::arr($archived['data'])['updated']);
        self::assertNotNull(Json::arr($this->api('GET', '/api/applications/'.Scalar::string($first['id']))['data'])['archivedAt']);

        $this->api('POST', '/api/applications/bulk', ['ids' => [Scalar::string($first['id'])], 'action' => 'priority', 'priority' => 'haute']);
        self::assertSame('haute', Json::arr($this->api('GET', '/api/applications/'.Scalar::string($first['id']))['data'])['priority']);

        self::assertSame(422, $this->api('POST', '/api/applications/bulk', ['ids' => [Scalar::string($first['id'])], 'action' => 'priority'])['status'], 'priorité requise');

        // Une candidature d'un autre compte : tout le lot échoue, rien n'est modifié.
        $this->loginAs($this->createUser('bob@example.test'));
        $bobs = $this->createApplication('Celle de Bob', 'À contacter');
        $this->loginAs($this->userByEmail('ada@example.test'));
        self::assertSame(404, $this->api('POST', '/api/applications/bulk', ['ids' => [Scalar::string($second['id']), Scalar::string($bobs['id'])], 'action' => 'restore'])['status']);
        self::assertNotNull(Json::arr($this->api('GET', '/api/applications/'.Scalar::string($second['id']))['data'])['archivedAt'], 'le lot est atomique : rien n’est restauré');
    }

    public function testSavedFiltersAreScopedToTheirOwner(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $created = $this->api('POST', '/api/saved-filters', ['name' => 'Haute priorité', 'scope' => 'applications', 'query' => '?priority=haute&archived=0']);
        self::assertSame(201, $created['status']);
        self::assertSame('priority=haute&archived=0', Json::arr($created['data'])['query'], 'le ? initial est retiré');
        self::assertSame(422, $this->api('POST', '/api/saved-filters', ['name' => 'X', 'scope' => 'contacts', 'query' => 'a=1'])['status']);

        $list = Json::arr($this->api('GET', '/api/saved-filters?scope=applications')['data']);
        self::assertCount(1, $list);

        $this->loginAs($this->createUser('bob@example.test'));
        self::assertSame([], Json::arr($this->api('GET', '/api/saved-filters?scope=applications')['data']), 'filtres d’un autre compte invisibles');
        self::assertSame(404, $this->api('DELETE', '/api/saved-filters/'.Scalar::string(Json::arr($list[0])['id']))['status']);
    }

    public function testCvMustBeOwnedAndOfTypeCv(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $application = $this->createApplication('Dev');
        $cv = $this->upload('/api/documents', ['type' => 'CV'], $this->tempFile(self::PDF, 'cv.pdf', 'application/pdf'))['data'];
        $letter = $this->upload('/api/documents', ['type' => 'lettre de motivation'], $this->tempFile(self::PDF, 'lm.pdf', 'application/pdf'))['data'];
        $path = '/api/applications/'.Scalar::string($application['id']);

        $attached = $this->api('PATCH', $path, ['cvDocumentId' => Scalar::string($cv['id'])]);
        self::assertSame(200, $attached['status']);
        self::assertSame(Scalar::string($cv['id']), Json::arr(Json::arr($attached['data'])['cvDocument'])['id']);

        self::assertSame(422, $this->api('PATCH', $path, ['cvDocumentId' => Scalar::string($letter['id'])])['status'], 'seul un CV peut être rattaché');

        $this->loginAs($this->createUser('bob@example.test'));
        $bobsCv = $this->upload('/api/documents', ['type' => 'CV'], $this->tempFile(self::PDF, 'bob.pdf', 'application/pdf'))['data'];
        $this->loginAs($this->userByEmail('ada@example.test'));
        self::assertSame(404, $this->api('PATCH', $path, ['cvDocumentId' => Scalar::string($bobsCv['id'])])['status'], 'CV d’un autre compte refusé');
    }

    public function testRecontactAndDeadlineAppearInAgendaAndSimilarOffersAreFlagged(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = $this->api('POST', '/api/companies', ['name' => 'Beta', 'type' => 'ESN'])['data'];
        $companyId = Scalar::string($company['id']);

        $this->api('POST', '/api/contacts', ['lastName' => 'Martin', 'firstName' => 'Paul', 'companyId' => $companyId, 'recontactOn' => $this->day(2)]);
        $offer = $this->api('POST', '/api/offers', ['companyId' => $companyId, 'title' => 'Dev PHP', 'deadlineOn' => $this->day(3)])['data'];
        $again = $this->api('POST', '/api/offers', ['companyId' => $companyId, 'title' => 'dev php'])['data'];

        self::assertContains(Scalar::string($offer['id']), Json::arr($again)['possibleDuplicateIds'], 'même intitulé, même entreprise : doublon potentiel');

        $items = Json::arr($this->api('GET', '/api/agenda?from='.$this->day(0).'&to='.$this->day(7))['data']['items']);
        $kinds = array_map(static fn ($item): string => Scalar::string(Json::arr($item)['kind']), $items);
        self::assertContains('contact', $kinds, 'reprise de contact dans l’agenda');
        self::assertContains('offer', $kinds, 'date limite d’offre dans l’agenda');
    }
}
