# Spécifications fonctionnelles

Statut : **proposition de phase 0**, à valider. Ce document décrit les cas d'usage du MVP et leurs critères d'acceptation. Les règles métier détaillées sont dans `BUSINESS_RULES.md` ; le modèle de données dans `DATABASE.md`.

## 1. Vision

Un CRM personnel pour une recherche d'emploi : centraliser les candidatures (sur offre ou spontanées), les contacts, les relances, les entretiens, les tests techniques et les propositions salariales. Auto-hébergeable, en français, avec un bon niveau d'accessibilité. Il doit aussi servir de vitrine professionnelle (portfolio), ce qui impose des données de démonstration entièrement fictives (`[À VALIDER]` I-19).

## 2. Utilisateur et contexte

- **Utilisateur principal** : une personne qui cherche un emploi et gère plusieurs dizaines de candidatures en parallèle, avec des relances et des entretiens à suivre.
- **Contexte** : usage personnel, sur ordinateur et parfois sur téléphone (consultation de l'agenda et des relances).
- **Hors cible MVP** : équipes, recruteurs, plusieurs utilisateurs partageant des données.

## 3. Périmètre

### 3.1 Inclus (MVP)

Correspond au périmètre de CLAUDE.md, « Périmètre MVP », complété par les cas d'usage ci-dessous.

### 3.2 Exclus (Phase 5 ou plus tard)

- Synchronisation Gmail et Google Agenda (OAuth, permissions minimales).
- Import automatique d'offres depuis une URL.
- Extension navigateur, PWA.
- Assistant IA local (Ollama).
- Export PDF.
- Envoi automatique de candidatures ou de relances (interdit sans validation, BR-61).
- Inscription publique, équipes, partage entre utilisateurs, 2FA.

## 4. Cas d'usage

Format : identifiant, priorité (P0 indispensable au MVP, P1 souhaitable, P2 après MVP), phase de la roadmap, critères d'acceptation.

### UC-01 Se connecter (P0, Phase 1)

Acteur : utilisateur créé par la commande d'administration.

Critères :
- Une connexion valide ouvre une session et redirige vers le tableau de bord.
- Un mot de passe incorrect affiche un message générique, sans révéler si l'email existe.
- Après N tentatives échouées dans une fenêtre donnée, la connexion est temporairement refusée (rate limiting, BR-02, section 7 d'ARCHITECTURE).
- La déconnexion invalide la session.
- Aucune page d'inscription n'est accessible.

### UC-02 Gérer les entreprises (P0, Phase 2)

Critères :
- Créer, modifier, consulter une entreprise avec son type (BR-04).
- Lister les entreprises avec recherche par nom et filtre par type.
- Supprimer une entreprise liée à une candidature est refusé avec un message explicite (BR-07).
- Une entreprise sans candidature peut être supprimée après confirmation.

### UC-03 Gérer les contacts (P0, Phase 2)

Critères :
- Créer un contact avec nom obligatoire ; entreprise, fonction, email, téléphone, LinkedIn facultatifs.
- Un contact peut être associé à plusieurs candidatures (BR-05).
- Un email mal formé est refusé avec un message d'erreur associé au champ.

### UC-04 Gérer les offres (P0, Phase 2)

Critères :
- Créer une offre rattachée à une entreprise, avec intitulé obligatoire.
- Une URL source en doublon d'une offre existante déclenche un avertissement, non bloquant.
- Les montants annoncés respectent BR-36 (exacts, sans flottant).

### UC-05 Créer une candidature (P0, Phase 2)

Acteur : utilisateur.

Cas nominaux :
- **Sur offre** : sélectionner l'offre ; l'entreprise et l'intitulé sont pré-remplis ; l'origine est « offre ».
- **Spontanée** : entreprise rattachée, sans offre (case « Sans offre »), origine « spontanée » (BR-09).
- **ESN ou cabinet** : entreprise recruteuse et client final facultatif, distinct (BR-13).

Critères :
- Une candidature peut être créée sans date d'envoi (BR-08).
- Une candidature est toujours rattachée à une offre (BR-09).
- Si une candidature non archivée existe déjà pour la même entreprise et le même intitulé, un avertissement s'affiche ; l'utilisateur peut tout de même enregistrer (BR-11).
- La candidature apparaît à l'étape initiale choisie, dans une seule transaction avec son entrée d'historique.

### UC-06 Faire évoluer une candidature dans le pipeline (P0, Phase 2)

Cas nominaux :
- Glisser-déposer une carte d'une colonne à une autre.
- Alternative clavier : sélectionner la carte, la déplacer avec les flèches, valider avec Entrée, annuler avec Échap.
- Alternative sans drag : changer l'étape depuis la fiche ou la vue tableau (liste déroulante).

Critères :
- Le changement est persisté dans une transaction avec son historique (BR-16).
- Un échec réseau restaure la position d'origine et affiche une erreur explicite.
- Toute étape est atteignable depuis toute autre, y compris un retour en arrière (BR-17).
- L'annonce vocale (aria-live) indique la nouvelle position après chaque déplacement.
- Passer à une étape « gagnée » ou « perdue » demande un motif de clôture (BR-19).

### UC-07 Journal d'activités et notes (P0, Phase 2)

Critères :
- Ajouter une activité (appel, email, message LinkedIn, note, autre) sur une candidature ou une entreprise, avec date et contenu.
- Les activités sont affichées dans l'ordre chronologique inverse, sur la fiche candidature.
- Une activité peut citer un ou plusieurs contacts (BR-25).
- Une modification d'activité est tracée (date de modification).

### UC-08 Tâches et relances (P0, Phase 3)

Critères :
- Créer une tâche avec titre, type, échéance (date) rattachée à une candidature ou une entreprise.
- Marquer une tâche terminée renseigne sa date de réalisation ; la rouvrir l'efface (BR-28).
- Une tâche échue non terminée apparaît comme « en retard » dans la liste des tâches et dans le tableau de bord (BR-29).
- Une candidature ouverte avec une relance échue affiche l'indicateur « À relancer » sur sa carte Kanban, sans modifier son étape (BR-30).
- Plusieurs tâches peuvent coexister sur une même candidature (BR-34).

### UC-09 Entretiens (P0, Phase 3)

Critères :
- Créer un entretien avec type, début et fin, lieu ou URL, participants.
- La fin doit être postérieure au début ; sinon erreur associée au champ.
- Créer un entretien ne modifie pas l'étape (BR-32) ; l'interface le suggère sans l'imposer.
- Le compte rendu peut être saisi après l'entretien.
- Les entretiens à venir apparaissent dans l'agenda.

### UC-10 Tests techniques (P0, Phase 3)

Critères :
- Créer un test avec plateforme, consignes, échéance facultative, statut et résultat (BR-33).
- Un test dont l'échéance est dépassée et dont le statut est « à réaliser » apparaît comme en retard.
- Le résultat est libellé en toutes lettres ; la couleur ne suffit jamais (accessibilité).

### UC-11 Archiver, restaurer, supprimer une candidature (P0, Phase 2)

Critères :
- Archiver retire la candidature des vues actives sans rien supprimer (BR-48).
- Un filtre « archivées » permet de les retrouver et de les restaurer.
- La suppression définitive demande une confirmation explicite et indique ce qui sera supprimé (BR-49).
- Une action destructive n'est jamais exécutée sur un simple clic sans confirmation.

### UC-12 Tableau de bord (P0, Phase 3)

Critères :
- Affiche : candidatures actives, envoyées sur une période choisie, réponses, entretiens, propositions, relances dues et en retard.
- Chaque taux affiche son dénominateur (ex. « 4 réponses sur 12 envoyées »).
- Un dénominateur nul affiche « — », jamais `0 %` (BR-55, BR-56).
- Les définitions sont accessibles depuis une aide contextuelle (BR-52 à BR-59).

### UC-13 Recherche, filtres et tris (P0, Phase 2 pour les candidatures ; Phase 3 pour le reste)

Critères :
- Recherche textuelle sur intitulé, entreprise, contacts et notes, via Elasticsearch avec analyseur français : accents, pluriels et élisions sont gérés (BR-67).
- Si Elasticsearch est indisponible, la recherche affiche un message d'erreur explicite ; les listes, filtres et le Kanban restent utilisables (BR-66).
- Filtres : étape, priorité, origine, canal, mode de recrutement, archivées, « À relancer ».
- Tris : date d'envoi, date de création, priorité, dernière activité, entreprise.
- Les filtres sont visibles et réinitialisables ; leur état est dans l'URL pour être partageable entre onglets.
- Les résultats ne contiennent que les données de l'utilisateur (BR-01).

### UC-14 Export CSV (P0, Phase 3)

Critères :
- Exporte les candidatures visibles, avec les filtres appliqués (BR-50).
- Fichier UTF-8 avec BOM, séparateur `;`, en-têtes en français.
- L'export n'inclut aucun contenu de document.
- Un export d'un autre utilisateur est impossible (test d'accès, BR-01).

### UC-15 Propositions salariales (P0, Phase 4)

Critères :
- Enregistrer une proposition avec les champs de BR-38 ; le fixe est obligatoire hors brouillon.
- Une nouvelle proposition ne remplace jamais une précédente (BR-35).
- L'historique des propositions est présenté par date de réception.
- Les montants sont saisis et affichés avec deux décimales, sans arrondi silencieux.

### UC-16 Documents (P0, Phase 4)

Critères :
- Téléverser un CV, une lettre, une offre ou un test, rattaché à une candidature ou non (BR-47).
- Un fichier refusé (taille, type, contenu) affiche la raison.
- Le téléchargement n'est possible que pour le propriétaire ; un autre utilisateur reçoit `404` (BR-46, test obligatoire).
- Le nom affiché est nettoyé ; le nom physique n'est jamais visible.

### UC-17 Agenda (P0, Phase 3)

Critères :
- Vue liste : échéances à venir et en retard, entretiens, tests (ordre chronologique).
- Vue calendrier : mois et semaine. Les jours avec échéances en retard sont signalés par un libellé, pas seulement une couleur.
- Navigation entièrement possible au clavier.

### UC-18 Paramètres (P1, Phase 2)

Critères :
- Modifier le nom, le fuseau horaire et le thème.
- Gérer les étapes : renommer, réordonner, ajouter, désactiver ; désactiver une étape utilisée exige une réaffectation vers une étape active (BR-20) ; pas de suppression définitive.
- Le changement de fuseau réaffiche les instants dans le nouveau fuseau sans modifier les données.

### UC-19 Données du compte (P1, Phase 4)

Critères :
- Exporter toutes les données de l'utilisateur (JSON et documents).
- Supprimer le compte après confirmation forte (saisie d'un texte de confirmation) ; toutes les données et fichiers sont supprimés.
- Le texte de la page précise que la suppression est irréversible.

### UC-20 Relances dues sur le tableau de bord (P1, Phase 3)

Critères :
- En tête du tableau de bord, le panneau « À traiter » liste les relances en retard, puis les tâches du jour et des 7 prochains jours (BR-57). La séparation stricte « dues » / « en retard » du BR-57 reste à faire (US-213).
- Chaque ligne affiche la candidature, l'entreprise, l'échéance et permet de marquer la tâche faite sans quitter la page.
- Marquer une relance faite la retire de la liste et met à jour les compteurs (BR-28).
- Liste vide : message « Aucune relance due aujourd'hui ».

### UC-21 Prochaine action sur la fiche candidature (P1, Phase 3)

Critères :
- En haut de la fiche, la prochaine action : la tâche à faire, l'entretien ou le test non terminé le plus proche, avec son échéance.
- Si une tâche est en retard, elle est signalée en premier, par un libellé textuel (pas seulement par la couleur).
- S'il n'existe aucune action à venir, la fiche affiche « Aucune action planifiée ». La proposition de créer une tâche depuis la fiche dépend de l'interface de tâches, pas encore livrée.

### UC-22 Recherche globale (P1, Phase 3 ; candidatures déjà en Phase 2)

Critères :
- Raccourci Ctrl/Cmd + K, ou bouton équivalent, ouvre une recherche unique sur candidatures, entreprises et contacts.
- Les résultats sont groupés par type ; chaque résultat ouvre la fiche correspondante au clavier.
- Les résultats ne contiennent que les données de l'utilisateur connecté (BR-01).
- Si la recherche est indisponible, le message de BR-66 s'applique et le reste de l'application reste utilisable.
- Décision : entreprises et contacts sont indexés dans Elasticsearch, comme les candidatures. L'index couvre donc trois types, avec isolation par `owner_id` (BR-01). Cette extension doit être reportée dans ARCHITECTURE.md, section 16, qui ne décrit aujourd'hui que l'index `applications`.

### UC-23 Fiche entreprise (P2, Phase 2)

Critères :
- La fiche affiche le type, le site, la localisation et les notes de l'entreprise (BR-04).
- Elle liste les candidatures de l'entreprise (actives et closes, séparées), ses contacts et son dernier échange.
- La suppression reste soumise à UC-02 (BR-07).

### UC-24 Modèles de messages (P2, Phase 4)

Critères :
- Une bibliothèque de modèles (relance, remerciement après entretien) avec variables, par exemple `{entreprise}`, `{poste}`, `{interlocuteur}`.
- L'aperçu remplit les variables à partir de la candidature choisie ; une variable absente est signalée, pas remplacée par une chaîne vide.
- Le texte est copié dans le presse-papiers. Aucun envoi automatique (CLAUDE.md : aucune action externe sans validation).
- Les modèles sont propres à l'utilisateur.

## 5. Parcours prioritaires

Scénarios obligatoires à couvrir par les tests (CLAUDE.md, « Tests et critères de qualité ») :

1. Candidature sans offre refusée, candidature avec offre créée (UC-05, BR-09).
2. Candidature ESN avec client final facultatif (UC-05, BR-13).
3. Changement d'étape avec historique (UC-06, BR-16).
4. Relance en retard (UC-08, BR-29, BR-30).
5. Archivage (UC-11).
6. Export limité à l'utilisateur (UC-14).
7. Téléchargement non autorisé refusé (UC-16).

## 6. États d'interface

Chaque écran de liste ou de données prévoit :
- **Chargement** : squelette, pas d'écran blanc.
- **Vide** : message et action principale (« Ajouter une candidature »).
- **Erreur** : message compréhensible, action de nouvelle tentative, identifiant d'erreur si utile.
- **Succès** : confirmation brève, annoncée aux lecteurs d'écran.

## 7. Exigences non fonctionnelles

| Domaine | Exigence | Statut |
|---|---|---|
| Accessibilité | WCAG 2.2 niveau AA ; clavier complet ; focus visible ; contrastes ; statuts jamais codés par la seule couleur | Exigence (CLAUDE.md) |
| Langue | Interface en français | Exigence |
| Responsive | Utilisable sur téléphone (≥ 360 px de large) ; pas de défilement horizontal de page | Proposition |
| Performance | Liste de 500 candidatures affichée en moins de 1 s (serveur local) ; Kanban sans N+1 | Proposition à valider |
| Fiabilité | Aucune perte de donnée lors d'un changement d'étape ; transactions (BR-16) | Exigence |
| Sécurité | Voir ARCHITECTURE.md, section 7 | Exigence |
| Confidentialité | Pas de donnée personnelle dans les logs ni chez un service externe | Exigence |
| Navigateurs | Deux dernières versions de Chrome, Firefox, Safari, Edge | Proposition |
| Sauvegarde | Procédure documentée et testée (ARCHITECTURE.md, section 12) | Exigence |

## 8. Hypothèses

- Un seul utilisateur par instance dans l'usage prévu, mais le modèle reste multi-comptes (`[À VALIDER]` D-01).
- Un usage personnel : pas de charge importante (quelques milliers de lignes par utilisateur au maximum).
- L'utilisateur saisit lui-même ses données ; aucune donnée n'est importée automatiquement au MVP.
- Le français est la seule langue : interface, messages d'erreur, et analyseurs de recherche (D-13).

## 9. Hors périmètre de cette phase

- Maquettes graphiques : non produites en phase 0 (voir `DESIGN_SYSTEM.md`, section 9).
- Choix définitif des versions de la stack : Phase 1.
