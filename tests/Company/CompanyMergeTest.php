<?php

declare(strict_types=1);

namespace App\Tests\Company;

use App\Company\Controller\CompanyMergeController;
use App\Shared\Api\Scalar;
use App\Tests\Support\ApiTestCase;
use App\Tests\Support\Json;

/** Doublons probables d'entreprises, fusion sans perte, compteurs de relations (BR-05). */
final class CompanyMergeTest extends ApiTestCase
{
    public function testNormalizedNamesMatchAcrossLegalSuffixesAndAccents(): void
    {
        self::assertSame(CompanyMergeController::key('Acme SAS'), CompanyMergeController::key('  ACME '));
        self::assertSame(CompanyMergeController::key('Société Générale'), CompanyMergeController::key('Societe Generale'));
        self::assertNotSame(CompanyMergeController::key('Acme'), CompanyMergeController::key('Acme Consulting'));
    }

    public function testDuplicatesAreListedAndMergeMovesEverythingToTheKeptCompany(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        // La candidature crée l'entreprise « Acme SAS » : c'est elle que l'on fusionne dans « Acme ».
        $application = $this->createApplication('Dev', 'À contacter', null, 'Acme SAS');
        $drop = Scalar::string(Json::arr($application['company'])['id']);
        $keep = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Acme', 'type' => 'ESN'])['data']['id']);
        $this->api('POST', '/api/contacts', ['lastName' => 'Martin', 'companyId' => $drop]);

        $groups = Json::arr($this->api('GET', '/api/companies/duplicates')['data']);
        self::assertCount(1, $groups);
        self::assertCount(2, Json::arr(Json::arr($groups[0])['companies']));

        self::assertSame(200, $this->api('POST', '/api/companies/merge', ['keepId' => $keep, 'dropId' => $drop])['status']);
        self::assertSame(404, $this->api('GET', '/api/companies/'.$drop)['status'], 'l’entreprise fusionnée n’existe plus');

        $moved = Json::arr($this->api('GET', '/api/applications/'.Scalar::string($application['id']))['data']);
        self::assertSame($keep, Scalar::string(Json::arr($moved['company'])['id']), 'la candidature suit l’entreprise conservée');

        $relations = Json::arr(Json::arr($this->api('GET', '/api/companies/'.$keep)['data'])['relations']);
        self::assertCount(1, Json::arr($relations['applications']));
        self::assertCount(1, Json::arr($relations['contacts']));
        self::assertSame((string) $application['id'], (string) Json::arr(Json::arr($relations['applications'])[0])['id']);
    }

    public function testActivitiesAndTasksAttachedToCompanyMoveToTheKeptCompany(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $owner = $this->userByEmail('ada@example.test');
        $keep = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Gamma', 'type' => 'ESN'])['data']['id']);
        $drop = Scalar::string($this->api('POST', '/api/companies', ['name' => 'GAMMA SARL', 'type' => 'ESN'])['data']['id']);

        // Le client de test redémarre le noyau à chaque requête : on prend l'EntityManager courant.
        $em = static::getContainer()->get(\Doctrine\ORM\EntityManagerInterface::class);
        $owner = $em->find(\App\Identity\Entity\User::class, $owner->getId());
        $dropEntity = $em->find(\App\Company\Entity\Company::class, $drop);
        $now = new \DateTimeImmutable('2026-12-09 10:00:00', new \DateTimeZone('UTC'));
        $em->persist(new \App\Activity\Entity\Activity($owner, null, $dropEntity, \App\Activity\Enum\ActivityType::from('appel'), $now, 'Premier contact', $now));
        $em->persist(new \App\Task\Entity\Task($owner, 'Relancer', \App\Task\Enum\TaskType::Relance, $now, null, $dropEntity, $now));
        $em->flush();

        self::assertSame(200, $this->api('POST', '/api/companies/merge', ['keepId' => $keep, 'dropId' => $drop])['status']);

        $em->clear();
        $keepEntity = $em->find(\App\Company\Entity\Company::class, $keep);
        self::assertSame(1, $em->getRepository(\App\Activity\Entity\Activity::class)->count(['company' => $keepEntity]));
        // Les tâches de suivi automatiques (une par entreprise créée) s'ajoutent : on vérifie la tâche déplacée.
        self::assertSame(1, $em->getRepository(\App\Task\Entity\Task::class)->count(['company' => $keepEntity, 'title' => 'Relancer']));
        self::assertNull($em->getRepository(\App\Activity\Entity\Activity::class)->findOneBy(['company' => $drop]));
    }

    public function testCannotMergeAnotherUsersCompanyOrItself(): void
    {
        $this->loginAs($this->createUser('ada@example.test'));
        $mine = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Initech', 'type' => 'Éditeur'])['data']['id']);
        $this->loginAs($this->createUser('bob@example.test'));
        $theirs = Scalar::string($this->api('POST', '/api/companies', ['name' => 'Initech', 'type' => 'Éditeur'])['data']['id']);

        self::assertSame(404, $this->api('POST', '/api/companies/merge', ['keepId' => $mine, 'dropId' => $theirs])['status']);
        self::assertSame(422, $this->api('POST', '/api/companies/merge', ['keepId' => $theirs, 'dropId' => $theirs])['status']);
    }
}
