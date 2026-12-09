<?php

declare(strict_types=1);

namespace App\Recruitment\Enum;

/** Motif de clôture (BR-19). */
enum ClosingReason: string
{
    case RefusEntreprise = 'refus entreprise';
    case AbandonCandidat = 'abandon candidat';
    case OffreRetiree = 'offre retirée';
    case Ghosting = 'ghosting';
    case Embauche = 'embauche';
    case Autre = 'autre';
}
