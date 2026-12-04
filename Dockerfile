# ==============================================================================
# SIM-KEUANGAN FSTI ITK (v2) — Multi-Stage Production Dockerfile
# 100% Free-Hosting Ready: Render.com Free, Hugging Face Spaces, Koyeb, Railway
# Supports SQLite (0-setup), PostgreSQL (Neon/Supabase), & MySQL (TiDB/Aiven)
# ==============================================================================

# --- Stage 1: Install PHP Production Dependencies (Composer) ---
# Built first so Tailwind @source & Ziggy paths in vendor/ are present for Vite
FROM composer:2 AS vendor-builder
WORKDIR /app

COPY composer.json composer.lock ./
RUN composer install \
    --no-dev \
    --prefer-dist \
    --no-interaction \
    --no-progress \
    --no-scripts \
    --optimize-autoloader

# --- Stage 2: Build Frontend Assets (React 19 + Inertia + Tailwind v4 + Vite 6) ---
# Uses Debian slim (glibc) so linux-x64-gnu native binaries (Rollup/Tailwind/LightningCSS) work cleanly
FROM node:22-slim AS frontend-builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY vite.config.js tsconfig.json ./
COPY resources ./resources
COPY public ./public
COPY --from=vendor-builder /app/vendor ./vendor

RUN npm run build

# --- Stage 3: Final Runtime Image (PHP 8.3-FPM + Nginx + Supervisor) ---
FROM php:8.3-fpm-alpine

RUN apk add --no-cache \
    bash \
    curl \
    nginx \
    supervisor \
    sqlite \
    sqlite-dev \
    postgresql-dev \
    libpng-dev \
    libjpeg-turbo-dev \
    freetype-dev \
    libzip-dev \
    oniguruma-dev \
    icu-dev \
    ca-certificates \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j$(nproc) \
        pdo \
        pdo_sqlite \
        pdo_mysql \
        pdo_pgsql \
        mbstring \
        zip \
        bcmath \
        gd \
        intl \
        opcache \
    && rm -rf /var/cache/apk/*

WORKDIR /var/www/html

# Copy application source
COPY . .

# Copy built vendor & Vite production assets
COPY --from=vendor-builder /app/vendor ./vendor
COPY --from=frontend-builder /app/public/build ./public/build

# Remove any accidental dev artifacts
RUN rm -f public/hot

# Copy Docker runtime configs
COPY docker/php.ini /usr/local/etc/php/conf.d/99-custom.ini
COPY docker/php-fpm-env.conf /usr/local/etc/php-fpm.d/zz-env.conf
COPY docker/nginx.conf /etc/nginx/http.d/default.conf.template
COPY docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh

# Normalize line endings (Windows CRLF -> Unix LF) and set permissions
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh \
    && chmod +x /usr/local/bin/entrypoint.sh \
    && mkdir -p \
        storage/app/public/proposals \
        storage/app/public/pendukung \
        storage/app/public/bukti_pengeluaran \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        bootstrap/cache \
        /run/nginx \
        /var/log/supervisor \
    && chown -R www-data:www-data storage bootstrap/cache database \
    && chmod -R 775 storage bootstrap/cache database

# Run package discovery cleanly at build time
RUN php artisan package:discover --ansi || true

ENV PORT=8080
EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/conf.d/supervisord.conf"]
