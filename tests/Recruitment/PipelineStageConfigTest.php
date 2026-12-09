<?php

declare(strict_types=1);

namespace App\Tests\Recruitment;

use App\Shared\Api\Scalar;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;

/** Configuration des étapes du pipeline (US-125, BR-20, BR-22). */
final class PipelineStageConfigTest extends ApiTestCase
{
    public function testCreateRenameAndValidateStages(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));

        $created = $this->api('POST', '/api/pipeline-stages', ['label' => '  Relance  ', 'category' => 'ouverte']);
        self::assertSame(201, $created['status']);
        self::assertSame('Relance', Json::arr($created['data'])['label'], 'libellé épuré');
        self::assertTrue(Json::arr($created['data'])['sentDateRequired'], 'date d’envoi requise par défaut');

        self::assertSame(422, $this->api('POST', '/api/pipeline-stages', ['label' => '   ', 'category' => 'ouverte'])['status']);
        self::assertSame(422, $this->api('POST', '/api/pipeline-stages', ['label' => 'X', 'category' => 'inconnue'])['status']);

        $id = Scalar::string(Json::arr($created['data'])['id']);
        $renamed = $this->api('PATCH', '/api/pipeline-stages/'.$id, ['label' => 'Relance J+7', 'sentDateRequired' => false]);
        self::assertSame(200, $renamed['status']);
        self::assertSame('Relance J+7', Json::arr($renamed['data'])['label']);
        self::assertFalse(Json::arr($renamed['data'])['sentDateRequired']);
        self::assertSame(422, $this->api('PATCH', '/api/pipeline-stages/'.$id, ['label' => '  '])['status']);
    }

    public function testReorderNeedsEveryOwnStageExactlyOnce(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $ids = array_values($this->stageIds());
        $reversed = array_reverse($ids);

        $response = $this->api('POST', '/api/pipeline-stages/order', ['ids' => $reversed]);
        self::assertSame(200, $response['status']);
        self::assertSame($reversed, array_column(Json::arr($response['data']), 'id'));

        self::assertSame(422, $this->api('POST', '/api/pipeline-stages/order', ['ids' => array_slice($reversed, 1)])['status'], 'étape manquante');
        self::assertSame(422, $this->api('POST', '/api/pipeline-stages/order', ['ids' => [...$reversed, $reversed[0]]])['status'], 'doublon');
    }

    public function testDisablingAUsedStageRequiresReassignmentAndWritesHistory(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $application = $this->createApplication('Dev', 'Entretien technique');
        $applicationId = Scalar::string($application['id']);
        $used = $this->stageIds()['Entretien technique'];
        $target = $this->stageIds()['Entretien final'];

        self::assertSame(422, $this->api('POST', '/api/pipeline-stages/'.$used.'/disable', [])['status'], 'réaffectation requise');
        self::assertSame(422, $this->api('POST', '/api/pipeline-stages/'.$used.'/disable', ['reassignTo' => $used])['status'], 'réaffectation vers soi-même');

        $response = $this->api('POST', '/api/pipeline-stages/'.$used.'/disable', ['reassignTo' => $target]);
        self::assertSame(200, $response['status']);
        self::assertFalse($this->stageNamed($response['data'], 'Entretien technique')['active']);
        self::assertSame(0, $this->stageNamed($response['data'], 'Entretien technique')['applicationCount']);
        self::assertSame(1, $this->stageNamed($response['data'], 'Entretien final')['applicationCount']);

        $fetched = Json::arr($this->api('GET', '/api/applications/'.$applicationId)['data']);
        self::assertSame($target, Json::arr($fetched['stage'])['id']);

        $history = Json::arr($this->api('GET', '/api/applications/'.$applicationId.'/history')['data']);
        self::assertSame('Entretien final', Json::arr(Json::arr($history[array_key_last($history)])['to'])['label'], 'réaffectation tracée (BR-16)');

        self::assertSame(422, $this->api('POST', '/api/pipeline-stages/'.$used.'/disable', ['reassignTo' => $target])['status'], 'déjà désactivée');
    }

    public function testAtLeastOneActiveStageIsKept(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $stages = $this->stageIds();
        foreach ($stages as $label => $id) {
            if ('À contacter' !== $label) {
                self::assertSame(200, $this->api('POST', '/api/pipeline-stages/'.$id.'/disable', [])['status']);
            }
        }

        self::assertSame(422, $this->api('POST', '/api/pipeline-stages/'.$stages['À contacter'].'/disable', [])['status']);

        $restored = $this->api('POST', '/api/pipeline-stages/'.$stages['Refusé'].'/restore');
        self::assertSame(200, $restored['status']);
        self::assertTrue($this->stageNamed($restored['data'], 'Refusé')['active']);
        self::assertSame(422, $this->api('POST', '/api/pipeline-stages/'.$stages['Refusé'].'/restore')['status'], 'déjà active');
    }

    public function testOpenApplicationCannotBeReassignedToClosingStage(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $this->createApplication('Ouverte', 'À contacter');
        $stages = $this->stageIds();

        self::assertSame(422, $this->api('POST', '/api/pipeline-stages/'.$stages['À contacter'].'/disable', ['reassignTo' => $stages['Refusé']])['status']);
        self::assertTrue($this->stageNamed($this->api('GET', '/api/pipeline-stages')['data'], 'À contacter')['active'], 'rien n’est modifié');
    }

    public function testStagesOfAnotherAccountAreNotVisible(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $adaStage = $this->stageIds()['À contacter'];

        $this->loginAs($this->createUser('bob@example.test'));
        self::assertSame(404, $this->api('PATCH', '/api/pipeline-stages/'.$adaStage, ['label' => 'Piraté'])['status']);
        self::assertSame(404, $this->api('POST', '/api/pipeline-stages/'.$adaStage.'/disable', [])['status']);
        self::assertSame(404, $this->api('POST', '/api/pipeline-stages/'.$adaStage.'/restore')['status']);
        self::assertContains('À contacter', array_column(Json::arr($this->api('GET', '/api/pipeline-stages')['data']), 'label'));
    }

    public function testSentDateWarningFollowsTheStageFlagNotItsPosition(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $this->createApplication('Précoce', 'À contacter');
        $this->createApplication('Tardive', 'Entretien technique');
        $stages = $this->stageIds();

        $warnings = fn (): array => array_column(Json::arr(Json::arr($this->api('GET', '/api/applications')['data'])['items']), 'sentDateMissing', 'title');
        self::assertFalse(Json::arr($warnings())['Précoce'], 'étape pré-envoi : pas d’avertissement');
        self::assertTrue(Json::arr($warnings())['Tardive'], 'étape après envoi : avertissement');

        $this->api('PATCH', '/api/pipeline-stages/'.$stages['Entretien technique'], ['sentDateRequired' => false]);
        self::assertFalse(Json::arr($warnings())['Tardive'], 'l’indicateur de l’étape est la seule source');
    }

    /** @return array<array-key, mixed> l’étape portant ce libellé, dans une réponse de liste */
    private function stageNamed(mixed $list, string $label): array
    {
        foreach (Json::arr($list) as $stage) {
            if (Json::arr($stage)['label'] === $label) {
                return Json::arr($stage);
            }
        }

        throw new \LogicException(\sprintf('Étape « %s » absente.', $label));
    }
}
