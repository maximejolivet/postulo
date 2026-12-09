<?php

declare(strict_types=1);

namespace App\Tests\Support;

/** Accès typés aux réponses JSON des tests : une forme inattendue fait échouer le test, sans `mixed` silencieux. */
final class Json
{
    /** @return array<array-key, mixed> */
    public static function arr(mixed $value): array
    {
        if (!\is_array($value)) {
            throw new \UnexpectedValueException('Tableau JSON attendu, reçu : '.get_debug_type($value).'.');
        }

        return $value;
    }
}
