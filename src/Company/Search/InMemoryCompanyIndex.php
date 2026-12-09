<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Shared\Search\InMemorySearchIndex;

/** Double de test de l'index `companies` (environnement test uniquement). */
final class InMemoryCompanyIndex extends InMemorySearchIndex implements CompanySearchIndex
{
}
