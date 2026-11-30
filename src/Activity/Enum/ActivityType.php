<?php

declare(strict_types=1);

namespace App\Activity\Enum;

/** Type d'activité (BR-24). Un entretien n'est pas une activité : il a sa propre entité. */
enum ActivityType: string
{
    case Appel = 'appel';
    case Email = 'email';
    case MessageLinkedIn = 'message LinkedIn';
    case Note = 'note';
    case Autre = 'autre';
}
