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
        // Garde-fou : ne jamais vider une base qui n'est pas dédiée aux tests (ex. la base de développement).
        $database = (string) $entityManager->getConnection()->getDatabase();
        if (!str_ends_with($database, '_test')) {
            throw new \RuntimeException(sprintf('Réinitialisation refusée : la base « %s » n\'est pas une base de test.', $database));
        }

        // MariaDB valide implicitement avant chaque DDL : on repart sans transaction ouverte, puis on ferme
        // la connexion pour que DBAL remette son niveau d'imbrication (savepoints) à zéro.
        $connection = $entityManager->getConnection();
        while ($connection->isTransactionActive()) {
            $connection->rollBack();
        }

        $application = new Application($kernel);
        $application->setAutoExit(false);
        // Schéma entier (tables, vues, clés) puis migrations versionnées ; syntaxe MariaDB, sans DROP SCHEMA PostgreSQL.
        foreach (['doctrine:schema:drop' => ['--full-database' => true, '--force' => true], 'doctrine:migrations:migrate' => []] as $command => $options) {
            $exitCode = $application->run(new ArrayInput(['command' => $command, '--no-interaction' => true] + $options), new NullOutput());
            if ($exitCode !== 0) {
                throw new \RuntimeException(sprintf('Réinitialisation de la base de test : la commande « %s » a échoué (code %d).', $command, $exitCode));
            }
        }

        $entityManager->clear();
        $connection->close();
    }
}
