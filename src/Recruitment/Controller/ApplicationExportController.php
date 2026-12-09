<?php

declare(strict_types=1);

namespace App\Recruitment\Controller;

use App\Identity\Entity\User;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Repository\PipelineStageRepository;
use App\Recruitment\Search\ApplicationSearchIndex;
use App\Recruitment\Service\ApplicationCsvExporter;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

/** Export CSV des candidatures, limité à l'utilisateur et aux filtres courants (UC-14, BR-50). */
final class ApplicationExportController extends AbstractController
{
    public function __construct(
        private readonly ApplicationRepository $applications,
        private readonly PipelineStageRepository $stages,
        private readonly ApplicationSearchIndex $searchIndex,
        private readonly ApplicationCsvExporter $exporter,
    ) {
    }

    #[Route('/api/applications/export.csv', name: 'api_applications_export', methods: ['GET'])]
    public function export(Request $request): Response
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $query = trim($request->query->getString('q'));
        $ids = '' === $query ? null : $this->searchIndex->search((string) $user->getId(), $query, 1000);
        $stage = null;
        if ($request->query->has('stageId')) {
            $stage = $this->stages->findOwned($user, $request->query->getString('stageId')) ?? throw new NotFoundHttpException();
        }
        $archived = $request->query->has('archived') ? $request->query->getBoolean('archived') : null;
        $closed = $request->query->has('closed') ? $request->query->getBoolean('closed') : null;

        $csv = $this->exporter->export($this->applications->findAllFiltered($user, $ids, $stage, $archived, $closed));

        return new Response($csv, Response::HTTP_OK, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="candidatures.csv"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'no-store',
        ]);
    }
}
