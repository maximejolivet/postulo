<?php

declare(strict_types=1);

namespace App\Shared\Api;

/** Entrée invalide : réponse 422 avec un message par champ. */
final class ApiValidationFailed extends \RuntimeException
{
    /**
     * @param array<string, string> $errors champ => message
     */
    public function __construct(public readonly array $errors)
    {
        parent::__construct('Certaines données sont invalides.');
    }
}
