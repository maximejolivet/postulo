<?php

declare(strict_types=1);

namespace App\Company\Enum;

/** Type d'entreprise (BR-04). Valeurs stockées telles quelles, en français. */
enum CompanyType: string
{
    case Esn = 'ESN';
    case Agence = 'Agence';
    case Editeur = 'Éditeur';
    case ClientFinal = 'Client final';
    case Cabinet = 'Cabinet';
    case Autre = 'Autre';
}
