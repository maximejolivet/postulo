<?php

declare(strict_types=1);

namespace App\Task\Enum;

/** Statut de tâche (BR-27, BR-28). */
enum TaskStatus: string
{
    case AFaire = 'à faire';
    case Terminee = 'terminée';
    case Annulee = 'annulée';
}
