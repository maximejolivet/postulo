<?php

declare(strict_types=1);

namespace App\Interview\Enum;

/** Résultat d'un test technique (BR-33). */
enum TestResult: string
{
    case EnAttente = 'en attente';
    case Reussi = 'réussi';
    case Echoue = 'échoué';
    case NonCommunique = 'non communiqué';
}
