# Raccourcis de développement. Voir README.md pour le détail de chaque étape.
# Usage : `make` ou `make help` pour la liste des cibles.

COMPOSE   ?= docker compose --env-file .env.local
PHP       ?= php
CONSOLE   := $(PHP) bin/console
PHP_HOST  ?= 127.0.0.1:8000
ADMIN_EMAIL ?=
# Production (Traefik) : domaine public et contact Let's Encrypt. Non définis : valeurs de .env.local.
APP_DOMAIN ?=
ACME_EMAIL ?=
# Port hôte de phpMyAdmin (8080 et 8081 sont pris par un autre projet local).
PMA_PORT  ?= 8082
# N'exporte une variable que si elle est fournie : une valeur vide écraserait .env.local.
PROD_ENV  := $(if $(APP_DOMAIN),APP_DOMAIN='$(APP_DOMAIN)') $(if $(ACME_EMAIL),ACME_EMAIL='$(ACME_EMAIL)')
PROD_COMPOSE := $(PROD_ENV) docker compose -f compose.yaml -f compose.prod.yaml --env-file .env.local
# Traefik en local : domaine de test (*.localhost pointe vers 127.0.0.1).
LOCAL_DOMAIN ?= postulo.localhost
LOCAL_ENV := $(if $(LOCAL_DOMAIN),LOCAL_DOMAIN='$(LOCAL_DOMAIN)')
LOCAL_COMPOSE := $(LOCAL_ENV) docker compose -f compose.yaml -f compose.local.yaml --env-file .env.local

.DEFAULT_GOAL := help
.PHONY: help urls start colima-up reset-password \
	stack-up stack-down stack-logs stack-ps \
	prod-config prod-up prod-down prod-logs prod-ps prod-urls \
	local-up local-down local-ps local-urls \
	services-up services-down \
	install migrate seed reindex \
	dev-assets dev-front dev-server dev \
	create-user backup restore \
	test-db-create test-backend test-frontend test typecheck build check

help: ## Affiche cette aide
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "} {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

urls: ## Affiche les URLs des services de développement
	@echo ""
	@echo "  Application      http://127.0.0.1:8000"
	@echo "  phpMyAdmin       http://127.0.0.1:$(PMA_PORT) (utilisateur : DB_USER)"
	@echo "  MariaDB          127.0.0.1:3306 (non HTTP)"
	@echo "  Mailpit (e-mails) http://127.0.0.1:8025 (SMTP : 127.0.0.1:1025, aucun envoi externe)"
	@echo "  Elasticsearch    réseau Docker interne uniquement (non publié)"
	@echo ""
	@if [ -n "$(ADMIN_EMAIL)" ]; then echo "  Compte admin     $(ADMIN_EMAIL)"; else echo "  Compte admin     (non défini : make urls ADMIN_EMAIL=... ou variable dans le Makefile)"; fi
	@echo ""
	@echo "  Autres commandes : make help"
	@echo ""

# --- Docker (Colima) -----------------------------------------------------------

colima-up: ## Démarre Colima s'il n'est pas déjà en cours d'exécution
	@colima status >/dev/null 2>&1 && echo "Colima déjà démarré." || { echo "Démarrage de Colima..."; colima start; }

# --- Pile Docker complète ------------------------------------------------------

start: stack-up urls ## Démarre l'application complète dans Docker et affiche les URLs

stack-up: colima-up ## Démarre la pile complète (app, MariaDB, phpMyAdmin, Elasticsearch) et reconstruit l'image
	$(COMPOSE) up -d --build

stack-down: colima-up ## Arrête la pile complète (les volumes de données sont conservés)
	$(COMPOSE) down

stack-logs: colima-up ## Suit les journaux de la pile complète
	$(COMPOSE) logs -f

stack-ps: colima-up ## Affiche l'état des conteneurs
	$(COMPOSE) ps

# --- Traefik en local (HTTP, http://postulo.localhost) --------------------------

local-up: colima-up ## Démarre l'application derrière Traefik en local (http://postulo.localhost)
	$(LOCAL_COMPOSE) up -d --build

local-down: colima-up ## Arrête la pile Traefik locale (les volumes de données sont conservés)
	$(LOCAL_COMPOSE) down

local-ps: colima-up ## Affiche l'état des conteneurs de la pile Traefik locale
	$(LOCAL_COMPOSE) ps

local-urls: ## Affiche les URLs locales (application via Traefik, tableau de bord Traefik)
	@echo "  Application      http://$(LOCAL_DOMAIN)"
	@echo "  Traefik          http://127.0.0.1:8088/dashboard/"

# --- Production (Traefik, HTTPS) -----------------------------------------------
# Domaine : make prod-up APP_DOMAIN=app.exemple.fr ACME_EMAIL=ops@exemple.fr
# Ou définir APP_DOMAIN et ACME_EMAIL dans .env.local (valeurs lues par Compose).

prod-config: ## Valide la configuration de production (domaine et e-mail requis)
	$(PROD_COMPOSE) config --quiet

prod-up: colima-up ## Démarre la production derrière Traefik : make prod-up APP_DOMAIN=... ACME_EMAIL=...
	$(PROD_COMPOSE) up -d --build

prod-down: colima-up ## Arrête la production (les volumes de données sont conservés)
	$(PROD_COMPOSE) down

prod-logs: colima-up ## Suit les journaux de la production (Traefik et application)
	$(PROD_COMPOSE) logs -f traefik app

prod-ps: colima-up ## Affiche l'état des conteneurs de production
	$(PROD_COMPOSE) ps

prod-urls: ## Affiche l'URL publique configurée (APP_DOMAIN)
	@if [ -n "$(APP_DOMAIN)" ]; then echo "  Application      https://$(APP_DOMAIN)"; else echo "  Application      (APP_DOMAIN non défini : make prod-urls APP_DOMAIN=... ou variable dans .env.local)"; fi

# --- Développement local (application hors conteneur) --------------------------

services-up: colima-up ## Démarre uniquement MariaDB, phpMyAdmin, Elasticsearch et Mailpit (SMTP local)
	$(COMPOSE) up -d database phpmyadmin search mailpit

services-down: colima-up ## Arrête MariaDB, phpMyAdmin, Elasticsearch et Mailpit
	$(COMPOSE) stop database phpmyadmin search mailpit

install: ## Installe les dépendances PHP et JavaScript
	composer install
	npm install

migrate: ## Applique les migrations Doctrine
	$(CONSOLE) doctrine:migrations:migrate --no-interaction

seed: ## Crée le pipeline initial pour les comptes qui n'en ont pas (idempotent)
	$(CONSOLE) app:pipeline:seed

reindex: ## Reconstruit l'index Elasticsearch des candidatures
	$(CONSOLE) app:search:reindex

dev-assets: ## Compile l'interface en continu dans public/build (à laisser tourner)
	npx vite build --watch

dev-front: ## Interface avec rechargement à chaud sur http://127.0.0.1:5173 (API relayée vers API_TARGET, 8000 par défaut)
	npx vite --host 127.0.0.1

dev-server: ## Lance le serveur PHP sur http://127.0.0.1:8000
	$(PHP) -S $(PHP_HOST) -t public

dev: services-up migrate urls ## Prépare l'environnement puis lance le serveur (assets à lancer dans un autre terminal : make dev-assets)
	$(MAKE) dev-server

# --- Commandes métier ----------------------------------------------------------

create-user: colima-up ## Crée un compte : make create-user EMAIL=vous@example.test NAME="Votre nom"
	@test -n "$(EMAIL)" -a -n "$(NAME)" || { echo "Usage : make create-user EMAIL=... NAME=\"...\""; exit 1; }
	$(COMPOSE) exec app $(CONSOLE) app:user:create "$(EMAIL)" "$(NAME)"

reset-password: colima-up ## Réinitialise le mot de passe d'un compte : make reset-password EMAIL=vous@example.test
	@test -n "$(EMAIL)" || { echo "Usage : make reset-password EMAIL=..."; exit 1; }
	$(COMPOSE) exec app $(CONSOLE) app:user:password "$(EMAIL)"

# --- Sauvegarde ----------------------------------------------------------------

backup: ## Sauvegarde MariaDB et documents dans backups/
	scripts/backup.sh backups

restore: ## Restaure une sauvegarde : make restore DIR=backups/<dossier> DB=postulo_restore_check
	@test -n "$(DIR)" -a -n "$(DB)" || { echo "Usage : make restore DIR=backups/<dossier> DB=<base>"; exit 1; }
	scripts/restore.sh "$(DIR)" "$(DB)"

# --- Tests et vérifications ----------------------------------------------------

test-db-create: ## Crée la base de test (à faire une seule fois)
	$(CONSOLE) doctrine:database:create --if-not-exists --env=test

test-backend: ## Vérifications et tests PHP (validate, lint, schéma, PHPUnit)
	composer validate --strict
	$(CONSOLE) lint:container
	$(CONSOLE) doctrine:schema:validate --skip-sync
	$(PHP) bin/phpunit

typecheck: ## Vérification de types TypeScript
	npm run typecheck

test-frontend: ## Tests Vitest
	npm test

build: ## Build de production de l'interface (typecheck inclus)
	npm run build

test: test-backend test-frontend ## Tous les tests (PHP et front)

check: test-backend typecheck test-frontend build ## Ensemble des vérifications, comme la CI
