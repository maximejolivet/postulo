<?php

declare(strict_types=1);

namespace App\Identity\Service;

use App\Activity\Entity\Activity;
use App\Document\Entity\Document;
use App\Document\Repository\DocumentRepository;
use App\Document\Service\DocumentStorage;
use App\Identity\Entity\User;
use App\Interview\Entity\Interview;
use App\Interview\Entity\TechnicalTest;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\CompensationOffer;
use App\Recruitment\Entity\PipelineStage;
use App\Recruitment\Entity\StageHistory;
use App\Shared\Api\Clock;
use App\Task\Entity\Task;
use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Company\Entity\JobOffer;
use Doctrine\ORM\EntityManagerInterface;
use App\Shared\Persistence\QueryResults;

/**
 * Export et suppression des données d'un compte (UC-19, CLAUDE.md « Sécurité »).
 * La suppression est explicite et ordonnée : les contraintes RESTRICT sont levées avant le compte.
 */
final class AccountService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly DocumentRepository $documents,
        private readonly DocumentStorage $storage,
        private readonly \App\Company\Service\CompanyLogoStorage $logos,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function export(User $user): array
    {
        $applications = $this->entities(Application::class, ['owner' => $user], ['id' => 'ASC']);

        return [
            'exportedAt' => Clock::nowUtc()->format(\DATE_ATOM),
            'account' => ['email' => $user->getEmail(), 'displayName' => $user->getDisplayName(), 'timezone' => $user->getTimezone()],
            'companies' => array_map(static fn (Company $c): array => ['name' => $c->getName(), 'type' => $c->getType()->value, 'website' => $c->getWebsite(), 'city' => $c->getCity(), 'notes' => $c->getNotes()], $this->entities(Company::class, ['owner' => $user])),
            'contacts' => array_map(static fn (Contact $c): array => ['lastName' => $c->getLastName(), 'firstName' => $c->getFirstName(), 'email' => $c->getEmail(), 'phone' => $c->getPhone(), 'notes' => $c->getNotes()], $this->entities(Contact::class, ['owner' => $user])),
            'offers' => array_map(static fn (JobOffer $o): array => ['title' => $o->getTitle(), 'sourceUrl' => $o->getSourceUrl(), 'description' => $o->getDescription(), 'announcedSalaryMin' => $o->getAnnouncedSalaryMin(), 'announcedSalaryMax' => $o->getAnnouncedSalaryMax()], $this->entities(JobOffer::class, ['owner' => $user])),
            'applications' => array_map(fn (Application $a): array => [
                'title' => $a->getTitle(),
                'company' => $a->getCompany()->getName(),
                'stage' => $a->getStage()->getLabel(),
                'origin' => $a->getOrigin()->value,
                'channel' => $a->getChannel()->value,
                'sentOn' => $a->getSentOn()?->format('Y-m-d'),
                'closingReason' => $a->getClosingReason()?->value,
                'archived' => $a->isArchived(),
                'notes' => $a->getNotes(),
                'history' => array_map(static fn (StageHistory $h): array => ['to' => $h->getToStage()->getLabel(), 'changedAt' => $h->getChangedAt()->format(\DATE_ATOM)], $this->entities(StageHistory::class, ['application' => $a], ['changedAt' => 'ASC'])),
                'activities' => array_map(static fn (Activity $act): array => ['type' => $act->getType()->value, 'occurredAt' => $act->getOccurredAt()->format(\DATE_ATOM), 'content' => $act->getContent()], $this->entities(Activity::class, ['application' => $a], ['occurredAt' => 'ASC'])),
                'tasks' => array_map(static fn (Task $t): array => ['title' => $t->getTitle(), 'dueOn' => $t->getDueOn()->format('Y-m-d'), 'status' => $t->getStatus()->value], $this->entities(Task::class, ['application' => $a])),
                'interviews' => array_map(static fn (Interview $i): array => ['type' => $i->getType()->value, 'startsAt' => $i->getStartsAt()->format(\DATE_ATOM), 'report' => $i->getReport()], $this->entities(Interview::class, ['application' => $a])),
                'technicalTests' => array_map(static fn (TechnicalTest $t): array => ['platform' => $t->getPlatform(), 'status' => $t->getStatus()->value, 'result' => $t->getResult()->value], $this->entities(TechnicalTest::class, ['application' => $a])),
                'compensationOffers' => array_map(static fn (CompensationOffer $c): array => ['status' => $c->getStatus()->value, 'fixedSalaryAnnual' => $c->getFixedSalaryAnnual(), 'currency' => $c->getCurrency(), 'receivedOn' => $c->getReceivedOn()?->format('Y-m-d')], $this->entities(CompensationOffer::class, ['application' => $a])),
            ], $applications),
            'documents' => array_map(static fn (Document $d): array => ['label' => $d->getLabel(), 'type' => $d->getType()->value, 'originalName' => $d->getOriginalName(), 'sizeBytes' => $d->getSizeBytes(), 'uploadedAt' => $d->getUploadedAt()->format(\DATE_ATOM)], $this->documents->findAllForOwner($user)),
        ];
    }

    /**
     * @template T of object
     * @param class-string<T> $class
     * @param array<string, mixed> $criteria
     * @param array<string, 'ASC'|'DESC'>|null $orderBy
     * @return list<T>
     */
    private function entities(string $class, array $criteria, ?array $orderBy = null): array
    {
        return QueryResults::entities($this->entityManager->getRepository($class)->findBy($criteria, $orderBy), $class);
    }

    /** Supprime le compte et toutes ses données, fichiers compris. Irréversible. */
    public function delete(User $user): void
    {
        $em = $this->entityManager;
        $paths = array_map(static fn (Document $d): string => $d->getStoragePath(), $this->documents->findAllForOwner($user));
        $logos = array_values(array_filter(array_map(static fn (Company $c): ?string => $c->getLogoPath(), $this->entityManager->getRepository(Company::class)->findBy(['owner' => $user]))));

        $em->wrapInTransaction(function () use ($em, $user): void {
            $params = ['owner' => $user];
            $em->createQuery('DELETE FROM '.StageHistory::class.' h WHERE h.changedBy = :owner')->setParameter('owner', $user)->execute();
            foreach ([Activity::class, Task::class, Interview::class, TechnicalTest::class, CompensationOffer::class, Document::class, Application::class, PipelineStage::class, JobOffer::class, Contact::class, Company::class] as $class) {
                $em->createQuery("DELETE FROM {$class} e WHERE e.owner = :owner")->setParameters($params)->execute();
            }
            $em->remove($user);
            $em->flush();
        });

        foreach ($paths as $path) {
            $this->storage->delete($path);
        }
        foreach ($logos as $logo) {
            $this->logos->delete($logo);
        }
    }
}
