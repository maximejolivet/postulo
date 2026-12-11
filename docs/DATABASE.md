# Modèle de données

Statut : **schéma implémenté** (MariaDB 11.4, migrations Doctrine versionnées). Ce document décrit l'état réel, vérifié sur la base de développement le 9 décembre 2026. Les règles métier référencées (`BR-xx`) sont dans `BUSINESS_RULES.md`.

## 1. Conventions

- **Moteur** : MariaDB 11.4, InnoDB, `utf8mb4`. Pas de type `ENUM` natif, pas de `CHECK` métier en base : les valeurs sont validées par les enums PHP (backed enums) et par la couche applicative.
- **Identifiants** : `BIGINT` auto-incrémenté (identity). Exposés en chaîne côté PHP. L'accès est protégé par le contrôle d'appartenance (BR-01).
- **Nommage** : tables et colonnes en `snake_case` anglais, singulier pour les tables (`application`, `stage_history`). Table de compte : `app_user` (« user » est un mot réservé).
- **Propriétaire** : `owner_id` `NOT NULL` sur toutes les tables métier, clé étrangère vers `app_user`, avec index. Les tables de liaison n'ont pas de `owner_id` : elles héritent de la propriété de leurs deux côtés.
- **Temps** :
  - `DATETIME` pour les instants, stockés en UTC par convention applicative (BR-40). MariaDB ne porte pas de fuseau dans le type : la conversion vers `Europe/Paris` se fait à l'affichage.
  - `DATE` pour les jours sans heure.
- **Montants** : `DECIMAL(12,2)` (BR-36). Aucun flottant.
- **Énumérations** : `VARCHAR` dont les valeurs sont listées ci-dessous et validées par les enums PHP.
- **Suppression** : `ON DELETE` explicite sur chaque clé étrangère (voir la liste en section 3). Les règles `RESTRICT` protègent les données que l'utilisateur doit réaffecter avant de supprimer.
- **Horodatage** : `created_at` et `updated_at` sur la plupart des tables. Quelques tables n'ont qu'un seul horodatage (indiqué dans leur section).
- **Valeurs par défaut** : seules quelques colonnes ont un défaut SQL (indiqué dans les tableaux). Les autres valeurs initiales sont fixées par l'application.

## 2. Diagramme (simplifié)

```mermaid
erDiagram
    APP_USER ||--o{ COMPANY : possède
    APP_USER ||--o{ PIPELINE_STAGE : configure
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
    APPLICATION o|--o| DOCUMENT : "CV de référence"
```

Le diagramme omet les colonnes et les tables de liaison secondaires. `MESSAGE_TEMPLATE` et `SAVED_FILTER` ne sont liées qu'à `APP_USER`.

## 3. Tables

### 3.1 `app_user`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK, auto-incrément |
| email | VARCHAR(180) | NOT NULL, UNIQUE (collation insensible à la casse) |
| password | VARCHAR(255) | NOT NULL, hash du mot de passe |
| display_name | VARCHAR(120) | NOT NULL |
| roles | LONGTEXT | NOT NULL, JSON (contrainte `json_valid`) |
| timezone | VARCHAR(64) | NOT NULL, fuseau d'affichage |
| theme | VARCHAR(10) | NOT NULL (`light`, `dark`, `system`) |
| last_login_at | DATETIME | NULL |
| created_at, updated_at | DATETIME | NOT NULL |

### 3.2 `company`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| name | VARCHAR(200) | NOT NULL |
| type | VARCHAR(30) | NOT NULL (`ESN`, `Agence`, `Éditeur`, `Client final`, `Cabinet`, `Autre`) |
| website | VARCHAR(2048) | NULL |
| sector | VARCHAR(120) | NULL |
| city, country | VARCHAR(120) | NULL |
| notes | LONGTEXT | NULL |
| logo_path | VARCHAR(80) | NULL : nom physique aléatoire, hors `public/` (stockage privé) |
| logo_mime | VARCHAR(60) | NULL : `image/png`, `image/jpeg` ou `image/webp` (détecté par contenu) |
| created_at, updated_at | DATETIME | NOT NULL |

Index : `company_owner_name_idx (owner_id, name)`, `(owner_id)`. Pas d'unicité : un doublon est seulement signalé (BR-11 s'applique aux candidatures).

### 3.3 `contact`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| company_id | BIGINT | NOT NULL, FK `company` ON DELETE RESTRICT (BR-05) |
| first_name | VARCHAR(120) | NULL |
| last_name | VARCHAR(120) | NOT NULL |
| job_title | VARCHAR(160) | NULL (« fonction ») |
| email | VARCHAR(180) | NULL, format vérifié côté applicatif |
| phone | VARCHAR(40) | NULL |
| linkedin_url | VARCHAR(2048) | NULL |
| notes | LONGTEXT | NULL |
| recontact_on | DATE | NULL (date de relance du contact) |
| created_at, updated_at | DATETIME | NOT NULL |

Index : `(owner_id)`, `(company_id)`.

### 3.4 `job_offer`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| company_id | BIGINT | NOT NULL, FK `company` ON DELETE RESTRICT |
| title | VARCHAR(200) | NOT NULL |
| source_url | VARCHAR(2048) | NULL |
| description | LONGTEXT | NULL (donnée, jamais instruction, BR-60) |
| location | VARCHAR(200) | NULL |
| contract_type | VARCHAR(30) | NULL (`CDI`, `CDD`, `freelance`, `portage`, `alternance`, `stage`, `autre`) |
| announced_salary_min | DECIMAL(12,2) | NULL |
| announced_salary_max | DECIMAL(12,2) | NULL |
| currency | CHAR(3) | NOT NULL, sans défaut SQL (`EUR` fixé par l'application) |
| published_on | DATE | NULL |
| deadline_on | DATE | NULL (date limite de candidature) |
| created_at, updated_at | DATETIME | NOT NULL |

Index : `(owner_id)`, `(company_id)`.

### 3.5 `pipeline_stage`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| label | VARCHAR(80) | NOT NULL |
| position | SMALLINT | NOT NULL |
| category | VARCHAR(12) | NOT NULL (`ouverte`, `suspendue`, `gagnée`, `perdue`, enum `StageCategory`) |
| archived_at | DATETIME | NULL (désactivation, BR-20) |
| sent_date_required | TINYINT(1) | NOT NULL, défaut `1` ; `0` pour les étapes pré-envoi (positions 0 à 3 du pipeline initial, jusqu'à « Candidature envoyée » incluse). Avertissement BR-22 |

Pas d'horodatage sur cette table.

Contraintes : `pipeline_stage_owner_position_key (owner_id, position)`, unique. Les positions sont réordonnées en deux passes dans une transaction (positions provisoires négatives, puis finales), car MariaDB ne supporte pas les contraintes `DEFERRABLE`. Pas d'index unique partiel sur le libellé : l'absence de doublon parmi les étapes actives est à vérifier côté applicatif.

Données initiales : le pipeline de CLAUDE.md, créé à l'inscription du compte (`PipelineStageSeeder`, catégories selon BR-18).

### 3.6 `application`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| company_id | BIGINT | NOT NULL, FK `company` ON DELETE RESTRICT (BR-09) |
| end_client_company_id | BIGINT | NULL, FK `company` ON DELETE RESTRICT |
| job_offer_id | BIGINT | NULL, FK `job_offer` ON DELETE SET NULL |
| stage_id | BIGINT | NOT NULL, FK `pipeline_stage` ON DELETE RESTRICT |
| cv_document_id | BIGINT | NULL, FK `document` ON DELETE SET NULL (CV de référence) |
| title | VARCHAR(200) | NOT NULL (BR-10) |
| origin | VARCHAR(20) | NOT NULL (`offre`, `spontanée`, `cooptation`, `approche recruteur`, `autre`) |
| channel | VARCHAR(20) | NOT NULL (`LinkedIn`, `email`, `site carrière`, `téléphone`, `autre`) |
| recruitment_mode | VARCHAR(20) | NOT NULL (`sur profil`, `sur mission`, `direct`, `inconnu`) |
| priority | VARCHAR(10) | NOT NULL, sans défaut SQL (`basse`, `normale`, `haute` ; `haute` fixé par l'application pour une nouvelle candidature) |
| kanban_position | INT | NOT NULL (ordre dans la colonne, BR-16) |
| sent_on | DATE | NULL (BR-08). Date non future vérifiée côté applicatif |
| notes | LONGTEXT | NULL |
| closing_reason | VARCHAR(30) | NULL (`refus entreprise`, `abandon candidat`, `offre retirée`, `ghosting`, `embauche`, `autre`) |
| closed_at | DATETIME | NULL, renseigné avec la clôture (BR-19) |
| archived_at | DATETIME | NULL (BR-48) |
| created_at, updated_at | DATETIME | NOT NULL |

Règles appliquées côté applicatif (non portées par la base) :
- la recruteuse et la cliente finale sont différentes (BR-13) ;
- un motif de clôture existe si et seulement si `closed_at` est renseigné (BR-19).

Index :
- `application_board_idx (owner_id, stage_id, kanban_position)` : chargement du Kanban ;
- `application_state_idx (owner_id, archived_at, closed_at)` : vues actives et tableau de bord ;
- `(owner_id)`, `(company_id)`, `(end_client_company_id)`, `(job_offer_id)`, `(stage_id)`, `(cv_document_id)`.

Doublons potentiels : pas d'index unique ; la détection est applicative (BR-11).

### 3.7 `application_contact`

Table de liaison entre candidatures et contacts.

| Colonne | Type | Contraintes |
|---|---|---|
| application_id | BIGINT | PK, FK `application` ON DELETE CASCADE |
| contact_id | BIGINT | PK, FK `contact` ON DELETE CASCADE |

Index : `(application_id)`, `(contact_id)`. Pas de colonne de rôle : le rôle d'un contact dans une candidature n'est pas modélisé.

### 3.8 `stage_history`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| application_id | BIGINT | NOT NULL, FK `application` ON DELETE CASCADE |
| from_stage_id | BIGINT | NULL, FK `pipeline_stage` ON DELETE RESTRICT (NULL à la création) |
| to_stage_id | BIGINT | NOT NULL, FK `pipeline_stage` ON DELETE RESTRICT |
| changed_by_id | BIGINT | NOT NULL, FK `app_user` ON DELETE RESTRICT |
| changed_at | DATETIME | NOT NULL, UTC |

Pas de `created_at` ni `updated_at` : `changed_at` suffit. Index : `stage_history_application_idx (application_id, changed_at)`. Append-only par convention applicative (BR-23).

### 3.9 `activity`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| application_id | BIGINT | NULL, FK `application` ON DELETE CASCADE |
| company_id | BIGINT | NULL, FK `company` ON DELETE CASCADE |
| type | VARCHAR(20) | NOT NULL (`appel`, `email`, `message LinkedIn`, `note`, `autre`) |
| occurred_at | DATETIME | NOT NULL, UTC |
| content | LONGTEXT | NULL |
| created_at | DATETIME | NOT NULL (pas de `updated_at`) |

Index : `activity_application_idx (application_id, occurred_at)`, `(company_id)`, `(owner_id)`. Une activité rattachée à une candidature ou à une entreprise (BR-25) : la règle est applicative.

Table de liaison `activity_contact (activity_id, contact_id)` : PK composite, FK `CASCADE` des deux côtés.

### 3.10 `task`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| application_id | BIGINT | NULL, FK `application` ON DELETE CASCADE |
| company_id | BIGINT | NULL, FK `company` ON DELETE CASCADE |
| title | VARCHAR(200) | NOT NULL |
| type | VARCHAR(20) | NOT NULL (`relance`, `préparation`, `envoi`, `autre`) |
| status | VARCHAR(12) | NOT NULL, sans défaut SQL (`à faire`, `terminée`, `annulée`) |
| due_on | DATE | NOT NULL (échéance, jour sans heure) |
| completed_at | DATETIME | NULL, renseigné à la réalisation (BR-28) |
| created_at, updated_at | DATETIME | NOT NULL |

Index : `task_due_idx (owner_id, status, due_on)` pour « relances dues » et « en retard » (BR-29, BR-57) ; `(application_id)`, `(company_id)`.

### 3.11 `interview`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| application_id | BIGINT | NOT NULL, FK `application` ON DELETE CASCADE |
| type | VARCHAR(12) | NOT NULL (`RH`, `technique`, `final`, `autre`) |
| status | VARCHAR(12) | NOT NULL, sans défaut SQL (`planifié`, `réalisé`, `annulé`) |
| starts_at | DATETIME | NOT NULL, UTC |
| ends_at | DATETIME | NULL, `ends_at > starts_at` vérifié côté applicatif |
| location | VARCHAR(500) | NULL (lieu ou URL) |
| report | LONGTEXT | NULL (compte rendu) |
| created_at, updated_at | DATETIME | NOT NULL |

Index : `interview_owner_start_idx (owner_id, starts_at)` pour l'agenda ; `(application_id)`, `(owner_id)`.

`interview_participant (interview_id, contact_id)` : PK composite, FK `CASCADE` des deux côtés.

### 3.12 `technical_test`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| application_id | BIGINT | NOT NULL, FK `application` ON DELETE CASCADE |
| platform | VARCHAR(120) | NULL |
| instructions | LONGTEXT | NULL (donnée, BR-60) |
| due_on | DATE | NULL |
| status | VARCHAR(12) | NOT NULL, sans défaut SQL (`à réaliser`, `soumis`, `terminé`, `abandonné`) |
| result | VARCHAR(16) | NOT NULL, sans défaut SQL (`en attente`, `réussi`, `échoué`, `non communiqué`) |
| notes | LONGTEXT | NULL |
| updated_at | DATETIME | NOT NULL (pas de `created_at`) |

Index : `(owner_id)`, `(application_id)`.

### 3.13 `compensation_offer`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| application_id | BIGINT | NOT NULL, FK `application` ON DELETE CASCADE |
| status | VARCHAR(20) | NOT NULL, sans défaut SQL (`brouillon`, `reçue`, `en négociation`, `acceptée`, `refusée`, `expirée`) |
| fixed_salary_annual | DECIMAL(12,2) | NULL ; obligatoire hors brouillon (BR-38, contrôle applicatif) |
| currency | CHAR(3) | NOT NULL, sans défaut SQL |
| variable_amount | DECIMAL(12,2) | NULL |
| variable_description | VARCHAR(255) | NULL |
| employee_category | VARCHAR(10) | NOT NULL, sans défaut SQL (`cadre`, `ETAM`, `autre`, `inconnu`) |
| collective_agreement | VARCHAR(200) | NULL |
| remote_days_per_week | SMALLINT | NULL |
| paid_leave_days | SMALLINT | NULL |
| rtt_days | SMALLINT | NULL |
| benefits | LONGTEXT | NULL |
| received_on | DATE | NULL |
| updated_at | DATETIME | NOT NULL (pas de `created_at`) |

Index : `compensation_application_idx (application_id, received_on)`, `(owner_id)`. Les propositions ne sont pas supprimées lors d'un archivage (BR-35). Les bornes des champs numériques (≥ 0, 0 à 7 jours de télétravail) sont vérifiées côté applicatif.

### 3.14 `document`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| application_id | BIGINT | NULL, FK `application` ON DELETE CASCADE |
| job_offer_id | BIGINT | NULL, FK `job_offer` ON DELETE SET NULL |
| company_id | BIGINT | NULL, FK `company` ON DELETE RESTRICT (médiathèque de l’entreprise ; supprimer l’entreprise est refusé tant qu’elle a des documents) |
| type | VARCHAR(20) | NOT NULL (`CV`, `lettre de motivation`, `offre`, `test`, `autre`) |
| label | VARCHAR(200) | NOT NULL (nom affiché, nettoyé) |
| storage_path | VARCHAR(255) | NOT NULL, UNIQUE : chemin relatif généré, hors `public/` (BR-43, BR-44) |
| original_name | VARCHAR(255) | NOT NULL |
| size_bytes | INT | NOT NULL, borné côté applicatif à 10 Mo (BR-45) |
| mime_type | VARCHAR(100) | NOT NULL, validé par contenu côté applicatif |
| sha256 | CHAR(64) | NOT NULL (détection de doublons) |
| uploaded_at | DATETIME | NOT NULL |

Index : `document_owner_application_idx (owner_id, application_id)`, `(job_offer_id)`, `(company_id)`, `UNIQUE (storage_path)`.

### 3.15 `message_template`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| name | VARCHAR(100) | NOT NULL |
| body | LONGTEXT | NOT NULL (variables `{entreprise}`, `{poste}`, `{interlocuteur}` ; une variable sans valeur reste visible et signalée, US-505) |
| updated_at | DATETIME | NOT NULL (pas de `created_at`) |

Index : `message_template_owner_idx (owner_id)`.

### 3.16 `saved_filter`

| Colonne | Type | Contraintes |
|---|---|---|
| id | BIGINT | PK |
| owner_id | BIGINT | NOT NULL, FK `app_user` ON DELETE CASCADE |
| scope | VARCHAR(40) | NOT NULL (liste de référence, ex. `applications`) |
| name | VARCHAR(100) | NOT NULL |
| query_string | VARCHAR(500) | NOT NULL (filtres sérialisés) |
| created_at | DATETIME | NOT NULL (pas de `updated_at`) |

Index : `saved_filter_owner_scope_idx (owner_id, scope)`, `(owner_id)`.

## 4. Requêtes critiques

| Usage | Requête | Index |
|---|---|---|
| Kanban | candidatures actives de l'utilisateur, groupées par étape, triées par position | `application_board_idx` |
| Relances dues | tâches `relance` à faire avec `due_on` ≤ aujourd'hui | `task_due_idx` |
| Agenda | entretiens à venir | `interview_owner_start_idx` |
| Historique | transitions d'une candidature | `stage_history_application_idx` |
| Recherche textuelle | index Elasticsearch `applications`, dérivé de MariaDB (ARCHITECTURE §16) | — (hors base) |
| Tableau de bord | candidatures envoyées sur une période, avec réponses et entretiens | `application(owner_id, sent_on)` absent : à ajouter si la requête le justifie |

Règle N+1 (CLAUDE.md) : le Kanban et les listes chargent leurs relations (entreprise, étape, indicateurs) en requêtes groupées, jamais dans une boucle.

## 5. Intégrité et transactions

- Changement d'étape : une transaction couvre `application` (étape, position, `updated_at`, clôture) et `stage_history`.
- Réordonnancement du Kanban et des étapes : deux passes dans une transaction, car MariaDB ne permet pas de différer la contrainte d'unicité sur `position`.
- Suppression de candidature : suppression des fichiers physiques après commit de la transaction ; en cas d'échec de suppression physique, un job de nettoyage est journalisé (Phase 4).
- Clés étrangères : toutes les règles de suppression sont celles de la section 3. Une entreprise liée à une candidature, un contact ou une offre ne peut pas être supprimée directement (`RESTRICT`).

## 6. Points ouverts

- Mode multi-utilisateur (D-01) : la table `app_user` et `owner_id` sont prévus dans les deux cas, ce qui limite le coût de la décision.
- Table `user_preference` séparée : non retenue (YAGNI), les préférences sont dans `app_user`.
- Recherche plein texte : assurée par Elasticsearch (BR-63 à BR-67, ARCHITECTURE §16). MariaDB ne porte aucun index plein texte.
- Contrôles métier hors base : la plupart des `CHECK` prévus en phase 0 (bornes, formats, cohérence des dates) sont appliqués par la couche applicative, pas par MariaDB. Un passage vers des `CHECK` SQL est possible si la sécurité des données l'exige.
