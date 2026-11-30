<?php

declare(strict_types=1);

namespace App\Recruitment\Enum;

/** Catégories d'étape (BR-18, D-05). */
enum StageCategory: string
{
    case Ouverte = 'ouverte';
    case Suspendue = 'suspendue';
    case Gagnee = 'gagnée';
    case Perdue = 'perdue';

    public function closesApplication(): bool
    {
        return self::Gagnee === $this || self::Perdue === $this;
    }
}
