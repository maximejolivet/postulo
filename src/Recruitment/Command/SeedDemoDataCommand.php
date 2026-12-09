<?php

declare(strict_types=1);

namespace App\Recruitment\Command;

use App\Activity\Entity\Activity;
use App\Activity\Enum\ActivityType;
use App\Company\Entity\Company;
use App\Company\Entity\Contact;
use App\Company\Entity\JobOffer;
use App\Company\Enum\CompanyType;
use App\Identity\Repository\UserRepository;
use App\Identity\Entity\User;
use App\Interview\Entity\Interview;
use App\Interview\Entity\TechnicalTest;
use App\Interview\Enum\InterviewStatus;
use App\Interview\Enum\InterviewType;
use App\Interview\Enum\TestResult;
use App\Interview\Enum\TestStatus;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\CompensationOffer;
use App\Recruitment\Entity\PipelineStage;
use App\Recruitment\Enum\Channel;
use App\Recruitment\Enum\ClosingReason;
use App\Recruitment\Enum\CompensationStatus;
use App\Recruitment\Enum\EmployeeCategory;
use App\Recruitment\Enum\Origin;
use App\Recruitment\Enum\Priority;
use App\Recruitment\Enum\RecruitmentMode;
use App\Recruitment\Enum\StageCategory;
use App\Recruitment\Repository\ApplicationRepository;
use App\Recruitment\Repository\PipelineStageRepository;
use App\Recruitment\Search\ApplicationIndexer;
use App\Recruitment\Service\ApplicationPipeline;
use App\Recruitment\Service\PipelineStageSeeder;
use App\Task\Entity\Task;
use App\Task\Enum\TaskType;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use App\Shared\Api\Scalar;

/**
 * Ajoute un jeu de données de démonstration FICTIF à un compte (entreprises, contacts, offres,
 * candidatures à différents stades, activités, relances, entretiens, tests, propositions).
 * Ne supprime rien. Refuse l'exécution en production. Graine fixe : résultats reproductibles.
 */
#[AsCommand(name: 'app:demo:seed', description: 'Ajoute des données de démonstration fictives à un compte (sans rien supprimer).')]
final class SeedDemoDataCommand extends Command
{
    private const TZ = 'UTC';

    public function __construct(
        private readonly UserRepository $users,
        private readonly PipelineStageRepository $stages,
        private readonly PipelineStageSeeder $stageSeeder,
        private readonly ApplicationPipeline $pipeline,
        private readonly ApplicationIndexer $indexer,
        private readonly ApplicationRepository $applications,
        private readonly EntityManagerInterface $entityManager,
        #[Autowire('%kernel.environment%')]
        private readonly string $appEnv,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('email', InputArgument::REQUIRED, 'Adresse du compte qui recevra les données.');
        $this->addOption('force', null, InputOption::VALUE_NONE, 'Ajoute le jeu même si le compte contient déjà des candidatures (doublons possibles).');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        if ('prod' === $this->appEnv) {
            $io->error('Commande refusée en production.');

            return Command::FAILURE;
        }

        $user = $this->users->findOneByEmail(Scalar::string($input->getArgument('email')));
        if (null === $user) {
            $io->error('Compte introuvable.');

            return Command::FAILURE;
        }

        if ([] !== $this->applications->findAllFiltered($user, null, null, null, null) && !$input->getOption('force')) {
            $io->error('Ce compte contient déjà des candidatures. Rien n’a été ajouté ; utilisez --force pour ajouter quand même.');

            return Command::FAILURE;
        }

        mt_srand(20261130); // graine fixe : données identiques à chaque exécution
        $now = new \DateTimeImmutable('now', new \DateTimeZone(self::TZ));
        if (0 === count($this->stages->findAllForOwner($user))) {
            $this->stageSeeder->seedDefaults($user);
        }
        $this->entityManager->flush();

        $counts = $this->seed($user, $now);
        foreach ($counts['applications'] as $application) {
            $this->indexer->reindex($application);
        }

        $io->success(sprintf(
            'Données fictives ajoutées : %d entreprises, %d contacts, %d offres, %d candidatures, %d activités, %d tâches, %d entretiens, %d tests, %d propositions.',
            $counts['companies'], $counts['contacts'], $counts['offers'], count($counts['applications']), $counts['activities'], $counts['tasks'], $counts['interviews'], $counts['tests'], $counts['compensations'],
        ));

        return Command::SUCCESS;
    }

    /**
     * @return array{companies: int, contacts: int, offers: int, applications: list<Application>, activities: int, tasks: int, interviews: int, tests: int, compensations: int}
     */
    private function seed(User $user, \DateTimeImmutable $now): array
    {
        $stageList = $this->stages->findActiveForOwner($user);
        $stage = static fn (string $label): PipelineStage => self::byLabel($stageList, $label);
        $day = static fn (int $offset): \DateTimeImmutable => $now->modify(sprintf('%+d days', $offset))->setTime(9, 30);

        // Entreprises fictives (noms et domaines inventés, réservés aux exemples).
        $companyData = [
            ['Atelier Lumen SAS', CompanyType::Esn, 'Lyon', 'Conseil data'],
            ['Brasserie Numérique', CompanyType::Editeur, 'Nantes', 'Édition logicielle'],
            ['Cabinet Orion', CompanyType::Cabinet, 'Paris', 'Recrutement'],
            ['Nordic Forge', CompanyType::ClientFinal, 'Lille', 'Industrie'],
            ['Vallée Tech Agence', CompanyType::Agence, 'Grenoble', 'Web'],
            ['Pluriel Santé', CompanyType::Editeur, 'Bordeaux', 'Santé'],
        ];
        $companies = [];
        foreach ($companyData as [$name, $type, $city, $sector]) {
            $company = new Company($user, $name, $type);
            $company->update($name, $type, 'https://www.'.strtolower((string) preg_replace('/[^a-z]+/i', '', $name)).'.example.test', $sector, $city, 'France', 'Données de démonstration (fictives).');
            $this->entityManager->persist($company);
            $companies[] = $company;
        }

        // Contacts fictifs rattachés aux entreprises.
        $contactData = [
            ['Martin', 'Claire', 0, 'Responsable recrutement'], ['Durand', 'Hugo', 0, 'Directeur technique'],
            ['Petit', 'Léa', 1, 'Talent acquisition'], ['Lefèvre', 'Tom', 2, 'Consultant senior'],
            ['Moreau', 'Inès', 3, 'DRH'], ['Bernard', 'Louis', 4, 'Lead developer'],
            ['Roux', 'Camille', 5, 'Chargée de recrutement'],
        ];
        $contacts = [];
        foreach ($contactData as [$last, $first, $companyIndex, $job]) {
            $contact = new Contact($user, $companies[$companyIndex], $last);
            $contact->update($last, $first, $companies[$companyIndex], $job, strtolower($first).'.'.strtolower($last).'@example.test', '01 00 00 00 00', null, 'Fiche fictive.');
            $this->entityManager->persist($contact);
            $contacts[] = $contact;
        }

        // Offres fictives.
        $offers = [];
        $offerData = [
            [0, 'Data engineer (dbt, Airflow)', 'CDI', 48000, 58000, 'Lyon'],
            [1, 'Développeur PHP / Symfony', 'CDI', 42000, 52000, 'Nantes'],
            [2, 'Consultant data (mission 6 mois)', 'Freelance', null, null, 'Paris'],
            [3, 'Ingénieur logiciel embarqué', 'CDI', 45000, 55000, 'Lille'],
            [4, 'Développeur full-stack React', 'CDI', 40000, 48000, 'Grenoble'],
            [5, 'Développeur backend', 'CDI', 44000, 54000, 'Bordeaux'],
            [5, 'Analyste BI', 'CDI', 38000, 46000, 'Bordeaux'],
        ];
        foreach ($offerData as [$companyIndex, $title, $contract, $min, $max, $city]) {
            $offer = new JobOffer($user, $companies[$companyIndex], $title);
            $offer->update($companies[$companyIndex], $title, 'https://offres.example.test/'.md5($title), 'Annonce fictive pour démonstration.', $city, $contract, null !== $min ? sprintf('%d.00', $min) : null, null !== $max ? sprintf('%d.00', $max) : null, $day(-20)->setTime(0, 0));
            $this->entityManager->persist($offer);
            $offers[] = $offer;
        }

        // Candidatures : titre, entreprise, offre, origine, canal, mode, étape cible, jours depuis l'envoi, notes.
        $applicationData = [
            ['Data engineer', 0, 0, Origin::Offre, Channel::SiteCarriere, RecruitmentMode::Direct, 'En attente de réponse', 25, 'Relance prévue après 2 semaines.'],
            ['Développeur PHP', 1, 1, Origin::Offre, Channel::LinkedIn, RecruitmentMode::Direct, 'Premier échange RH', 18, null],
            ['Consultant data', 2, 2, Origin::Offre, Channel::Email, RecruitmentMode::SurMission, 'Entretien technique', 12, 'Mission longue, à négocier.'],
            ['Ingénieur embarqué', 3, 3, Origin::Offre, Channel::SiteCarriere, RecruitmentMode::Direct, 'Test technique', 9, null],
            ['Full-stack React', 4, 4, Origin::Offre, Channel::LinkedIn, RecruitmentMode::Direct, 'Entretien final', 6, 'Bon feeling avec l’équipe.'],
            ['Développeur backend', 5, 5, Origin::Spontanee, Channel::Email, RecruitmentMode::Inconnu, 'Candidature envoyée', 4, 'Candidature spontanée.'],
            ['Lead data', 0, 0, Origin::Cooptation, Channel::Telephone, RecruitmentMode::Direct, 'Proposition salariale', 30, 'Recommandé par un ancien collègue.'],
            ['Architecte logiciel', 1, 1, Origin::ApprocheRecruteur, Channel::LinkedIn, RecruitmentMode::SurProfil, 'Négociation', 40, null],
            ['Ingénieur DevOps', 3, 3, Origin::Autre, Channel::SiteCarriere, RecruitmentMode::Direct, 'À contacter', 0, null],
            ['Développeur mobile', 4, 4, Origin::Offre, Channel::Autre, RecruitmentMode::Direct, 'Entreprise identifiée', 0, null],
            ['Chef de projet data', 2, 2, Origin::Spontanee, Channel::Email, RecruitmentMode::Inconnu, 'En pause / vivier', 50, 'À recontacter au printemps.'],
            ['Développeur Symfony', 1, 1, Origin::Offre, Channel::SiteCarriere, RecruitmentMode::Direct, 'Refusé', 60, 'Refus après entretien technique.'],
            ['Analyste BI', 5, 6, Origin::Offre, Channel::Email, RecruitmentMode::Direct, 'Abandonné', 45, 'Abandon : offre trop éloignée de mon profil.'],
            ['Ingénieur data senior', 0, 0, Origin::Offre, Channel::LinkedIn, RecruitmentMode::Direct, 'Embauché', 70, 'Offre acceptée.'],
        ];

        $applications = [];
        $activities = 0;
        $tasks = 0;
        $interviews = 0;
        $tests = 0;
        $compensations = 0;
        foreach ($applicationData as $index => [$title, $companyIndex, $offerIndex, $origin, $channel, $mode, $targetLabel, $daysAgo, $notes]) {
            $initial = $stage('Entreprise identifiée');
            $sentOn = $daysAgo > 0 ? $day(-$daysAgo) : null;
            $application = new Application($user, $companies[$companyIndex], $title, $origin, $channel, $mode, $initial, $now);
            $application->update(
                $title, $origin, $channel, $mode, Priority::cases()[$index % 3], null,
                null !== $offerIndex ? $offers[$offerIndex] : null,
                $sentOn?->setTimezone(new \DateTimeZone(self::TZ))->setTime(0, 0),
                $notes, [$contacts[$index % count($contacts)]], $now,
            );
            $this->entityManager->persist($application);
            $applications[] = $application;

            $target = $stage($targetLabel);
            if ($target !== $initial) {
                $closing = match ($targetLabel) {
                    'Embauché' => ClosingReason::Embauche,
                    'Refusé' => ClosingReason::RefusEntreprise,
                    'Abandonné' => ClosingReason::AbandonCandidat,
                    default => null,
                };
                $this->pipeline->move($application, $target, 0, $closing, $user, $day(-max(0, $daysAgo - 2)));
            }

            // Activité : un échange par candidature envoyée.
            if ($daysAgo > 0) {
                $activity = new Activity($user, $application, null, ActivityType::Email, $day(-max(1, $daysAgo - 3)), 'Envoi de la candidature et de la lettre de motivation (fictif).', $now);
                $this->entityManager->persist($activity);
                ++$activities;
            }
            if ($index % 3 === 0 && $daysAgo > 0) {
                $activity = new Activity($user, $application, null, ActivityType::Appel, $day(-max(1, $daysAgo - 8)), 'Échange téléphonique de présentation (fictif).', $now);
                $this->entityManager->persist($activity);
                ++$activities;
            }

            // Relances : une en retard pour les candidatures envoyées depuis plus de 14 jours, une à venir sinon.
            if ($daysAgo >= 14 && $target->isActive() && StageCategory::Ouverte === $target->getCategory()) {
                $task = new Task($user, 'Relancer le recruteur', TaskType::Relance, $day(-3)->setTime(0, 0), $application, null, $now);
                $this->entityManager->persist($task);
                ++$tasks;
            } elseif ($daysAgo > 0 && $daysAgo < 14 && StageCategory::Ouverte === $target->getCategory()) {
                $task = new Task($user, 'Préparer les questions pour l’entretien', TaskType::Preparation, $day(2)->setTime(0, 0), $application, null, $now);
                $this->entityManager->persist($task);
                ++$tasks;
            }

            // Entretiens et tests selon l'étape atteinte.
            if (in_array($targetLabel, ['Entretien technique', 'Entretien final', 'Négociation', 'Proposition salariale', 'Embauché', 'Refusé'], true)) {
                $interview = new Interview($user, $application, InterviewType::Technique, $day(-5)->setTime(14, 0), $day(-5)->setTime(15, 0), $now);
                $interview->update(InterviewType::Technique, InterviewStatus::Realise, $day(-5)->setTime(14, 0), $day(-5)->setTime(15, 0), 'Visioconférence (fictif)', 'Compte rendu fictif : bon échange technique.', [$contacts[$index % count($contacts)]], $now);
                $this->entityManager->persist($interview);
                ++$interviews;
            }
            if ('Test technique' === $targetLabel) {
                $test = new TechnicalTest($user, $application, $now);
                $test->update('Plateforme fictive', 'Exercice de 3 heures sur un petit service HTTP.', $day(4)->setTime(0, 0), TestStatus::AReealiser, TestResult::EnAttente, 'À rendre avant vendredi.', $now);
                $this->entityManager->persist($test);
                ++$tests;
            }
            if ('Proposition salariale' === $targetLabel || 'Négociation' === $targetLabel || 'Embauché' === $targetLabel) {
                $offer = new CompensationOffer($user, $application, $now);
                $offer->update(CompensationStatus::Brouillon, sprintf('%d.00', 46000 + $index * 500), 'EUR', '2000.00', 'Prime annuelle (fictif)', EmployeeCategory::Cadre, 'Convention fictive', 2, 25, 12, 'Mutuelle, tickets restaurant (fictif)', $day(-7)->setTime(0, 0), $now);
                $offer->changeStatus('Embauché' === $targetLabel ? CompensationStatus::Acceptee : CompensationStatus::EnNegociation, $now);
                $this->entityManager->persist($offer);
                ++$compensations;
            }
        }

        $this->entityManager->flush();

        return [
            'companies' => count($companies),
            'contacts' => count($contacts),
            'offers' => count($offers),
            'applications' => $applications,
            'activities' => $activities,
            'tasks' => $tasks,
            'interviews' => $interviews,
            'tests' => $tests,
            'compensations' => $compensations,
        ];
    }

    /**
     * @param list<PipelineStage> $stages
     */
    private static function byLabel(array $stages, string $label): PipelineStage
    {
        foreach ($stages as $stage) {
            if ($stage->getLabel() === $label) {
                return $stage;
            }
        }
        throw new \RuntimeException(sprintf('Étape « %s » introuvable : lancez app:pipeline:seed.', $label));
    }
}
