<?php

declare(strict_types=1);

namespace App\Tests\Company;

use App\Shared\Api\Scalar;
use App\Tests\Support\ApiTestCase;

/** Recherche des contacts par nom, prénom et entreprise, isolée par utilisateur. */
final class ContactSearchTest extends ApiTestCase
{
    public function testSearchMatchesFirstNameLastNameAndCompanyName(): void
    {
        $ada = $this->createUser('ada@example.test');
        $this->loginAs($ada);
        $acme = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme Digital', 'type' => 'ESN'])['data']['id']);
        $other = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Initech', 'type' => 'Éditeur'])['data']['id']);
        $this->api('POST', '/api/contacts', ['lastName' => 'Dupont', 'firstName' => 'Jean', 'companyId' => $acme]);
        $this->api('POST', '/api/contacts', ['lastName' => 'Martin', 'firstName' => 'Claire', 'companyId' => $other]);

        self::assertSame(1, $this->api('GET', '/api/contacts?q=dupont')['data']['total'], 'nom');
        self::assertSame(1, $this->api('GET', '/api/contacts?q=claire')['data']['total'], 'prénom');
        self::assertSame(1, $this->api('GET', '/api/contacts?q=acme')['data']['total'], 'entreprise');
        self::assertSame(1, $this->api('GET', '/api/contacts?q=JEAN%20DUPONT')['data']['total'], 'prénom et nom combinés');
        self::assertSame(0, $this->api('GET', '/api/contacts?q=acme%20martin')['data']['total'], 'chaque mot doit correspondre');
    }

    public function testSearchIsIsolatedPerUser(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);
        $this->api('POST', '/api/contacts', ['lastName' => 'Dupont', 'firstName' => 'Jean', 'companyId' => $company]);

        $this->loginAs($this->createUser('bob@example.test'));

        self::assertSame(0, $this->api('GET', '/api/contacts?q=acme')['data']['total'], 'contacts et entreprises d’un autre utilisateur non visibles');
    }
}
