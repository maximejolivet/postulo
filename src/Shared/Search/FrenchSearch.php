<?php

declare(strict_types=1);

namespace App\Shared\Search;

/** Analyseur français commun à tous les index : élisions, mots vides, racinisation, repli des accents (BR-67). */
final class FrenchSearch
{
    public const ANALYZER = 'francais_recherche';

    /**
     * @return array<string, mixed>
     */
    public static function settings(): array
    {
        return [
            'analysis' => [
                'filter' => [
                    'french_elision' => [
                        'type' => 'elision',
                        'articles_case' => true,
                        'articles' => ['l', 'm', 't', 'qu', 'n', 's', 'j', 'd', 'c', 'jusqu', 'quoiqu', 'lorsqu', 'puisqu'],
                    ],
                    'french_stop' => ['type' => 'stop', 'stopwords' => '_french_'],
                    'french_stemmer' => ['type' => 'stemmer', 'language' => 'light_french'],
                ],
                'analyzer' => [
                    self::ANALYZER => [
                        'tokenizer' => 'standard',
                        'filter' => ['french_elision', 'lowercase', 'french_stop', 'french_stemmer', 'asciifolding'],
                    ],
                ],
            ],
        ];
    }

    /** Champ texte analysé en français. */
    public static function text(): array
    {
        return ['type' => 'text', 'analyzer' => self::ANALYZER];
    }
}
