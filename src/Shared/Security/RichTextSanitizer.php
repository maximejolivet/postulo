<?php

declare(strict_types=1);

namespace App\Shared\Security;

use Symfony\Component\HtmlSanitizer\HtmlSanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/**
 * Nettoie le texte enrichi saisi ou collé (descriptions d'offres) : liste blanche stricte (BR-60).
 * Les scripts, styles, gestionnaires d'événements et liens javascript: sont supprimés.
 */
final class RichTextSanitizer
{
    private HtmlSanitizer $sanitizer;

    public function __construct()
    {
        $config = (new HtmlSanitizerConfig())
            ->allowSafeElements()
            ->allowElement('h2')
            ->allowElement('h3')
            ->allowElement('blockquote')
            ->allowElement('a', ['href', 'rel', 'target'])
            ->allowLinkSchemes(['https', 'http', 'mailto'])
            ->forceAttribute('a', 'rel', 'noopener noreferrer')
            ->forceAttribute('a', 'target', '_blank');

        $this->sanitizer = new HtmlSanitizer($config);
    }

    public function clean(?string $html): ?string
    {
        if (null === $html || '' === trim($html)) {
            return null;
        }

        return trim($this->sanitizer->sanitize($html)) ?: null;
    }
}
