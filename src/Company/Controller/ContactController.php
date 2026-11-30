<?php

declare(strict_types=1);

namespace App\Company\Controller;

use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Company\Repository\CompanyRepository;
use App\Company\Repository\ContactRepository;
use App\Identity\Entity\User;
use App\Shared\Api\ApiInput;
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
        /** @var User $user */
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
        /** @var User $user */
        $user = $this->getUser();
        $data = $this->input->validate($this->input->body($request), $this->constraints(true));

        $contact = new Contact($user, (string) $data['lastName']);
        $this->apply($contact, $data);
        $this->entityManager->persist($contact);
        $this->entityManager->flush();

        return $this->json($this->serialize($contact), Response::HTTP_CREATED);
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
        /** @var User $user */
        $user = $this->getUser();

        return $this->contacts->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedCompany(?string $id): ?Company
    {
        if (null === $id || '' === $id) {
            return null;
        }
        /** @var User $user */
        $user = $this->getUser();

        return $this->companies->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    /** @param array<string, mixed> $data */
    private function apply(Contact $contact, array $data): void
    {
        $get = static fn (string $key, mixed $current) => array_key_exists($key, $data) ? $data[$key] : $current;
        $company = array_key_exists('companyId', $data) ? $this->ownedCompany(null === $data['companyId'] ? null : (string) $data['companyId']) : $contact->getCompany();

        $contact->update(
            (string) $get('lastName', $contact->getLastName()),
            Text::nullIfBlank($get('firstName', $contact->getFirstName())),
            $company,
            Text::nullIfBlank($get('jobTitle', $contact->getJobTitle())),
            Text::nullIfBlank($get('email', $contact->getEmail())),
            Text::nullIfBlank($get('phone', $contact->getPhone())),
            Text::nullIfBlank($get('linkedinUrl', $contact->getLinkedinUrl())),
            Text::nullIfBlank($get('notes', $contact->getNotes())),
        );
    }

    /** @return array<string, mixed> */
    private function serialize(Contact $contact): array
    {
        return [
            'id' => $contact->getId(),
            'displayName' => $contact->getDisplayName(),
            'lastName' => $contact->getLastName(),
            'firstName' => $contact->getFirstName(),
            'company' => $contact->getCompany() ? ['id' => $contact->getCompany()->getId(), 'name' => $contact->getCompany()->getName()] : null,
            'jobTitle' => $contact->getJobTitle(),
            'email' => $contact->getEmail(),
            'phone' => $contact->getPhone(),
            'linkedinUrl' => $contact->getLinkedinUrl(),
            'notes' => $contact->getNotes(),
        ];
    }

    private function constraints(bool $creating): Assert\Collection
    {
        $required = static fn (Constraint ...$c) => $creating ? new Assert\Required($c) : new Assert\Optional($c);

        return new Assert\Collection(
            fields: [
                'lastName' => $required(new Assert\NotBlank(message: 'Le nom est obligatoire.'), new Assert\Length(max: 120)),
                'firstName' => new Assert\Optional([new Assert\Length(max: 120)]),
                'companyId' => new Assert\Optional([new Assert\Regex(pattern: '/^\d+$/', message: 'Identifiant invalide.')]),
                'jobTitle' => new Assert\Optional([new Assert\Length(max: 160)]),
                'email' => new Assert\Optional([new Assert\Length(max: 180), new Assert\Email(message: 'Adresse email invalide.')]),
                'phone' => new Assert\Optional([new Assert\Length(max: 40)]),
                'linkedinUrl' => new Assert\Optional([new Assert\Length(max: 2048), new Assert\Url(requireTld: true, message: 'URL invalide.')]),
                'notes' => new Assert\Optional([new Assert\Length(max: 20000)]),
            ],
            allowExtraFields: false,
        );
    }
}
