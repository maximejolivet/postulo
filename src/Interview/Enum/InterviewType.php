<?php

declare(strict_types=1);

namespace App\Interview\Enum;

/** Type d'entretien (BR-31). */
enum InterviewType: string
{
    case Rh = 'RH';
    case Technique = 'technique';
    case Final = 'final';
    case Autre = 'autre';
}
