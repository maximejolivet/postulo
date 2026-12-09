<?php

declare(strict_types=1);

namespace App\Tests\Identity\Controller;

use App\Identity\Entity\User;
use App\Tests\Support\DatabaseReset;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Scénarios d'authentification : session, CSRF, limitation des tentatives (UC-01). */
final class AuthenticationTest extends WebTestCase
{
    private const PASSWORD = 'mot-de-passe-de-test-long';
    private const EMAIL = 'ada@example.test';

    private KernelBrowser $client;
    private EntityManagerInterface $entityManager;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        // Le noyau ne doit pas redémarrer entre les requêtes : le cache de limitation et la session doivent persister.
        $this->client->disableReboot();
        $container = static::getContainer();
        $this->entityManager = $container->get(EntityManagerInterface::class);

        DatabaseReset::reset(static::$kernel ?? static::bootKernel(), $this->entityManager);
        // Compteurs de limitation remis à zéro pour chaque test.
        $container->get('cache.app')->clear();

        $user = new User(self::EMAIL, 'Ada Lovelace');
        $hasher = $container->get(UserPasswordHasherInterface::class);
        $user->setPassword($hasher->hashPassword($user, self::PASSWORD));
        $this->entityManager->persist($user);
        $this->entityManager->flush();
    }

    protected function tearDown(): void
    {
        $this->entityManager->close();
        parent::tearDown();
    }

    public function testAnonymousUserCannotReadCurrentUser(): void
    {
        $this->client->request('GET', '/api/me');

        self::assertResponseStatusCodeSame(401);
    }

    public function testLoginWithValidCredentialsReturnsUserWithoutSensitiveFields(): void
    {
        $token = $this->csrfToken();
        $this->login(self::EMAIL, self::PASSWORD, $token);

        self::assertResponseIsSuccessful();
        $data = json_decode((string) $this->client->getResponse()->getContent(), true, flags: \JSON_THROW_ON_ERROR);
        self::assertSame(self::EMAIL, Json::arr($data)['email']);
        self::assertSame('Ada Lovelace', Json::arr($data)['displayName']);
        self::assertSame('Europe/Paris', Json::arr($data)['timezone']);
        self::assertArrayNotHasKey('password', Json::arr($data));
        self::assertArrayNotHasKey('roles', Json::arr($data));
    }

    public function testSessionIsKeptForCurrentUserRequests(): void
    {
        $this->login(self::EMAIL, self::PASSWORD, $this->csrfToken());

        $this->client->request('GET', '/api/me');

        self::assertResponseIsSuccessful();
    }

    public function testWrongPasswordIsRefusedWithGenericError(): void
    {
        $this->login(self::EMAIL, 'mauvais-mot-de-passe', $this->csrfToken());

        self::assertResponseStatusCodeSame(401);
        // Message générique : ne révèle ni l'existence du compte ni la cause exacte.
        self::assertStringContainsString('Adresse email ou mot de passe incorrect.', (string) $this->client->getResponse()->getContent());
    }

    public function testMutationWithoutCsrfTokenIsRefused(): void
    {
        $this->client->request(
            'POST',
            '/api/login',
            server: ['CONTENT_TYPE' => 'application/json'],
            content: json_encode(['email' => self::EMAIL, 'password' => self::PASSWORD], \JSON_THROW_ON_ERROR),
        );

        self::assertResponseStatusCodeSame(403);
    }

    public function testMutationWithForgedCsrfTokenIsRefused(): void
    {
        $this->client->request('GET', '/api/csrf-token');
        $this->login(self::EMAIL, self::PASSWORD, 'jeton-forge');

        self::assertResponseStatusCodeSame(403);
    }

    public function testRepeatedFailuresAreThrottled(): void
    {
        $token = $this->csrfToken();
        for ($i = 0; $i < 5; ++$i) {
            $this->login(self::EMAIL, 'mauvais-mot-de-passe', $token);
            self::assertResponseStatusCodeSame(401);
        }

        $this->login(self::EMAIL, 'mauvais-mot-de-passe', $token);

        self::assertResponseStatusCodeSame(429);
    }

    public function testLogoutEndsSessionWithNoContent(): void
    {
        $this->login(self::EMAIL, self::PASSWORD, $this->csrfToken());
        // Après authentification, la session est renouvelée : le client doit obtenir un nouveau jeton.
        $token = $this->csrfToken();

        $this->client->request(
            'POST',
            '/api/logout',
            server: ['HTTP_X_CSRF_TOKEN' => $token],
        );
        self::assertResponseStatusCodeSame(204);

        $this->client->request('GET', '/api/me');
        self::assertResponseStatusCodeSame(401);
    }

    public function testSpaRouteServesHtmlShell(): void
    {
        $this->client->request('GET', '/connexion');

        self::assertResponseIsSuccessful();
        self::assertStringContainsString('<div id="root">', (string) $this->client->getResponse()->getContent());
    }

    private function csrfToken(): string
    {
        $this->client->request('GET', '/api/csrf-token');
        $data = json_decode((string) $this->client->getResponse()->getContent(), true, flags: \JSON_THROW_ON_ERROR);

        return Scalar::string(Json::arr($data)['token']);
    }

    private function login(string $email, string $password, string $token): void
    {
        $this->client->request(
            'POST',
            '/api/login',
            server: ['CONTENT_TYPE' => 'application/json', 'HTTP_X_CSRF_TOKEN' => $token],
            content: json_encode(['email' => $email, 'password' => $password], \JSON_THROW_ON_ERROR),
        );
    }
}
