<?php

declare(strict_types=1);

namespace App\Identity\Command;

use App\Identity\Repository\UserRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use App\Shared\Api\Scalar;

/** Donne le rôle administrateur à un compte existant (amorçage du back office). */
#[AsCommand(name: 'app:user:promote', description: 'Donne le rôle administrateur à un compte existant.')]
final class PromoteUserCommand extends Command
{
    public function __construct(private readonly UserRepository $users, private readonly EntityManagerInterface $entityManager)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('email', InputArgument::REQUIRED, 'Adresse email du compte');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $user = $this->users->findOneByEmail(Scalar::string($input->getArgument('email')));
        if (null === $user) {
            $io->error('Compte introuvable.');

            return Command::FAILURE;
        }
        $user->grantAdmin();
        $this->entityManager->flush();
        $io->success('Rôle administrateur accordé.');

        return Command::SUCCESS;
    }
}
