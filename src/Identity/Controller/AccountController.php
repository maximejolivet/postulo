<?php

declare(strict_types=1);

namespace App\Identity\Controller;

use App\Identity\Entity\User;
use App\Identity\Service\AccountService;
use App\Shared\Api\ApiInput;
use App\Shared\Api\DomainRuleViolation;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;
use Symfony\Component\Validator\Constraints as Assert;
use App\Shared\Api\Scalar;

/** Export et suppression du compte (UC-19). Suppression : texte de confirmation + mot de passe. */
final class AccountController extends AbstractController
{
    public const CONFIRMATION = 'SUPPRIMER MON COMPTE';

    public function __construct(
        private readonly AccountService $account,
        private readonly UserPasswordHasherInterface $passwordHasher,
        private readonly ApiInput $input,
        private readonly TokenStorageInterface $tokenStorage,
        private readonly \Doctrine\ORM\EntityManagerInterface $entityManager,
    ) {
    }

    #[Route('/api/account/export', name: 'api_account_export', methods: ['GET'])]
    public function export(): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $response = $this->json($this->account->export($user));
        $response->headers->set('Content-Disposition', 'attachment; filename="postulo-export.json"');
        $response->headers->set('Cache-Control', 'no-store');

        return $response;
    }

    #[Route('/api/account/preferences', name: 'api_account_preferences', methods: ['PATCH'])]
    public function preferences(Request $request): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'theme' => new Assert\Optional([new Assert\Choice(choices: ['light', 'dark', 'system'], message: 'Thème inconnu.')]),
                'timezone' => new Assert\Optional([new Assert\Timezone(message: 'Fuseau horaire inconnu.')]),
                'highContrast' => new Assert\Optional([new Assert\Type(type: 'bool', message: 'Préférence de contraste invalide.')]),
            ],
            allowExtraFields: false,
        ));
        $user->updatePreferences(Scalar::string($data['timezone'] ?? $user->getTimezone()), Scalar::string($data['theme'] ?? $user->getTheme()), (bool) ($data['highContrast'] ?? $user->isHighContrast()));
        $this->entityManager->flush();

        return $this->json(['timezone' => $user->getTimezone(), 'theme' => $user->getTheme(), 'highContrast' => $user->isHighContrast()]);
    }

    #[Route('/api/account', name: 'api_account_delete', methods: ['DELETE'])]
    public function delete(Request $request): Response
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'confirm' => new Assert\Required([new Assert\IdenticalTo(self::CONFIRMATION, message: 'Saisissez exactement : '.self::CONFIRMATION)]),
                'password' => new Assert\Required([new Assert\NotBlank(message: 'Le mot de passe est requis.')]),
            ],
            allowExtraFields: false,
        ));
        if (!$this->passwordHasher->isPasswordValid($user, Scalar::string($data['password']))) {
            throw new DomainRuleViolation('Mot de passe incorrect.');
        }

        $this->account->delete($user);
        // Le compte n'existe plus : on retire le jeton de sécurité avant d'invalider la session.
        $this->tokenStorage->setToken(null);
        $request->getSession()->invalidate();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }
}
