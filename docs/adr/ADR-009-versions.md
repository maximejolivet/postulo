# ADR-009 : versions de la stack (phase 1)

Date : 2026-11-30. Statut : **accepté**. Vérifié sur les registres publics (Packagist, npm, Docker Hub) à cette date.

| Composant | Version | Raison |
|---|---|---|
| Symfony | 7.4 LTS (7.4.24) | Version LTS maintenue ; PHP ≥ 8.2 |
| PHP | 8.4 (image `dunglas/frankenphp:1.14.0-php8.4`) | Compatible Symfony 7.4 et plus stable que la 8.5 récente |
| Doctrine ORM | 3.x (dernière stable 3.8.0) | Compatible Symfony 7.4 via doctrine-bundle |
| PostgreSQL | 18 (`postgres:18`) | Version majeure courante |
| Elasticsearch | 9.5.7 | Version courante ; licence à confirmer (D-21) |
| React | 19.3.1 | Version courante |
| Vite | 8.4.0 | Version courante |
| TypeScript | 7.0.2 | Version courante |
| Tailwind CSS | 4.3.5 (`@tailwindcss/vite`) | Version courante |
| Vitest | 5.1.2 | Version courante |
| dnd-kit | `@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0 | Versions courantes |
| React Router | 7.18.7 | Version courante |

Architecture : monolithe. Symfony sert la page HTML, les fichiers statiques produits par Vite et l'API JSON sur le même domaine. Pas de frontend séparé ni de SSR (ADR-001, ADR-002, ADR-008).

Versions de Symfony : la 7.4 LTS est retenue plutôt que la 8.2 (version non LTS, support plus court).

Versions vérifiées à la date d'écriture, sur les registres publics. Les versions mineures et correctives seront mises à jour par `composer update` / `npm update` explicites, après relecture des notes de version.

Les versions seront revérifiées avant chaque mise à jour majeure.
