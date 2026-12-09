# Modèle de données

Statut : **proposition de phase 0**. Le schéma sera implémenté par des migrations Doctrine versionnées (Phase 1 et 2). Les règles métier référencées (`BR-xx`) sont dans `BUSINESS_RULES.md`.

## 1. Conventions

- **Identifiants** : `bigint` généré par la base (identity), exposé en chaîne côté PHP (Doctrine renvoie les `bigint` en chaîne). Pas d'identifiant exposé comme secret : l'accès est protégé par le contrôle d'appartenance (BR-01). `[À VALIDER]` D-02
- **Nommage** : tables et colonnes en `snake_case` anglais, singulier pour les tables (`application`, `stage_history`).
- **Propriétaire** : `owner_id` `NOT NULL` sur toutes les tables métier, clé étrangère vers `user`, avec index.
- **Temps** :
  - `TIMESTAMPTZ` stocké en UTC pour les instants (BR-40) ;
  - `DATE` pour les jours sans heure.
- **Montants** : `NUMERIC(12,2)` (BR-36).
- **Énumérations** : colonnes `VARCHAR` avec contrainte `CHECK` ou type Doctrine `enum` (PHP 8.1+ backed enums). Pas de type `ENUM` natif, plus coûteux à faire évoluer. `[À VALIDER]` (proposition).
- **Suppression** : `ON DELETE` explicite sur chaque clé étrangère. Pas de cascade implicite non documentée.
- **Horodatage** : `created_at` et `updated_at` sur toutes les tables.

## 2. Diagramme (simplifié)

```mermaid
erDiagram
    USER ||--o{ COMPANY : possède
    USER ||--o{ PIPELINE_STAGE : configure
    COMPANY ||--o{ CONTACT : emploie
    COMPANY ||--o{ JOB_OFFER : publie
    COMPANY ||--o{ APPLICATION : "recrute (recruteuse)"
    COMPANY o|--o{ APPLICATION : "client final (facultatif)"
    JOB_OFFER o|--o{ APPLICATION : "peut générer"
    PIPELINE_STAGE ||--o{ APPLICATION : "étape courante"
    APPLICATION ||--o{ STAGE_HISTORY : journalise
    APPLICATION ||--o{ APPLICATION_CONTACT : "implique"
    CONTACT ||--o{ APPLICATION_CONTACT : "participe"
    APPLICATION ||--o{ ACTIVITY : "trace"
    APPLICATION ||--o{ TASK : "a"
    APPLICATION ||--o{ INTERVIEW : "a"
    INTERVIEW ||--o{ INTERVIEW_PARTICIPANT : "réunit"
    CONTACT ||--o{ INTERVIEW_PARTICIPANT : "participe"
    APPLICATION ||--o{ TECHNICAL_TEST : "a"
    APPLICATION ||--o{ COMPENSATION_OFFER : "reçoit"
    APPLICATION ||--o{ DOCUMENT : "rattache"
```

## 3. Tables

### 3.1 `app_user`

Nommée `app_user` et non `user` : « user » est un mot réservé de PostgreSQL et évité par précaution pour les autres moteurs. Écart avec le nom logique de la phase 0, sans effet sur les règles.


| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| email | varchar(180) | UNIQUE (insensible à la casse : index sur `lower(email)`) |
| password_hash | varchar(255) | NOT NULL |
| display_name | varchar(120) | NOT NULL |
| roles | jsonb | NOT NULL, défaut `["ROLE_USER"]` |
| timezone | varchar(64) | NOT NULL, défaut `Europe/Paris` |
| theme | varchar(10) | NOT NULL, défaut `system` (`light`, `dark`, `system`) |
| last_login_at | timestamptz | NULL |
| created_at, updated_at | timestamptz | NOT NULL |

### 3.2 `company`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| name | varchar(200) | NOT NULL |
| type | varchar(30) | NOT NULL, CHECK ∈ {`ESN`, `agence`, `éditeur`, `client final`, `cabinet`, `autre`} |
| website | varchar(2048) | NULL |
| sector | varchar(120) | NULL |
| city, country | varchar(120) | NULL |
| notes | text | NULL |
| created_at, updated_at | timestamptz | NOT NULL |

Index : `(owner_id)`, `(owner_id, lower(name))` pour la recherche et les avertissements de doublon. Pas d'unicité stricte (BR-11 s'applique aux candidatures ; pour les entreprises, un doublon est seulement signalé).

### 3.3 `contact`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| company_id | bigint | FK `company` ON DELETE RESTRICT, NOT NULL (BR-05) |
| first_name | varchar(120) | NULL |
| last_name | varchar(120) | NOT NULL |
| job_title | varchar(160) | NULL (« fonction ») |
| email | varchar(180) | NULL, CHECK format côté applicatif |
| phone | varchar(40) | NULL |
| linkedin_url | varchar(2048) | NULL |
| notes | text | NULL |
| created_at, updated_at | timestamptz | NOT NULL |

Index : `(owner_id, company_id)`, `(owner_id, lower(last_name))`.

### 3.4 `job_offer`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| company_id | bigint | FK `company` ON DELETE RESTRICT, NOT NULL |
| title | varchar(200) | NOT NULL |
| source_url | varchar(2048) | NULL |
| description | text | NULL (donnée, jamais instruction, BR-60) |
| location | varchar(200) | NULL |
| contract_type | varchar(30) | NULL (`CDI`, `CDD`, `freelance`, `portage`, `alternance`, `stage`, `autre`) |
| announced_salary_min | numeric(12,2) | NULL, CHECK ≥ 0 |
| announced_salary_max | numeric(12,2) | NULL, CHECK ≥ `min` si les deux sont renseignés |
| currency | char(3) | NOT NULL, défaut `EUR` |
| published_on | date | NULL |
| created_at, updated_at | timestamptz | NOT NULL |

Index : `(owner_id)`, `(owner_id, source_url)` pour la détection de doublon.

### 3.5 `pipeline_stage`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| label | varchar(80) | NOT NULL |
| position | smallint | NOT NULL, CHECK ≥ 0 |
| category | varchar(12) | NOT NULL, CHECK ∈ {`ouverte`, `suspendue`, `gagnée`, `perdue`} |
| archived_at | timestamptz | NULL (désactivation, BR-20) |
| sent_date_required | boolean | NOT NULL, défaut `true` ; `false` pour les étapes pré-envoi (positions 0 à 2 du pipeline initial). Avertissement BR-22 |
| created_at, updated_at | timestamptz | NOT NULL |

Contraintes : `UNIQUE (owner_id, position) DEFERRABLE INITIALLY DEFERRED` (réordonnancement en une transaction) ; index unique partiel `(owner_id, lower(label)) WHERE archived_at IS NULL`.

Données initiales : le pipeline de CLAUDE.md, créé à l'inscription du compte (catégories selon BR-18).

### 3.6 `application`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| company_id | bigint | FK `company` ON DELETE RESTRICT, NOT NULL (BR-09) |
| end_client_company_id | bigint | FK `company` ON DELETE RESTRICT, NULL |
| job_offer_id | bigint | FK `job_offer` ON DELETE SET NULL, NULL |
| title | varchar(200) | NOT NULL (BR-10) |
| origin | varchar(20) | NOT NULL, CHECK ∈ {`offre`, `spontanée`, `cooptation`, `approche recruteur`, `autre`} |
| channel | varchar(20) | NOT NULL, CHECK ∈ {`LinkedIn`, `email`, `site carrière`, `téléphone`, `autre`} |
| recruitment_mode | varchar(20) | NOT NULL, CHECK ∈ {`sur profil`, `sur mission`, `direct`, `inconnu`} |
| stage_id | bigint | FK `pipeline_stage` ON DELETE RESTRICT, NOT NULL |
| priority | varchar(10) | NOT NULL, défaut `normale`, CHECK ∈ {`basse`, `normale`, `haute`} |
| kanban_position | integer | NOT NULL, CHECK ≥ 0 (ordre dans la colonne, BR-16) |
| sent_on | date | NULL (BR-08), CHECK `sent_on <= current_date` (validé aussi côté applicatif) |
| notes | text | NULL |
| closing_reason | varchar(30) | NULL, CHECK ∈ {`refus entreprise`, `abandon candidat`, `offre retirée`, `embauche`, `autre`} |
| closed_at | timestamptz | NULL, renseigné avec la clôture (BR-19) |
| archived_at | timestamptz | NULL (BR-48) |
| created_at, updated_at | timestamptz | NOT NULL |

Contraintes :
- `CHECK (end_client_company_id IS NULL OR end_client_company_id <> company_id)` (BR-13).
- `CHECK (closed_at IS NULL) = (closing_reason IS NULL)` : un motif existe si et seulement si la candidature est clôturée.

Index :
- `(owner_id, stage_id, kanban_position)` : chargement du Kanban ;
- `(owner_id, archived_at, closed_at)` : vues actives et tableau de bord ;
- `(owner_id, company_id)`, `(owner_id, job_offer_id)` ;
- doublons : `(owner_id, company_id, lower(title))`.

### 3.7 `application_contact`

| Colonne | Type | Contraintes |
|---|---|---|
| application_id | bigint | FK `application` ON DELETE CASCADE |
| contact_id | bigint | FK `contact` ON DELETE CASCADE |
| role | varchar(60) | NULL (ex. « recruteur », « manager ») |

PK `(application_id, contact_id)`. Index `(contact_id)`.

### 3.8 `stage_history`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| application_id | bigint | FK `application` ON DELETE CASCADE, NOT NULL |
| from_stage_id | bigint | FK `pipeline_stage` ON DELETE RESTRICT, NULL (création) |
| to_stage_id | bigint | FK `pipeline_stage` ON DELETE RESTRICT, NOT NULL |
| changed_by_id | bigint | FK `user`, NOT NULL |
| changed_at | timestamptz | NOT NULL, UTC |

Index : `(application_id, changed_at)`. Jamais modifiée ni supprimée hors suppression de la candidature (BR-23). Append-only par convention applicative.

### 3.9 `activity`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| application_id | bigint | FK `application` ON DELETE CASCADE, NULL |
| company_id | bigint | FK `company` ON DELETE CASCADE, NULL |
| type | varchar(20) | NOT NULL, CHECK ∈ {`appel`, `email`, `message LinkedIn`, `note`, `autre`} |
| occurred_at | timestamptz | NOT NULL, UTC |
| content | text | NULL |
| created_at, updated_at | timestamptz | NOT NULL |

Contraintes : `CHECK (application_id IS NOT NULL OR company_id IS NOT NULL)` (BR-25).
Index : `(application_id, occurred_at)`, `(company_id, occurred_at)`.

Table de liaison `activity_contact (activity_id, contact_id)`, PK composite, FK avec `ON DELETE CASCADE`.

### 3.10 `task`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| application_id | bigint | FK `application` ON DELETE CASCADE, NULL |
| company_id | bigint | FK `company` ON DELETE CASCADE, NULL |
| title | varchar(200) | NOT NULL |
| type | varchar(20) | NOT NULL, CHECK ∈ {`relance`, `préparation`, `envoi`, `autre`} |
| status | varchar(12) | NOT NULL, défaut `à faire`, CHECK ∈ {`à faire`, `terminée`, `annulée`} |
| due_on | date | NOT NULL |
| due_at | timestamptz | NULL, UTC |
| completed_at | timestamptz | NULL (BR-28) |
| created_at, updated_at | timestamptz | NOT NULL |

Contraintes : `CHECK (application_id IS NOT NULL OR company_id IS NOT NULL)` ; `CHECK ((status = 'terminée') = (completed_at IS NOT NULL))`.

Index : `(owner_id, status, due_on)` pour « relances dues » et « en retard » (BR-29, BR-57) ; `(application_id)`.

### 3.11 `interview`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| application_id | bigint | FK `application` ON DELETE CASCADE, NOT NULL |
| type | varchar(12) | NOT NULL, CHECK ∈ {`RH`, `technique`, `final`, `autre`} |
| status | varchar(12) | NOT NULL, défaut `planifié`, CHECK ∈ {`planifié`, `réalisé`, `annulé`} |
| starts_at | timestamptz | NOT NULL, UTC |
| ends_at | timestamptz | NULL, CHECK `ends_at > starts_at` |
| location | varchar(500) | NULL (lieu ou URL, validée comme URL si elle en est une) |
| report | text | NULL (compte rendu) |
| created_at, updated_at | timestamptz | NOT NULL |

Index : `(owner_id, starts_at)` pour l'agenda ; `(application_id)`.

`interview_participant (interview_id, contact_id)` : PK composite, FK `CASCADE`.

### 3.12 `technical_test`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| application_id | bigint | FK `application` ON DELETE CASCADE, NOT NULL |
| platform | varchar(120) | NULL |
| instructions | text | NULL (donnée, BR-60) |
| due_on | date | NULL |
| status | varchar(12) | NOT NULL, défaut `à réaliser`, CHECK ∈ {`à réaliser`, `soumis`, `terminé`, `abandonné`} |
| result | varchar(16) | NOT NULL, défaut `en attente`, CHECK ∈ {`en attente`, `réussi`, `échoué`, `non communiqué`} |
| notes | text | NULL |
| created_at, updated_at | timestamptz | NOT NULL |

Index : `(owner_id, due_on)` ; `(application_id)`.

### 3.13 `compensation_offer`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| application_id | bigint | FK `application` ON DELETE CASCADE, NOT NULL |
| status | varchar(20) | NOT NULL, défaut `brouillon`, CHECK ∈ {`brouillon`, `reçue`, `en négociation`, `acceptée`, `refusée`, `expirée`} |
| fixed_salary_annual | numeric(12,2) | NULL, CHECK ≥ 0 ; obligatoire hors brouillon (BR-38, contrôle applicatif) |
| currency | char(3) | NOT NULL, défaut `EUR` |
| variable_amount | numeric(12,2) | NULL, CHECK ≥ 0 |
| variable_description | varchar(255) | NULL |
| employee_category | varchar(10) | NOT NULL, défaut `inconnu`, CHECK ∈ {`cadre`, `ETAM`, `autre`, `inconnu`} |
| collective_agreement | varchar(200) | NULL |
| remote_days_per_week | smallint | NULL, CHECK entre 0 et 7 |
| paid_leave_days | smallint | NULL, CHECK ≥ 0 |
| rtt_days | smallint | NULL, CHECK ≥ 0 |
| benefits | text | NULL |
| received_on | date | NULL |
| created_at, updated_at | timestamptz | NOT NULL |

Index : `(application_id, received_on)`. Les propositions ne sont pas supprimées lors d'un archivage (BR-35).

### 3.14 `document`

| Colonne | Type | Contraintes |
|---|---|---|
| id | bigint | PK |
| owner_id | bigint | FK `user` ON DELETE CASCADE, NOT NULL |
| application_id | bigint | FK `application` ON DELETE CASCADE, NULL |
| type | varchar(20) | NOT NULL, CHECK ∈ {`CV`, `lettre de motivation`, `offre`, `test`, `autre`} |
| label | varchar(200) | NOT NULL (nom affiché, nettoyé) |
| storage_path | varchar(255) | NOT NULL, UNIQUE : chemin relatif généré, hors `public/` (BR-43, BR-44) |
| original_name | varchar(255) | NOT NULL |
| size_bytes | integer | NOT NULL, CHECK entre 1 et 10 485 760 (BR-45) |
| mime_type | varchar(100) | NOT NULL, CHECK ∈ types autorisés (validé aussi par contenu) |
| sha256 | char(64) | NULL (détection de doublons) |
| uploaded_at | timestamptz | NOT NULL |

Index : `(owner_id, application_id)`.

## 4. Requêtes critiques

| Usage | Requête | Index |
|---|---|---|
| Kanban | candidatures actives de l'utilisateur, groupées par étape, triées par position | `application(owner_id, stage_id, kanban_position)` |
| Relances dues | tâches `relance` à faire avec `due_on` ≤ aujourd'hui | `task(owner_id, status, due_on)` |
| Agenda | entretiens à venir | `interview(owner_id, starts_at)` |
| Historique | transitions d'une candidature | `stage_history(application_id, changed_at)` |
| Recherche textuelle | index Elasticsearch `applications`, dérivé de MariaDB (ARCHITECTURE §16) | — (hors base) |
| Tableau de bord | envoyées sur période, avec réponses et entretiens | `application(owner_id, sent_on)` (à ajouter si nécessaire) |

Règle N+1 (CLAUDE.md) : le Kanban et les listes chargent leurs relations (entreprise, étape, indicateurs) en requêtes groupées, jamais dans une boucle. Vérification en PHPUnit par comptage de requêtes.

## 5. Intégrité et transactions

- Changement d'étape : une transaction couvre `application` (étape, position, `updated_at`, clôture) et `stage_history`.
- Réordonnancement du Kanban : une transaction, contrainte `DEFERRABLE` sur les positions.
- Suppression de candidature : suppression des fichiers physiques après commit de la transaction ; en cas d'échec de suppression physique, un job de nettoyage est journalisé (Phase 4).

## 6. Points ouverts

- Mode multi-utilisateur (D-01) : la table `user` et `owner_id` sont prévus dans les deux cas, ce qui limite le coût de la décision.
- Table `user_preference` séparée : non retenue (YAGNI), les préférences sont dans `user`.
- Recherche plein texte : assurée par Elasticsearch (BR-63 à BR-67, ARCHITECTURE §16). MariaDB ne porte aucun index plein texte.
