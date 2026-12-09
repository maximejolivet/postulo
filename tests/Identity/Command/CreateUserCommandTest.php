<?php

declare(strict_types=1);

namespace App\Tests\Identity\Command;

use App\Identity\Entity\User;
use App\Tests\Support\DatabaseReset;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Console\Tester\CommandTester;

/** Création de compte par commande : pas d'inscription publique (BR-02). */
final class CreateUserCommandTest extends KernelTestCase
{
    private EntityManagerInterface $entityManager;

    protected function setUp(): void
    {
        self::bootKernel();
        $this->entityManager = static::getContainer()->get(EntityManagerInterface::class);
        DatabaseReset::reset(static::$kernel ?? static::bootKernel(), $this->entityManager);
    }

    protected function tearDown(): void
    {
        $this->entityManager->close();
        parent::tearDown();
    }

    public function testCreatesUserWithHashedPassword(): void
    {
        $tester = $this->runCommand('Nouvelle@Personne.test', 'Grace Hopper', 'mot-de-passe-de-test-long');

        self::assertSame(0, $tester->getStatusCode());
        $user = $this->entityManager->getRepository(User::class)->findOneBy(['email' => 'nouvelle@personne.test']);
        self::assertNotNull($user);
        self::assertNotSame('mot-de-passe-de-test-long', $user->getPassword());
        self::assertStringNotContainsString('mot-de-passe-de-test-long', $tester->getDisplay());
    }

    public function testRefusesShortPassword(): void
    {
        $tester = $this->runCommand('court@example.test', 'Court', 'trop-court');

        self::assertSame(1, $tester->getStatusCode());
        self::assertSame(0, $this->entityManager->getRepository(User::class)->count([]));
    }

    public function testRefusesDuplicateEmail(): void
    {
        $this->runCommand('doublon@example.test', 'Premier', 'mot-de-passe-de-test-long');
        $tester = $this->runCommand('DOUBLON@example.test', 'Second', 'mot-de-passe-de-test-long');

        self::assertSame(1, $tester->getStatusCode());
        self::assertSame(1, $this->entityManager->getRepository(User::class)->count([]));
    }

    private function runCommand(string $email, string $name, string $password): CommandTester
    {
        $application = new Application(static::$kernel ?? static::bootKernel());
        $command = $application->find('app:user:create');
        $tester = new CommandTester($command);
        $tester->setInputs([$password]);
        $tester->execute(['email' => $email, 'name' => $name]);

        return $tester;
    }
}
