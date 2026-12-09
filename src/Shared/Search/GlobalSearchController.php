<?php

declare(strict_types=1);

namespace App\Shared\Search;

use App\Company\Repository\CompanyRepository;
use App\Company\Repository\ContactRepository;
use App\Company\Search\CompanySearchIndex;
use App\Company\Search\ContactSearchIndex;
use App\Identity\Entity\User;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Search\ApplicationSearchIndex;
use Doctrine\Persistence\ObjectRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Recherche globale (UC-22) : candidatures, entreprises et contacts de l'utilisateur, groupés par type.
 * Les identifiants viennent des index ; chaque entité est rechargée depuis MariaDB avec le filtre propriétaire (BR-01).
 */
final class GlobalSearchController extends AbstractController
{
    private const LIMIT_PER_TYPE = 8;

    public function __construct(
        private readonly ApplicationSearchIndex $applicationIndex,
        private readonly CompanySearchIndex $companyIndex,
        private readonly ContactSearchIndex $contactIndex,
        private readonly ApplicationRepository $applications,
        private readonly CompanyRepository $companies,
        private readonly ContactRepository $contacts,
    ) {
    }

    #[Route('/api/search', name: 'api_search', methods: ['GET'])]
    public function search(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $query = trim($request->query->getString('q'));
        $ownerId = (string) $user->getId();
        if ('' === $query) {
            return $this->json(['applications' => [], 'companies' => [], 'contacts' => []]);
        }

        $applicationIds = $this->applicationIndex->search($ownerId, $query, self::LIMIT_PER_TYPE);
        $companyIds = $this->companyIndex->search($ownerId, $query, self::LIMIT_PER_TYPE);
        $contactIds = $this->contactIndex->search($ownerId, $query, self::LIMIT_PER_TYPE);

        return $this->json([
            'applications' => array_map(
                static fn ($a): array => ['id' => (string) $a->getId(), 'title' => $a->getTitle(), 'subtitle' => $a->getCompany()->getName()],
                $this->ownedInOrder($this->applications, $user, $applicationIds),
            ),
            'companies' => array_map(
                static fn ($c): array => ['id' => (string) $c->getId(), 'title' => $c->getName(), 'subtitle' => $c->getType()->value],
                $this->ownedInOrder($this->companies, $user, $companyIds),
            ),
            'contacts' => array_map(
                static fn ($c): array => ['id' => (string) $c->getId(), 'title' => $c->getDisplayName(), 'subtitle' => $c->getCompany()->getName()],
                $this->ownedInOrder($this->contacts, $user, $contactIds),
            ),
        ]);
    }

    /**
     * Charge les entités par identifiant, en conservant l'ordre de pertinence de l'index. Ignore tout élément
     * absent ou non possédé par l'utilisateur.
     *
     * @param list<string> $ids
     * @return list<object>
     */
    private function ownedInOrder(ObjectRepository $repository, User $user, array $ids): array
    {
        if ([] === $ids) {
            return [];
        }
        $found = [];
        foreach ($repository->findBy(['id' => $ids, 'owner' => $user]) as $entity) {
            $found[(string) $entity->getId()] = $entity;
        }

        return array_values(array_filter(array_map(static fn (string $id): ?object => $found[$id] ?? null, $ids)));
    }
}
