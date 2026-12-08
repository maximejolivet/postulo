# Design system et accessibilité

Statut : **proposition de phase 0**. Ce document fixe les principes, les tokens et les composants. Les maquettes ne sont **pas encore produites** (voir section 9).

## 1. Principes

1. **Clarté avant décoration** : une candidature et son prochain pas doivent se lire en un coup d'œil.
2. **Un seul langage visuel** : mêmes composants, mêmes espacements, mêmes états partout.
3. **Accessible par défaut** : WCAG 2.2 AA, clavier et lecteur d'écran traités comme des cas nominaux, pas comme des options.
4. **Sobre** : pas de bibliothèque de graphiques ni d'animation superflue (YAGNI).

Base technique : Tailwind CSS 4 et @astryxdesign/core, seule bibliothèque de composants. Le thème « charte » (`assets/themes/charte/charteTheme.ts`) fournit les tokens ; les alias Tailwind sont dans `assets/app/styles.css`.

## 2. Accessibilité (règles obligatoires)

| Sujet | Règle |
|---|---|
| Niveau | WCAG 2.2 AA |
| Clavier | Tout élément interactif est atteignable et utilisable au clavier. Ordre de tabulation logique. Aucun piège de focus, sauf dans une boîte de dialogue (où Échap ferme). |
| Focus | Indicateur visible sur tous les éléments (anneau de 2 px, contraste ≥ 3:1 avec le fond). Jamais `outline: none` sans remplacement. |
| Contraste | Texte normal ≥ 4,5:1 ; grand texte et composants d'interface (bordures utiles, icônes porteuses de sens) ≥ 3:1. Vérifié pour clair et sombre. |
| Couleur | Aucun statut transmis par la seule couleur : chaque statut combine **couleur + icône + libellé**. |
| Cibles | Cibles tactiles ≥ 24 × 24 px (WCAG 2.2, 2.5.8), idéalement 44 px sur mobile. |
| Labels | Chaque champ a un libellé visible associé (`<label>`). Les champs obligatoires sont indiqués en texte, pas seulement par `*`. |
| Erreurs | Erreur liée au champ (`aria-describedby`), résumé en haut de formulaire, annoncé via une région `aria-live`. Message en français, qui dit comment corriger. |
| Annonces | Changements d'état asynchrones (sauvegarde, déplacement, suppression) annoncés via `aria-live="polite"`. |
| Mouvement | Pas d'animation essentielle ; respect de `prefers-reduced-motion`. |
| Langue | `<html lang="fr">`. |
| Titres | Un `h1` par page, hiérarchie de titres cohérente. |
| Images | Icônes décoratives `aria-hidden` ; icônes porteuses de sens accompagnées d'un libellé ou d'un `aria-label`. |

### 2.1 Glisser-déposer accessible (Kanban)

Modèle proposé, à implémenter avec dnd-kit (capteurs clavier) :

1. Tabulation jusqu'à une carte. Entrée ou Espace : « saisir » la carte (annoncé : « Carte *Intitulé* saisie, colonne *Étape*, position 3 »).
2. Flèche gauche/droite : changer de colonne. Flèche haut/bas : changer de position. Chaque mouvement est annoncé.
3. Entrée ou Espace : déposer (persistance, BR-16). Échap : annuler et restaurer la position d'origine.
4. Un message explicite est annoncé en cas d'échec.
5. Une alternative sans glisser-déposer existe : liste déroulante « Étape » sur la carte et dans la vue tableau.

### 2.2 Vue tableau

Tableau de données (`<table>` sémantique avec `<th scope>`), tri accessible (`aria-sort`), en-têtes fixes, navigation clavier dans les cellules d'action. Sur mobile, la vue tableau se replie en liste de cartes sans perte d'information.

## 3. Tokens

Les couleurs sont définies comme variables CSS sur `:root` (et redéfinies en mode sombre). Les valeurs ci-dessous sont des **exemples de départ**, à valider avec un contrôle de contraste lors de l'implémentation.

| Token | Usage | Clair (exemple) | Sombre (exemple) |
|---|---|---|---|
| `--color-bg` | fond de page | `#FFFFFF` | `#0F1115` |
| `--color-surface` | cartes, panneaux | `#F6F7F9` | `#171A21` |
| `--color-text` | texte principal | `#1A1D23` | `#E8EAEE` |
| `--color-text-muted` | texte secondaire (≥ 4,5:1) | `#4B5263` | `#A7AFBE` |
| `--color-border` | bordures d'interface (≥ 3:1) | `#8A90A0` | `#5C6375` |
| `--color-focus` | anneau de focus | `#1F5FBF` | `#7AA7FF` |
| `--color-accent` | action principale | `#1F5FBF` | `#7AA7FF` |
| `--color-danger` | erreur, retard, suppression | `#B42318` | `#FF8A80` |
| `--color-success` | succès, embauche | `#067647` | `#6CE9A6` |
| `--color-warning` | à relancer, attention | `#8A4B00` | `#FFC872` |

Les couleurs de statut ne sont jamais seules (section 2). Les valeurs exactes seront vérifiées avec un outil de contraste avant validation.

Mode sombre : `prefers-color-scheme` par défaut, surchargé par le réglage utilisateur (`light`, `dark`, `system`, BR-03).

### 3.1 Typographie et espacements

- Police système (pile sans dépendance externe) : pas de chargement de polices tierces au MVP (confidentialité, performance).
- Échelle : 14 / 16 / 18 / 20 / 24 / 30 px. Texte de corps à 16 px minimum sur mobile.
- Espacements : multiples de 4 px (4, 8, 12, 16, 24, 32, 48).
- Rayons : 6 px (contrôles), 10 px (cartes).

### 3.2 Points de rupture

| Nom | Largeur | Comportement |
|---|---|---|
| mobile | < 640 px | navigation repliée, vue liste, Kanban en défilement horizontal de colonnes |
| tablette | 640 – 1023 px | navigation latérale réduite |
| bureau | ≥ 1024 px | navigation latérale complète, Kanban en colonnes visibles |

Aucun défilement horizontal de la page entière (sauf le conteneur du Kanban, avec focus et annonce de la colonne active).

## 4. Statuts et badges

Chaque badge combine icône, libellé et couleur.

| Élément | Libellés | Catégorie visuelle |
|---|---|---|
| Catégorie d'étape | ouverte, suspendue, gagnée, perdue | neutre, gris, succès, danger |
| Priorité | basse, normale, haute | icône de niveau (1, 2, 3 barres) + libellé |
| Tâche | à faire, terminée, annulée, **en retard** | « en retard » a une icône d'alerte et un libellé |
| Test | à réaliser, soumis, terminé, abandonné ; résultat : en attente, réussi, échoué, non communiqué | libellé prioritaire |
| Entretien | planifié, réalisé, annulé | icône de calendrier |
| Indicateur « À relancer » | à relancer | icône de notification + libellé |

## 5. Composants

Liste cible (Phase 1-2). Chaque composant est documenté avec ses états et ses tests (Vitest).

| Composant | Rôle | États à prévoir |
|---|---|---|
| `Button` | action | normal, survol, focus, désactivé, chargement |
| `IconButton` | action sans libellé visible | **libellé accessible obligatoire** |
| `TextField`, `TextArea` | saisie | normal, erreur, désactivé, lecture seule |
| `Select`, `Combobox` | choix dans une liste (entreprise, offre, étape) | ouvert, recherche, aucun résultat |
| `DateField` | date sans heure | saisie clavier et sélecteur |
| `DateTimeField` | instant (fuseau affiché) | fuseau visible |
| `MoneyField` | montant décimal, devise | validation de format, deux décimales |
| `Tabs` | navigation dans une fiche | clavier (flèches), `aria-selected` |
| `DataTable` | listes avec tri et filtres | chargement, vide, erreur, tri |
| `FilterBar` | filtres réinitialisables, état dans l'URL | filtres actifs comptés |
| `KanbanBoard`, `KanbanColumn`, `KanbanCard` | pipeline | glisser, clavier, annonce, erreur de persistance |
| `StatusBadge`, `PriorityBadge` | statuts (section 4) | toutes valeurs |
| `Timeline` | historique et activités | vide |
| `Dialog` | fenêtre modale | focus piégé, Échap, retour du focus |
| `ConfirmDialog` | confirmation d'action destructive | décrit l'impact (BR-49) |
| `Toast` | confirmation brève | annonce `aria-live`, fermeture manuelle |
| `EmptyState` | écran vide | titre, texte, action |
| `ErrorState` | erreur avec nouvelle tentative | identifiant d'erreur facultatif |
| `Skeleton` | chargement | respecte `prefers-reduced-motion` |
| `FileUpload` | téléversement de document | taille et type affichés, erreur par fichier, saisie clavier |
| `Calendar` | vue calendrier de l'agenda | navigation clavier, libellés des jours échus |
| `KpiCard` | indicateur du tableau de bord | valeur, dénominateur, « — » si nul |
| `ThemeToggle` | clair / sombre / système | état annoncé |

## 6. Mise en page

- **Navigation** (CLAUDE.md) : Tableau de bord, Candidatures, Entreprises, Contacts, Offres, Agenda, Tâches, Documents, Paramètres.
- Navigation principale latérale au bureau, repliée en menu sur mobile, avec lien d'évitement « Aller au contenu ».
- Fiche candidature : en-tête (entreprise, intitulé, étape, priorité, « À relancer »), puis onglets ou sections : résumé, chronologie, contacts, offre, tâches, entretiens, tests, documents, rémunération.

## 7. Textes et ton

- Français, vouvoiement neutre, phrases courtes.
- Les libellés d'action décrivent l'action (« Archiver la candidature », pas « OK »).
- Les messages d'erreur indiquent la correction attendue.
- Aucune donnée personnelle dans les messages d'annonce vocale au-delà de ce qui est nécessaire (ex. intitulé, pas l'email d'un contact).

## 8. Tests d'interface

- Vitest + Testing Library : interactions clavier, états (chargement, vide, erreur), labels accessibles, filtres, formulaires.
- Vérification d'accessibilité automatisée (ex. axe-core dans Vitest) à décider en Phase 4 `[À VALIDER]`.
- Revue manuelle au clavier et au lecteur d'écran avant chaque livraison de la Phase 4.

## 9. Maquettes : à produire

Les maquettes ne sont pas incluses dans cette phase 0. Elles sont nécessaires avant la Phase 2 (Kanban, fiche candidature) et la Phase 3 (tableau de bord, agenda). Options :
- wireframes basse fidélité, sans outil imposé, décrits dans ce document ;
- ou maquettes haute fidélité dans un outil de conception à choisir.

Décision attendue : `[À VALIDER]` D-18.

## 10. Réalisation (Astryx + Tailwind CSS 4)

Statut : **en cours** (refonte sur la branche `feat/astryx-design`). Les composants viennent de `@astryxdesign/core` ; les anciens composants shadcn sont supprimés. Les écrans restants et les graphiques Recharts sont à migrer (étapes 4 et 5 de la refonte).

**Direction** : charte « bleu encre et ambre », dense, rayons de 6 px. Valeurs clair / sombre du thème `charteTheme.ts` :

| Rôle | Clair | Sombre |
|---|---|---|
| Fond de page | `#F4F6F8` | `#0E1522` |
| Texte principal | `#101828` | `#E8EEF7` |
| Texte secondaire | `#475467` | `#A7B3C6` |
| Action principale | `#1F3A5F` | `#9CC1EE` |
| Attention (ambre) | `#E0A93B` | `#E0A93B` |
| Succès / erreur / information | `#15803D` / `#B42318` / `#1D4ED8` | `#6FD39B` / `#FF8A7A` / `#8CB8FF` |

Les contrastes du texte et des bordures de contrôle ont été vérifiés contre WCAG AA (4,5:1 pour le texte, 3:1 pour les bordures de contrôle).

**Typographie** : Atkinson Hyperlegible Next (corps et titres), auto-hébergée via `@fontsource-variable/atkinson-hyperlegible-next` (la CSP interdit les polices externes). Repli : `system-ui, sans-serif`.

**Teintes de catégorie** : sarcelle (ouverte), ochre (en pause), olive (gagnée), prune (perdue), et sable-bleu pour les graphiques. Chaque teinte est doublée d'un libellé et atteint au moins 4,5:1 sur le fond, en clair comme en sombre.

**Règles appliquées**
- Une information d'état porte toujours un libellé (badge texte), jamais la couleur seule.
- Le signal chaud est réservé aux retards et aux relances dues.
- Pas d'ombres, rayon unique de 6 px, bordures fines.
- Le premier écran est « Aujourd’hui » (relances et entretiens), puis les chiffres avec leurs dénominateurs.
- Le mouvement est réduit si l'utilisateur le demande (`prefers-reduced-motion`).

**Limite connue** : le réglage utilisateur du thème (BR-03) n'a pas encore d'interface ; le mode sombre suit le système ou l'attribut `data-theme`.
