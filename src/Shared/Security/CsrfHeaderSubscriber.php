<?php

declare(strict_types=1);

namespace App\Shared\Security;

use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\Exception\JsonException;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Security\Csrf\CsrfToken;
use Symfony\Component\Security\Csrf\CsrfTokenManagerInterface;

/**
 * Protège toutes les mutations de l'API JSON par un jeton CSRF transmis dans l'en-tête X-CSRF-TOKEN.
 * S'exécute avant le pare-feu : une requête sans jeton valide est refusée avant toute authentification.
 */
final class CsrfHeaderSubscriber implements EventSubscriberInterface
{
    public const TOKEN_ID = 'api';
    public const HEADER = 'X-CSRF-TOKEN';

    private const MUTATING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

    public function __construct(private readonly CsrfTokenManagerInterface $csrfTokenManager)
    {
    }

    public static function getSubscribedEvents(): array
    {
        // Priorité 16 : avant le pare-feu (8). Après une authentification réussie, la session est migrée
        // et le jeton de l'ancienne session ne serait plus valide.
        return [KernelEvents::REQUEST => ['onKernelRequest', 16]];
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }

        $request = $event->getRequest();
        if (!\in_array($request->getMethod(), self::MUTATING_METHODS, true) || !str_starts_with($request->getPathInfo(), '/api/')) {
            return;
        }

        if (!$this->isValid($request)) {
            $event->setResponse(new JsonResponse([
                'type' => 'about:blank',
                'title' => 'Jeton CSRF invalide ou absent.',
                'status' => 403,
            ], 403, ['Content-Type' => 'application/problem+json']));
        }
    }

    private function isValid(Request $request): bool
    {
        $token = $request->headers->get(self::HEADER);

        return \is_string($token) && '' !== $token
            && $this->csrfTokenManager->isTokenValid(new CsrfToken(self::TOKEN_ID, $token));
    }
}
