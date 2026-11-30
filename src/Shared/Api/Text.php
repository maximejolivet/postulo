<?php

declare(strict_types=1);

namespace App\Shared\Api;

/** Normalisation des saisies texte : chaînes vides ramenées à null. */
final class Text
{
    public static function nullIfBlank(?string $value): ?string
    {
        if (null === $value) {
            return null;
        }
        $trimmed = trim($value);

        return '' === $trimmed ? null : $trimmed;
    }
}
