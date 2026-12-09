<?php

declare(strict_types=1);

namespace App\Recruitment\Controller;

use App\Identity\Entity\User;
use App\Recruitment\Entity\PipelineStage;
use App\Recruitment\Enum\StageCategory;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Repository\PipelineStageRepository;
use App\Recruitment\Service\PipelineStageConfigurator;
use App\Shared\Api\ApiInput;
use App\Shared\Api\Scalar;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraints as Assert;

/** Étapes du pipeline de l'utilisateur : lecture et configuration (US-125, BR-20). */
final class PipelineStageController extends AbstractController
{
    public function __construct(
        private readonly PipelineStageRepository $stages,
        private readonly ApplicationRepository $applications,
        private readonly PipelineStageConfigurator $configurator,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/pipeline-stages', name: 'api_pipeline_stages', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $user = $this->currentUser();
        $counts = $this->applications->countByStageForOwner($user);

        return $this->json(array_map(
            fn (PipelineStage $stage): array => $this->serialize($stage, $counts[(string) $stage->getId()] ?? 0),
            $this->stages->findAllForOwner($user),
        ));
    }

    #[Route('/api/pipeline-stages', name: 'api_pipeline_stages_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'label' => new Assert\Required([new Assert\NotBlank(message: 'Le libellé est obligatoire.'), new Assert\Regex(pattern: '/\S/', message: 'Le libellé est obligatoire.'), new Assert\Length(max: 80, maxMessage: 'Le libellé ne doit pas dépasser 80 caractères.')]),
                'category' => new Assert\Required([new Assert\Choice(choices: array_column(StageCategory::cases(), 'value'), message: 'Catégorie inconnue.')]),
                'sentDateRequired' => new Assert\Optional([new Assert\Type('bool', message: 'Valeur booléenne attendue.')]),
            ],
            allowExtraFields: false,
        ));

        $stage = $this->configurator->create(
            $this->currentUser(),
            trim(Scalar::string($data['label'])),
            StageCategory::from(Scalar::string($data['category'])),
            ($data['sentDateRequired'] ?? true) === true,
        );

        return $this->json($this->serialize($stage, 0), Response::HTTP_CREATED);
    }

    #[Route('/api/pipeline-stages/{id}', name: 'api_pipeline_stages_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function update(string $id, Request $request): JsonResponse
    {
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'label' => new Assert\Optional([new Assert\Regex(pattern: '/\S/', message: 'Le libellé est obligatoire.'), new Assert\Length(max: 80, maxMessage: 'Le libellé ne doit pas dépasser 80 caractères.')]),
                'sentDateRequired' => new Assert\Optional([new Assert\Type('bool', message: 'Valeur booléenne attendue.')]),
            ],
            allowExtraFields: false,
        ));

        $stage = $this->ownedStage($id);
        $this->configurator->update(
            $stage,
            isset($data['label']) ? trim(Scalar::string($data['label'])) : null,
            isset($data['sentDateRequired']) ? $data['sentDateRequired'] === true : null,
        );

        return $this->json($this->serialize($stage, $this->applications->countByStageForOwner($this->currentUser())[(string) $stage->getId()] ?? 0));
    }

    #[Route('/api/pipeline-stages/order', name: 'api_pipeline_stages_order', methods: ['POST'])]
    public function order(Request $request): JsonResponse
    {
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'ids' => new Assert\Required([new Assert\Type('array', message: 'Liste d’identifiants attendue.'), new Assert\All([new Assert\Regex(pattern: '/^\d+$/')])]),
            ],
            allowExtraFields: false,
        ));

        $this->configurator->reorder($this->currentUser(), array_values(array_map(static fn (mixed $id): string => Scalar::string($id), Scalar::list($data['ids']))));

        return $this->list();
    }

    #[Route('/api/pipeline-stages/{id}/disable', name: 'api_pipeline_stages_disable', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function disable(string $id, Request $request): JsonResponse
    {
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'reassignTo' => new Assert\Optional([new Assert\Regex(pattern: '/^\d+$/')]),
            ],
            allowExtraFields: false,
        ));

        $user = $this->currentUser();
        $target = isset($data['reassignTo']) ? $this->ownedStage(Scalar::string($data['reassignTo'])) : null;
        $this->configurator->disable($this->ownedStage($id), $target, $user, new \DateTimeImmutable('now', new \DateTimeZone('UTC')));

        return $this->list();
    }

    #[Route('/api/pipeline-stages/{id}/restore', name: 'api_pipeline_stages_restore', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function restore(string $id): JsonResponse
    {
        $this->configurator->restore($this->ownedStage($id));

        return $this->list();
    }

    private function ownedStage(string $id): PipelineStage
    {
        return $this->stages->findOwned($this->currentUser(), $id) ?? throw new NotFoundHttpException();
    }

    private function currentUser(): User
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $user;
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(PipelineStage $stage, int $applicationCount): array
    {
        return [
            'id' => $stage->getId(),
            'label' => $stage->getLabel(),
            'position' => $stage->getPosition(),
            'category' => $stage->getCategory()->value,
            'active' => $stage->isActive(),
            'sentDateRequired' => $stage->isSentDateRequired(),
            'applicationCount' => $applicationCount,
        ];
    }
}
