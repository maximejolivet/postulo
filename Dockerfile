# Image unique de l'application : Symfony + interface React compilée (monolithe, même origine).

# 1. Build de l'interface React (Vite) : produit public/build/app.js et app.css.
FROM node:24-alpine AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json vite.config.ts ./
COPY assets ./assets
RUN npm run build

# 2. Runtime PHP (FrankenPHP, PHP 8.4, version figée dans docs/VERSIONS.md).
FROM dunglas/frankenphp:1.14.0-php8.4 AS runtime
RUN install-php-extensions pdo_mysql intl opcache zip
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

ENV APP_ENV=prod \
    SERVER_NAME=http://:8080 \
    COMPOSER_ALLOW_SUPERUSER=1
WORKDIR /app

COPY composer.json composer.lock symfony.lock ./
RUN composer install --no-dev --no-scripts --no-progress --no-interaction --prefer-dist

COPY . .
COPY --from=frontend /app/public/build ./public/build
RUN composer dump-autoload --classmap-authoritative --no-dev \
 && php bin/console cache:warmup --env=prod \
 && mkdir -p var/storage/documents \
 && chown -R www-data:www-data var

# Caddy (FrankenPHP) écrit son état dans /data et /config : à donner à l'utilisateur non root.
RUN mkdir -p /data /config && chown -R www-data:www-data /data /config

# Processus non root : une faille dans PHP ou FrankenPHP ne donne pas root dans le conteneur.
USER www-data

EXPOSE 8080
