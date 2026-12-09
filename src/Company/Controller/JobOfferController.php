<?php

declare(strict_types=1);

namespace App\Company\Controller;

use App\Company\Entity\Company;
use App\Company\Entity\JobOffer;
use App\Company\Repository\CompanyRepository;
use App\Company\Repository\JobOfferRepository;
use App\Identity\Entity\User;
use App\Shared\Api\ApiInput;
use App\Shared\Api\DomainRuleViolation;
use App\Shared\Api\Page;
use App\Shared\Api\Text;
use App\Shared\Security\RichTextSanitizer;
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

/** Offres d'emploi (UC-04). Le texte importé reste une donnée (BR-60). */
final class JobOfferController extends AbstractController
{
    public function __construct(
        private readonly JobOfferRepository $offers,
        private readonly CompanyRepository $companies,
        private readonly EntityManagerInterface $entityManager,
        private readonly ApiInput $input,
        private readonly RichTextSanitizer $richText,
    ) {
    }

    #[Route('/api/offers', name: 'api_offers_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $page = max(1, $request->query->getInt('page', 1));
        $perPage = Page::normalizePerPage($request->query->getInt('perPage', 25));
        $company = $request->query->has('companyId') ? $this->ownedCompany($request->query->getString('companyId')) : null;
        [$items, $total] = $this->offers->paginate($user, $request->query->getString('q'), $company, $page, $perPage);

        return $this->json((new Page(array_map([$this, 'serialize'], $items), $total, $page, $perPage))->toArray());
    }

    #[Route('/api/offers', name: 'api_offers_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $data = $this->input->validate($this->input->body($request), $this->constraints(true));
        $company = $this->ownedCompany(Scalar::string($data['companyId']));

        $offer = new JobOffer($user, $company, Scalar::string($data['title']));
        $this->apply($offer, $data);
        $this->entityManager->persist($offer);
        $this->entityManager->flush();

        $payload = $this->serialize($offer);
        // BR-11 : une URL déjà enregistrée est signalée sans bloquer.
        $payload['possibleDuplicateIds'] = $this->duplicateIds($user, $offer);

        return $this->json($payload, Response::HTTP_CREATED);
    }

    #[Route('/api/offers/{id}', name: 'api_offers_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(string $id): JsonResponse
    {
        return $this->json($this->serialize($this->owned($id)));
    }

    #[Route('/api/offers/{id}', name: 'api_offers_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function update(string $id, Request $request): JsonResponse
    {
        $offer = $this->owned($id);
        $this->apply($offer, $this->input->validate($this->input->body($request), $this->constraints(false)));
        $this->entityManager->flush();

        return $this->json($this->serialize($offer));
    }

    #[Route('/api/offers/{id}', name: 'api_offers_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(string $id): Response
    {
        $offer = $this->owned($id);
        // Les candidatures gardent leur historique : l'offre liée est détachée (SET NULL en base).
        $this->entityManager->remove($offer);
        $this->entityManager->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    private function owned(string $id): JobOffer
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

    /**
     * @return list<string>
     */
    private function duplicateIds(User $user, JobOffer $offer): array
    {
        $ids = [];
        if (null !== $offer->getSourceUrl()) {
            $other = $this->offers->findBySourceUrl($user, $offer->getSourceUrl());
            if (null !== $other && $other->getId() !== $offer->getId()) {
                $ids[] = (string) $other->getId();
            }
        }
        // Même intitulé chez la même entreprise : doublon potentiel (BR-11).
        foreach ($this->offers->findSimilar($user, $offer->getCompany(), $offer->getTitle(), $offer) as $similar) {
            $ids[] = (string) $similar->getId();
        }

        return array_values(array_unique($ids));
    }

    /**
     * @param array<string, mixed> $data
     */
    private function apply(JobOffer $offer, array $data): void
    {
        $get = static fn (string $key, mixed $current) => array_key_exists($key, $data) ? $data[$key] : $current;
        $publishedOn = $get('publishedOn', $offer->getPublishedOn()?->format('Y-m-d'));
        $salaryMin = $get('announcedSalaryMin', $offer->getAnnouncedSalaryMin());
        $salaryMax = $get('announcedSalaryMax', $offer->getAnnouncedSalaryMax());
        if (null !== $salaryMin && null !== $salaryMax && self::toCents(Scalar::string($salaryMin)) > self::toCents(Scalar::string($salaryMax))) {
            throw new DomainRuleViolation('Le salaire minimum ne peut pas dépasser le salaire maximum.');
        }

        $offer->update(
            array_key_exists('companyId', $data) ? $this->ownedCompany(Scalar::string($data['companyId'])) : $offer->getCompany(),
            Scalar::string($get('title', $offer->getTitle())),
            Text::nullIfBlank($get('sourceUrl', $offer->getSourceUrl())),
            $this->richText->clean(Scalar::nullableString($get('description', $offer->getDescription()))),
            Text::nullIfBlank($get('location', $offer->getLocation())),
            Text::nullIfBlank($get('contractType', $offer->getContractType())),
            null === $salaryMin ? null : Scalar::string($salaryMin),
            null === $salaryMax ? null : Scalar::string($salaryMax),
            null === $publishedOn ? null : new \DateTimeImmutable(Scalar::string($publishedOn)),
        );
        if (array_key_exists('deadlineOn', $data)) {
            $offer->setDeadlineOn(null === $data['deadlineOn'] ? null : new \DateTimeImmutable(Scalar::string($data['deadlineOn'])), new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        }
    }

    /** Montant décimal converti en centimes entiers, pour comparer sans flottant (BR-36). */
    private static function toCents(string $amount): int
    {
        [$units, $fraction] = array_pad(explode('.', $amount, 2), 2, '');

        return (int) $units * 100 + (int) str_pad(substr($fraction, 0, 2), 2, '0');
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(JobOffer $offer): array
    {
        return [
            'id' => $offer->getId(),
            'title' => $offer->getTitle(),
            'company' => ['id' => $offer->getCompany()->getId(), 'name' => $offer->getCompany()->getName(), 'hasLogo' => $offer->getCompany()->hasLogo(), 'updatedAt' => $offer->getCompany()->getUpdatedAt()->format(\DATE_ATOM)],
            'sourceUrl' => $offer->getSourceUrl(),
            'description' => $offer->getDescription(),
            'location' => $offer->getLocation(),
            'contractType' => $offer->getContractType(),
            'announcedSalaryMin' => $offer->getAnnouncedSalaryMin(),
            'announcedSalaryMax' => $offer->getAnnouncedSalaryMax(),
            'currency' => $offer->getCurrency(),
            'publishedOn' => $offer->getPublishedOn()?->format('Y-m-d'),
            'deadlineOn' => $offer->getDeadlineOn()?->format('Y-m-d'),
        ];
    }

    private function constraints(bool $creating): Assert\Collection
    {
        $required = static fn (Constraint ...$c) => $creating ? new Assert\Required($c) : new Assert\Optional($c);
        $money = [new Assert\Regex(pattern: '/^\d{1,10}(\.\d{1,2})?$/', message: 'Montant invalide (deux décimales maximum).')];

        return new Assert\Collection(
            fields: [
                'title' => $required(new Assert\NotBlank(message: 'L\'intitulé est obligatoire.'), new Assert\Length(max: 200)),
                'companyId' => $required(new Assert\NotBlank(message: 'L\'entreprise est obligatoire.'), new Assert\Regex(pattern: '/^\d+$/', message: 'Identifiant invalide.')),
                'sourceUrl' => new Assert\Optional([new Assert\Length(max: 2048), new Assert\Url(requireTld: true, message: 'URL invalide.')]),
                'description' => new Assert\Optional([new Assert\Length(max: 50000)]),
                'location' => new Assert\Optional([new Assert\Length(max: 200)]),
                'contractType' => new Assert\Optional([new Assert\Choice(choices: JobOffer::CONTRACT_TYPES, message: 'Type de contrat inconnu.')]),
                'announcedSalaryMin' => new Assert\Optional($money),
                'announcedSalaryMax' => new Assert\Optional($money),
                'publishedOn' => new Assert\Optional([new Assert\Date(message: 'Date invalide (AAAA-MM-JJ).')]),
                'deadlineOn' => new Assert\Optional([new Assert\Date(message: 'Date invalide (AAAA-MM-JJ).')]),
            ],
            allowExtraFields: false,
        );
    }
}
