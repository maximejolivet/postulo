<?php

declare(strict_types=1);

namespace App\Company\Controller;

use App\Company\Service\CompanyCsvImporter;
use App\Identity\Entity\User;
use App\Shared\Api\DomainRuleViolation;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Import CSV d'entreprises. Simulation par défaut : passez « dryRun=0 » (champ multipart) pour enregistrer.
 * Le fichier est lu en mémoire et n'est jamais conservé.
 */
final class CompanyImportController extends AbstractController
{
    public const MAX_BYTES = 2 * 1024 * 1024;

    private const EXTENSIONS = ['csv', 'txt'];

    public function __construct(private readonly CompanyCsvImporter $importer)
    {
    }

    #[Route('/api/imports/companies', name: 'api_companies_import', methods: ['POST'])]
    public function import(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        $file = $request->files->get('file');
        if (!$file instanceof UploadedFile || !$file->isValid()) {
            throw new DomainRuleViolation('Choisissez un fichier CSV.');
        }
        if (!\in_array(strtolower($file->getClientOriginalExtension()), self::EXTENSIONS, true)) {
            throw new DomainRuleViolation('Le fichier doit être au format CSV (.csv ou .txt).');
        }
        if ((int) $file->getSize() > self::MAX_BYTES) {
            throw new DomainRuleViolation('Le fichier dépasse 2 Mo.');
        }

        $content = file_get_contents($file->getPathname());
        if (false === $content) {
            throw new DomainRuleViolation('Le fichier ne peut pas être lu.');
        }

        $report = $this->importer->import($user, $content, $request->request->getBoolean('dryRun', true));

        return $this->json($report->toArray());
    }
}
