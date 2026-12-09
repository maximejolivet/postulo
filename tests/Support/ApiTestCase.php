<?php

declare(strict_types=1);

namespace App\Tests\Support;

use App\Identity\Entity\User;
use App\Shared\Api\Scalar;
use App\Recruitment\Service\PipelineStageSeeder;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Base des tests d'API : base réinitialisée par migrations, comptes de test, appels JSON avec jeton CSRF.
 */
abstract class ApiTestCase extends WebTestCase
{
    protected const PASSWORD = 'mot-de-passe-de-test-long';

    protected KernelBrowser $client;
    protected EntityManagerInterface $entityManager;

    /** @var array<string, string> email => mot de passe, pour reconnexion */
    private array $passwords = [];
    protected string $csrfToken = '';

    protected function setUp(): void
    {
        $this->client = static::createClient();
        // Même noyau pour toutes les requêtes d'un test : session, limitation et index de recherche persistent.
        $this->client->disableReboot();
        $this->entityManager = static::getContainer()->get(EntityManagerInterface::class);
        DatabaseReset::reset(static::$kernel ?? static::bootKernel(), $this->entityManager);
        static::getContainer()->get('cache.app')->clear();
        // Fichiers de documents laissés par les tests précédents : répertoire de test uniquement.
        $documents = static::getContainer()->getParameter('kernel.project_dir').'/var/storage/documents';
        (new \Symfony\Component\Filesystem\Filesystem())->remove($documents);
        (new \Symfony\Component\Filesystem\Filesystem())->remove(static::getContainer()->getParameter('kernel.project_dir').'/var/storage/logos');
    }

    protected function tearDown(): void
    {
        $this->entityManager->close();
        parent::tearDown();
    }

    protected function createUser(string $email, string $name = 'Utilisateur de test'): User
    {
        $user = new User($email, $name);
        $user->setPassword(static::getContainer()->get(UserPasswordHasherInterface::class)->hashPassword($user, self::PASSWORD));
        $this->entityManager->persist($user);
        $this->entityManager->flush();
        static::getContainer()->get(PipelineStageSeeder::class)->seedDefaults($user);
        $this->passwords[$email] = self::PASSWORD;

        return $user;
    }

    /** Compte de test existant ; échoue si absent plutôt que de renvoyer null. */
    protected function userByEmail(string $email): User
    {
        $user = $this->entityManager->getRepository(User::class)->findOneBy(['email' => $email]);
        if (null === $user) {
            throw new \LogicException(sprintf('Compte de test introuvable : %s.', $email));
        }

        return $user;
    }

    protected function loginAs(User $user, ?string $password = null): void
    {
        $this->client->request('GET', '/api/csrf-token');
        $token = Scalar::string($this->decode()['token']);
        $this->client->request(
            'POST',
            '/api/login',
            server: ['CONTENT_TYPE' => 'application/json', 'HTTP_X_CSRF_TOKEN' => $token],
            content: json_encode(['email' => $user->getEmail(), 'password' => $password ?? $this->passwords[$user->getEmail()] ?? self::PASSWORD], \JSON_THROW_ON_ERROR),
        );
        $this->csrfToken = '';
        $this->client->request('GET', '/api/csrf-token');
        $this->csrfToken = Scalar::string($this->decode()['token']);
    }

    /**
     * @param array<string, mixed>|null $body
     * @return array{status: int, data: array<array-key, mixed>}
     */
    protected function api(string $method, string $uri, ?array $body = null): array
    {
        $server = [];
        if ('GET' !== $method) {
            $server['HTTP_X_CSRF_TOKEN'] = $this->csrfToken;
            $server['CONTENT_TYPE'] = 'application/json';
        }
        $this->client->request($method, $uri, server: $server, content: null === $body ? null : json_encode($body, \JSON_THROW_ON_ERROR));
        $response = $this->client->getResponse();
        $content = (string) $response->getContent();

        return [
            'status' => $response->getStatusCode(),
            'data' => str_starts_with($content, '{') || str_starts_with($content, '[') ? Json::arr(json_decode($content, true, 512, \JSON_THROW_ON_ERROR)) : [],
        ];
    }

    /** @return array<string, string> libellé d'étape => identifiant, pour l'utilisateur connecté */
    protected function stageIds(): array
    {
        $ids = [];
        foreach ($this->api('GET', '/api/pipeline-stages')['data'] as $stage) {
            $ids[Scalar::string(Json::arr($stage)['label'])] = Scalar::string(Json::arr($stage)['id']);
        }

        return $ids;
    }

    /** @return array<string, mixed> */
    protected function decode(): array
    {
        return Json::arr(json_decode((string) $this->client->getResponse()->getContent(), true, 512, \JSON_THROW_ON_ERROR));
    }

    /** Jour courant dans le fuseau de l'utilisateur de test (Europe/Paris), décalé de $days. */
    protected function day(int $days = 0): string
    {
        return (new \DateTimeImmutable('today', new \DateTimeZone('Europe/Paris')))->modify(sprintf('%+d days', $days))->format('Y-m-d');
    }

    /** Crée une offre d'emploi pour l'entreprise ; retourne son identifiant. Une candidature doit y être rattachée. */
    protected function createOffer(string $companyId, string $title = 'Développeur PHP'): string
    {
        return Scalar::string($this->api('POST', '/api/offers', ['title' => $title, 'companyId' => $companyId])['data']['id']);
    }

    /**
     * Crée une entreprise, une offre et une candidature ; retourne la candidature.
     * @return array<string, mixed>
     */
    protected function createApplication(string $title, string $stageLabel = 'À contacter', ?string $sentOn = null, string $company = 'Acme'): array
    {
        $companyId = Scalar::string($this->api('POST', '/api/companies', ['name' => $company, 'type' => 'ESN'])['data']['id'] ?? '');
        if ('' === $companyId) {
            $companyId = Scalar::string(Json::arr(Json::arr($this->api('GET', '/api/companies?q='.rawurlencode($company))['data']['items'])[0])['id']);
        }
        $body = ['title' => $title, 'companyId' => $companyId, 'jobOfferId' => $this->createOffer($companyId, $title), 'stageId' => $this->stageIds()[$stageLabel], 'origin' => 'spontanée', 'channel' => 'email', 'recruitmentMode' => 'direct'];
        if (null !== $sentOn) {
            $body['sentOn'] = $sentOn;
        }

        return $this->api('POST', '/api/applications', $body)['data'];
    }

    /**
     * Téléversement multipart avec jeton CSRF.
     * @param array<string, string> $fields
     * @return array{status: int, data: array<array-key, mixed>}
     */
    protected function upload(string $uri, array $fields, \Symfony\Component\HttpFoundation\File\UploadedFile $file): array
    {
        $this->client->request('POST', $uri, $fields, ['file' => $file], ['HTTP_X_CSRF_TOKEN' => $this->csrfToken]);
        $response = $this->client->getResponse();
        $content = (string) $response->getContent();

        return ['status' => $response->getStatusCode(), 'data' => '' === $content || !str_starts_with($content, '{') && !str_starts_with($content, '[') ? [] : Json::arr(json_decode($content, true, 512, \JSON_THROW_ON_ERROR))];
    }

    /** Fichier temporaire de contenu donné, nommé comme sur le poste de l'utilisateur. */
    protected function tempFile(string $content, string $name, string $mime): \Symfony\Component\HttpFoundation\File\UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'pstl');
        file_put_contents($path, $content);

        return new \Symfony\Component\HttpFoundation\File\UploadedFile($path, $name, $mime, null, true);
    }
}
