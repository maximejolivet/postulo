<?php

declare(strict_types=1);

namespace App\Identity\Command;

use App\Identity\Entity\User;
use App\Identity\Repository\UserRepository;
use App\Recruitment\Service\PipelineStageSeeder;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Validator\Constraints\Email;
use Symfony\Component\Validator\Validator\ValidatorInterface;
use App\Shared\Api\Scalar;

/** Création d'un compte : pas d'inscription publique (BR-02). Le mot de passe n'est jamais affiché ni journalisé. */
#[AsCommand(name: 'app:user:create', description: 'Crée un compte utilisateur (pas d\'inscription publique).')]
final class CreateUserCommand extends Command
{
    private const MIN_PASSWORD_LENGTH = 12;

    public function __construct(
        private readonly UserRepository $users,
        private readonly EntityManagerInterface $entityManager,
        private readonly UserPasswordHasherInterface $passwordHasher,
        private readonly ValidatorInterface $validator,
        private readonly PipelineStageSeeder $pipelineStageSeeder,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addArgument('email', InputArgument::REQUIRED, 'Adresse email du compte')
            ->addArgument('name', InputArgument::REQUIRED, 'Nom affiché');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $email = Scalar::string($input->getArgument('email'));
        $name = trim(Scalar::string($input->getArgument('name')));

        $violations = $this->validator->validate($email, [new Email(mode: Email::VALIDATION_MODE_HTML5)]);
        if (\count($violations) > 0) {
            $io->error('Adresse email invalide.');

            return Command::FAILURE;
        }
        if ('' === $name || mb_strlen($name) > 120) {
            $io->error('Le nom doit contenir entre 1 et 120 caractères.');

            return Command::FAILURE;
        }
        if (null !== $this->users->findOneByEmail($email)) {
            $io->error('Un compte existe déjà pour cette adresse.');

            return Command::FAILURE;
        }

        $password = Scalar::string($io->askHidden('Mot de passe (12 caractères minimum, saisie masquée)'));
        if (mb_strlen($password) < self::MIN_PASSWORD_LENGTH) {
            $io->error(sprintf('Le mot de passe doit contenir au moins %d caractères.', self::MIN_PASSWORD_LENGTH));

            return Command::FAILURE;
        }

        $user = new User($email, $name);
        $user->setPassword($this->passwordHasher->hashPassword($user, $password));
        $this->entityManager->persist($user);
        $this->entityManager->flush();
        $this->pipelineStageSeeder->seedDefaults($user);

        $io->success('Compte créé.');

        return Command::SUCCESS;
    }
}
