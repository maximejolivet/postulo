<?php

declare(strict_types=1);

namespace App\Recruitment\Search;

use App\Shared\Search\InMemorySearchIndex;

/** Double de test de l'index `applications` (environnement test uniquement). */
final class InMemoryApplicationIndex extends InMemorySearchIndex implements ApplicationSearchIndex
{
}
