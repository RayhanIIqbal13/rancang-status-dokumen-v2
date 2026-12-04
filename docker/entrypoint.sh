#!/usr/bin/env bash
set -e

cd /var/www/html

# 1. Configure dynamic Nginx port into writable /tmp/nginx.conf (HF Spaces=7860, Render=10000, Koyeb=8000)
LISTEN_PORT="${PORT:-7860}"
mkdir -p \
    /tmp/nginx_client_body \
    /tmp/nginx_proxy \
    /tmp/nginx_fastcgi \
    /tmp/nginx_uwsgi \
    /tmp/nginx_scgi
sed "s/__PORT__/${LISTEN_PORT}/g" /etc/nginx/nginx.conf.template > /tmp/nginx.conf
echo "[entrypoint] Nginx configured to listen on port ${LISTEN_PORT} (uid=$(id -u))"

# 2. Ensure Laravel runtime directories exist
mkdir -p \
    storage/app/public/proposals \
    storage/app/public/pendukung \
    storage/app/public/bukti_pengeluaran \
    storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache \
    database

# 3. Ensure .env exists (fallback when host only sets partial env vars)
if [ ! -f .env ]; then
    cp .env.example .env
fi

# 4. Normalize / auto-generate APP_KEY safely (works with zero manual secrets OR arbitrary Render/HF secret)
if [ -n "${APP_KEY:-}" ]; then
    NORMALIZED_KEY=$(php -r '
        $k = getenv("APP_KEY") ?: "";
        if (str_starts_with($k, "base64:")) {
            $decoded = base64_decode(substr($k, 7), true);
            if ($decoded !== false && strlen($decoded) === 32) {
                echo $k;
                exit(0);
            }
        } elseif (strlen($k) === 32) {
            echo $k;
            exit(0);
        }
        echo "base64:" . base64_encode(hash("sha256", $k, true));
    ')
    if [ "${NORMALIZED_KEY}" != "${APP_KEY}" ]; then
        echo "[entrypoint] Normalized non-standard APP_KEY into valid 32-byte base64 AES-256 key."
    fi
    export APP_KEY="${NORMALIZED_KEY}"
else
    if ! grep -q '^APP_KEY=base64:' .env; then
        echo "[entrypoint] APP_KEY not set, generating one..."
        php artisan key:generate --force --no-interaction
    fi
fi

# 5. Smart Database URL auto-detection (Neon PostgreSQL / Supabase / TiDB MySQL)
EFFECTIVE_DB_URL="${DB_URL:-${DATABASE_URL:-}}"
if [ -n "${EFFECTIVE_DB_URL}" ]; then
    export DB_URL="${EFFECTIVE_DB_URL}"
    case "${EFFECTIVE_DB_URL}" in
        postgres://*|postgresql://*)
            export DB_CONNECTION="pgsql"
            export DB_SSLMODE="${DB_SSLMODE:-require}"
            echo "[entrypoint] Detected PostgreSQL URL -> using pgsql (sslmode=${DB_SSLMODE})"
            ;;
        mysql://*)
            export DB_CONNECTION="mysql"
            echo "[entrypoint] Detected MySQL URL -> using mysql"
            ;;
    esac
fi

# 6. If using SQLite (0-setup default), ensure sqlite file exists
DB_CONN="${DB_CONNECTION:-sqlite}"
if [ "${DB_CONN}" = "sqlite" ]; then
    SQLITE_PATH="${DB_DATABASE:-/var/www/html/database/database.sqlite}"
    mkdir -p "$(dirname "${SQLITE_PATH}")"
    if [ ! -f "${SQLITE_PATH}" ]; then
        echo "[entrypoint] Creating SQLite database at ${SQLITE_PATH}"
        touch "${SQLITE_PATH}"
    fi
fi

# 7. Create public/storage symlink
php artisan storage:link --force || true

# 8. Clear stale caches before running migrations
php artisan config:clear || true
php artisan route:clear || true
php artisan view:clear || true

# 9. Run database migrations automatically
echo "[entrypoint] Running database migrations (connection: ${DB_CONN})..."
php artisan migrate --force --no-interaction

# 10. Auto-seed demo data ONLY if users table is currently empty
if [ "${AUTO_SEED_DEMO:-true}" = "true" ]; then
    USER_COUNT=$(php -r '
        require "vendor/autoload.php";
        $app = require "bootstrap/app.php";
        $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
        try {
            echo Illuminate\Support\Facades\DB::table("users")->count();
        } catch (Throwable $e) {
            echo "0";
        }
    ')
    if [ "${USER_COUNT}" = "0" ]; then
        echo "[entrypoint] Empty database detected — seeding FSTI ITK demo accounts, SBM, & sample documents..."
        php artisan db:seed --force --no-interaction
    else
        echo "[entrypoint] Database already has ${USER_COUNT} user(s) — skipping demo seeder."
    fi
fi

# 11. Optimize Laravel caches for fast production performance
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "[entrypoint] Starting SIM-KEUANGAN FSTI ITK (v2)..."
exec "$@"
