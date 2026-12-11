<?php

declare(strict_types=1);

namespace App\Tests\Company;

use App\Shared\Api\Scalar;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;

/** Liste des entreprises : drapeau « sans offre ni candidature » (sert au repère visuel). */
final class CompanyActivityFlagTest extends ApiTestCase
{
    public function testFlagIsTrueOnlyWhenCompanyHasNoOfferNorApplication(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $idle = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Vide', 'type' => 'Autre'])['data']['id']);
        $withOffer = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Avec offre', 'type' => 'ESN'])['data']['id']);
        $this->createOffer($withOffer);
        $withApplication = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Avec candidature', 'type' => 'ESN'])['data']['id']);
        $this->createApplication('Développeur', 'À contacter', null, 'Avec candidature');

        $items = Json::arr($this->api('GET', '/api/companies?perPage=100')['data'])['items'];
        $flags = [];
        foreach ($items as $item) {
            $flags[Scalar::string(Json::arr($item)['name'])] = Json::arr($item)['hasOffersOrApplications'];
        }

        self::assertTrue($flags['Vide'] === false, 'entreprise sans offre ni candidature : drapeau faux');
        self::assertTrue($flags['Avec offre'] === true);
        self::assertTrue($flags['Avec candidature'] === true);
    }
}
