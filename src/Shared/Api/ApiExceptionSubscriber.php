<?php

declare(strict_types=1);

namespace App\Shared\Api;

use App\Recruitment\Search\SearchUnavailable;
use Psr\Log\LoggerInterface;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Bundle\SecurityBundle\Security;
use App\Identity\Entity\User;
use Symfony\Component\Security\Core\Exception\AuthenticationException;

/**
 * Erreurs de l'API au format Problem Details (RFC 9457), en français, sans détail technique exposé.
 * Les erreurs d'authentification restent gérées par le pare-feu.
 */
final class ApiExceptionSubscriber implements EventSubscriberInterface
{
    public function __construct(private readonly LoggerInterface $logger, private readonly Security $security)
    {
    }

    public static function getSubscribedEvents(): array
    {
        return [KernelEvents::EXCEPTION => ['onKernelException', 10]];
    }

    public function onKernelException(ExceptionEvent $event): void
    {
        $request = $event->getRequest();
        if (!str_starts_with($request->getPathInfo(), '/api/')) {
            return;
        }

        $exception = $event->getThrowable();
        if ($exception instanceof AuthenticationException) {
            return;
        }
        // Utilisateur connecté sans le rôle requis : 403 en JSON. Un visiteur anonyme reste géré par le pare-feu (401).
        if ($exception instanceof AccessDeniedException) {
            if ($this->security->getUser() instanceof User) {
                $event->setResponse($this->problem(403, 'Accès réservé aux administrateurs.'));
            }

            return;
        }

        if ($exception instanceof ApiValidationFailed) {
            $event->setResponse($this->problem(422, 'Données invalides.', ['errors' => $exception->errors]));

            return;
        }
        if ($exception instanceof DomainRuleViolation) {
            $event->setResponse($this->problem(422, $exception->getMessage()));

            return;
        }
        if ($exception instanceof SearchUnavailable) {
            $event->setResponse($this->problem(503, 'La recherche est momentanément indisponible. Le reste de l\'application reste utilisable.'));

            return;
        }
        if ($exception instanceof HttpExceptionInterface) {
            $status = $exception->getStatusCode();
            $event->setResponse($this->problem($status, $status < 500 ? $this->httpMessage($status) : 'Erreur interne.'));

            return;
        }

        $this->logger->error('Erreur non gérée dans l\'API.', ['exception' => $exception::class, 'path' => $request->getPathInfo()]);
        $event->setResponse($this->problem(500, 'Erreur interne. Réessayez plus tard.'));
    }

    /**
     * @param array<string, mixed> $extra
     */
    private function problem(int $status, string $title, array $extra = []): JsonResponse
    {
        return new JsonResponse(
            array_merge(['type' => 'about:blank', 'title' => $title, 'status' => $status], $extra),
            $status,
            ['Content-Type' => 'application/problem+json'],
        );
    }

    private function httpMessage(int $status): string
    {
        return match ($status) {
            400 => 'Requête invalide.',
            404 => 'Ressource introuvable.',
            405 => 'Méthode non autorisée.',
            409 => 'Conflit avec l\'état actuel.',
            default => 'Requête refusée.',
        };
    }
}
