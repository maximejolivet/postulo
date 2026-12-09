<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Shared\Search\InMemorySearchIndex;

/** Double de test de l'index `contacts` (environnement test uniquement). */
final class InMemoryContactIndex extends InMemorySearchIndex implements ContactSearchIndex
{
}
