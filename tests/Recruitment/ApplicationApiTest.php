<?php

declare(strict_types=1);

namespace App\Tests\Recruitment;

use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Candidatures : spontanée, ESN, historique, clôture, archivage, Kanban, confirmation (UC-05 à UC-11). */
final class ApplicationApiTest extends ApiTestCase
{
    private string $companyId;

    private string $offerId;

    /**
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    private function baseFields(array $overrides = []): array
    {
        return $overrides + [
            'title' => 'Développeur PHP',
            'companyId' => $this->companyId,
            'jobOfferId' => $this->offerId,
            'stageId' => $this->stageIds()['À contacter'],
            'origin' => 'spontanée',
            'channel' => 'LinkedIn',
            'recruitmentMode' => 'direct',
        ];
    }

    private function connectWithCompany(string $email): void
    {
        $this->loginAs($this->createUser($email));
        $this->companyId = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);
        $this->offerId = $this->createOffer($this->companyId);
    }

    public function testListSummaryExposesLinkedOfferForTheTable(): void
    {
        $this->connectWithCompany('ada@example.test');
        $withoutOffer = $this->baseFields();
        unset($withoutOffer['jobOfferId']);
        $this->api('POST', '/api/applications', array_merge($this->baseFields(), ['origin' => 'offre']));
        $this->api('POST', '/api/applications', array_merge($withoutOffer, ['origin' => 'spontanée', 'title' => 'Candidature spontanée']));

        $items = Json::arr(Json::arr($this->api('GET', '/api/applications')['data'])['items']);
        $byOrigin = [];
        foreach ($items as $item) {
            $row = Json::arr($item);
            $byOrigin[Scalar::string($row['origin'])] = $row['jobOffer'];
        }

        self::assertSame($this->offerId, Scalar::string(Json::arr($byOrigin['offre'])['id']), 'offre liée exposée dans la liste');
        self::assertNull($byOrigin['spontanée'], 'candidature spontanée sans offre');
    }

    public function testApplicationWithOfferAndWithoutSentDate(): void
    {
        $this->connectWithCompany('ada@example.test');

        $response = $this->api('POST', '/api/applications', $this->baseFields());

        self::assertSame(201, $response['status']);
        self::assertSame($this->offerId, Scalar::string(Json::arr($response['data']['jobOffer'])['id']), 'candidature rattachée à son offre');
        self::assertNull($response['data']['sentOn'], 'création et envoi distincts (BR-08)');
    }

    public function testJobOfferIsRequiredExceptForSpontaneousAndRecruiterApproach(): void
    {
        $this->connectWithCompany('ada@example.test');
        $withoutOffer = $this->baseFields();
        unset($withoutOffer['jobOfferId']);

        foreach (['offre', 'cooptation', 'autre'] as $origin) {
            self::assertSame(422, $this->api('POST', '/api/applications', array_merge($withoutOffer, ['origin' => $origin]))['status'], "offre exigée pour l'origine « $origin »");
        }
        foreach (['spontanée', 'approche recruteur'] as $origin) {
            self::assertSame(201, $this->api('POST', '/api/applications', array_merge($withoutOffer, ['origin' => $origin]))['status'], "offre non exigée pour l'origine « $origin »");
        }
        self::assertSame(201, $this->api('POST', '/api/applications', $this->baseFields(['origin' => 'approche recruteur']))['status'], 'approche recruteur avec offre');
    }

    public function testEsnApplicationWithOptionalEndClientDistinctFromRecruiter(): void
    {
        $this->connectWithCompany('ada@example.test');
        $client = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Client Final', 'type' => 'client final'])['data']['id']);

        $withClient = $this->api('POST', '/api/applications', $this->baseFields(['endClientCompanyId' => $client]));
        self::assertSame(201, $withClient['status']);
        self::assertSame('Client Final', Json::arr($withClient['data']['endClientCompany'])['name']);

        $sameCompany = $this->api('POST', '/api/applications', $this->baseFields(['endClientCompanyId' => $this->companyId]));
        self::assertSame(422, $sameCompany['status'], 'le client final doit différer de la recruteuse (BR-13)');
    }

    public function testMovingStageRecordsHistoryAndRepositionsCards(): void
    {
        $this->connectWithCompany('ada@example.test');
        $stages = $this->stageIds();
        $first = $this->api('POST', '/api/applications', $this->baseFields(['title' => 'Premier']))['data'];
        $second = $this->api('POST', '/api/applications', $this->baseFields(['title' => 'Second']))['data'];

        $moved = $this->api('POST', '/api/applications/'.Scalar::string($first['id']).'/move', ['stageId' => $stages['Entretien technique'], 'position' => 0]);
        self::assertSame(200, $moved['status']);
        self::assertSame('Entretien technique', Json::arr($moved['data']['stage'])['label']);

        $history = $this->api('GET', '/api/applications/'.Scalar::string($first['id']).'/history')['data'];
        self::assertCount(2, $history, 'création + changement d’étape');
        self::assertNull(Json::arr($history[0])['from']);
        self::assertSame('Entretien technique', Json::arr(Json::arr($history[1])['to'])['label']);

        $board = Json::arr($this->api('GET', '/api/applications/board')['data']['columns']);
        $todo = Json::arr(array_values(array_filter($board, static fn (mixed $c): bool => 'À contacter' === Json::arr($c)['label']))[0]);
        self::assertSame([Scalar::string($second['id'])], array_map(static fn (mixed $a): string => Scalar::string(Json::arr($a)['id']), Json::arr($todo['applications'])));
        self::assertSame(0, Scalar::int(Json::arr(Json::arr($todo['applications'])[0])['kanbanPosition']), 'positions renumérotées sans trou');
    }

    public function testReorderingWithinColumnKeepsContiguousPositions(): void
    {
        $this->connectWithCompany('ada@example.test');
        $stageId = $this->stageIds()['À contacter'];
        $a = $this->api('POST', '/api/applications', $this->baseFields(['title' => 'A']))['data'];
        $b = $this->api('POST', '/api/applications', $this->baseFields(['title' => 'B']))['data'];
        $c = $this->api('POST', '/api/applications', $this->baseFields(['title' => 'C']))['data'];

        $this->api('POST', '/api/applications/'.Scalar::string($c['id']).'/move', ['stageId' => $stageId, 'position' => 0]);

        $column = Json::arr($this->api('GET', '/api/applications/board')['data']['columns']);
        $ordered = Json::arr(Json::arr(array_values(array_filter($column, static fn (mixed $col): bool => 'À contacter' === Json::arr($col)['label']))[0])['applications']);
        self::assertSame([Scalar::string($c['id']), Scalar::string($a['id']), Scalar::string($b['id'])], array_map(static fn (mixed $x): string => Scalar::string(Json::arr($x)['id']), $ordered));
        self::assertSame([0, 1, 2], array_map(static fn (mixed $x): int => Scalar::int(Json::arr($x)['kanbanPosition']), $ordered));
    }

    public function testClosingRequiresReasonAndReopeningClearsIt(): void
    {
        $this->connectWithCompany('ada@example.test');
        $stages = $this->stageIds();
        $app = $this->api('POST', '/api/applications', $this->baseFields())['data'];

        $missing = $this->api('POST', '/api/applications/'.Scalar::string($app['id']).'/move', ['stageId' => $stages['Refusé'], 'position' => 0]);
        self::assertSame(422, $missing['status'], 'motif de clôture requis (BR-19)');

        $closed = $this->api('POST', '/api/applications/'.Scalar::string($app['id']).'/move', ['stageId' => $stages['Refusé'], 'position' => 0, 'closingReason' => 'refus entreprise']);
        self::assertSame(200, $closed['status']);
        self::assertTrue($closed['data']['closed']);
        self::assertSame('refus entreprise', $closed['data']['closingReason']);

        $reopened = $this->api('POST', '/api/applications/'.Scalar::string($app['id']).'/move', ['stageId' => $stages['En attente de réponse'], 'position' => 0]);
        self::assertFalse($reopened['data']['closed']);
        self::assertNull($reopened['data']['closingReason']);
    }

    public function testArchiveHidesFromActiveListAndRestoreBringsBack(): void
    {
        $this->connectWithCompany('ada@example.test');
        $app = $this->api('POST', '/api/applications', $this->baseFields(['title' => 'À archiver']))['data'];

        self::assertSame(200, $this->api('POST', '/api/applications/'.Scalar::string($app['id']).'/archive')['status']);
        $active = $this->api('GET', '/api/applications?archived=0')['data'];
        self::assertSame(0, $active['total']);
        $archived = $this->api('GET', '/api/applications?archived=1')['data'];
        self::assertSame(1, $archived['total']);
        self::assertSame(0, $this->countBoardCards(), 'archivée : absente du Kanban');

        $this->api('POST', '/api/applications/'.Scalar::string($app['id']).'/restore');
        self::assertSame(1, $this->api('GET', '/api/applications?archived=0')['data']['total']);
    }

    public function testDuplicateIsReportedWithoutBlocking(): void
    {
        $this->connectWithCompany('ada@example.test');
        $first = $this->api('POST', '/api/applications', $this->baseFields(['title' => 'Développeur PHP']))['data'];

        $second = $this->api('POST', '/api/applications', $this->baseFields(['title' => '  développeur php ']));

        self::assertSame(201, $second['status']);
        self::assertSame([Scalar::string($first['id'])], $second['data']['possibleDuplicateIds']);
    }

    public function testFutureSentDateIsRejected(): void
    {
        $this->connectWithCompany('ada@example.test');
        $future = (new \DateTimeImmutable('+10 days'))->format('Y-m-d');

        $response = $this->api('POST', '/api/applications', $this->baseFields(['sentOn' => $future]));

        self::assertSame(422, $response['status']);
    }

    public function testDeleteRequiresExplicitConfirmation(): void
    {
        $this->connectWithCompany('ada@example.test');
        $app = $this->api('POST', '/api/applications', $this->baseFields())['data'];

        self::assertSame(422, $this->api('DELETE', '/api/applications/'.Scalar::string($app['id']), [])['status']);
        self::assertSame(204, $this->api('DELETE', '/api/applications/'.Scalar::string($app['id']), ['confirm' => true])['status']);
        self::assertSame(404, $this->api('GET', '/api/applications/'.Scalar::string($app['id']))['status']);
    }

    public function testOtherUsersCannotAccessApplications(): void
    {
        $this->connectWithCompany('owner@example.test');
        $app = $this->api('POST', '/api/applications', $this->baseFields())['data'];
        $intruder = $this->createUser('intrus@example.test');

        $this->loginAs($intruder);

        self::assertSame(404, $this->api('GET', '/api/applications/'.Scalar::string($app['id']))['status']);
        self::assertSame(404, $this->api('POST', '/api/applications/'.Scalar::string($app['id']).'/move', ['stageId' => $this->stageIds()['Refusé'], 'position' => 0, 'closingReason' => 'autre'])['status']);
        self::assertSame(404, $this->api('GET', '/api/applications/'.Scalar::string($app['id']).'/history')['status']);
        self::assertSame(0, $this->api('GET', '/api/applications')['data']['total']);
    }

    public function testFullTextSearchOnlyReturnsOwnersApplications(): void
    {
        $this->connectWithCompany('ada@example.test');
        $mine = $this->api('POST', '/api/applications', $this->baseFields(['title' => 'Ingénieur données']))['data'];
        $this->api('POST', '/api/applications', $this->baseFields(['title' => 'Chef de projet']));

        $found = $this->api('GET', '/api/applications?q=donnees')['data'];

        self::assertSame(1, $found['total'], 'accent ignoré, un seul résultat');
        self::assertSame(Scalar::string(Json::arr($mine)['id']), Json::arr(Json::arr($found['items'])[0])['id']);

        $other = $this->createUser('bob@example.test');
        $this->loginAs($other);
        self::assertSame(0, $this->api('GET', '/api/applications?q=donnees')['data']['total'], 'recherche isolée par utilisateur (BR-64)');
    }

    public function testSearchUnavailableReturns503WhileWritesStillWork(): void
    {
        $this->connectWithCompany('ada@example.test');
        $index = static::getContainer()->get(\App\Recruitment\Search\InMemoryApplicationSearchIndex::class);
        $index->setUnavailable(true);

        $search = $this->api('GET', '/api/applications?q=test');
        self::assertSame(503, $search['status']);

        $write = $this->api('POST', '/api/applications', $this->baseFields(['title' => 'Écriture pendant panne']));
        self::assertSame(201, $write['status'], 'BR-65 : l\'écriture MariaDB réussit');
        $index->setUnavailable(false);
    }

    private function countBoardCards(): int
    {
        $count = 0;
        foreach (Json::arr($this->api('GET', '/api/applications/board')['data']['columns']) as $column) {
            $count += \count(Json::arr(Json::arr($column)['applications']));
        }

        return $count;
    }
}
