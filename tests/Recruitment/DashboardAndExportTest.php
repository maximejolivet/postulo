<?php

declare(strict_types=1);

namespace App\Tests\Recruitment;

use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Tableau de bord avec dénominateurs (UC-12, BR-52 à BR-57) et export CSV (UC-14, BR-50). */
final class DashboardAndExportTest extends ApiTestCase
{
    public function testRatesExposeDenominatorsAndZeroDenominatorIsNull(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $responded = $this->createApplication('Répondue', 'Candidature envoyée', $this->day(-1));
        $this->createApplication('Silencieuse', 'Candidature envoyée', $this->day(-2));
        $this->api('POST', '/api/applications/'.Scalar::string($responded['id']).'/move', ['stageId' => $this->stageIds()['Entretien technique'], 'position' => 0]);

        $metrics = $this->api('GET', '/api/dashboard?from='.$this->day(-30).'&to='.$this->day(0))['data'];

        self::assertSame(2, Json::arr($metrics['sent'])['count'], 'dénominateur : candidatures envoyées sur la période');
        self::assertSame(1, Json::arr($metrics['sent'])['responded']);
        self::assertSame(0.5, Json::arr($metrics['sent'])['responseRate']);
        self::assertSame(0, Json::arr($metrics['sent'])['withInterview'], 'aucun entretien sur ces candidatures');
        self::assertEqualsWithDelta(0.0, Json::arr($metrics['sent'])['interviewRate'], 0.0001, 'taux numérique, sans type imposé par JSON');

        $empty = $this->api('GET', '/api/dashboard?from='.$this->day(-400).'&to='.$this->day(-390))['data'];
        self::assertSame(0, Json::arr($empty['sent'])['count']);
        self::assertNull(Json::arr($empty['sent'])['responseRate'], 'dénominateur nul : null, jamais 0 %');
        self::assertNull(Json::arr($empty['sent'])['interviewRate']);
    }

    public function testDashboardRejectsInvertedPeriod(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        self::assertSame(422, $this->api('GET', '/api/dashboard?from='.$this->day(0).'&to='.$this->day(-5))['status']);
    }

    public function testCsvExportIsScopedToUserAndNeutralizesFormulas(): void
    {
        $owner = $this->createUser('ada@example.test');
        $this->loginAs($owner);
        $this->createApplication('=HYPERLINK("http://exemple.test")', 'À contacter', null, 'Acme');

        $this->client->request('GET', '/api/applications/export.csv');
        $csv = (string) $this->client->getResponse()->getContent();

        self::assertSame('text/csv; charset=UTF-8', $this->client->getResponse()->headers->get('Content-Type'));
        self::assertStringStartsWith("\xEF\xBB\xBF", $csv, 'BOM UTF-8 pour Excel');
        self::assertStringContainsString('"Intitulé";"Entreprise"', $csv);
        self::assertStringContainsString("\"'=HYPERLINK", $csv, 'formule neutralisée (injection CSV)');

        $this->loginAs($this->createUser('bob@example.test'));
        $this->client->request('GET', '/api/applications/export.csv');
        self::assertStringNotContainsString('HYPERLINK', (string) $this->client->getResponse()->getContent(), 'export limité à l’utilisateur (BR-01)');
    }

    public function testSeriesCountsSentDaysAndKeepsEmptyDays(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $this->createApplication('Une', 'Candidature envoyée', $this->day(-2));
        $this->createApplication('Deux', 'Candidature envoyée', $this->day(-2));

        $items = Json::arr($this->api('GET', '/api/dashboard/series?from='.$this->day(-3).'&to='.$this->day(0))['data']['items']);

        self::assertCount(4, $items, 'un point par jour, jours vides compris');
        self::assertSame($this->day(-2), Json::arr($items[1])['date']);
        self::assertSame(2, Json::arr($items[1])['sent']);
        self::assertSame(0, Json::arr($items[0])['sent']);
    }
}
