<?php

namespace App\Enums;

enum DocumentStatus: string
{
    case Diajukan = 'Diajukan';
    case VerifikasiFakultas = 'Verifikasi Fakultas';
    case PerluRevisi = 'Perlu Revisi';
    case MenungguSK = 'Menunggu SK / Penetapan Universitas';
    case Disetujui = 'Disetujui, Kegiatan Berjalan';
    case SpjDiverifikasi = 'SPJ Diterima & Diverifikasi';
    case DiteruskanPPK = 'Diteruskan ke PPK';
    case DiprosesSakti = 'Diproses di SAKTI';
    case DanaCair = 'Dana Cair';
    case Ditolak = 'Ditolak';

    /**
     * Get human-readable Indonesian label.
     */
    public function label(): string
    {
        return $this->value;
    }

    /**
     * Order sequence of the workflow stage.
     */
    public function order(): int
    {
        return match ($this) {
            self::Diajukan => 1,
            self::VerifikasiFakultas => 2,
            self::PerluRevisi => 3,
            self::MenungguSK => 4,
            self::Disetujui => 5,
            self::SpjDiverifikasi => 6,
            self::DiteruskanPPK => 7,
            self::DiprosesSakti => 8,
            self::DanaCair => 9,
            self::Ditolak => 10,
        };
    }

    /**
     * Official description per Table 3.2.
     */
    public function description(): string
    {
        return match ($this) {
            self::Diajukan => 'Usulan dan proposal telah dikirim pengusul.',
            self::VerifikasiFakultas => 'Kelengkapan dan kepatuhan SBM sedang diperiksa.',
            self::PerluRevisi => 'Terdapat catatan perbaikan; pengusul menerima notifikasi.',
            self::MenungguSK => 'Berkas diteruskan ke universitas; status diperbarui manual.',
            self::Disetujui => 'SK terbit atau alokasi disetujui; pengusul dapat melaksanakan kegiatan.',
            self::SpjDiverifikasi => 'Bukti digital dan berkas fisik SPJ diperiksa staf keuangan.',
            self::DiteruskanPPK => 'Berkas SPJ lengkap diteruskan ke Pejabat Pembuat Komitmen (PPK) untuk pengesahan pembayaran.',
            self::DiprosesSakti => 'Data dicatat manual ke SAKTI dan menunggu penerbitan SP2D.',
            self::DanaCair => 'Realisasi pencairan dicatat; siklus selesai.',
            self::Ditolak => 'Usulan kegiatan ditolak oleh Pimpinan (Dekanat) dan bersifat final (tidak dapat direvisi).',
        };
    }

    /**
     * Designated actor per Table 3.2.
     */
    public function updatedByDescription(): string
    {
        return match ($this) {
            self::Diajukan => 'Sistem (otomatis)',
            self::VerifikasiFakultas => 'Staf Keuangan',
            self::PerluRevisi => 'Staf Keuangan',
            self::MenungguSK => 'Staf Keuangan',
            self::Disetujui => 'Pimpinan (WD II / Dekan)',
            self::SpjDiverifikasi => 'Pengusul / Staf Keuangan',
            self::DiteruskanPPK => 'Staf Keuangan',
            self::DiprosesSakti => 'Operator SAKTI',
            self::DanaCair => 'Bendahara Pengeluaran',
            self::Ditolak => 'Pimpinan (WD II / Dekan)',
        };
    }

    /**
     * Default document holder position for this stage.
     */
    public function defaultPosisiBerkas(): string
    {
        return match ($this) {
            self::Diajukan => 'Subbag Keuangan Fakultas',
            self::VerifikasiFakultas => 'Subbag Keuangan Fakultas',
            self::PerluRevisi => 'Pengusul',
            self::MenungguSK => 'Biro Perencanaan & Keuangan Universitas',
            self::Disetujui => 'Pelaksana Kegiatan / Pengusul',
            self::SpjDiverifikasi => 'Subbag Keuangan Fakultas',
            self::DiteruskanPPK => 'PPK (Pejabat Pembuat Komitmen)',
            self::DiprosesSakti => 'Operator SAKTI / BPP',
            self::DanaCair => 'Selesai (Bendahara Pengeluaran)',
            self::Ditolak => 'Arsip Fakultas / Pengusul',
        };
    }

    /**
     * Semantic color theme for UI badges and timeline items.
     */
    public function color(): string
    {
        return match ($this) {
            self::Diajukan => 'blue',
            self::VerifikasiFakultas => 'amber',
            self::PerluRevisi => 'rose',
            self::MenungguSK => 'indigo',
            self::Disetujui => 'emerald',
            self::SpjDiverifikasi => 'purple',
            self::DiteruskanPPK => 'cyan',
            self::DiprosesSakti => 'orange',
            self::DanaCair => 'teal',
            self::Ditolak => 'rose',
        };
    }

    /**
     * Checks if this status is the terminal state.
     */
    public function isCompleted(): bool
    {
        return $this === self::DanaCair || $this === self::Ditolak;
    }

    /**
     * Checks if this status indicates a rejected proposal.
     */
    public function isRejected(): bool
    {
        return $this === self::Ditolak;
    }

    /**
     * Checks if this status indicates a revision is required.
     */
    public function isRevision(): bool
    {
        return $this === self::PerluRevisi;
    }

    /**
     * Get allowed sequential next statuses from this status.
     *
     * @return array<DocumentStatus>
     */
    public function allowedNextStatuses(): array
    {
        return match ($this) {
            self::Diajukan => [self::VerifikasiFakultas],
            self::VerifikasiFakultas => [self::MenungguSK, self::PerluRevisi],
            self::PerluRevisi => [self::VerifikasiFakultas, self::SpjDiverifikasi],
            self::MenungguSK => [self::Disetujui, self::Ditolak],
            self::Disetujui => [self::SpjDiverifikasi],
            self::SpjDiverifikasi => [self::DiteruskanPPK, self::PerluRevisi],
            self::DiteruskanPPK => [self::DiprosesSakti, self::PerluRevisi],
            self::DiprosesSakti => [self::DanaCair],
            self::DanaCair => [],
            self::Ditolak => [],
        };
    }

    /**
     * Check if transition to target status is valid in sequence.
     */
    public function canTransitionSequentiallyTo(DocumentStatus $target): bool
    {
        return in_array($target, $this->allowedNextStatuses(), true);
    }

    /**
     * Return list of all stages with metadata for client consumption.
     *
     * @return array<int, array{value: string, label: string, order: int, description: string, updated_by: string, default_posisi: string, color: string}>
     */
    public static function stages(): array
    {
        return array_map(fn (self $status) => [
            'value' => $status->value,
            'label' => $status->label(),
            'order' => $status->order(),
            'description' => $status->description(),
            'updated_by' => $status->updatedByDescription(),
            'default_posisi' => $status->defaultPosisiBerkas(),
            'color' => $status->color(),
        ], self::cases());
    }
}
