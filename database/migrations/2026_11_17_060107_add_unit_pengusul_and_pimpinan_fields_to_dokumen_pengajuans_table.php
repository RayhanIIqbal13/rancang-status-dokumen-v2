<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('dokumen_pengajuans', function (Blueprint $table) {
            $table->string('unit_pengusul')->nullable()->after('nama_kegiatan');
            $table->string('iku_target')->nullable()->after('uraian');
            $table->string('keputusan_pimpinan')->nullable()->after('status_terkini');
            $table->text('catatan_pimpinan')->nullable()->after('keputusan_pimpinan');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('dokumen_pengajuans', function (Blueprint $table) {
            $table->dropColumn([
                'unit_pengusul',
                'iku_target',
                'keputusan_pimpinan',
                'catatan_pimpinan',
            ]);
        });
    }
};
