# Exploitation : sauvegarde, restauration, déploiement

Statut : **procédures vérifiées en local** (sauvegarde puis restauration dans une base temporaire, compteurs identiques). Le déploiement HTTPS sur un serveur réel n'a pas encore été exécuté.

## 1. Données à protéger

| Donnée | Où | Sauvegarde |
|---|---|---|
| Base MariaDB (candidatures, historiques, propositions, comptes) | volume `database_data` | `scripts/backup.sh` (dump SQL `mariadb-dump`, transaction cohérente) |
| Documents téléversés (PDF, DOCX, images) | volume `documents_data` (`/app/var/storage`) | `scripts/backup.sh` (archive `documents.tgz`) |
| Index Elasticsearch | volume `search_data` | **non sauvegardé** : dérivé de la base (BR-63), reconstruit par `php bin/console app:search:reindex` |
| Sessions | volume `sessions_data` | non sauvegardé : les utilisateurs se reconnectent |
| Secrets (`APP_SECRET`, mots de passe) | `.env.local` ou variables d'environnement | **hors sauvegarde automatique** : à conserver séparément, dans un gestionnaire de secrets |

## 2. Sauvegarde

Prérequis : la pile est démarrée avec `docker compose --env-file .env.local up -d`. Le dossier de sortie doit se trouver dans un répertoire partagé avec Docker (sur macOS, `/private/tmp` ne l'est pas : le script le détecte et échoue).

```bash
scripts/backup.sh backups
```

Résultat : un dossier `backups/AAAAMMJJTHHMMSSZ/` contenant `database.sql`, `documents.tgz` et `SHA256SUMS`. Le script échoue si l'archive des documents est absente.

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
docker compose --env-file .env.local exec -T database sh -c 'mariadb -u"$MARIADB_USER" -p"$MARIADB_PASSWORD" -N -B postulo_restore_check -e "select (select count(*) from application), (select count(*) from document), (select count(*) from app_user)"'
```

Les compteurs doivent correspondre à ceux de la base d'origine. La base de vérification se supprime ensuite avec `DROP DATABASE` (commande explicite, jamais automatique). Le compte root (`DB_ROOT_PASSWORD`) sert à la restauration ; les identifiants restent dans le conteneur.

Restauration des documents : extraire `documents.tgz` dans le volume, **après** avoir vérifié qu'il ne contient pas déjà les fichiers attendus :

```bash
docker run --rm -v postulo_documents_data:/dst -v "$PWD/backups/AAAAMMJJTHHMMSSZ":/src:ro alpine:3 tar xzf /src/documents.tgz -C /dst
```

Puis reconstruire l'index : `docker compose --env-file .env.local exec app php bin/console app:search:reindex`.

Restauration complète sur une machine neuve : démarrer les services de données, restaurer la base dans la base de l'application (dossier vide, après sauvegarde de sécurité), restaurer les documents, relancer `app:search:reindex`.

## 4. Déploiement HTTPS avec Traefik (procédure, non exécutée)

`compose.prod.yaml` ajoute Traefik devant l'application : certificat Let's Encrypt automatique, redirection HTTP vers HTTPS, en-tête HSTS. Le domaine est lu dans `APP_DOMAIN`, le contact Let's Encrypt dans `ACME_EMAIL`. Ces deux variables vont dans `.env.local` sur le serveur, jamais dans le dépôt.

Prérequis : un enregistrement DNS du domaine pointant vers le serveur, et les ports 80 et 443 ouverts (le port 80 sert au défi HTTP de Let's Encrypt).

Vérifier la configuration sans démarrer :

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file .env.local config --quiet
```

Démarrer :

```bash
docker compose -f compose.yaml -f compose.prod.yaml --env-file .env.local up -d --build
```

Points à respecter avant mise en production :
- définir `APP_SECRET` et les mots de passe hors dépôt (variables d'environnement, `.env.local`) ;
- seuls les ports 80 et 443 sont publiés ; la base n'écoute que sur 127.0.0.1 et l'application n'a plus de port publié ;
- phpMyAdmin et les autres outils de développement ne démarrent pas en production (profil `dev`) ;
- `APP_ENV=prod` est déjà fixé dans l'image ;
- le socket Docker est monté en lecture seule dans Traefik. Cet accès permet néanmoins de lire la configuration des conteneurs : à évaluer avant production (par exemple un proxy de socket en lecture seule) ;
- `deploy/Caddyfile` n'est plus utilisé par cette procédure ; il peut être supprimé après validation.

## 5. Vérifications de sécurité réalisées

- `composer audit` : aucune vulnérabilité signalée à la date d'exécution.
- `npm audit` : 0 vulnérabilité (dépendances de production et de développement).
- Tests d'accès inter-utilisateurs : candidatures, contacts, documents, propositions, tâches, entretiens, export et suppression de compte.

Ces vérifications sont ponctuelles. Elles doivent être relancées avant chaque livraison.

## 6. Démarrage automatique en local (macOS)

Ce guide décrit comment lancer la pile Postulo (application, MariaDB, Elasticsearch, Mailpit, phpMyAdmin) à l'ouverture de session sur un Mac de développement. Il s'agit d'une configuration locale : le fichier LaunchAgent est hors du dépôt.

### Fonctionnement

Un LaunchAgent exécute, à chaque ouverture de session :

1. `make colima-up` : démarre Colima s'il ne tourne pas déjà ;
2. `docker compose --env-file .env.local up -d` : démarre les conteneurs existants, **sans reconstruire l'image**.

Après une modification du code PHP ou de l'interface, relancez `make start` pour reconstruire l'image.

### Installation

Créez `~/Library/LaunchAgents/fr.postulo.stack.plist` :

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>fr.postulo.stack</string>
    <key>ProgramArguments</key>
    <array>
        <string>/bin/sh</string>
        <string>-c</string>
        <string>cd /Users/maxime/Sites/postulo &amp;&amp; make colima-up &amp;&amp; docker compose --env-file .env.local up -d</string>
    </array>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:/usr/bin:/bin</string>
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/Users/maxime/Library/Logs/postulo-stack.log</string>
    <key>StandardErrorPath</key>
    <string>/Users/maxime/Library/Logs/postulo-stack.log</string>
</dict>
</plist>
```

Puis le charger :

```sh
plutil -lint ~/Library/LaunchAgents/fr.postulo.stack.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/fr.postulo.stack.plist
```

### Vérification

```sh
launchctl print gui/$(id -u)/fr.postulo.stack | grep -E "state|last exit"
tail -n 20 ~/Library/Logs/postulo-stack.log
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/
```

### Désactivation

```sh
launchctl bootout gui/$(id -u)/fr.postulo.stack
rm ~/Library/LaunchAgents/fr.postulo.stack.plist
```

### Limites

- Le démarrage a lieu à l'ouverture de session, pas au démarrage de la machine.
- Le script suppose Colima et Docker installés via Homebrew (`/opt/homebrew/bin`).
- Si Colima ou Docker échoue, le détail est dans `~/Library/Logs/postulo-stack.log`.
