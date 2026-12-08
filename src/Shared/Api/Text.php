<?php

declare(strict_types=1);

namespace App\Shared\Api;

/** Normalisation des saisies texte : chaînes vides ramenées à null. */
final class Text
{
    /** Accepte une valeur brute (mixed) issue du JSON : seule une valeur scalaire non vide est conservée. */
    public static function nullIfBlank(mixed $value): ?string
    {
        $string = Scalar::nullableString($value);
        if (null === $string) {
            return null;
        }
        $trimmed = trim($string);

        return '' === $trimmed ? null : $trimmed;
    }
}
