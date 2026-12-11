<?php

declare(strict_types=1);

namespace App\Tests\Recruitment;

use App\Shared\Api\Scalar;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;

/** Recherche des candidatures par nom d'entreprise, y compris après renommage ou fusion. */
final class ApplicationCompanySearchTest extends ApiTestCase
{
    public function testSearchFindsApplicationsByCompanyNameAfterRename(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $this->createApplication('Développeur', 'À contacter', null, 'Acme');
        self::assertSame(1, $this->api('GET', '/api/applications?q=acme')['data']['total'], 'recherche par entreprise');

        $company = Scalar::string(Json::arr($this->api('GET', '/api/companies?q=acme')['data']['items'])[0]['id']);
        self::assertSame(200, $this->api('PATCH', '/api/companies/'.$company, ['name' => 'Zenith'])['status']);

        self::assertSame(1, $this->api('GET', '/api/applications?q=zenith')['data']['total'], 'le nouveau nom est trouvé');
        self::assertSame(0, $this->api('GET', '/api/applications?q=acme')['data']['total'], 'l’ancien nom n’est plus indexé');
    }
}
