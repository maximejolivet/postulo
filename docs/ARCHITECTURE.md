# Architecture

Statut : **proposition de phase 0**. Les versions exactes ne sont pas figées : elles seront choisies et documentées en Phase 1, après vérification de leur compatibilité (CLAUDE.md, « Stack cible »).

## 1. Principes

- **Monolithe modulaire** : un seul dépôt, une seule application déployable. Symfony et React cohabitent, sans service frontend séparé.
- **Pas de complexité non justifiée** : pas de microservices, de CQRS, de bus d'événements, ni de file de messages (CLAUDE.md, « Instructions »).
- **Même origine** : l'interface et l'API sont servies par le même domaine. Authentification par session, protection CSRF des mutations.
- **Données isolées** : chaque requête est contrôlée côté serveur (BR-01).

## 2. Vue d'ensemble

```text
                    ┌──────────────────────────────────────────┐
  Navigateur ──────▶│  Reverse proxy (HTTPS)  [D-14]          │
                    └──────────────┬───────────────────────────┘
                                   │
                    ┌──────────────▼───────────────────────────┐
                    │  Application Symfony (monolithe)         │
                    │                                          │
                    │  • Point d'entrée HTML (index)           │
                    │  • Endpoints JSON /api/*                 │
                    │  • Sécurité : session, CSRF, rate limit  │
                    │  • Domaines : Identity, Company, ...     │
                    │  • Stockage documents (hors public/)     │
                    └──────┬─────────────────────┬─────────────┘
                           │                     │
                  ┌────────▼────────┐   ┌────────▼───────────┐
                  │  PostgreSQL     │   │ Volume documents   │
                  └─────────────────┘   └────────────────────┘
```

Frontend : application React (TypeScript, Vite) compilée en fichiers statiques, servie par Symfony. Pas de serveur Node en production.

## 3. Stack

| Domaine | Choix | Justification | Version |
|---|---|---|---|
| Backend | Symfony (version LTS maintenue) | Sécurité, validation, injection de dépendances, Doctrine intégré | **à figer en Phase 1** |
| Langage | PHP (version supportée par Symfony choisi) | Imposé par Symfony | **à figer en Phase 1** |
| ORM et migrations | Doctrine ORM, Doctrine Migrations | Demandé par CLAUDE.md | **à figer en Phase 1** |
| Base | PostgreSQL | Contraintes d'intégrité, `NUMERIC`, `TIMESTAMPTZ`, index partiels | **à figer en Phase 1** |
| Frontend | React, TypeScript (mode strict), Vite | Demandé par CLAUDE.md | **à figer en Phase 1** |
| UI | Tailwind CSS, shadcn/ui | Demandé ; composants accessibles de base | **à figer en Phase 1** |
| Glisser-déposer | dnd-kit | Demandé ; support clavier natif | **à figer en Phase 1** |
| Graphiques | Recharts | Uniquement si le tableau de bord en a besoin (YAGNI) | Phase 3 |
| Tests backend | PHPUnit | Demandé | **à figer en Phase 1** |
| Tests frontend | Vitest (+ Testing Library) | Demandé | **à figer en Phase 1** |
| Conteneurs | Docker Compose | Demandé | **à figer en Phase 1** |

Règle : aucune dépendance payante, aucun service SaaS imposé (CLAUDE.md, « Stack cible »). Chaque dépendance ajoutée fera l'objet d'une ligne dans cette table.

## 4. Organisation du code

### 4.1 Backend (`src/`)

Organisation par domaine métier (CLAUDE.md, « Architecture et conventions »). Chaque domaine contient ses entités, repositories, services métier, contrôleurs minces et DTO.

```text
src/
  Identity/      utilisateurs, authentification, préférences, commande de création de compte
  Company/       entreprises, contacts, offres
  Recruitment/   candidatures, pipeline, étapes, historique, propositions salariales
  Activity/      activités, notes
  Task/          tâches, relances, indicateur « À relancer »
  Interview/     entretiens, tests techniques (ou dans Recruitment si trop petit : à décider en Phase 3)
  Document/      documents, stockage privé
  Dashboard/     indicateurs (lecture seule, aucune entité propre)
  Shared/        types communs (Money, Clock, pagination, erreurs API)
```

Remarque : `Interview` et `TechnicalTest` pourraient rejoindre `Recruitment` (YAGNI). Décision reportée à la Phase 3 `[À VALIDER]`.

Règles :
- Contrôleurs : validation d'entrée, appel d'un service, formatage de la réponse. Pas de logique métier.
- Services métier : transitions d'étape, clôture, calcul des indicateurs. Ils sont testés unitairement.
- Repositories : requêtes uniquement, avec filtres par `owner_id` systématiques.
- Entités Doctrine : jamais sérialisées directement. Une API dédiée (DTO / resources) limite les champs exposés (CLAUDE.md).

### 4.2 Frontend (`assets/`)

```text
assets/
  app/          point d'entrée, routeur, providers (session, thème, notifications)
  features/     un dossier par domaine : applications/, companies/, contacts/, offers/,
                pipeline/, tasks/, interviews/, documents/, dashboard/, settings/
  components/   composants réutilisables (DataTable, StatusBadge, ConfirmDialog...)
  lib/          client HTTP, formatage des dates (Europe/Paris), montants
  types/        contrats API (types TypeScript partagés avec le backend par convention)
  styles/       tokens Tailwind, thème clair/sombre
```

Règles :
- Strict TypeScript, pas de `any` (CLAUDE.md).
- Un client HTTP unique dans `lib/` : ajoute le jeton CSRF aux mutations, normalise les erreurs.
- Les montants restent des chaînes décimales côté client ; aucun calcul en `number` flottant (BR-36).

## 5. Routage et rendu

- Symfony sert une seule page HTML pour toutes les routes d'interface (fallback vers l'application React). Les routes `/api/*` restent JSON.
- Routes d'interface prévues : `/` (tableau de bord), `/candidatures`, `/candidatures/{id}`, `/entreprises`, `/contacts`, `/offres`, `/agenda`, `/taches`, `/documents`, `/parametres`, `/connexion`.
- Routage côté client (React Router ou équivalent, à choisir en Phase 1). Pas de rendu serveur (SSR) : non nécessaire pour un outil authentifié (YAGNI).

## 6. API interne

### 6.1 Conventions

- Préfixe `/api/`. Ressources au pluriel : `/api/applications`, `/api/applications/{id}/stage`.
- Format JSON. Dates sans heure en `YYYY-MM-DD`, instants en ISO 8601 UTC (`2026-11-30T08:00:00Z`), montants en chaîne décimale (`"2450.00"`).
- Erreurs au format **RFC 9457 (Problem Details)** : `type`, `title`, `status`, `detail`, et `errors` par champ pour la validation. Messages en français.
- Pagination : `?page=1&per_page=25` avec métadonnées `total`. Maximum `per_page` : 100. `[À VALIDER]` (proposition simple, pas de curseur en MVP.)
- Filtres et tris : whitelist explicite par ressource. Un champ non listé renvoie `400`.
- Création : `201` avec `Location`. Suppression : `204`. Ressource absente ou d'un autre utilisateur : `404`.
- Mutations : `POST`, `PATCH`, `DELETE` protégés par jeton CSRF (en-tête dédié, ex. `X-CSRF-TOKEN`). Lectures : `GET` sans effet de bord.

### 6.2 Exemple de transition d'étape

```text
PATCH /api/applications/42/stage
Content-Type: application/json
X-CSRF-TOKEN: <jeton>

{ "stageId": 7, "position": 0 }
```

Réponse `200` avec la candidature mise à jour. Une erreur de transition renvoie `422` avec un Problem Details. La transaction décrite en BR-16 garantit l'atomicité.

## 7. Authentification et sécurité

- **Authentification** : Symfony Security, formulaire de connexion, session serveur. Hachage des mots de passe avec l'algorithme par défaut de Symfony (Argon2id ou bcrypt selon la plateforme) — à confirmer en Phase 1.
- **Cookies de session** : `HttpOnly`, `SameSite=Lax`, `Secure` en production.
- **Limitation des tentatives** : `symfony/rate-limiter` sur la connexion (par IP et par identifiant).
- **CSRF** : jeton pour toute mutation, y compris celles de l'API JSON.
- **Pas de 2FA en MVP** (YAGNI), à proposer en Phase 4 `[À VALIDER]`.
- **Entrées** : validation côté serveur (contraintes Symfony) ; échappement côté React par défaut, pas de `dangerouslySetInnerHTML` sur des données utilisateur.
- **En-têtes** : `Content-Security-Policy` restrictive, `X-Content-Type-Options`, `Referrer-Policy` ; à configurer au reverse proxy ou à Symfony en Phase 4.
- **Secrets** : uniquement via variables d'environnement. `.env` ignoré par Git ; `.env.example` sans valeur sensible (CLAUDE.md).
- **Journaux** : Monolog sans donnée personnelle (BR-62).

## 8. Fichiers

- Répertoire de stockage hors de `public/`, configurable par variable d'environnement (ex. `DOCUMENTS_STORAGE_DIR`).
- Téléchargement uniquement via un contrôleur qui vérifie la propriété avant de streamer le fichier (`BinaryFileResponse`, en-têtes `Content-Disposition` et `X-Content-Type-Options: nosniff`).
- Validation : taille, MIME par contenu, extension en liste blanche, nom généré (BR-43 à BR-46).

## 9. Configuration et environnements

| Environnement | Frontend | Backend | Base |
|---|---|---|---|
| Développement | serveur Vite, avec proxy vers Symfony pour `/api` | Symfony (serveur de dev via Docker) | PostgreSQL (Docker Compose) |
| Test | build Vitest / PHPUnit | environnement `test` | base dédiée, jetable, jamais partagée avec le développement |
| Production | fichiers statiques issus du build Vite, servis par Symfony | Symfony en mode `prod` | PostgreSQL, sauvegardes (section 12) |

Les fixtures sont **exclusivement fictives** (CLAUDE.md, « Sécurité »).

## 10. Docker

Services prévus (Phase 1) :
- `app` : PHP + serveur web (option A : FrankenPHP/Caddy dans un seul conteneur ; option B : php-fpm + nginx). `[À VALIDER]` D-14 — recommandation : option A pour limiter le nombre de services (KISS).
- `db` : PostgreSQL, volume nommé.
- Pas de service d'envoi d'email, de cache ou de file (non requis par le périmètre MVP).

Les commandes réelles seront documentées dans `README.md` au fur et à mesure (CLAUDE.md : ne pas supposer qu'un script existe).

## 11. Tests et qualité

- **PHPUnit** : règles métier (domaine), transitions, validation, accès inter-utilisateurs, endpoints, contraintes d'intégrité, compte de requêtes (N+1).
- **Vitest** : composants, filtres, formulaires, interactions clavier du Kanban, gestion des erreurs.
- **Analyse statique et lint** : PHPStan (niveau à fixer, viser le plus strict praticable), PHP-CS-Fixer ou PHP_CodeSniffer en PSR-12, ESLint, `tsc --noEmit`.
- **E2E** : hors stack initiale. Envisagé seulement si les tests précédents ne couvrent plus les parcours critiques (`[À VALIDER]` D-16).
- **CI** : pipeline mis en place en Phase 1 (lint, types, tests, build). Aucun résultat de test n'est annoncé sans exécution réelle.

## 12. Sauvegarde et restauration

- Sauvegarde logique quotidienne de PostgreSQL (`pg_dump`) et copie du répertoire de documents, chiffrées avant stockage externe.
- Procédure de restauration testée et documentée dans `README.md` (Phase 4).
- Une sauvegarde qui n'a pas été restaurée au moins une fois n'est pas considérée comme valide.

## 13. Déploiement

- Auto-hébergement sur un serveur ou une machine personnelle, derrière un reverse proxy HTTPS (`[À VALIDER]` D-14).
- Pas de service payant imposé. Pas de déploiement automatique : publication uniquement sur action explicite (CLAUDE.md).

## 14. Décisions d'architecture (ADR, proposées)

| ID | Décision | Statut |
|---|---|---|
| ADR-001 | Monolithe modulaire Symfony + React dans un dépôt | Proposé |
| ADR-002 | Symfony sert l'interface et l'API JSON, même origine, session | Proposé |
| ADR-003 | PostgreSQL, contraintes d'intégrité en base | Proposé |
| ADR-004 | Montants `NUMERIC(12,2)`, jamais de flottant | Proposé |
| ADR-005 | Instants UTC, dates sans heure distinctes | Proposé |
| ADR-006 | Pas de relation polymorphe ; FK nullables et `CHECK` | Proposé |
| ADR-007 | Documents hors `public/`, accès contrôlé | Proposé |
| ADR-008 | Pas de SSR, pas de 2FA, pas de recherche dédiée en MVP | Proposé |
| ADR-009 | Versions de la stack figées en Phase 1 après vérification | Proposé |

Chaque ADR validé sera détaillé dans `docs/adr/` si nécessaire (non créé en phase 0 pour éviter la sur-documentation).

## 15. Risques techniques

| Risque | Impact | Mitigation |
|---|---|---|
| Incompatibilité de versions (PHP, Symfony, Doctrine, Node, React, Tailwind, shadcn) | Bloquant en Phase 1 | Vérifier la matrice de compatibilité avant d'installer ; figer dans un ADR |
| Fuite de données entre utilisateurs | Élevé | Tests d'accès inter-utilisateurs dès la Phase 2 ; `owner_id` systématique |
| Perte de documents ou de base | Élevé | Sauvegardes testées (section 12) |
| Accessibilité du Kanban au clavier | Moyen | Alternative clavier et vue tableau dès la Phase 2 (BACKLOG) |
| Complexité prématurée (SSR, files, microservices) | Moyen | Refus explicite dans ADR-008 |
