<?php

declare(strict_types=1);

namespace App\Recruitment\Command;

use App\Identity\Repository\UserRepository;
use App\Recruitment\Service\PipelineStageSeeder;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/** Ajoute le pipeline initial aux comptes qui n'en ont pas (idempotent). */
#[AsCommand(name: 'app:pipeline:seed', description: 'Crée le pipeline initial pour les comptes qui n\'en ont pas.')]
final class SeedPipelineCommand extends Command
{
    public function __construct(
        private readonly UserRepository $users,
        private readonly PipelineStageSeeder $seeder,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $count = 0;
        foreach ($this->users->findAll() as $user) {
            $this->seeder->seedDefaults($user);
            ++$count;
        }
        $io->success(sprintf('Pipeline vérifié pour %d compte(s).', $count));

        return Command::SUCCESS;
    }
}
