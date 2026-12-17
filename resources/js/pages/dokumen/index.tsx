import { ProposalPreviewModal } from '@/components/dokumen/proposal-preview-modal';
import { StatusBadge } from '@/components/dokumen/status-badge';
import { StatusUpdateDialog } from '@/components/dokumen/status-update-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import { normalizePaginationUrl } from '@/lib/pagination';
import { BreadcrumbItem, DokumenPengajuan, PaginatedData, StandarBiaya, StatusStageInfo, type User } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    Building2,
    Calendar,
    CheckCircle2,
    CheckSquare,
    Clock,
    Eye,
    FileCheck,
    FileText,
    Filter,
    Inbox,
    Layers,
    MapPin,
    PlusCircle,
    Receipt,
    Search,
    Trash2,
    User as UserIcon,
    Wallet,
    X,
    XCircle,
    ShieldCheck,
} from 'lucide-react';
import React, { useState } from 'react';

interface IndexProps {
    documents: PaginatedData<DokumenPengajuan>;
    filters: {
        search: string;
        status: string;
        unit?: string;
        tab?: string;
        v_search?: string;
        v_status?: string;
    };
    unitsList?: string[];
    stats: {
        total: number;
        diajukan: number;
        verifikasi: number;
        perlu_revisi: number;
        disetujui: number;
        spj_sakti: number;
        dana_cair: number;
        ditolak?: number;
    };
    stages: StatusStageInfo[];
    verifikasiDocuments?: PaginatedData<DokumenPengajuan>;
    verifikasiStats?: {
        total_queue: number;
        total_semua?: number;
        menunggu_verifikasi: number;
        disetujui?: number;
        sudah_diverifikasi?: number;
        perlu_revisi: number;
        menunggu_sk: number;
        spj_masuk: number;
        dana_cair?: number;
        ditolak?: number;
    };
    standarBiayaList?: StandarBiaya[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboards', href: '/dashboard' },
    { title: 'Layanan & SPJ', href: '/dokumen-pengajuan' },
    { title: 'Pengajuan & Verifikasi Dokumen', href: '/dokumen-pengajuan' },
];

export default function DokumenIndex({
    documents,
    filters,
    unitsList = [],
    stats,
    stages,
    verifikasiDocuments,
    verifikasiStats,
}: IndexProps) {
    const { auth } = usePage<{ auth: { user: User } }>().props;
    const isPimpinan = auth?.user?.role === 'pimpinan';
    const isStafKeuangan = auth?.user?.role === 'staf_keuangan';
    const canVerify = isStafKeuangan || isPimpinan || auth?.user?.role === 'admin';
    const canCreate = !isStafKeuangan && !isPimpinan;

    const [activeTab, setActiveTab] = useState<'pengajuan' | 'verifikasi'>(() => {
        if (isPimpinan || isStafKeuangan) return 'verifikasi';
        if (!canVerify) return 'pengajuan';
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            if (params.get('tab') === 'verifikasi') return 'verifikasi';
        }
        return filters.tab === 'verifikasi' ? 'verifikasi' : 'pengajuan';
    });

    // Pengajuan Tab State
    const [searchTerm, setSearchTerm] = useState(filters.search || '');
    const [selectedUnit, setSelectedUnit] = useState(filters.unit || 'all');
    const [documentToDelete, setDocumentToDelete] = useState<DokumenPengajuan | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Verifikasi Tab State
    const [vSearchTerm, setVSearchTerm] = useState(filters.v_search || '');
    const [vStatusFilter, setVStatusFilter] = useState(filters.v_status || 'all');

    const handleSwitchTab = (tab: 'pengajuan' | 'verifikasi') => {
        if (tab === 'verifikasi' && !canVerify) return;
        setActiveTab(tab);
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (tab === 'verifikasi') {
                url.searchParams.set('tab', 'verifikasi');
            } else {
                url.searchParams.delete('tab');
            }
            window.history.replaceState({}, '', url.toString());
        }
    };

    const handleDelete = () => {
        if (!documentToDelete) return;
        router.delete(route('dokumen-pengajuan.destroy', documentToDelete.id), {
            preserveScroll: true,
            onBefore: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDocumentToDelete(null);
            },
        });
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(route('dokumen-pengajuan.index'), { search: searchTerm, status: filters.status, unit: selectedUnit, tab: 'pengajuan' }, { preserveState: true });
    };

    const handleFilterStatus = (status: string) => {
        router.get(route('dokumen-pengajuan.index'), { search: searchTerm, status, unit: selectedUnit, tab: 'pengajuan' }, { preserveState: true });
    };

    const handleFilterUnit = (unit: string) => {
        setSelectedUnit(unit);
        router.get(route('dokumen-pengajuan.index'), { search: searchTerm, status: filters.status, unit, tab: 'pengajuan' }, { preserveState: true });
    };

    const handleReset = () => {
        setSearchTerm('');
        setSelectedUnit('all');
        router.get(route('dokumen-pengajuan.index'), { tab: 'pengajuan' });
    };

    const handleVSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(route('dokumen-pengajuan.index'), { tab: 'verifikasi', v_search: vSearchTerm, v_status: vStatusFilter }, { preserveState: true });
    };

    const handleVStatusFilter = (statusVal: string) => {
        setVStatusFilter(statusVal);
        router.get(route('dokumen-pengajuan.index'), { tab: 'verifikasi', v_search: vSearchTerm, v_status: statusVal }, { preserveState: true });
    };

    const formatCurrency = (val: string | number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(Number(val));
    };

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return '-';
        return new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        }).format(new Date(dateStr));
    };

    const vDocs = verifikasiDocuments || { data: [], links: [], current_page: 1, last_page: 1, total: 0 };
    const vStats = verifikasiStats || {
        total_queue: 0,
        total_semua: 0,
        menunggu_verifikasi: 0,
        disetujui: 0,
        sudah_diverifikasi: 0,
        perlu_revisi: 0,
        menunggu_sk: 0,
        spj_masuk: 0,
        dana_cair: 0,
        ditolak: 0,
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={isPimpinan ? 'Verifikasi & Persetujuan Dokumen — SAK ITK' : isStafKeuangan ? 'Verifikasi Dokumen & Kendali Berkas — SAK ITK' : 'Pengajuan & Verifikasi Dokumen Keuangan — SAK ITK'} />

            <div className="@container/main mx-auto flex w-full max-w-screen-2xl flex-col gap-4 p-4 md:gap-6 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                            <h1 className="text-foreground font-heading text-xl font-bold tracking-tight md:text-2xl">
                                {isPimpinan
                                    ? 'Verifikasi & Persetujuan Dokumen'
                                    : isStafKeuangan
                                      ? 'Verifikasi Dokumen & Kendali Berkas'
                                      : 'Layanan Pengajuan & Verifikasi Dokumen'}
                            </h1>
                            <Badge variant="outline" className="border-border bg-muted/40 text-xs font-medium shrink-0 whitespace-nowrap">
                                TA 2026
                            </Badge>
                        </div>
                        <p className="text-muted-foreground mt-0.5 text-xs md:text-sm">
                            {isPimpinan
                                ? 'Pusat telaah usulan kegiatan, persetujuan Dekanat FSTI, dan pemantauan dokumen yang telah diverifikasi'
                                : isStafKeuangan
                                  ? 'Pusat verifikasi kelengkapan berkas fisik, telaah standar biaya (SBM), dan validasi SPJ fakultas'
                                  : 'Pusat kendali usulan anggaran, kelengkapan berkas fisik, dan meja verifikasi fakultas'}
                        </p>
                    </div>

                    {canCreate && (
                        <div className="flex items-center gap-2">
                            <Button asChild size="sm" className="h-8 gap-1.5 rounded-lg text-xs shadow-xs">
                                <Link href="/dokumen-pengajuan/create">
                                    <PlusCircle className="size-3.5" />
                                    <span>Buat Pengajuan Baru</span>
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>

                {/* HORIZONTAL TAB BAR (For Admin only - Staf Keuangan & Pimpinan directly use Verifikasi view) */}
                {canVerify && !isPimpinan && !isStafKeuangan && (
                    <div className="border-border/60 flex overflow-x-auto border-b">
                        <button
                            type="button"
                            onClick={() => handleSwitchTab('pengajuan')}
                            className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                                activeTab === 'pengajuan'
                                    ? 'border-primary text-primary'
                                    : 'text-muted-foreground hover:text-foreground border-transparent'
                            }`}
                        >
                            <FileText className="size-3.5 sm:size-4 shrink-0" />
                            <span>Dokumen Pengajuan ({stats.total})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleSwitchTab('verifikasi')}
                            className={`flex items-center gap-1.5 sm:gap-2 border-b-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                                activeTab === 'verifikasi'
                                    ? 'border-primary text-primary'
                                    : 'text-muted-foreground hover:text-foreground border-transparent'
                            }`}
                        >
                            <CheckSquare className="size-3.5 sm:size-4 shrink-0" />
                            <span>Verifikasi Dokumen ({vStats.total_queue})</span>
                        </button>
                    </div>
                )}

                {/* ================= TAB 1: DOKUMEN PENGAJUAN (Hidden for Pimpinan & Staf Keuangan) ================= */}
                {!isPimpinan && !isStafKeuangan && (activeTab === 'pengajuan' || !canVerify) && (
                    <div className="space-y-4">
                        {/* KPI Stat Tiles */}
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                            <Card className="border-border/80 rounded-xl border p-3 shadow-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground text-[11px] font-medium">Semua Dokumen</span>
                                    <FileText className="text-muted-foreground size-3.5" />
                                </div>
                                <div className="text-foreground mt-1 text-xl font-bold tabular-nums">{stats.total}</div>
                            </Card>

                            <Card className="border-border/80 rounded-xl border p-3 shadow-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground text-[11px] font-medium">Diajukan</span>
                                    <Clock className="size-3.5 text-blue-600" />
                                </div>
                                <div className="text-foreground mt-1 text-xl font-bold tabular-nums">{stats.diajukan}</div>
                            </Card>

                            <Card className="border-border/80 rounded-xl border p-3 shadow-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground text-[11px] font-medium">Verifikasi SBM</span>
                                    <Layers className="size-3.5 text-amber-600" />
                                </div>
                                <div className="text-foreground mt-1 text-xl font-bold tabular-nums">{stats.verifikasi}</div>
                            </Card>

                            <Card className="border-border/80 rounded-xl border p-3 shadow-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-medium text-rose-600">Perlu Revisi</span>
                                    <AlertTriangle className="size-3.5 text-rose-600" />
                                </div>
                                <div className="mt-1 text-xl font-bold text-rose-600 tabular-nums dark:text-rose-400">{stats.perlu_revisi}</div>
                            </Card>

                            <Card className="border-border/80 rounded-xl border p-3 shadow-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground text-[11px] font-medium">Disetujui</span>
                                    <CheckCircle2 className="size-3.5 text-teal-600" />
                                </div>
                                <div className="text-foreground mt-1 text-xl font-bold tabular-nums">{stats.disetujui}</div>
                            </Card>

                            <Card className="border-border/80 rounded-xl border p-3 shadow-xs">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-medium text-emerald-600">Dana Cair</span>
                                    <Wallet className="size-3.5 text-emerald-600" />
                                </div>
                                <div className="mt-1 text-xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">{stats.dana_cair}</div>
                            </Card>
                        </div>

                        {/* Data Table Card matching next-shadcn-admin-dashboard */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="leading-none">Berkas Pengajuan Dokumen</CardTitle>
                                <CardDescription>Kelola usulan, cek posisi berkas fisik, dan pantau status realisasi anggaran SBM</CardDescription>
                                <CardAction className="w-full sm:w-auto">
                                    <form onSubmit={handleSearch} className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center">
                                        {unitsList.length > 0 && (
                                            <select
                                                value={selectedUnit}
                                                onChange={(e) => handleFilterUnit(e.target.value)}
                                                className="border-border/80 bg-background text-foreground text-xs rounded-lg border h-8 px-2 max-w-[180px]"
                                            >
                                                <option value="all">Semua Unit / Prodi</option>
                                                {unitsList.map((u) => (
                                                    <option key={u} value={u}>
                                                        {u}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                        <div className="relative flex-1 sm:flex-initial">
                                            <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                                placeholder="Cari kegiatan atau pengusul..."
                                                className="border-border/80 bg-background text-foreground placeholder:text-muted-foreground focus:ring-ring h-8 w-full rounded-lg border pr-2.5 pl-8 text-xs focus:ring-1 focus:outline-none sm:w-44 lg:w-56"
                                            />
                                        </div>
                                        <Button type="submit" variant="secondary" size="sm" className="h-8 gap-1 text-xs">
                                            <Filter className="size-3" />
                                            Cari
                                        </Button>
                                        {(filters.search || filters.status !== 'all' || selectedUnit !== 'all') && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={handleReset}
                                                className="text-muted-foreground hover:text-foreground h-8 gap-1 text-xs"
                                            >
                                                <X className="size-3" />
                                                Reset
                                            </Button>
                                        )}
                                    </form>
                                </CardAction>
                            </CardHeader>

                            {/* Status Filter Pills */}
                            <div className="border-border/60 flex flex-wrap gap-1.5 border-t px-4 py-2.5">
                                <button
                                    onClick={() => handleFilterStatus('all')}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                                        filters.status === 'all'
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                                    }`}
                                >
                                    Semua ({stats.total})
                                </button>
                                <button
                                    onClick={() => handleFilterStatus('Diajukan')}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                                        filters.status === 'Diajukan'
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                                    }`}
                                >
                                    Diajukan ({stats.diajukan})
                                </button>
                                <button
                                    onClick={() => handleFilterStatus('Verifikasi Fakultas')}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                                        filters.status === 'Verifikasi Fakultas'
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                                    }`}
                                >
                                    Verifikasi ({stats.verifikasi})
                                </button>
                                <button
                                    onClick={() => handleFilterStatus('Perlu Revisi')}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                                        filters.status === 'Perlu Revisi'
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                                    }`}
                                >
                                    Perlu Revisi ({stats.perlu_revisi})
                                </button>
                                <button
                                    onClick={() => handleFilterStatus('Disetujui, Kegiatan Berjalan')}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                                        filters.status === 'Disetujui, Kegiatan Berjalan'
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                                    }`}
                                >
                                    Disetujui ({stats.disetujui})
                                </button>
                                <button
                                    onClick={() => handleFilterStatus('Dana Cair')}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                                        filters.status === 'Dana Cair'
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'bg-muted/60 text-muted-foreground hover:bg-muted'
                                    }`}
                                >
                                    Dana Cair ({stats.dana_cair})
                                </button>
                            </div>

                            {/* Table */}
                            <CardContent className="p-0">
                                <Table scrollHintText="Tabel pengajuan dokumen dapat digeser horizontal" className="min-w-[1050px] w-full">
                                    <TableHeader>
                                        <TableRow className="hover:bg-transparent">
                                            <TableHead className="w-12 text-center whitespace-nowrap">No</TableHead>
                                            <TableHead className="min-w-[280px]">No. Pengajuan / Kegiatan</TableHead>
                                            <TableHead className="min-w-[260px]">Unit Pengusul & Target IKU</TableHead>
                                            <TableHead className="text-right min-w-[130px] whitespace-nowrap">Total Anggaran</TableHead>
                                            <TableHead className="min-w-[120px] whitespace-nowrap">Tanggal Acara</TableHead>
                                            <TableHead className="text-center min-w-[140px] whitespace-nowrap">Status Alur</TableHead>
                                            <TableHead className="text-right min-w-[140px] pr-4 whitespace-nowrap">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {documents.data.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-muted-foreground py-10 text-center text-xs">
                                                    Belum ada dokumen pengajuan yang sesuai dengan kriteria filter.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            documents.data.map((doc, idx) => (
                                                <TableRow key={doc.id} className="hover:bg-muted/40 transition-colors">
                                                    <TableCell className="text-muted-foreground text-center font-mono text-xs whitespace-nowrap">
                                                        {(documents.current_page - 1) * documents.per_page + idx + 1}
                                                    </TableCell>
                                                    <TableCell className="min-w-[280px] max-w-[340px] whitespace-normal py-3">
                                                        <div className="font-semibold text-foreground text-xs leading-snug line-clamp-2">
                                                            {doc.nama_kegiatan}
                                                        </div>
                                                        <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-[11px] font-mono mt-1">
                                                            <span className="text-primary font-semibold shrink-0">{doc.nomor_pengajuan}</span>
                                                            <span className="shrink-0">•</span>
                                                            <span className="truncate max-w-[170px]" title={doc.user?.name}>
                                                                {doc.user?.name}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="min-w-[260px] max-w-[320px] whitespace-normal py-3">
                                                        <div className="flex flex-col gap-0.5">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span className="text-foreground text-xs font-semibold leading-snug">
                                                                    {doc.unit_pengusul || 'Program Studi Sistem Informasi'}
                                                                </span>
                                                                {doc.kode_akun && (
                                                                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground border shrink-0">
                                                                        MAK {doc.kode_akun.split(' - ')[0]}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="text-[10px] text-muted-foreground leading-snug line-clamp-2" title={doc.iku_target}>
                                                                {doc.iku_target || 'IKU 2 (Mahasiswa Berkegiatan di Luar Kampus)'}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold text-xs tabular-nums text-foreground whitespace-nowrap py-3">
                                                        {formatCurrency(doc.total_usulan)}
                                                    </TableCell>
                                                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap py-3">
                                                        {formatDate(doc.tgl_pelaksanaan)}
                                                    </TableCell>
                                                    <TableCell className="text-center whitespace-nowrap py-3">
                                                        <StatusBadge status={doc.status_terkini} size="sm" />
                                                    </TableCell>
                                                    <TableCell className="text-right whitespace-nowrap pr-4 py-3">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-xs">
                                                                <Link href={route('status-tracking.show', doc.id)}>Lacak</Link>
                                                            </Button>
                                                            <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs">
                                                                <Link href={route('dokumen-pengajuan.show', doc.id)}>Detail</Link>
                                                            </Button>
                                                            {doc.can_delete && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    onClick={() => setDocumentToDelete(doc)}
                                                                    className="h-7 w-7 p-0 text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                                                                    title="Hapus / Batalkan Pengajuan"
                                                                >
                                                                    <Trash2 className="size-3.5" />
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>

                            {/* Pagination */}
                            {documents.links && documents.links.length > 3 && (
                                <div className="border-border/60 bg-muted/20 text-muted-foreground flex items-center justify-between border-t px-4 py-3 text-xs">
                                    <div>
                                        Menampilkan <span className="text-foreground font-medium">{documents.from || 0}</span>-
                                        <span className="text-foreground font-medium">{documents.to || 0}</span> dari{' '}
                                        <span className="text-foreground font-medium">{documents.total}</span> data
                                    </div>
                                    <div className="flex gap-1">
                                        {documents.links.map((link, i) => (
                                            <button
                                                key={i}
                                                disabled={!link.url}
                                                onClick={() => link.url && router.get(normalizePaginationUrl(link.url), {}, { preserveState: true })}
                                                dangerouslySetInnerHTML={{ __html: link.label }}
                                                className={`h-7 min-w-7 rounded-lg px-2 text-xs font-medium transition-colors ${
                                                    link.active
                                                        ? 'bg-primary text-primary-foreground font-bold shadow-xs'
                                                        : link.url
                                                          ? 'hover:bg-muted text-foreground'
                                                          : 'text-muted-foreground/40 cursor-not-allowed'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </Card>
                    </div>
                )}

                {/* ================= TAB 2: VERIFIKASI DOKUMEN (Primary view for Pimpinan & Staf Keuangan) ================= */}
                {(isPimpinan || isStafKeuangan || (canVerify && activeTab === 'verifikasi')) && (
                    <div className="space-y-4">
                        {/* Queue KPI Stat Tiles */}
                        {isPimpinan ? (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                                <div
                                    onClick={() => handleVStatusFilter('all')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'all' || !vStatusFilter
                                            ? 'to-card bg-linear-to-t from-primary/10 shadow-xs ring-2 ring-primary'
                                            : 'from-primary/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-primary/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-muted-foreground text-xs font-medium truncate">Total Dokumen</span>
                                        <div className="bg-muted text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-lg border">
                                            <Inbox className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-foreground text-xl font-bold tabular-nums tracking-tight">
                                            {vStats.total_semua ?? vStats.total_queue}
                                        </span>
                                        <span className="text-muted-foreground text-[10px]">dokumen</span>
                                    </div>
                                </div>

                                <div
                                    onClick={() => handleVStatusFilter('Menunggu SK / Penetapan Institut')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'Menunggu SK / Penetapan Institut' || vStatusFilter === 'menunggu_sk'
                                            ? 'to-card bg-linear-to-t from-indigo-500/15 shadow-xs ring-2 ring-indigo-500'
                                            : 'from-indigo-500/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-indigo-500/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 truncate">Menunggu SK / Persetujuan</span>
                                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                                            <Clock className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-xl font-bold text-indigo-700 tabular-nums tracking-tight dark:text-indigo-400">
                                            {vStats.menunggu_sk}
                                        </span>
                                        <span className="text-[10px] text-indigo-600/80 font-medium">antrean SK</span>
                                    </div>
                                </div>

                                <div
                                    onClick={() => handleVStatusFilter('Disetujui, Kegiatan Berjalan')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'Disetujui, Kegiatan Berjalan' || vStatusFilter === 'disetujui'
                                            ? 'to-card bg-linear-to-t from-emerald-500/15 shadow-xs ring-2 ring-emerald-500'
                                            : 'from-emerald-500/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-emerald-500/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 truncate">Sudah Disetujui</span>
                                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                            <CheckCircle2 className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-xl font-bold text-emerald-700 tabular-nums tracking-tight dark:text-emerald-400">
                                            {vStats.disetujui ?? 0}
                                        </span>
                                        <span className="text-[10px] text-emerald-600/80 font-medium">disetujui</span>
                                    </div>
                                </div>

                                <div
                                    onClick={() => handleVStatusFilter('Ditolak')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'Ditolak' || vStatusFilter === 'ditolak'
                                            ? 'to-card bg-linear-to-t from-rose-500/15 shadow-xs ring-2 ring-rose-500'
                                            : 'from-rose-500/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-rose-500/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-rose-700 dark:text-rose-400 truncate">Ditolak</span>
                                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                            <XCircle className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-xl font-bold text-rose-700 tabular-nums tracking-tight dark:text-rose-400">
                                            {vStats.ditolak ?? 0}
                                        </span>
                                        <span className="text-[10px] text-rose-600/80 font-medium">final</span>
                                    </div>
                                </div>

                                <div
                                    onClick={() => handleVStatusFilter('Dana Cair')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'Dana Cair'
                                            ? 'to-card bg-linear-to-t from-teal-500/15 shadow-xs ring-2 ring-teal-500'
                                            : 'from-teal-500/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-teal-500/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-teal-700 dark:text-teal-400 truncate">Dana Cair</span>
                                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border bg-teal-500/10 text-teal-600 dark:text-teal-400">
                                            <Wallet className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-xl font-bold text-teal-700 tabular-nums tracking-tight dark:text-teal-400">
                                            {vStats.dana_cair ?? 0}
                                        </span>
                                        <span className="text-[10px] text-teal-600/80 font-medium">selesai</span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                                <div
                                    onClick={() => handleVStatusFilter('all')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'all' || !vStatusFilter
                                            ? 'to-card bg-linear-to-t from-primary/10 shadow-xs ring-2 ring-primary'
                                            : 'from-primary/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-primary/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-muted-foreground text-xs font-medium truncate">Total Berkas</span>
                                        <div className="bg-muted text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-lg border">
                                            <Inbox className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-foreground text-xl font-bold tabular-nums tracking-tight">
                                            {vStats.total_semua ?? vStats.total_queue}
                                        </span>
                                        <span className="text-muted-foreground text-[10px]">dokumen</span>
                                    </div>
                                </div>

                                <div
                                    onClick={() => handleVStatusFilter('menunggu_verifikasi')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'menunggu_verifikasi' || vStatusFilter === 'Verifikasi Fakultas'
                                            ? 'to-card bg-linear-to-t from-amber-500/10 shadow-xs ring-2 ring-amber-500'
                                            : 'from-primary/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-amber-500/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-amber-700 dark:text-amber-400 truncate">Perlu Verifikasi</span>
                                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                            <Clock className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-xl font-bold text-amber-700 tabular-nums tracking-tight dark:text-amber-400">
                                            {vStats.menunggu_verifikasi}
                                        </span>
                                        <span className="text-[10px] text-amber-600/80">antrean</span>
                                    </div>
                                </div>

                                <div
                                    onClick={() => handleVStatusFilter('Disetujui, Kegiatan Berjalan')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'Disetujui, Kegiatan Berjalan' || vStatusFilter === 'disetujui'
                                            ? 'to-card bg-linear-to-t from-emerald-500/15 shadow-xs ring-2 ring-emerald-500'
                                            : 'from-emerald-500/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-emerald-500/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 truncate">Disetujui</span>
                                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                            <CheckCircle2 className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-xl font-bold text-emerald-700 tabular-nums tracking-tight dark:text-emerald-400">
                                            {vStats.disetujui ?? 0}
                                        </span>
                                        <span className="text-[10px] text-emerald-600/80 font-medium">disetujui</span>
                                    </div>
                                </div>

                                <div
                                    onClick={() => handleVStatusFilter('Perlu Revisi')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'Perlu Revisi'
                                            ? 'to-card bg-linear-to-t from-rose-500/10 shadow-xs ring-2 ring-rose-500'
                                            : 'from-primary/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-rose-500/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-rose-700 dark:text-rose-400 truncate">Perlu Revisi</span>
                                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                            <AlertTriangle className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-xl font-bold text-rose-700 tabular-nums tracking-tight dark:text-rose-400">
                                            {vStats.perlu_revisi}
                                        </span>
                                        <span className="text-[10px] text-rose-600/80">koreksi</span>
                                    </div>
                                </div>

                                <div
                                    onClick={() => handleVStatusFilter('SPJ Diterima & Diverifikasi')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'SPJ Diterima & Diverifikasi'
                                            ? 'to-card bg-linear-to-t from-purple-500/10 shadow-xs ring-2 ring-purple-500'
                                            : 'from-primary/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-purple-500/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-purple-700 dark:text-purple-400 truncate">Verifikasi SPJ</span>
                                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border bg-purple-500/10 text-purple-600 dark:text-purple-400">
                                            <Receipt className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-xl font-bold text-purple-700 tabular-nums tracking-tight dark:text-purple-400">
                                            {vStats.spj_masuk}
                                        </span>
                                        <span className="text-[10px] text-purple-600/80">kuitansi</span>
                                    </div>
                                </div>

                                <div
                                    onClick={() => handleVStatusFilter('Dana Cair')}
                                    className={`cursor-pointer overflow-hidden rounded-xl p-3.5 transition-all ${
                                        vStatusFilter === 'Dana Cair'
                                            ? 'to-card bg-linear-to-t from-teal-500/15 shadow-xs ring-2 ring-teal-500'
                                            : 'from-teal-500/5 to-card ring-foreground/10 bg-linear-to-t ring-1 hover:ring-teal-500/40'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-teal-700 dark:text-teal-400 truncate">Dana Cair</span>
                                        <div className="flex size-6 shrink-0 items-center justify-center rounded-lg border bg-teal-500/10 text-teal-600 dark:text-teal-400">
                                            <Wallet className="size-3.5" />
                                        </div>
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between">
                                        <span className="text-xl font-bold text-teal-700 tabular-nums tracking-tight dark:text-teal-400">
                                            {vStats.dana_cair ?? 0}
                                        </span>
                                        <span className="text-[10px] text-teal-600/80 font-medium">selesai</span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Verifikasi Main Card with Toolbar & Queue Table */}
                        <div className="bg-card overflow-hidden rounded-xl border shadow-2xs">
                            <div className="flex flex-col gap-3 border-b p-4">
                                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                                    <form onSubmit={handleVSearch} className="relative w-full sm:max-w-sm flex-1">
                                        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                                        <Input
                                            value={vSearchTerm}
                                            onChange={(e) => setVSearchTerm(e.target.value)}
                                            placeholder="Cari nomor pengajuan, nama usulan, pengusul..."
                                            className="h-8 pr-8 pl-8 text-xs"
                                        />
                                        {vSearchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setVSearchTerm('');
                                                    router.get(
                                                        route('dokumen-pengajuan.index'),
                                                        { tab: 'verifikasi', v_search: '', v_status: vStatusFilter },
                                                        { preserveState: true }
                                                    );
                                                }}
                                                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
                                            >
                                                <X className="size-3.5" />
                                            </button>
                                        )}
                                    </form>

                                    <div className="text-muted-foreground text-xs">
                                        Menampilkan <strong className="text-foreground">{vDocs.data.length}</strong> dokumen kegiatan
                                    </div>
                                </div>

                                {/* Status Pills */}
                                {isPimpinan ? (
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('all')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'all' || !vStatusFilter
                                                    ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Semua Berkas ({vStats.total_semua ?? vStats.total_queue})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('Menunggu SK / Penetapan Institut')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'Menunggu SK / Penetapan Institut' || vStatusFilter === 'menunggu_sk'
                                                    ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Menunggu SK ({vStats.menunggu_sk})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('Disetujui, Kegiatan Berjalan')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'Disetujui, Kegiatan Berjalan' || vStatusFilter === 'disetujui'
                                                    ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Disetujui ({vStats.disetujui ?? 0})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('Ditolak')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'Ditolak' || vStatusFilter === 'ditolak'
                                                    ? 'bg-rose-600 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Ditolak ({vStats.ditolak ?? 0})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('Dana Cair')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'Dana Cair'
                                                    ? 'bg-teal-600 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Dana Cair ({vStats.dana_cair ?? 0})
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('all')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'all' || !vStatusFilter
                                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Semua Berkas ({vStats.total_semua ?? vStats.total_queue})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('menunggu_verifikasi')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'menunggu_verifikasi' || vStatusFilter === 'Verifikasi Fakultas'
                                                    ? 'bg-amber-500 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Menunggu Verifikasi ({vStats.menunggu_verifikasi})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('Menunggu SK / Penetapan Institut')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'Menunggu SK / Penetapan Institut'
                                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Menunggu SK ({vStats.menunggu_sk})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('Disetujui, Kegiatan Berjalan')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'Disetujui, Kegiatan Berjalan' || vStatusFilter === 'disetujui'
                                                    ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Disetujui ({vStats.disetujui ?? 0})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('sudah_diverifikasi')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'sudah_diverifikasi'
                                                    ? 'bg-emerald-700 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Sudah Diverifikasi ({vStats.sudah_diverifikasi ?? 0})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('SPJ Diterima & Diverifikasi')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'SPJ Diterima & Diverifikasi'
                                                    ? 'bg-purple-600 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Verifikasi SPJ ({vStats.spj_masuk})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('Dana Cair')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'Dana Cair'
                                                    ? 'bg-teal-600 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Dana Cair ({vStats.dana_cair ?? 0})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVStatusFilter('Ditolak')}
                                            className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                                vStatusFilter === 'Ditolak'
                                                    ? 'bg-rose-600 text-white shadow-xs font-semibold'
                                                    : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                            }`}
                                        >
                                            Ditolak ({vStats.ditolak ?? 0})
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Queue Items */}
                            {vDocs.data.length === 0 ? (
                                <div className="text-muted-foreground p-12 text-center">
                                    <div className="bg-muted text-muted-foreground mx-auto flex size-10 items-center justify-center rounded-lg border">
                                        <FileCheck className="size-5" />
                                    </div>
                                    <h3 className="text-foreground mt-3 text-sm font-semibold">Antrean Bersih</h3>
                                    <p className="text-muted-foreground mt-1 text-xs">
                                        Tidak ada dokumen yang memerlukan verifikasi pada kriteria filter saat ini.
                                    </p>
                                </div>
                            ) : (
                                <div className="divide-y">
                                    {vDocs.data.map((doc) => (
                                        <div key={doc.id} className="hover:bg-muted/30 p-4 transition-colors">
                                            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                                <div className="min-w-0 flex-1 space-y-1.5">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="text-primary font-mono text-xs font-semibold">{doc.nomor_pengajuan}</span>
                                                        <span className="text-muted-foreground text-xs">•</span>
                                                        <span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-[10px] font-medium">
                                                            {doc.unit_pengusul || doc.user?.unit || doc.jenis_anggaran}
                                                        </span>
                                                        <StatusBadge status={doc.status_terkini} size="sm" />
                                                    </div>

                                                    <h3 className="text-foreground text-sm font-semibold">
                                                        <Link href={`/dokumen-pengajuan/${doc.id}`} className="hover:text-primary transition-colors">
                                                            {doc.nama_kegiatan}
                                                        </Link>
                                                    </h3>

                                                    <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                                                        <div className="flex items-center gap-1.5">
                                                            <UserIcon className="size-3" />
                                                            <span>{doc.user?.name}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5">
                                                            <Building2 className="size-3" />
                                                            <span>{doc.unit_pengusul || doc.user?.unit || '-'}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5">
                                                            <Calendar className="size-3" />
                                                            <span>Pelaksanaan: {formatDate(doc.tgl_pelaksanaan)}</span>
                                                        </div>
                                                        {doc.latest_status_tracking?.posisi_berkas && (
                                                            <div className="text-primary/80 flex items-center gap-1.5">
                                                                <MapPin className="size-3" />
                                                                <span>Posisi: {doc.latest_status_tracking.posisi_berkas}</span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {doc.latest_status_tracking?.catatan && (
                                                        <div className="border-muted bg-muted/30 text-muted-foreground mt-1.5 rounded-md border px-2.5 py-1 text-[11px] italic">
                                                            Catatan: "{doc.latest_status_tracking.catatan}"
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Actions and Amount */}
                                                <div className="flex shrink-0 flex-col items-start gap-2.5 border-t pt-2.5 sm:flex-row lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
                                                    <div className="text-left lg:text-right">
                                                        <span className="text-muted-foreground text-[10px] font-medium tracking-wider uppercase">
                                                            Usulan Anggaran
                                                        </span>
                                                        <p className="text-foreground text-sm font-semibold tabular-nums">
                                                            {formatCurrency(doc.total_usulan)}
                                                        </p>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <ProposalPreviewModal
                                                            document={doc}
                                                            triggerButton={
                                                                <Button size="sm" variant="outline" className="h-7 gap-1 text-xs border-primary/30 text-primary hover:bg-primary/5">
                                                                    <Eye className="size-3" />
                                                                    <span>Lihat Proposal</span>
                                                                </Button>
                                                            }
                                                        />

                                                        {doc.status_terkini === 'Ditolak' ? (
                                                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900">
                                                                <XCircle className="size-3" />
                                                                <span>Ditolak</span>
                                                            </span>
                                                        ) : (
                                                            <StatusUpdateDialog
                                                                document={doc}
                                                                stages={stages}
                                                                triggerButton={
                                                                    <Button
                                                                        size="sm"
                                                                        className={`h-7 gap-1 text-xs shadow-xs ${
                                                                            doc.status_terkini === 'Disetujui, Kegiatan Berjalan'
                                                                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                                                : doc.status_terkini === 'Dana Cair'
                                                                                  ? 'bg-teal-600 hover:bg-teal-700 text-white'
                                                                                  : doc.status_terkini === 'Menunggu SK / Penetapan Institut' && isPimpinan
                                                                                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                                                                    : ''
                                                                        }`}
                                                                    >
                                                                        {doc.status_terkini === 'Menunggu SK / Penetapan Institut' && isPimpinan ? (
                                                                            <ShieldCheck className="size-3" />
                                                                        ) : (
                                                                            <FileCheck className="size-3" />
                                                                        )}
                                                                        <span>
                                                                            {doc.status_terkini === 'Disetujui, Kegiatan Berjalan'
                                                                                ? 'Disetujui'
                                                                                : doc.status_terkini === 'Dana Cair'
                                                                                  ? 'Dana Cair'
                                                                                  : doc.status_terkini === 'Menunggu SK / Penetapan Institut' && isPimpinan
                                                                                    ? 'Putuskan Usulan'
                                                                                    : 'Verifikasi'}
                                                                        </span>
                                                                    </Button>
                                                                }
                                                            />
                                                        )}

                                                        <Button asChild size="sm" variant="outline" className="h-7 gap-1 text-xs">
                                                            <Link href={`/dokumen-pengajuan/${doc.id}`}>
                                                                <span>Detail</span>
                                                                <ArrowUpRight className="size-3" />
                                                            </Link>
                                                        </Button>

                                                        {doc.can_delete && (
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => setDocumentToDelete(doc)}
                                                                className="h-7 w-7 p-0 text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                                                                title="Hapus / Batalkan Pengajuan"
                                                            >
                                                                <Trash2 className="size-3" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Pagination */}
                            {vDocs.links && vDocs.links.length > 3 && (
                                <div className="bg-muted/20 flex items-center justify-between border-t p-3 text-xs">
                                    <span className="text-muted-foreground">
                                        Halaman {vDocs.current_page} dari {vDocs.last_page}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        {vDocs.links.map((link, idx) => (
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
            </div>

            {/* Delete Confirmation Dialog */}
            <Dialog open={Boolean(documentToDelete)} onOpenChange={(open) => !open && setDocumentToDelete(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                            <Trash2 className="size-6" />
                        </div>
                        <DialogTitle className="text-center text-lg font-bold">
                            Hapus Dokumen Pengajuan?
                        </DialogTitle>
                        <DialogDescription className="text-center text-xs text-muted-foreground pt-1.5 space-y-2">
                            <span>
                                Anda akan menghapus pengajuan <strong className="text-foreground">{documentToDelete?.nomor_pengajuan}</strong> (<span className="text-foreground">{documentToDelete?.nama_kegiatan}</span>).
                            </span>
                            <span className="block text-[11px] bg-destructive/10 text-destructive p-2.5 rounded-lg border border-destructive/20 text-left mt-2">
                                <strong>Perhatian:</strong> Dokumen yang berstatus <strong>{documentToDelete?.status_terkini}</strong> dapat dibatalkan atau dihapus oleh pengusul/admin. Seluruh riwayat dan berkas proposal PDF terkait akan dihapus secara permanen.
                            </span>
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isDeleting}
                            onClick={() => setDocumentToDelete(null)}
                            className="text-xs"
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isDeleting}
                            onClick={handleDelete}
                            className="text-xs font-semibold gap-1.5"
                        >
                            {isDeleting ? (
                                <span>Menghapus...</span>
                            ) : (
                                <>
                                    <Trash2 className="size-3.5" />
                                    <span>Ya, Hapus Pengajuan</span>
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
