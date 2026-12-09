<?php

declare(strict_types=1);

namespace App\Identity\Controller;

use App\Identity\Entity\User;
use App\Identity\Repository\UserRepository;
use App\Identity\Service\AccountService;
use App\Recruitment\Service\PipelineStageSeeder;
use App\Shared\Api\ApiInput;
use App\Shared\Api\DomainRuleViolation;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraints as Assert;
use App\Shared\Api\Scalar;
use App\Shared\Persistence\QueryResults;

/**
 * Back office (réservé à ROLE_ADMIN). Métadonnées des comptes seulement : aucun contenu
 * de candidature, note, document ou proposition n'est exposé (BR-01).
 */
final class AdminController extends AbstractController
{
    private const MIN_PASSWORD = 12;

    public function __construct(
        private readonly UserRepository $users,
        private readonly EntityManagerInterface $entityManager,
        private readonly UserPasswordHasherInterface $passwordHasher,
        private readonly PipelineStageSeeder $seeder,
        private readonly AccountService $accounts,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/admin/accounts', name: 'api_admin_accounts_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $applications = $this->countBy('App\Recruitment\Entity\Application');
        $documents = $this->countBy('App\Document\Entity\Document');

        $rows = array_map(static fn (User $u): array => [
            'id' => $u->getId(),
            'email' => $u->getEmail(),
            'displayName' => $u->getDisplayName(),
            'isAdmin' => $u->isAdmin(),
            'createdAt' => $u->getCreatedAt()->format(\DATE_ATOM),
            'lastLoginAt' => $u->getLastLoginAt()?->format(\DATE_ATOM),
            'applications' => $applications[$u->getId()] ?? 0,
            'documents' => $documents[$u->getId()] ?? 0,
        ], $this->users->findBy([], ['email' => 'ASC']));

        return $this->json(['items' => $rows, 'total' => \count($rows)]);
    }

    #[Route('/api/admin/accounts', name: 'api_admin_accounts_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data = $this->input->validate($this->input->body($request), $this->accountConstraints(true));
        if (null !== $this->users->findOneByEmail(Scalar::string($data['email']))) {
            throw new DomainRuleViolation('Un compte existe déjà pour cette adresse.');
        }

        $user = new User(Scalar::string($data['email']), Scalar::string($data['displayName']));
        $user->setPassword($this->passwordHasher->hashPassword($user, Scalar::string($data['password'])));
        $this->entityManager->persist($user);
        $this->entityManager->flush();
        $this->seeder->seedDefaults($user);

        return $this->json(['id' => $user->getId(), 'email' => $user->getEmail()], JsonResponse::HTTP_CREATED);
    }

    #[Route('/api/admin/accounts/{id}/password', name: 'api_admin_accounts_password', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function resetPassword(string $id, Request $request): Response
    {
        $user = $this->target($id);
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: ['password' => new Assert\Required([new Assert\NotBlank(message: 'Le mot de passe est obligatoire.'), new Assert\Length(min: self::MIN_PASSWORD, minMessage: 'Au moins '.self::MIN_PASSWORD.' caractères.')])],
            allowExtraFields: false,
        ));
        $user->setPassword($this->passwordHasher->hashPassword($user, Scalar::string($data['password'])));
        $this->entityManager->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/api/admin/accounts/{id}', name: 'api_admin_accounts_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(string $id, Request $request): Response
    {
        /**
         * @var User $admin
         */
        $admin = $this->getUser();
        $user = $this->target($id);
        if ($user->getId() === $admin->getId()) {
            throw new DomainRuleViolation('Vous ne pouvez pas supprimer votre propre compte depuis le back office.');
        }
        $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: ['confirm' => new Assert\Required([new Assert\IdenticalTo(true, message: 'Confirmation requise.')])],
            allowExtraFields: false,
        ));
        $this->accounts->delete($user);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    private function target(string $id): User
    {
        return $this->users->find($id) ?? throw new NotFoundHttpException();
    }

    /**
     * @return array<string, int> identifiant du propriétaire => nombre d'éléments
     */
    private function countBy(string $entity): array
    {
        $rows = QueryResults::arrays($this->entityManager->createQuery("SELECT IDENTITY(e.owner) AS owner, COUNT(e.id) AS total FROM {$entity} e GROUP BY e.owner")->getArrayResult());
        $counts = [];
        foreach ($rows as $row) {
            $counts[Scalar::string($row['owner'])] = Scalar::int($row['total']);
        }

        return $counts;
    }

    /**
     * @return Assert\Collection
     */
    private function accountConstraints(bool $creating): Assert\Collection
    {
        return new Assert\Collection(
            fields: [
                'email' => new Assert\Required([new Assert\NotBlank(message: 'L’adresse email est obligatoire.'), new Assert\Email(message: 'Adresse email invalide.'), new Assert\Length(max: 180)]),
                'displayName' => new Assert\Required([new Assert\NotBlank(message: 'Le nom est obligatoire.'), new Assert\Length(max: 120)]),
                'password' => new Assert\Required([new Assert\NotBlank(message: 'Le mot de passe est obligatoire.'), new Assert\Length(min: self::MIN_PASSWORD, minMessage: 'Au moins '.self::MIN_PASSWORD.' caractères.')]),
            ],
            allowExtraFields: false,
        );
    }
}
