# Roadmap

Statut global : **Phase 4 livrée** (documents, propositions salariales, export et suppression de compte, en-têtes de sécurité, audit d'accessibilité automatisé, sauvegarde et restauration vérifiées). Déploiement HTTPS réel à faire. Phases 0 à 3 terminées (limites dans `README.md`). (décisions D-01 à D-20 validées selon les recommandations par défaut, le 2026-11-30). La phase 1 n'a pas encore démarré.

Source : CLAUDE.md, section « Roadmap ». Les ajustements proposés sont signalés et listés dans `PHASE0_REVIEW.md`.

## Vue d'ensemble

| Phase | Objet | Statut | Critère de sortie |
|---|---|---|---|
| 0 | Spécifications, architecture, modèle, règles, design system, backlog | **En cours** | Validation écrite de ce dossier |
| 1 | Socle : Docker, Symfony, React, PostgreSQL, authentification, migrations, CI | À faire | Connexion fonctionnelle, migrations rejouables, CI verte |
| 2 | Entreprises, contacts, offres, candidatures, pipeline, historique | À faire | Parcours UC-02 à UC-07 et UC-11 testés |
| 3 | Tâches, relances, entretiens, tests techniques, agenda, tableau de bord | À faire | UC-08 à UC-10, UC-12 à UC-14, UC-17 testés |
| 4 | Documents, rémunération, export complet, accessibilité, sécurité, déploiement | À faire | UC-15, UC-16, UC-19 ; audit d'accessibilité et de sécurité |
| 5 | Hors MVP, après validation : Gmail, Google Agenda, import d'offres, extension, PWA, IA locale, PDF | Non planifié | Décision utilisateur par fonctionnalité |

## Phase 0 : spécifications et cadrage

**Objectif** : disposer d'un dossier de conception validé avant toute ligne de code applicatif.

Livrables :
- [x] Inspection du dépôt (dépôt contenant uniquement `CLAUDE.md`, pas de Git).
- [x] `SPECIFICATIONS.md` : cas d'usage, critères d'acceptation.
- [x] `ARCHITECTURE.md` : architecture, stack candidate, décisions proposées, risques.
- [x] `DATABASE.md` : modèle relationnel, contraintes, index.
- [x] `BUSINESS_RULES.md` : règles métier numérotées.
- [x] `DESIGN_SYSTEM.md` : principes, accessibilité, tokens, composants.
- [x] `BACKLOG.md` : user stories priorisées par phase.
- [x] `ROADMAP.md` (ce document).
- [x] `PHASE0_REVIEW.md` : incohérences, améliorations, décisions à valider.
- [ ] Maquettes (wireframes ou haute fidélité) : **non réalisées**, voir `DESIGN_SYSTEM.md`, section 9.
- [x] Validation des décisions D-01 à D-20 (`PHASE0_REVIEW.md`), selon les recommandations par défaut.
- [ ] Vérification de la compatibilité des versions de la stack : **non réalisée** (reportée en Phase 1).

Sortie : validation écrite de l'utilisateur sur les décisions D-xx et sur l'ordre des phases.

## Phase 1 : socle

**Objectif** : une application vide mais exploitable, bien outillée.

État au 2026-11-30 : authentification, CSRF, limitation, commande de création, migration initiale, interface React servie par Symfony, pile Docker (PostgreSQL 18, Elasticsearch 9.5.7, application), tests PHPUnit et Vitest, CI. Les points non faits sont listés dans `README.md`, section « Limites de la phase 1 ».

Contenu :
- Dépôt structuré (`src/`, `assets/`, `migrations/`, `tests/`, `docs/`, `public/`).
- Docker Compose : application, PostgreSQL et Elasticsearch (single-node, port non publié). Commandes documentées dans `README.md`.
- Symfony, Doctrine, migrations versionnées. React, TypeScript strict, Vite, Tailwind 4, gabarit TailAdmin React (composants repris localement).
- Authentification : formulaire, session sécurisée, CSRF, limitation des tentatives. Commande de création de compte (D-01).
- Données initiales du pipeline (migration de données fictives ou seed sans donnée personnelle).
- Versions figées consignées dans `docs/VERSIONS.md`.
- CI : lint PHP et TypeScript, analyse statique, PHPUnit, Vitest, build.
- `.env.example` sans secret ; `README.md` avec installation, démarrage, tests.

Critères de sortie :
- `docker compose up` démarre l'application ; la connexion fonctionne.
- Les migrations s'exécutent sur une base vide et sont rejouables.
- La CI exécute les vérifications listées, avec résultats réels.

## Phase 2 : entreprises, candidatures, pipeline

**Objectif** : le cœur du CRM utilisable au quotidien.

Contenu :
- CRUD entreprises, contacts, offres (UC-02 à UC-04).
- Création de candidature, y compris spontanée et ESN (UC-05).
- Kanban avec glisser-déposer, alternative clavier et vue tableau (UC-06).
- Historique des étapes, activités et notes (UC-07).
- Archivage, suppression confirmée (UC-11).
- Recherche plein texte Elasticsearch avec analyseur français, commande de réindexation, et filtres sur les candidatures (UC-13, partie candidatures).
- Paramètres : étapes configurables, fuseau, thème (UC-18).

Critères de sortie :
- Les sept scénarios prioritaires de `SPECIFICATIONS.md`, section 5, sont couverts par des tests (les trois premiers au moins).
- Un accès inter-utilisateurs est refusé sur chaque ressource créée.

## Phase 3 : tâches, relances, entretiens, tableau de bord

**Objectif** : ne plus rien oublier.

Contenu :
- Tâches et relances, indicateur « À relancer » (UC-08).
- Entretiens et tests techniques (UC-09, UC-10).
- Agenda : liste et calendrier (UC-17).
- Tableau de bord avec dénominateurs explicites (UC-12).
- Export CSV (UC-14). *Ajustement proposé : voir I-16.*

Critères de sortie :
- Scénario « relance en retard » couvert.
- Chaque indicateur du tableau de bord a un test sur ses cas limites (dénominateur nul, période vide).

## Phase 4 : documents, rémunération, sécurité, accessibilité, déploiement

**Objectif** : compléter le MVP et le rendre publiable en auto-hébergement.

Contenu :
- Documents : téléversement, stockage privé, téléchargement contrôlé (UC-16).
- Propositions salariales (UC-15).
- Export et suppression des données du compte (UC-19).
- Revue de sécurité (en-têtes, CSP, dépendances, sessions).
- Audit d'accessibilité (clavier, lecteur d'écran, contrastes).
- Procédure de sauvegarde et de restauration, testée.
- Déploiement auto-hébergé derrière HTTPS (D-14).

Critères de sortie :
- Téléchargement non autorisé refusé (scénario prioritaire 7).
- Sauvegarde restaurée avec succès sur une instance de test.
- Aucun constat bloquant de l'audit d'accessibilité.

## Phase 5 : hors MVP (après validation)

Chaque fonctionnalité fera l'objet d'une décision séparée. Principe commun : **aucun envoi automatique** de candidature ou de relance sans validation (BR-61).

- Gmail et Google Agenda : OAuth, permissions minimales, lecture seule en premier.
- Import d'offres depuis une URL : contenu traité comme donnée, jamais comme instruction (BR-60).
- Extension navigateur.
- PWA : installation minimale livrée (manifest et icônes, `public/manifest.webmanifest`) ; hors-ligne et service worker non traités.
- Assistant IA local via Ollama.
- Export PDF.

## Risques de planification

| Risque | Effet | Parade |
|---|---|---|
| Phase 0 trop longue (dossier trop détaillé) | Retard | Valider les décisions D-xx en priorité, puis ajuster |
| Incompatibilité de versions en Phase 1 | Retard de la Phase 1 | Vérification dès le début de Phase 1, avant installation |
| Kanban accessible plus complexe que prévu | Retard Phase 2 | Vue tableau livrée en premier comme repli |
| Dashboard et règles de calcul mal compris | Indicateurs faux | Définitions BR-52 à BR-59 validées avant implémentation |
