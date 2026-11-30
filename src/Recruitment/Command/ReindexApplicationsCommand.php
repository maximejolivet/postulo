<?php

declare(strict_types=1);

namespace App\Recruitment\Command;

use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Search\ApplicationIndexer;
use App\Recruitment\Search\ApplicationSearchIndex;
use App\Recruitment\Search\SearchUnavailable;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/** Reconstruit l'index de recherche à partir de PostgreSQL (BR-63, BR-65, US-129). */
#[AsCommand(name: 'app:search:reindex', description: 'Reconstruit l\'index de recherche des candidatures à partir de la base.')]
final class ReindexApplicationsCommand extends Command
{
    public function __construct(
        private readonly ApplicationRepository $applications,
        private readonly ApplicationIndexer $indexer,
        private readonly ApplicationSearchIndex $index,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        try {
            $this->index->ensureIndex();
        } catch (SearchUnavailable) {
            $io->error('Elasticsearch est indisponible.');

            return Command::FAILURE;
        }

        $count = 0;
        foreach ($this->applications->findAllForIndexing() as $application) {
            $this->indexer->reindex($application);
            ++$count;
        }
        $io->success(sprintf('%d candidature(s) indexée(s).', $count));

        return Command::SUCCESS;
    }
}
