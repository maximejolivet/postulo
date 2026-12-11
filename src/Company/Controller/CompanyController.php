<?php

declare(strict_types=1);

namespace App\Company\Controller;

use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Document\Entity\Document;
use App\Company\Enum\CompanyType;
use App\Company\Repository\CompanyRepository;
use App\Company\Repository\ContactRepository;
use App\Company\Repository\JobOfferRepository;
use App\Company\Service\CompanyLogoStorage;
use App\Identity\Entity\User;
use App\Recruitment\Repository\ApplicationRepository;
use App\Shared\Api\ApiInput;
use App\Shared\Api\DomainRuleViolation;
use App\Shared\Api\Page;
use App\Shared\Api\Text;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraint;
use Symfony\Component\Validator\Constraints as Assert;
use App\Shared\Api\Scalar;

/** Entreprises (UC-02). Toutes les ressources sont filtrées par propriétaire (BR-01). */
final class CompanyController extends AbstractController
{
    public function __construct(
        private readonly CompanyRepository $companies,
        private readonly ApplicationRepository $applications,
        private readonly JobOfferRepository $offers,
        private readonly EntityManagerInterface $entityManager,
        private readonly CompanyLogoStorage $logos,
        private readonly ApiInput $input,
        private readonly \App\Activity\Repository\ActivityRepository $activities,
    ) {
    }

    #[Route('/api/companies', name: 'api_companies_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $type = CompanyType::tryFrom((string) $request->query->get('type', ''));
        [$items, $total] = $this->companies->paginate(
            $user,
            $request->query->getString('q'),
            $type,
            $request->query->getInt('page', 1),
            Page::normalizePerPage($request->query->getInt('perPage', 25)),
        );

        // Drapeau de liste : « sans offre ni candidature » (une requête par type de lien pour toute la page).
        $active = array_flip($this->companies->idsWithOffersOrApplications($items));
        $rows = array_map(fn (Company $company) => $this->serialize($company) + ['hasOffersOrApplications' => isset($active[(string) $company->getId()])], $items);

        return $this->json((new Page($rows, $total, max(1, $request->query->getInt('page', 1)), Page::normalizePerPage($request->query->getInt('perPage', 25))))->toArray());
    }

    #[Route('/api/companies', name: 'api_companies_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $data = $this->input->validate($this->input->body($request), $this->constraints(true));

        $company = new Company($user, Scalar::string($data['name']), CompanyType::from(Scalar::string($data['type'])));
        $this->apply($company, $data);
        $this->entityManager->persist($company);
        $this->entityManager->flush();

        return $this->json($this->serialize($company), Response::HTTP_CREATED);
    }

    #[Route('/api/companies/{id}', name: 'api_companies_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(string $id): JsonResponse
    {
        $company = $this->owned($id);

        // Relations visibles sur la fiche : les éléments liés, pour les afficher en liens.
        $contacts = $this->entityManager->getRepository(Contact::class)->findBy(['company' => $company], ['id' => 'ASC']);
        return $this->json($this->serialize($company) + ['relations' => [
            'applications' => array_map(static fn ($a): array => [
                'id' => $a->getId(),
                'title' => $a->getTitle(),
                // Rôle de l'entreprise dans la candidature : recruteuse, ou cliente finale (ESN, cabinet).
                'role' => $a->getCompany()->getId() === $company->getId() ? 'recruteuse' : 'client final',
                'closed' => $a->isClosed(),
            ], $this->applications->findForCompany($company)),
            'contacts' => array_map(static fn (Contact $c): array => ['id' => $c->getId(), 'displayName' => $c->getDisplayName()], $contacts),
            'offers' => array_map(static fn ($o): array => ['id' => $o->getId(), 'title' => $o->getTitle()], $this->offers->findBy(['company' => $company], ['id' => 'ASC'])),
            'lastExchangeAt' => $this->activities->lastExchangeAt($company)?->format(\DATE_ATOM),
        ]]);
    }

    #[Route('/api/companies/{id}', name: 'api_companies_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function update(string $id, Request $request): JsonResponse
    {
        $company = $this->owned($id);
        $data = $this->input->validate($this->input->body($request), $this->constraints(false));
        $this->apply($company, $data);
        $this->entityManager->flush();

        return $this->json($this->serialize($company));
    }

    /** Téléverse ou remplace le logo carré (PNG, JPEG ou WebP, 2 Mo maximum). */
    #[Route('/api/companies/{id}/logo', name: 'api_companies_logo_upload', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function uploadLogo(string $id, Request $request): JsonResponse
    {
        $company = $this->owned($id);
        $file = $request->files->get('file');
        if (!$file instanceof UploadedFile) {
            throw new DomainRuleViolation('Choisissez un fichier.');
        }
        try {
            $stored = $this->logos->store($file);
        } catch (\InvalidArgumentException $exception) {
            throw new DomainRuleViolation($exception->getMessage());
        }
        $previous = $company->setLogo($stored['path'], $stored['mime'], new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $this->entityManager->flush();
        $this->logos->delete($previous);

        return $this->json($this->serialize($company));
    }

    /** Affiche le logo du compte connecté, en ligne (pas de téléchargement forcé). */
    #[Route('/api/companies/{id}/logo', name: 'api_companies_logo', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function logo(string $id): BinaryFileResponse
    {
        $company = $this->owned($id);
        $path = $company->getLogoPath();
        if (null === $path || !$this->logos->exists($path)) {
            throw new NotFoundHttpException();
        }
        $response = new BinaryFileResponse($this->logos->absolutePath($path));
        $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_INLINE);
        $response->headers->set('Content-Type', (string) $company->getLogoMime());
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Cache-Control', 'private, max-age=300');

        return $response;
    }

    /** Retire le logo : les initiales du nom s'affichent à nouveau. */
    #[Route('/api/companies/{id}/logo', name: 'api_companies_logo_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function deleteLogo(string $id): Response
    {
        $company = $this->owned($id);
        $previous = $company->clearLogo(new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $this->entityManager->flush();
        $this->logos->delete($previous);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/api/companies/{id}', name: 'api_companies_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(string $id): Response
    {
        $company = $this->owned($id);
        // BR-07 : une entreprise liée à une candidature ou à une offre ne peut pas être supprimée.
        if ($this->applications->countForCompany($company) > 0) {
            throw new DomainRuleViolation('Cette entreprise est liée à des candidatures. Archivez ou réaffectez-les avant de la supprimer.');
        }
        if (0 !== $this->entityManager->getRepository(Contact::class)->count(['company' => $company])) {
            throw new DomainRuleViolation('Cette entreprise a des contacts. Réaffectez-les à une autre entreprise avant de la supprimer.');
        }
        if (null !== $this->offers->findOneBy(['company' => $company])) {
            throw new DomainRuleViolation('Cette entreprise a des offres. Supprimez-les avant de supprimer l\'entreprise.');
        }
        if (0 !== $this->entityManager->getRepository(Document::class)->count(['company' => $company])) {
            throw new DomainRuleViolation('Cette entreprise a des documents dans sa médiathèque. Retirez-les avant de supprimer l\'entreprise.');
        }
        $logo = $company->getLogoPath();
        $this->entityManager->remove($company);
        $this->entityManager->flush();
        $this->logos->delete($logo);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    private function owned(string $id): Company
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->companies->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    /**
     * @param array<string, mixed> $data
     */
    private function apply(Company $company, array $data): void
    {
        $company->update(
            array_key_exists('name', $data) ? Scalar::string($data['name']) : $company->getName(),
            array_key_exists('type', $data) ? CompanyType::from(Scalar::string($data['type'])) : $company->getType(),
            array_key_exists('website', $data) ? Text::nullIfBlank($data['website']) : $company->getWebsite(),
            array_key_exists('sector', $data) ? Text::nullIfBlank($data['sector']) : $company->getSector(),
            array_key_exists('city', $data) ? Text::nullIfBlank($data['city']) : $company->getCity(),
            array_key_exists('country', $data) ? Text::nullIfBlank($data['country']) : $company->getCountry(),
            array_key_exists('notes', $data) ? Text::nullIfBlank($data['notes']) : $company->getNotes(),
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(Company $company): array
    {
        return [
            'id' => $company->getId(),
            'name' => $company->getName(),
            'type' => $company->getType()->value,
            'website' => $company->getWebsite(),
            'sector' => $company->getSector(),
            'city' => $company->getCity(),
            'country' => $company->getCountry(),
            'notes' => $company->getNotes(),
            'hasLogo' => $company->hasLogo(),
            'updatedAt' => $company->getUpdatedAt()->format(\DATE_ATOM),
        ];
    }

    private function constraints(bool $creating): Assert\Collection
    {
        $required = static fn (Constraint ...$c) => $creating ? new Assert\Required($c) : new Assert\Optional($c);

        return new Assert\Collection(
            fields: [
                'name' => $required(new Assert\NotBlank(message: 'Le nom est obligatoire.'), new Assert\Length(max: 200, maxMessage: '200 caractères maximum.')),
                'type' => $required(new Assert\NotBlank(message: 'Le type est obligatoire.'), new Assert\Choice(choices: array_column(CompanyType::cases(), 'value'), message: 'Type inconnu.')),
                'website' => new Assert\Optional([new Assert\Length(max: 2048), new Assert\Url(requireTld: true, message: 'URL invalide.')]),
                'sector' => new Assert\Optional([new Assert\Length(max: 120)]),
                'city' => new Assert\Optional([new Assert\Length(max: 120)]),
                'country' => new Assert\Optional([new Assert\Length(max: 120)]),
                'notes' => new Assert\Optional([new Assert\Length(max: 20000)]),
            ],
            allowExtraFields: false,
        );
    }
}
