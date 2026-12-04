import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import { BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowUpRight,
    Building,
    Building2,
    Calendar,
    CheckCircle2,
    Clock,
    DollarSign,
    Download,
    Edit3,
    Eye,
    FileSpreadsheet,
    FileText,
    Filter,
    FlaskConical,
    GraduationCap,
    Info,
    Landmark,
    Layers,
    PieChart,
    Plus,
    PlusCircle,
    RotateCcw,
    Search,
    Settings2,
    SlidersHorizontal,
    Sparkles,
    TrendingUp,
    Wallet,
    X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, XAxis, YAxis } from 'recharts';

interface MonthlyBreakdown {
    bulan: number;
    nama_bulan: string;
    nominal: number;
    count: number;
    is_reimbursement_period: boolean;
    is_talangan_period: boolean;
}

interface UnitReport {
    unit: string;
    plafon_pagu: number;
    total_usulan_nominal: number;
    total_usulan_count: number;
    total_disetujui_nominal: number;
    total_disetujui_count: number;
    total_cair_nominal: number;
    sisa_pagu: number;
    serapan_persen: number;
    status_serapan: string;
    badge_color: 'emerald' | 'amber' | 'rose';
    keterangan?: string | null;
    bulanan: MonthlyBreakdown[];
}

interface MonthlyAggregate {
    bulan: number;
    nama_bulan: string;
    nominal: number;
    count: number;
    keterangan: string;
}

interface OverallSummary {
    total_pagu_fakultas: number;
    total_usulan_fakultas: number;
    total_disetujui_fakultas: number;
    total_cair_fakultas: number;
    sisa_pagu_fakultas: number;
    rata_rata_serapan_persen: number;
}

interface PaguUnitIndexProps {
    unitReports: UnitReport[];
    allUnits: string[];
    monthlyAggregates: MonthlyAggregate[];
    overallSummary: OverallSummary;
    availableYears?: number[];
    filters: {
        year: number;
        unit: string;
    };
    reimbursementNotice: {
        title: string;
        message: string;
    };
    canManagePagu?: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboards', href: '/dashboard' },
    { title: 'Pagu Anggaran Unit', href: '/pagu-unit' },
];

const chartConfig = {
    nominal: {
        label: 'Realisasi Kas',
        color: 'var(--chart-1)',
    },
    talangan: {
        label: 'Talangan Mandiri (Januari)',
        color: '#f59e0b',
    },
    reimburse: {
        label: 'Reimbursement SPJ (Februari)',
        color: '#10b981',
    },
    normal: {
        label: 'Operasional Normal (Maret - Desember)',
        color: '#3b82f6',
    },
} satisfies ChartConfig;

const paguPresets = [
    { label: '35 Jt', value: 35000000 },
    { label: '45 Jt', value: 45000000 },
    { label: '50 Jt', value: 50000000 },
    { label: '55 Jt', value: 55000000 },
    { label: '65 Jt', value: 65000000 },
    { label: '75 Jt', value: 75000000 },
    { label: '85 Jt', value: 85000000 },
    { label: '95 Jt', value: 95000000 },
    { label: '120 Jt', value: 120000000 },
];

export default function PaguUnitIndex({
    unitReports,
    allUnits,
    monthlyAggregates,
    overallSummary,
    availableYears = [2026, 2025, 2024],
    filters,
    reimbursementNotice,
    canManagePagu = false,
}: PaguUnitIndexProps) {
    const { auth } = usePage<{ auth: { user?: { role: string } } }>().props;
    const canCreate = auth?.user?.role !== 'staf_keuangan' && auth?.user?.role !== 'pimpinan';

    const [selectedUnitFilter, setSelectedUnitFilter] = useState(filters.unit || 'all');
    const [selectedDetailUnit, setSelectedDetailUnit] = useState<UnitReport | null>(null);
    const [editPaguTarget, setEditPaguTarget] = useState<UnitReport | null>(null);
    const [tableSearch, setTableSearch] = useState('');

    // Interactive Filters
    type CategoryFilter = 'all' | 'prodi' | 'jurusan' | 'lab' | 'fakultas';
    const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

    type StatusFilter = 'all' | 'aman' | 'waspada' | 'kritis';
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

    type ChartPeriodFilter = 'all' | 's1' | 's2' | 'awal';
    const [chartPeriodFilter, setChartPeriodFilter] = useState<ChartPeriodFilter>('all');

    const getUnitCategory = (unitName: string): 'prodi' | 'jurusan' | 'lab' | 'fakultas' => {
        if (unitName.startsWith('Program Studi')) return 'prodi';
        if (unitName.startsWith('Jurusan')) return 'jurusan';
        if (unitName.startsWith('Laboratorium')) return 'lab';
        return 'fakultas';
    };

    const categoryCounts = useMemo(() => {
        return {
            all: unitReports.length,
            prodi: unitReports.filter((u) => getUnitCategory(u.unit) === 'prodi').length,
            jurusan: unitReports.filter((u) => getUnitCategory(u.unit) === 'jurusan').length,
            lab: unitReports.filter((u) => getUnitCategory(u.unit) === 'lab').length,
            fakultas: unitReports.filter((u) => getUnitCategory(u.unit) === 'fakultas').length,
        };
    }, [unitReports]);

    const statusCounts = useMemo(() => {
        return {
            all: unitReports.length,
            aman: unitReports.filter((u) => u.serapan_persen < 70).length,
            waspada: unitReports.filter((u) => u.serapan_persen >= 70 && u.serapan_persen < 85).length,
            kritis: unitReports.filter((u) => u.serapan_persen >= 85).length,
        };
    }, [unitReports]);

    const hasActiveTableFilters = categoryFilter !== 'all' || statusFilter !== 'all' || tableSearch.trim() !== '';

    const resetTableFilters = () => {
        setCategoryFilter('all');
        setStatusFilter('all');
        setTableSearch('');
    };

    const paguForm = useForm({
        unit: '',
        tahun: filters.year || 2026,
        nominal_pagu: '',
        keterangan: '',
    });

    const filteredUnitReports = useMemo(() => {
        return unitReports.filter((r) => {
            if (categoryFilter !== 'all') {
                const cat = getUnitCategory(r.unit);
                if (cat !== categoryFilter) return false;
            }

            if (statusFilter === 'aman' && r.serapan_persen >= 70) return false;
            if (statusFilter === 'waspada' && (r.serapan_persen < 70 || r.serapan_persen >= 85)) return false;
            if (statusFilter === 'kritis' && r.serapan_persen < 85) return false;

            if (tableSearch.trim()) {
                const q = tableSearch.toLowerCase();
                const matchesName = r.unit.toLowerCase().includes(q);
                const matchesKet = r.keterangan ? r.keterangan.toLowerCase().includes(q) : false;
                if (!matchesName && !matchesKet) return false;
            }

            return true;
        });
    }, [unitReports, categoryFilter, statusFilter, tableSearch]);

    const filteredMonthlyAggregates = useMemo(() => {
        if (chartPeriodFilter === 's1') {
            return monthlyAggregates.filter((m) => m.bulan >= 1 && m.bulan <= 6);
        }
        if (chartPeriodFilter === 's2') {
            return monthlyAggregates.filter((m) => m.bulan >= 7 && m.bulan <= 12);
        }
        if (chartPeriodFilter === 'awal') {
            return monthlyAggregates.filter((m) => m.bulan === 1 || m.bulan === 2);
        }
        return monthlyAggregates;
    }, [monthlyAggregates, chartPeriodFilter]);

    const handleFilterYear = (yr: string) => {
        router.get(
            route('pagu-unit.index'),
            { year: Number(yr), unit: selectedUnitFilter },
            { preserveState: true }
        );
    };

    const formatCurrency = (val: number | string) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(Number(val));
    };

    const sisaPersen =
        overallSummary.total_pagu_fakultas > 0
            ? ((overallSummary.sisa_pagu_fakultas / overallSummary.total_pagu_fakultas) * 100).toFixed(1)
            : '0';

    const cairPersen =
        overallSummary.total_disetujui_fakultas > 0
            ? ((overallSummary.total_cair_fakultas / overallSummary.total_disetujui_fakultas) * 100).toFixed(1)
            : '0';

    // Find peak expenditure month
    const peakMonth = useMemo(() => {
        if (!monthlyAggregates || monthlyAggregates.length === 0) return null;
        return [...monthlyAggregates].sort((a, b) => b.nominal - a.nominal)[0];
    }, [monthlyAggregates]);

    const handleFilterUnit = (unit: string) => {
        setSelectedUnitFilter(unit);
        router.get(route('pagu-unit.index'), { unit, year: filters.year }, { preserveState: true });
    };

    const openEditPaguDialog = (report?: UnitReport) => {
        if (!canManagePagu) return;
        const targetUnit = report?.unit || (allUnits.length > 0 ? allUnits[0] : 'Program Studi Sistem Informasi');
        const currentNominal = report?.plafon_pagu ? String(report.plafon_pagu) : '50000000';
        setEditPaguTarget(
            report || ({
                unit: targetUnit,
                plafon_pagu: Number(currentNominal),
                total_usulan_nominal: 0,
                total_usulan_count: 0,
                total_disetujui_nominal: 0,
                total_disetujui_count: 0,
                total_cair_nominal: 0,
                sisa_pagu: Number(currentNominal),
                serapan_persen: 0,
                status_serapan: 'Aman',
                badge_color: 'emerald',
                bulanan: [],
            } as UnitReport)
        );
        paguForm.setData({
            unit: targetUnit,
            tahun: filters.year || 2026,
            nominal_pagu: currentNominal,
            keterangan: report?.keterangan || '',
        });
    };

    const handlePaguFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        paguForm.post(route('pagu-unit.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setEditPaguTarget(null);
            },
        });
    };

    const exportPaguCsv = () => {
        if (!filteredUnitReports || filteredUnitReports.length === 0) return;
        const headers = [
            'No',
            'Unit / Program Studi',
            'Plafon Pagu (Rp)',
            'Total Usulan Masuk (Rp)',
            'Jumlah Usulan',
            'Total Disetujui (Rp)',
            'Jumlah Kegiatan',
            'Sisa Saldo Pagu (Rp)',
            'Persentase Serapan (%)',
            'Status Plafon',
        ];
        const rows = filteredUnitReports.map((u, i) => [
            i + 1,
            `"${u.unit}"`,
            u.plafon_pagu,
            u.total_usulan_nominal,
            u.total_usulan_count,
            u.total_disetujui_nominal,
            u.total_disetujui_count,
            u.sisa_pagu,
            u.serapan_persen,
            `"${u.status_serapan}"`,
        ]);
        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `rekap_pagu_anggaran_fsti_${filters.year}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Transparansi Pagu & Pengeluaran Anggaran Unit - SAK ITK" />

            <div className="@container/main mx-auto flex w-full max-w-7xl flex-col gap-5 p-4 md:gap-6 md:p-6">
                {/* 1. Header (Consistent with next-shadcn-admin-dashboard) */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-foreground text-xl font-bold tracking-tight md:text-2xl">
                                Pengeluaran & Transparansi Pagu Unit
                            </h1>
                            <Badge variant="outline" className="text-primary border-primary/25 bg-primary/5 text-xs font-semibold">
                                TA {filters.year} &bull; FSTI ITK
                            </Badge>
                        </div>
                        <p className="text-muted-foreground text-xs md:text-sm">
                            Distribusi alokasi pagu per program studi, batas pemakaian kas fakultas, dan visualisasi rincian serapan per bulan.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
                        {/* 1. Filter Tahun Anggaran (TA) */}
                        <Select value={String(filters.year)} onValueChange={handleFilterYear}>
                            <SelectTrigger className="h-9 text-xs w-full sm:w-[130px] bg-card shadow-2xs font-semibold">
                                <Calendar className="size-3.5 text-primary mr-1.5 shrink-0" />
                                <SelectValue placeholder="Pilih Tahun" />
                            </SelectTrigger>
                            <SelectContent>
                                {availableYears.map((yr) => (
                                    <SelectItem key={yr} value={String(yr)} className="text-xs font-medium">
                                        TA {yr}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {/* 2. Dropdown Filter Unit */}
                        <Select value={selectedUnitFilter} onValueChange={handleFilterUnit}>
                            <SelectTrigger className="h-9 text-xs w-full sm:w-[220px] bg-card shadow-2xs">
                                <Building2 className="size-3.5 text-muted-foreground mr-1.5 shrink-0" />
                                <SelectValue placeholder="Pilih Unit / Program Studi" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all" className="text-xs">
                                    Semua Unit / Program Studi
                                </SelectItem>
                                {allUnits.map((u) => (
                                    <SelectItem key={u} value={u} className="text-xs">
                                        {u}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            {canManagePagu && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => openEditPaguDialog()}
                                    className="h-9 gap-1.5 text-xs shadow-xs flex-1 sm:flex-initial"
                                >
                                    <Settings2 className="size-3.5" />
                                    <span>Atur Plafon Pagu</span>
                                </Button>
                            )}

                            {canCreate && (
                                <Button
                                    asChild
                                    variant={canManagePagu ? 'outline' : 'default'}
                                    size="sm"
                                    className="h-9 gap-1.5 text-xs shadow-2xs flex-1 sm:flex-initial"
                                >
                                    <Link href="/dokumen-pengajuan/create">
                                        <Plus className="size-3.5" />
                                        <span>Ajukan Usulan</span>
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>
                </div>

                {/* 2. Sleek Notice Banner: Reimbursement Scheme Kas Awal Tahun */}
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-200 shadow-2xs">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-start gap-3">
                            <div className="size-9 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                                <AlertCircle className="size-4.5" />
                            </div>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-sm font-bold text-amber-950 dark:text-amber-100">
                                        {reimbursementNotice.title}
                                    </h2>
                                    <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                        Info Kas Awal Tahun
                                    </Badge>
                                </div>
                                <p className="text-xs text-amber-900/80 dark:text-amber-300/80 leading-relaxed max-w-4xl">
                                    {reimbursementNotice.message}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pl-12 lg:pl-0 shrink-0">
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-200">
                                <span className="size-2 rounded-full bg-amber-500" />
                                <strong>Bulan 1 (Jan):</strong> Talangan Mandiri
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                                <span className="size-2 rounded-full bg-emerald-500" />
                                <strong>Bulan 2 (Feb):</strong> Reimbursement SPJ
                            </span>
                        </div>
                    </div>
                </div>

                {/* 3. SectionCards (4 Spacious KPI Cards exactly like next-shadcn-admin-dashboard) */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs dark:*:data-[slot=card]:bg-card">
                    {/* Card 1: Plafon Pagu Fakultas */}
                    <Card className="hover:border-border transition-colors">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription className="text-xs font-medium">Plafon Pagu Fakultas</CardDescription>
                            <Badge variant="outline" className="text-[10px] font-semibold text-muted-foreground">
                                {allUnits.length} Unit & Prodi
                            </Badge>
                        </CardHeader>
                        <CardContent className="space-y-1">
                            <div className="text-2xl font-bold tracking-tight font-mono text-foreground">
                                {formatCurrency(overallSummary.total_pagu_fakultas)}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Alokasi DIPA FSTI ITK Tahun Anggaran {filters.year}
                            </p>
                        </CardContent>
                        <CardFooter className="pt-0 text-[11px] text-muted-foreground flex items-center justify-between border-t border-border/50 mt-2 py-2">
                            <span>Status Rekening Pagu:</span>
                            <span className="font-semibold text-foreground">Aktif & Terbuka</span>
                        </CardFooter>
                    </Card>

                    {/* Card 2: Anggaran Disetujui (Kegiatan) */}
                    <Card className="hover:border-border transition-colors">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription className="text-xs font-medium">Disetujui & Berjalan</CardDescription>
                            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-semibold">
                                <TrendingUp className="size-3 mr-1" />
                                {overallSummary.rata_rata_serapan_persen}% Serapan
                            </Badge>
                        </CardHeader>
                        <CardContent className="space-y-1">
                            <div className="text-2xl font-bold tracking-tight font-mono text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(overallSummary.total_disetujui_fakultas)}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                                Dari total usulan masuk: <strong className="text-foreground">{formatCurrency(overallSummary.total_usulan_fakultas)}</strong>
                            </p>
                        </CardContent>
                        <CardFooter className="pt-0 text-[11px] text-muted-foreground flex items-center justify-between border-t border-border/50 mt-2 py-2">
                            <span>Kegiatan Disetujui:</span>
                            <span className="font-semibold text-foreground font-mono">
                                {unitReports.reduce((acc, u) => acc + u.total_disetujui_count, 0)} kegiatan
                            </span>
                        </CardFooter>
                    </Card>

                    {/* Card 3: Realisasi Cair (SAKTI) */}
                    <Card className="hover:border-border transition-colors">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription className="text-xs font-medium">Realisasi SAKTI (Cair)</CardDescription>
                            <Badge variant="outline" className="border-teal-500/25 bg-teal-500/10 text-teal-600 dark:text-teal-400 text-[10px] font-semibold">
                                <Sparkles className="size-3 mr-1" />
                                SP2D Selesai
                            </Badge>
                        </CardHeader>
                        <CardContent className="space-y-1">
                            <div className="text-2xl font-bold tracking-tight font-mono text-teal-600 dark:text-teal-400">
                                {formatCurrency(overallSummary.total_cair_fakultas)}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {cairPersen}% dari komitmen disetujui
                            </p>
                        </CardContent>
                        <CardFooter className="pt-0 text-[11px] text-muted-foreground flex items-center justify-between border-t border-border/50 mt-2 py-2">
                            <span>Modul Pembayaran:</span>
                            <span className="font-semibold text-foreground">SAKTI Kemenkeu</span>
                        </CardFooter>
                    </Card>

                    {/* Card 4: Sisa Saldo Pagu Tersedia */}
                    <Card className="hover:border-border transition-colors">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardDescription className="text-xs font-medium">Sisa Saldo Pagu</CardDescription>
                            <Badge variant="outline" className="border-indigo-500/25 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-semibold">
                                <DollarSign className="size-3 mr-0.5" />
                                {sisaPersen}% Tersedia
                            </Badge>
                        </CardHeader>
                        <CardContent className="space-y-1">
                            <div className="text-2xl font-bold tracking-tight font-mono text-indigo-600 dark:text-indigo-400">
                                {formatCurrency(overallSummary.sisa_pagu_fakultas)}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Siap dialokasikan untuk kegiatan prodi baru
                            </p>
                        </CardContent>
                        <CardFooter className="pt-0 text-[11px] text-muted-foreground flex items-center justify-between border-t border-border/50 mt-2 py-2">
                            <span>Ketahanan Anggaran:</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">Pagu Aman</span>
                        </CardFooter>
                    </Card>
                </div>

                {/* 4. Chart Section: Monthly Cash Flow Overview (Recharts & Shadcn BarChart) */}
                <Card className="shadow-xs overflow-hidden">
                    <CardHeader className="flex flex-col gap-3 border-b pb-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <CardTitle className="text-base font-bold flex items-center gap-2">
                                        <Calendar className="size-4 text-primary" />
                                        <span>Distribusi & Grafik Realisasi Anggaran Bulanan</span>
                                    </CardTitle>
                                </div>
                                <CardDescription className="text-xs">
                                    Visualisasi tren pemakaian dan daya serap kas per bulan dari awal tahun s.d. akhir tahun {filters.year}
                                </CardDescription>
                            </div>

                            {/* Chart Legend Pills */}
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20">
                                    <span className="size-2 rounded-full bg-amber-500" />
                                    Bulan 1: Talangan
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20">
                                    <span className="size-2 rounded-full bg-emerald-500" />
                                    Bulan 2: Reimbursement
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium bg-primary/10 text-primary border-primary/20">
                                    <span className="size-2 rounded-full bg-primary" />
                                    Bulan 3-12: Normal
                                </span>
                            </div>
                        </div>

                        {/* Chart Period Filters */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/40">
                            <span className="text-[11px] font-semibold text-muted-foreground mr-1 flex items-center gap-1">
                                <SlidersHorizontal className="size-3" />
                                Filter Periode Grafik:
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                variant={chartPeriodFilter === 'all' ? 'default' : 'outline'}
                                onClick={() => setChartPeriodFilter('all')}
                                className="h-7 px-2.5 text-[11px] rounded-lg shadow-none"
                            >
                                1 Tahun Penuh (12 Bulan)
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={chartPeriodFilter === 's1' ? 'default' : 'outline'}
                                onClick={() => setChartPeriodFilter('s1')}
                                className="h-7 px-2.5 text-[11px] rounded-lg shadow-none"
                            >
                                Semester 1 (Jan - Jun)
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={chartPeriodFilter === 's2' ? 'default' : 'outline'}
                                onClick={() => setChartPeriodFilter('s2')}
                                className="h-7 px-2.5 text-[11px] rounded-lg shadow-none"
                            >
                                Semester 2 (Jul - Des)
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={chartPeriodFilter === 'awal' ? 'default' : 'outline'}
                                onClick={() => setChartPeriodFilter('awal')}
                                className={`h-7 px-2.5 text-[11px] rounded-lg shadow-none ${
                                    chartPeriodFilter === 'awal'
                                        ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                        : 'text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/10'
                                }`}
                            >
                                Fase Kas Awal (Jan - Feb)
                            </Button>
                        </div>
                    </CardHeader>

                    <CardContent className="pt-4 space-y-4">
                        {/* Summary Metrics Bar with Vertical Separators (like next-shadcn-admin-dashboard CashFlowOverview) */}
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-lg bg-muted/40 p-3 text-xs border border-border/50">
                            <div className="flex flex-1 items-center justify-center sm:justify-start gap-2.5 w-full">
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                    <TrendingUp className="size-4" />
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">Total Disetujui</p>
                                    <p className="font-bold font-mono text-sm text-foreground">
                                        {formatCurrency(overallSummary.total_disetujui_fakultas)}{' '}
                                        <span className="text-xs font-normal text-muted-foreground">({overallSummary.rata_rata_serapan_persen}%)</span>
                                    </p>
                                </div>
                            </div>

                            <Separator orientation="vertical" className="hidden sm:block h-8" />

                            <div className="flex flex-1 items-center justify-center sm:justify-start gap-2.5 w-full">
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
                                    <Sparkles className="size-4" />
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">Realisasi SAKTI Cair</p>
                                    <p className="font-bold font-mono text-sm text-foreground">
                                        {formatCurrency(overallSummary.total_cair_fakultas)}{' '}
                                        <span className="text-xs font-normal text-muted-foreground">({cairPersen}%)</span>
                                    </p>
                                </div>
                            </div>

                            <Separator orientation="vertical" className="hidden sm:block h-8" />

                            <div className="flex flex-1 items-center justify-center sm:justify-start gap-2.5 w-full">
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                                    <Calendar className="size-4" />
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">Puncak Penyerapan</p>
                                    <p className="font-bold font-mono text-sm text-foreground">
                                        {peakMonth ? `${peakMonth.nama_bulan} (${formatCurrency(peakMonth.nominal)})` : '-'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Interactive Recharts Bar Chart */}
                        <ChartContainer config={chartConfig} className="aspect-auto h-64 sm:h-72 w-full">
                            <BarChart data={filteredMonthlyAggregates} margin={{ top: 20, right: 12, left: 12, bottom: 0 }}>
                                <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.25} />
                                <XAxis
                                    dataKey="nama_bulan"
                                    tickLine={false}
                                    axisLine={false}
                                    tickMargin={10}
                                    tickFormatter={(value) => value.substring(0, 3)}
                                    className="text-xs font-medium text-muted-foreground"
                                />
                                <YAxis
                                    tickLine={false}
                                    axisLine={false}
                                    tickMargin={8}
                                    tickFormatter={(val) => {
                                        if (val >= 1000000000) return `${(val / 1000000000).toFixed(1)}M`;
                                        if (val >= 1000000) return `${(val / 1000000).toFixed(0)}jt`;
                                        if (val >= 1000) return `${(val / 1000).toFixed(0)}rb`;
                                        return `${val}`;
                                    }}
                                    className="text-xs font-mono text-muted-foreground"
                                />
                                <ChartTooltip
                                    cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                                    content={({ active, payload }) => {
                                        if (!active || !payload?.length) return null;
                                        const data = payload[0].payload as MonthlyAggregate;
                                        const isTalangan = data.bulan === 1;
                                        const isReimburse = data.bulan === 2;
                                        return (
                                            <div className="rounded-xl border bg-popover/95 p-3 text-xs shadow-xl ring-1 ring-border backdrop-blur-md min-w-[210px] space-y-1.5">
                                                <div className="flex items-center justify-between border-b pb-1.5 font-medium">
                                                    <span className="font-bold text-foreground">
                                                        {data.bulan}. {data.nama_bulan}
                                                    </span>
                                                    {isTalangan ? (
                                                        <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                                            Talangan
                                                        </span>
                                                    ) : isReimburse ? (
                                                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                            Reimburse
                                                        </span>
                                                    ) : (
                                                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                                                            Normal
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="space-y-0.5">
                                                    <div className="text-[11px] text-muted-foreground">Realisasi Anggaran:</div>
                                                    <div className="font-mono text-base font-bold text-foreground">
                                                        {formatCurrency(data.nominal)}
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t">
                                                    <span>{data.count} Kegiatan</span>
                                                    <span className="italic">{data.keterangan}</span>
                                                </div>
                                            </div>
                                        );
                                    }}
                                />
                                <Bar dataKey="nominal" radius={[6, 6, 0, 0]} maxBarSize={48}>
                                    {filteredMonthlyAggregates.map((entry, index) => {
                                        let fill = '#3b82f6';
                                        if (entry.bulan === 1) fill = '#f59e0b';
                                        else if (entry.bulan === 2) fill = '#10b981';
                                        else if (entry.nominal === 0) fill = 'hsl(var(--muted))';
                                        return <Cell key={`cell-${index}`} fill={fill} opacity={entry.nominal === 0 ? 0.35 : 1} />;
                                    })}
                                </Bar>
                            </BarChart>
                        </ChartContainer>

                        {/* Clean Compact 12-Month Mini Cards Strip */}
                        <div className="pt-2 border-t">
                            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground pb-2.5">
                                <span>
                                    {chartPeriodFilter === 'all'
                                        ? `Rincian Bulanan 12 Bulan (Awal s.d. Akhir Tahun ${filters.year})`
                                        : chartPeriodFilter === 's1'
                                          ? `Rincian Semester 1 (Januari s.d. Juni ${filters.year})`
                                          : chartPeriodFilter === 's2'
                                            ? `Rincian Semester 2 (Juli s.d. Desember ${filters.year})`
                                            : `Rincian Fase Kas Awal (Januari - Februari ${filters.year})`}
                                </span>
                                <span className="text-[11px]">Arahkan kursor pada bar chart untuk melihat nominal riil</span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                                {filteredMonthlyAggregates.map((item) => {
                                    const isReimburse = item.bulan === 2;
                                    const isTalangan = item.bulan === 1;
                                    const hasData = item.nominal > 0;

                                    return (
                                        <div
                                            key={item.bulan}
                                            className={`rounded-lg border p-2.5 space-y-1 transition-all ${
                                                isTalangan
                                                    ? 'bg-amber-500/5 border-amber-500/25 hover:border-amber-500/40'
                                                    : isReimburse
                                                      ? 'bg-emerald-500/5 border-emerald-500/25 hover:border-emerald-500/40'
                                                      : hasData
                                                        ? 'bg-card border-border/80 hover:border-primary/40'
                                                        : 'bg-muted/15 border-border/40 opacity-70'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold text-foreground text-[11px]">
                                                    {item.bulan}. {item.nama_bulan}
                                                </span>
                                                {isTalangan && (
                                                    <span className="text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 px-1 rounded">
                                                        Talangan
                                                    </span>
                                                )}
                                                {isReimburse && (
                                                    <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-1 rounded">
                                                        Reimburse
                                                    </span>
                                                )}
                                            </div>
                                            <div className="font-mono text-xs font-bold text-foreground tabular-nums">
                                                {formatCurrency(item.nominal)}
                                            </div>
                                            <p className="text-[10px] text-muted-foreground truncate">
                                                {item.count} kegiatan &bull; {item.keterangan}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* 5. Transparansi Pembagian Jatah Pagu Table (Card Wrapper matching next-shadcn-admin-dashboard) */}
                <Card className="shadow-xs overflow-hidden">
                    <CardHeader className="space-y-3.5 border-b pb-4">
                        {/* Row 1: Title and Actions */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="space-y-1">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <Building2 className="size-4 text-primary" />
                                    <span>Transparansi Pembagian Jatah Pagu & Realisasi per Program Studi</span>
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Akun prodi, plafon batas pemakaian, alokasi yang disetujui, dan persentase serapan anggaran
                                </CardDescription>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <Button variant="outline" size="sm" onClick={exportPaguCsv} className="h-8 gap-1.5 text-xs shadow-2xs">
                                    <Download className="size-3.5" />
                                    <span>Unduh CSV</span>
                                </Button>

                                {canManagePagu && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => openEditPaguDialog()}
                                        className="h-8 gap-1.5 text-xs shadow-2xs"
                                    >
                                        <PlusCircle className="size-3.5" />
                                        <span>Isi / Ubah Plafon</span>
                                    </Button>
                                )}

                                <Badge variant="secondary" className="h-8 px-2.5 font-mono text-[11px]">
                                    {filteredUnitReports.length} dari {unitReports.length} Unit
                                </Badge>
                            </div>
                        </div>

                        {/* Row 2: Category Filter Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/40">
                            <span className="text-[11px] font-semibold text-muted-foreground mr-1 flex items-center gap-1">
                                <Layers className="size-3" />
                                Kategori Unit:
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                variant={categoryFilter === 'all' ? 'default' : 'outline'}
                                onClick={() => setCategoryFilter('all')}
                                className="h-7 px-2.5 text-xs rounded-lg shadow-none gap-1.5"
                            >
                                <span>Semua Kategori</span>
                                <span className={`text-[10px] rounded-full px-1.5 py-0.2 font-mono ${
                                    categoryFilter === 'all' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                                }`}>
                                    {categoryCounts.all}
                                </span>
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={categoryFilter === 'prodi' ? 'default' : 'outline'}
                                onClick={() => setCategoryFilter('prodi')}
                                className="h-7 px-2.5 text-xs rounded-lg shadow-none gap-1.5"
                            >
                                <GraduationCap className="size-3.5" />
                                <span>Program Studi</span>
                                <span className={`text-[10px] rounded-full px-1.5 py-0.2 font-mono ${
                                    categoryFilter === 'prodi' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                                }`}>
                                    {categoryCounts.prodi}
                                </span>
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={categoryFilter === 'jurusan' ? 'default' : 'outline'}
                                onClick={() => setCategoryFilter('jurusan')}
                                className="h-7 px-2.5 text-xs rounded-lg shadow-none gap-1.5"
                            >
                                <Landmark className="size-3.5" />
                                <span>Jurusan</span>
                                <span className={`text-[10px] rounded-full px-1.5 py-0.2 font-mono ${
                                    categoryFilter === 'jurusan' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                                }`}>
                                    {categoryCounts.jurusan}
                                </span>
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={categoryFilter === 'lab' ? 'default' : 'outline'}
                                onClick={() => setCategoryFilter('lab')}
                                className="h-7 px-2.5 text-xs rounded-lg shadow-none gap-1.5"
                            >
                                <FlaskConical className="size-3.5" />
                                <span>Laboratorium</span>
                                <span className={`text-[10px] rounded-full px-1.5 py-0.2 font-mono ${
                                    categoryFilter === 'lab' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                                }`}>
                                    {categoryCounts.lab}
                                </span>
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={categoryFilter === 'fakultas' ? 'default' : 'outline'}
                                onClick={() => setCategoryFilter('fakultas')}
                                className="h-7 px-2.5 text-xs rounded-lg shadow-none gap-1.5"
                            >
                                <Building className="size-3.5" />
                                <span>Fakultas & Unit</span>
                                <span className={`text-[10px] rounded-full px-1.5 py-0.2 font-mono ${
                                    categoryFilter === 'fakultas' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                                }`}>
                                    {categoryCounts.fakultas}
                                </span>
                            </Button>
                        </div>

                        {/* Row 3: Status Serapan Filters & Search Bar */}
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-semibold text-muted-foreground mr-1 flex items-center gap-1">
                                    <Filter className="size-3" />
                                    Status Serapan:
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={statusFilter === 'all' ? 'default' : 'outline'}
                                    onClick={() => setStatusFilter('all')}
                                    className="h-7 px-2.5 text-xs rounded-lg shadow-none"
                                >
                                    Semua ({statusCounts.all})
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={statusFilter === 'aman' ? 'default' : 'outline'}
                                    onClick={() => setStatusFilter('aman')}
                                    className={`h-7 px-2.5 text-xs rounded-lg shadow-none gap-1.5 ${
                                        statusFilter === 'aman'
                                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                            : 'border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10'
                                    }`}
                                >
                                    <span className="size-1.5 rounded-full bg-emerald-500" />
                                    <span>Pagu Aman (&lt; 70%)</span>
                                    <span className="font-mono text-[10px]">({statusCounts.aman})</span>
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={statusFilter === 'waspada' ? 'default' : 'outline'}
                                    onClick={() => setStatusFilter('waspada')}
                                    className={`h-7 px-2.5 text-xs rounded-lg shadow-none gap-1.5 ${
                                        statusFilter === 'waspada'
                                            ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                            : 'border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10'
                                    }`}
                                >
                                    <span className="size-1.5 rounded-full bg-amber-500" />
                                    <span>Waspada (70% - 84%)</span>
                                    <span className="font-mono text-[10px]">({statusCounts.waspada})</span>
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={statusFilter === 'kritis' ? 'default' : 'outline'}
                                    onClick={() => setStatusFilter('kritis')}
                                    className={`h-7 px-2.5 text-xs rounded-lg shadow-none gap-1.5 ${
                                        statusFilter === 'kritis'
                                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                            : 'border-rose-500/30 text-rose-700 dark:text-rose-400 hover:bg-rose-500/10'
                                    }`}
                                >
                                    <span className="size-1.5 rounded-full bg-rose-500" />
                                    <span>Mendekati / Limit (&ge; 85%)</span>
                                    <span className="font-mono text-[10px]">({statusCounts.kritis})</span>
                                </Button>
                            </div>

                            <div className="flex items-center gap-2">
                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground pointer-events-none" />
                                    <Input
                                        type="text"
                                        placeholder="Cari prodi, lab, atau unit..."
                                        value={tableSearch}
                                        onChange={(e) => setTableSearch(e.target.value)}
                                        className="h-8 pl-8 pr-7 text-xs bg-background shadow-2xs"
                                    />
                                    {tableSearch && (
                                        <button
                                            type="button"
                                            onClick={() => setTableSearch('')}
                                            className="absolute right-2 top-2.5 text-muted-foreground hover:text-foreground"
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    )}
                                </div>

                                {hasActiveTableFilters && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={resetTableFilters}
                                        className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1 px-2 shrink-0"
                                    >
                                        <RotateCcw className="size-3" />
                                        <span>Reset</span>
                                    </Button>
                                )}
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent className="p-0">
                        <Table showScrollHint={false} className="w-full text-xs">
                            <TableHeader className="bg-muted/40">
                                <TableRow>
                                    <TableHead className="w-10 text-center font-bold">#</TableHead>
                                    <TableHead className="font-bold min-w-[220px]">Program Studi / Unit Pengusul</TableHead>
                                    <TableHead className="text-right font-bold w-[140px]">Plafon Pagu (Rp)</TableHead>
                                    <TableHead className="text-right font-bold w-[160px]">Alokasi Disetujui</TableHead>
                                    <TableHead className="text-right font-bold w-[140px]">Sisa Saldo Pagu</TableHead>
                                    <TableHead className="w-[170px] text-center font-bold">Serapan Pagu</TableHead>
                                    <TableHead className="w-[130px] text-center font-bold">Status Plafon</TableHead>
                                    <TableHead className="w-[130px] text-center font-bold">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredUnitReports.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                                            <div className="flex flex-col items-center justify-center gap-2">
                                                <Filter className="size-8 text-muted-foreground/40" />
                                                <p className="font-semibold text-foreground text-sm">Tidak ada unit yang sesuai filter</p>
                                                <p className="text-xs text-muted-foreground max-w-sm">
                                                    Tidak ditemukan unit atau program studi dengan kriteria filter aktif saat ini.
                                                </p>
                                                {hasActiveTableFilters && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={resetTableFilters}
                                                        className="mt-2 h-7 text-xs gap-1"
                                                    >
                                                        <RotateCcw className="size-3" />
                                                        <span>Reset Filter</span>
                                                    </Button>
                                                )}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredUnitReports.map((report, idx) => {
                                        return (
                                            <TableRow key={report.unit} className="hover:bg-muted/30 transition-colors">
                                                <TableCell className="text-center font-mono text-muted-foreground text-xs">
                                                    {idx + 1}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-semibold text-foreground text-xs flex items-center gap-1.5">
                                                        <Building2 className="size-3.5 text-primary shrink-0" />
                                                        <span>{report.unit}</span>
                                                    </div>
                                                    <div className="text-[10px] text-muted-foreground mt-0.5 pl-5">
                                                        {report.total_usulan_count} usulan diajukan &bull; {report.total_disetujui_count} kegiatan disetujui
                                                        {report.keterangan && (
                                                            <span className="italic ml-1 text-primary/80">({report.keterangan})</span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-right font-mono font-bold text-foreground">
                                                    {canManagePagu ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditPaguDialog(report)}
                                                            className="group inline-flex items-center justify-end gap-1 hover:text-primary transition-colors cursor-pointer"
                                                            title="Klik untuk mengubah plafon pagu unit ini"
                                                        >
                                                            <span>{formatCurrency(report.plafon_pagu)}</span>
                                                            <Edit3 className="size-3 opacity-0 group-hover:opacity-100 text-primary transition-opacity" />
                                                        </button>
                                                    ) : (
                                                        formatCurrency(report.plafon_pagu)
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right font-mono">
                                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 block">
                                                        {formatCurrency(report.total_disetujui_nominal)}
                                                    </span>
                                                    <span className="text-[10px] text-muted-foreground block">
                                                        Usulan: {formatCurrency(report.total_usulan_nominal)}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                                    {formatCurrency(report.sisa_pagu)}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex items-center justify-center gap-2.5">
                                                        <div className="h-2 w-20 bg-muted rounded-full overflow-hidden shrink-0">
                                                            <div
                                                                className={`h-full rounded-full transition-all ${
                                                                    report.badge_color === 'rose'
                                                                        ? 'bg-rose-500'
                                                                        : report.badge_color === 'amber'
                                                                          ? 'bg-amber-500'
                                                                          : 'bg-emerald-500'
                                                                }`}
                                                                style={{ width: `${Math.min(100, report.serapan_persen)}%` }}
                                                            />
                                                        </div>
                                                        <span className="font-mono text-xs font-bold tabular-nums min-w-[42px] text-right">
                                                            {report.serapan_persen}%
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    <Badge
                                                        variant="outline"
                                                        className={`text-[10px] font-semibold whitespace-nowrap ${
                                                            report.badge_color === 'rose'
                                                                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25'
                                                                : report.badge_color === 'amber'
                                                                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
                                                                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                                                        }`}
                                                    >
                                                        {report.status_serapan}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    <div className="flex items-center justify-center gap-1">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => setSelectedDetailUnit(report)}
                                                            className="h-7 text-xs px-2 text-primary hover:bg-primary/10 gap-1 font-medium"
                                                        >
                                                            <Eye className="size-3" />
                                                            <span>Rincian</span>
                                                        </Button>
                                                        {canManagePagu && (
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => openEditPaguDialog(report)}
                                                                className="h-7 text-xs px-2 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 gap-1 font-medium"
                                                                title="Ubah Plafon Pagu Unit Ini"
                                                            >
                                                                <Edit3 className="size-3" />
                                                                <span>Atur</span>
                                                            </Button>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {/* 6. Shadcn Dialog: Rincian Bulanan Unit */}
                <Dialog open={Boolean(selectedDetailUnit)} onOpenChange={(open) => !open && setSelectedDetailUnit(null)}>
                    <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                            <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
                                Rincian Serapan Pagu Per Bulan
                            </span>
                            <DialogTitle className="text-base font-bold text-foreground">
                                {selectedDetailUnit?.unit}
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Plafon:{' '}
                                <strong className="text-foreground">
                                    {selectedDetailUnit ? formatCurrency(selectedDetailUnit.plafon_pagu) : '-'}
                                </strong>{' '}
                                &bull; Total Disetujui:{' '}
                                <strong className="text-emerald-600 dark:text-emerald-400">
                                    {selectedDetailUnit ? formatCurrency(selectedDetailUnit.total_disetujui_nominal) : '-'}
                                </strong>{' '}
                                ({selectedDetailUnit?.serapan_persen}%)
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-3 pt-2">
                            <h4 className="text-xs font-bold text-foreground">Jadwal Pengeluaran 12 Bulan (Januari s.d. Desember {filters.year}):</h4>
                            <div className="divide-y rounded-xl border">
                                {selectedDetailUnit?.bulanan.map((m) => (
                                    <div
                                        key={m.bulan}
                                        className={`flex items-center justify-between p-2.5 text-xs ${
                                            m.is_talangan_period
                                                ? 'bg-amber-500/5'
                                                : m.is_reimbursement_period
                                                  ? 'bg-emerald-500/5'
                                                  : ''
                                        }`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-muted-foreground w-6 text-center">{m.bulan}.</span>
                                            <span className="font-medium text-foreground">{m.nama_bulan}</span>
                                            {m.is_talangan_period && (
                                                <Badge variant="outline" className="text-[9px] border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                                                    Talangan Awal Tahun
                                                </Badge>
                                            )}
                                            {m.is_reimbursement_period && (
                                                <Badge variant="outline" className="text-[9px] border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                                    Jadwal Reimburse
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="text-right">
                                            <span className="font-mono font-bold text-foreground">
                                                {formatCurrency(m.nominal)}
                                            </span>
                                            <span className="text-[10px] text-muted-foreground block">
                                                {m.count} Usulan Kegiatan
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button size="sm" onClick={() => setSelectedDetailUnit(null)} className="h-8 text-xs shadow-xs">
                                Tutup
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* 7. Shadcn Dialog: Atur / Isi Plafon Pagu Anggaran Unit */}
                <Dialog open={canManagePagu && Boolean(editPaguTarget)} onOpenChange={(open) => !open && setEditPaguTarget(null)}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="text-base font-bold flex items-center gap-2">
                                <Wallet className="size-4 text-primary" />
                                <span>Atur Plafon Pagu Anggaran Unit</span>
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Tentukan batas plafon pagu anggaran resmi (alokasi DIPA) untuk program studi atau unit kerja di FSTI ITK.
                            </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handlePaguFormSubmit} className="space-y-4 pt-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="unit" className="text-xs font-medium">
                                    Unit / Program Studi <span className="text-destructive">*</span>
                                </Label>
                                <Select
                                    value={paguForm.data.unit}
                                    onValueChange={(val) => {
                                        paguForm.setData('unit', val);
                                        const found = unitReports.find((u) => u.unit === val);
                                        if (found) {
                                            paguForm.setData('nominal_pagu', String(found.plafon_pagu));
                                        }
                                    }}
                                >
                                    <SelectTrigger id="unit" className="h-8 text-xs w-full bg-background">
                                        <SelectValue placeholder="Pilih unit / program studi" />
                                    </SelectTrigger>
                                    <SelectContent className="max-h-60">
                                        {allUnits.map((u) => (
                                            <SelectItem key={u} value={u} className="text-xs">
                                                {u}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="tahun" className="text-xs font-medium">
                                    Tahun Anggaran
                                </Label>
                                <Input
                                    id="tahun"
                                    type="number"
                                    value={paguForm.data.tahun}
                                    onChange={(e) => paguForm.setData('tahun', Number(e.target.value))}
                                    className="h-8 text-xs font-mono"
                                    required
                                />
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="nominal_pagu" className="text-xs font-medium">
                                        Batas Plafon Pagu (Rp) <span className="text-destructive">*</span>
                                    </Label>
                                    {paguForm.data.nominal_pagu && (
                                        <span className="font-mono text-[11px] font-bold text-primary">
                                            {formatCurrency(paguForm.data.nominal_pagu)}
                                        </span>
                                    )}
                                </div>
                                <Input
                                    id="nominal_pagu"
                                    type="number"
                                    min="0"
                                    step="1000000"
                                    value={paguForm.data.nominal_pagu}
                                    onChange={(e) => paguForm.setData('nominal_pagu', e.target.value)}
                                    placeholder="Contoh: 85000000"
                                    className="h-8 text-xs font-mono"
                                    required
                                />

                                {/* Quick Presets */}
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                    <span className="text-[10px] text-muted-foreground mr-0.5">Pilihan Cepat:</span>
                                    {paguPresets.map((p) => (
                                        <button
                                            key={p.label}
                                            type="button"
                                            onClick={() => paguForm.setData('nominal_pagu', String(p.value))}
                                            className="rounded border border-border/80 px-1.5 py-0.5 text-[10px] font-mono hover:bg-primary/10 hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
                                        >
                                            {p.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="keterangan" className="text-xs font-medium">
                                    Dasar Penetapan / Catatan (Opsional)
                                </Label>
                                <Input
                                    id="keterangan"
                                    type="text"
                                    value={paguForm.data.keterangan}
                                    onChange={(e) => paguForm.setData('keterangan', e.target.value)}
                                    placeholder="Contoh: SK Dekan Alokasi DIPA TA 2026 / Revisi Pagu"
                                    className="h-8 text-xs"
                                />
                            </div>

                            <DialogFooter className="gap-2 border-t pt-3">
                                <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => setEditPaguTarget(null)}>
                                    Batal
                                </Button>
                                <Button type="submit" size="sm" disabled={paguForm.processing} className="h-8 gap-1.5 text-xs shadow-xs">
                                    <CheckCircle2 className="size-3.5" />
                                    <span>{paguForm.processing ? 'Menyimpan...' : 'Simpan Plafon Pagu'}</span>
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
