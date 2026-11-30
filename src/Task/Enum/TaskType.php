<?php

declare(strict_types=1);

namespace App\Task\Enum;

/** Type de tâche (BR-27). */
enum TaskType: string
{
    case Relance = 'relance';
    case Preparation = 'préparation';
    case Envoi = 'envoi';
    case Autre = 'autre';
}
