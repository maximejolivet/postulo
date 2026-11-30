<?php

declare(strict_types=1);

namespace App\Recruitment\Enum;

/** Priorité (BR-14). */
enum Priority: string
{
    case Basse = 'basse';
    case Normale = 'normale';
    case Haute = 'haute';
}
