<?php

declare(strict_types=1);

namespace App\Company\Service;

use Symfony\Component\Filesystem\Filesystem;
use Symfony\Component\HttpFoundation\File\UploadedFile;

/**
 * Stockage privé des logos d'entreprise : hors public/, nom physique généré, images seulement.
 * Même principe que les documents (BR-43 à BR-46), avec une limite plus basse.
 */
final class CompanyLogoStorage
{
    public const MAX_BYTES = 2 * 1024 * 1024;

    /** Type MIME détecté par contenu => extension (liste blanche). SVG volontairement exclu (script possible). */
    public const ALLOWED = [
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/webp' => 'webp',
    ];

    private readonly Filesystem $filesystem;

    public function __construct(private readonly string $rootDir)
    {
        $this->filesystem = new Filesystem();
    }

    /**
     * Valide puis enregistre le logo. Lève \InvalidArgumentException avec un message en français.
     *
     * @return array{path: string, mime: string}
     */
    public function store(UploadedFile $file): array
    {
        if (!$file->isValid()) {
            throw new \InvalidArgumentException('Le logo n’a pas pu être téléversé.');
        }
        $size = (int) $file->getSize();
        if ($size <= 0 || $size > self::MAX_BYTES) {
            throw new \InvalidArgumentException('Logo vide ou trop volumineux (2 Mo maximum).');
        }
        $mime = (string) (new \finfo(\FILEINFO_MIME_TYPE))->file($file->getPathname());
        if (!isset(self::ALLOWED[$mime])) {
            throw new \InvalidArgumentException('Format non accepté. Formats acceptés : PNG, JPEG, WebP.');
        }

        $relative = bin2hex(random_bytes(16)).'.'.self::ALLOWED[$mime];
        $this->filesystem->mkdir($this->rootDir, 0o750);
        $file->move($this->rootDir, $relative);

        return ['path' => $relative, 'mime' => $mime];
    }

    public function absolutePath(string $relative): string
    {
        if (1 !== preg_match('/^[a-f0-9]{32}\.(png|jpg|webp)$/', $relative)) {
            throw new \InvalidArgumentException('Chemin de stockage invalide.');
        }

        return $this->rootDir.'/'.$relative;
    }

    public function exists(string $relative): bool
    {
        return $this->filesystem->exists($this->absolutePath($relative));
    }

    public function delete(?string $relative): void
    {
        if (null === $relative || '' === $relative) {
            return;
        }
        $path = $this->absolutePath($relative);
        if ($this->filesystem->exists($path)) {
            $this->filesystem->remove($path);
        }
    }
}
