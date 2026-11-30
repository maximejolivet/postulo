<?php

declare(strict_types=1);

namespace App\Document\Service;

use Symfony\Component\Filesystem\Filesystem;
use Symfony\Component\HttpFoundation\File\UploadedFile;

/**
 * Stockage privé des documents (BR-43 à BR-46) : hors public/, nom physique généré, aucune exécution.
 */
final class DocumentStorage
{
    public const MAX_BYTES = 10 * 1024 * 1024;

    /** Type MIME détecté par contenu => extension conservée pour le téléchargement (liste blanche, BR-45). */
    public const ALLOWED = [
        'application/pdf' => 'pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
    ];

    private readonly Filesystem $filesystem;

    public function __construct(private readonly string $rootDir)
    {
        $this->filesystem = new Filesystem();
    }

    /**
     * Valide puis enregistre le fichier. Lève \InvalidArgumentException avec un message en français.
     * @return array{path: string, mime: string, sha256: string, size: int}
     */
    public function store(UploadedFile $file): array
    {
        if (!$file->isValid()) {
            throw new \InvalidArgumentException('Le fichier n’a pas pu être téléversé.');
        }
        $size = (int) $file->getSize();
        if ($size <= 0 || $size > self::MAX_BYTES) {
            throw new \InvalidArgumentException('Fichier vide ou trop volumineux (10 Mo maximum).');
        }
        $mime = (string) (new \finfo(\FILEINFO_MIME_TYPE))->file($file->getPathname());
        if (!isset(self::ALLOWED[$mime])) {
            throw new \InvalidArgumentException('Type de fichier non autorisé. Formats acceptés : PDF, DOCX, PNG, JPEG.');
        }

        $relative = bin2hex(random_bytes(16)).'.'.self::ALLOWED[$mime];
        $directory = $this->rootDir;
        $this->filesystem->mkdir($directory, 0o750);
        $file->move($directory, $relative);

        return ['path' => $relative, 'mime' => $mime, 'sha256' => hash_file('sha256', $directory.'/'.$relative) ?: '', 'size' => $size];
    }

    public function absolutePath(string $relative): string
    {
        if (1 !== preg_match('/^[a-f0-9]{32}\.(pdf|docx|png|jpg)$/', $relative)) {
            throw new \InvalidArgumentException('Chemin de stockage invalide.');
        }

        return $this->rootDir.'/'.$relative;
    }

    public function exists(string $relative): bool
    {
        return $this->filesystem->exists($this->absolutePath($relative));
    }

    public function delete(string $relative): void
    {
        $path = $this->absolutePath($relative);
        if ($this->filesystem->exists($path)) {
            $this->filesystem->remove($path);
        }
    }
}
