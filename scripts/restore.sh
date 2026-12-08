#!/usr/bin/env bash
# Restauration d'une sauvegarde dans une base NOMMÉE explicitement (jamais la base active par défaut).
# Usage : scripts/restore.sh <dossier_sauvegarde> <base_cible>
# La base cible doit ne pas exister : elle est créée par ce script. Aucune base existante n'est écrasée.
# Le compte root (DB_ROOT_PASSWORD, dans le conteneur) sert uniquement à créer la base cible.
set -euo pipefail

SRC="${1:?Usage: scripts/restore.sh <dossier_sauvegarde> <base_cible>}"
TARGET_DB="${2:?Indiquer la base cible (elle doit ne pas exister)}"

# Nom restreint : il est inséré dans du SQL.
[[ "$TARGET_DB" =~ ^[A-Za-z0-9_]+$ ]] || { echo "Nom de base invalide (lettres, chiffres, _ uniquement)." >&2; exit 1; }

(cd "$SRC" && shasum -a 256 -c SHA256SUMS)

EXISTS=$(docker compose --env-file .env.local exec -T -e TARGET_DB="$TARGET_DB" database \
  sh -c 'mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" -N -B -e "SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = \"$TARGET_DB\""')
if [ "$EXISTS" != "0" ]; then
  echo "Refus : la base ${TARGET_DB} existe déjà." >&2
  exit 1
fi

docker compose --env-file .env.local exec -T -e TARGET_DB="$TARGET_DB" database \
  sh -c 'mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" -e "CREATE DATABASE \`$TARGET_DB\` CHARACTER SET utf8mb4"'
docker compose --env-file .env.local exec -T -e TARGET_DB="$TARGET_DB" database \
  sh -c 'mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" "$TARGET_DB"' < "$SRC/database.sql"
echo "Base restaurée dans : ${TARGET_DB}"
echo "Pour restaurer les documents, extraire $SRC/documents.tgz dans le volume documents_data (procédure dans docs/OPERATIONS.md)."
