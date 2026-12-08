<?php

declare(strict_types=1);

namespace App\Recruitment\Controller;

use App\Identity\Entity\User;
use App\Recruitment\Entity\PipelineStage;
use App\Recruitment\Repository\PipelineStageRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/** Étapes du pipeline de l'utilisateur (lecture ; la configuration arrive avec US-125). */
final class PipelineStageController extends AbstractController
{
    public function __construct(private readonly PipelineStageRepository $stages)
    {
    }

    #[Route('/api/pipeline-stages', name: 'api_pipeline_stages', methods: ['GET'])]
    public function list(): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->json(array_map(
            static fn (PipelineStage $stage): array => [
                'id' => $stage->getId(),
                'label' => $stage->getLabel(),
                'position' => $stage->getPosition(),
                'category' => $stage->getCategory()->value,
                'active' => $stage->isActive(),
            ],
            $this->stages->findAllForOwner($user),
        ));
    }
}
