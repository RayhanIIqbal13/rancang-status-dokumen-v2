import { StatusBadge } from '@/components/dokumen/status-badge';
import { Button } from '@/components/ui/button';
import { DatePickerInput } from '@/components/ui/date-picker-input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import { normalizePaginationUrl } from '@/lib/pagination';
import { getRealisasiCatatan } from '@/lib/utils';
import { BreadcrumbItem, BuktiPengeluaran, DocumentStatusType, DokumenPengajuan, PaginatedData, User } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertCircle,
    AlertTriangle,
    ArrowUpRight,
    BarChart3,
    CheckCircle2,
    DollarSign,
    Edit3,
    Eye,
    FileSpreadsheet,
    FileText,
    Landmark,
    Layers,
    LayoutDashboard,
    Percent,
    PieChart,
    Printer,
    Receipt,
    Scale,
    Search,
    ShieldCheck,
    Sparkles,
    TrendingUp,
    Wallet,
    X,
} from 'lucide-react';
import React, { useState } from 'react';

interface AnggaranByUnit {
    unit_pengusul: string;
    count: number;
    total_usulan: string | number;
}

interface AnggaranByAkun {
    kode_akun: string;
    nama_akun: string;
    total_nominal: number;
    jumlah_bukti: number;
    persentase: number;
}

interface AnggaranByType {
    jenis_anggaran: string;
    count: number;
    total_usulan: string | number;
}

interface StatusDistItem {
    status: DocumentStatusType;
    label: string;
    color: string;
    count: number;
    percentage: number;
}

interface LaporanIndexProps {
    summary: {
        total_dokumen: number;
        total_usulan: number;
        total_realisasi: number;
        serapan_persen: number;
    };
    anggaranByUnit?: AnggaranByUnit[];
    anggaranByType?: AnggaranByType[];
    anggaranByAkun?: AnggaranByAkun[];
    statusDistribution: StatusDistItem[];
    recentDisbursed: DokumenPengajuan[];
    realisasiDocuments?: PaginatedData<DokumenPengajuan>;
    realisasiStats?: {
        total_usulan: number;
        total_realisasi: number;
        sisa_anggaran: number;
        serapan_persen: number;
    };
    buktiList?: PaginatedData<BuktiPengeluaran>;
    buktiStats?: {
        total_bukti: number;
        total_nominal: number;
        sesuai_sbm: number;
        perlu_verifikasi: number;
    };
    defaultTab?: 'laporan' | 'realisasi' | 'bukti';
    filters?: {
        r_search?: string;
        b_search?: string;
        b_status?: string;
        tab?: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Laporan Keuangan', href: '/laporan' },
];

export default function LaporanIndex({
    summary,
    anggaranByUnit = [],
    anggaranByType = [],
    anggaranByAkun = [],
    statusDistribution = [],
    recentDisbursed = [],
    realisasiDocuments,
    realisasiStats,
    buktiList,
    buktiStats,
    defaultTab = 'laporan',
    filters,
}: LaporanIndexProps) {
    const { auth } = usePage<{ auth: { user: User } }>().props;
    const isStaffOrAdmin = auth.user.role === 'staf_keuangan' || auth.user.role === 'admin';
    const isPimpinan = auth.user.role === 'pimpinan';
    const canInputRealisasi = isStaffOrAdmin;

    const [activeLaporanTab, setActiveLaporanTab] = useState<'laporan' | 'realisasi' | 'bukti'>(() => {
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const t = params.get('tab');
            if (t === 'realisasi' || t === 'bukti' || t === 'laporan') return t;
        }
        return defaultTab || 'laporan';
    });

    const [viewMode, setViewMode] = useState<'dashboard' | 'report'>('dashboard');
    const [currentDate] = useState(() => new Date());

    // Tab 2: Realisasi Anggaran states
    const [rSearchTerm, setRSearchTerm] = useState(filters?.r_search || '');
    const [selectedDocForRealisasi, setSelectedDocForRealisasi] = useState<DokumenPengajuan | null>(null);

    const realisasiForm = useForm({
        total_realisasi: '',
        tgl_pencairan: '',
        status_pencairan: 'Dana Cair (SP2D Selesai)',
        nomor_sp2d: '',
        kategori_akun: '521211 - Belanja Bahan / Operasional',
        catatan: '',
        draf_rekap_spj: '',
    });

    // Tab 3: Bukti Pengeluaran states
    const [bSearchTerm, setBSearchTerm] = useState(filters?.b_search || '');
    const [bStatusFilter, setBStatusFilter] = useState(filters?.b_status || 'all');

    const handleTabChange = (tab: 'laporan' | 'realisasi' | 'bukti') => {
        setActiveLaporanTab(tab);
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (tab === 'laporan') {
                url.searchParams.delete('tab');
            } else {
                url.searchParams.set('tab', tab);
            }
            window.history.replaceState({}, '', url.toString());
        }
    };

    const safeSummary = {
        total_dokumen: summary?.total_dokumen ?? 0,
        total_usulan: summary?.total_usulan ?? 0,
        total_realisasi: summary?.total_realisasi ?? 0,
        serapan_persen: summary?.serapan_persen ?? 0,
    };

    const rStats = realisasiStats || {
        total_usulan: safeSummary.total_usulan,
        total_realisasi: safeSummary.total_realisasi,
        sisa_anggaran: Math.max(0, safeSummary.total_usulan - safeSummary.total_realisasi),
        serapan_persen: safeSummary.serapan_persen,
    };

    const bStats = buktiStats || {
        total_bukti: 0,
        total_nominal: 0,
        sesuai_sbm: 0,
        perlu_verifikasi: 0,
    };

    const rDocs = realisasiDocuments || { data: [], links: [], current_page: 1, last_page: 1, total: 0 };
    const bDocs = buktiList || { data: [], links: [], current_page: 1, last_page: 1, total: 0 };

    const formatCurrency = (val: string | number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(Number(val));
    };

    const formatIndonesianDate = (date: Date) => {
        return new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        }).format(date);
    };

    const formatDateStr = (dateStr?: string) => {
        if (!dateStr) return '-';
        return new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        }).format(new Date(dateStr));
    };

    const handlePrint = () => {
        window.print();
    };

    const handleRSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(route('laporan.index'), { tab: 'realisasi', r_search: rSearchTerm }, { preserveState: true });
    };

    const handleBSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(route('laporan.index'), { tab: 'bukti', b_search: bSearchTerm, b_status: bStatusFilter }, { preserveState: true });
    };

    const handleBStatusFilter = (val: string) => {
        setBStatusFilter(val);
        router.get(route('laporan.index'), { tab: 'bukti', b_search: bSearchTerm, b_status: val }, { preserveState: true });
    };

    const openEditRealisasiDialog = (doc: DokumenPengajuan) => {
        if (!canInputRealisasi) return;
        setSelectedDocForRealisasi(doc);
        const rel = doc.realisasi_anggaran;
        const parsedCatatan = getRealisasiCatatan(rel);
        realisasiForm.setData({
            total_realisasi: String(rel?.total_realisasi ?? doc.total_usulan),
            tgl_pencairan: rel?.tgl_pencairan ?? new Date().toISOString().split('T')[0],
            status_pencairan: rel?.status_pencairan ?? 'Dana Cair (SP2D Selesai)',
            nomor_sp2d: rel?.nomor_sp2d ?? '',
            kategori_akun: rel?.kategori_akun ?? '521211 - Belanja Bahan / Operasional',
            catatan: parsedCatatan,
            draf_rekap_spj: parsedCatatan,
        });
    };

    const exportAkunBelanjaCsv = () => {
        if (!anggaranByAkun || anggaranByAkun.length === 0) return;
        const headers = ['Kode Akun', 'Nama Akun Belanja', 'Jumlah Transaksi', 'Total Realisasi (Rp)', 'Proporsi (%)'];
        const rows = anggaranByAkun.map((a) => [
            `"${a.kode_akun}"`,
            `"${a.nama_akun}"`,
            a.jumlah_bukti,
            a.total_nominal,
            `"${a.persentase}%"`,
        ]);
        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `rekap_kategori_akun_belanja_sakti_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportRealisasiSaktiCsv = () => {
        if (!rDocs.data || rDocs.data.length === 0) return;
        const headers = ['Nomor Pengajuan', 'Nama Kegiatan', 'Unit Pengusul', 'Pagu Usulan (Rp)', 'Realisasi SP2D (Rp)', 'Status SAKTI', 'Nomor SP2D', 'Tanggal Pencairan'];
        const rows = rDocs.data.map((d) => [
            `"${d.nomor_pengajuan}"`,
            `"${d.nama_kegiatan.replace(/"/g, '""')}"`,
            `"${d.unit_pengusul || d.user?.unit || '-'}"`,
            d.total_usulan,
            d.realisasi_anggaran?.total_realisasi ?? 0,
            `"${d.realisasi_anggaran?.status_pencairan ?? d.status_terkini}"`,
            `"${(d.realisasi_anggaran as any)?.nomor_sp2d ?? '-'}"`,
            `"${d.realisasi_anggaran?.tgl_pencairan ?? '-'}"`,
        ]);
        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `rekap_realisasi_sakti_fsti_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleRealisasiFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedDocForRealisasi || !canInputRealisasi) return;

        realisasiForm.post(route('dokumen-pengajuan.realisasi-anggaran.store', selectedDocForRealisasi.id), {
            preserveScroll: true,
            onSuccess: () => {
                setSelectedDocForRealisasi(null);
            },
        });
    };

    const handleDeleteBukti = (id: number) => {
        if (confirm('Apakah Anda yakin ingin menghapus bukti pengeluaran ini?')) {
            router.delete(route('dokumen-pengajuan.bukti-pengeluaran.destroy', [0, id]), {
                preserveScroll: true,
            });
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Laporan Layanan Keuangan, Realisasi & SPJ — Studio SAK ITK" />

            <div className="flex flex-col gap-5 p-4 md:p-6 print:p-0">
                {/* Header (Studio Admin style) */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
                    <div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                            <h1 className="text-foreground text-lg sm:text-xl font-semibold tracking-tight">
                                Laporan Keuangan, Realisasi & Bukti SPJ
                            </h1>
                            <span className="border-primary/20 bg-primary/10 text-primary inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap">
                                TA 2026
                            </span>
                        </div>
                        <p className="text-muted-foreground mt-0.5 text-xs">
                            Pusat pelaporan terpadu: ringkasan eksekutif, rekapitulasi SP2D SAKTI, dan arsip bukti kuitansi SPJ
                        </p>
                    </div>

                    {activeLaporanTab === 'laporan' && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                variant={viewMode === 'report' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setViewMode(viewMode === 'dashboard' ? 'report' : 'dashboard')}
                                className="h-8 gap-1.5 text-xs shadow-xs"
                            >
                                {viewMode === 'dashboard' ? (
                                    <>
                                        <FileText className="size-3.5" />
                                        <span>Pratinjau Format Cetak</span>
                                    </>
                                ) : (
                                    <>
                                        <LayoutDashboard className="size-3.5" />
                                        <span>Tampilan Dashboard</span>
                                    </>
                                )}
                            </Button>
                            <Button variant="outline" size="sm" onClick={handlePrint} className="h-8 gap-1.5 text-xs shadow-xs">
                                <Printer className="size-3.5" />
                                <span>Cetak Laporan</span>
                            </Button>
                        </div>
                    )}
                </div>

                {/* HORIZONTAL TAB BAR (Matching Screenshot style) */}
                <div className="border-border/60 flex overflow-x-auto border-b print:hidden">
                    <button
                        type="button"
                        onClick={() => handleTabChange('laporan')}
                        className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                            activeLaporanTab === 'laporan'
                                ? 'border-primary text-primary'
                                : 'text-muted-foreground hover:text-foreground border-transparent'
                        }`}
                    >
                        <BarChart3 className="size-3.5 sm:size-4 shrink-0" />
                        <span>Laporan Keuangan & Alur</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => handleTabChange('realisasi')}
                        className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                            activeLaporanTab === 'realisasi'
                                ? 'border-primary text-primary'
                                : 'text-muted-foreground hover:text-foreground border-transparent'
                        }`}
                    >
                        <Landmark className="size-3.5 sm:size-4 shrink-0" />
                        <span>Realisasi Anggaran ({rDocs.total})</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => handleTabChange('bukti')}
                        className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                            activeLaporanTab === 'bukti'
                                ? 'border-primary text-primary'
                                : 'text-muted-foreground hover:text-foreground border-transparent'
                        }`}
                    >
                        <Receipt className="size-3.5 sm:size-4 shrink-0" />
                        <span>Bukti Pengeluaran SPJ ({bStats.total_bukti})</span>
                    </button>
                </div>

                {/* ================= TAB 1: LAPORAN KEUANGAN & SIKLUS ALUR ================= */}
                {activeLaporanTab === 'laporan' && (
                    <>
                        {/* --- Interactive Dashboard View --- */}
                        {viewMode === 'dashboard' && (
                            <div className="space-y-5 print:hidden">
                                {/* Studio Admin KPI Stat Tiles */}
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    {/* Total Usulan */}
                                    <div className="from-primary/5 to-card ring-foreground/10 overflow-hidden rounded-xl bg-linear-to-t p-4 shadow-xs ring-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-muted-foreground text-xs font-medium truncate">Total Pagu Usulan</span>
                                            <div className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-lg border">
                                                <Wallet className="size-3.5" />
                                            </div>
                                        </div>
                                        <div className="mt-2">
                                            <span className="text-foreground text-xl sm:text-2xl font-bold tabular-nums tracking-tight truncate block">
                                                {formatCurrency(safeSummary.total_usulan)}
                                            </span>
                                            <p className="text-muted-foreground mt-0.5 text-[11px] truncate">
                                                Dari {safeSummary.total_dokumen} berkas kegiatan
                                            </p>
                                        </div>
                                    </div>

                                    {/* Total Realisasi Cair */}
                                    <div className="to-card overflow-hidden rounded-xl bg-linear-to-t from-emerald-500/10 p-4 shadow-xs ring-1 ring-emerald-500/30">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 truncate">Total Realisasi Cair</span>
                                            <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                                <DollarSign className="size-3.5" />
                                            </div>
                                        </div>
                                        <div className="mt-2">
                                            <span className="text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums tracking-tight dark:text-emerald-400 truncate block">
                                                {formatCurrency(safeSummary.total_realisasi)}
                                            </span>
                                            <p className="mt-0.5 text-[11px] text-emerald-600/80 truncate">Status Dana Cair (SP2D Selesai)</p>
                                        </div>
                                    </div>

                                    {/* Daya Serap */}
                                    <div className="to-card overflow-hidden rounded-xl bg-linear-to-t from-blue-500/10 p-4 shadow-xs ring-1 ring-blue-500/30">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-blue-700 dark:text-blue-400 truncate">Daya Serap Pagu</span>
                                            <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                                <Percent className="size-3.5" />
                                            </div>
                                        </div>
                                        <div className="mt-2">
                                            <div className="flex items-baseline gap-1.5">
                                                <span className="text-2xl font-bold text-blue-700 tabular-nums tracking-tight dark:text-blue-400">
                                                    {safeSummary.serapan_persen}%
                                                </span>
                                                <span className="text-muted-foreground text-[11px]">terserap</span>
                                            </div>
                                            <div className="bg-muted/60 mt-2 h-1 w-full overflow-hidden rounded-full">
                                                <div
                                                    className="h-1 rounded-full bg-blue-600 transition-all duration-500 dark:bg-blue-400"
                                                    style={{ width: `${Math.min(safeSummary.serapan_persen, 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Total Dokumen */}
                                    <div className="from-primary/5 to-card ring-foreground/10 overflow-hidden rounded-xl bg-linear-to-t p-4 shadow-xs ring-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-muted-foreground text-xs font-medium truncate">Total Dokumen</span>
                                            <div className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-lg border">
                                                <Layers className="size-3.5" />
                                            </div>
                                        </div>
                                        <div className="mt-2 flex items-baseline justify-between">
                                            <span className="text-foreground text-2xl font-bold tabular-nums tracking-tight">
                                                {safeSummary.total_dokumen}
                                            </span>
                                            <span className="text-muted-foreground text-[11px]">berkas aktif</span>
                                        </div>
                                    </div>
                                </div>

                                {/* 2-Column Section */}
                                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                                    {/* Status Distribution (7 cols) */}
                                    <div className="bg-card space-y-4 rounded-xl border p-5 shadow-2xs lg:col-span-7">
                                        <div className="flex items-center justify-between border-b pb-3">
                                            <div>
                                                <h2 className="text-foreground text-sm font-semibold tracking-tight">Distribusi Berkas 9 Tahapan Alur</h2>
                                                <p className="text-muted-foreground mt-0.5 text-xs">Sebaran dokumen pada alur verifikasi & pelacakan resmi</p>
                                            </div>
                                            <div className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded-lg border">
                                                <Activity className="size-3.5" />
                                            </div>
                                        </div>

                                        <div className="space-y-3.5 pt-1">
                                            {(statusDistribution || []).map((item, idx) => (
                                                <div key={item.status} className="space-y-1.5">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-muted-foreground w-4 font-mono text-[10px]">{idx + 1}.</span>
                                                            <span className="text-foreground font-medium">{item.label}</span>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <span className="text-foreground font-medium tabular-nums">{item.count} berkas</span>
                                                            <span className="text-muted-foreground w-10 text-right tabular-nums">{item.percentage}%</span>
                                                        </div>
                                                    </div>
                                                    <div className="bg-muted/60 h-1.5 w-full overflow-hidden rounded-full">
                                                        <div
                                                            className={`h-1.5 rounded-full transition-all duration-300 ${
                                                                item.status === 'Dana Cair'
                                                                    ? 'bg-emerald-500'
                                                                    : item.status === 'Perlu Revisi'
                                                                      ? 'bg-rose-500'
                                                                      : item.status === 'Disetujui, Kegiatan Berjalan'
                                                                        ? 'bg-teal-500'
                                                                        : item.status === 'Verifikasi Fakultas'
                                                                          ? 'bg-blue-500'
                                                                          : 'bg-primary'
                                                            }`}
                                                            style={{ width: `${Math.max(item.percentage, item.count > 0 ? 3 : 0)}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Breakdown by Unit / Program Studi (5 cols) */}
                                    <div className="bg-card space-y-4 rounded-xl border p-5 shadow-2xs lg:col-span-5">
                                        <div className="flex items-center justify-between border-b pb-3">
                                            <div>
                                                <h2 className="text-foreground text-sm font-semibold tracking-tight">Usulan Anggaran per Unit / Program Studi</h2>
                                                <p className="text-muted-foreground mt-0.5 text-xs">Distribusi usulan belanja menurut Program Studi & Unit FSTI</p>
                                            </div>
                                            <div className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded-lg border">
                                                <PieChart className="size-3.5" />
                                            </div>
                                        </div>

                                        <div className="space-y-3 pt-1">
                                            {anggaranByUnit.length === 0 ? (
                                                <p className="text-muted-foreground py-8 text-center text-xs">Belum ada data anggaran tercatat.</p>
                                            ) : (
                                                anggaranByUnit.map((rawItem) => {
                                                    const label = rawItem.unit_pengusul;
                                                    const percentOfTotal =
                                                        safeSummary.total_usulan > 0 ? Math.round((Number(rawItem.total_usulan) / safeSummary.total_usulan) * 100) : 0;

                                                    return (
                                                        <div key={label} className="bg-muted/20 space-y-1.5 rounded-lg border p-3">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-foreground text-xs font-semibold">{label}</span>
                                                                <span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-[10px] font-medium">
                                                                    {rawItem.count} usulan
                                                                </span>
                                                            </div>
                                                            <div className="flex items-baseline justify-between text-xs">
                                                                <span className="text-foreground text-sm font-semibold tabular-nums">
                                                                    {formatCurrency(rawItem.total_usulan)}
                                                                </span>
                                                                <span className="text-muted-foreground text-[11px] font-medium tabular-nums">
                                                                    {percentOfTotal}% dari total
                                                                </span>
                                                            </div>
                                                            <div className="bg-muted h-1 w-full overflow-hidden rounded-full">
                                                                <div className="bg-primary h-1 rounded-full" style={{ width: `${percentOfTotal}%` }} />
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </div>

                                    {/* Breakdown by Kategori Akun Belanja SAKTI (12 cols) */}
                                    <div className="bg-card space-y-4 rounded-xl border p-5 shadow-2xs lg:col-span-12">
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-3">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <Landmark className="size-4 text-primary" />
                                                    <h2 className="text-foreground text-sm font-semibold tracking-tight">
                                                        Rekapitulasi Kategori Akun Belanja (Modul SAKTI Kemenkeu)
                                                    </h2>
                                                </div>
                                                <p className="text-muted-foreground mt-0.5 text-xs">
                                                    Klasifikasi realisasi pengeluaran menurut Mata Anggaran Keluaran (MAK) resmi untuk pelaporan & penarikan data
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={exportAkunBelanjaCsv}
                                                    className="h-8 gap-1.5 text-xs shadow-xs"
                                                >
                                                    <FileSpreadsheet className="size-3.5 text-emerald-600" />
                                                    <span>Tarik Data Akun Belanja (CSV)</span>
                                                </Button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                                            {anggaranByAkun && anggaranByAkun.length > 0 ? (
                                                anggaranByAkun.map((akun) => (
                                                    <div key={akun.kode_akun} className="bg-muted/20 space-y-2 rounded-lg border p-3.5">
                                                        <div className="flex items-center justify-between">
                                                            <span className="font-mono text-xs font-bold text-primary">{akun.kode_akun}</span>
                                                            <span className="bg-primary/10 text-primary rounded-md px-1.5 py-0.5 text-[10px] font-semibold">
                                                                {akun.jumlah_bukti} kuitansi
                                                            </span>
                                                        </div>
                                                        <p className="text-foreground text-xs font-semibold line-clamp-1">{akun.nama_akun}</p>
                                                        <div className="flex items-baseline justify-between text-xs pt-1">
                                                            <span className="text-foreground font-mono font-bold">
                                                                {formatCurrency(akun.total_nominal)}
                                                            </span>
                                                            <span className="text-muted-foreground text-[11px] font-semibold">
                                                                {akun.persentase}%
                                                            </span>
                                                        </div>
                                                        <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                                                            <div className="bg-primary h-1.5 rounded-full" style={{ width: `${Math.min(100, akun.persentase)}%` }} />
                                                        </div>
                                                    </div>
                                                ))
                                            ) : (
                                                <p className="text-muted-foreground col-span-3 py-6 text-center text-xs">
                                                    Belum ada data transaksi akun belanja tercatat.
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Recent Completed Disbursements Table Card */}
                                <div className="bg-card overflow-hidden rounded-xl border shadow-2xs">
                                    <div className="flex items-center justify-between border-b p-4">
                                        <div>
                                            <h2 className="text-foreground text-sm font-semibold tracking-tight">
                                                Realisasi Pencairan Terakhir (Siklus Selesai)
                                            </h2>
                                            <p className="text-muted-foreground mt-0.5 text-xs">
                                                Dokumen yang telah menyelesaikan verifikasi SPJ dan pencairan dana di aplikasi SAKTI
                                            </p>
                                        </div>
                                        <div className="flex size-7 items-center justify-center rounded-lg border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                            <CheckCircle2 className="size-3.5" />
                                        </div>
                                    </div>

                                    <Table className="min-w-[700px] text-xs" scrollHintText="Tabel realisasi pencairan dapat digeser horizontal">
                                        <TableHeader className="bg-muted/50 text-[11px] font-medium tracking-wider uppercase">
                                            <TableRow className="hover:bg-transparent">
                                                <TableHead className="px-4 py-3">Nama Usulan Kegiatan</TableHead>
                                                <TableHead className="px-4 py-3">Pengusul / Unit</TableHead>
                                                <TableHead className="px-4 py-3">Sumber Anggaran</TableHead>
                                                <TableHead className="px-4 py-3 text-right">Pagu Usulan</TableHead>
                                                <TableHead className="px-4 py-3 text-right">Realisasi Cair</TableHead>
                                                <TableHead className="px-4 py-3 text-center">Status</TableHead>
                                                <TableHead className="px-4 py-3 text-right">Aksi</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody className="divide-y">
                                            {(recentDisbursed || []).length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={7} className="text-muted-foreground px-4 py-8 text-center text-xs">
                                                        Belum ada dokumen yang mencapai status pencairan dana.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                (recentDisbursed || []).map((doc) => (
                                                    <TableRow key={doc.id} className="hover:bg-muted/30 transition-colors">
                                                        <TableCell className="text-foreground max-w-xs px-4 py-3.5 font-medium">
                                                            <p className="truncate">{doc.nama_kegiatan}</p>
                                                            <span className="text-primary font-mono text-[11px]">{doc.nomor_pengajuan}</span>
                                                        </TableCell>

                                                        <TableCell className="text-muted-foreground px-4 py-3.5 text-xs">
                                                            <p className="text-foreground font-medium">{doc.user?.name}</p>
                                                            <p className="text-[11px]">{doc.unit_pengusul || doc.user?.unit || '-'}</p>
                                                        </TableCell>

                                                        <TableCell className="text-muted-foreground px-4 py-3.5 text-xs">
                                                            <span className="bg-muted rounded px-1.5 py-0.5 text-[10px] font-medium">
                                                                {doc.jenis_anggaran}
                                                            </span>
                                                        </TableCell>

                                                        <TableCell className="text-foreground px-4 py-3.5 text-right font-medium tabular-nums">
                                                            {formatCurrency(doc.total_usulan)}
                                                        </TableCell>

                                                        <TableCell className="px-4 py-3.5 text-right font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                                                            {doc.realisasi_anggaran?.total_realisasi
                                                                ? formatCurrency(doc.realisasi_anggaran.total_realisasi)
                                                                : formatCurrency(doc.total_usulan)}
                                                        </TableCell>

                                                        <TableCell className="px-4 py-3.5 text-center">
                                                            <StatusBadge status={doc.status_terkini} size="sm" />
                                                        </TableCell>

                                                        <TableCell className="px-4 py-3.5 text-right">
                                                            <Button asChild size="icon" variant="ghost" className="size-7">
                                                                <Link href={route('dokumen-pengajuan.show', doc.id)}>
                                                                    <ArrowUpRight className="size-3.5" />
                                                                </Link>
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </div>
                        )}

                        {/* --- Report Preview Banner (viewMode === 'report') --- */}
                        {viewMode === 'report' && (
                            <div className="print:hidden">
                                <div className="border-primary/20 bg-primary/5 mb-5 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg border">
                                            <FileText className="size-4" />
                                        </div>
                                        <div>
                                            <h3 className="text-foreground text-sm font-semibold">Pratinjau Format Cetak Dokumen Resmi</h3>
                                            <p className="text-muted-foreground text-xs">
                                                Standar format surat dinas dan laporan pertanggungjawaban Institut Teknologi Kalimantan (Siap Cetak A4)
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button variant="outline" size="sm" onClick={() => setViewMode('dashboard')} className="h-8 gap-1.5 text-xs">
                                            <LayoutDashboard className="size-3.5" />
                                            <span>Kembali ke Dashboard</span>
                                        </Button>
                                        <Button size="sm" onClick={handlePrint} className="h-8 gap-1.5 text-xs shadow-xs">
                                            <Printer className="size-3.5" />
                                            <span>Cetak Sekarang</span>
                                        </Button>
                                    </div>
                                </div>

                                {/* On-screen A4 Paper Container */}
                                <div className="border-border/60 mx-auto max-w-4xl rounded-lg border bg-white p-6 sm:p-10 text-black shadow-xl">
                                    <FormalReportDocument
                                        summary={safeSummary}
                                        anggaranByUnit={anggaranByUnit}
                                        anggaranByType={anggaranByType}
                                        statusDistribution={statusDistribution}
                                        recentDisbursed={recentDisbursed}
                                        formatCurrency={formatCurrency}
                                        formatIndonesianDate={formatIndonesianDate}
                                        currentDate={currentDate}
                                    />
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* ================= TAB 2: REALISASI ANGGARAN & SAKTI ================= */}
                {activeLaporanTab === 'realisasi' && (
                    <div className="space-y-5 print:hidden">
                        {isPimpinan && (
                            <div className="border-border bg-muted/40 text-muted-foreground flex items-center justify-between rounded-xl border p-3.5 px-4 text-xs shadow-2xs">
                                <div className="flex items-center gap-2">
                                    <Eye className="size-4 text-primary shrink-0" />
                                    <span>
                                        <strong>Mode Pemantauan Eksekutif:</strong> Pimpinan memantau rekapitulasi realisasi SP2D dan serapan pagu unit secara <em>read-only</em>. Penginputan data teknis dilakukan oleh Staf Keuangan.
                                    </span>
                                </div>
                            </div>
                        )}
                        {/* Realisasi KPI Stat Tiles */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="from-primary/5 to-card ring-foreground/10 overflow-hidden rounded-xl bg-linear-to-t p-4 shadow-xs ring-1">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-muted-foreground text-xs font-medium truncate">Total Pagu Usulan</span>
                                    <div className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-lg border">
                                        <Wallet className="size-3.5" />
                                    </div>
                                </div>
                                <div className="mt-2">
                                    <span className="text-foreground text-xl sm:text-2xl font-bold tabular-nums tracking-tight truncate block">
                                        {formatCurrency(rStats.total_usulan)}
                                    </span>
                                    <p className="text-muted-foreground mt-0.5 text-[11px] truncate">Akumulasi komitmen anggaran</p>
                                </div>
                            </div>

                            <div className="to-card overflow-hidden rounded-xl bg-linear-to-t from-emerald-500/10 p-4 shadow-xs ring-1 ring-emerald-500/30">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 truncate">Total Realisasi SP2D</span>
                                    <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                        <DollarSign className="size-3.5" />
                                    </div>
                                </div>
                                <div className="mt-2">
                                    <span className="text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums tracking-tight dark:text-emerald-400 truncate block">
                                        {formatCurrency(rStats.total_realisasi)}
                                    </span>
                                    <p className="mt-0.5 text-[11px] text-emerald-600/80 truncate">Dana berhasil dicairkan KPPN</p>
                                </div>
                            </div>

                            <div className="from-primary/5 to-card ring-foreground/10 overflow-hidden rounded-xl bg-linear-to-t p-4 shadow-xs ring-1">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-muted-foreground text-xs font-medium truncate">Sisa Alokasi Pagu</span>
                                    <div className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-lg border">
                                        <Scale className="size-3.5" />
                                    </div>
                                </div>
                                <div className="mt-2">
                                    <span className="text-foreground text-xl sm:text-2xl font-bold tabular-nums tracking-tight truncate block">
                                        {formatCurrency(rStats.sisa_anggaran)}
                                    </span>
                                    <p className="text-muted-foreground mt-0.5 text-[11px] truncate">Belum terealisasi / dalam proses</p>
                                </div>
                            </div>

                            <div className="to-card overflow-hidden rounded-xl bg-linear-to-t from-blue-500/10 p-4 shadow-xs ring-1 ring-blue-500/30">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-blue-700 dark:text-blue-400 truncate">Persentase Serapan</span>
                                    <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                        <Percent className="size-3.5" />
                                    </div>
                                </div>
                                <div className="mt-2">
                                    <div className="flex items-baseline gap-1.5">
                                        <span className="text-2xl font-bold text-blue-700 tabular-nums tracking-tight dark:text-blue-400">
                                            {rStats.serapan_persen}%
                                        </span>
                                        <span className="text-muted-foreground text-[11px]">terserap</span>
                                    </div>
                                    <div className="bg-muted/60 mt-2 h-1 w-full overflow-hidden rounded-full">
                                        <div
                                            className="h-1 rounded-full bg-blue-600 transition-all duration-500 dark:bg-blue-400"
                                            style={{ width: `${Math.min(rStats.serapan_persen, 100)}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Realisasi Table Card */}
                        <div className="bg-card overflow-hidden rounded-xl border shadow-2xs">
                            <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
                                <form onSubmit={handleRSearch} className="relative w-full sm:max-w-sm">
                                    <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                                    <Input
                                        value={rSearchTerm}
                                        onChange={(e) => setRSearchTerm(e.target.value)}
                                        placeholder="Cari nomor pengajuan atau nama usulan..."
                                        className="h-8 pr-8 pl-8 text-xs"
                                    />
                                    {rSearchTerm && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setRSearchTerm('');
                                                router.get(route('laporan.index'), { tab: 'realisasi', r_search: '' }, { preserveState: true });
                                            }}
                                            className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    )}
                                </form>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={exportRealisasiSaktiCsv}
                                            className="h-8 gap-1.5 text-xs shadow-xs"
                                        >
                                            <FileSpreadsheet className="size-3.5 text-emerald-600" />
                                            <span>Tarik Data Realisasi SAKTI (CSV)</span>
                                        </Button>
                                        <div className="text-muted-foreground text-xs whitespace-nowrap">
                                            Menampilkan <strong className="text-foreground">{rDocs.data.length}</strong> dari{' '}
                                            <strong className="text-foreground">{rDocs.total}</strong> dokumen
                                        </div>
                                    </div>
                                </div>

                            <Table className="min-w-[750px] text-xs" scrollHintText="Tabel realisasi dapat digeser horizontal">
                                <TableHeader className="bg-muted/50 text-[11px] font-medium tracking-wider uppercase">
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="px-4 py-3">No. Pengajuan & Kegiatan</TableHead>
                                        <TableHead className="px-4 py-3">Pengusul / Unit</TableHead>
                                        <TableHead className="px-4 py-3 text-right">Pagu Usulan</TableHead>
                                        <TableHead className="px-4 py-3 text-right">Realisasi SP2D</TableHead>
                                        <TableHead className="px-4 py-3 text-center">Status SAKTI</TableHead>
                                        <TableHead className="px-4 py-3 text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className="divide-y">
                                    {rDocs.data.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-muted-foreground px-4 py-8 text-center text-xs">
                                                Belum ada data realisasi anggaran yang tercatat.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        rDocs.data.map((doc) => {
                                            const realisasiVal = doc.realisasi_anggaran?.total_realisasi;
                                            const sp2dNum = (doc.realisasi_anggaran as any)?.nomor_sp2d;
                                            const makAkun = (doc.realisasi_anggaran as any)?.kategori_akun;
                                            return (
                                                <TableRow key={doc.id} className="hover:bg-muted/30 transition-colors">
                                                    <TableCell className="text-foreground max-w-xs px-4 py-3.5">
                                                        <p className="font-semibold text-xs truncate">{doc.nama_kegiatan}</p>
                                                        <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground text-[11px] font-mono mt-0.5">
                                                            <span className="text-primary font-semibold">{doc.nomor_pengajuan}</span>
                                                            {sp2dNum && (
                                                                <>
                                                                    <span>•</span>
                                                                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                                                                        SP2D: {sp2dNum}
                                                                    </span>
                                                                </>
                                                            )}
                                                            {makAkun && (
                                                                <>
                                                                    <span>•</span>
                                                                    <span className="text-muted-foreground">{makAkun.split(' - ')[0]}</span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </TableCell>

                                                    <TableCell className="text-muted-foreground px-4 py-3.5 text-xs">
                                                        <p className="text-foreground font-medium">{doc.user?.name}</p>
                                                        <p className="text-[11px]">{doc.unit_pengusul || doc.user?.unit || '-'}</p>
                                                    </TableCell>

                                                    <TableCell className="text-foreground px-4 py-3.5 text-right font-medium tabular-nums">
                                                        {formatCurrency(doc.total_usulan)}
                                                    </TableCell>

                                                    <TableCell className="px-4 py-3.5 text-right font-semibold tabular-nums">
                                                        {realisasiVal ? (
                                                            <span className="text-emerald-700 dark:text-emerald-400">
                                                                {formatCurrency(realisasiVal)}
                                                            </span>
                                                        ) : (
                                                            <span className="text-muted-foreground text-xs italic">Belum Dicairkan</span>
                                                        )}
                                                    </TableCell>

                                                    <TableCell className="px-4 py-3.5 text-center">
                                                        <StatusBadge status={doc.status_terkini} size="sm" />
                                                    </TableCell>

                                                    <TableCell className="px-4 py-3.5 text-right whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            {canInputRealisasi && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() => openEditRealisasiDialog(doc)}
                                                                    className="h-7 gap-1 text-xs"
                                                                >
                                                                    <Edit3 className="size-3" />
                                                                    <span>Update SP2D</span>
                                                                </Button>
                                                            )}
                                                            <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-xs">
                                                                <Link href={route('dokumen-pengajuan.show', doc.id)}>Detail</Link>
                                                            </Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>

                            {/* Pagination */}
                            {rDocs.links && rDocs.links.length > 3 && (
                                <div className="bg-muted/20 flex items-center justify-between border-t p-3 text-xs">
                                    <span className="text-muted-foreground">
                                        Halaman {rDocs.current_page} dari {rDocs.last_page}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        {rDocs.links.map((link, idx) => (
                                            <Button
                                                key={idx}
                                                asChild={Boolean(link.url)}
                                                variant={link.active ? 'default' : 'outline'}
                                                size="sm"
                                                disabled={!link.url}
                                                className="h-7 min-w-7 px-2 text-xs"
                                            >
                                                {link.url ? (
                                                    <Link href={normalizePaginationUrl(link.url)} dangerouslySetInnerHTML={{ __html: link.label }} />
                                                ) : (
                                                    <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                                )}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ================= TAB 3: BUKTI PENGELUARAN SPJ ================= */}
                {activeLaporanTab === 'bukti' && (
                    <div className="space-y-5 print:hidden">
                        {/* Bukti KPI Stat Tiles */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="from-primary/5 to-card ring-foreground/10 overflow-hidden rounded-xl bg-linear-to-t p-4 shadow-xs ring-1">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-muted-foreground text-xs font-medium truncate">Total Bukti SPJ</span>
                                    <div className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-lg border">
                                        <Receipt className="size-3.5" />
                                    </div>
                                </div>
                                <div className="mt-2 flex items-baseline justify-between">
                                    <span className="text-foreground text-2xl font-bold tabular-nums tracking-tight">{bStats.total_bukti}</span>
                                    <span className="text-muted-foreground text-[11px]">kuitansi</span>
                                </div>
                            </div>

                            <div className="from-primary/5 to-card ring-foreground/10 overflow-hidden rounded-xl bg-linear-to-t p-4 shadow-xs ring-1">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-muted-foreground text-xs font-medium truncate">Total Nominal Bukti</span>
                                    <div className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-lg border">
                                        <Scale className="size-3.5" />
                                    </div>
                                </div>
                                <div className="mt-2">
                                    <span className="text-foreground text-xl font-bold tabular-nums tracking-tight block truncate">
                                        {formatCurrency(bStats.total_nominal)}
                                    </span>
                                    <span className="text-muted-foreground text-[11px]">nilai kuitansi terarsip</span>
                                </div>
                            </div>

                            <div className="to-card overflow-hidden rounded-xl bg-linear-to-t from-emerald-500/10 p-4 shadow-xs ring-1 ring-emerald-500/30">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 truncate">Sesuai Plafon SBM</span>
                                    <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                        <ShieldCheck className="size-3.5" />
                                    </div>
                                </div>
                                <div className="mt-2 flex items-baseline justify-between">
                                    <span className="text-2xl font-bold text-emerald-700 tabular-nums tracking-tight dark:text-emerald-400">
                                        {bStats.sesuai_sbm}
                                    </span>
                                    <span className="text-[11px] text-emerald-600/80">validasi aman</span>
                                </div>
                            </div>

                            <div className="to-card overflow-hidden rounded-xl bg-linear-to-t from-amber-500/10 p-4 shadow-xs ring-1 ring-amber-500/30">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-amber-700 dark:text-amber-400 truncate">Perlu Telaah SBM</span>
                                    <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                        <AlertCircle className="size-3.5" />
                                    </div>
                                </div>
                                <div className="mt-2 flex items-baseline justify-between">
                                    <span className="text-2xl font-bold text-amber-700 tabular-nums tracking-tight dark:text-amber-400">
                                        {bStats.perlu_verifikasi}
                                    </span>
                                    <span className="text-[11px] text-amber-600/80">di atas pagu/manual</span>
                                </div>
                            </div>
                        </div>

                        {/* Bukti Table Card */}
                        <div className="bg-card overflow-hidden rounded-xl border shadow-2xs">
                            <div className="flex flex-col gap-3 border-b p-4">
                                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                                    <form onSubmit={handleBSearch} className="relative w-full sm:max-w-sm">
                                        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                                        <Input
                                            value={bSearchTerm}
                                            onChange={(e) => setBSearchTerm(e.target.value)}
                                            placeholder="Cari jenis kuitansi, nomor usulan..."
                                            className="h-8 pr-8 pl-8 text-xs"
                                        />
                                        {bSearchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setBSearchTerm('');
                                                    router.get(route('laporan.index'), { tab: 'bukti', b_search: '', b_status: bStatusFilter }, { preserveState: true });
                                                }}
                                                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
                                            >
                                                <X className="size-3.5" />
                                            </button>
                                        )}
                                    </form>

                                    <div className="text-muted-foreground text-xs">
                                        Menampilkan <strong className="text-foreground">{bDocs.data.length}</strong> dari{' '}
                                        <strong className="text-foreground">{bStats.total_bukti}</strong> kuitansi
                                    </div>
                                </div>

                                {/* Filter Pills */}
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => handleBStatusFilter('all')}
                                        className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                            bStatusFilter === 'all' || !bStatusFilter
                                                ? 'bg-primary text-primary-foreground shadow-xs'
                                                : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                        }`}
                                    >
                                        Semua Bukti ({bStats.total_bukti})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleBStatusFilter('Sesuai SBM')}
                                        className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                            bStatusFilter === 'Sesuai SBM'
                                                ? 'bg-primary text-primary-foreground shadow-xs'
                                                : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                        }`}
                                    >
                                        Sesuai SBM ({bStats.sesuai_sbm})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleBStatusFilter('Perlu Verifikasi')}
                                        className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                            bStatusFilter === 'Perlu Verifikasi'
                                                ? 'bg-primary text-primary-foreground shadow-xs'
                                                : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                        }`}
                                    >
                                        Perlu Verifikasi ({bStats.perlu_verifikasi})
                                    </button>
                                </div>
                            </div>

                            <Table className="min-w-[800px] text-xs" scrollHintText="Tabel bukti kuitansi dapat digeser horizontal">
                                <TableHeader className="bg-muted/50 text-[11px] font-medium tracking-wider uppercase">
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="px-4 py-3">No. Bukti & Kuitansi</TableHead>
                                        <TableHead className="px-4 py-3">Dokumen Usulan Terkait</TableHead>
                                        <TableHead className="px-4 py-3">Acuan SBM ITK 2026</TableHead>
                                        <TableHead className="px-4 py-3 text-right">Nominal (Rp)</TableHead>
                                        <TableHead className="px-4 py-3 text-center">Validasi SBM</TableHead>
                                        <TableHead className="px-4 py-3 text-right">Berkas / Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className="divide-y">
                                    {bDocs.data.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-muted-foreground px-4 py-8 text-center text-xs">
                                                Belum ada bukti kuitansi SPJ yang terdaftar.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        bDocs.data.map((bukti) => (
                                            <TableRow key={bukti.id} className="hover:bg-muted/30 transition-colors">
                                                <TableCell className="px-4 py-3.5">
                                                    <p className="font-semibold text-foreground text-xs">{bukti.jenis_bukti}</p>
                                                    <p className="font-mono text-[11px] text-muted-foreground">
                                                        {bukti.nomor_bukti ? `#${bukti.nomor_bukti}` : `ID-${bukti.id}`} • {formatDateStr(bukti.tgl_bukti)}
                                                    </p>
                                                </TableCell>

                                                <TableCell className="max-w-xs px-4 py-3.5">
                                                    <p className="text-foreground text-xs font-medium truncate">
                                                        {bukti.dokumen_pengajuan?.nama_kegiatan || '-'}
                                                    </p>
                                                    <p className="font-mono text-[11px] text-primary">
                                                        {bukti.dokumen_pengajuan?.nomor_pengajuan}
                                                    </p>
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5 text-xs text-muted-foreground">
                                                    {bukti.standar_biaya ? (
                                                        <div>
                                                            <p className="text-foreground font-medium text-xs truncate max-w-[180px]">
                                                                {bukti.standar_biaya.uraian}
                                                            </p>
                                                            <p className="text-[11px]">
                                                                Pagu: {formatCurrency(bukti.standar_biaya.besaran)} / {bukti.standar_biaya.satuan}
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <span className="italic text-muted-foreground">Non-SBM / Pengadaan Langsung</span>
                                                    )}
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5 text-right font-semibold tabular-nums text-foreground">
                                                    {formatCurrency(bukti.nominal)}
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5 text-center">
                                                    <span
                                                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                                            bukti.status_validasi_sbm === 'Sesuai SBM'
                                                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                                                : bukti.status_validasi_sbm === 'Melebihi SBM'
                                                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                                                                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                                                        }`}
                                                    >
                                                        {bukti.status_validasi_sbm}
                                                    </span>
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5 text-right whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        {bukti.file_digital ? (
                                                            <a
                                                                href={bukti.file_digital_url || `/storage/${bukti.file_digital}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="border-input hover:bg-muted text-foreground inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs transition-colors"
                                                            >
                                                                <FileText className="size-3 text-primary" />
                                                                <span>PDF SPJ</span>
                                                            </a>
                                                        ) : (
                                                            <span className="text-muted-foreground text-[11px] italic">Tanpa Berkas</span>
                                                        )}
                                                        {isStaffOrAdmin && (
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                onClick={() => handleDeleteBukti(bukti.id)}
                                                                className="h-7 w-7 p-0 text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                                                                title="Hapus Kuitansi"
                                                            >
                                                                <X className="size-3.5" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>

                            {/* Pagination */}
                            {bDocs.links && bDocs.links.length > 3 && (
                                <div className="bg-muted/20 flex items-center justify-between border-t p-3 text-xs">
                                    <span className="text-muted-foreground">
                                        Halaman {bDocs.current_page} dari {bDocs.last_page}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        {bDocs.links.map((link, idx) => (
                                            <Button
                                                key={idx}
                                                asChild={Boolean(link.url)}
                                                variant={link.active ? 'default' : 'outline'}
                                                size="sm"
                                                disabled={!link.url}
                                                className="h-7 min-w-7 px-2 text-xs"
                                            >
                                                {link.url ? (
                                                    <Link href={normalizePaginationUrl(link.url)} dangerouslySetInnerHTML={{ __html: link.label }} />
                                                ) : (
                                                    <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                                )}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* --- Dedicated Official Print Document (Active whenever window.print() is executed) --- */}
                <div className="hidden print:block print:w-full print:bg-white print:text-black">
                    <FormalReportDocument
                        summary={safeSummary}
                        anggaranByUnit={anggaranByUnit}
                        anggaranByType={anggaranByType}
                        statusDistribution={statusDistribution}
                        recentDisbursed={recentDisbursed}
                        formatCurrency={formatCurrency}
                        formatIndonesianDate={formatIndonesianDate}
                        currentDate={currentDate}
                    />
                </div>
            </div>

            {/* Modal Dialog: Update Realisasi Anggaran & SP2D SAKTI */}
            <Dialog open={Boolean(selectedDocForRealisasi)} onOpenChange={(open) => !open && setSelectedDocForRealisasi(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold">Catat Realisasi SP2D SAKTI</DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Perbarui nilai pencairan dana riil, tanggal SP2D Kemenkeu, dan catatan rekonsiliasi untuk usulan{' '}
                            <strong className="text-foreground">{selectedDocForRealisasi?.nomor_pengajuan}</strong>.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleRealisasiFormSubmit} className="space-y-4 pt-2">
                        {/* Tombol Cepat Salin Nominal Usulan */}
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 text-[11px] gap-1 bg-primary/5 hover:bg-primary/10 border-primary/20 text-primary"
                                onClick={() => {
                                    if (selectedDocForRealisasi) {
                                        realisasiForm.setData('total_realisasi', String(selectedDocForRealisasi.total_usulan));
                                    }
                                }}
                            >
                                <Sparkles className="size-3" />
                                <span>Salin Pagu Usulan Semula ({selectedDocForRealisasi ? formatCurrency(selectedDocForRealisasi.total_usulan) : 'Rp 0'})</span>
                            </Button>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="total_realisasi" className="text-xs font-medium">
                                Nilai Realisasi Cair (Rp) <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="total_realisasi"
                                type="number"
                                min="0"
                                step="any"
                                value={realisasiForm.data.total_realisasi}
                                onChange={(e) => realisasiForm.setData('total_realisasi', e.target.value)}
                                placeholder="Contoh: 18500000"
                                className="h-8 text-xs font-mono"
                                required
                            />
                            <p className="text-muted-foreground text-[11px]">
                                Usulan semula: {selectedDocForRealisasi ? formatCurrency(selectedDocForRealisasi.total_usulan) : '-'}
                            </p>
                        </div>

                        {/* Kategori Akun Belanja (MAK SAKTI) */}
                        <div className="space-y-1.5">
                            <Label htmlFor="kategori_akun" className="text-xs font-medium">
                                Kategori Akun Belanja (MAK SAKTI Kemenkeu)
                            </Label>
                            <Select
                                value={realisasiForm.data.kategori_akun}
                                onValueChange={(val) => realisasiForm.setData('kategori_akun', val)}
                            >
                                <SelectTrigger id="kategori_akun" className="h-8 w-full text-xs">
                                    <SelectValue placeholder="Pilih MAK SAKTI" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="521211 - Belanja Bahan / Operasional" className="text-xs">
                                        521211 - Belanja Bahan / Operasional
                                    </SelectItem>
                                    <SelectItem value="524111 - Belanja Perjalanan Dinas" className="text-xs">
                                        524111 - Belanja Perjalanan Dinas
                                    </SelectItem>
                                    <SelectItem value="521213 - Belanja Honorarium Output Kegiatan" className="text-xs">
                                        521213 - Belanja Honorarium Output Kegiatan
                                    </SelectItem>
                                    <SelectItem value="522141 - Belanja Sewa Gedung & Sarana" className="text-xs">
                                        522141 - Belanja Sewa Gedung & Sarana
                                    </SelectItem>
                                    <SelectItem value="521219 - Belanja Barang Non-Operasional Lainnya" className="text-xs">
                                        521219 - Belanja Barang Non-Operasional Lainnya
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Nomor SP2D */}
                        <div className="space-y-1.5">
                            <Label htmlFor="nomor_sp2d" className="text-xs font-medium">
                                Nomor Referensi SP2D SAKTI
                            </Label>
                            <Input
                                id="nomor_sp2d"
                                type="text"
                                value={realisasiForm.data.nomor_sp2d}
                                onChange={(e) => realisasiForm.setData('nomor_sp2d', e.target.value)}
                                placeholder="Contoh: SP2D/2026/0411"
                                className="h-8 text-xs font-mono"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="tgl_pencairan" className="text-xs font-medium">
                                Tanggal Terbit SP2D / Pencairan <span className="text-destructive">*</span>
                            </Label>
                            <DatePickerInput
                                id="tgl_pencairan"
                                value={realisasiForm.data.tgl_pencairan}
                                onChange={(val) => realisasiForm.setData('tgl_pencairan', val)}
                                placeholder="YYYY-MM-DD atau pilih dari kalender"
                                required
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="status_pencairan" className="text-xs font-medium">
                                Status SAKTI / SP2D <span className="text-destructive">*</span>
                            </Label>
                            <Select
                                value={realisasiForm.data.status_pencairan}
                                onValueChange={(val) => realisasiForm.setData('status_pencairan', val)}
                            >
                                <SelectTrigger id="status_pencairan" className="h-8 w-full text-xs">
                                    <SelectValue placeholder="Pilih status pencairan" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Dana Cair (SP2D Selesai)" className="text-xs">
                                        Dana Cair (SP2D Selesai)
                                    </SelectItem>
                                    <SelectItem value="Diproses di KPPN" className="text-xs">
                                        Diproses di KPPN
                                    </SelectItem>
                                    <SelectItem value="SPM Diterbitkan" className="text-xs">
                                        SPM Diterbitkan
                                    </SelectItem>
                                    <SelectItem value="Pending Rekonsiliasi" className="text-xs">
                                        Pending Rekonsiliasi
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="catatan" className="text-xs font-medium">
                                Catatan Rekonsiliasi SPJ
                            </Label>
                            <textarea
                                id="catatan"
                                rows={3}
                                className="border-input placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-xs shadow-xs focus-visible:ring-1 focus-visible:outline-none"
                                placeholder="Nomor rekening tujuan, bank, atau catatan rekonsiliasi kas..."
                                value={realisasiForm.data.catatan}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    realisasiForm.setData((prev) => ({
                                        ...prev,
                                        catatan: val,
                                        draf_rekap_spj: val,
                                    }));
                                }}
                            />
                        </div>

                        <DialogFooter className="gap-2 border-t pt-3">
                            <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => setSelectedDocForRealisasi(null)}>
                                Batal
                            </Button>
                            <Button type="submit" size="sm" disabled={realisasiForm.processing} className="h-8 gap-1.5 text-xs shadow-xs">
                                <CheckCircle2 className="size-3.5" />
                                <span>{realisasiForm.processing ? 'Menyimpan...' : 'Simpan Realisasi'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}

/**
 * Authentic Institutional Report Document for Institut Teknologi Kalimantan (ITK)
 * Formatted following official government / higher education report standards.
 */
function FormalReportDocument({
    summary,
    anggaranByUnit = [],
    anggaranByType = [],
    statusDistribution = [],
    recentDisbursed = [],
    formatCurrency,
    formatIndonesianDate,
    currentDate,
}: {
    summary: LaporanIndexProps['summary'];
    anggaranByUnit?: AnggaranByUnit[];
    anggaranByType?: AnggaranByType[];
    statusDistribution?: StatusDistItem[];
    recentDisbursed?: DokumenPengajuan[];
    formatCurrency: (val: string | number) => string;
    formatIndonesianDate: (date: Date) => string;
    currentDate: Date;
}) {
    const totalUsulan = Number(summary?.total_usulan ?? 0);
    const totalRealisasi = Number(summary?.total_realisasi ?? 0);
    const sisaPagu = totalUsulan - totalRealisasi;
    const sisaPersen = totalUsulan > 0 ? ((sisaPagu / totalUsulan) * 100).toFixed(1) : '0';

    const stageUnitMap: Record<string, string> = {
        'Diajukan': 'Staf Pengusul / Unit Pemohon',
        'Verifikasi Fakultas': 'Subbag Keuangan Fakultas',
        'Perlu Revisi': 'Pengusul (Perbaikan Berkas/SBM)',
        'Menunggu SK / Penetapan Institut': 'Biro Perencanaan & Keuangan Institut',
        'Disetujui, Kegiatan Berjalan': 'Pengusul / Pimpinan Unit Pelaksana',
        'SPJ Diterima & Diverifikasi': 'Tim Verifikator Kuitansi SPJ Fakultas',
        'Diteruskan ke PPK': 'Pejabat Pembuat Komitmen (PPK)',
        'Diproses di SAKTI': 'Staf Keuangan (Modul SAKTI)',
        'Dana Cair': 'KPPN / Rekening Penyalur Selesai',
    };

    return (
        <div className="w-full bg-white text-black font-sans leading-relaxed text-xs">
            {/* KOP SURAT RESMI ITK */}
            <div className="flex items-center justify-between pb-2">
                <div className="flex w-full items-center gap-4">
                    {/* ITK Official Seal / Logo */}
                    <div className="w-20 h-24 sm:w-22 sm:h-26 shrink-0 flex items-center justify-center">
                        <img
                            src="/logo-itk.png"
                            alt="Logo Resmi Institut Teknologi Kalimantan"
                            className="h-full w-auto object-contain"
                        />
                    </div>

                    {/* Institute Letterhead Heading */}
                    <div className="flex-1 text-center pr-2 sm:pr-4">
                        <h3 className="text-xs sm:text-[13px] font-semibold tracking-wider uppercase text-black">
                            KEMENTERIAN PENDIDIKAN TINGGI, SAINS, DAN TEKNOLOGI
                        </h3>
                        <h2 className="text-sm sm:text-base font-extrabold tracking-tight uppercase text-black">
                            INSTITUT TEKNOLOGI KALIMANTAN
                        </h2>
                        <h4 className="text-xs font-bold tracking-wide uppercase text-black">
                            BAGIAN PERENCANAAN DAN KEUANGAN
                        </h4>
                        <p className="text-[10px] text-neutral-800 mt-0.5">
                            Kampus ITK Karang Joang, Balikpapan 76127
                        </p>
                        <p className="text-[10px] text-neutral-800">
                            Telp. 0542-8530801, Fax. 0542-8530800 | Surat elektronik: keuangan@itk.ac.id | Website: itk.ac.id
                        </p>
                    </div>
                </div>
            </div>

            {/* Double Border Line khas Kop Surat Resmi */}
            <div className="border-b-[2.5px] border-black mt-1"></div>
            <div className="border-b-[1px] border-black mt-[1.5px] mb-5"></div>

            {/* Judul & Nomor Laporan Resmi */}
            <div className="my-4 text-center space-y-1">
                <h1 className="text-sm sm:text-base font-extrabold tracking-wider uppercase underline text-black">
                    LAPORAN REALISASI ANGGARAN & PELACAKAN STATUS DOKUMEN
                </h1>
                <p className="text-xs font-bold text-neutral-900 uppercase">
                    TAHUN ANGGARAN 2026 — PERIODE BERJALAN
                </p>
                <p className="text-[11px] font-mono text-neutral-700">
                    Nomor: 042/ITK/KEU-LAPS/X/2026
                </p>
            </div>

            {/* Metadata Ringkasan */}
            <div className="mb-5 border border-black bg-neutral-50 p-2.5 text-[11px] text-black">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                        <span className="font-semibold text-neutral-700">Sumber Integrasi:</span> SAK ITK & SAKTI Kemenkeu
                    </div>
                    <div>
                        <span className="font-semibold text-neutral-700">Tanggal Penyusunan:</span> {formatIndonesianDate(currentDate)}
                    </div>
                    <div>
                        <span className="font-semibold text-neutral-700">Klasifikasi Dokumen:</span> Eksekutif / Resmi
                    </div>
                </div>
            </div>

            {/* BAGIAN I: REKAPITULASI REALISASI ALOKASI ANGGARAN */}
            <div className="mb-5 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-black flex items-center gap-1.5">
                    <span>I.</span>
                    <span>REKAPITULASI REALISASI ALOKASI ANGGARAN (EXECUTIVE SUMMARY)</span>
                </h2>
                <div className="overflow-x-auto print:overflow-visible">
                    <table className="w-full min-w-[580px] print:min-w-0 border-collapse border border-black text-xs text-black">
                        <thead>
                            <tr className="bg-neutral-100 font-bold">
                                <th className="border border-black p-2 text-center w-10">No</th>
                                <th className="border border-black p-2 text-left">Indikator Pos Keuangan</th>
                                <th className="border border-black p-2 text-right">Nilai Nominal (Rp) / Kuantitas</th>
                                <th className="border border-black p-2 text-center w-24">Rasio (%)</th>
                                <th className="border border-black p-2 text-left">Keterangan Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td className="border border-black p-2 text-center">1</td>
                                <td className="border border-black p-2 font-medium">Total Pagu Usulan Anggaran Komitmen</td>
                                <td className="border border-black p-2 text-right font-bold tabular-nums">
                                    {formatCurrency(totalUsulan)}
                                </td>
                                <td className="border border-black p-2 text-center font-semibold">100,0%</td>
                                <td className="border border-black p-2 text-neutral-800">
                                    Total usulan terdaftar dari {summary?.total_dokumen ?? 0} berkas kegiatan
                                </td>
                            </tr>
                            <tr>
                                <td className="border border-black p-2 text-center">2</td>
                                <td className="border border-black p-2 font-medium">Total Realisasi Pencairan Selesai (SP2D)</td>
                                <td className="border border-black p-2 text-right font-bold tabular-nums">
                                    {formatCurrency(totalRealisasi)}
                                </td>
                                <td className="border border-black p-2 text-center font-bold">
                                    {summary?.serapan_persen ?? 0}%
                                </td>
                                <td className="border border-black p-2 text-neutral-800">
                                    Telah terbit SP2D Kemenkeu & dana cair ke rekening
                                </td>
                            </tr>
                            <tr>
                                <td className="border border-black p-2 text-center">3</td>
                                <td className="border border-black p-2 font-medium">Sisa Alokasi Pagu Belum Dicairkan</td>
                                <td className="border border-black p-2 text-right font-bold tabular-nums">
                                    {formatCurrency(sisaPagu)}
                                </td>
                                <td className="border border-black p-2 text-center font-semibold">
                                    {sisaPersen}%
                                </td>
                                <td className="border border-black p-2 text-neutral-800">
                                    Berkas dalam antrean verifikasi fakultas, SK, atau SPJ
                                </td>
                            </tr>
                            <tr>
                                <td className="border border-black p-2 text-center">4</td>
                                <td className="border border-black p-2 font-medium">Tingkat Penyerapan Anggaran (Daya Serap)</td>
                                <td className="border border-black p-2 text-right font-bold tabular-nums">
                                    {summary?.serapan_persen ?? 0}% dari komitmen
                                </td>
                                <td className="border border-black p-2 text-center font-bold">
                                    {summary?.serapan_persen ?? 0}%
                                </td>
                                <td className="border border-black p-2 text-neutral-800">
                                    Rasio serapan terhadap total alokasi komitmen
                                </td>
                            </tr>
                            <tr>
                                <td className="border border-black p-2 text-center">5</td>
                                <td className="border border-black p-2 font-medium">Total Berkas Usulan Terdaftar</td>
                                <td className="border border-black p-2 text-right font-bold tabular-nums">
                                    {summary?.total_dokumen ?? 0} Berkas Aktif
                                </td>
                                <td className="border border-black p-2 text-center font-semibold">-</td>
                                <td className="border border-black p-2 text-neutral-800">
                                    Dokumen dalam pengawasan siklus 9 alur SAK ITK
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            {/* BAGIAN II: SEBARAN 9 TAHAPAN ALUR DOKUMEN PENGAJUAN */}
            <div className="mb-5 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-black flex items-center gap-1.5">
                    <span>II.</span>
                    <span>DISTRIBUSI DOKUMEN PADA 9 TAHAPAN ALUR VERIFIKASI RESMI</span>
                </h2>
                <div className="overflow-x-auto print:overflow-visible">
                    <table className="w-full min-w-[580px] print:min-w-0 border-collapse border border-black text-xs text-black">
                        <thead>
                            <tr className="bg-neutral-100 font-bold">
                                <th className="border border-black p-2 text-center w-10">Tahap</th>
                                <th className="border border-black p-2 text-left">Nama Tahapan Alur SAK ITK</th>
                                <th className="border border-black p-2 text-left">Posisi Berkas Fisik / Penanggung Jawab</th>
                                <th className="border border-black p-2 text-center w-28">Jumlah Berkas</th>
                                <th className="border border-black p-2 text-center w-24">Persentase</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(statusDistribution || []).map((item, idx) => (
                                <tr key={item.status}>
                                    <td className="border border-black p-2 text-center font-mono font-semibold">{idx + 1}</td>
                                    <td className="border border-black p-2 font-medium">{item.label}</td>
                                    <td className="border border-black p-2 text-neutral-800">{stageUnitMap[item.status] || 'Subbag Keuangan'}</td>
                                    <td className="border border-black p-2 text-center font-bold tabular-nums">{item.count} berkas</td>
                                    <td className="border border-black p-2 text-center tabular-nums">{item.percentage}%</td>
                                </tr>
                            ))}
                            <tr className="bg-neutral-100 font-bold">
                                <td colSpan={3} className="border border-black p-2 text-center">
                                    TOTAL DOKUMEN DALAM SIKLUS ALUR
                                </td>
                                <td className="border border-black p-2 text-center font-bold tabular-nums">
                                    {summary?.total_dokumen ?? 0} berkas
                                </td>
                                <td className="border border-black p-2 text-center font-bold tabular-nums">100,0%</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            {/* BAGIAN III: REKAPITULASI MENURUT UNIT / PROGRAM STUDI PENGUSUL */}
            <div className="mb-5 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-black flex items-center gap-1.5">
                    <span>III.</span>
                    <span>REKAPITULASI ALOKASI ANGGARAN MENURUT UNIT / PROGRAM STUDI PENGUSUL</span>
                </h2>
                <div className="overflow-x-auto print:overflow-visible">
                    <table className="w-full min-w-[580px] print:min-w-0 border-collapse border border-black text-xs text-black">
                        <thead>
                            <tr className="bg-neutral-100 font-bold">
                                <th className="border border-black p-2 text-center w-10">No</th>
                                <th className="border border-black p-2 text-left">Unit / Program Studi Pengusul</th>
                                <th className="border border-black p-2 text-center w-28">Jumlah Usulan</th>
                                <th className="border border-black p-2 text-right">Alokasi Anggaran (Rp)</th>
                                <th className="border border-black p-2 text-center w-24">Proporsi (%)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {anggaranByUnit.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="border border-black p-3 text-center text-neutral-600">
                                        Belum ada data anggaran tercatat.
                                    </td>
                                </tr>
                            ) : (
                                anggaranByUnit.map((item, idx) => {
                                    const label = item.unit_pengusul;
                                    const percentOfTotal =
                                        totalUsulan > 0
                                            ? ((Number(item.total_usulan) / totalUsulan) * 100).toFixed(1)
                                            : '0';

                                    return (
                                        <tr key={label}>
                                            <td className="border border-black p-2 text-center font-mono">{idx + 1}</td>
                                            <td className="border border-black p-2 font-medium">{label}</td>
                                            <td className="border border-black p-2 text-center tabular-nums">{item.count} usulan</td>
                                            <td className="border border-black p-2 text-right font-bold tabular-nums">
                                                {formatCurrency(item.total_usulan)}
                                            </td>
                                            <td className="border border-black p-2 text-center tabular-nums">{percentOfTotal}%</td>
                                        </tr>
                                    );
                                })
                            )}
                            <tr className="bg-neutral-100 font-bold">
                                <td colSpan={2} className="border border-black p-2 text-center">
                                    TOTAL ALOKASI ANGGARAN
                                </td>
                                <td className="border border-black p-2 text-center tabular-nums">{summary?.total_dokumen ?? 0} usulan</td>
                                <td className="border border-black p-2 text-right tabular-nums">{formatCurrency(totalUsulan)}</td>
                                <td className="border border-black p-2 text-center tabular-nums">100,0%</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            {/* BAGIAN IV: DAFTAR DOKUMEN REALISASI PENCAIRAN TERAKHIR */}
            <div className="mb-6 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-black flex items-center gap-1.5">
                    <span>IV.</span>
                    <span>DAFTAR DOKUMEN REALISASI PENCAIRAN DANA SELESAI (SP2D TERBIT)</span>
                </h2>
                <div className="overflow-x-auto print:overflow-visible">
                    <table className="w-full min-w-[650px] print:min-w-0 border-collapse border border-black text-xs text-black">
                        <thead>
                            <tr className="bg-neutral-100 font-bold">
                                <th className="border border-black p-2 text-center w-8">No</th>
                                <th className="border border-black p-2 text-left w-24">No. Pengajuan</th>
                                <th className="border border-black p-2 text-left">Nama Usulan Kegiatan</th>
                                <th className="border border-black p-2 text-left w-36">Pengusul / Unit</th>
                                <th className="border border-black p-2 text-right w-28">Pagu Usulan</th>
                                <th className="border border-black p-2 text-right w-28">Realisasi Cair</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(recentDisbursed || []).length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="border border-black p-3 text-center text-neutral-600">
                                        Belum ada dokumen yang menyelesaikan siklus pencairan dana.
                                    </td>
                                </tr>
                            ) : (
                                (recentDisbursed || []).map((doc, idx) => (
                                    <tr key={doc.id}>
                                        <td className="border border-black p-2 text-center font-mono">{idx + 1}</td>
                                        <td className="border border-black p-2 font-mono font-bold text-[11px]">{doc.nomor_pengajuan}</td>
                                        <td className="border border-black p-2 font-medium">{doc.nama_kegiatan}</td>
                                        <td className="border border-black p-2">
                                            <div className="font-medium">{doc.user?.name}</div>
                                            <div className="text-[10px] text-neutral-600">{doc.unit_pengusul || doc.user?.unit || '-'}</div>
                                        </td>
                                        <td className="border border-black p-2 text-right tabular-nums">{formatCurrency(doc.total_usulan)}</td>
                                        <td className="border border-black p-2 text-right font-bold tabular-nums">
                                            {doc.realisasi_anggaran?.total_realisasi
                                                ? formatCurrency(doc.realisasi_anggaran.total_realisasi)
                                                : formatCurrency(doc.total_usulan)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* BAGIAN V: LEMBAR PENGESAHAN & TANDA TANGAN RESMI */}
            <div className="mt-8 pt-4 break-inside-avoid text-xs text-black">
                <div className="flex justify-between items-start">
                    <div className="text-center w-64 space-y-1">
                        <p className="font-medium">Mengetahui,</p>
                        <p className="font-bold uppercase">Pejabat Pembuat Komitmen (PPK)</p>
                        <p className="text-[11px] text-neutral-800">Institut Teknologi Kalimantan</p>
                        <div className="h-20 flex items-end justify-center">
                            <div className="border-b border-black w-48 mx-auto"></div>
                        </div>
                        <p className="font-bold underline text-xs mt-1">Prof. Dr. Ir. Budi Santosa, M.Sc.</p>
                        <p className="text-[10px] font-mono text-neutral-700">NIP. 196905121994031001</p>
                    </div>

                    <div className="text-center w-64 space-y-1">
                        <p className="font-medium">Balikpapan, {formatIndonesianDate(currentDate)}</p>
                        <p className="font-bold uppercase">Petugas Verifikasi & Pelaporan</p>
                        <p className="text-[11px] text-neutral-800">Subbag Keuangan ITK</p>
                        <div className="h-20 flex items-end justify-center">
                            <div className="border-b border-black w-48 mx-auto"></div>
                        </div>
                        <p className="font-bold underline text-xs mt-1">Ahmad Khaidir, S.E., M.Ak.</p>
                        <p className="text-[10px] font-mono text-neutral-700">NIP. 198803152014041002</p>
                    </div>
                </div>
            </div>

            {/* FOOTER RESMI DOKUMEN CETAK */}
            <div className="mt-8 pt-3 border-t border-neutral-400 flex justify-between items-center text-[10px] text-neutral-600">
                <div>
                    SIM-KEUANGAN SAK ITK — Dicetak secara elektronik pada {currentDate.toLocaleString('id-ID')} WITA
                </div>
                <div>
                    Dokumen Resmi Institusi — Halaman 1
                </div>
            </div>
        </div>
    );
}
