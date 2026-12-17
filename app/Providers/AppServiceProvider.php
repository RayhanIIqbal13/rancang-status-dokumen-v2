<?php

namespace App\Providers;

use Illuminate\Pagination\Paginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Throwable;

class AppServiceProvider extends ServiceProvider
{
    private static bool $terminologySynced = false;

    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $shouldForceHttps = $this->app->environment('production')
            || (bool) config('app.force_https', false)
            || str_starts_with((string) config('app.url', ''), 'https://');

        if ($shouldForceHttps) {
            URL::forceScheme('https');

            Paginator::currentPathResolver(function (): string {
                $currentUrl = $this->app['request']->url();

                return preg_replace('/^http:\/\//i', 'https://', $currentUrl) ?? $currentUrl;
            });
        }

        if (! $this->app->runningInConsole()) {
            $this->syncLegacyTerminologyOnServerless();
        }
    }

    /**
     * Idempotently migrate legacy "Universitas" / "Operator SAKTI" / "Bendahara Pengeluaran"
     * database values once per cold start on serverless runtimes (e.g. Vercel + Neon)
     * where `php artisan migrate` does not run during static asset build.
     */
    private function syncLegacyTerminologyOnServerless(): void
    {
        if (self::$terminologySynced) {
            return;
        }
        self::$terminologySynced = true;

        $isServerless = (bool) (getenv('VERCEL') || isset($_ENV['VERCEL']) || isset($_SERVER['VERCEL']) || str_starts_with(base_path(), '/var/task'));
        if (! $isServerless) {
            return;
        }

        $markerFile = '/tmp/.sak_itk_terminology_synced_20261213';
        if (is_file($markerFile)) {
            return;
        }

        try {
            DB::table('dokumen_pengajuans')
                ->where('status_terkini', 'Menunggu SK / Penetapan Universitas')
                ->update(['status_terkini' => 'Menunggu SK / Penetapan Institut']);

            DB::table('dokumen_pengajuans')
                ->where('jenis_anggaran', 'RKA-K/L Universitas')
                ->update(['jenis_anggaran' => 'RKA-K/L Institut']);

            DB::table('status_trackings')
                ->where('tahap', 'Menunggu SK / Penetapan Universitas')
                ->update(['tahap' => 'Menunggu SK / Penetapan Institut']);

            $posisiMap = [
                'Biro Perencanaan & Keuangan Universitas' => 'Biro Perencanaan & Keuangan Institut',
                'Operator SAKTI / BPP' => 'Staf Keuangan (Modul SAKTI)',
                'PPK / BPP (Operator SAKTI)' => 'Staf Keuangan (Modul SAKTI)',
                'Operator SAKTI FSTI' => 'Staf Keuangan (Modul SAKTI)',
                'Selesai (Bendahara Pengeluaran)' => 'Selesai (Staf Keuangan)',
                'Bendahara Pengeluaran (Selesai)' => 'Selesai (Staf Keuangan)',
                'Ruang PPK Universitas / Fakultas' => 'Ruang PPK Institut / Fakultas',
            ];

            foreach ($posisiMap as $old => $new) {
                DB::table('status_trackings')
                    ->where('posisi_berkas', $old)
                    ->update(['posisi_berkas' => $new]);
            }

            @file_put_contents($markerFile, date('c'));
        } catch (Throwable) {
            // Never block request lifecycle if database is temporarily unreachable.
        }
    }
}
