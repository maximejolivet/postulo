# Versions de la stack

Date de vérification : 2026-11-30. Vérifiées sur les registres publics (Packagist, npm, Docker Hub) à cette date.

Les décisions d'architecture sont suivies dans `docs/ARCHITECTURE.md`, section 14 (identifiants `DEC-NNN`).

| Composant | Version | Raison |
|---|---|---|
| Symfony | 7.4 LTS (7.4.24) | Version LTS maintenue ; PHP ≥ 8.2 |
| PHP | 8.4 (image `dunglas/frankenphp:1.14.0-php8.4`) | Compatible Symfony 7.4 et plus stable que la 8.5 récente |
| Doctrine ORM | 3.x (dernière stable 3.8.0) | Compatible Symfony 7.4 via doctrine-bundle |
| MariaDB | 11.4 LTS (`mariadb:11.4`), phpMyAdmin 5 | Hébergement MariaDB/MySQL imposé (DEC-011) |
| Elasticsearch | 9.5.7 | Version courante ; licence à confirmer (D-21) |
| React | 19.3.1 | Version courante |
| Vite | 8.4.0 | Version courante |
| TypeScript | 7.0.2 | Version courante |
| Tailwind CSS | 4.3.5 (`@tailwindcss/vite`) | Version courante |
| Gabarit UI | TailAdmin React (dépôt `TailAdmin/free-react-tailwind-admin-dashboard`, licence MIT) | Composants repris et adaptés dans `assets/components/ui/`, sans dépendance npm |
| Police Outfit | `@fontsource-variable/outfit` 5.3.1 | Auto-hébergée : la CSP interdit les polices externes |
| Vitest | 5.1.2 | Version courante |
| dnd-kit | `@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0 | Versions courantes |
| React Router | 7.18.7 | Version courante |
| Traefik (production) | 3.8.1 (`traefik:v3.8.1`) | Reverse proxy HTTPS, voir `compose.prod.yaml` (DEC-012) |

Architecture : monolithe. Symfony sert la page HTML, les fichiers statiques produits par Vite et l'API JSON sur le même domaine. Pas de frontend séparé ni de SSR (DEC-001, DEC-002, DEC-008).

Versions de Symfony : la 7.4 LTS est retenue plutôt que la 8.2 (version non LTS, support plus court).

Les versions mineures et correctives seront mises à jour par `composer update` / `npm update` explicites, après relecture des notes de version. Les versions seront revérifiées avant chaque mise à jour majeure.
