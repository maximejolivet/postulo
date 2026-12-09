<?php

declare(strict_types=1);

namespace App\Company\Search;

use App\Company\Entity\Contact;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsEntityListener;
use Doctrine\ORM\Events;

/** Maintient l'index des contacts à chaque écriture ORM (UC-22). */
#[AsEntityListener(event: Events::postPersist, method: 'postPersist', entity: Contact::class)]
#[AsEntityListener(event: Events::postUpdate, method: 'postUpdate', entity: Contact::class)]
#[AsEntityListener(event: Events::postRemove, method: 'postRemove', entity: Contact::class)]
final class ContactIndexListener
{
    public function __construct(private readonly ContactIndexer $indexer)
    {
    }

    public function postPersist(Contact $contact): void
    {
        $this->indexer->reindex($contact);
    }

    public function postUpdate(Contact $contact): void
    {
        $this->indexer->reindex($contact);
    }

    public function postRemove(Contact $contact): void
    {
        $this->indexer->remove($contact);
    }
}
