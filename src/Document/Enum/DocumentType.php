<?php

declare(strict_types=1);

namespace App\Document\Enum;

/** Type de document (BR-47). */
enum DocumentType: string
{
    case Cv = 'CV';
    case Lettre = 'lettre de motivation';
    case Offre = 'offre';
    case Test = 'test';
    case Autre = 'autre';
}
