<?php

declare(strict_types=1);

namespace App\Tests\Recruitment;

use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Modèles de messages : CRUD, validation et isolation entre utilisateurs (UC-24, BR-01). */
final class MessageTemplateApiTest extends ApiTestCase
{
    public function testCreatesListsUpdatesAndDeletesOwnTemplates(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $created = $this->api('POST', '/api/message-templates', ['name' => 'Relance', 'body' => 'Bonjour {interlocuteur}, je reviens vers {entreprise}.']);
        self::assertSame(201, $created['status']);
        $id = Scalar::string($created['data']['id']);

        $list = Json::arr($this->api('GET', '/api/message-templates')['data']);
        self::assertCount(1, $list);

        $updated = $this->api('PATCH', '/api/message-templates/'.$id, ['name' => 'Relance courte', 'body' => 'Bonjour.']);
        self::assertSame(200, $updated['status']);
        self::assertSame('Relance courte', $updated['data']['name']);

        self::assertSame(204, $this->api('DELETE', '/api/message-templates/'.$id)['status']);
        self::assertSame([], $this->api('GET', '/api/message-templates')['data']);
    }

    public function testRejectsEmptyNameAndBody(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $response = $this->api('POST', '/api/message-templates', ['name' => '', 'body' => '']);

        self::assertSame(422, $response['status']);
        self::assertArrayHasKey('name', Json::arr($response['data']['errors']));
        self::assertArrayHasKey('body', Json::arr($response['data']['errors']));
    }

    public function testOtherUsersCannotSeeOrChangeTemplates(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $id = Scalar::string($this->api('POST', '/api/message-templates', ['name' => 'Privé', 'body' => 'Texte'])['data']['id']);

        $this->loginAs($this->createUser('bob@example.test'));

        self::assertSame([], $this->api('GET', '/api/message-templates')['data']);
        self::assertSame(404, $this->api('PATCH', '/api/message-templates/'.$id, ['name' => 'Volé', 'body' => 'x'])['status']);
        self::assertSame(404, $this->api('DELETE', '/api/message-templates/'.$id)['status']);
    }
}
