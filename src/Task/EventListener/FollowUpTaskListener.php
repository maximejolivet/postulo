<?php

declare(strict_types=1);

namespace App\Task\EventListener;

use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Company\Entity\JobOffer;
use App\Recruitment\Entity\Application;
use App\Shared\Api\Clock;
use App\Task\Entity\Task;
use App\Task\Enum\TaskType;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Event\OnFlushEventArgs;
use Doctrine\ORM\Events;

/**
 * Crée une tâche de suivi à chaque nouvelle offre, candidature, contact ou entreprise, échéance aujourd'hui.
 * Fait dans onFlush pour que la tâche soit écrite dans la même transaction que l'élément créé.
 */
#[AsDoctrineListener(event: Events::onFlush)]
final class FollowUpTaskListener
{
    public function onFlush(OnFlushEventArgs $args): void
    {
        $em = $args->getObjectManager();
        $uow = $em->getUnitOfWork();
        foreach ($uow->getScheduledEntityInsertions() as $entity) {
            $task = $this->taskFor($entity);
            if (null === $task) {
                continue;
            }
            $em->persist($task);
            $uow->computeChangeSet($em->getClassMetadata(Task::class), $task);
        }
    }

    private function taskFor(object $entity): ?Task
    {
        $now = Clock::nowUtc();
        if ($entity instanceof Application) {
            return $this->task($entity->getOwner(), 'Suivre la candidature : '.$entity->getTitle(), $entity->getCompany(), $entity, $now);
        }
        if ($entity instanceof JobOffer) {
            return $this->task($entity->getOwner(), 'Suivre l’offre : '.$entity->getTitle(), $entity->getCompany(), null, $now);
        }
        if ($entity instanceof Contact) {
            return $this->task($entity->getOwner(), 'Suivre le contact : '.$entity->getDisplayName(), $entity->getCompany(), null, $now);
        }
        if ($entity instanceof Company) {
            return $this->task($entity->getOwner(), 'Qualifier l’entreprise : '.$entity->getName(), $entity, null, $now);
        }

        return null;
    }

    private function task(\App\Identity\Entity\User $owner, string $title, ?Company $company, ?Application $application, \DateTimeImmutable $now): Task
    {
        $task = new Task($owner, mb_substr($title, 0, 200), TaskType::Autre, Clock::today($owner), $application, $company, $now);
        $task->markAutomatic();

        return $task;
    }
}
