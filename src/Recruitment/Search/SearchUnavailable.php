<?php

declare(strict_types=1);

namespace App\Recruitment\Search;

/** Elasticsearch est injoignable ou en erreur : réponse 503 (BR-66). */
final class SearchUnavailable extends \RuntimeException
{
}
