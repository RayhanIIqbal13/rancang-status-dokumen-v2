export interface UnitOption {
    name: string;
    code?: string;
    desc?: string;
}

export interface UnitGroup {
    group: string;
    units: UnitOption[];
}

export const JSAD_UNITS_GROUP: UnitGroup = {
    group: 'Jurusan Sains dan Analitika Data (JSAD)',
    units: [
        { name: 'Program Studi Fisika', code: '01', desc: 'Kode NIM: 01' },
        { name: 'Program Studi Matematika', code: '02', desc: 'Kode NIM: 02' },
        { name: 'Program Studi Statistika', code: '16', desc: 'Kode NIM: 16' },
        { name: 'Program Studi Ilmu Aktuaria', code: '17', desc: 'Kode NIM: 17' },
        { name: 'Jurusan Sains dan Analitika Data', code: 'JSAD', desc: 'Kantor Jurusan JSAD' },
    ],
};

export const JTEIB_UNITS_GROUP: UnitGroup = {
    group: 'Jurusan Teknik Elektro, Informatika, dan Bisnis (JTEIB)',
    units: [
        { name: 'Program Studi Teknik Elektro', code: '04', desc: 'Kode NIM: 04' },
        { name: 'Program Studi Sistem Informasi', code: '10', desc: 'Kode NIM: 10' },
        { name: 'Program Studi Informatika', code: '11', desc: 'Kode NIM: 11' },
        { name: 'Program Studi Bisnis Digital', code: '20', desc: 'Kode NIM: 20' },
        { name: 'Program Studi Teknik Biomedis', desc: 'S1 Teknik Biomedis' },
        { name: 'Program Studi Magister Manajemen Teknologi', desc: 'S2 MMT' },
        { name: 'Jurusan Teknik Elektro, Informatika, dan Bisnis', code: 'JTEIB', desc: 'Kantor Jurusan JTEIB' },
    ],
};

export const LAB_UNITS_GROUP: UnitGroup = {
    group: 'Laboratorium & Unit Pendukung Fakultas',
    units: [
        { name: 'Laboratorium Fisika Lanjut', desc: 'Lab Lanjut' },
        { name: 'Laboratorium Fisika Dasar', desc: 'Lab Fisika' },
        { name: 'Laboratorium Komputasi dan Data', desc: 'Lab Riset Data' },
        { name: 'Laboratorium Sistem Cerdas', desc: 'Lab Riset AI' },
        { name: 'Laboratorium Inovasi Digital', desc: 'Lab Software' },
        { name: 'Gugus Jaminan Mutu (GJM) Fakultas', desc: 'GJM FSTI' },
        { name: 'Kemahasiswaan', desc: 'Ormawa / Himpunan Mahasiswa' },
        { name: 'FAKULTAS', desc: 'Dekanat / BPP' },
    ],
};

export const MANAGEMENT_UNITS_GROUP: UnitGroup = {
    group: 'Unit Manajemen, Keuangan & Administrasi ITK',
    units: [
        { name: 'Biro Perencanaan dan Keuangan ITK', desc: 'Admin Sistem' },
        { name: 'Subbag Keuangan & Verifikasi FSTI ITK', desc: 'Staf Keuangan / Verifikator' },
        { name: 'Dekanat FSTI ITK', desc: 'Pimpinan / Dekan / Wadek II' },
    ],
};

/**
 * 20 Unit Resmi Pengusul Kegiatan & Penerima Pagu Anggaran FSTI ITK
 * (Digunakan di Form Pengajuan Usulan Kegiatan: dokumen/create.tsx).
 * Mencakup JSAD, JTEIB, dan Laboratorium & Unit Pendukung Fakultas.
 * TIDAK mencakup Biro PK, Subbag Keuangan, maupun Dekanat karena mereka adalah verifikator/pimpinan.
 */
export const FSTI_UNITS_STRUCTURE: UnitGroup[] = [
    JSAD_UNITS_GROUP,
    JTEIB_UNITS_GROUP,
    LAB_UNITS_GROUP,
];

/**
 * Struktur Unit untuk Akun Pengguna Sistem (Digunakan di Menu Data Pengguna).
 * HANYA berisi Program Studi / Jurusan dan Unit Kantor Manajemen / Administrasi.
 * TIDAK memasukkan Laboratorium & Unit Pendukung Fakultas (karena akun pengguna hanya untuk orang/prodi/staf).
 */
export const USER_UNITS_STRUCTURE: UnitGroup[] = [
    JSAD_UNITS_GROUP,
    JTEIB_UNITS_GROUP,
    MANAGEMENT_UNITS_GROUP,
];

/**
 * Daftar Unit Pengusul Usulan Proposal Kegiatan (20 Unit).
 */
export const PROPOSAL_UNITS: string[] = FSTI_UNITS_STRUCTURE.flatMap((g) => g.units.map((u) => u.name));

/**
 * Seluruh nama unit yang valid di sistem.
 */
export const ALL_FSTI_UNITS: string[] = Array.from(
    new Set([
        ...USER_UNITS_STRUCTURE.flatMap((g) => g.units.map((u) => u.name)),
        ...LAB_UNITS_GROUP.units.map((u) => u.name),
    ])
);

export const NIM_PRODI_MAP: Record<string, string> = {
    '01': 'Program Studi Fisika',
    '02': 'Program Studi Matematika',
    '04': 'Program Studi Teknik Elektro',
    '10': 'Program Studi Sistem Informasi',
    '11': 'Program Studi Informatika',
    '16': 'Program Studi Statistika',
    '17': 'Program Studi Ilmu Aktuaria',
    '20': 'Program Studi Bisnis Digital',
};

/**
 * Detect program studi from NIM digits (e.g. "10231080" -> "Program Studi Sistem Informasi")
 */
export function detectProdiFromNim(nim: string | null | undefined): string | null {
    if (!nim) return null;
    const clean = nim.trim();
    if (clean.length >= 2) {
        const prefix = clean.substring(0, 2);
        return NIM_PRODI_MAP[prefix] || null;
    }
    return null;
}

/**
 * Get default unit for user role
 */
export function getDefaultUnitForRole(role: string): string {
    switch (role) {
        case 'admin':
            return 'Biro Perencanaan dan Keuangan ITK';
        case 'staf_keuangan':
            return 'Subbag Keuangan & Verifikasi FSTI ITK';
        case 'pimpinan':
            return 'Dekanat FSTI ITK';
        case 'pengusul':
        default:
            return 'Program Studi Sistem Informasi';
    }
}
