<?php

/**
 * Vercel Serverless Entrypoint for SIM-KEUANGAN FSTI ITK (v2)
 * Prepares writable /tmp directories before handing off to Laravel's public/index.php.
 */

$tmpDirs = [
    '/tmp/views',
    '/tmp/storage/app/public/proposals',
    '/tmp/storage/app/public/pendukung',
    '/tmp/storage/app/public/bukti_pengeluaran',
    '/tmp/storage/framework/cache/data',
    '/tmp/storage/framework/sessions',
    '/tmp/storage/framework/views',
    '/tmp/storage/logs',
];

foreach ($tmpDirs as $dir) {
    if (! is_dir($dir)) {
        @mkdir($dir, 0777, true);
    }
}

require __DIR__.'/../public/index.php';
