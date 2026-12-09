<?php

declare(strict_types=1);

namespace App\Company\Controller;

use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Company\Repository\CompanyRepository;
use App\Recruitment\Repository\ApplicationRepository;
use App\Company\Repository\ContactRepository;
use App\Identity\Entity\User;
use App\Shared\Api\ApiInput;
use App\Shared\Api\DomainRuleViolation;
use App\Shared\Api\Page;
use App\Shared\Api\Text;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraint;
use Symfony\Component\Validator\Constraints as Assert;
use App\Shared\Api\Scalar;

/** Contacts (UC-03). Rattachement facultatif à une entreprise (BR-05). */
final class ContactController extends AbstractController
{
    public function __construct(
        private readonly ContactRepository $contacts,
        private readonly CompanyRepository $companies,
        private readonly EntityManagerInterface $entityManager,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/contacts', name: 'api_contacts_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $page = max(1, $request->query->getInt('page', 1));
        $perPage = Page::normalizePerPage($request->query->getInt('perPage', 25));
        $company = $request->query->has('companyId') ? $this->ownedCompany($request->query->getString('companyId')) : null;
        [$items, $total] = $this->contacts->paginate($user, $request->query->getString('q'), $company, $page, $perPage);

        return $this->json((new Page(array_map([$this, 'serialize'], $items), $total, $page, $perPage))->toArray());
    }

    #[Route('/api/contacts', name: 'api_contacts_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $data = $this->input->validate($this->input->body($request), $this->constraints(true));

        $contact = new Contact($user, $this->requiredCompany(Scalar::string($data['companyId'])), Scalar::string($data['lastName']));
        $this->apply($contact, $data);
        $this->entityManager->persist($contact);
        $this->entityManager->flush();

        return $this->json($this->serialize($contact), Response::HTTP_CREATED);
    }

    /** Candidatures liées au contact (fiche « Notion » du contact). */
    #[Route('/api/contacts/{id}/applications', name: 'api_contacts_applications', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function applications(string $id, ApplicationRepository $applications): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $contact = $this->owned($id);

        return $this->json(array_map(static fn ($application) => [
            'id' => $application->getId(),
            'title' => $application->getTitle(),
            'company' => $application->getCompany()->getName(),
            'stage' => $application->getStage()->getLabel(),
            'stageCategory' => $application->getStage()->getCategory()->value,
            'sentOn' => $application->getSentOn()?->format('Y-m-d'),
            'closed' => $application->isClosed(),
        ], $applications->findForContact($user, $contact)));
    }

    #[Route('/api/contacts/{id}', name: 'api_contacts_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(string $id): JsonResponse
    {
        return $this->json($this->serialize($this->owned($id)));
    }

    #[Route('/api/contacts/{id}', name: 'api_contacts_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function update(string $id, Request $request): JsonResponse
    {
        $contact = $this->owned($id);
        $this->apply($contact, $this->input->validate($this->input->body($request), $this->constraints(false)));
        $this->entityManager->flush();

        return $this->json($this->serialize($contact));
    }

    #[Route('/api/contacts/{id}', name: 'api_contacts_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(string $id): Response
    {
        $this->entityManager->remove($this->owned($id));
        $this->entityManager->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    private function owned(string $id): Contact
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->contacts->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedCompany(?string $id): ?Company
    {
        if (null === $id || '' === $id) {
            return null;
        }
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->companies->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    /** BR-05 : un contact est toujours rattaché à une entreprise. */
    private function requiredCompany(string $id): Company
    {
        return $this->ownedCompany($id) ?? throw new DomainRuleViolation('Un contact doit être rattaché à une entreprise.');
    }

    /**
     * @param array<string, mixed> $data
     */
    private function apply(Contact $contact, array $data): void
    {
        $get = static fn (string $key, mixed $current) => array_key_exists($key, $data) ? $data[$key] : $current;
        $company = array_key_exists('companyId', $data) ? $this->requiredCompany(Scalar::string($data['companyId'])) : $contact->getCompany();

        $contact->update(
            Scalar::string($get('lastName', $contact->getLastName())),
            Text::nullIfBlank($get('firstName', $contact->getFirstName())),
            $company,
            Text::nullIfBlank($get('jobTitle', $contact->getJobTitle())),
            Text::nullIfBlank($get('email', $contact->getEmail())),
            Text::nullIfBlank($get('phone', $contact->getPhone())),
            Text::nullIfBlank($get('linkedinUrl', $contact->getLinkedinUrl())),
            Text::nullIfBlank($get('notes', $contact->getNotes())),
        );
        if (array_key_exists('recontactOn', $data)) {
            $contact->setRecontactOn(null === $data['recontactOn'] ? null : new \DateTimeImmutable(Scalar::string($data['recontactOn'])), new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(Contact $contact): array
    {
        return [
            'id' => $contact->getId(),
            'displayName' => $contact->getDisplayName(),
            'lastName' => $contact->getLastName(),
            'firstName' => $contact->getFirstName(),
            'company' => ['id' => $contact->getCompany()->getId(), 'name' => $contact->getCompany()->getName(), 'hasLogo' => $contact->getCompany()->hasLogo(), 'updatedAt' => $contact->getCompany()->getUpdatedAt()->format(\DATE_ATOM)],
            'jobTitle' => $contact->getJobTitle(),
            'email' => $contact->getEmail(),
            'phone' => $contact->getPhone(),
            'linkedinUrl' => $contact->getLinkedinUrl(),
            'notes' => $contact->getNotes(),
            'recontactOn' => $contact->getRecontactOn()?->format('Y-m-d'),
        ];
    }

    private function constraints(bool $creating): Assert\Collection
    {
        $required = static fn (Constraint ...$c) => $creating ? new Assert\Required($c) : new Assert\Optional($c);

        return new Assert\Collection(
            fields: [
                'lastName' => $required(new Assert\NotBlank(message: 'Le nom est obligatoire.'), new Assert\Length(max: 120)),
                'firstName' => new Assert\Optional([new Assert\Length(max: 120)]),
                'companyId' => $required(new Assert\NotBlank(message: 'Une entreprise est obligatoire pour un contact.'), new Assert\Regex(pattern: '/^\d+$/', message: 'Identifiant invalide.')),
                'jobTitle' => new Assert\Optional([new Assert\Length(max: 160)]),
                'email' => new Assert\Optional([new Assert\Length(max: 180), new Assert\Email(message: 'Adresse email invalide.')]),
                'phone' => new Assert\Optional([new Assert\Length(max: 40)]),
                'linkedinUrl' => new Assert\Optional([new Assert\Length(max: 2048), new Assert\Url(requireTld: true, message: 'URL invalide.')]),
                'notes' => new Assert\Optional([new Assert\Length(max: 20000)]),
                'recontactOn' => new Assert\Optional([new Assert\Date(message: 'Date invalide (AAAA-MM-JJ).')]),
            ],
            allowExtraFields: false,
        );
    }
}
