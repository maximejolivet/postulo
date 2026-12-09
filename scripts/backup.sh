#!/usr/bin/env bash
# Sauvegarde : dump MariaDB (SQL, transaction cohérente) + archive des documents.
# Usage : scripts/backup.sh <dossier_de_sortie>   (dossier situé dans un répertoire partagé avec Docker)
# Prérequis : stack Docker démarrée avec --env-file .env.local (service « database », volume des documents).
# Les identifiants restent dans le conteneur : le script ne lit aucun secret.
set -euo pipefail

OUT="${1:?Usage: scripts/backup.sh <dossier_de_sortie>}"
PROJECT="${COMPOSE_PROJECT_NAME:-postulo}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="${OUT%/}/${STAMP}"

mkdir -p "$DEST"
docker compose --env-file .env.local exec -T database \
  sh -c 'mariadb-dump --single-transaction --routines -u"$MARIADB_USER" -p"$MARIADB_PASSWORD" "$MARIADB_DATABASE"' > "$DEST/database.sql"
docker run --rm -v "${PROJECT}_documents_data:/src:ro" -v "$(cd "$DEST" && pwd):/dst" alpine:3 \
  tar czf /dst/documents.tgz -C /src .
# Contrôle : une archive absente signifie que le montage Docker n'a pas été partagé (ex. /private/tmp sur macOS).
[ -s "$DEST/documents.tgz" ] || { echo "Échec : archive des documents absente. Utiliser un dossier partagé avec Docker." >&2; exit 1; }
[ -s "$DEST/database.sql" ] || { echo "Échec : dump de la base vide ou absent." >&2; exit 1; }
(cd "$DEST" && shasum -a 256 database.sql documents.tgz > SHA256SUMS)

echo "Sauvegarde créée : $DEST"
