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
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use App\Shared\Api\Scalar;

/** Réinitialisation du mot de passe d'un compte existant. Le mot de passe n'est jamais affiché ni journalisé. */
#[AsCommand(name: 'app:user:password', description: 'Réinitialise le mot de passe d\'un compte existant.')]
final class ResetPasswordCommand extends Command
{
    private const MIN_PASSWORD_LENGTH = 12;

    public function __construct(
        private readonly UserRepository $users,
        private readonly EntityManagerInterface $entityManager,
        private readonly UserPasswordHasherInterface $passwordHasher,
    ) {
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

        $password = Scalar::string($io->askHidden('Nouveau mot de passe (12 caractères minimum, saisie masquée)'));
        if (mb_strlen($password) < self::MIN_PASSWORD_LENGTH) {
            $io->error(sprintf('Le mot de passe doit contenir au moins %d caractères.', self::MIN_PASSWORD_LENGTH));

            return Command::FAILURE;
        }

        $user->setPassword($this->passwordHasher->hashPassword($user, $password));
        $this->entityManager->flush();

        $io->success('Mot de passe réinitialisé.');

        return Command::SUCCESS;
    }
}
