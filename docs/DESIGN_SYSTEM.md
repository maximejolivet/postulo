# Design system et accessibilité

Statut : **proposition de phase 0**. Ce document fixe les principes, les tokens et les composants. Les maquettes ne sont **pas encore produites** (voir section 9).

## 1. Principes

1. **Clarté avant décoration** : une candidature et son prochain pas doivent se lire en un coup d'œil.
2. **Un seul langage visuel** : mêmes composants, mêmes espacements, mêmes états partout.
3. **Accessible par défaut** : WCAG 2.2 AA, clavier et lecteur d'écran traités comme des cas nominaux, pas comme des options.
4. **Sobre** : pas de bibliothèque de graphiques ni d'animation superflue (YAGNI).

Base technique : Tailwind CSS 4 et le gabarit TailAdmin React (MIT). Les composants sont repris dans `assets/components/ui/` et adaptés ; il n'y a pas de bibliothèque de composants externe. Palette, typographie et alias de rôles (`bg-card`, `text-muted-foreground`…) sont dans `assets/app/styles.css`.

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

### Charte « dossier » (version en vigueur)

Idée : un dossier de candidature posé sur un bureau. Papier clair, encre bleu-vert profond, or pour l'action, surfaces à plat. Couleurs et typographie reprises du site maxime.bzh.

- **Palette** : fond papier `#F3F4F0`, cartes `#FBFCFA`, texte et encre `#1D3540`, bordures `#D3D9D5`, nuit `#152833` (barre latérale). Action principale en encre `#1D3540` (sombre : papier `#F3F4F0`). L'ocre `#EFC78A` marque l'élément actif du menu (texte, icône et barre d'accent sur la barre latérale nuit) et le focus ; il ne sert pas aux états. Les avertissements (« à relancer », « en pause ») sont orangés (`#9A4A00` clair, `#F0A06A` sombre) pour ne pas partager la teinte de l'action. Rampes `gray-*` et `brand-*` dans `assets/app/styles.css`. Mode sombre : fond `#152833`, cartes `#1E3945`.
- **Typographie** : Space Grotesk pour les titres `h1` à `h3` et l'interface ; JetBrains Mono (`--font-mono`) pour les données techniques. Reprise de la typographie du site maxime.bzh. Polices auto-hébergées (`@fontsource-variable`), conformes à la CSP `font-src 'self'`.
- **Forme** : rayons de 3 à 6 px ; surfaces à plat, bordure fine, sans ombre. L'ombre n'existe que pour les superpositions (menus, panneaux).
- **Focus** : anneau encre `#1D3540` (2 px, décalé) sur papier, papier `#F3F4F0` en sombre.
- **Statuts** : toujours couleur + libellé ; teintes `tone-*` dans `:root`.

Pas de dégradé décoratif, pas de capitales espacées sur les libellés, pas de « → » ajouté aux liens.

Les valeurs ci-dessous sont des **exemples de départ** issus de la version précédente (sarcelle) ; la section ci-dessus fait foi.

Les couleurs sont définies comme variables CSS sur `:root` (et redéfinies en mode sombre). Les valeurs ci-dessous sont des **exemples de départ**, à valider avec un contrôle de contraste lors de l'implémentation.

| Token | Usage | Clair (exemple) | Sombre (exemple) |
|---|---|---|---|
| `--color-bg` | fond de page | `#FFFFFF` | `#0F1115` |
| `--color-surface` | cartes, panneaux | `#F6F7F9` | `#171A21` |
| `--color-text` | texte principal | `#1A1D23` | `#E8EAEE` |
| `--color-text-muted` | texte secondaire (≥ 4,5:1) | `#4B5263` | `#A7AFBE` |
| `--color-border` | bordures d'interface (≥ 3:1) | `#8A90A0` | `#5C6375` |
| `--color-focus` | anneau de focus | `#0F766E` | `#5EEAD4` |
| `--color-accent` | action principale (marque sarcelle) | `#0F766E` (texte sur fond clair : `#115E59`) | `#14B8A6` (texte : `#042F2E` sur bouton) |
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
| Valeur absente (tableaux, fiches) | Non renseigné ; « Non » pour « À relancer » | badge neutre, pas de tiret seul |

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

## 10. Réalisation (gabarit TailAdmin React + Tailwind CSS 4)

Statut : **en place**. Astryx a été retiré : les composants sont ceux du gabarit TailAdmin React, repris dans `assets/components/ui/` (Button, ToggleButton, SegmentedControl, Heading, Text, Card, Badge, Avatar, EmptyState, TextInput, TextArea, Selector, CheckboxGroup, CheckboxInput, DateInput, DateTimeInput, FileInput, Drawer, Dialog, DropdownMenu, Table). Le code est dans le dépôt : on le modifie directement.

**Direction** : palette TailAdmin (brand `#465FFF`, gris de la palette Tailwind), coins de 10 à 12 px, ombres `theme-xs` à `theme-lg`, police Outfit. Le mode sombre est piloté par la classe `.dark` posée sur `<html>` (`assets/lib/theme.ts`), selon le réglage utilisateur ou le système.

| Rôle | Clair | Sombre |
|---|---|---|
| Fond de page | `#F9FAFB` | `#101828` |
| Carte | `#FFFFFF` | `#1D2939` |
| Texte principal | `#1D2939` | `#F2F4F7` |
| Texte secondaire | `#667085` | `#98A2B3` |
| Action principale | `#465FFF` (survol `#3641F5`) | `#465FFF` |
| Erreur | `#D92D20` | `#F04438` |
| Attention | `#B54708` | `#FDB022` |
| Succès | `#067647` | `#75E0A7` |
| Bordure de contrôle | `#667085` | `#98A2B3` |

Contrastes calculés (WCAG 2.2) : texte principal et secondaire, action principale, erreur, attention et succès atteignent au moins 4,5:1 sur leur fond. Les bordures de contrôle (champs, liste de choix) atteignent 3:1 au minimum, comme l'exige le critère 1.4.11. Les bordures décoratives (cartes, séparateurs) ne portent pas d'information et ne sont pas soumises à ce seuil.

**Typographie** : voir la charte « dossier » ci-dessus (Space Grotesk et JetBrains Mono, auto-hébergées ; la CSP interdit les polices externes).

**Teintes de statut** : les étiquettes (`Badge`) utilisent les teintes Tailwind (bleu, vert, rose, jaune, sarcelle, violet, rouge, cyan, orange, gris). Chaque étiquette porte un libellé : la couleur n'est jamais le seul signal.

**Règles appliquées**
- Une information d'état porte toujours un libellé (badge texte), jamais la couleur seule.
- Les éléments désactivés restent focusables (`aria-disabled`) et sont annoncés.
- Échap ferme les panneaux et les menus ; le focus entre dans le panneau à l'ouverture et revient au déclencheur.
- Le mouvement est réduit si l'utilisateur le demande (`prefers-reduced-motion`).

**Limite connue** : les graphiques (Recharts) gardent des couleurs de variables CSS ; leur contraste n'a pas été mesuré séparément.
