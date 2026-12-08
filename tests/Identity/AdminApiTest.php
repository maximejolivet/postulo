<?php

declare(strict_types=1);

namespace App\Tests\Identity;

use App\Identity\Entity\User;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Back office : accès réservé aux administrateurs, métadonnées seulement, aucune donnée métier (BR-01). */
final class AdminApiTest extends ApiTestCase
{
    private function admin(): User
    {
        $admin = $this->createUser('admin@example.test', 'Administratrice');
        $admin->grantAdmin();
        $this->entityManager->flush();

        return $admin;
    }

    public function testAnonymousAndRegularUsersAreRefused(): void
    {
        $this->client->request('GET', '/api/admin/accounts');
        self::assertSame(401, $this->client->getResponse()->getStatusCode());

        $this->loginAs($this->createUser('ada@example.test'));
        self::assertSame(403, $this->api('GET', '/api/admin/accounts')['status'], 'rôle administrateur requis');
    }

    public function testAdminListsAccountsWithoutBusinessContent(): void
    {
        $this->loginAs($this->createUser('bob@example.test'));
        $this->createApplication('Candidature secrète', 'À contacter', null, 'Entreprise secrète');
        $this->loginAs($this->createUser('ada@example.test'));
        $this->createApplication('Candidature d’Ada', 'À contacter', null, 'Entreprise Ada');
        $this->admin();
        $this->loginAs($this->userByEmail('admin@example.test'));

        $list = $this->api('GET', '/api/admin/accounts')['data'];
        $byEmail = [];
        foreach (Json::arr($list['items']) as $item) {
            $byEmail[Scalar::string(Json::arr($item)['email'])] = $item;
        }

        self::assertTrue(Json::arr($byEmail['admin@example.test'])['isAdmin']);
        self::assertSame(1, Json::arr($byEmail['ada@example.test'])['applications'], 'compte compté, contenu non exposé');
        self::assertStringNotContainsString('Candidature d’Ada', json_encode($list, JSON_THROW_ON_ERROR));
        self::assertStringNotContainsString('Candidature secrète', json_encode($list, JSON_THROW_ON_ERROR));
        self::assertArrayNotHasKey('password', Json::arr($byEmail['ada@example.test']));
    }

    public function testAdminCreatesAccountWithDefaultPipeline(): void
    {
        $this->admin();
        $this->loginAs($this->userByEmail('admin@example.test'));

        $created = $this->api('POST', '/api/admin/accounts', ['email' => 'nouveau@example.test', 'displayName' => 'Nouvelle', 'password' => 'mot-de-passe-initial-1']);
        self::assertSame(201, $created['status']);

        $this->loginAs($this->userByEmail('nouveau@example.test'));
        self::assertCount(14, $this->api('GET', '/api/pipeline-stages')['data'], 'pipeline initial créé');
    }

    public function testAdminResetsPasswordAndDeletesOtherAccountsOnly(): void
    {
        $ada = $this->createUser('ada@example.test');
        $admin = $this->admin();
        $this->loginAs($admin);

        self::assertSame(422, $this->api('PUT', '/api/admin/accounts/'.$ada->getId().'/password', ['password' => 'trop-court'])['status']);
        self::assertSame(204, $this->api('PUT', '/api/admin/accounts/'.$ada->getId().'/password', ['password' => 'nouveau-mot-de-passe-1'])['status']);

        $this->client->request('POST', '/api/logout', server: ['HTTP_X_CSRF_TOKEN' => $this->csrfToken]);
        $this->loginAs($ada, 'nouveau-mot-de-passe-1');
        self::assertSame(200, $this->api('GET', '/api/me')['status'], 'l’utilisateur peut se connecter avec le nouveau mot de passe');

        $this->loginAs($admin);
        self::assertSame(422, $this->api('DELETE', '/api/admin/accounts/'.$admin->getId(), ['confirm' => true])['status'], 'pas d’auto-suppression');
        self::assertSame(422, $this->api('DELETE', '/api/admin/accounts/'.$ada->getId(), [])['status'], 'confirmation requise');
        self::assertSame(204, $this->api('DELETE', '/api/admin/accounts/'.$ada->getId(), ['confirm' => true])['status']);
        self::assertNull($this->entityManager->getRepository(User::class)->findOneBy(['email' => 'ada@example.test']));
    }
}
