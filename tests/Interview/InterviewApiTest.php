<?php

declare(strict_types=1);

namespace App\Tests\Interview;

use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Entretiens et tests techniques (UC-09, UC-10, BR-31 à BR-34). */
final class InterviewApiTest extends ApiTestCase
{
    public function testInterviewEndMustFollowStartAndDoesNotChangeStage(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev', 'À contacter');
        $path = '/api/applications/'.Scalar::string($app['id']).'/interviews';

        $bad = $this->api('POST', $path, ['type' => 'RH', 'startsAt' => '2026-12-10T10:00:00Z', 'endsAt' => '2026-12-10T09:00:00Z']);
        self::assertSame(422, $bad['status']);

        $ok = $this->api('POST', $path, ['type' => 'technique', 'startsAt' => '2026-12-10T09:00:00Z', 'endsAt' => '2026-12-10T10:00:00Z', 'location' => 'Visio']);
        self::assertSame(201, $ok['status']);
        self::assertSame('2026-12-10T09:00:00+00:00', $ok['data']['startsAt']);

        $detail = $this->api('GET', '/api/applications/'.Scalar::string($app['id']))['data'];
        self::assertSame('À contacter', Json::arr($detail['stage'])['label'], 'créer un entretien ne change pas l’étape (BR-32)');
    }

    public function testInterviewReportAndParticipants(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev');
        $company = $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data'];
        $contact = $this->api('POST', '/api/contacts', ['lastName' => 'Martin', 'firstName' => 'Paul', 'companyId' => Scalar::string($company['id'])])['data'];
        $interview = $this->api('POST', '/api/applications/'.Scalar::string($app['id']).'/interviews', ['type' => 'RH', 'startsAt' => '2026-12-10T09:00:00Z'])['data'];

        $updated = $this->api('PATCH', '/api/interviews/'.Scalar::string($interview['id']), ['status' => 'réalisé', 'report' => 'Bon feeling', 'participantIds' => [Scalar::string($contact['id'])]])['data'];

        self::assertSame('réalisé', $updated['status']);
        self::assertSame('Bon feeling', $updated['report']);
        self::assertSame('Paul Martin', Json::arr(Json::arr($updated['participants'])[0])['displayName']);
    }

    public function testTechnicalTestOverdueAndResultLabels(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev');
        $path = '/api/applications/'.Scalar::string($app['id']).'/technical-tests';

        $test = $this->api('POST', $path, ['platform' => 'HackerRank', 'dueOn' => $this->day(-1)])['data'];
        self::assertTrue($test['overdue'], 'à réaliser et échéance dépassée (UC-10)');
        self::assertSame('en attente', $test['result']);

        $done = $this->api('PATCH', '/api/technical-tests/'.Scalar::string($test['id']), ['status' => 'soumis', 'result' => 'réussi'])['data'];
        self::assertFalse($done['overdue']);
        self::assertSame('réussi', $done['result']);
    }

    public function testInterviewsOfOtherUsersAreHidden(): void
    {
        $this->loginAs($this->createUser('owner@example.test'));
        $app = $this->createApplication('Dev');
        $this->api('POST', '/api/applications/'.Scalar::string($app['id']).'/interviews', ['type' => 'final', 'startsAt' => '2026-12-10T09:00:00Z']);

        $this->loginAs($this->createUser('intrus@example.test'));

        self::assertSame(404, $this->api('GET', '/api/applications/'.Scalar::string($app['id']).'/interviews')['status']);
    }
}
