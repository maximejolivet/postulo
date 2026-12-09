<?php

declare(strict_types=1);

namespace App\Company\Service;

use App\Company\Entity\Company;
use App\Company\Enum\CompanyType;
use App\Company\Repository\CompanyRepository;
use App\Identity\Entity\User;
use App\Shared\Api\DomainRuleViolation;
use App\Shared\Import\CsvParser;
use App\Shared\Import\CsvRow;
use App\Shared\Import\ImportReport;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Validator\ValidatorInterface;

/**
 * Import CSV des entreprises (UC-02).
 *
 * - Une ligne invalide est signalée sans bloquer les autres.
 * - Un nom déjà présent (entreprises existantes de l'utilisateur ou ligne précédente, sans tenir compte de la casse)
 *   est ignoré et signalé comme doublon potentiel.
 * - Les lignes valides sont enregistrées en une seule transaction. En simulation, rien n'est écrit.
 */
final class CompanyCsvImporter
{
    /** Colonnes reconnues : champ => libellé d'en-tête attendu. */
    public const COLUMNS = [
        'name' => 'Nom',
        'type' => 'Type',
        'website' => 'Site web',
        'sector' => 'Secteur',
        'city' => 'Ville',
        'country' => 'Pays',
        'notes' => 'Notes',
    ];

    private const REQUIRED = ['name', 'type'];

    public function __construct(
        private readonly CsvParser $parser,
        private readonly CompanyRepository $companies,
        private readonly EntityManagerInterface $entityManager,
        private readonly ValidatorInterface $validator,
    ) {
    }

    public function import(User $owner, string $content, bool $dryRun): ImportReport
    {
        $table = $this->parser->parse($content);
        $columns = $this->mapColumns($table->headers);

        $used = array_values($columns);
        $ignored = [];
        foreach ($table->headers as $index => $header) {
            if ('' !== $header && !\in_array($index, $used, true)) {
                $ignored[] = $header;
            }
        }

        $report = new ImportReport($dryRun, \count($table->rows), $ignored);

        $known = [];
        foreach ($this->companies->findAllForOwner($owner) as $company) {
            $known[mb_strtolower($company->getName())] = true;
        }

        $types = [];
        foreach (CompanyType::cases() as $case) {
            $types[mb_strtolower($case->value)] = $case;
        }

        foreach ($table->rows as $row) {
            try {
                $data = $this->rowData($row, $columns, \count($table->headers), $types);
            } catch (DomainRuleViolation $exception) {
                $report->recordError($row->number, $exception->getMessage());
                continue;
            }

            $key = mb_strtolower($data['name']);
            if (isset($known[$key])) {
                $report->recordDuplicate($row->number, $data['name']);
                continue;
            }
            $known[$key] = true;

            if (!$dryRun) {
                $company = new Company($owner, $data['name'], $data['type']);
                $company->update($data['name'], $data['type'], $data['website'], $data['sector'], $data['city'], $data['country'], $data['notes']);
                $this->entityManager->persist($company);
            }
            $report->recordCreated();
        }

        if (!$dryRun) {
            $this->entityManager->flush();
        }

        return $report;
    }

    /**
     * @param list<string> $headers
     * @return array<string, int> champ => index de colonne
     */
    private function mapColumns(array $headers): array
    {
        $fieldByLabel = array_flip(array_map(static fn (string $label): string => mb_strtolower($label), self::COLUMNS));

        $columns = [];
        foreach ($headers as $index => $header) {
            $field = $fieldByLabel[mb_strtolower($header)] ?? null;
            if (null === $field) {
                continue;
            }
            if (isset($columns[$field])) {
                throw new DomainRuleViolation(sprintf('La colonne « %s » apparaît deux fois.', self::COLUMNS[$field]));
            }
            $columns[$field] = $index;
        }

        $missing = array_diff(self::REQUIRED, array_keys($columns));
        if ([] !== $missing) {
            throw new DomainRuleViolation('Colonne obligatoire absente : '.implode(', ', array_map(static fn (string $field): string => self::COLUMNS[$field], $missing)).'.');
        }

        return $columns;
    }

    /**
     * @param array<string, int> $columns
     * @param array<string, CompanyType> $types
     * @return array{name: string, type: CompanyType, website: ?string, sector: ?string, city: ?string, country: ?string, notes: ?string}
     */
    private function rowData(CsvRow $row, array $columns, int $headerCount, array $types): array
    {
        if (\count($row->cells) !== $headerCount) {
            throw new DomainRuleViolation(sprintf('%d colonnes attendues, %d trouvées.', $headerCount, \count($row->cells)));
        }

        $text = static function (string $field) use ($row, $columns): ?string {
            if (!isset($columns[$field])) {
                return null;
            }
            $value = $row->cells[$columns[$field]];

            return '' === $value ? null : $value;
        };

        $values = [];
        foreach (['name', 'website', 'sector', 'city', 'country', 'notes'] as $field) {
            $values[$field] = $text($field);
        }

        $violations = $this->validator->validate($values, $this->constraints());
        if (\count($violations) > 0) {
            $violation = $violations->get(0);
            $field = trim((string) $violation->getPropertyPath(), '[]');
            throw new DomainRuleViolation(sprintf('%s : %s', self::COLUMNS[$field] ?? 'Ligne', $violation->getMessage()));
        }

        $typeLabel = $text('type') ?? '';
        if ('' === $typeLabel) {
            throw new DomainRuleViolation('Type : le type est obligatoire.');
        }
        $type = $types[mb_strtolower($typeLabel)] ?? throw new DomainRuleViolation(sprintf(
            'Type : valeur inconnue « %s » (attendu : %s).',
            $typeLabel,
            implode(', ', array_map(static fn (CompanyType $case): string => $case->value, CompanyType::cases())),
        ));

        return [
            'name' => (string) $values['name'],
            'type' => $type,
            'website' => $values['website'],
            'sector' => $values['sector'],
            'city' => $values['city'],
            'country' => $values['country'],
            'notes' => $values['notes'],
        ];
    }

    private function constraints(): Assert\Collection
    {
        return new Assert\Collection(
            fields: [
                'name' => [new Assert\NotBlank(message: 'le nom est obligatoire.'), new Assert\Length(max: 200, maxMessage: '200 caractères maximum.')],
                'website' => [new Assert\Length(max: 2048), new Assert\Url(requireTld: true, message: 'URL invalide.')],
                'sector' => [new Assert\Length(max: 120)],
                'city' => [new Assert\Length(max: 120)],
                'country' => [new Assert\Length(max: 120)],
                'notes' => [new Assert\Length(max: 20000)],
            ],
            allowExtraFields: false,
            allowMissingFields: false,
        );
    }
}
