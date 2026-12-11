<?php

declare(strict_types=1);

namespace App\Tests\Task;

use App\Shared\Api\Scalar;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;

/** Une tâche de suivi est créée à chaque nouvelle entreprise, offre, candidature ou contact. */
final class FollowUpTaskTest extends ApiTestCase
{
    public function testCreatingRecordsAddsAFollowUpTaskDueToday(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $company = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);
        $this->api('POST', '/api/contacts', ['lastName' => 'Dupont', 'firstName' => 'Jean', 'companyId' => $company]);
        $this->createOffer($company, 'Dev PHP');
        $this->createApplication('Développeur', 'À contacter', null, 'Acme');

        $tasks = $this->api('GET', '/api/tasks')['data'];
        $titles = array_map(static fn ($task) => Scalar::string(Json::arr($task)['title']), Json::arr($tasks)['items']);
        self::assertContains('Qualifier l’entreprise : Acme', $titles);
        self::assertContains('Suivre le contact : Jean Dupont', $titles);
        self::assertContains('Suivre l’offre : Dev PHP', $titles);
        self::assertContains('Suivre la candidature : Développeur', $titles);
    }
}
