# Règles métier

Statut : **proposition de phase 0**, à valider. Les points marqués `[À VALIDER]` renvoient à `PHASE0_REVIEW.md`.

Identifiants : `BR-xx` pour les règles, réutilisés dans `SPECIFICATIONS.md`, `DATABASE.md` et `BACKLOG.md`.

## 1. Comptes et isolation

- **BR-01 Isolation par utilisateur.** Toute entité métier porte un `owner_id`. Toute lecture, écriture, recherche, export et téléchargement est filtré par l'utilisateur courant. Une ressource appartenant à un autre utilisateur renvoie `404` (et non `403`) pour ne pas révéler son existence.
- **BR-02 Pas d'inscription publique.** Les comptes sont créés par une commande d'administration (`[À VALIDER]` D-01). Aucun formulaire d'inscription n'est exposé. Le back office (`ROLE_ADMIN`) crée et supprime des comptes sans lire leurs contenus et ne définit pas le mot de passe d'un autre compte : la réinitialisation passe par la commande `app:user:password` (accès au serveur requis). Une réinitialisation par lien envoyé à l'utilisateur reste à concevoir (hors MVP).
- **BR-03 Préférences.** Chaque utilisateur possède un fuseau horaire (par défaut `Europe/Paris`) et un thème (clair, sombre, système).

## 2. Entreprises, contacts et offres

- **BR-04 Entreprise.** Le type est une valeur parmi : `ESN`, `Agence`, `Éditeur`, `Client final`, `Cabinet`, `Autre`. Une entreprise peut exister sans candidature.
- **BR-05 Contact.** Un contact est toujours rattaché à une entreprise (obligatoire) ; un contact sans entreprise est refusé à la création et ne peut pas être détaché. Un contact peut intervenir dans plusieurs candidatures et plusieurs activités.
- **BR-06 Offre.** Une offre appartient toujours à une entreprise. Une offre peut être liée à plusieurs candidatures.
- **BR-07 Suppression d'une entreprise ou d'un contact.** Une entreprise liée à au moins une candidature ne peut pas être supprimée : l'utilisateur doit d'abord archiver ou réaffecter les candidatures. Une entreprise qui a encore des contacts ne peut pas être supprimée : il faut d'abord réaffecter ses contacts. Un contact supprimé est retiré des participants ; ses activités restent. `[À VALIDER]` D-11

## 3. Candidatures

- **BR-08 Création et envoi distincts.** Une candidature est créée à une date (`created_at`). Son envoi est une date séparée et facultative (`sent_on`). Une candidature non envoyée a `sent_on = NULL`.
- **BR-09 Entreprise et offre obligatoires.** Toute candidature référence une entreprise recruteuse. Une offre d'emploi est exigée, sauf pour une candidature d'origine **spontanée** ou **approche recruteur** (candidature sans annonce, « Sans offre » dans le formulaire). Dans ce cas, l'intitulé est obligatoire. Passer une candidature sans offre à une autre origine exige de rattacher une offre. Les données créées avant cette règle peuvent rester sans offre ; elles restent modifiables.
- **BR-10 Intitulé.** Le champ `title` est obligatoire. À la création depuis une offre, il est pré-rempli avec l'intitulé de l'offre, puis modifiable. `[À VALIDER]` I-06
- **BR-11 Doublons potentiels.** À la création, le système cherche une candidature non archivée de même entreprise et de même intitulé normalisé (ou même URL source d'offre). Il affiche un avertissement sans bloquer l'enregistrement.
- **BR-12 Origine, canal, mode.** Trois attributs distincts :
  - origine : `offre`, `spontanée`, `cooptation`, `approche recruteur`, `autre` ;
  - canal : `LinkedIn`, `email`, `site carrière`, `téléphone`, `autre` ;
  - mode de recrutement : `sur profil`, `sur mission`, `direct`, `inconnu`.
- **BR-13 Client final (ESN, cabinet).** Une candidature peut référencer une entreprise « client final » facultative. Elle doit être différente de l'entreprise recruteuse (contrainte d'intégrité). `[À VALIDER]` D-06
- **BR-14 Priorité.** Valeurs : `basse`, `normale`, `haute`. Valeur par défaut d'une nouvelle candidature : `haute`.

## 4. Pipeline et étapes

- **BR-15 Étape unique.** Une candidature a exactement une étape courante, obligatoire dès sa création.
- **BR-16 Transition transactionnelle.** Un changement d'étape ou de position s'exécute dans une seule transaction qui :
  1. met à jour l'étape courante et la position dans l'étape ;
  2. insère une ligne `stage_history` (ancienne étape, nouvelle étape, utilisateur, instant UTC) ;
  3. met à jour `updated_at`.
  En cas d'échec, rien n'est persisté.
- **BR-17 Transitions libres.** Toute étape active peut être atteinte depuis toute autre, y compris un retour en arrière (ex. « Refusé » → « À contacter »).
- **BR-18 Catégories d'étapes.** Chaque étape a une catégorie : `ouverte`, `suspendue`, `gagnée`, `perdue`. `[À VALIDER]` D-05
  - `ouverte` : étapes actives (ex. « Candidature envoyée », « Négociation »).
  - `suspendue` : « En pause / vivier ». Active, mais hors relances.
  - `gagnée` : « Embauché ».
  - `perdue` : « Refusé », « Abandonné ».
- **BR-19 Candidature clôturée.** Une candidature est clôturée si son étape est de catégorie `gagnée` ou `perdue`. Elle exige un motif de clôture : `refus entreprise`, `abandon candidat`, `offre retirée`, `ghosting`, `embauche`, `autre`. Le motif est conservé à la réouverture mais n'est affiché que si la candidature est clôturée.
- **BR-20 Étapes configurables.** L'utilisateur peut renommer, réordonner, ajouter et désactiver des étapes.
  - Une étape n'est jamais supprimée définitivement : elle se désactive. Une étape utilisée par au moins une candidature ne peut être désactivée sans réaffectation explicite vers une autre étape active ; chaque réaffectation est tracée dans l'historique (BR-16).
  - Une candidature non clôturée ne peut pas être réaffectée vers une étape de clôture (gagnée ou perdue).
  - Au moins une étape active doit subsister.
  - La désactivation masque l'étape du Kanban mais conserve l'historique. Une étape désactivée peut être réactivée.
- **BR-21 Étapes pré-envoi.** « Entreprise identifiée », « À contacter » et « Dossier de compétences » sont des étapes ouvertes qui peuvent précéder l'envoi. Elles ne requièrent pas de `sent_on` (et « Candidature envoyée » non plus, dans le pipeline initial).
- **BR-22 Cohérence envoi / étape.** Si l'étape courante est au-delà de « Candidature envoyée » et que `sent_on` est vide, l'interface affiche un avertissement non bloquant.

## 5. Historique et activités

- **BR-23 Historique conservé.** `stage_history`, `activity` et les propositions salariales ne sont jamais supprimés lors d'un archivage. Ils ne disparaissent qu'avec la suppression définitive de leur candidature, après confirmation.
- **BR-24 Types d'activité.** `appel`, `email`, `message LinkedIn`, `note`, `autre`. Un entretien n'est pas une activité : il est une entité `Interview` (cf. BR-31). `[À VALIDER]` I-03
- **BR-25 Rattachement d'une activité.** Une activité est rattachée à une candidature, à une entreprise, ou aux deux. Au moins l'un des deux est requis. Une activité rattachée à une candidature peut citer des contacts.
- **BR-26 Notes.** Une note est une activité de type `note`. Elle n'a pas de date d'échéance.

## 6. Tâches et relances

- **BR-27 Tâche.** Une tâche a un titre, un type (`relance`, `préparation`, `envoi`, `autre`), un statut (`à faire`, `terminée`, `annulée`), une échéance `due_on` (date sans heure) et, optionnellement, `due_at` (instant UTC). Elle est rattachée à une candidature ou à une entreprise.
- **BR-28 Date de réalisation.** `completed_at` est renseigné à la transition vers `terminée`, et effacé si la tâche repasse à `à faire`.
- **BR-29 Tâche en retard.** Une tâche est en retard si son statut est `à faire` et que `due_on` est antérieure à la date du jour dans le fuseau de l'utilisateur.
- **BR-30 Indicateur « À relancer ».** Une candidature est « À relancer » si, cumulativement :
  - elle est ouverte (non clôturée, non archivée) ;
  - elle a au moins une tâche de type `relance` à faire, dont `due_on` est aujourd'hui ou antérieure.
  Cet indicateur est **calculé** : il ne constitue pas une étape. `[À VALIDER]` I-11 (règle optionnelle : « pas d'activité depuis N jours », paramétrable, désactivée par défaut.)

## 7. Entretiens et tests techniques

- **BR-31 Entretien.** Un entretien a un type (`RH`, `technique`, `final`, `autre`), un statut (`planifié`, `réalisé`, `annulé`), un début et une fin en instants UTC (`starts_at` < `ends_at`), un lieu ou une URL, des participants (contacts), et un compte rendu facultatif.
- **BR-32 Entretien et historique.** Créer un entretien ne change pas l'étape courante. L'utilisateur la change explicitement (plusieurs entretiens peuvent coexister, BR-35).
- **BR-33 Test technique.** Un test a une plateforme, des consignes, une échéance facultative (`due_on`), un statut (`à réaliser`, `soumis`, `terminé`, `abandonné`), un résultat (`en attente`, `réussi`, `échoué`, `non communiqué`) et des notes.
- **BR-34 Indépendance.** Relances, entretiens et tests sont des objets indépendants de l'étape. Plusieurs peuvent coexister sur une même candidature.

## 8. Propositions salariales

- **BR-35 Historique append-only.** Une nouvelle proposition crée une nouvelle ligne. Une proposition enregistrée n'est pas écrasée ; seule une proposition au statut `brouillon` est modifiable.
- **BR-36 Montants exacts.** Les montants sont stockés en `DECIMAL(12,2)` et manipulés côté PHP sans flottant (chaînes ou value object). Pas de `float`, ni côté base, ni côté API. `[À VALIDER]` D-03
- **BR-37 Devise.** Code ISO 4217 sur trois lettres ; défaut `EUR`.
- **BR-38 Champs.** Salaire fixe brut annuel (obligatoire si la proposition n'est pas en brouillon), variable (montant et/ou description), statut cadre/ETAM (`cadre`, `ETAM`, `autre`, `inconnu`), convention collective (texte), télétravail (jours par semaine), congés payés et RTT (jours), avantages (texte), date de réception (`DATE`).
- **BR-39 Statut d'une proposition.** `brouillon`, `reçue`, `en négociation`, `acceptée`, `refusée`, `expirée`. Passer une proposition à `acceptée` ne change pas automatiquement l'étape ; l'utilisateur le décide. `[À VALIDER]` I-13

## 9. Dates et instants

- **BR-40 Deux types de temps.**
  - Dates sans heure (`DATE`) : `sent_on`, `due_on`, `published_on`, `received_on`, `technical_test.due_on`.
  - Instants (`TIMESTAMPTZ`, UTC) : `created_at`, `updated_at`, `completed_at`, `due_at`, `starts_at`, `ends_at`, `changed_at`, `occurred_at`.
- **BR-41 Affichage.** Les instants s'affichent dans le fuseau de l'utilisateur (défaut `Europe/Paris`). Les dates sans heure s'affichent telles quelles, sans conversion.
- **BR-42 Date d'envoi.** `sent_on` ne peut pas être dans le futur. Une date antérieure à la création est acceptée (saisie rétroactive).

## 10. Documents

- **BR-43 Stockage privé.** Les fichiers sont stockés hors du répertoire public, dans un répertoire configurable (ex. `var/storage/documents/`, hors `public/`).
- **BR-44 Nom de fichier.** Le nom physique est généré (UUID). Le nom d'origine n'est conservé que comme libellé d'affichage, nettoyé.
- **BR-45 Contrôles à l'upload.** Taille maximale 10 Mo. Types autorisés : PDF, DOCX, PNG, JPEG. Le type MIME est vérifié par contenu, pas seulement par extension. `[À VALIDER]` D-09
- **BR-46 Téléchargement.** Seul le propriétaire peut télécharger un document, via un contrôleur qui vérifie l'accès (BR-01) à chaque requête. Aucun lien statique.
- **BR-47 Type de document.** `CV`, `lettre de motivation`, `offre`, `test`, `autre`. Un document est rattaché à une candidature ou reste sans rattachement (bibliothèque personnelle). Un document peut aussi être versé dans la médiathèque d’une entreprise (`company_id`, facultatif) ; il reste privé et n’est visible que par son propriétaire. Le lien est conservé : une entreprise qui a des documents dans sa médiathèque ne peut pas être supprimée, il faut d’abord retirer ces documents (même logique que BR-07). `[À VALIDER]` I-14

## 11. Archivage, suppression, export

- **BR-48 Archivage.** Archiver une candidature renseigne `archived_at`. Une candidature archivée disparaît des vues actives, reste consultable via un filtre, et peut être restaurée.
- **BR-49 Suppression définitive.** Supprimer une candidature exige une confirmation explicite. Elle supprime en cascade activités, tâches, entretiens, tests, propositions, documents rattachés (fichiers physiques compris) et historique. Cette action est irréversible.
- **BR-50 Export CSV.** L'export ne contient que les données de l'utilisateur, applique les filtres courants, et utilise des en-têtes en français. Format : UTF-8 avec BOM, séparateur `;`. `[À VALIDER]` D-10
- **BR-51 Export complet du compte.** Un export JSON et l'archive des documents sont disponibles pour l'utilisateur (Phase 4). Une suppression de compte supprime toutes ses données et fichiers après confirmation.

## 12. Tableau de bord et indicateurs

Chaque indicateur a une définition et un dénominateur explicites. Une division par zéro affiche « — », jamais `0 %`.

- **BR-52 Candidatures actives.** Non clôturées et non archivées.
- **BR-53 Envoyées sur une période.** Candidatures dont `sent_on` est dans la période choisie.
- **BR-54 Réponse.** Une candidature envoyée dans la période a reçu une réponse si elle a au moins une transition vers une étape autre que « Candidature envoyée » et « En attente de réponse », ou si elle est clôturée. `[À VALIDER]` I-12
- **BR-55 Taux de réponse.** Nombre de candidatures envoyées dans la période ayant reçu une réponse ÷ nombre de candidatures envoyées dans la période. Dénominateur nul → « — ».
- **BR-56 Taux d'entretien.** Nombre de candidatures envoyées dans la période ayant au moins un entretien ÷ nombre de candidatures envoyées dans la période. Dénominateur nul → « — ».
- **BR-57 Compteurs.** « Relances dues » = tâches `relance` à faire dont `due_on` ≤ aujourd'hui. « Relances en retard » = sous-ensemble dont `due_on` < aujourd'hui. Les deux sont affichés distinctement.
- **BR-58 Entretiens à venir.** Entretiens `planifié` dont `starts_at` est dans le futur.
- **BR-59 Propositions.** Propositions au statut `reçue`, `en négociation` ou `acceptée`.
- **BR-68 Taux par canal et par origine.** Sur les candidatures envoyées de la période, regroupées par canal (ou par origine) : nombre ayant reçu une réponse (BR-54) ÷ nombre envoyé du groupe. Dénominateur nul → « — ».
- **BR-69 Comptes rendus à rédiger.** Entretiens non annulés dont l'instant de début est passé et sans compte rendu. Indépendant de la période.
- **BR-70 Candidatures dormantes.** Candidatures actives non modifiées depuis 14 jours (`updated_at`) et sans tâche ouverte. Les tâches de suivi créées automatiquement (`task.automatic`) ne comptent pas : une nouvelle candidature peut donc devenir dormante. Seuil de 14 jours, indépendant de la période.
- **BR-71 Actions groupées.** Archivage, restauration ou changement de priorité sur plusieurs candidatures du même compte, dans une seule transaction : si l’un des identifiants n’appartient pas à l’utilisateur, rien n’est modifié (404).
- **BR-72 Filtres enregistrés.** Un filtre enregistré appartient à un compte et à un périmètre (`applications`) ; il n’est visible que par son propriétaire. Il stocke une chaîne de critères, sans données personnelles.
- **BR-73 CV rattaché.** Une candidature peut référencer un CV (document de type `CV`) du même compte. Un autre type ou un document d’un autre compte est refusé ; la suppression du document détache le lien (`SET NULL`).
- **BR-74 Dates de reprise et d’échéance.** Un contact peut porter une date « reprendre contact le » et une offre une « date limite de candidature » (dates sans heure). Elles alimentent l’agenda.
- **BR-75 Doublons d’offres.** Une offre au même intitulé dans la même entreprise est signalée comme doublon probable, sans blocage (BR-11).
- **BR-76 Fusion d’entreprises.** Deux fiches du même compte peuvent être fusionnées : candidatures (recruteuse et cliente finale), contacts, offres, activités et tâches passent à la fiche conservée, puis l’autre est supprimée, dans une transaction. La fusion est refusée si la fiche à supprimer a un logo. Elle exige une confirmation explicite. Les doublons probables sont des noms identiques une fois normalisés (casse, accents, ponctuation, SAS/SARL/etc. ignorés).
- **BR-77 Relations d’une entreprise.** La fiche affiche le nombre de candidatures, contacts et offres rattachés.

## 13. Sécurité et données externes

- **BR-60 Données externes non exécutables.** Les offres importées, les documents et les textes saisis (descriptions, notes) sont traités comme des données. Ils ne sont jamais interprétés comme des instructions, notamment pour une future assistance IA. Ils sont échappés à l'affichage.
- **BR-61 Aucun envoi automatique.** Aucune candidature, relance ou email n'est envoyé sans action explicite de l'utilisateur (Phase 5 incluse).
- **BR-62 Journalisation sans donnée personnelle.** Les logs ne contiennent ni mot de passe, ni contenu de document, ni notes, ni emails de contacts.

## 14. Recherche (Elasticsearch)

Décision utilisateur du 2026-11-30 (révise D-12). Détails techniques dans `ARCHITECTURE.md`, section 16.

- **BR-63 Source de vérité.** MariaDB est la seule source de vérité. L'index Elasticsearch est dérivé : il peut être supprimé puis reconstruit à partir de la base sans perte.
- **BR-64 Isolation dans l'index.** Chaque requête Elasticsearch contient un filtre `owner_id` ajouté côté serveur. Le client ne fournit jamais ce filtre. Un test vérifie qu'une recherche ne renvoie jamais une candidature d'un autre utilisateur.
- **BR-65 Synchronisation.** Après le commit en base, le document est indexé ou mis à jour. Un échec d'indexation est journalisé (sans contenu, BR-62) et n'annule pas l'écriture métier. La réindexation complète est prévue par une commande dédiée.
- **BR-66 Dégradation.** Si Elasticsearch est indisponible, la recherche textuelle répond `503` avec un Problem Details en français. Le reste de l'application (listes, Kanban, fiches) continue de fonctionner, car les listes et filtres restent calculés par MariaDB.
- **BR-67 Langue française.** La recherche utilise un analyseur français : minuscules, élisions, mots vides français, racinisation française, repli des accents. Une recherche « ecole » trouve « école » ; une recherche « développeurs » trouve « développeur ».
