<?php

declare(strict_types=1);

namespace App\Interview\Enum;

/** Statut d'entretien (BR-31). */
enum InterviewStatus: string
{
    case Planifie = 'planifié';
    case Realise = 'réalisé';
    case Annule = 'annulé';
}
