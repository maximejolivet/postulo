# Phase 0 : revue, incohérences et décisions à valider

Ce document accompagne la phase 0. Il liste ce qui doit être **validé par l'utilisateur** avant la Phase 1 : les incohérences relevées dans `CLAUDE.md`, les améliorations proposées et les décisions à prendre. Rien n'a été implémenté.

## 1. Résumé

- Le dépôt ne contenait que `CLAUDE.md` (pas de code, pas de Git, pas de README). La phase 0 part donc de zéro.
- Les documents de phase 0 sont dans `docs/` : `SPECIFICATIONS.md`, `ARCHITECTURE.md`, `DATABASE.md`, `BUSINESS_RULES.md`, `DESIGN_SYSTEM.md`, `ROADMAP.md`, `BACKLOG.md`, et ce fichier.
- Les décisions ci-dessous ont une **recommandation par défaut** : si l'utilisateur ne répond pas point par point, ces défauts sont ceux qui seront appliqués en Phase 1, et ils seront indiqués comme tels.
- Non réalisé en phase 0 : maquettes, vérification des versions de la stack (voir section 5).

## 2. Incohérences et ambiguïtés de `CLAUDE.md`

| ID | Sujet | Constat | Proposition |
|---|---|---|---|
| I-01 | Mono ou multi-utilisateur | « Pas d'inscription publique » et « données isolées par utilisateur » : le modèle suppose plusieurs comptes, mais l'usage décrit est personnel. | Modèle multi-comptes (`owner_id` partout), création par commande, pas d'inscription. Voir D-01. |
| I-02 | Catégories d'étapes | Trois catégories (ouverte, gagnée, perdue) sont demandées, mais « En pause / vivier » n'entre dans aucune. | Ajouter la catégorie `suspendue`. Voir D-05. |
| I-03 | Entretien en double | « Entretien » est un type d'`Activity` **et** une entité `Interview`. | Un entretien n'est pas une activité (BR-24). Une création d'entretien peut générer une activité facultative. |
| I-04 | Relations polymorphes | `Activity`, `Task` et `Document` sont rattachés à « candidature ou entreprise » sans précision technique. | Pas de couple `target_type`/`target_id`. FK nullables et `CHECK` (DEC-006). |
| I-05 | Client final (ESN) | « Entreprise cliente finale facultative » peut signifier une entreprise de type « client final » ou un champ dédié. | Champ `end_client_company_id` sur la candidature, pointant vers une entreprise, distincte de la recruteuse (BR-13). Voir D-06. |
| I-06 | Intitulé dupliqué | `Application` et `JobOffer` ont tous deux un intitulé. | Intitulé obligatoire sur la candidature, pré-rempli depuis l'offre et modifiable (BR-10). |
| I-07 | « Position » dans la transaction | « Chaque changement d'étape et de position est persisté de façon transactionnelle » : la notion de position n'est pas définie (ordre dans la colonne Kanban ?). | `kanban_position` séparée de l'étape, réindexée dans la même transaction (BR-16). |
| I-08 | Date ou instant | Les échéances de tâches et de tests, la date d'envoi et la date de réception ne précisent pas si elles ont une heure. | Règle générale : jour = `DATE`, instant = `TIMESTAMPTZ` UTC (BR-40). Les tâches ont `due_on` obligatoire et `due_at` facultatif. |
| I-09 | Montants | « Décimaux exacts ou centimes entiers » : deux options sont proposées sans choix. | `NUMERIC(12,2)` en base et value object côté PHP. Voir D-03. |
| I-10 | « Clôturée » et « archivage » | « Candidature clôturée » n'est pas défini. Aucun motif de clôture n'est listé. | Clôturée = étape `gagnée` ou `perdue` (BR-19), motif obligatoire. Archivée = flag distinct (BR-48). |
| I-11 | « À relancer » | Indicateur calculé « à partir des tâches » sans règle précise. | Règle : tâche `relance` à faire, échue, sur candidature ouverte (BR-30). Règle optionnelle « sans activité depuis N jours » à valider. |
| I-12 | Indicateurs du tableau de bord | « Relances dues » et « en retard » ne sont pas distingués. La notion de « réponse » n'est pas définie. | Définitions BR-52 à BR-59, avec dénominateurs. Réponse = transition vers une étape hors pré-envoi ou clôture. |
| I-13 | Propositions salariales et étapes | Le statut de la proposition n'est pas défini, et son lien avec l'étape « Proposition salariale » n'est pas précisé. | Statuts BR-39. L'étape ne change jamais automatiquement. |
| I-14 | Documents et offres | Le type de document « offre » fait double emploi avec `JobOffer`. Un document peut-il être rattaché à une entreprise ou un contact ? | Documents rattachés à une candidature ou sans rattachement (bibliothèque). Le type « offre » sert aux PDF d'annonce conservés. Voir D-07 si besoin. |
| I-15 | Fuseau horaire | « Afficher par défaut en Europe/Paris » et « fuseau de l'utilisateur » coexistent. | Fuseau de l'utilisateur, défaut `Europe/Paris` (BR-03). |
| I-16 | Périmètre MVP et roadmap | Le MVP inclut l'export CSV et la recherche (point 6), mais la roadmap les place en phase 3 (export) ou n'en parle pas. L'accessibilité WCAG est listée en phase 4 alors que CLAUDE.md demande de la viser dès le départ. | Recherche des candidatures en phase 2, export CSV en phase 3, accessibilité **continue** dès la phase 2 avec un audit en phase 4. Voir section 4. |
| I-17 | Documentation attendue | `README.md` est listé dans « Documentation attendue » sans phase. La phase 0 exige aussi des maquettes, non fournies. | README créé en phase 1 (il décrit des commandes réelles). Maquettes : voir D-18. |
| I-18 | Versions | « Choisir et documenter les versions exactes après vérification » : c'est une tâche de phase 1, mais la phase 0 ne peut pas figer les versions sans vérification. | Versions reportées en phase 1 (DEC-009). Aucune version n'est annoncée dans les documents de phase 0. |
| I-19 | Portfolio et données personnelles | Le projet doit servir de portfolio, mais il traite des données personnelles réelles. | Données de démonstration fictives uniquement (TECH-06). Mode démo à envisager. |
| I-20 | Champs calculés du Kanban | « Dernier échange », « prochaine action » et « priorité » sur la carte ne sont pas définis (la priorité n'a pas de valeurs). | Dernier échange = dernière activité `occurred_at`. Prochaine action = tâche à faire la plus proche. Priorité : `basse`, `normale`, `haute` (BR-14). |
| I-21 | Étapes pré-envoi | Une candidature peut-elle exister avant envoi ? | Oui : « Entreprise identifiée » et « À contacter » sont des étapes ouvertes sans `sent_on` (BR-21). Mise à jour : « Dossier de compétences » s'ajoute à ces étapes (position 2 du pipeline initial). |
| I-22 | Étape et date d'envoi | « Candidature envoyée » (étape) et `sent_on` (date) peuvent se contredire. | Pas de synchronisation automatique ; avertissement non bloquant (BR-22). Décision possible : renseigner `sent_on` automatiquement au passage à l'étape (D-08). |

## 3. Améliorations proposées

- **Sécurité** : CSRF sur toutes les mutations, y compris JSON ; erreurs de connexion génériques ; réponse `404` pour les ressources d'un autre utilisateur (BR-01).
- **Intégrité** : contraintes `CHECK` en base (dates, montants, motifs de clôture, rattachements) en plus des validations applicatives.
- **Historique** : `stage_history` est append-only et conservé à l'archivage ; seule la suppression définitive l'efface, après confirmation.
- **Accessibilité** : un modèle de glisser-déposer clavier précis (DESIGN_SYSTEM §2.1) et une vue tableau livrée avant le Kanban complet, comme repli.
- **Simplicité** : pas de SSR, pas de file de messages, pas de 2FA ni d'i18n en MVP (DEC-008, D-13). Elasticsearch est accepté par décision utilisateur, avec un index dérivé et reconstructible (DEC-010).
- **Qualité** : tests de comptage de requêtes pour prévenir les N+1 ; tests d'accès inter-utilisateurs dès la phase 2.
- **Exploitation** : sauvegardes testées par restauration, pas seulement planifiées.

## 4. Ajustements au plan de la roadmap

| Élément | Plan CLAUDE.md | Proposition | Raison |
|---|---|---|---|
| Recherche et filtres | Phase 3 (implicite) | Phase 2 pour les candidatures | Indispensable pour un Kanban de plusieurs dizaines de cartes |
| Export CSV | Phase 4 (export) | Phase 3 | Cohérence avec le MVP point 6 |
| Accessibilité | Phase 4 | Continue dès la phase 2, audit en phase 4 | CLAUDE.md impose WCAG 2.2 AA ; un audit tardif coûte cher |
| Maquettes | Phase 0 | Avant la phase 2 (Kanban et fiche) | Les maquettes n'ont pas été produites en phase 0 |

## 5. Ce qui n'a pas été fait (et pourquoi)

- **Maquettes** : non réalisées. Les principes et composants sont dans `DESIGN_SYSTEM.md`. Décision D-18.
- **Versions de la stack** : aucune version n'est affirmée dans ces documents. La vérification de compatibilité (PHP, Symfony, Doctrine, PostgreSQL, Node, React, Vite, Tailwind, shadcn/ui, dnd-kit) sera faite en phase 1, avant toute installation, et consignée dans `docs/VERSIONS.md`.
- **README.md** : reporté en phase 1, car il doit décrire des commandes qui existent réellement.
- **Git** : le dépôt n'est pas initialisé. Aucun commit n'a été créé. À décider avec l'utilisateur (D-19).

## 6. Décisions à valider

Chaque décision indique la **recommandation par défaut**. Une réponse « OK » valide la recommandation.

**Statut : D-01 à D-20 validés selon les recommandations par défaut, le 2026-11-30.**
**Modifications du 2026-11-30 sur demande utilisateur :** D-12 révisé (Elasticsearch au lieu de PostgreSQL seul), D-13 précisé (français seul, y compris analyseurs), D-21 ajouté (licence, à confirmer).

| ID | Décision | Recommandation | Alternative |
|---|---|---|---|
| D-01 | Modèle de comptes | Multi-comptes isolés (`owner_id`), création par commande CLI, pas d'inscription | Compte unique codé en dur (plus simple, mais moins propre pour un portfolio) |
| D-02 | Identifiants | `bigint` identity, contrôle d'appartenance systématique | UUID v7 (plus opaques, un peu plus lourds) |
| D-03 | Montants | `NUMERIC(12,2)` en base, value object côté PHP, chaînes en JSON | Centimes entiers (`bigint`) |
| D-04 | Dates | `DATE` pour les jours, `TIMESTAMPTZ` UTC pour les instants | Tout en `TIMESTAMPTZ` (plus uniforme, plus de risque d'erreur de fuseau) |
| D-05 | Catégories d'étapes | `ouverte`, `suspendue` (« En pause / vivier »), `gagnée`, `perdue` | Ajouter un simple indicateur « en pause » sur une étape ouverte |
| D-06 | Client final ESN | Champ facultatif `end_client_company_id` sur la candidature | Type « client final » seul, sans lien dédié |
| D-07 | Documents hors candidature | Bibliothèque personnelle autorisée | Documents uniquement rattachés à une candidature |
| D-08 | Date d'envoi | Saisie manuelle, avertissement de cohérence | Renseigner `sent_on` automatiquement au passage à « Candidature envoyée » |
| D-09 | Fichiers | Hors `public/`, PDF/DOCX/PNG/JPEG, 10 Mo max, MIME vérifié par contenu | Liste plus large (images, ODT) ; taille différente |
| D-10 | Export CSV | UTF-8 avec BOM, séparateur `;`, en-têtes français | Séparateur `,` (standard, moins adapté à Excel en français) |
| D-11 | Suppression entreprise ou contact | Entreprise refusée si liée à une candidature ; contact supprimé et détaché | Suppression en cascade avec confirmation renforcée |
| D-12 | Recherche (révisé) | **Elasticsearch** : index dérivé de PostgreSQL, PostgreSQL reste la source de vérité, analyseur français (ARCHITECTURE §16, DEC-010) | PostgreSQL seul (`ILIKE`, GIN) |
| D-13 | Langue (précisé) | **Français seul** : interface, messages d'erreur et analyseurs de recherche ; aucun framework i18n | Framework i18n dès le MVP |
| D-14 | Déploiement | Docker Compose, reverse proxy HTTPS (Caddy proposé), auto-hébergement | Autre reverse proxy, hébergement distant |
| D-15 | Nom du projet | Nom de travail « postulo » (nom du dossier), nom commercial à définir | Choisir le nom commercial avant la Phase 1 |
| D-16 | Tests E2E | Non en MVP ; ajout si les parcours critiques ne sont plus couverts | Playwright dès la Phase 2 |
| D-17 | Versions de la stack | Figées en Phase 1 dans `docs/VERSIONS.md`, après vérification | Figer maintenant (impossible sans vérification) |
| D-18 | Maquettes | Wireframes décrits dans `DESIGN_SYSTEM.md`, validation avant la Phase 2 | Maquettes haute fidélité dans un outil à choisir |
| D-19 | Git | Initialiser le dépôt Git en Phase 1 (premier commit validé par l'utilisateur) | Initialiser maintenant |
| D-20 | Priorité du tableau de bord | Pas de graphique en MVP ; tableaux et indicateurs chiffrés. Recharts seulement si besoin réel. | Graphiques dès la Phase 3 |
| D-21 | Licence d'Elasticsearch | **À confirmer.** Elasticsearch, comme demandé ; vérifier la licence applicable à un auto-hébergement avant installation. | OpenSearch (Apache 2.0) si la licence pose problème |

## 7. Risques identifiés

| Risque | Probabilité | Impact | Mitigation |
|---|---|---|---|
| Incompatibilité de versions de la stack | Moyenne | Élevé | Vérification avant installation (Phase 1) |
| Règles de calcul du tableau de bord mal comprises | Moyenne | Moyen | Validation des définitions BR-52 à BR-59 avant Phase 3 |
| Kanban accessible plus long à réaliser | Moyenne | Moyen | Vue tableau livrée comme repli |
| Fuite de données entre utilisateurs | Faible à moyenne | Élevé | Contrôle d'appartenance systématique et tests dédiés |
| Perte de documents ou de base | Faible | Élevé | Sauvegardes et restauration testées (Phase 4, mais procédure dès la Phase 2) |
| Données personnelles dans un dépôt public (portfolio) | Moyenne | Élevé | Fixtures fictives, `.env` ignoré, vérification avant publication |
| Sur-ingénierie | Moyenne | Moyen | Refus explicite de SSR, file, microservices (DEC-008) |
| Elasticsearch : consommation mémoire, désynchronisation avec PostgreSQL, licence | Moyenne | Moyen | Index dérivé, réindexation par commande, dégradation gracieuse (BR-63, BR-66), licence à confirmer (D-21) |

## 8. Questions à l'utilisateur

Ordre de priorité des réponses :

1. Valider ou modifier les décisions D-01 à D-20 (la plupart peuvent être acceptées telles quelles).
2. Confirmer les catégories d'étapes (I-02, D-05) et la règle « À relancer » (I-11).
3. Confirmer le périmètre de la recherche et de l'export dans la roadmap (I-16).
4. Indiquer si le projet doit être utilisé par une seule personne ou par plusieurs comptes (I-01, D-01).
5. Choisir la méthode des maquettes (D-18), et le nom commercial quand il sera défini (D-15).

Une fois ces réponses reçues, la Phase 1 pourra commencer : vérification des versions, consignation dans `docs/VERSIONS.md`, initialisation du dépôt et du socle, dans cet ordre.
