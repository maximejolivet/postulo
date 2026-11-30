<?php

declare(strict_types=1);

namespace App\Recruitment\Enum;

/** Canal de candidature (BR-12). */
enum Channel: string
{
    case LinkedIn = 'LinkedIn';
    case Email = 'email';
    case SiteCarriere = 'site carrière';
    case Telephone = 'téléphone';
    case Autre = 'autre';
}
