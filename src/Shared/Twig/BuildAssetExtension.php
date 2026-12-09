<?php

declare(strict_types=1);

namespace App\Shared\Twig;

use Symfony\Component\Asset\Packages;
use Twig\Extension\AbstractExtension;
use Twig\TwigFunction;

/**
 * Ajoute une version calculée à partir du contenu du fichier aux ressources construites (Vite).
 * Un nouveau build change l'URL : le navigateur ne réutilise plus l'ancien bundle.
 */
final class BuildAssetExtension extends AbstractExtension
{
    public function __construct(
        private readonly Packages $packages,
        private readonly string $publicDir,
    ) {
    }

    public function getFunctions(): array
    {
        return [new TwigFunction('build_asset', $this->url(...))];
    }

    public function url(string $path): string
    {
        $file = $this->publicDir.'/'.ltrim($path, '/');
        $version = is_file($file) ? substr(md5_file($file) ?: '0', 0, 12) : '0';

        return $this->packages->getUrl($path).'?v='.$version;
    }
}
