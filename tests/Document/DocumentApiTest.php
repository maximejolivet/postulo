<?php

declare(strict_types=1);

namespace App\Tests\Document;

use App\Document\Service\DocumentStorage;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Documents : type réel, taille, stockage privé, téléchargement réservé au propriétaire (UC-16, BR-43 à BR-46). */
final class DocumentApiTest extends ApiTestCase
{
    private const PDF = "%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n";

    public function testUploadStoresPrivatelyWithGeneratedNameAndCleanLabel(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev');

        $file = $this->tempFile(self::PDF, '../../mon CV.pdf', 'application/pdf');
        $response = $this->upload('/api/documents', ['type' => 'CV', 'applicationId' => Scalar::string($app['id'])], $file);

        self::assertSame(201, $response['status']);
        self::assertSame('mon CV.pdf', $response['data']['originalName'], 'nom affiché nettoyé, sans chemin (BR-44)');
        self::assertSame('application/pdf', $response['data']['mimeType']);

        $stored = $this->entityManager->getRepository(\App\Document\Entity\Document::class)->find($response['data']['id']);
        self::assertNotNull($stored);
        self::assertMatchesRegularExpression('/^[a-f0-9]{32}\.pdf$/', $stored->getStoragePath(), 'nom physique généré');
        self::assertStringNotContainsString('public', (string) static::getContainer()->getParameter('kernel.project_dir').'/'.$stored->getStoragePath(), 'hors public/ (BR-43)');
    }

    public function testRejectsDisallowedTypeAndOversizeFile(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $script = $this->upload('/api/documents', ['type' => 'autre'], $this->tempFile("#!/bin/sh\necho ok\n", 'run.sh', 'application/x-sh'));
        self::assertSame(422, $script['status'], 'type réel non autorisé (BR-45)');

        $huge = $this->upload('/api/documents', ['type' => 'autre'], $this->tempFile(self::PDF.str_repeat('a', DocumentStorage::MAX_BYTES), 'gros.pdf', 'application/pdf'));
        self::assertSame(422, $huge['status'], 'taille maximale 10 Mo (BR-45)');
    }

    public function testOnlyOwnerCanDownloadWithSafeHeaders(): void
    {
        $this->loginAs($this->createUser('owner@example.test'));
        $doc = $this->upload('/api/documents', ['type' => 'CV'], $this->tempFile(self::PDF, 'cv.pdf', 'application/pdf'))['data'];

        $this->client->request('GET', '/api/documents/'.Scalar::string($doc['id']).'/download');
        $response = $this->client->getResponse();
        self::assertSame(200, $response->getStatusCode());
        self::assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        self::assertStringStartsWith('attachment', (string) $response->headers->get('Content-Disposition'));
        \assert($response instanceof \Symfony\Component\HttpFoundation\BinaryFileResponse);
        self::assertSame(self::PDF, file_get_contents($response->getFile()->getPathname()));

        $this->loginAs($this->createUser('intrus@example.test'));
        $this->client->request('GET', '/api/documents/'.Scalar::string($doc['id']).'/download');
        self::assertSame(404, $this->client->getResponse()->getStatusCode(), 'téléchargement non autorisé refusé (BR-46)');
    }

    public function testDeletingApplicationRemovesItsFiles(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev');
        $doc = $this->upload('/api/documents', ['type' => 'offre', 'applicationId' => Scalar::string($app['id'])], $this->tempFile(self::PDF, 'offre.pdf', 'application/pdf'))['data'];
        $stored = $this->entityManager->getRepository(\App\Document\Entity\Document::class)->find($doc['id']);
        $storage = static::getContainer()->get(DocumentStorage::class);
        \assert($stored instanceof \App\Document\Entity\Document);
        self::assertTrue($storage->exists($stored->getStoragePath()));

        $this->api('DELETE', '/api/applications/'.Scalar::string($app['id']), ['confirm' => true]);

        self::assertFalse($storage->exists($stored->getStoragePath()), 'fichier supprimé avec la candidature (BR-49)');
    }

    public function testDocumentIsLinkedToJobOfferAndListedWithIt(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $companyId = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);
        $offer = $this->api('POST', '/api/offers', ['title' => 'Dev PHP', 'companyId' => $companyId])['data'];

        $doc = $this->upload('/api/documents', ['type' => 'offre', 'jobOfferId' => Scalar::string($offer['id'])], $this->tempFile(self::PDF, 'annonce.pdf', 'application/pdf'))['data'];
        $this->upload('/api/documents', ['type' => 'CV'], $this->tempFile(self::PDF, 'cv.pdf', 'application/pdf'));

        self::assertSame('Dev PHP', Json::arr($doc['jobOffer'])['title']);
        $linked = $this->api('GET', '/api/documents?jobOfferId='.Scalar::string($offer['id']))['data'];
        self::assertCount(1, $linked, 'seul le document rattaché à l’offre est listé');
        self::assertSame(Json::arr($doc)['id'], Json::arr($linked[0])['id']);
    }

    public function testCompanyLibraryListsOnlyItsDocumentsAndRefusesOtherUsersCompanies(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $acme = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);
        $doc = $this->upload('/api/documents', ['type' => 'autre', 'companyId' => $acme], $this->tempFile(self::PDF, 'plaquette.pdf', 'application/pdf'))['data'];
        $this->upload('/api/documents', ['type' => 'CV'], $this->tempFile(self::PDF, 'cv.pdf', 'application/pdf'));

        $library = $this->api('GET', '/api/documents?companyId='.$acme)['data'];
        self::assertCount(1, $library, 'seuls les documents de l’entreprise sont listés');
        self::assertSame(Json::arr($doc)['id'], Json::arr($library[0])['id']);
        self::assertSame('Acme', Json::arr($library[0]['company'])['name']);

        $this->loginAs($this->createUser('bob@example.test'));
        self::assertSame(404, $this->upload('/api/documents', ['type' => 'autre', 'companyId' => $acme], $this->tempFile(self::PDF, 'x.pdf', 'application/pdf'))['status'], 'pas de dépôt dans l’entreprise d’un autre');
        self::assertSame(404, $this->api('GET', '/api/documents?companyId='.$acme)['status'], 'médiathèque isolée par utilisateur');
    }

    public function testCompanyWithLibraryDocumentCannotBeDeletedUntilDocumentIsRemoved(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $acme = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);
        $doc = $this->upload('/api/documents', ['type' => 'autre', 'companyId' => $acme], $this->tempFile(self::PDF, 'plaquette.pdf', 'application/pdf'))['data'];

        $blocked = $this->api('DELETE', '/api/companies/'.$acme);
        self::assertSame(422, $blocked['status'], 'l’entreprise garde le lien avec ses documents');
        self::assertStringContainsString('médiathèque', Scalar::string($blocked['data']['title']));

        self::assertSame(204, $this->api('DELETE', '/api/documents/'.Scalar::string(Json::arr($doc)['id']))['status']);
        self::assertSame(204, $this->api('DELETE', '/api/companies/'.$acme)['status'], 'suppression possible une fois la médiathèque vide');
    }
}
