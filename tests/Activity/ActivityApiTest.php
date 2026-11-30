<?php

declare(strict_types=1);

namespace App\Tests\Activity;

use App\Tests\Support\ApiTestCase;

/** Journal d'activités et notes (UC-07, BR-24 à BR-26). */
final class ActivityApiTest extends ApiTestCase
{
    public function testActivitiesAreListedNewestFirstAndFeedSearch(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $companyId = (string) $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id'];
        $app = $this->api('POST', '/api/applications', [
            'title' => 'Dev', 'companyId' => $companyId, 'stageId' => $this->stageIds()['À contacter'],
            'origin' => 'offre', 'channel' => 'email', 'recruitmentMode' => 'sur profil',
        ])['data'];
        $path = '/api/applications/'.$app['id'].'/activities';

        $old = $this->api('POST', $path, ['type' => 'appel', 'occurredAt' => '2026-11-01T09:00:00+01:00', 'content' => 'Premier appel']);
        $new = $this->api('POST', $path, ['type' => 'note', 'content' => 'Relance prévue lundi']);

        self::assertSame(201, $old['status']);
        self::assertSame('2026-11-01T08:00:00+00:00', $old['data']['occurredAt'], 'instant stocké en UTC');
        $list = $this->api('GET', $path)['data'];
        self::assertSame([(string) $new['data']['id'], (string) $old['data']['id']], array_map(static fn (array $a): string => (string) $a['id'], $list));

        self::assertSame(1, $this->api('GET', '/api/applications?q=lundi')['data']['total'], 'le contenu des activités est recherchable');
    }

    public function testActivityRejectsUnknownType(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $companyId = (string) $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id'];
        $app = $this->api('POST', '/api/applications', [
            'title' => 'Dev', 'companyId' => $companyId, 'stageId' => $this->stageIds()['À contacter'],
            'origin' => 'offre', 'channel' => 'email', 'recruitmentMode' => 'inconnu',
        ])['data'];

        self::assertSame(422, $this->api('POST', '/api/applications/'.$app['id'].'/activities', ['type' => 'entretien'])['status'], 'un entretien n’est pas une activité (BR-24)');
    }
}
