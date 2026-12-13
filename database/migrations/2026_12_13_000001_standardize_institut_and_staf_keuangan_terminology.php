<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Standardize terminology from "Universitas" -> "Institut" and
     * "Operator SAKTI" / "Bendahara Pengeluaran" -> "Staf Keuangan" on existing records.
     */
    public function up(): void
    {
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

        DB::table('status_trackings')
            ->where('catatan', 'like', '%Biro Perencanaan dan Keuangan Universitas%')
            ->get(['id', 'catatan'])
            ->each(function ($row) {
                DB::table('status_trackings')
                    ->where('id', $row->id)
                    ->update([
                        'catatan' => str_replace(
                            'Biro Perencanaan dan Keuangan Universitas',
                            'Biro Perencanaan dan Keuangan Institut',
                            $row->catatan
                        ),
                    ]);
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('dokumen_pengajuans')
            ->where('status_terkini', 'Menunggu SK / Penetapan Institut')
            ->update(['status_terkini' => 'Menunggu SK / Penetapan Universitas']);

        DB::table('dokumen_pengajuans')
            ->where('jenis_anggaran', 'RKA-K/L Institut')
            ->update(['jenis_anggaran' => 'RKA-K/L Universitas']);

        DB::table('status_trackings')
            ->where('tahap', 'Menunggu SK / Penetapan Institut')
            ->update(['tahap' => 'Menunggu SK / Penetapan Universitas']);
    }
};
