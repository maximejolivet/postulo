<?php

declare(strict_types=1);

namespace App\Tests\Support;

use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\NullOutput;
use Symfony\Component\HttpKernel\KernelInterface;

/**
 * Réinitialise la base de test par les migrations versionnées (et non par un schéma généré),
 * pour que les tests exercent exactement le schéma livré.
 */
final class DatabaseReset
{
    public static function reset(KernelInterface $kernel, EntityManagerInterface $entityManager): void
    {
        $entityManager->getConnection()->executeStatement('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');

        $application = new Application($kernel);
        $application->setAutoExit(false);
        $application->run(new ArrayInput([
            'command' => 'doctrine:migrations:migrate',
            '--no-interaction' => true,
        ]), new NullOutput());
    }
}
