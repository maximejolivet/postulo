<?php

declare(strict_types=1);

namespace App\Tests\Activity;

use App\Tests\Support\ApiTestCase;
use App\Shared\Api\Scalar;
use App\Tests\Support\Json;

/** Journal d'activités et notes (UC-07, BR-24 à BR-26). */
final class ActivityApiTest extends ApiTestCase
{
    public function testActivitiesAreListedNewestFirstAndFeedSearch(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $companyId = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);
        $app = $this->api('POST', '/api/applications', [
            'title' => 'Dev', 'companyId' => $companyId, 'jobOfferId' => $this->createOffer($companyId), 'stageId' => $this->stageIds()['À contacter'],
            'origin' => 'spontanée', 'channel' => 'email', 'recruitmentMode' => 'sur profil',
        ])['data'];
        $path = '/api/applications/'.Scalar::string($app['id']).'/activities';

        $old = $this->api('POST', $path, ['type' => 'appel', 'occurredAt' => '2026-11-01T09:00:00+01:00', 'content' => 'Premier appel']);
        $new = $this->api('POST', $path, ['type' => 'note', 'content' => 'Relance prévue lundi']);

        self::assertSame(201, $old['status']);
        self::assertSame('2026-11-01T08:00:00+00:00', $old['data']['occurredAt'], 'instant stocké en UTC');
        $list = $this->api('GET', $path)['data'];
        self::assertSame([Scalar::string($new['data']['id']), Scalar::string($old['data']['id'])], array_map(static fn (mixed $a): string => Scalar::string(Json::arr($a)['id']), $list));

        self::assertSame(1, $this->api('GET', '/api/applications?q=lundi')['data']['total'], 'le contenu des activités est recherchable');
    }

    public function testActivityRejectsUnknownType(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $companyId = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);
        $app = $this->api('POST', '/api/applications', [
            'title' => 'Dev', 'companyId' => $companyId, 'jobOfferId' => $this->createOffer($companyId), 'stageId' => $this->stageIds()['À contacter'],
            'origin' => 'spontanée', 'channel' => 'email', 'recruitmentMode' => 'inconnu',
        ])['data'];

        self::assertSame(422, $this->api('POST', '/api/applications/'.Scalar::string($app['id']).'/activities', ['type' => 'entretien'])['status'], 'un entretien n’est pas une activité (BR-24)');
    }
}
