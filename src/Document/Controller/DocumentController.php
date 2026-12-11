<?php

declare(strict_types=1);

namespace App\Document\Controller;

use App\Document\Entity\Document;
use App\Document\Enum\DocumentType;
use App\Document\Repository\DocumentRepository;
use App\Document\Service\DocumentStorage;
use App\Company\Entity\Company;
use App\Company\Entity\JobOffer;
use App\Company\Repository\CompanyRepository;
use App\Company\Repository\JobOfferRepository;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Repository\ApplicationRepository;
use App\Shared\Api\Clock;
use App\Shared\Api\DomainRuleViolation;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

/** Documents : téléversement, bibliothèque, téléchargement réservé au propriétaire (UC-16). */
final class DocumentController extends AbstractController
{
    public function __construct(
        private readonly DocumentRepository $documents,
        private readonly ApplicationRepository $applications,
        private readonly DocumentStorage $storage,
        private readonly EntityManagerInterface $entityManager,
        private readonly JobOfferRepository $offers,
        private readonly CompanyRepository $companies,
    ) {
    }

    #[Route('/api/documents', name: 'api_documents_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $application = $request->query->has('applicationId') ? $this->ownedApplication($request->query->getString('applicationId')) : null;
        $offer = $request->query->has('jobOfferId') ? $this->ownedOffer($request->query->getString('jobOfferId')) : null;
        if ($request->query->has('companyId')) {
            return $this->json(array_map([$this, 'serialize'], $this->documents->findForCompany($user, $this->ownedCompany($request->query->getString('companyId')))));
        }
        if (null !== $offer) {
            return $this->json(array_map([$this, 'serialize'], $this->documents->findForJobOffer($user, $offer)));
        }

        return $this->json(array_map([$this, 'serialize'], $this->documents->findLibrary($user, $application)));
    }

    #[Route('/api/documents', name: 'api_documents_upload', methods: ['POST'])]
    public function upload(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $file = $request->files->get('file');
        if (!$file instanceof UploadedFile) {
            throw new DomainRuleViolation('Aucun fichier reçu.');
        }
        $type = DocumentType::tryFrom($request->request->getString('type'));
        if (null === $type) {
            throw new DomainRuleViolation('Type de document inconnu.');
        }
        $application = $request->request->has('applicationId') && '' !== $request->request->getString('applicationId')
            ? $this->ownedApplication($request->request->getString('applicationId'))
            : null;

        try {
            $stored = $this->storage->store($file);
        } catch (\InvalidArgumentException $e) {
            throw new DomainRuleViolation($e->getMessage());
        }

        $label = trim($request->request->getString('label')) ?: $this->cleanName($file->getClientOriginalName());
        $offer = $request->request->has('jobOfferId') && '' !== $request->request->getString('jobOfferId')
            ? $this->ownedOffer($request->request->getString('jobOfferId'))
            : null;
        $company = $request->request->has('companyId') && '' !== $request->request->getString('companyId')
            ? $this->ownedCompany($request->request->getString('companyId'))
            : null;
        $document = new Document($user, $application, $type, mb_substr($label, 0, 200), $stored['path'], $this->cleanName($file->getClientOriginalName()), $stored['size'], $stored['mime'], $stored['sha256'], Clock::nowUtc());
        $document->linkToJobOffer($offer);
        $document->linkToCompany($company);
        $this->entityManager->persist($document);
        $this->entityManager->flush();

        return $this->json($this->serialize($document), Response::HTTP_CREATED);
    }

    #[Route('/api/documents/{id}/download', name: 'api_documents_download', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function download(string $id): BinaryFileResponse
    {
        $document = $this->owned($id);
        if (!$this->storage->exists($document->getStoragePath())) {
            throw new NotFoundHttpException();
        }
        $response = new BinaryFileResponse($this->storage->absolutePath($document->getStoragePath()));
        $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_ATTACHMENT, $document->getOriginalName());
        $response->headers->set('Content-Type', $document->getMimeType());
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }

    #[Route('/api/documents/{id}', name: 'api_documents_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(string $id): Response
    {
        $document = $this->owned($id);
        $path = $document->getStoragePath();
        $this->entityManager->remove($document);
        $this->entityManager->flush();
        $this->storage->delete($path);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    private function owned(string $id): Document
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->documents->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedOffer(string $id): JobOffer
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->offers->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedCompany(string $id): Company
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->companies->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedApplication(string $id): Application
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->applications->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    /** Nom affiché nettoyé : sans chemin ni caractères de contrôle (BR-44). */
    private function cleanName(string $name): string
    {
        $base = basename(str_replace('\\', '/', $name));

        return trim(preg_replace('/[\x00-\x1F\x7F]/u', '', $base) ?? '') ?: 'document';
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(Document $document): array
    {
        return [
            'id' => $document->getId(),
            'type' => $document->getType()->value,
            'label' => $document->getLabel(),
            'originalName' => $document->getOriginalName(),
            'sizeBytes' => $document->getSizeBytes(),
            'mimeType' => $document->getMimeType(),
            'uploadedAt' => $document->getUploadedAt()->format(\DATE_ATOM),
            'application' => $document->getApplication() ? ['id' => $document->getApplication()->getId(), 'title' => $document->getApplication()->getTitle()] : null,
            'jobOffer' => $document->getJobOffer() ? ['id' => $document->getJobOffer()->getId(), 'title' => $document->getJobOffer()->getTitle()] : null,
            'company' => $document->getCompany() ? ['id' => $document->getCompany()->getId(), 'name' => $document->getCompany()->getName()] : null,
        ];
    }
}
