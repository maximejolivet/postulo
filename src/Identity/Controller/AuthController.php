<?php

declare(strict_types=1);

namespace App\Identity\Controller;

use App\Identity\Entity\User;
use App\Shared\Security\CsrfHeaderSubscriber;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Csrf\CsrfTokenManagerInterface;

final class AuthController extends AbstractController
{
    public function __construct(
        private readonly CsrfTokenManagerInterface $csrfTokenManager,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    #[Route('/api/csrf-token', name: 'api_csrf_token', methods: ['GET'])]
    public function csrfToken(): JsonResponse
    {
        return $this->json([
            'token' => $this->csrfTokenManager->getToken(CsrfHeaderSubscriber::TOKEN_ID)->getValue(),
        ]);
    }

    /** Atteint uniquement si json_login a réussi (le pare-feu traite l'échec). */
    #[Route('/api/login', name: 'api_login', methods: ['POST'])]
    public function login(): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();
        $user->markLogin();
        $this->entityManager->flush();

        return $this->json($this->serializeUser($user));
    }

    #[Route('/api/me', name: 'api_me', methods: ['GET'])]
    public function me(): JsonResponse
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $this->json($this->serializeUser($user));
    }

    /** Champs exposés explicitement : jamais l'entité Doctrine brute (CLAUDE.md, API). */
    /**
     * @return array<string, mixed>
     */
    private function serializeUser(User $user): array
    {
        return [
            'id' => $user->getId(),
            'email' => $user->getEmail(),
            'displayName' => $user->getDisplayName(),
            'timezone' => $user->getTimezone(),
            'theme' => $user->getTheme(),
            'highContrast' => $user->isHighContrast(),
            'isAdmin' => $user->isAdmin(),
        ];
    }
}
