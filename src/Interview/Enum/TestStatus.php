<?php

declare(strict_types=1);

namespace App\Interview\Enum;

/** Statut d'un test technique (BR-33). */
enum TestStatus: string
{
    case AReealiser = 'à réaliser';
    case Soumis = 'soumis';
    case Termine = 'terminé';
    case Abandonne = 'abandonné';
}
