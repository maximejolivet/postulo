<?php

declare(strict_types=1);

namespace App\Recruitment\Controller;

use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\CompensationOffer;
use App\Recruitment\Enum\CompensationStatus;
use App\Recruitment\Enum\EmployeeCategory;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Repository\CompensationOfferRepository;
use App\Shared\Api\ApiInput;
use App\Shared\Api\Clock;
use App\Shared\Api\Text;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraint;
use Symfony\Component\Validator\Constraints as Assert;
use App\Shared\Api\Scalar;

/** Propositions salariales et rémunération (UC-15, BR-35 à BR-39). */
final class CompensationController extends AbstractController
{
    private const MONEY = '/^\d{1,10}(\.\d{1,2})?$/';

    public function __construct(
        private readonly CompensationOfferRepository $offers,
        private readonly ApplicationRepository $applications,
        private readonly EntityManagerInterface $entityManager,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/applications/{id}/compensation-offers', name: 'api_compensation_list', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function list(string $id): JsonResponse
    {
        return $this->json(array_map([$this, 'serialize'], $this->offers->findForApplication($this->owned($id))));
    }

    #[Route('/api/applications/{id}/compensation-offers', name: 'api_compensation_create', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function create(string $id, Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $application = $this->owned($id);
        $data = $this->input->validate($this->input->body($request), $this->constraints(false));

        $offer = new CompensationOffer($user, $application, Clock::nowUtc());
        $this->apply($offer, $data);
        $this->entityManager->persist($offer);
        $this->entityManager->flush();

        return $this->json($this->serialize($offer), JsonResponse::HTTP_CREATED);
    }

    #[Route('/api/compensation-offers/{id}', name: 'api_compensation_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function update(string $id, Request $request): JsonResponse
    {
        $offer = $this->ownedOffer($id);
        // Hors brouillon, seul le statut peut changer (BR-35).
        $constraints = CompensationStatus::Brouillon === $offer->getStatus() ? $this->constraints(true) : $this->statusOnlyConstraints();
        $data = $this->input->validate($this->input->body($request), $constraints);
        $this->apply($offer, $data);
        $this->entityManager->flush();

        return $this->json($this->serialize($offer));
    }

    /**
     * @param array<string, mixed> $data
     */
    private function apply(CompensationOffer $offer, array $data): void
    {
        $get = static fn (string $key, mixed $current) => array_key_exists($key, $data) ? $data[$key] : $current;
        $status = CompensationStatus::from(Scalar::string($get('status', $offer->getStatus()->value)));

        if (CompensationStatus::Brouillon !== $offer->getStatus()) {
            $offer->changeStatus($status, Clock::nowUtc());

            return;
        }

        $offer->update(
            $status,
            Text::nullIfBlank($get('fixedSalaryAnnual', $offer->getFixedSalaryAnnual())),
            Scalar::string($get('currency', $offer->getCurrency())),
            Text::nullIfBlank($get('variableAmount', $offer->getVariableAmount())),
            Text::nullIfBlank($get('variableDescription', $offer->getVariableDescription())),
            EmployeeCategory::from(Scalar::string($get('employeeCategory', $offer->getEmployeeCategory()->value))),
            Text::nullIfBlank($get('collectiveAgreement', $offer->getCollectiveAgreement())),
            isset($data['remoteDaysPerWeek']) || array_key_exists('remoteDaysPerWeek', $data) ? (null === $data['remoteDaysPerWeek'] ? null : Scalar::int($data['remoteDaysPerWeek'])) : $offer->getRemoteDaysPerWeek(),
            isset($data['paidLeaveDays']) || array_key_exists('paidLeaveDays', $data) ? (null === $data['paidLeaveDays'] ? null : Scalar::int($data['paidLeaveDays'])) : $offer->getPaidLeaveDays(),
            isset($data['rttDays']) || array_key_exists('rttDays', $data) ? (null === $data['rttDays'] ? null : Scalar::int($data['rttDays'])) : $offer->getRttDays(),
            Text::nullIfBlank($get('benefits', $offer->getBenefits())),
            array_key_exists('receivedOn', $data) && null !== $data['receivedOn'] ? new \DateTimeImmutable(Scalar::string($data['receivedOn'])) : (array_key_exists('receivedOn', $data) ? null : $offer->getReceivedOn()),
            Clock::nowUtc(),
        );
    }

    private function owned(string $id): Application
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->applications->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    private function ownedOffer(string $id): CompensationOffer
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->offers->findOwned($user, $id) ?? throw new NotFoundHttpException();
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(CompensationOffer $offer): array
    {
        return [
            'id' => $offer->getId(),
            'status' => $offer->getStatus()->value,
            'editable' => CompensationStatus::Brouillon === $offer->getStatus(),
            'fixedSalaryAnnual' => $offer->getFixedSalaryAnnual(),
            'currency' => $offer->getCurrency(),
            'variableAmount' => $offer->getVariableAmount(),
            'variableDescription' => $offer->getVariableDescription(),
            'employeeCategory' => $offer->getEmployeeCategory()->value,
            'collectiveAgreement' => $offer->getCollectiveAgreement(),
            'remoteDaysPerWeek' => $offer->getRemoteDaysPerWeek(),
            'paidLeaveDays' => $offer->getPaidLeaveDays(),
            'rttDays' => $offer->getRttDays(),
            'benefits' => $offer->getBenefits(),
            'receivedOn' => $offer->getReceivedOn()?->format('Y-m-d'),
            'updatedAt' => $offer->getUpdatedAt()->format(\DATE_ATOM),
        ];
    }

    /**
     * @return Assert\Collection
     */
    private function statusOnlyConstraints(): Assert\Collection
    {
        return new Assert\Collection(fields: ['status' => new Assert\Required([new Assert\Choice(choices: array_column(CompensationStatus::cases(), 'value'))])], allowExtraFields: false);
    }

    /**
     * @return Assert\Collection
     */
    private function constraints(bool $partial): Assert\Collection
    {
        $optional = static fn (Constraint ...$c) => new Assert\Optional($c);
        $money = new Assert\Regex(pattern: self::MONEY, message: 'Montant invalide (deux décimales maximum).');
        $day = static fn (int $max) => new Assert\Range(min: 0, max: $max, notInRangeMessage: 'Valeur hors plage (0 à {{ max }}).');

        return new Assert\Collection(
            fields: [
                'status' => $optional(new Assert\Choice(choices: array_column(CompensationStatus::cases(), 'value'), message: 'Statut inconnu.')),
                'fixedSalaryAnnual' => $optional($money),
                'currency' => $optional(new Assert\Regex(pattern: '/^[A-Z]{3}$/', message: 'Code devise ISO 4217 attendu (ex. EUR).')),
                'variableAmount' => $optional($money),
                'variableDescription' => $optional(new Assert\Length(max: 255)),
                'employeeCategory' => $optional(new Assert\Choice(choices: array_column(EmployeeCategory::cases(), 'value'), message: 'Statut inconnu.')),
                'collectiveAgreement' => $optional(new Assert\Length(max: 200)),
                'remoteDaysPerWeek' => $optional($day(7)),
                'paidLeaveDays' => $optional($day(60)),
                'rttDays' => $optional($day(60)),
                'benefits' => $optional(new Assert\Length(max: 20000)),
                'receivedOn' => $optional(new Assert\Date(message: 'Date invalide (AAAA-MM-JJ).')),
            ],
            allowExtraFields: false,
        );
    }
}
