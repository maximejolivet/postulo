<?php

declare(strict_types=1);

namespace App\Tests\Company;

use App\Company\Controller\CompanyImportController;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Import CSV des entreprises : simulation, enregistrement, doublons, erreurs par ligne, isolation (UC-02, BR-01). */
final class CompanyImportApiTest extends ApiTestCase
{
    private const HEADER = "Nom;Type;Site web;Ville;Pays;Notes\n";

    public function testDryRunReportsWithoutWriting(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $response = $this->importCsv(self::HEADER."Acme;ESN;https://acme.example.test;Lyon;France;Note\nBeta;agence;;;;\n", dryRun: true);

        self::assertSame(200, $response['status']);
        self::assertTrue(Json::arr($response['data'])['dryRun']);
        self::assertSame(2, Json::arr($response['data'])['total']);
        self::assertSame(2, Json::arr($response['data'])['created']);
        self::assertSame([], Json::arr(Json::arr($response['data'])['errors']));
        self::assertSame([], $this->api('GET', '/api/companies')['data']['items']);
    }

    public function testCommitCreatesCompaniesWithMappedFields(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $response = $this->importCsv(self::HEADER."  Acme  ;ESN;https://acme.example.test;Lyon;France;\"Ligne 1\nLigne 2\"\n", dryRun: false);

        self::assertSame(200, $response['status']);
        self::assertFalse(Json::arr($response['data'])['dryRun']);
        self::assertSame(1, Json::arr($response['data'])['created']);

        $company = Json::arr($this->api('GET', '/api/companies')['data']['items'])[0];
        self::assertSame('Acme', Json::arr($company)['name']);
        self::assertSame('ESN', Json::arr($company)['type']);
        self::assertSame('https://acme.example.test', Json::arr($company)['website']);
        self::assertSame('Lyon', Json::arr($company)['city']);
        self::assertSame("Ligne 1\nLigne 2", Json::arr($company)['notes']);
    }

    public function testInvalidRowsAreReportedAndValidRowsStillImported(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $csv = self::HEADER
            .";ESN;;;;\n"                          // ligne 2 : nom manquant
            ."Gamma;inconnu;;;;\n"                  // ligne 3 : type inconnu
            ."Delta;ESN;pas une url;;;\n"          // ligne 4 : URL invalide
            ."Epsilon;ESN;;;;\n"                    // ligne 5 : valide
            ."Zeta;ESN;;;\n";                       // ligne 6 : nombre de colonnes incorrect
        $response = $this->importCsv($csv, dryRun: false);

        self::assertSame(200, $response['status']);
        self::assertSame(5, Json::arr($response['data'])['total']);
        self::assertSame(1, Json::arr($response['data'])['created']);
        self::assertSame([2, 3, 4, 6], array_column(Json::arr(Json::arr($response['data'])['errors']), 'row'));
        self::assertStringContainsString('Nom', Scalar::string(Json::arr(Json::arr(Json::arr($response['data'])['errors'])[0])['message']));
        self::assertStringContainsString('inconnue', Scalar::string(Json::arr(Json::arr(Json::arr($response['data'])['errors'])[1])['message']));
        self::assertStringContainsString('URL', Scalar::string(Json::arr(Json::arr(Json::arr($response['data'])['errors'])[2])['message']));
        self::assertStringContainsString('colonnes', Scalar::string(Json::arr(Json::arr(Json::arr($response['data'])['errors'])[3])['message']));

        $names = array_column(Json::arr($this->api('GET', '/api/companies')['data']['items']), 'name');
        self::assertSame(['Epsilon'], $names);
    }

    public function testDuplicatesAreSkippedAndReported(): void
    {
        $user = $this->createUser('ada@example.test');
        $this->loginAs($user);
        $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN']);

        // « acme » existe déjà (casse ignorée) ; « Beta » apparaît deux fois dans le fichier.
        $response = $this->importCsv(self::HEADER."acme;ESN;;;;\nBeta;agence;;;;\nBeta;agence;;;;\n", dryRun: false);

        self::assertSame(3, Json::arr($response['data'])['total']);
        self::assertSame(1, Json::arr($response['data'])['created']);
        self::assertSame([['row' => 2, 'name' => 'acme'], ['row' => 4, 'name' => 'Beta']], Json::arr($response['data'])['duplicates']);
        self::assertCount(2, Json::arr($this->api('GET', '/api/companies')['data']['items']));
    }

    public function testDuplicateDetectionIsScopedToCurrentUser(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN']);
        $this->loginAs($this->createUser('grace@example.test'));

        $response = $this->importCsv(self::HEADER."Acme;ESN;;;;\n", dryRun: false);

        self::assertSame(1, Json::arr($response['data'])['created']);
        self::assertSame([], Json::arr($response['data'])['duplicates']);
    }

    public function testReportsIgnoredColumnsAndRejectsMissingRequiredColumn(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $ignored = $this->importCsv("Nom;Type;Commentaire\nAcme;ESN;rien\n", dryRun: true);
        self::assertSame(['Commentaire'], Json::arr($ignored['data'])['ignoredColumns']);

        $missing = $this->importCsv("Nom;Secteur\nAcme;Conseil\n", dryRun: true);
        self::assertSame(422, $missing['status']);
    }

    public function testRejectsInvalidFilesAndDoesNotWrite(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $latin1 = $this->upload('/api/imports/companies', ['dryRun' => '0'], $this->tempFile("Nom;Type\nSoci\xE9t\xE9;ESN\n", 'entreprises.csv', 'text/csv'));
        self::assertSame(422, $latin1['status']);

        $pdf = $this->upload('/api/imports/companies', ['dryRun' => '0'], $this->tempFile(self::HEADER."Acme;ESN;;;;\n", 'entreprises.pdf', 'application/pdf'));
        self::assertSame(422, $pdf['status']);

        $huge = $this->upload('/api/imports/companies', ['dryRun' => '0'], $this->tempFile(self::HEADER.str_repeat('a', CompanyImportController::MAX_BYTES), 'gros.csv', 'text/csv'));
        self::assertSame(422, $huge['status']);

        $none = $this->api('POST', '/api/imports/companies');
        self::assertSame(422, $none['status']);

        self::assertSame([], $this->api('GET', '/api/companies')['data']['items']);
    }

    /** @return array{status: int, data: mixed} */
    private function importCsv(string $csv, bool $dryRun): array
    {
        return $this->upload(
            '/api/imports/companies',
            ['dryRun' => $dryRun ? '1' : '0'],
            $this->tempFile($csv, 'entreprises.csv', 'text/csv'),
        );
    }
}
