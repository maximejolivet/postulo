<?php

declare(strict_types=1);

namespace App\Recruitment\Command;

use App\Company\Repository\CompanyRepository;
use App\Company\Search\CompanyIndexer;
use App\Company\Search\CompanySearchIndex;
use App\Company\Search\ContactSearchIndex;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Search\ApplicationIndexer;
use App\Recruitment\Search\ApplicationSearchIndex;
use App\Shared\Search\SearchUnavailable;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/** Reconstruit les index de recherche à partir de MariaDB (BR-63, BR-65, US-129, UC-22). */
#[AsCommand(name: 'app:search:reindex', description: 'Reconstruit les index de recherche (candidatures, entreprises, contacts) à partir de la base.')]
final class ReindexApplicationsCommand extends Command
{
    public function __construct(
        private readonly ApplicationRepository $applications,
        private readonly ApplicationIndexer $indexer,
        private readonly ApplicationSearchIndex $index,
        private readonly CompanyRepository $companies,
        private readonly CompanyIndexer $companyIndexer,
        private readonly CompanySearchIndex $companyIndex,
        private readonly ContactSearchIndex $contactIndex,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        try {
            $this->index->ensureIndex();
            $this->companyIndex->ensureIndex();
            $this->contactIndex->ensureIndex();
        } catch (SearchUnavailable) {
            $io->error('Elasticsearch est indisponible.');

            return Command::FAILURE;
        }

        $count = 0;
        foreach ($this->applications->findAllForIndexing() as $application) {
            $this->indexer->reindex($application);
            ++$count;
        }

        // Réindexer une entreprise réindexe aussi ses contacts (CompanyIndexer::reindex).
        $companyCount = 0;
        foreach ($this->companies->findBy([], ['id' => 'ASC']) as $company) {
            $this->companyIndexer->reindex($company);
            ++$companyCount;
        }

        $io->success(sprintf('%d candidature(s), %d entreprise(s) et leurs contacts indexés.', $count, $companyCount));

        return Command::SUCCESS;
    }
}
