import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import { normalizePaginationUrl } from '@/lib/pagination';
import { BreadcrumbItem, PaginatedData, SharedData, StandarBiaya } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    BookOpen,
    CheckCircle2,
    Layers,
    Pencil,
    Plus,
    Search,
    ShieldCheck,
    Trash2,
    X,
} from 'lucide-react';
import React, { useState } from 'react';

interface StandarBiayaIndexProps {
    items: PaginatedData<StandarBiaya>;
    categories: string[];
    filters: {
        search: string;
        kategori: string;
    };
    stats: {
        total_items: number;
        total_kategori: number;
        tahun_aktif: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Standar Biaya (SBM)', href: '/standar-biaya' },
];

export default function StandarBiayaIndex({ items, categories, filters, stats }: StandarBiayaIndexProps) {
    const { auth, flash } = usePage<SharedData & { flash?: { success?: string; error?: string } }>().props;
    const isStaffOrAdmin = auth.user.role === 'staf_keuangan' || auth.user.role === 'admin';

    const [searchTerm, setSearchTerm] = useState(filters.search || '');

    // Add modal state
    const [isAddOpen, setIsAddOpen] = useState(false);
    const {
        data: addData,
        setData: setAddData,
        post: postAdd,
        processing: addProcessing,
        errors: addErrors,
        reset: resetAdd,
    } = useForm({
        kategori: '',
        uraian_belanja: '',
        satuan: '',
        batas_tarif: '',
        tahun: stats.tahun_aktif || 2026,
    });

    // Edit modal state
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<StandarBiaya | null>(null);
    const {
        data: editData,
        setData: setEditData,
        put: putEdit,
        processing: editProcessing,
        errors: editErrors,
        reset: resetEdit,
    } = useForm({
        kategori: '',
        uraian_belanja: '',
        satuan: '',
        batas_tarif: '',
        tahun: stats.tahun_aktif || 2026,
    });

    // Delete modal state
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [deletingItem, setDeletingItem] = useState<StandarBiaya | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(route('standar-biaya.index'), { search: searchTerm, kategori: filters.kategori }, { preserveState: true });
    };

    const handleCategoryFilter = (category: string) => {
        router.get(route('standar-biaya.index'), { search: searchTerm, kategori: category }, { preserveState: true });
    };

    const handleResetFilters = () => {
        setSearchTerm('');
        router.get(route('standar-biaya.index'));
    };

    const handleSubmitAdd = (e: React.FormEvent) => {
        e.preventDefault();
        postAdd(route('standar-biaya.store'), {
            onSuccess: () => {
                setIsAddOpen(false);
                resetAdd();
            },
        });
    };

    const handleOpenEdit = (item: StandarBiaya) => {
        setEditingItem(item);
        setEditData({
            kategori: item.kategori,
            uraian_belanja: item.uraian_belanja,
            satuan: item.satuan,
            batas_tarif: String(item.batas_tarif),
            tahun: item.tahun,
        });
        setIsEditOpen(true);
    };

    const handleSubmitEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingItem) return;
        putEdit(route('standar-biaya.update', editingItem.id), {
            onSuccess: () => {
                setIsEditOpen(false);
                setEditingItem(null);
                resetEdit();
            },
        });
    };

    const handleOpenDelete = (item: StandarBiaya) => {
        setDeletingItem(item);
        setIsDeleteOpen(true);
    };

    const handleConfirmDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(route('standar-biaya.destroy', deletingItem.id), {
            onFinish: () => {
                setIsDeleting(false);
                setIsDeleteOpen(false);
                setDeletingItem(null);
            },
        });
    };

    const formatCurrency = (val: string | number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(Number(val));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Standar Biaya Masukan (SBM) - Studio Admin SAK ITK" />

            <div className="flex flex-col gap-5 p-4 md:p-6 max-w-7xl mx-auto w-full">
                {/* Header (Studio Admin style) */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                            <h1 className="text-foreground text-lg sm:text-xl font-bold tracking-tight">Standar Biaya Masukan (SBM)</h1>
                            <span className="border-primary/20 bg-primary/10 text-primary inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap">
                                TA {stats.tahun_aktif}
                            </span>
                        </div>
                        <p className="text-muted-foreground mt-0.5 text-xs">
                            Katalog acuan batas tarif belanja operasional, honorarium, dan perjalanan dinas Institut Teknologi Kalimantan
                        </p>
                    </div>

                    {isStaffOrAdmin && (
                        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="h-8 gap-1.5 text-xs shadow-xs font-semibold">
                                    <Plus className="size-3.5" />
                                    <span>Tambah SBM</span>
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-md rounded-xl">
                                <form onSubmit={handleSubmitAdd}>
                                    <DialogHeader className="border-b pb-3">
                                        <DialogTitle className="text-base font-semibold tracking-tight">Tambah Standar Biaya Baru</DialogTitle>
                                        <DialogDescription className="text-muted-foreground text-xs">
                                            Tambahkan plafon tarif belanja baru untuk validasi proposal dan pertanggungjawaban SPJ.
                                        </DialogDescription>
                                    </DialogHeader>

                                    <div className="space-y-3.5 py-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="kategori" className="text-xs font-medium">
                                                Kategori Belanja <span className="text-destructive">*</span>
                                            </Label>
                                            <Input
                                                id="kategori"
                                                placeholder="Contoh: Honorarium, Konsumsi, Transportasi"
                                                value={addData.kategori}
                                                onChange={(e) => setAddData('kategori', e.target.value)}
                                                className="h-8 text-xs"
                                                required
                                            />
                                            {addErrors.kategori && <p className="text-destructive text-[11px]">{addErrors.kategori}</p>}
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="uraian_belanja" className="text-xs font-medium">
                                                Uraian Belanja <span className="text-destructive">*</span>
                                            </Label>
                                            <Input
                                                id="uraian_belanja"
                                                placeholder="Contoh: Honor Narasumber / Pakar Luar PTN"
                                                value={addData.uraian_belanja}
                                                onChange={(e) => setAddData('uraian_belanja', e.target.value)}
                                                className="h-8 text-xs"
                                                required
                                            />
                                            {addErrors.uraian_belanja && <p className="text-destructive text-[11px]">{addErrors.uraian_belanja}</p>}
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="satuan" className="text-xs font-medium">
                                                    Satuan <span className="text-destructive">*</span>
                                                </Label>
                                                <Input
                                                    id="satuan"
                                                    placeholder="Contoh: Orang / Jam, Kotak"
                                                    value={addData.satuan}
                                                    onChange={(e) => setAddData('satuan', e.target.value)}
                                                    className="h-8 text-xs"
                                                    required
                                                />
                                                {addErrors.satuan && <p className="text-destructive text-[11px]">{addErrors.satuan}</p>}
                                            </div>

                                            <div className="space-y-1.5">
                                                <Label htmlFor="tahun" className="text-xs font-medium">
                                                    Tahun Anggaran <span className="text-destructive">*</span>
                                                </Label>
                                                <Input
                                                    id="tahun"
                                                    type="number"
                                                    value={addData.tahun}
                                                    onChange={(e) => setAddData('tahun', parseInt(e.target.value) || 2026)}
                                                    className="h-8 text-xs font-mono"
                                                    required
                                                />
                                                {addErrors.tahun && <p className="text-destructive text-[11px]">{addErrors.tahun}</p>}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="batas_tarif" className="text-xs font-medium">
                                                Batas Tarif Maksimal (Rp) <span className="text-destructive">*</span>
                                            </Label>
                                            <Input
                                                id="batas_tarif"
                                                type="number"
                                                placeholder="Contoh: 900000"
                                                value={addData.batas_tarif}
                                                onChange={(e) => setAddData('batas_tarif', e.target.value)}
                                                className="h-8 text-xs font-mono"
                                                required
                                            />
                                            {addErrors.batas_tarif && <p className="text-destructive text-[11px]">{addErrors.batas_tarif}</p>}
                                        </div>
                                    </div>

                                    <DialogFooter className="gap-2 border-t pt-3">
                                        <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => setIsAddOpen(false)}>
                                            Batal
                                        </Button>
                                        <Button type="submit" disabled={addProcessing} size="sm" className="h-8 gap-1 text-xs shadow-xs font-semibold">
                                            {addProcessing ? 'Menyimpan...' : 'Simpan SBM'}
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>
                    )}
                </div>

                {/* Flash Success/Error Message */}
                {flash?.success && (
                    <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 flex items-center justify-between text-xs shadow-2xs">
                        <div className="flex items-center gap-2">
                            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="font-semibold">{flash.success}</span>
                        </div>
                    </div>
                )}
                {flash?.error && (
                    <div className="p-3.5 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-800 dark:text-rose-300 flex items-center justify-between text-xs shadow-2xs">
                        <div className="flex items-center gap-2">
                            <AlertTriangle className="size-4 text-rose-600 dark:text-rose-400 shrink-0" />
                            <span className="font-semibold">{flash.error}</span>
                        </div>
                    </div>
                )}

                {/* Studio Admin KPI Stat Tiles */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {/* Total Acuan */}
                    <div className="from-primary/5 to-card ring-foreground/10 rounded-xl bg-linear-to-t p-4 shadow-xs ring-1">
                        <div className="flex items-center justify-between">
                            <span className="text-muted-foreground text-xs font-medium">Total Acuan SBM</span>
                            <div className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded-lg border">
                                <BookOpen className="size-3.5" />
                            </div>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between">
                            <span className="text-foreground text-2xl font-bold tabular-nums">{stats.total_items} Item</span>
                            <span className="text-muted-foreground text-[11px]">Plafon biaya resmi</span>
                        </div>
                    </div>

                    {/* Kategori Belanja */}
                    <div className="from-primary/5 to-card ring-foreground/10 rounded-xl bg-linear-to-t p-4 shadow-xs ring-1">
                        <div className="flex items-center justify-between">
                            <span className="text-muted-foreground text-xs font-medium">Klaster Kategori</span>
                            <div className="bg-muted text-muted-foreground flex size-7 items-center justify-center rounded-lg border">
                                <Layers className="size-3.5" />
                            </div>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between">
                            <span className="text-foreground text-2xl font-bold tabular-nums">{stats.total_kategori} Klaster</span>
                            <span className="text-muted-foreground text-[11px]">Kelompok pos belanja</span>
                        </div>
                    </div>

                    {/* Validasi Otomatis */}
                    <div className="to-card rounded-xl bg-linear-to-t from-emerald-500/10 p-4 shadow-xs ring-1 ring-emerald-500/30">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Validasi Otomatis</span>
                            <div className="flex size-7 items-center justify-center rounded-lg border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                <ShieldCheck className="size-3.5" />
                            </div>
                        </div>
                        <div className="mt-2">
                            <span className="text-foreground text-base font-bold">Terhubung ke SPJ & Proposal</span>
                            <p className="text-muted-foreground mt-0.5 text-[11px]">Belanja di atas plafon otomatis terdeteksi</p>
                        </div>
                    </div>
                </div>

                {/* Main Card with Toolbar & Table */}
                <div className="bg-card overflow-hidden rounded-xl border shadow-2xs">
                    {/* Studio Admin Toolbar */}
                    <div className="flex flex-col gap-3 border-b p-4">
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <form onSubmit={handleSearch} className="relative w-full sm:max-w-sm flex-1">
                                <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                                <Input
                                    placeholder="Cari uraian belanja atau standar tarif..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="h-8 pr-8 pl-8 text-xs"
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={handleResetFilters}
                                        className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </form>

                            <div className="text-muted-foreground text-xs">
                                Menampilkan <strong className="text-foreground">{items.data.length}</strong> dari{' '}
                                <strong className="text-foreground">{stats.total_items}</strong> acuan tarif
                            </div>
                        </div>

                        {/* Category filter pills */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <button
                                type="button"
                                onClick={() => handleCategoryFilter('all')}
                                className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                    filters.kategori === 'all' || !filters.kategori
                                        ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                                        : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                  }`}
                            >
                                Semua ({stats.total_items})
                            </button>
                            {categories.map((cat) => (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => handleCategoryFilter(cat)}
                                    className={`rounded-4xl px-2.5 py-1 text-xs font-medium transition-colors ${
                                        filters.kategori === cat
                                            ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                                            : 'bg-muted/70 text-muted-foreground hover:bg-muted'
                                      }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Grid Table */}
                    <div className="overflow-x-auto">
                        <Table className="min-w-[800px]" scrollHintText="Katalog SBM dapat digeser horizontal">
                            <TableHeader>
                                <TableRow className="bg-muted/50">
                                    <TableHead className="w-12 text-center whitespace-nowrap">#</TableHead>
                                    <TableHead className="w-44 whitespace-nowrap">Kategori</TableHead>
                                    <TableHead className="min-w-[260px] whitespace-nowrap">Uraian Belanja</TableHead>
                                    <TableHead className="text-center w-36 whitespace-nowrap">Satuan</TableHead>
                                    <TableHead className="text-right w-44 whitespace-nowrap">Batas Tarif Maksimal</TableHead>
                                    <TableHead className="text-center w-20 whitespace-nowrap">Tahun</TableHead>
                                    {isStaffOrAdmin && <TableHead className="text-center w-24 whitespace-nowrap">Aksi</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.data.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={isStaffOrAdmin ? 7 : 6} className="text-muted-foreground h-28 text-center text-xs">
                                            Tidak ada data Standar Biaya Masukan yang sesuai kriteria pencarian.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    items.data.map((item, index) => (
                                        <TableRow key={item.id} className="hover:bg-muted/30 transition-colors">
                                            <TableCell className="text-muted-foreground text-center font-mono text-[11px]">
                                                {(items.current_page - 1) * items.per_page + index + 1}
                                            </TableCell>
                                            <TableCell>
                                                <span className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap">
                                                    {item.kategori}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-foreground font-semibold">{item.uraian_belanja}</TableCell>
                                            <TableCell className="text-center">
                                                <span className="bg-muted/60 text-muted-foreground rounded px-1.5 py-0.5 text-[11px]">
                                                    {item.satuan}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-foreground text-right font-bold font-mono tabular-nums whitespace-nowrap">
                                                {formatCurrency(item.batas_tarif)}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground text-center font-mono text-[11px]">{item.tahun}</TableCell>
                                            {isStaffOrAdmin && (
                                                <TableCell className="text-center">
                                                    <div className="flex items-center justify-center gap-1">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleOpenEdit(item)}
                                                            className="size-7 rounded-md text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                                                            title="Ubah / Edit SBM"
                                                        >
                                                            <Pencil className="size-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleOpenDelete(item)}
                                                            className="size-7 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                                                            title="Hapus SBM"
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Pagination */}
                    {items.links && items.links.length > 3 && (
                        <div className="bg-muted/20 flex items-center justify-between border-t p-3 text-xs">
                            <span className="text-muted-foreground">
                                Halaman {items.current_page} dari {items.last_page}
                            </span>
                            <div className="flex items-center gap-1">
                                {items.links.map((link, idx) => (
                                    <Button
                                        key={idx}
                                        asChild={Boolean(link.url)}
                                        variant={link.active ? 'default' : 'outline'}
                                        size="sm"
                                        disabled={!link.url}
                                        className="h-7 min-w-7 px-2 text-xs"
                                    >
                                        {link.url ? (
                                            <span
                                                onClick={() => router.get(normalizePaginationUrl(link.url!), {}, { preserveState: true })}
                                                className="cursor-pointer"
                                                dangerouslySetInnerHTML={{ __html: link.label }}
                                            />
                                        ) : (
                                            <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                        )}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Modals for Staff and Admin only */}
                {isStaffOrAdmin && (
                    <>
                        {/* Edit SBM Dialog */}
                        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                            <DialogContent className="max-w-md rounded-xl">
                                <form onSubmit={handleSubmitEdit}>
                                    <DialogHeader className="border-b pb-3">
                                        <DialogTitle className="text-base font-semibold tracking-tight">
                                            Ubah Standar Biaya Masukan
                                        </DialogTitle>
                                        <DialogDescription className="text-muted-foreground text-xs">
                                            Perbarui plafon tarif atau informasi kategori SBM resmi ITK.
                                        </DialogDescription>
                                    </DialogHeader>

                                    <div className="space-y-3.5 py-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="edit_kategori" className="text-xs font-medium">
                                                Kategori Belanja <span className="text-destructive">*</span>
                                            </Label>
                                            <Input
                                                id="edit_kategori"
                                                placeholder="Contoh: Honorarium, Konsumsi, Transportasi"
                                                value={editData.kategori}
                                                onChange={(e) => setEditData('kategori', e.target.value)}
                                                className="h-8 text-xs"
                                                required
                                            />
                                            {editErrors.kategori && <p className="text-destructive text-[11px]">{editErrors.kategori}</p>}
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="edit_uraian_belanja" className="text-xs font-medium">
                                                Uraian Belanja <span className="text-destructive">*</span>
                                            </Label>
                                            <Input
                                                id="edit_uraian_belanja"
                                                placeholder="Contoh: Honor Narasumber / Pakar Luar PTN"
                                                value={editData.uraian_belanja}
                                                onChange={(e) => setEditData('uraian_belanja', e.target.value)}
                                                className="h-8 text-xs"
                                                required
                                            />
                                            {editErrors.uraian_belanja && <p className="text-destructive text-[11px]">{editErrors.uraian_belanja}</p>}
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="edit_satuan" className="text-xs font-medium">
                                                    Satuan <span className="text-destructive">*</span>
                                                </Label>
                                                <Input
                                                    id="edit_satuan"
                                                    placeholder="Contoh: Orang / Jam"
                                                    value={editData.satuan}
                                                    onChange={(e) => setEditData('satuan', e.target.value)}
                                                    className="h-8 text-xs"
                                                    required
                                                />
                                                {editErrors.satuan && <p className="text-destructive text-[11px]">{editErrors.satuan}</p>}
                                            </div>

                                            <div className="space-y-1.5">
                                                <Label htmlFor="edit_tahun" className="text-xs font-medium">
                                                    Tahun Anggaran <span className="text-destructive">*</span>
                                                </Label>
                                                <Input
                                                    id="edit_tahun"
                                                    type="number"
                                                    value={editData.tahun}
                                                    onChange={(e) => setEditData('tahun', parseInt(e.target.value) || 2026)}
                                                    className="h-8 text-xs font-mono"
                                                    required
                                                />
                                                {editErrors.tahun && <p className="text-destructive text-[11px]">{editErrors.tahun}</p>}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="edit_batas_tarif" className="text-xs font-medium">
                                                Batas Tarif Maksimal (Rp) <span className="text-destructive">*</span>
                                            </Label>
                                            <Input
                                                id="edit_batas_tarif"
                                                type="number"
                                                placeholder="Contoh: 900000"
                                                value={editData.batas_tarif}
                                                onChange={(e) => setEditData('batas_tarif', e.target.value)}
                                                className="h-8 text-xs font-mono"
                                                required
                                            />
                                            {editErrors.batas_tarif && <p className="text-destructive text-[11px]">{editErrors.batas_tarif}</p>}
                                        </div>
                                    </div>

                                    <DialogFooter className="gap-2 border-t pt-3">
                                        <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => setIsEditOpen(false)}>
                                            Batal
                                        </Button>
                                        <Button type="submit" disabled={editProcessing} size="sm" className="h-8 gap-1 text-xs shadow-xs font-semibold">
                                            {editProcessing ? 'Menyimpan...' : 'Simpan Perubahan'}
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>

                        {/* Delete Confirmation Dialog */}
                        <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                            <DialogContent className="max-w-md rounded-xl">
                                <DialogHeader className="border-b pb-3">
                                    <div className="flex items-center gap-2.5 text-destructive">
                                        <div className="p-2 rounded-lg bg-destructive/10 text-destructive">
                                            <AlertTriangle className="size-5" />
                                        </div>
                                        <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
                                            Hapus Standar Biaya Masukan
                                        </DialogTitle>
                                    </div>
                                    <DialogDescription className="text-muted-foreground text-xs mt-2">
                                        Tindakan ini akan menghapus acuan standar tarif belanja dari katalog SBM sistem SAK ITK.
                                    </DialogDescription>
                                </DialogHeader>

                                {deletingItem && (
                                    <div className="p-3.5 my-3 rounded-lg border bg-muted/30 text-xs space-y-1.5">
                                        <div className="font-semibold text-foreground text-sm">
                                            {deletingItem.uraian_belanja}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                                            <span className="bg-muted px-2 py-0.5 rounded text-[11px] font-medium">{deletingItem.kategori}</span>
                                            <span>&bull;</span>
                                            <span>Satuan: <strong className="text-foreground">{deletingItem.satuan}</strong></span>
                                            <span>&bull;</span>
                                            <span>Plafon: <strong className="text-primary font-mono">{formatCurrency(deletingItem.batas_tarif)}</strong></span>
                                        </div>
                                    </div>
                                )}

                                <DialogFooter className="gap-2 border-t pt-3">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-8 text-xs"
                                        onClick={() => setIsDeleteOpen(false)}
                                    >
                                        Batal
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        size="sm"
                                        disabled={isDeleting}
                                        className="h-8 gap-1.5 text-xs shadow-xs font-semibold"
                                        onClick={handleConfirmDelete}
                                    >
                                        <Trash2 className="size-3.5" />
                                        <span>{isDeleting ? 'Menghapus...' : 'Ya, Hapus SBM'}</span>
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </>
                )}
            </div>
        </AppLayout>
    );
}
