<?php

declare(strict_types=1);

namespace App\Tests\Recruitment;

use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Propositions salariales : append-only, exactitude des montants, indicateur tableau de bord (UC-15, BR-35 à BR-39, BR-59). */
final class CompensationApiTest extends ApiTestCase
{
    public function testDraftCanBeEditedButRecordedOfferKeepsItsContent(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev');
        $path = '/api/applications/'.Scalar::string($app['id']).'/compensation-offers';

        $draft = $this->api('POST', $path, ['employeeCategory' => 'cadre', 'remoteDaysPerWeek' => 2])['data'];
        self::assertTrue($draft['editable']);

        $incomplete = $this->api('PATCH', '/api/compensation-offers/'.Scalar::string($draft['id']), ['status' => 'reçue']);
        self::assertSame(422, $incomplete['status'], 'fixe obligatoire hors brouillon (BR-38)');

        $recorded = $this->api('PATCH', '/api/compensation-offers/'.Scalar::string($draft['id']), ['status' => 'reçue', 'fixedSalaryAnnual' => '52000', 'receivedOn' => $this->day(0)])['data'];
        self::assertSame('reçue', $recorded['status']);
        self::assertFalse($recorded['editable']);

        $tampered = $this->api('PATCH', '/api/compensation-offers/'.Scalar::string($draft['id']), ['fixedSalaryAnnual' => '60000']);
        self::assertSame(422, $tampered['status'], 'une proposition enregistrée ne se modifie plus (BR-35)');

        $negotiating = $this->api('PATCH', '/api/compensation-offers/'.Scalar::string($draft['id']), ['status' => 'en négociation'])['data'];
        self::assertSame('en négociation', $negotiating['status'], 'seul le statut évolue');
    }

    public function testMoneyIsExactDecimalAndRejectsMoreThanTwoDecimals(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev');
        $path = '/api/applications/'.Scalar::string($app['id']).'/compensation-offers';

        $exact = $this->api('POST', $path, ['status' => 'reçue', 'fixedSalaryAnnual' => '52000.5', 'variableAmount' => '3000'])['data'];
        self::assertSame('52000.50', $exact['fixedSalaryAnnual'], 'décimal exact, sans flottant (BR-36)');

        $tooPrecise = $this->api('POST', $path, ['status' => 'reçue', 'fixedSalaryAnnual' => '52000.123']);
        self::assertSame(422, $tooPrecise['status']);
    }

    public function testDashboardCountsLiveProposals(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev');
        $path = '/api/applications/'.Scalar::string($app['id']).'/compensation-offers';
        $this->api('POST', $path, ['status' => 'reçue', 'fixedSalaryAnnual' => '50000']);
        $this->api('POST', $path, ['status' => 'refusée', 'fixedSalaryAnnual' => '40000']);
        $this->api('POST', $path, ['status' => 'brouillon']);

        $metrics = $this->api('GET', '/api/dashboard')['data'];

        self::assertSame(1, Json::arr($metrics['proposals'])['live'], 'reçue compte, refusée et brouillon non (BR-59)');
    }
}
