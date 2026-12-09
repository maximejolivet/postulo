<?php

declare(strict_types=1);

namespace App\Shared\Api;

use App\Identity\Entity\User;

/** Dates et instants : instants en UTC, jours calculés dans le fuseau de l'utilisateur (BR-40, BR-41). */
final class Clock
{
    public static function nowUtc(): \DateTimeImmutable
    {
        return new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    /** Jour courant (minuit) dans le fuseau de l'utilisateur. */
    public static function today(User $user): \DateTimeImmutable
    {
        return new \DateTimeImmutable('today', new \DateTimeZone($user->getTimezone()));
    }

    /**
     * Premier et dernier instant d'un jour, dans le fuseau de l'utilisateur, convertis en UTC.
     * @return array{\DateTimeImmutable, \DateTimeImmutable}
     */
    public static function dayBounds(\DateTimeImmutable $day, string $timezone): array
    {
        $zone = new \DateTimeZone($timezone);
        $start = new \DateTimeImmutable($day->format('Y-m-d').' 00:00:00', $zone);

        return [$start->setTimezone(new \DateTimeZone('UTC')), $start->modify('+1 day')->setTimezone(new \DateTimeZone('UTC'))->modify('-1 second')];
    }
}
