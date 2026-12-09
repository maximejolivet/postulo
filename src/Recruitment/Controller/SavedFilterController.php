<?php

declare(strict_types=1);

namespace App\Recruitment\Controller;

use App\Identity\Entity\User;
use App\Recruitment\Entity\SavedFilter;
use App\Recruitment\Repository\SavedFilterRepository;
use App\Shared\Api\ApiInput;
use App\Shared\Api\Scalar;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraints as Assert;

/** Filtres enregistrés des listes : propres à l'utilisateur, sans donnée externe. */
final class SavedFilterController extends AbstractController
{
    private const SCOPES = ['applications'];

    public function __construct(
        private readonly SavedFilterRepository $filters,
        private readonly EntityManagerInterface $entityManager,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/saved-filters', name: 'api_saved_filters_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $scope = $this->scope($request->query->getString('scope', 'applications'));

        return $this->json(array_map(fn (SavedFilter $f): array => $this->serialize($f), $this->filters->findForOwner($this->user(), $scope)));
    }

    #[Route('/api/saved-filters', name: 'api_saved_filters_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'name' => new Assert\Required([new Assert\NotBlank(message: 'Le nom du filtre est obligatoire.'), new Assert\Length(max: 100)]),
                'scope' => new Assert\Required([new Assert\Choice(choices: self::SCOPES, message: 'Liste inconnue.')]),
                'query' => new Assert\Required([new Assert\Length(max: 500), new Assert\Regex(pattern: '/^\??[\w=&.%\-]*$/', message: 'Filtre invalide.')]),
            ],
            allowExtraFields: false,
        ));

        $filter = new SavedFilter(
            $this->user(),
            Scalar::string($data['scope']),
            Scalar::string($data['name']),
            ltrim(Scalar::string($data['query']), '?'),
            new \DateTimeImmutable('now', new \DateTimeZone('UTC')),
        );
        $this->entityManager->persist($filter);
        $this->entityManager->flush();

        return $this->json($this->serialize($filter), Response::HTTP_CREATED);
    }

    #[Route('/api/saved-filters/{id}', name: 'api_saved_filters_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(string $id): Response
    {
        $filter = $this->filters->findOwned($this->user(), $id) ?? throw new NotFoundHttpException();
        $this->entityManager->remove($filter);
        $this->entityManager->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    private function scope(string $value): string
    {
        return in_array($value, self::SCOPES, true) ? $value : throw new NotFoundHttpException();
    }

    private function user(): User
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $user;
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(SavedFilter $filter): array
    {
        return ['id' => $filter->getId(), 'name' => $filter->getName(), 'scope' => $filter->getScope(), 'query' => $filter->getQueryString()];
    }
}
