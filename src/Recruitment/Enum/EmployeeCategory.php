<?php

declare(strict_types=1);

namespace App\Recruitment\Enum;

/** Statut cadre / ETAM (BR-38). */
enum EmployeeCategory: string
{
    case Cadre = 'cadre';
    case Etam = 'ETAM';
    case Autre = 'autre';
    case Inconnu = 'inconnu';
}
