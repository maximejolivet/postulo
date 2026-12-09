![Node.js version](https://img.shields.io/badge/Node-24-5FA04E?logo=nodedotjs&logoColor=white)
![PHP version](https://img.shields.io/badge/PHP-8.4-777BB4?logo=php&logoColor=white)
![Symfony version](https://img.shields.io/badge/Symfony-7.4-000000?logo=symfony&logoColor=white)
![React version](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript version](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Vite version](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind version](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white)
![MariaDB version](https://img.shields.io/badge/MariaDB-11.4-003545?logo=mariadb&logoColor=white)
![Elasticsearch version](https://img.shields.io/badge/Elasticsearch-9.5-005571?logo=elasticsearch&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Langue](https://img.shields.io/badge/Langue-Fran%C3%A7ais-21759B?logo=googletranslate&logoColor=white)
[![CI](https://github.com/maximejolivet/postulo/actions/workflows/ci.yml/badge.svg)](https://github.com/maximejolivet/postulo/actions/workflows/ci.yml)

# Postulo : CRM personnel de recherche d'emploi

Application personnelle, auto-hébergeable, en français : suivi des candidatures, des entreprises, des contacts, des relances et des entretiens.

Architecture : **monolithe** Symfony + React dans un seul dépôt. Symfony sert la page de l'interface (React compilé par Vite) et l'API JSON, sur la même origine. Voir `docs/ARCHITECTURE.md`.

Statut : **phase 4 (documents, propositions salariales, export et suppression de compte, sécurité, sauvegarde)** livrée, déploiement réel restant à faire. Procédures d'exploitation dans `docs/OPERATIONS.md`. Le périmètre fonctionnel est décrit dans `docs/SPECIFICATIONS.md` et `docs/ROADMAP.md`.

## Prérequis

- Docker et Docker Compose
- PHP 8.4 et Composer (développement local sans conteneur applicatif)
- Node.js 24 et npm

## Configuration

Les secrets ne sont jamais versionnés.

```bash
cp .env.example .env.local
```

Remplacez les valeurs de `.env.local` :

- `APP_SECRET` : chaîne aléatoire longue (`openssl rand -hex 32`) ;
- `DB_PASSWORD`, `DB_ROOT_PASSWORD` et `ELASTICSEARCH_PASSWORD` : mots de passe locaux (`DB_ROOT_PASSWORD` sert uniquement à la restauration).

Pour les tests, créez aussi `.env.test.local` avec `DB_PASSWORD` (même valeur que `.env.local`). Ce fichier est ignoré par Git.

## Démarrage avec Docker (pile complète)

Docker Compose lit uniquement `.env` : passez `.env.local` explicitement.

```bash
docker compose --env-file .env.local up -d --build
```

- Application : http://127.0.0.1:8000 (les migrations s'exécutent au démarrage)
- MariaDB 11.4 : 127.0.0.1:3306 (publié pour le développement)
- phpMyAdmin : http://127.0.0.1:8082 (connexion avec `DB_USER` et `DB_PASSWORD`)
- Elasticsearch 9.5.7 : réseau Docker interne uniquement, non publié

Créer un compte (pas d'inscription publique) :

```bash
docker compose --env-file .env.local exec app php bin/console app:user:create vous@example.test "Votre nom"
```

Arrêter : `docker compose --env-file .env.local down` (les données restent dans les volumes ; `down -v` les supprime, à ne faire qu'en connaissance de cause).

## Développement local (sans conteneur applicatif)

Les services de données tournent dans Docker, l'application sur votre machine :

```bash
docker compose --env-file .env.local up -d database search
composer install
npm install
php bin/console doctrine:migrations:migrate --no-interaction
npx vite build --watch        # compile l'interface dans public/build, à laisser tourner
php -S 127.0.0.1:8000 -t public
```

Puis ouvrez http://127.0.0.1:8000. Le serveur de développement Vite (`npm run dev`) n'est pas utilisé pour l'instant : l'interface est servie par Symfony, comme en production.

## Sauvegarde et restauration

```bash
scripts/backup.sh backups                                   # dump MariaDB + archive des documents
scripts/restore.sh backups/<dossier> postulo_restore_check  # restauration dans une base nommée
```

Détails, vérifications et déploiement HTTPS : `docs/OPERATIONS.md`.

## Commandes métier

```bash
# Crée le pipeline initial pour les comptes qui n'en ont pas (idempotent)
php bin/console app:pipeline:seed

# Reconstruit l'index Elasticsearch des candidatures à partir de MariaDB
php bin/console app:search:reindex
```

## Import CSV des entreprises

Endpoint JSON authentifié, avec le même jeton CSRF que les autres mutations :

```text
POST /api/imports/companies     multipart : file (CSV), dryRun (1 par défaut)
```

- Simulation par défaut (`dryRun=1`) : rien n'est écrit, le bilan indique ce qui serait créé. Envoyez `dryRun=0` pour enregistrer.
- Colonnes : `Nom` et `Type` obligatoires ; `Site web`, `Secteur`, `Ville`, `Pays`, `Notes` facultatives. Le type doit être l'une des valeurs `ESN`, `agence`, `éditeur`, `client final`, `cabinet`, `autre` (casse ignorée). Les autres colonnes sont ignorées et signalées.
- Fichier : `.csv` ou `.txt`, 2 Mo maximum, 1 000 lignes de données maximum, UTF-8 (BOM accepté), séparateur `;` ou `,` détecté sur l'en-tête. Le fichier n'est pas conservé.
- Une ligne invalide est signalée (numéro d'enregistrement CSV, en-tête = 1) sans bloquer les autres lignes.
- Un nom déjà présent (casse ignorée), entreprise existante ou ligne précédente du fichier, est ignoré et signalé comme doublon. Les données sont isolées par utilisateur.
- Réponse : `{ dryRun, total, created, duplicates: [{row, name}], errors: [{row, message}], ignoredColumns }`.

Code : `src/Shared/Import/` (lecture CSV et bilan, réutilisables) et `src/Company/Service/CompanyCsvImporter.php`. L'interface de téléversement n'existe pas encore.

## Tests et vérifications

```bash
# Base de test (une fois)
php bin/console doctrine:database:create --if-not-exists --env=test

# Backend
composer validate --strict
php bin/console lint:container
php bin/console doctrine:schema:validate --skip-sync
php bin/phpunit

# Frontend
npm run typecheck
npm test
npm run build
```

La CI (`.github/workflows/ci.yml`) exécute ces vérifications sur chaque push et pull request.

## Sécurité (état actuel)

- Connexion par session sécurisée (cookie `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS).
- Protection CSRF : toute mutation de l'API exige l'en-tête `X-CSRF-TOKEN`.
- Limitation des tentatives : 5 échecs par identifiant et par réseau sur 15 minutes, puis réponse `429`.
- Pas d'inscription publique : les comptes sont créés par la commande ci-dessus.
- Les messages d'erreur de connexion sont génériques.

## Limites de la phase 4

- Le déploiement HTTPS (Traefik, `compose.prod.yaml`) est configuré mais n'a pas encore été exécuté sur un serveur réel.
- Export de compte : JSON uniquement ; les fichiers des documents se téléchargent un par un (pas encore d'archive complète).
- Pas de 2FA (YAGNI en MVP) ; la politique CSP autorise les styles en ligne (nécessaires à dnd-kit).
- Conformité RGPD : pas de certification revendiquée. Les fonctions d'export et de suppression sont en place.
- Téléversement : l'interface envoie directement le fichier à l'API (pas de retour de progression).

## Limites de la phase 3

- Le tableau de bord n'affiche pas encore les propositions salariales (phase 4, rémunération).
- Une tâche doit être rattachée à une candidature dans l'interface (l'API accepte aussi une entreprise).
- Les entretiens se saisissent en heure de Paris ; le calendrier est mensuel, sans vue semaine.
- Les indicateurs de période utilisent les 90 derniers jours par défaut ; la période n'est pas encore modifiable dans l'interface.

## Limites de la phase 2

- Pas encore de configuration des étapes (renommer, réordonner, désactiver) : US-125, reporté.
- Le déplacement au clavier passe par la liste « Étape » de chaque carte ; le glisser-déposer clavier complet (flèches entre colonnes) n'est pas implémenté.
- Les activités sont rattachées aux candidatures uniquement (pas encore aux entreprises).
- Le tableau de bord reste un écran provisoire (phase 3).

## Limites de la phase 1

- Pas encore de sauvegarde ni de restauration (phase 4).
- Pas encore de déploiement HTTPS documenté (phase 4, D-14).
- Elasticsearch est démarré et vérifié, mais l'index de recherche n'est pas encore alimenté (phase 2).
- Les versions de la stack sont fixées dans `docs/VERSIONS.md`.

## Structure

```text
src/Identity/      comptes, authentification, commande de création
src/Shared/        sécurité transverse (CSRF), contrôleur de l'interface
assets/            interface React (TypeScript, Vite, Tailwind)
templates/         page HTML unique qui charge l'interface
migrations/        migrations Doctrine versionnées
tests/             PHPUnit (intégration sur MariaDB)
docs/              spécifications, architecture, règles métier, backlog
```
