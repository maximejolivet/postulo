#!/usr/bin/env bash
# Sauvegarde : dump PostgreSQL (format custom) + archive des documents.
# Usage : scripts/backup.sh <dossier_de_sortie>   (dossier situé dans un répertoire partagé avec Docker)
# Prérequis : stack Docker démarrée avec --env-file .env.local (service « database », volume des documents).
set -euo pipefail

OUT="${1:?Usage: scripts/backup.sh <dossier_de_sortie>}"
PROJECT="${COMPOSE_PROJECT_NAME:-postulo}"
DB_USER="${POSTGRES_USER:-postulo}"
DB_NAME="${POSTGRES_DB:-postulo}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="${OUT%/}/${STAMP}"

mkdir -p "$DEST"
docker compose --env-file .env.local exec -T database pg_dump -Fc -U "$DB_USER" -d "$DB_NAME" > "$DEST/database.dump"
docker run --rm -v "${PROJECT}_documents_data:/src:ro" -v "$(cd "$DEST" && pwd):/dst" alpine:3 \
  tar czf /dst/documents.tgz -C /src .
# Contrôle : une archive absente signifie que le montage Docker n'a pas été partagé (ex. /private/tmp sur macOS).
[ -s "$DEST/documents.tgz" ] || { echo "Échec : archive des documents absente. Utiliser un dossier partagé avec Docker." >&2; exit 1; }
(cd "$DEST" && shasum -a 256 database.dump documents.tgz > SHA256SUMS)

echo "Sauvegarde créée : $DEST"
