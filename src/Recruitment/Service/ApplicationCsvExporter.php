<?php

declare(strict_types=1);

namespace App\Recruitment\Service;

use App\Recruitment\Entity\Application;

/**
 * Export CSV des candidatures (BR-50) : UTF-8 avec BOM, séparateur « ; », en-têtes en français.
 * Les cellules commençant par un caractère de formule sont neutralisées (injection CSV).
 */
final class ApplicationCsvExporter
{
    public const HEADERS = ['Intitulé', 'Entreprise', 'Client final', 'Offre', 'Étape', 'Statut', 'Origine', 'Canal', 'Mode de recrutement', 'Priorité', 'Date d’envoi', 'Archivée', 'Créée le'];

    /**
     * @param list<Application> $applications
     */
    public function export(array $applications): string
    {
        $lines = [self::line(self::HEADERS)];
        foreach ($applications as $application) {
            $lines[] = self::line([
                $application->getTitle(),
                $application->getCompany()->getName(),
                $application->getEndClientCompany()?->getName() ?? '',
                $application->getJobOffer()?->getTitle() ?? '',
                $application->getStage()->getLabel(),
                $application->isArchived() ? 'Archivée' : ($application->isClosed() ? 'Clôturée' : 'Active'),
                $application->getOrigin()->value,
                $application->getChannel()->value,
                $application->getRecruitmentMode()->value,
                $application->getPriority()->value,
                $application->getSentOn()?->format('Y-m-d') ?? '',
                $application->isArchived() ? 'oui' : 'non',
                $application->getCreatedAt()->format('Y-m-d H:i'),
            ]);
        }

        return "\xEF\xBB\xBF".implode("\r\n", $lines)."\r\n";
    }

    /**
     * @param list<string> $cells
     */
    private static function line(array $cells): string
    {
        return implode(';', array_map(static fn (string $cell): string => '"'.str_replace('"', '""', self::neutralize($cell)).'"', $cells));
    }

    private static function neutralize(string $value): string
    {
        return '' !== $value && \in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true) ? "'".$value : $value;
    }
}
