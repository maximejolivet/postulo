# Exploitation : sauvegarde, restauration, déploiement

Statut : **procédures vérifiées en local** (sauvegarde puis restauration dans une base temporaire, compteurs identiques). Le déploiement HTTPS sur un serveur réel n'a pas encore été exécuté.

## 1. Données à protéger

| Donnée | Où | Sauvegarde |
|---|---|---|
| Base PostgreSQL (candidatures, historiques, propositions, comptes) | volume `database_data` | `scripts/backup.sh` (dump au format custom) |
| Documents téléversés (PDF, DOCX, images) | volume `documents_data` (`/app/var/storage`) | `scripts/backup.sh` (archive `documents.tgz`) |
| Index Elasticsearch | volume `search_data` | **non sauvegardé** : dérivé de la base (BR-63), reconstruit par `php bin/console app:search:reindex` |
| Sessions | volume `sessions_data` | non sauvegardé : les utilisateurs se reconnectent |
| Secrets (`APP_SECRET`, mots de passe) | `.env.local` ou variables d'environnement | **hors sauvegarde automatique** : à conserver séparément, dans un gestionnaire de secrets |

## 2. Sauvegarde

Prérequis : la pile est démarrée avec `docker compose --env-file .env.local up -d`. Le dossier de sortie doit se trouver dans un répertoire partagé avec Docker (sur macOS, `/private/tmp` ne l'est pas : le script le détecte et échoue).

```bash
scripts/backup.sh backups
```

Résultat : un dossier `backups/AAAAMMJJTHHMMSSZ/` contenant `database.dump`, `documents.tgz` et `SHA256SUMS`. Le script échoue si l'archive des documents est absente.

Recommandations :
- copier le dossier hors de la machine, chiffré (ex. disque chiffré ou coffre de sauvegarde) ;
- une sauvegarde qui n'a pas été restaurée au moins une fois n'est pas considérée comme valide (ARCHITECTURE §12).

## 3. Restauration (vérification)

La restauration crée une base **nommée explicitement** : aucune base existante n'est écrasée.

```bash
scripts/restore.sh backups/AAAAMMJJTHHMMSSZ postulo_restore_check
```

Le script vérifie les empreintes SHA-256 puis refuse si la base cible existe déjà.

Vérification de cohérence (exemple) :

```bash
docker compose --env-file .env.local exec -T database psql -U postulo -d postulo_restore_check -tAc \
  "select (select count(*) from application), (select count(*) from document), (select count(*) from app_user)"
```

Les compteurs doivent correspondre à ceux de la base d'origine. La base de vérification se supprime ensuite avec `dropdb` (commande explicite, jamais automatique).

Restauration des documents : extraire `documents.tgz` dans le volume, **après** avoir vérifié qu'il ne contient pas déjà les fichiers attendus :

```bash
docker run --rm -v postulo_documents_data:/dst -v "$PWD/backups/AAAAMMJJTHHMMSSZ":/src:ro alpine:3 tar xzf /src/documents.tgz -C /dst
```

Puis reconstruire l'index : `docker compose --env-file .env.local exec app php bin/console app:search:reindex`.

Restauration complète sur une machine neuve : démarrer les services de données, restaurer la base dans la base de l'application (dossier vide, après sauvegarde de sécurité), restaurer les documents, relancer `app:search:reindex`.

## 4. Déploiement HTTPS (procédure, non exécutée)

Le fichier `deploy/Caddyfile` place Caddy devant l'application : certificat TLS automatique, redirection HTTPS, en-tête HSTS. L'application envoie déjà sa politique de sécurité (CSP, `X-Frame-Options`, `nosniff`).

Vérifier la configuration :

```bash
docker run --rm -v "$PWD/deploy":/etc/caddy:ro -e DOMAIN=votre.domaine caddy:2-alpine caddy validate --config /etc/caddy/Caddyfile
```

Points à respecter avant mise en production :
- définir `APP_SECRET` et les mots de passe hors dépôt (variables d'environnement) ;
- ne publier que les ports 80 et 443 (le port 8000 de développement n'est pas exposé en production) ;
- passer la variable `APP_ENV=prod` (déjà fixée dans l'image) ;
- **licence Elasticsearch** : à confirmer avant déploiement (D-21) ;
- tester la restauration (section 3) avant la première mise en service.

## 5. Vérifications de sécurité réalisées

- `composer audit` : aucune vulnérabilité signalée à la date d'exécution.
- `npm audit` : 0 vulnérabilité (dépendances de production et de développement).
- Tests d'accès inter-utilisateurs : candidatures, contacts, documents, propositions, tâches, entretiens, export et suppression de compte.

Ces vérifications sont ponctuelles. Elles doivent être relancées avant chaque livraison.
