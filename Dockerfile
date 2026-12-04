# ==============================================================================
# SIM-KEUANGAN FSTI ITK (v2) — Rootless Multi-Stage Production Dockerfile
# 100% Free-Hosting Ready: Hugging Face Spaces (UID 1000), Render, Koyeb, Railway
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

# --- Stage 3: Final Rootless Runtime Image (PHP 8.3-FPM + Nginx + Supervisor) ---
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

# Create non-root user (UID 1000 — required by Hugging Face Spaces)
RUN adduser -D -u 1000 appuser

WORKDIR /var/www/html

# Copy application source
COPY . .

# Copy built vendor & Vite production assets
COPY --from=vendor-builder /app/vendor ./vendor
COPY --from=frontend-builder /app/public/build ./public/build

# Remove any accidental dev artifacts
RUN rm -f public/hot

# Copy rootless Docker runtime configs
COPY docker/php.ini /usr/local/etc/php/conf.d/99-custom.ini
COPY docker/php-fpm-app.conf /usr/local/etc/php-fpm-app.conf
COPY docker/nginx.conf /etc/nginx/nginx.conf.template
COPY docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh

# Normalize line endings (Windows CRLF -> Unix LF), create runtime dirs, and hand ownership to UID 1000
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
        database \
    && php artisan package:discover --ansi || true \
    && chown -R 1000:1000 /var/www/html \
    && chmod -R 775 /var/www/html/storage /var/www/html/bootstrap/cache /var/www/html/database

# Production defaults (0-setup out of the box on Hugging Face Spaces; all overridable via Env/Secrets)
ENV APP_NAME="SIM-Keuangan FSTI ITK" \
    APP_ENV=production \
    APP_DEBUG=false \
    APP_TIMEZONE=Asia/Makassar \
    APP_LOCALE=id \
    FORCE_HTTPS=true \
    LOG_CHANNEL=stderr \
    LOG_LEVEL=warning \
    SESSION_DRIVER=file \
    SESSION_LIFETIME=120 \
    SESSION_SECURE_COOKIE=true \
    SESSION_SAME_SITE=none \
    SESSION_PARTITIONED_COOKIE=true \
    CACHE_STORE=file \
    QUEUE_CONNECTION=sync \
    FILESYSTEM_DISK=local \
    DB_CONNECTION=sqlite \
    DB_DATABASE=/var/www/html/database/database.sqlite \
    AUTO_SEED_DEMO=true \
    PORT=7860

USER 1000
EXPOSE 7860

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/conf.d/supervisord.conf"]
