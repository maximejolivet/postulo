<?php

declare(strict_types=1);

namespace App\Recruitment\Enum;

/** Origine de la candidature (BR-12). */
enum Origin: string
{
    case Offre = 'offre';
    case Spontanee = 'spontanée';
    case Cooptation = 'cooptation';
    case ApprocheRecruteur = 'approche recruteur';
    case Autre = 'autre';
}
