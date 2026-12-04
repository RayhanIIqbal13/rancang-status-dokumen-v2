export interface KodeAkunItem {
    code: string;
    nama: string;
    fullLabel: string;
    group: string;
    deskripsi: string;
    contoh: string;
}

export const KODE_AKUN_LIST: KodeAkunItem[] = [
    // 5211 - Belanja Barang Operasional
    {
        code: '521111',
        nama: 'Belanja Keperluan Perkantoran',
        fullLabel: '521111 - Belanja Keperluan Perkantoran',
        group: 'Belanja Barang Operasional (5211)',
        deskripsi: 'Pengeluaran untuk membiayai keperluan operasional sehari-hari perkantoran/unit kerja yang habis pakai.',
        contoh: 'ATK rutin operasional, kertas, tinta printer kantor, langganan koran/majalah dinas, air minum galon harian.',
    },
    {
        code: '521113',
        nama: 'Belanja Penambah Daya Tahan Tubuh',
        fullLabel: '521113 - Belanja Penambah Daya Tahan Tubuh',
        group: 'Belanja Barang Operasional (5211)',
        deskripsi: 'Pengeluaran untuk penyediaan makanan/minuman suplemen penambah daya tahan tubuh bagi pegawai sesuai SBM.',
        contoh: 'Susu, vitamin, suplemen makanan pegawai saat bertugas lembur atau kondisi kerja berisiko tinggi.',
    },
    {
        code: '521115',
        nama: 'Belanja Honor Operasional Satuan Kerja',
        fullLabel: '521115 - Belanja Honor Operasional Satuan Kerja',
        group: 'Belanja Barang Operasional (5211)',
        deskripsi: 'Honorarium terkait operasional rutin pengelolaan keuangan satuan kerja (KPA, PPK, PPSPM, Bendahara Pengeluaran, Staf Pengelola).',
        contoh: 'Honor pejabat perbendaharaan, honor pengelola SAIBA/SAKTI, honor pembantu bendahara pengeluaran.',
    },

    // 5212 - Belanja Barang Non Operasional
    {
        code: '521211',
        nama: 'Belanja Bahan',
        fullLabel: '521211 - Belanja Bahan',
        group: 'Belanja Barang Non Operasional (5212)',
        deskripsi: 'Pengeluaran untuk bahan habis pakai pelaksanaan suatu kegiatan non-operasional/insidental (seminar, pelatihan, rapat, dll).',
        contoh: 'Konsumsi makan/snack rapat & seminar, seminar kit, sertifikat, spanduk/backdrop panggung, fotokopi modul acara.',
    },
    {
        code: '521213',
        nama: 'Belanja Honor Output Kegiatan',
        fullLabel: '521213 - Belanja Honor Output Kegiatan',
        group: 'Belanja Barang Non Operasional (5212)',
        deskripsi: 'Honorarium yang dibayarkan atas dasar output kegiatan tertentu yang ditetapkan dengan Surat Keputusan (SK).',
        contoh: 'Honor narasumber seminar, pemateri kuliah tamu, moderator, instruktur workshop, panitia kegiatan ber-SK.',
    },
    {
        code: '521219',
        nama: 'Belanja Barang Non Operasional Lainnya',
        fullLabel: '521219 - Belanja Barang Non Operasional Lainnya',
        group: 'Belanja Barang Non Operasional (5212)',
        deskripsi: 'Pengeluaran barang habis pakai lainnya yang tidak tertampung pada akun belanja bahan 521211.',
        contoh: 'Plakat cinderamata narasumber, piala/medali penghargaan kompetisi mahasiswa, souvenir tamu dinas.',
    },

    // 5221 - Belanja Jasa
    {
        code: '522111',
        nama: 'Belanja Langganan Daya dan Jasa',
        fullLabel: '522111 - Belanja Langganan Daya dan Jasa',
        group: 'Belanja Jasa (5221)',
        deskripsi: 'Pengeluaran untuk pembayaran langganan listrik, telepon, air, gas, dan internet kampus.',
        contoh: 'Tagihan PLN gedung fakultas, tagihan PDAM, penyedia bandwidth/internet kampus.',
    },
    {
        code: '522131',
        nama: 'Belanja Jasa Konsultan',
        fullLabel: '522131 - Belanja Jasa Konsultan',
        group: 'Belanja Jasa (5221)',
        deskripsi: 'Pengeluaran untuk pengadaan jasa konsultansi perencanaan, pengawasan, atau perancangan keahlian.',
        contoh: 'Konsultan audit mutu akademik eksternal, konsultan arsitektur/perencanaan gedung.',
    },
    {
        code: '522141',
        nama: 'Belanja Sewa',
        fullLabel: '522141 - Belanja Sewa',
        group: 'Belanja Jasa (5221)',
        deskripsi: 'Pengeluaran untuk sewa ruang rapat, gedung pertemuan di luar kantor, sewa kendaraan dinas, atau peralatan kegiatan.',
        contoh: 'Sewa aula pertemuan di luar kampus, sewa bus/mobil operasional tamu, sewa sound system dan proyektor outdoor.',
    },
    {
        code: '522151',
        nama: 'Belanja Jasa Profesi',
        fullLabel: '522151 - Belanja Jasa Profesi',
        group: 'Belanja Jasa (5221)',
        deskripsi: 'Honorarium yang diberikan kepada narasumber/pakar/praktisi eksternal bersertifikat profesi atas keahlian khususnya.',
        contoh: 'Honor tenaga ahli asesor akreditasi internasional, praktisi industri program praktisi mengajar, reviewer jurnal bersertifikat.',
    },
    {
        code: '522191',
        nama: 'Belanja Jasa Lainnya',
        fullLabel: '522191 - Belanja Jasa Lainnya',
        group: 'Belanja Jasa (5221)',
        deskripsi: 'Pengeluaran jasa pihak ketiga yang tidak dapat diklasifikasikan ke akun jasa lainnya.',
        contoh: 'Jasa cleaning service, jasa keamanan/satpam, jasa publikasi artikel ilmiah di jurnal bereputasi, jasa ekspedisi/kurir berkas.',
    },

    // 5241 - Belanja Perjalanan Dinas
    {
        code: '524111',
        nama: 'Belanja Perjalanan Dinas Biasa',
        fullLabel: '524111 - Belanja Perjalanan Dinas Biasa',
        group: 'Belanja Perjalanan Dinas (5241)',
        deskripsi: 'Pengeluaran perjalanan dinas luar kota/provinsi meliputi tiket transport, penginapan hotel, dan uang harian SBM.',
        contoh: 'Tiket pesawat dinas Jakarta - Balikpapan, hotel dinas luar daerah, uang harian dinas luar kota.',
    },
    {
        code: '524113',
        nama: 'Belanja Perjalanan Dinas Dalam Kota',
        fullLabel: '524113 - Belanja Perjalanan Dinas Dalam Kota',
        group: 'Belanja Perjalanan Dinas (5241)',
        deskripsi: 'Biaya transport lokal dan uang harian untuk kegiatan dinas di dalam wilayah kota Balikpapan (tanpa menginap).',
        contoh: 'Transport lokal antar instansi di Balikpapan (Kampus ITK ke Pemkot Balikpapan / Mitra Industri lokal).',
    },
    {
        code: '524114',
        nama: 'Belanja Perjalanan Dinas Paket Meeting Dalam Kota',
        fullLabel: '524114 - Belanja Perjalanan Dinas Paket Meeting Dalam Kota',
        group: 'Belanja Perjalanan Dinas (5241)',
        deskripsi: 'Paket rapat halfday, fullday, atau fullboard meeting di hotel dalam kota sesuai SBM, termasuk uang saku peserta rapat.',
        contoh: 'Konsinyering kurikulum di hotel Balikpapan (paket fullday meeting + uang saku paket meeting).',
    },
    {
        code: '524119',
        nama: 'Belanja Perjalanan Dinas Paket Meeting Luar Kota',
        fullLabel: '524119 - Belanja Perjalanan Dinas Paket Meeting Luar Kota',
        group: 'Belanja Perjalanan Dinas (5241)',
        deskripsi: 'Paket rapat konsinyering/workshop fullboard di hotel luar kota, mencakup transport perjalanan, paket meeting hotel, dan uang saku.',
        contoh: 'Workshop penyusunan borang akreditasi fullboard di hotel Samarinda / luar provinsi.',
    },

    // 53 - Belanja Modal
    {
        code: '532111',
        nama: 'Belanja Modal Peralatan dan Mesin',
        fullLabel: '532111 - Belanja Modal Peralatan dan Mesin',
        group: 'Belanja Modal (53)',
        deskripsi: 'Pengadaan peralatan dan mesin yang memenuhi kriteria kapitalisasi BMN (masa manfaat > 1 tahun & nilai per unit di atas batas kapitalisasi).',
        contoh: 'Pengadaan laptop dosen, PC workstation lab, server komputasi riset, printer barcode, alat ukur laboratorium.',
    },
    {
        code: '536111',
        nama: 'Belanja Modal Lainnya',
        fullLabel: '536111 - Belanja Modal Lainnya',
        group: 'Belanja Modal (53)',
        deskripsi: 'Pengadaan aset tak berwujud dan aset tetap lainnya yang memenuhi kriteria kapitalisasi.',
        contoh: 'Lisensi software akademik berbayar (MATLAB, AutoCAD), lisensi sistem informasi fakultas, lisensi database jurnal institusi.',
    },
];

export const KODE_AKUN_GROUPS = [
    'Belanja Barang Operasional (5211)',
    'Belanja Barang Non Operasional (5212)',
    'Belanja Jasa (5221)',
    'Belanja Perjalanan Dinas (5241)',
    'Belanja Modal (53)',
];

export const DEFAULT_KODE_AKUN = '521211 - Belanja Bahan';
