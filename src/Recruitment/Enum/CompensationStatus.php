<?php

declare(strict_types=1);

namespace App\Recruitment\Enum;

/** Statut d'une proposition salariale (BR-39). */
enum CompensationStatus: string
{
    case Brouillon = 'brouillon';
    case Recue = 'reçue';
    case EnNegociation = 'en négociation';
    case Acceptee = 'acceptée';
    case Refusee = 'refusée';
    case Expiree = 'expirée';

    /** Propositions en cours ou retenues, comptées au tableau de bord (BR-59). */
    public function isLive(): bool
    {
        return in_array($this, [self::Recue, self::EnNegociation, self::Acceptee], true);
    }
}
