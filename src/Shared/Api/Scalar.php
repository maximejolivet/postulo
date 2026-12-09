<?php

declare(strict_types=1);

namespace App\Shared\Api;

/**
 * Conversions sûres de valeurs issues d'un corps JSON ou d'une requête (typées mixed par PHPStan).
 * Mêmes résultats que les casts usuels pour les valeurs scalaires ; null et tableaux donnent une valeur neutre.
 */
final class Scalar
{
    public static function string(mixed $value): string
    {
        return is_scalar($value) ? (string) $value : '';
    }

    public static function nullableString(mixed $value): ?string
    {
        return is_scalar($value) ? (string) $value : null;
    }

    public static function int(mixed $value): int
    {
        return is_scalar($value) ? (int) $value : 0;
    }

    /**
     * @return array<array-key, mixed>
     */
    public static function list(mixed $value): array
    {
        return is_array($value) ? $value : [];
    }
}
