<?php

declare(strict_types=1);

namespace App\Shared\Persistence;

/** Typage des résultats Doctrine (getResult() renvoie mixed) avec vérification réelle à l'exécution. */
final class QueryResults
{
    /**
     * @template T of object
     * @param class-string<T> $class
     * @return list<T>
     */
    public static function entities(mixed $rows, string $class): array
    {
        if (!\is_array($rows)) {
            throw new \UnexpectedValueException('Résultat de requête inattendu : tableau attendu.');
        }

        $entities = [];
        foreach ($rows as $row) {
            if (!$row instanceof $class) {
                throw new \UnexpectedValueException(sprintf('Résultat de requête inattendu : %s attendu.', $class));
            }
            $entities[] = $row;
        }

        return $entities;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function arrays(mixed $rows): array
    {
        if (!\is_array($rows)) {
            throw new \UnexpectedValueException('Résultat de requête inattendu : tableau attendu.');
        }

        $arrays = [];
        foreach ($rows as $row) {
            if (!\is_array($row)) {
                throw new \UnexpectedValueException('Résultat de requête inattendu : ligne tableau attendue.');
            }
            /** @var array<string, mixed> $row */
            $arrays[] = $row;
        }

        return $arrays;
    }
}
