<?php

declare(strict_types=1);

namespace App\Tests\Task;

use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;
use App\Shared\Api\Scalar;

/** Tâches, relances, retard et indicateur « À relancer » (UC-08, BR-27 à BR-30). */
final class TaskApiTest extends ApiTestCase
{
    public function testTaskRequiresTargetAndCompletionSetsDate(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev');

        $orphan = $this->api('POST', '/api/tasks', ['title' => 'Seul', 'type' => 'autre', 'dueOn' => $this->day(2)]);
        self::assertSame(422, $orphan['status'], 'une tâche doit être rattachée (BR-25)');

        $task = $this->api('POST', '/api/tasks', ['title' => 'Relancer', 'type' => 'relance', 'dueOn' => $this->day(2), 'applicationId' => Scalar::string($app['id'])])['data'];
        $done = $this->api('POST', '/api/tasks/'.Scalar::string($task['id']).'/complete')['data'];
        self::assertSame('terminée', $done['status']);
        self::assertNotNull($done['completedAt'], 'date de réalisation renseignée (BR-28)');

        $reopened = $this->api('POST', '/api/tasks/'.Scalar::string($task['id']).'/reopen')['data'];
        self::assertSame('à faire', $reopened['status']);
        self::assertNull($reopened['completedAt']);
    }

    public function testOverdueTaskIsFlaggedAndListedInAgenda(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev');
        $this->api('POST', '/api/tasks', ['title' => 'Vieille relance', 'type' => 'relance', 'dueOn' => $this->day(-3), 'applicationId' => Scalar::string($app['id'])]);
        $this->api('POST', '/api/tasks', ['title' => 'Plus tard', 'type' => 'envoi', 'dueOn' => $this->day(5), 'applicationId' => Scalar::string($app['id'])]);

        $agenda = $this->api('GET', '/api/agenda')['data'];

        self::assertCount(1, Json::arr($agenda['overdue']));
        self::assertTrue(Json::arr(Json::arr($agenda['overdue'])[0])['overdue']);
        self::assertSame('Vieille relance', Json::arr(Json::arr($agenda['overdue'])[0])['title']);
        self::assertContains('Plus tard', array_column(Json::arr($agenda['items']), 'title'));
    }

    public function testFollowUpIndicatorAppearsOnlyForOpenActiveApplications(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $due = $this->createApplication('Due', 'En attente de réponse');
        $closed = $this->createApplication('Clôturée', 'À contacter');
        $this->api('POST', '/api/tasks', ['title' => 'Relance', 'type' => 'relance', 'dueOn' => $this->day(0), 'applicationId' => Scalar::string($due['id'])]);
        $this->api('POST', '/api/tasks', ['title' => 'Relance close', 'type' => 'relance', 'dueOn' => $this->day(-1), 'applicationId' => Scalar::string($closed['id'])]);
        $this->api('POST', '/api/applications/'.Scalar::string($closed['id']).'/move', ['stageId' => $this->stageIds()['Abandonné'], 'position' => 0, 'closingReason' => 'abandon candidat']);

        $flags = [];
        foreach (Json::arr($this->api('GET', '/api/applications/board')['data']['columns']) as $column) {
            foreach (Json::arr(Json::arr($column)['applications']) as $app) {
                $flags[Scalar::string(Json::arr($app)['title'])] = Json::arr($app)['needsFollowUp'];
            }
        }

        self::assertTrue($flags['Due'], 'relance due aujourd’hui : à relancer (BR-30)');
        self::assertFalse($flags['Clôturée'], 'candidature clôturée : jamais à relancer');
    }

    public function testFollowUpIsNotAStageChange(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $app = $this->createApplication('Dev', 'En attente de réponse');
        $this->api('POST', '/api/tasks', ['title' => 'Relance', 'type' => 'relance', 'dueOn' => $this->day(-2), 'applicationId' => Scalar::string($app['id'])]);

        $detail = $this->api('GET', '/api/applications/'.Scalar::string($app['id']))['data'];

        self::assertSame('En attente de réponse', Json::arr($detail['stage'])['label'], 'l’indicateur ne modifie jamais l’étape (BR-30)');
        self::assertTrue($detail['needsFollowUp']);
    }

    public function testOtherUsersCannotReadOrCompleteTasks(): void
    {
        $this->loginAs($this->createUser('owner@example.test'));
        $app = $this->createApplication('Dev');
        $task = $this->api('POST', '/api/tasks', ['title' => 'Secrète', 'type' => 'autre', 'dueOn' => $this->day(1), 'applicationId' => Scalar::string($app['id'])])['data'];

        $this->loginAs($this->createUser('intrus@example.test'));

        self::assertSame(404, $this->api('POST', '/api/tasks/'.Scalar::string($task['id']).'/complete')['status']);
        self::assertSame(0, $this->api('GET', '/api/tasks')['data']['total']);
        self::assertSame([], $this->api('GET', '/api/agenda')['data']['overdue'], 'l’agenda ne montre pas les tâches d’un autre compte');
    }
}
