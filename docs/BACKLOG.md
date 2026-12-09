# Backlog

Statut : **proposition de phase 0**. Les user stories sont priorisées par phase de la roadmap. Priorités : **P0** indispensable au MVP, **P1** souhaitable dans le MVP, **P2** après MVP.

Format : `US-xxx` · titre · règles liées · critères résumés (le détail est dans `SPECIFICATIONS.md`).

Estimation : non faite en phase 0 (pas de données de vélocité). Les estimations seront ajoutées en Phase 1.

## Phase 1 : socle

| ID | Priorité | Story | Règles / UC |
|---|---|---|---|
| US-001 | P0 | En tant qu'utilisateur, je me connecte avec mon email et mon mot de passe pour accéder à mes données. | BR-01, BR-02, UC-01 |
| US-002 | P0 | En tant qu'administrateur, je crée un compte par commande, sans inscription publique. | BR-02 |
| US-003 | P0 | En tant qu'utilisateur, je me déconnecte et ma session est invalidée. | UC-01 |
| US-004 | P0 | En tant que système, je limite les tentatives de connexion. | UC-01 |
| US-005 | P0 | En tant que développeur, je lance l'application et la base avec Docker Compose. | ARCHITECTURE §10 |
| US-006 | P0 | En tant que développeur, j'applique les migrations versionnées sur une base vide. | DATABASE §1 |
| US-007 | P0 | En tant que développeur, la CI exécute lint, types, tests et build. | Tests §11 |
| US-008 | P1 | En tant qu'utilisateur, je choisis un thème clair, sombre ou système. | BR-03, DESIGN_SYSTEM §3 |
| US-009 | P0 | En tant qu'exploitant, Elasticsearch démarre avec Docker Compose et répond à un contrôle de santé. | ARCHITECTURE §16 |

## Phase 2 : entreprises, contacts, offres, candidatures, pipeline

| ID | Priorité | Story | Règles / UC |
|---|---|---|---|
| US-101 | P0 | En tant qu'utilisateur, je crée, modifie et consulte une entreprise avec son type. | BR-04, UC-02 |
| US-102 | P0 | En tant qu'utilisateur, je recherche une entreprise par nom et je la filtre par type. | UC-02 |
| US-103 | P0 | En tant qu'utilisateur, je supprime une entreprise sans candidature, après confirmation. | BR-07, UC-02 |
| US-104 | P0 | En tant qu'utilisateur, je crée un contact, rattaché ou non à une entreprise. | BR-05, UC-03 |
| US-105 | P0 | En tant qu'utilisateur, je rattache un contact à plusieurs candidatures. | BR-05, UC-03 |
| US-106 | P0 | En tant qu'utilisateur, je crée une offre rattachée à une entreprise. | BR-06, UC-04 |
| US-107 | P0 | En tant qu'utilisateur, je suis averti d'une URL d'offre déjà enregistrée. | UC-04 |
| US-108 | P0 | En tant qu'utilisateur, je crée une candidature sur une offre existante, avec pré-remplissage. | BR-09, BR-10, UC-05 |
| US-109 | P0 | En tant qu'utilisateur, je crée une candidature rattachée à une offre (refus si l'offre manque, sauf origine spontanée ou approche recruteur cochée « Sans offre »). | BR-09, UC-05 |
| US-110 | P0 | En tant qu'utilisateur, je renseigne l'entreprise cliente finale d'une candidature ESN. | BR-13, UC-05 |
| US-111 | P0 | En tant qu'utilisateur, je suis averti d'un doublon potentiel sans être bloqué. | BR-11, UC-05 |
| US-112 | P0 | En tant qu'utilisateur, je renseigne l'origine, le canal et le mode de recrutement. | BR-12 |
| US-113 | P0 | En tant qu'utilisateur, je renseigne une date d'envoi facultative, distincte de la création. | BR-08, BR-22 |
| US-114 | P0 | En tant qu'utilisateur, je vois mes candidatures en Kanban, par étape. | UC-06, DATABASE §4 |
| US-115 | P0 | En tant qu'utilisateur, je déplace une carte au glisser-déposer. | BR-16, BR-17, UC-06 |
| US-116 | P0 | En tant qu'utilisateur, je déplace une carte au clavier, avec annonces. | DESIGN_SYSTEM §2.1, UC-06 |
| US-117 | P0 | En tant qu'utilisateur, je change l'étape depuis une liste déroulante (sans glisser). | UC-06 |
| US-118 | P0 | En tant qu'utilisateur, je consulte une vue tableau des candidatures. | UC-06, DESIGN_SYSTEM §2.2 |
| US-119 | P0 | En tant qu'utilisateur, je consulte l'historique des étapes d'une candidature. | BR-16, BR-23 |
| US-120 | P0 | En tant qu'utilisateur, je clos une candidature avec un motif. | BR-18, BR-19 |
| US-121 | P0 | En tant qu'utilisateur, je consulte et j'ajoute des activités et des notes. | BR-24, BR-25, BR-26, UC-07 |
| US-122 | P0 | En tant qu'utilisateur, j'archive une candidature et je la restaure. | BR-48, UC-11 |
| US-123 | P0 | En tant qu'utilisateur, je supprime définitivement une candidature après une confirmation qui décrit son impact. | BR-49, UC-11 |
| US-124 | P0 | En tant qu'utilisateur, je filtre et trie les candidatures, et l'état des filtres est dans l'URL. | UC-13 |
| US-127 | P0 | En tant qu'utilisateur, je recherche une candidature par mots-clés (accents, pluriels et élisions gérés). | BR-67, UC-13, ARCHITECTURE §16 |
| US-128 | P0 | En tant qu'utilisateur, je vois un message clair si la recherche est indisponible, le reste de l'application restant utilisable. | BR-66, UC-13 |
| US-129 | P0 | En tant qu'exploitant, je reconstruis l'index de recherche à partir de la base par une commande. | BR-63, BR-65, ARCHITECTURE §16.5 |
| US-125 | P0 | En tant qu'utilisateur, je modifie mes étapes (renommer, réordonner, ajouter, désactiver). | BR-20, UC-18 |
| US-126 | P1 | En tant qu'utilisateur, je modifie mon fuseau horaire. | BR-03, BR-41, UC-18 |

## Phase 3 : tâches, relances, entretiens, tableau de bord

| ID | Priorité | Story | Règles / UC |
|---|---|---|---|
| US-201 | P0 | En tant qu'utilisateur, je crée une tâche avec une échéance sur une candidature. | BR-27, UC-08 |
| US-202 | P0 | En tant qu'utilisateur, je marque une tâche terminée, et sa date de réalisation est enregistrée. | BR-28, UC-08 |
| US-203 | P0 | En tant qu'utilisateur, je vois les tâches en retard, signalées par un libellé. | BR-29, UC-08 |
| US-204 | P0 | En tant qu'utilisateur, je vois l'indicateur « À relancer » sur mes cartes, sans changement d'étape. | BR-30, UC-08 |
| US-205 | P0 | En tant qu'utilisateur, je planifie un entretien avec type, horaires, lieu et participants. | BR-31, UC-09 |
| US-206 | P0 | En tant qu'utilisateur, je rédige le compte rendu d'un entretien réalisé. | BR-31, UC-09 |
| US-207 | P0 | En tant qu'utilisateur, je suis un test technique avec échéance, statut et résultat. | BR-33, UC-10 |
| US-208 | P0 | En tant qu'utilisateur, je consulte l'agenda en liste, avec échéances et entretiens à venir. | UC-17 |
| US-209 | P0 | En tant qu'utilisateur, je consulte l'agenda en calendrier mensuel et hebdomadaire. | UC-17 |
| US-210 | P0 | En tant qu'utilisateur, je consulte le tableau de bord avec les indicateurs et leurs dénominateurs. | BR-52 à BR-59, UC-12 |
| US-211 | P0 | En tant qu'utilisateur, je vois « — » plutôt que 0 % quand un dénominateur est nul. | BR-55, BR-56 |
| US-212 | P0 | En tant qu'utilisateur, j'exporte mes candidatures filtrées en CSV. | BR-50, UC-14 |
| US-213 | P1 | En tant qu'utilisateur, je reçois une vue « relances dues » distincte des « en retard ». | BR-57 |

## Phase 4 : documents, rémunération, données, accessibilité, déploiement

| ID | Priorité | Story | Règles / UC |
|---|---|---|---|
| US-301 | P0 | En tant qu'utilisateur, je téléverse un document (CV, lettre, offre, test) rattaché ou non à une candidature. | BR-43 à BR-47, UC-16 |
| US-302 | P0 | En tant qu'utilisateur, je télécharge mes documents, et seul moi peux le faire. | BR-46, UC-16 |
| US-303 | P0 | En tant qu'utilisateur, je vois la raison du refus d'un fichier (taille, type, contenu). | BR-45, UC-16 |
| US-304 | P0 | En tant qu'utilisateur, j'enregistre une proposition salariale sans écraser les précédentes. | BR-35, BR-36, BR-38, UC-15 |
| US-305 | P0 | En tant qu'utilisateur, je consulte l'historique de mes propositions avec montants exacts. | BR-36, UC-15 |
| US-306 | P1 | En tant qu'utilisateur, j'exporte toutes mes données (JSON et documents). | BR-51, UC-19 |
| US-307 | P1 | En tant qu'utilisateur, je supprime mon compte après une confirmation forte. | BR-51, UC-19 |
| US-308 | P0 | En tant qu'exploitant, je sauvegarde et je restaure la base et les documents, selon une procédure documentée. | ARCHITECTURE §12 |
| US-309 | P0 | En tant qu'exploitant, je déploie l'application derrière HTTPS. | ARCHITECTURE §13, D-14 |
| US-310 | P0 | En tant qu'utilisateur, j'utilise l'application entièrement au clavier et avec un lecteur d'écran. | DESIGN_SYSTEM §2 |
| US-311 | P1 | En tant qu'utilisateur, j'utilise l'application sur téléphone sans défilement horizontal. | DESIGN_SYSTEM §3.2 |

## Hors MVP (P2, non planifié)

| ID | Story |
|---|---|
| US-401 | Synchroniser Gmail (lecture seule, OAuth) |
| US-402 | Synchroniser Google Agenda |
| US-403 | Importer une offre depuis une URL (contenu traité comme donnée) |
| US-404 | Extension navigateur de capture d'offres |
| US-405 | Installer l'application comme PWA (installation minimale : manifest et icônes, sans service worker ni hors-ligne) |
| US-406 | Assistant IA local via Ollama (suggestions, jamais d'action automatique) |
| US-407 | Exporter une fiche ou un tableau de bord en PDF |
| US-408 | Authentification à deux facteurs |

## Propositions retenues (planifiées, à valider)

Propositions d'amélioration des pages. Priorité et phase proposées ; les critères sont dans `SPECIFICATIONS.md`, UC-20 à UC-24.

| ID | Priorité | Phase | Story | Règles / UC |
|---|---|---|---|---|
| US-501 | P1 | 3 | En tant qu'utilisateur, je vois en tête du tableau de bord les relances dues, et je les marque faites depuis cette liste. | BR-57, UC-12, UC-20, complète US-213 |
| US-502 | P1 | 3 | En tant qu'utilisateur, je vois en haut de la fiche candidature la prochaine action (tâche, entretien ou test le plus proche, avec son échéance). | BR-27, BR-30, UC-08, UC-21 |
| US-503 | P1 | 3 | En tant qu'utilisateur, je lance une recherche globale (Ctrl/Cmd + K) sur mes candidatures, entreprises et contacts. | BR-01, BR-67, UC-22, ARCHITECTURE §16 |
| US-504 | P2 | 2 | En tant qu'utilisateur, je consulte la fiche d'une entreprise avec ses candidatures actives, ses contacts et son dernier échange. | BR-04, UC-02, UC-23 |
| US-505 | P2 | 4 | En tant qu'utilisateur, je copie des modèles de messages (relance, remerciement) avec variables comme `{entreprise}`. Aucun envoi automatique. | CLAUDE.md, UC-24 |
| US-506 | P2 | 2 | En tant qu'utilisateur, j'associe un logo carré à une entreprise, affiché devant son nom dans les listes et tableaux (candidatures, offres, contacts). Réalisée. | UC-02 |

## Dette et tâches techniques transverses

| ID | Tâche | Phase |
|---|---|---|
| TECH-01 | Tests d'accès inter-utilisateurs sur chaque endpoint (scénario de non-régression) | 2 (continu) |
| TECH-02 | Vérification automatique des contraintes N+1 sur le Kanban et les listes | 2 |
| TECH-03 | Mise en place de l'index Elasticsearch `applications` : mapping, analyseur français, tests d'isolation (D-12, ARCHITECTURE §16) | 2 |
| TECH-07 | Extension de l'Elasticsearch aux index `companies` et `contacts` : mapping, synchronisation, tests d'isolation, recherche globale (US-503, UC-22, ARCHITECTURE §16.2 bis) | 3 |
| TECH-04 | Revue de dépendances et audit de sécurité | 4 |
| TECH-05 | Audit d'accessibilité avec outil automatisé et revue manuelle | 4 |
| TECH-06 | Données de démonstration fictives pour le portfolio | 4 |
