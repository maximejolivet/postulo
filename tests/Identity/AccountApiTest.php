<?php

declare(strict_types=1);

namespace App\Tests\Identity;

use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;

/** Export et suppression du compte (UC-19). */
final class AccountApiTest extends ApiTestCase
{
    public function testExportContainsOnlyOwnDataAsAttachment(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $this->createApplication('Ma candidature', 'À contacter', null, 'Mon entreprise');

        $this->client->request('GET', '/api/account/export');
        $export = Json::arr(json_decode((string) $this->client->getResponse()->getContent(), true));

        self::assertStringStartsWith('attachment', (string) $this->client->getResponse()->headers->get('Content-Disposition'));
        self::assertSame('ada@example.test', Json::arr(Json::arr($export)['account'])['email']);
        self::assertSame('Ma candidature', Json::arr(Json::arr(Json::arr($export)['applications'])[0])['title']);
        self::assertSame('Mon entreprise', Json::arr(Json::arr(Json::arr($export)['companies'])[0])['name']);
        self::assertArrayNotHasKey('password', Json::arr(Json::arr($export)['account']));
    }

    public function testDeletionRequiresExactConfirmationAndPassword(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $this->createApplication('Dev');

        self::assertSame(422, $this->api('DELETE', '/api/account', ['confirm' => 'oui', 'password' => self::PASSWORD])['status']);
        self::assertSame(422, $this->api('DELETE', '/api/account', ['confirm' => 'SUPPRIMER MON COMPTE', 'password' => 'mauvais-mot-de-passe'])['status']);
        self::assertSame(200, $this->api('GET', '/api/me')['status'], 'toujours connectée après refus');
    }

    public function testDeletionRemovesAccountAndItsDataOnly(): void
    {
        $ada = $this->createUser('ada@example.test');
        $bob = $this->createUser('bob@example.test');
        $this->loginAs($bob);
        $this->createApplication('Candidature de Bob', 'À contacter', null, 'Entreprise Bob');
        $this->loginAs($ada);
        $this->createApplication('Candidature d’Ada', 'À contacter', null, 'Entreprise Ada');

        self::assertSame(204, $this->api('DELETE', '/api/account', ['confirm' => 'SUPPRIMER MON COMPTE', 'password' => self::PASSWORD])['status']);

        // Requête suivante dans un noyau neuf, comme en production : la session a été invalidée.
        $this->client->enableReboot();
        $this->client->request('GET', '/api/me');
        self::assertSame(401, $this->client->getResponse()->getStatusCode(), 'session fermée');
        $this->client->disableReboot();
        $this->loginAs($bob);
        self::assertSame(1, $this->api('GET', '/api/applications')['data']['total'], 'les données des autres comptes sont intactes');
        self::assertNull($this->entityManager->getRepository(\App\Identity\Entity\User::class)->findOneBy(['email' => 'ada@example.test']));
    }

    public function testPreferencesAcceptKnownThemeAndTimezoneOnly(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $ok = $this->api('PATCH', '/api/account/preferences', ['theme' => 'dark', 'timezone' => 'Europe/London']);
        self::assertSame(200, $ok['status']);
        self::assertSame('dark', $ok['data']['theme']);
        $contrast = $this->api('PATCH', '/api/account/preferences', ['highContrast' => true]);
        self::assertTrue($contrast['data']['highContrast']);
        self::assertSame('Europe/London', $this->api('GET', '/api/me')['data']['timezone'], 'préférence enregistrée (BR-03)');

        self::assertSame(422, $this->api('PATCH', '/api/account/preferences', ['theme' => 'néon'])['status']);
        self::assertSame(422, $this->api('PATCH', '/api/account/preferences', ['timezone' => 'Mars/Olympus'])['status']);
    }
}
