#!/usr/bin/env bash
# Restauration d'une sauvegarde dans une base NOMMÉE explicitement (jamais la base active par défaut).
# Usage : scripts/restore.sh <dossier_sauvegarde> <base_cible>
# La base cible doit ne pas exister : elle est créée par ce script. Aucune base existante n'est écrasée.
set -euo pipefail

SRC="${1:?Usage: scripts/restore.sh <dossier_sauvegarde> <base_cible>}"
TARGET_DB="${2:?Indiquer la base cible (elle doit ne pas exister)}"
DB_USER="${POSTGRES_USER:-postulo}"

(cd "$SRC" && shasum -a 256 -c SHA256SUMS)

if docker compose --env-file .env.local exec -T database psql -U "$DB_USER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${TARGET_DB}'" | grep -q 1; then
  echo "Refus : la base ${TARGET_DB} existe déjà." >&2
  exit 1
fi

docker compose --env-file .env.local exec -T database createdb -U "$DB_USER" "$TARGET_DB"
docker compose --env-file .env.local exec -T database pg_restore --no-owner -U "$DB_USER" -d "$TARGET_DB" < "$SRC/database.dump"
echo "Base restaurée dans : ${TARGET_DB}"
echo "Pour restaurer les documents, extraire $SRC/documents.tgz dans le volume documents_data (procédure dans docs/OPERATIONS.md)."
