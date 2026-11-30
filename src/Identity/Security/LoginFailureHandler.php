<?php

declare(strict_types=1);

namespace App\Identity\Security;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\TooManyLoginAttemptsAuthenticationException;
use Symfony\Component\Security\Http\Authentication\AuthenticationFailureHandlerInterface;

/**
 * Réponses JSON de la connexion, en français.
 * 429 pour la limitation des tentatives ; 401 générique sinon (pas de révélation de l'existence d'un compte).
 */
final class LoginFailureHandler implements AuthenticationFailureHandlerInterface
{
    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): JsonResponse
    {
        if ($exception instanceof TooManyLoginAttemptsAuthenticationException) {
            return new JsonResponse(
                ['type' => 'about:blank', 'title' => 'Trop de tentatives de connexion. Réessayez dans quelques minutes.', 'status' => 429],
                429,
                ['Content-Type' => 'application/problem+json'],
            );
        }

        return new JsonResponse(
            ['type' => 'about:blank', 'title' => 'Adresse email ou mot de passe incorrect.', 'status' => 401],
            401,
            ['Content-Type' => 'application/problem+json'],
        );
    }
}
