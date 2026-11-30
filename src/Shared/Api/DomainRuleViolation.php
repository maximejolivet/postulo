<?php

declare(strict_types=1);

namespace App\Shared\Api;

/** Violation d'une règle métier : réponse 422 avec un message en français. */
final class DomainRuleViolation extends \DomainException
{
}
