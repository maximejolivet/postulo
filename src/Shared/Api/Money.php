<?php

declare(strict_types=1);

namespace App\Shared\Api;

/** Montants décimaux exacts (BR-36) : toujours deux décimales, jamais de flottant. */
final class Money
{
    public static function normalize(?string $amount): ?string
    {
        if (null === $amount || '' === trim($amount)) {
            return null;
        }
        [$units, $fraction] = array_pad(explode('.', trim($amount), 2), 2, '');

        return $units.'.'.str_pad(substr($fraction, 0, 2), 2, '0');
    }
}
