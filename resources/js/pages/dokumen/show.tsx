import { ProposalPreviewModal } from '@/components/dokumen/proposal-preview-modal';
import { RevisionAlertBanner } from '@/components/dokumen/revision-alert-banner';
import { StatusBadge } from '@/components/dokumen/status-badge';
import { StatusTimeline } from '@/components/dokumen/status-timeline';
import { StatusUpdateDialog } from '@/components/dokumen/status-update-dialog';
import { WorkflowStepper } from '@/components/dokumen/workflow-stepper';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePickerInput, formatIndonesianDate } from '@/components/ui/date-picker-input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DEFAULT_KODE_AKUN, KODE_AKUN_GROUPS, KODE_AKUN_LIST } from '@/constants/kode-akun';
import AppLayout from '@/layouts/app-layout';
import { cn, getRealisasiCatatan } from '@/lib/utils';
import { BreadcrumbItem, DokumenPengajuan, StandarBiaya, StatusStageInfo, User } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    ArrowUpRight,
    Building2,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    Download,
    ExternalLink,
    Eye,
    FileSpreadsheet,
    FileText,
    FileUp,
    Info,
    Landmark,
    Lock,
    MapPin,
    Paperclip,
    Plus,
    Receipt,
    Scale,
    Send,
    ShieldCheck,
    Sparkles,
    Target,
    Trash2,
    User as UserIcon,
    X,
    XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';

const PORTAL_SAKTI_URL = 'https://sakti.kemenkeu.go.id/';

interface ShowProps {
    document: DokumenPengajuan;
    stages: StatusStageInfo[];
    standarBiayaList: StandarBiaya[];
    canUpdateStatus: boolean;
    canDelete?: boolean;
}

export default function DokumenShow({ document, stages, standarBiayaList, canUpdateStatus, canDelete: propCanDelete }: ShowProps) {
    const { auth } = usePage<{ auth: { user: User } }>().props;
    const _currentUser = auth.user;
    const isPimpinanOrAdmin = _currentUser?.role === 'pimpinan' || _currentUser?.role === 'admin';
    const isPimpinan = _currentUser?.role === 'pimpinan';
    const isApplicant = _currentUser?.role === 'pengusul';
    const isStaffKeuanganOrAdmin = _currentUser?.role === 'staf_keuangan' || _currentUser?.role === 'admin';
    const isSpjStageEditable =
        document.status_terkini === 'Disetujui, Kegiatan Berjalan' ||
        document.status_terkini === 'SPJ Diterima & Diverifikasi' ||
        Boolean(document.is_spj_revision);
    const isSpjLockedAfterSubmission =
        document.status_terkini === 'Diteruskan ke PPK' ||
        document.status_terkini === 'Diproses di SAKTI' ||
        document.status_terkini === 'Dana Cair';
    const isSpjUploaderRole = _currentUser?.role === 'pengusul' || _currentUser?.role === 'admin';
    const canAddSpj =
        _currentUser?.role === 'admin' ||
        (_currentUser?.role === 'pengusul' && isSpjStageEditable);
    const canManageStatus = !isApplicant && canUpdateStatus && document.status_terkini !== 'Ditolak';
    const canInputRealisasi = isStaffKeuanganOrAdmin && document.status_terkini !== 'Ditolak';
    const canDelete = (propCanDelete ?? document.can_delete ?? false) && document.status_terkini !== 'Ditolak';
    const [activeTab, setActiveTab] = useState<'timeline' | 'spj' | 'realisasi'>('timeline');
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            if (params.get('tab') === 'realisasi') {
                setActiveTab('realisasi');
            }
            if (params.get('action') === 'record') {
                setActiveTab('realisasi');
                if (canInputRealisasi) {
                    setOpenRealisasiDialog(true);
                }
            }
            if (params.get('tab') === 'spj') {
                setActiveTab('spj');
            }
            if (params.get('action') === 'upload_spj') {
                setActiveTab('spj');
                if (canAddSpj) {
                    setOpenSpjDialog(true);
                }
            }
        }
    }, [canAddSpj]);

    const handleDeleteDocument = () => {
        router.delete(route('dokumen-pengajuan.destroy', document.id), {
            onBefore: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteDialogOpen(false);
            },
        });
    };

    // Pimpinan Decision Review Form
    const [openPimpinanDialog, setOpenPimpinanDialog] = useState(false);
    const pimpinanForm = useForm({
        keputusan: document.keputusan_pimpinan || 'Disetujui',
        catatan: document.catatan_pimpinan || '',
    });

    const handlePimpinanSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        pimpinanForm.post(route('dokumen-pengajuan.review-pimpinan', document.id), {
            preserveScroll: true,
            onSuccess: () => {
                setOpenPimpinanDialog(false);
            },
        });
    };

    // SPJ Receipt form with PDF & image file support
    const [openSpjDialog, setOpenSpjDialog] = useState(false);
    const [spjFileError, setSpjFileError] = useState<string | null>(null);
    const [isSubmittingSpj, setIsSubmittingSpj] = useState(false);
    const [spjFilePreview, setSpjFilePreview] = useState<{
        url: string | null;
        name: string;
        size: string;
        isImage: boolean;
    } | null>(null);

    const hasBuktiSpj = Boolean(
        document.has_bukti_spj ||
        (document.bukti_pengeluarans && document.bukti_pengeluarans.length > 0) ||
        ((document as any).jumlah_bukti_spj && (document as any).jumlah_bukti_spj > 0)
    );
    const jumlahBuktiSpj = document.bukti_pengeluarans?.length ?? (document as any).jumlah_bukti_spj ?? 0;
    const spjForm = useForm({
        standar_biaya_id: '',
        jenis_bukti: '',
        nominal: '',
        status_fisik: 'Lengkap & Asli',
        status_validasi_sbm: 'Sesuai SBM',
        file_digital: null as File | null,
    });

    const selectedSpjSbm = standarBiayaList?.find((s) => String(s.id) === String(spjForm.data.standar_biaya_id));
    const spjNominalNum = Number(spjForm.data.nominal) || 0;
    const isExceedingSbm = !!(selectedSpjSbm && spjNominalNum > Number(selectedSpjSbm.batas_tarif));
    const sbmStatusPreview = !selectedSpjSbm
        ? 'Otomatis dari SBM'
        : isExceedingSbm
        ? 'Melebihi SBM'
        : 'Sesuai SBM';

    const handleSpjFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            const lowerName = file.name.toLowerCase();
            const isValidExt =
                lowerName.endsWith('.pdf') ||
                lowerName.endsWith('.jpg') ||
                lowerName.endsWith('.jpeg') ||
                lowerName.endsWith('.png');
            const isValidMime = file.type === 'application/pdf' || file.type.startsWith('image/');

            if (!isValidExt && !isValidMime) {
                setSpjFileError(`Format berkas tidak valid! Berkas bukti kuitansi / nota SPJ wajib berformat PDF, JPG, JPEG, atau PNG. File "${file.name}" tidak dapat diproses.`);
                handleRemoveSpjFile();
                e.target.value = '';
                return;
            }
            if (file.size > 15 * 1024 * 1024) {
                setSpjFileError('Ukuran berkas kuitansi melebihi batas maksimal 15 MB.');
                handleRemoveSpjFile();
                return;
            }
            setSpjFileError(null);
            spjForm.setData('file_digital', file);

            const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png)$/i.test(file.name);
            const sizeInMb = (file.size / (1024 * 1024)).toFixed(2);
            setSpjFilePreview({
                url: isImg ? URL.createObjectURL(file) : null,
                name: file.name,
                size: `${sizeInMb} MB`,
                isImage: isImg,
            });
        }
    };

    const handleRemoveSpjFile = () => {
        if (spjFilePreview?.url) {
            URL.revokeObjectURL(spjFilePreview.url);
        }
        setSpjFilePreview(null);
        spjForm.setData('file_digital', null);
        setSpjFileError(null);
    };

    const handleCloseSpjDialog = () => {
        setOpenSpjDialog(false);
        handleRemoveSpjFile();
        spjForm.reset();
    };

    const handleSpjSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!spjForm.data.file_digital) {
            setSpjFileError('Wajib memilih atau mengunggah berkas kuitansi / nota pengeluaran.');
            return;
        }
        spjForm.post(route('dokumen-pengajuan.bukti-pengeluaran.store', document.id), {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                handleCloseSpjDialog();
            },
        });
    };

    const handleSubmitSpjToFinance = () => {
        if (!hasBuktiSpj) {
            alert('Peringatan Wajib Bukti SPJ:\n\nBelum ada bukti pengeluaran yang diunggah untuk kegiatan ini. Pengusul wajib mengunggah minimal 1 berkas bukti belanja (kuitansi/nota) yang sah terlebih dahulu sebelum menyerahkan berkas SPJ ke Subbag Keuangan.');
            setActiveTab('spj');
            setOpenSpjDialog(true);
            return;
        }

        const confirmMsg = document.is_spj_revision
            ? 'Apakah Anda yakin seluruh bukti kuitansi SPJ perbaikan telah lengkap dan ingin menyerahkan kembali berkas SPJ ke Subbag Keuangan Fakultas untuk diperiksa ulang?'
            : 'Apakah Anda yakin seluruh bukti kuitansi SPJ telah lengkap dan ingin menyerahkan berkas SPJ ke Subbag Keuangan Fakultas untuk diverifikasi?';

        const submitNote = document.is_spj_revision
            ? 'Pengusul telah memperbarui kelengkapan kuitansi/bukti belanja riil kegiatan dan menyerahkan kembali berkas SPJ ke Subbag Keuangan Fakultas.'
            : 'Pengusul telah selesai mengunggah kuitansi/nota belanja dan menyerahkan berkas SPJ ke Subbag Keuangan Fakultas untuk verifikasi kelengkapan fisik dan digital.';

        if (confirm(confirmMsg)) {
            router.post(
                route('dokumen-pengajuan.status.store', document.id),
                {
                    tahap: 'SPJ Diterima & Diverifikasi',
                    posisi_berkas: 'Subbag Keuangan Fakultas',
                    catatan: submitNote,
                },
                {
                    preserveScroll: true,
                    onBefore: () => setIsSubmittingSpj(true),
                    onFinish: () => setIsSubmittingSpj(false),
                }
            );
        }
    };

    const totalNominalSpj = document.bukti_pengeluarans?.reduce((acc, b) => acc + Number(b.nominal || 0), 0) ?? 0;

    // Realisasi form (Integrasi SAKTI)
    const [openRealisasiDialog, setOpenRealisasiDialog] = useState(false);
    const existingRealisasi = document.realisasi_anggaran;
    const initialRealizedVal = existingRealisasi?.total_realisasi
        ? Math.round(Number(existingRealisasi.total_realisasi))
        : (totalNominalSpj > 0 ? Math.round(totalNominalSpj) : Math.round(Number(document.total_usulan)));

    const realisasiForm = useForm({
        total_realisasi: String(initialRealizedVal),
        tgl_pencairan: existingRealisasi?.tgl_pencairan || new Date().toISOString().split('T')[0],
        status_pencairan: existingRealisasi?.status_pencairan || 'Dana Cair (SP2D Selesai)',
        nomor_sp2d: existingRealisasi?.nomor_sp2d || '',
        kategori_akun: existingRealisasi?.kategori_akun || document.kode_akun || DEFAULT_KODE_AKUN,
        catatan: getRealisasiCatatan(existingRealisasi),
        draf_rekap_spj: getRealisasiCatatan(existingRealisasi),
    });

    const selectedRealisasiAkun = KODE_AKUN_LIST.find(
        (a) => a.fullLabel === realisasiForm.data.kategori_akun || a.code === realisasiForm.data.kategori_akun
    ) || KODE_AKUN_LIST.find((a) => a.code === '521211');

    const handleRealisasiSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        realisasiForm.post(route('dokumen-pengajuan.realisasi-anggaran.store', document.id), {
            preserveScroll: true,
            onSuccess: () => {
                setOpenRealisasiDialog(false);
            },
        });
    };

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Status Dokumen', href: '/dokumen-pengajuan' },
        { title: document.nomor_pengajuan, href: `/dokumen-pengajuan/${document.id}` },
    ];

    const formatCurrency = (amount: number | string) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(Number(amount));
    };

    const formatDate = (dateStr: string) => {
        return new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        }).format(new Date(dateStr));
    };

    const latestTracking =
        document.latest_status_tracking ||
        (document.status_timeline && document.status_timeline.length > 0
            ? document.status_timeline[document.status_timeline.length - 1]
            : null);
    const _isCompleted = document.status_terkini === 'Dana Cair';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Status Dokumen ${document.nomor_pengajuan}`} />

            <div className="flex flex-col gap-6 p-4 md:p-8">
                {/* Top Nav / Actions Bar */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                        <Button asChild variant="ghost" size="icon" className="size-9 shrink-0">
                            <Link href={route('dokumen-pengajuan.index')}>
                                <ArrowLeft className="size-4" />
                            </Link>
                        </Button>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-primary font-mono text-sm font-bold">{document.nomor_pengajuan}</span>
                                <span className="text-muted-foreground">•</span>
                                <span className="text-muted-foreground text-xs">Diajukan: {formatDate(document.created_at)}</span>
                            </div>
                            <h1 className="text-foreground text-xl font-bold tracking-tight sm:text-2xl leading-snug">{document.nama_kegiatan}</h1>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0 sm:self-center">
                        {/* Proposal & RAB Preview Modal Trigger */}
                        <ProposalPreviewModal
                            document={document}
                            triggerButton={
                                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-semibold shadow-2xs border-primary/30 text-primary hover:bg-primary/5">
                                    <Eye className="size-3.5" />
                                    <span>Tinjau Proposal & RAB (PDF)</span>
                                </Button>
                            }
                        />

                        <StatusBadge status={document.status_terkini} size="lg" />
                        {canManageStatus && <StatusUpdateDialog document={document} stages={stages} />}

                        {canDelete && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setDeleteDialogOpen(true)}
                                className="h-8 gap-1.5 text-xs font-semibold text-destructive border-destructive/30 hover:bg-destructive/10"
                                title="Hapus atau batalkan usulan ini"
                            >
                                <Trash2 className="size-3.5" />
                                <span>Hapus Pengajuan</span>
                            </Button>
                        )}
                    </div>
                </div>

                {/* Revision Required Prominent Banner */}
                <RevisionAlertBanner document={document} stages={stages} />

                {/* Proposal Rejected Prominent Banner */}
                {document.status_terkini === 'Ditolak' && (
                    <div className="rounded-xl border-2 border-rose-500 bg-rose-50/95 dark:border-rose-900 dark:bg-rose-950/40 p-5 shadow-xs">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div className="flex items-start gap-3.5">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white shadow-xs">
                                    <XCircle className="size-5" />
                                </div>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h4 className="text-base font-bold text-rose-900 dark:text-rose-100">
                                            Usulan Pengajuan Telah Ditolak oleh Pimpinan
                                        </h4>
                                        <span className="rounded-full bg-rose-200/90 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-800 uppercase dark:bg-rose-900 dark:text-rose-200">
                                            Status Final &bull; Tidak Dapat Direvisi
                                        </span>
                                    </div>
                                    <p className="mt-1 text-xs text-rose-800 dark:text-rose-300">
                                        Usulan kegiatan ini telah ditolak oleh Pimpinan Fakultas (Wakil Dekan II / Dekanat) dan berstatus final. Sesuai ketentuan, dokumen yang berstatus ditolak tidak dapat direvisi atau diajukan ulang.
                                    </p>

                                    <div className="mt-3 rounded-lg border border-rose-300 bg-white/90 p-3.5 text-xs leading-relaxed text-rose-950 shadow-2xs dark:border-rose-800 dark:bg-neutral-900/90 dark:text-rose-100">
                                        <p className="mb-1 font-semibold text-rose-800 dark:text-rose-400">
                                            Alasan &amp; Pertimbangan Penolakan:
                                        </p>
                                        <p className="font-medium whitespace-pre-line">
                                            {document.catatan_pimpinan || latestTracking?.catatan || 'Usulan tidak memenuhi kriteria pagu atau target capaian fakultas.'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 8-Stage Workflow Progress Stepper */}
                <WorkflowStepper currentStatus={document.status_terkini} stages={stages} isSpjRevision={Boolean(document.is_spj_revision)} />

                {/* Pimpinan (Wakil Dekan / Dekan) Decision Banner */}
                {document.keputusan_pimpinan ? (
                    <div
                        className={`rounded-xl border p-4 bg-card shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                            document.keputusan_pimpinan === 'Disetujui'
                                ? 'border-emerald-500/30 bg-emerald-50/20 dark:bg-emerald-950/10'
                                : document.keputusan_pimpinan === 'Ditolak'
                                ? 'border-rose-500/30 bg-rose-50/20 dark:bg-rose-950/10'
                                : 'border-amber-500/30 bg-amber-50/20 dark:bg-amber-950/10'
                        }`}
                    >
                        <div className="flex items-start gap-3">
                            <div
                                className={`size-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                    document.keputusan_pimpinan === 'Disetujui'
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                        : document.keputusan_pimpinan === 'Ditolak'
                                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                }`}
                            >
                                <ShieldCheck className="size-5" />
                            </div>
                            <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                        Keputusan Perizinan Pimpinan (Wakil Dekan II FSTI):
                                    </h3>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                                            document.keputusan_pimpinan === 'Disetujui'
                                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                                                : document.keputusan_pimpinan === 'Ditolak'
                                                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                                                : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                                        }`}
                                    >
                                        {document.keputusan_pimpinan === 'Disetujui' && <CheckCircle2 className="size-3" />}
                                        {document.keputusan_pimpinan === 'Ditolak' && <XCircle className="size-3" />}
                                        {document.keputusan_pimpinan === 'Perlu Revisi' && <AlertTriangle className="size-3" />}
                                        <span>{document.keputusan_pimpinan}</span>
                                    </span>
                                </div>
                                <p className="text-xs text-foreground font-medium pt-0.5">
                                    Alasan & Catatan Pertimbangan: <span className="italic text-muted-foreground">"{document.catatan_pimpinan}"</span>
                                </p>
                            </div>
                        </div>
                        {isPimpinanOrAdmin && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setOpenPimpinanDialog(true)}
                                className="h-8 text-xs font-semibold shrink-0"
                            >
                                Perbarui Keputusan
                            </Button>
                        )}
                    </div>
                ) : isPimpinanOrAdmin ? (
                    <div className="rounded-xl border p-4 bg-indigo-50/70 border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <div className="size-9 rounded-xl flex items-center justify-center bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5">
                                <ShieldCheck className="size-5" />
                            </div>
                            <div className="space-y-0.5">
                                <h3 className="text-sm font-bold text-indigo-950 dark:text-indigo-100">
                                    Menunggu Keputusan Perizinan Kegiatan (Wakil Dekan II FSTI)
                                </h3>
                                <p className="text-xs text-indigo-900/80 dark:text-indigo-300">
                                    Sebagai Pimpinan Fakultas, Anda berhak memeriksa rincian perizinan (nama kegiatan, tujuan, output, IKU, RAB total, seluruh dokumen) dan memutuskan perizinan resmi.
                                </p>
                            </div>
                        </div>
                        <Button
                            size="sm"
                            onClick={() => setOpenPimpinanDialog(true)}
                            className="h-8 gap-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 shadow-xs"
                        >
                            <ShieldCheck className="size-3.5" />
                            <span>Tinjau & Putuskan Usulan</span>
                        </Button>
                    </div>
                ) : null}

                {/* Prominent Action & Notice Callout for Kegiatan Sedang Berjalan / Pengunggahan SPJ */}
                {document.status_terkini === 'Disetujui, Kegiatan Berjalan' && (
                    <div
                        className={`rounded-xl border p-4 shadow-2xs flex flex-col md:flex-row md:items-center md:justify-between gap-3 ${
                            hasBuktiSpj
                                ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
                                : 'border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30'
                        }`}
                    >
                        <div className="flex items-start gap-3">
                            <div
                                className={`size-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                    hasBuktiSpj
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                }`}
                            >
                                {hasBuktiSpj ? <Sparkles className="size-5" /> : <AlertTriangle className="size-5" />}
                            </div>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                        Tahap Berjalan:
                                    </span>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                                            hasBuktiSpj
                                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                                : 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                                        }`}
                                    >
                                        {hasBuktiSpj ? 'Bukti SPJ Terlampir' : 'Wajib Unggah Bukti SPJ'}
                                    </span>
                                </div>
                                <h4 className="text-sm font-bold text-foreground">
                                    {hasBuktiSpj
                                        ? `Terdapat ${jumlahBuktiSpj} Bukti Belanja Terunggah — ${canAddSpj ? 'Siap Diserahkan ke Subbag Keuangan' : 'Kuitansi Siap Diverifikasi'}`
                                        : isApplicant
                                        ? 'Usulan Disetujui! Anda Sekarang Dapat Mengunggah Bukti Kuitansi SPJ'
                                        : 'Kegiatan Disetujui Pimpinan — Menunggu Pengunggahan Bukti SPJ oleh Mahasiswa Pengaju'}
                                </h4>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    {hasBuktiSpj
                                        ? canAddSpj
                                            ? 'Bukti pengeluaran telah terunggah. Silakan klik "Serahkan SPJ ke Subbag Keuangan" agar berkas dapat diperiksa fisik dan digitalnya oleh tim keuangan fakultas.'
                                            : 'Bukti pengeluaran telah terunggah oleh mahasiswa pengaju. Anda dapat memeriksa rincian kuitansi dan kesesuaian tarif SBM pada tab Bukti SPJ & SBM.'
                                        : isApplicant
                                        ? 'Selamat, usulan kegiatan Anda telah resmi disetujui Pimpinan. Silakan mulai unggah kuitansi, nota, atau faktur belanja riil kegiatan untuk pertanggungjawaban (SPJ).'
                                        : 'Usulan telah disetujui oleh Pimpinan Fakultas. Mahasiswa pengaju diwajibkan mengunggah minimal 1 bukti belanja sebelum berkas diteruskan ke tahap verifikasi SPJ.'}
                                </p>
                            </div>
                        </div>
                        {canAddSpj ? (
                            <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
                                <Button
                                    size="sm"
                                    onClick={() => {
                                        setActiveTab('spj');
                                        setOpenSpjDialog(true);
                                    }}
                                    className={`h-8 gap-1.5 text-xs font-semibold shadow-xs ${
                                        hasBuktiSpj
                                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                            : 'bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse'
                                    }`}
                                >
                                    <Plus className="size-3.5" />
                                    <span>{hasBuktiSpj ? 'Tambah Bukti SPJ' : 'Unggah Bukti SPJ Sekarang'}</span>
                                </Button>
                                {isApplicant && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={handleSubmitSpjToFinance}
                                        disabled={isSubmittingSpj || !hasBuktiSpj}
                                        className="h-8 gap-1.5 text-xs font-semibold border-emerald-600 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                                        title={!hasBuktiSpj ? 'Wajib unggah bukti SPJ terlebih dahulu' : 'Kirimkan berkas SPJ ke Subbag Keuangan'}
                                    >
                                        <Send className="size-3.5" />
                                        <span>{isSubmittingSpj ? 'Mengirimkan...' : 'Serahkan SPJ ke Subbag Keuangan'}</span>
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setActiveTab('spj')}
                                    className="h-8 gap-1.5 text-xs font-semibold"
                                >
                                    <Receipt className="size-3.5" />
                                    <span>Lihat Bukti SPJ ({jumlahBuktiSpj})</span>
                                </Button>
                            </div>
                        )}
                    </div>
                )}

                {/* Stage 6: SPJ Diterima & Diverifikasi Action & Notice Banner for Tendik Verifikator */}
                {document.status_terkini === 'SPJ Diterima & Diverifikasi' && (
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 rounded-xl border border-purple-500/30 bg-purple-500/10 shadow-xs">
                        <div className="flex items-start gap-3">
                            <div className="p-2.5 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5">
                                <Receipt className="size-5" />
                            </div>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                        Tahap 6 dari 9:
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1 bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-500/40">
                                        SPJ Diterima &amp; Siap Diverifikasi
                                    </span>
                                    <span className="text-xs font-medium text-muted-foreground">
                                        ({jumlahBuktiSpj} Bukti Belanja &bull; Rp {Number(totalNominalSpj).toLocaleString('id-ID')})
                                    </span>
                                </div>
                                <h4 className="text-sm font-bold text-foreground">
                                    Verifikasi Bukti Kuitansi SPJ — Tentukan Diteruskan ke PPK atau Perlu Revisi
                                </h4>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    Pengusul telah menyerahkan berkas SPJ dan bukti pengeluaran riil kegiatan. Sebagai Verifikator Fakultas (Tendik Keuangan), silakan periksa kelengkapan kuitansi fisik basah dan digital. Jika sah dan lengkap, teruskan berkas ke <strong>Diteruskan ke PPK</strong>. Jika kuitansi belum sesuai/kurang, kembalikan ke <strong>Perlu Revisi</strong>.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setActiveTab('spj')}
                                className="h-8 gap-1.5 text-xs font-semibold border-purple-400 text-purple-700 hover:bg-purple-50 dark:border-purple-700 dark:text-purple-300"
                            >
                                <Receipt className="size-3.5" />
                                <span>Periksa Kuitansi ({jumlahBuktiSpj})</span>
                            </Button>
                            {canManageStatus && (
                                <StatusUpdateDialog
                                    document={document}
                                    stages={stages}
                                    triggerButton={
                                        <Button
                                            size="sm"
                                            className="h-8 gap-1.5 text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-xs"
                                        >
                                            <ArrowRight className="size-3.5" />
                                            <span>Verifikasi: Teruskan PPK / Revisi</span>
                                        </Button>
                                    }
                                />
                            )}
                        </div>
                    </div>
                )}

                {/* Stage 8: Diproses di SAKTI Action & Notice Banner */}
                {document.status_terkini === 'Diproses di SAKTI' && (
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 shadow-xs">
                        <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                                <Landmark className="size-5" />
                            </div>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                        Tahap 8 dari 9:
                                    </span>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                                            document.realisasi_anggaran && (document.realisasi_anggaran as any).nomor_sp2d
                                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                                : 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/40'
                                        }`}
                                    >
                                        {document.realisasi_anggaran && (document.realisasi_anggaran as any).nomor_sp2d
                                            ? 'SP2D SAKTI Tercatat'
                                            : 'Wajib Catat Realisasi & SP2D'}
                                    </span>
                                </div>
                                <h4 className="text-sm font-bold text-foreground">
                                    {document.realisasi_anggaran && (document.realisasi_anggaran as any).nomor_sp2d
                                        ? `Nomor SP2D: ${(document.realisasi_anggaran as any).nomor_sp2d} — Berkas Siap Dicairkan (Dana Cair)`
                                        : 'Berkas Sedang Diproses di Modul SAKTI Kemenkeu — Wajib Rekam Realisasi Riil'}
                                </h4>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    {document.realisasi_anggaran && (document.realisasi_anggaran as any).nomor_sp2d
                                        ? 'Data realisasi anggaran telah terekam lengkap di sistem oleh Staf Keuangan. Menunggu proses pencairan tuntas.'
                                        : isPimpinan
                                            ? 'Berkas sedang diproses di modul SAKTI Kemenkeu. Pencatatan rincian SP2D & realisasi riil dilakukan oleh Staf Keuangan.'
                                            : 'Sesuai SOP Keuangan FSTI, staf keuangan wajib mencatat rincian pencairan SAKTI (Nomor SP2D, Kode Akun MAK, & Total Realisasi Riil) sebelum tombol Dana Cair dapat diproses.'}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
                            {canInputRealisasi ? (
                                <>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        asChild
                                        className="h-8 gap-1.5 text-xs font-semibold border-blue-500/40 bg-background text-blue-700 hover:bg-blue-50 hover:text-blue-800 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-950/50 shadow-xs"
                                    >
                                        <a href={PORTAL_SAKTI_URL} target="_blank" rel="noopener noreferrer">
                                            <ExternalLink className="size-3.5" />
                                            <span>Buka Portal SAKTI Kemenkeu</span>
                                        </a>
                                    </Button>
                                    {(!document.realisasi_anggaran || !(document.realisasi_anggaran as any).nomor_sp2d) ? (
                                        <Button
                                            size="sm"
                                            onClick={() => {
                                                setActiveTab('realisasi');
                                                setOpenRealisasiDialog(true);
                                            }}
                                            className="h-8 gap-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
                                        >
                                            <Plus className="size-3.5" />
                                            <span>Catat Realisasi SAKTI Sekarang</span>
                                        </Button>
                                    ) : (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                                setActiveTab('realisasi');
                                                setOpenRealisasiDialog(true);
                                            }}
                                            className="h-8 gap-1.5 text-xs font-semibold border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                        >
                                            <Receipt className="size-3.5" />
                                            <span>Ubah Data Realisasi / SP2D</span>
                                        </Button>
                                    )}
                                </>
                            ) : (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setActiveTab('realisasi')}
                                    className="h-8 gap-1.5 text-xs font-medium"
                                >
                                    <Eye className="size-3.5" />
                                    <span>Lihat Realisasi & SAKTI</span>
                                </Button>
                            )}
                        </div>
                    </div>
                )}

                {/* Main Content Layout */}
                <div className="grid gap-6 lg:grid-cols-3">
                    {/* Left Column (2 Cols): Tracking History & Tabs */}
                    <div className="space-y-6 lg:col-span-2">
                        {/* Current Position & Status Highlight Card */}
                        <Card className="border-primary/20 bg-primary/5">
                            <CardContent className="p-5">
                                <div className="grid gap-4 sm:grid-cols-3">
                                    <div>
                                        <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Status Terkini</span>
                                        <div className="text-foreground mt-1.5 flex items-center gap-1.5 font-bold">
                                            <StatusBadge status={document.status_terkini} size="sm" />
                                        </div>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                                            Posisi Berkas Fisik / Unit
                                        </span>
                                        <p className="text-foreground mt-1.5 flex items-center gap-1.5 text-sm font-bold">
                                            <MapPin className="text-primary size-4 shrink-0" />
                                            <span>{latestTracking?.posisi_berkas || 'Subbag Keuangan Fakultas'}</span>
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                                            Pembaruan Terakhir
                                        </span>
                                        <p className="text-muted-foreground mt-1.5 flex items-center gap-1.5 text-xs">
                                            <Clock className="size-3.5" />
                                            <span className="text-foreground font-medium">
                                                {latestTracking?.waktu_update || document.updated_at
                                                    ? new Intl.DateTimeFormat('id-ID', {
                                                          dateStyle: 'medium',
                                                          timeStyle: 'short',
                                                      }).format(new Date(latestTracking?.waktu_update || document.updated_at))
                                                    : '-'}
                                            </span>
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>                        {/* Interactive Tabs Header */}
                        <div className="border-border flex border-b overflow-x-auto no-scrollbar">
                            <button
                                type="button"
                                onClick={() => setActiveTab('timeline')}
                                className={`flex flex-1 sm:flex-initial items-center justify-center gap-1.5 sm:gap-2 border-b-2 px-2 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold transition-colors text-center whitespace-nowrap ${
                                    activeTab === 'timeline'
                                        ? 'border-primary text-primary'
                                        : 'text-muted-foreground hover:text-foreground border-transparent'
                                }`}
                            >
                                <Clock className="size-3.5 sm:size-4 shrink-0" />
                                <span>
                                    <span className="hidden sm:inline">Riwayat Status</span>
                                    <span className="sm:hidden">Riwayat</span> ({document.status_timeline?.length ?? 0})
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('spj')}
                                className={`flex flex-1 sm:flex-initial items-center justify-center gap-1.5 sm:gap-2 border-b-2 px-2 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold transition-colors text-center whitespace-nowrap ${
                                    activeTab === 'spj'
                                        ? 'border-primary text-primary'
                                        : 'text-muted-foreground hover:text-foreground border-transparent'
                                }`}
                            >
                                <Receipt className="size-3.5 sm:size-4 shrink-0" />
                                <span>
                                    <span className="hidden sm:inline">Bukti SPJ & SBM</span>
                                    <span className="sm:hidden">SPJ & SBM</span> ({document.bukti_pengeluarans?.length ?? 0})
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('realisasi')}
                                className={`flex flex-1 sm:flex-initial items-center justify-center gap-1.5 sm:gap-2 border-b-2 px-2 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold transition-colors text-center whitespace-nowrap ${
                                    activeTab === 'realisasi'
                                        ? 'border-primary text-primary'
                                        : 'text-muted-foreground hover:text-foreground border-transparent'
                                }`}
                            >
                                <Landmark className="size-3.5 sm:size-4 shrink-0" />
                                <span>
                                    <span className="hidden sm:inline">Realisasi & SAKTI</span>
                                    <span className="sm:hidden">Realisasi</span>
                                </span>
                            </button>
                        </div>

                        {/* Tab Content 1: Status Tracking Timeline */}
                        {activeTab === 'timeline' && (
                            <div className="border-border/80 bg-card rounded-xl border p-4 sm:p-5 shadow-xs">
                                <div className="border-border/60 mb-4 flex flex-col gap-3 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <h3 className="text-foreground text-base font-bold">Log Riwayat Status & Catatan</h3>
                                        <p className="text-muted-foreground mt-0.5 text-xs">
                                            Rekam jejak setiap perpindahan status, petugas pemeriksa, posisi dokumen, dan catatan revisi
                                        </p>
                                    </div>
                                    <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs shadow-xs w-full sm:w-auto self-start sm:self-auto">
                                        <Link href={route('status-tracking.show', document.id)} className="w-full justify-center flex items-center gap-1.5">
                                            <span>Lihat Tracking Interaktif</span>
                                            <ArrowUpRight className="size-3.5 shrink-0" />
                                        </Link>
                                    </Button>
                                </div>
                                <StatusTimeline document={document} stages={stages} />
                            </div>
                        )}

                        {/* Tab Content 2: Bukti SPJ & Validasi SBM */}
                        {activeTab === 'spj' && (
                            <div className="bg-card space-y-4 rounded-xl border p-5 shadow-xs dark:border-neutral-800">
                                {/* SOP Workflow Guidance Banner (Addressing simulation feedback) */}
                                <div className="p-4 rounded-xl border bg-blue-50/70 border-blue-200 dark:bg-blue-950/30 dark:border-blue-900 flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200">
                                    <Sparkles className="size-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                                    <div className="space-y-1">
                                        <p className="font-semibold text-blue-950 dark:text-blue-100">
                                            Alur Dokumen: Proposal & RAB di Awal, SPJ/LPJ Pasca-Kegiatan (H+3)
                                        </p>
                                        <p className="text-[11px] leading-relaxed text-blue-800/90 dark:text-blue-300">
                                            Sebelum kegiatan dilaksanakan, mahasiswa mengunggah berkas <strong>Proposal & RAB</strong>. Setelah usulan diverifikasi dan disetujui hingga kegiatan selesai, mahasiswa menginput dan mengunggah bukti pengeluaran (SPJ) dalam batas waktu maksimal 3 hari kerja (H+3).
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                                    <div>
                                        <h3 className="text-foreground text-base font-bold">Bukti Pengeluaran & Validasi SBM</h3>
                                        <p className="text-muted-foreground text-xs">
                                            Daftar bukti kuitansi dan kesesuaian terhadap batas tarif Standar Biaya Masukan
                                        </p>
                                    </div>
                                    {isSpjUploaderRole ? (
                                        canAddSpj ? (
                                            <Dialog open={openSpjDialog} onOpenChange={(val) => { if (!val) handleCloseSpjDialog(); else setOpenSpjDialog(true); }}>
                                            <DialogTrigger asChild>
                                                <Button size="sm" className="gap-1.5 shadow-xs">
                                                    <Plus className="size-4" />
                                                    <span>Tambah Bukti SPJ</span>
                                                </Button>
                                            </DialogTrigger>
                                            <DialogContent className="max-w-lg p-0 gap-0 overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[85vh] rounded-2xl">
                                                <DialogHeader className="p-5 pb-4 border-b shrink-0 pr-12 text-left">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                                            <Receipt className="size-5" />
                                                        </div>
                                                        <div>
                                                            <DialogTitle className="text-base font-bold text-foreground">
                                                                Tambah Bukti Pengeluaran (SPJ)
                                                            </DialogTitle>
                                                            <DialogDescription className="text-xs text-muted-foreground pt-0.5">
                                                                Catat kuitansi pengeluaran riil dan kaitkan dengan acuan Standar Biaya Masukan.
                                                            </DialogDescription>
                                                        </div>
                                                    </div>
                                                </DialogHeader>

                                                <form onSubmit={handleSpjSubmit} className="flex flex-col flex-1 min-h-0">
                                                    <div className="p-5 space-y-4 overflow-y-auto flex-1">
                                                        {/* Ketentuan Berkas Guidance Alert */}
                                                        <div className="rounded-xl border border-blue-500/20 bg-blue-50/70 dark:bg-blue-950/20 dark:border-blue-900/40 p-3 text-xs text-blue-950 dark:text-blue-200 space-y-1">
                                                            <div className="flex items-center gap-1.5 font-semibold text-blue-700 dark:text-blue-300">
                                                                <Info className="size-3.5 shrink-0" />
                                                                <span>Ketentuan Berkas Kuitansi / Nota Belanja</span>
                                                            </div>
                                                            <p className="text-[11px] leading-relaxed text-blue-900/80 dark:text-blue-200/90">
                                                                Foto atau scan kuitansi harus <strong>jelas, tidak buram, dan tidak terpotong</strong>. Format berkas: <strong>PDF, JPG, JPEG, PNG</strong> (Maks 15 MB). Pastikan nominal, tanggal, dan stempel resmi toko terbaca.
                                                            </p>
                                                        </div>

                                                        {/* Acuan Validasi SBM */}
                                                        <div className="space-y-1.5">
                                                            <div className="flex items-center justify-between">
                                                                <Label htmlFor="standar_biaya_id" className="text-xs font-semibold">
                                                                    Acuan Validasi SBM
                                                                </Label>
                                                                <span className="text-[11px] text-muted-foreground font-normal">
                                                                    Opsional
                                                                </span>
                                                            </div>
                                                            <Select
                                                                value={spjForm.data.standar_biaya_id}
                                                                onValueChange={(val) => spjForm.setData('standar_biaya_id', val)}
                                                            >
                                                                <SelectTrigger id="standar_biaya_id" className="h-9 text-xs">
                                                                    <SelectValue placeholder="Pilih referensi standar biaya..." />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    {standarBiayaList.map((sbm) => (
                                                                        <SelectItem key={sbm.id} value={String(sbm.id)} className="text-xs">
                                                                            {sbm.uraian_belanja} (Maks: {formatCurrency(sbm.batas_tarif)} / {sbm.satuan})
                                                                        </SelectItem>
                                                                    ))}
                                                                </SelectContent>
                                                            </Select>

                                                            {/* SBM Selected Detail & Status */}
                                                            {selectedSpjSbm && (
                                                                <div className="rounded-lg border p-2.5 bg-muted/30 text-xs flex items-center justify-between gap-2 mt-1.5">
                                                                    <div className="space-y-0.5">
                                                                        <p className="text-[11px] text-muted-foreground">Batas Tarif Acuan SBM:</p>
                                                                        <p className="font-bold text-foreground">
                                                                            {formatCurrency(selectedSpjSbm.batas_tarif)}{' '}
                                                                            <span className="text-muted-foreground font-normal text-[11px]">/ {selectedSpjSbm.satuan}</span>
                                                                        </p>
                                                                    </div>
                                                                    <div>
                                                                        {isExceedingSbm ? (
                                                                            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold gap-1 text-[11px]">
                                                                                <AlertTriangle className="size-3" />
                                                                                Melebihi SBM
                                                                            </Badge>
                                                                        ) : (
                                                                            <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold gap-1 text-[11px]">
                                                                                <Check className="size-3" />
                                                                                Sesuai SBM
                                                                            </Badge>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            )}

                                                            {isExceedingSbm && selectedSpjSbm && (
                                                                <div className="rounded-lg border border-amber-300 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:border-amber-800 dark:text-amber-300 flex items-start gap-1.5 leading-snug">
                                                                    <AlertTriangle className="size-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                                                                    <span>
                                                                        <strong>Perhatian SBM:</strong> Pengeluaran ini melebihi batas tarif maksimal ({formatCurrency(selectedSpjSbm.batas_tarif)}). Bukti tetap dapat disimpan dengan penandaan <em>Melebihi SBM</em> untuk diverifikasi oleh staf keuangan.
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Jenis & Uraian Bukti */}
                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="jenis_bukti" className="text-xs font-semibold">
                                                                Jenis & Uraian Bukti <span className="text-destructive">*</span>
                                                            </Label>
                                                            <Input
                                                                id="jenis_bukti"
                                                                value={spjForm.data.jenis_bukti}
                                                                onChange={(e) => spjForm.setData('jenis_bukti', e.target.value)}
                                                                placeholder="Contoh: Kuitansi Konsumsi Rapat 50 Porsi"
                                                                className="h-9 text-xs"
                                                                required
                                                            />
                                                            {spjForm.errors.jenis_bukti && (
                                                                <p className="text-destructive text-[11px] font-semibold flex items-center gap-1">
                                                                    <AlertCircle className="size-3 shrink-0" />
                                                                    <span>{spjForm.errors.jenis_bukti}</span>
                                                                </p>
                                                            )}
                                                        </div>

                                                        {/* Nominal Pengeluaran */}
                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="nominal" className="text-xs font-semibold">
                                                                Nominal Pengeluaran (Rp) <span className="text-destructive">*</span>
                                                            </Label>
                                                            <div className="relative">
                                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground select-none">
                                                                    Rp
                                                                </span>
                                                                <Input
                                                                    id="nominal"
                                                                    type="number"
                                                                    min="0"
                                                                    max="999999999999"
                                                                    step="any"
                                                                    value={spjForm.data.nominal}
                                                                    onChange={(e) => spjForm.setData('nominal', e.target.value)}
                                                                    placeholder="Contoh: 2400000"
                                                                    className="h-9 pl-9 text-xs font-semibold"
                                                                    required
                                                                />
                                                            </div>
                                                            {spjNominalNum > 0 && (
                                                                <p className="text-[11px] text-muted-foreground">
                                                                    Terbilang: <span className="text-foreground font-semibold">{formatCurrency(spjNominalNum)}</span>
                                                                </p>
                                                            )}
                                                            {spjForm.errors.nominal && (
                                                                <p className="text-destructive text-[11px] font-semibold flex items-center gap-1">
                                                                    <AlertCircle className="size-3 shrink-0" />
                                                                    <span>{spjForm.errors.nominal}</span>
                                                                </p>
                                                            )}
                                                        </div>

                                                        {/* Unggah Berkas Kuitansi */}
                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="file_digital" className="text-xs font-semibold flex items-center gap-1.5">
                                                                <FileUp className="size-3.5 text-primary" />
                                                                <span>Unggah Foto / Berkas Kuitansi (PDF / JPG / PNG) <span className="text-destructive">*</span></span>
                                                            </Label>

                                                            {!spjFilePreview ? (
                                                                <label
                                                                    htmlFor="file_digital"
                                                                    className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/40 p-4 cursor-pointer transition-colors text-center"
                                                                >
                                                                    <div className="size-9 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                                                                        <FileUp className="size-4" />
                                                                    </div>
                                                                    <div className="space-y-0.5">
                                                                        <p className="text-xs font-semibold text-foreground">Klik untuk memilih berkas kuitansi</p>
                                                                        <p className="text-[11px] text-muted-foreground">PDF, JPG, JPEG, atau PNG (Maks. 15 MB)</p>
                                                                    </div>
                                                                    <input
                                                                        id="file_digital"
                                                                        type="file"
                                                                        accept=".pdf,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf"
                                                                        onChange={handleSpjFileSelect}
                                                                        className="hidden"
                                                                    />
                                                                </label>
                                                            ) : (
                                                                <div className="rounded-xl border p-3 bg-muted/20 space-y-2">
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                                            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                                                                {spjFilePreview.isImage ? <Eye className="size-4" /> : <FileText className="size-4" />}
                                                                            </div>
                                                                            <div className="min-w-0">
                                                                                <p className="text-xs font-semibold truncate text-foreground">{spjFilePreview.name}</p>
                                                                                <p className="text-[11px] text-muted-foreground">{spjFilePreview.size}</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                                            <label
                                                                                htmlFor="file_digital_replace"
                                                                                className="text-xs font-medium text-primary hover:underline cursor-pointer px-2 py-1"
                                                                            >
                                                                                Ganti
                                                                                <input
                                                                                    id="file_digital_replace"
                                                                                    type="file"
                                                                                    accept=".pdf,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf"
                                                                                    onChange={handleSpjFileSelect}
                                                                                    className="hidden"
                                                                                />
                                                                            </label>
                                                                            <Button
                                                                                type="button"
                                                                                variant="ghost"
                                                                                size="sm"
                                                                                onClick={handleRemoveSpjFile}
                                                                                className="h-7 text-xs text-destructive hover:bg-destructive/10 gap-1 px-2"
                                                                            >
                                                                                <Trash2 className="size-3.5" />
                                                                                <span>Hapus</span>
                                                                            </Button>
                                                                        </div>
                                                                    </div>
                                                                    {spjFilePreview.isImage && spjFilePreview.url && (
                                                                        <div className="rounded-lg border overflow-hidden bg-background p-1.5 flex justify-center">
                                                                            <img
                                                                                src={spjFilePreview.url}
                                                                                alt="Preview Kuitansi"
                                                                                className="max-h-36 rounded object-contain w-auto"
                                                                            />
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}

                                                            {spjFileError && (
                                                                <p className="text-destructive text-[11px] font-semibold flex items-center gap-1">
                                                                    <AlertCircle className="size-3 shrink-0" />
                                                                    <span>{spjFileError}</span>
                                                                </p>
                                                            )}
                                                            {spjForm.errors.file_digital && (
                                                                <p className="text-destructive text-[11px] font-semibold flex items-center gap-1">
                                                                    <AlertCircle className="size-3 shrink-0" />
                                                                    <span>{spjForm.errors.file_digital}</span>
                                                                </p>
                                                            )}
                                                        </div>

                                                        {/* Catatan Verifikasi Fisik */}
                                                        <div className="flex items-center gap-2 rounded-lg bg-muted/40 p-2.5 text-[11px] text-muted-foreground border">
                                                            <ShieldCheck className="size-4 text-primary shrink-0" />
                                                            <span>Kuitansi fisik asli disimpan untuk diserahkan ke Subbag Keuangan saat pemeriksaan berkas fisik.</span>
                                                        </div>
                                                    </div>

                                                    {/* Dialog Footer - ALWAYS VISIBLE */}
                                                    <DialogFooter className="p-4 px-5 border-t bg-muted/30 dark:bg-muted/10 flex flex-row items-center justify-end gap-2.5 shrink-0">
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={handleCloseSpjDialog}
                                                            className="h-9 px-4 text-xs font-medium"
                                                        >
                                                            Batal
                                                        </Button>
                                                        <Button
                                                            type="submit"
                                                            size="sm"
                                                            disabled={spjForm.processing}
                                                            className="h-9 px-4 gap-1.5 text-xs font-semibold shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                                                        >
                                                            <Send className="size-3.5" />
                                                            <span>{spjForm.processing ? 'Menyimpan...' : 'Simpan Bukti SPJ'}</span>
                                                        </Button>
                                                    </DialogFooter>
                                                </form>
                                            </DialogContent>
                                        </Dialog>
                                ) : (
                                    <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-400 font-medium">
                                        <Lock className="size-3.5 shrink-0" />
                                        <span>
                                            {isSpjLockedAfterSubmission
                                                ? 'Bukti SPJ terkunci (berkas telah diteruskan ke PPK / SAKTI / Dana Cair)'
                                                : document.status_terkini === 'Ditolak'
                                                  ? 'Pengajuan ditolak — unggah bukti SPJ tidak tersedia'
                                                  : 'Unggah SPJ dikunci hingga kegiatan disetujui Pimpinan'}
                                        </span>
                                    </div>
                                )
                            ) : (
                                <Badge variant="outline" className="text-xs bg-muted/40">
                                    Role Verifikator (Pemeriksaan Berkas)
                                </Badge>
                            )}
                                </div>

                                {/* Callout for Pengusul when Activity is Approved & Running, or in SPJ Revision */}
                                {(document.status_terkini === 'Disetujui, Kegiatan Berjalan' || document.is_spj_revision) && (
                                    <div
                                        className={`rounded-xl border p-4 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-2xs ${
                                            document.is_spj_revision
                                                ? 'border-rose-400 bg-rose-50/80 dark:border-rose-800 dark:bg-rose-950/30'
                                                : hasBuktiSpj
                                                  ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
                                                  : 'border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30'
                                        }`}
                                    >
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 font-bold text-foreground">
                                                {document.is_spj_revision ? (
                                                    <AlertTriangle className="size-4 text-rose-600 dark:text-rose-400 shrink-0" />
                                                ) : hasBuktiSpj ? (
                                                    <Sparkles className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                ) : (
                                                    <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
                                                )}
                                                <span>
                                                    {document.is_spj_revision
                                                        ? `Perbaikan Kuitansi SPJ Diperlukan (${jumlahBuktiSpj} bukti saat ini)`
                                                        : hasBuktiSpj
                                                          ? `Bukti SPJ Terlampir (${jumlahBuktiSpj} berkas) — ${canAddSpj ? 'Siap Diserahkan ke Subbag Keuangan' : 'Kuitansi Siap Diverifikasi'}`
                                                          : canAddSpj
                                                            ? 'Wajib Unggah Bukti Pengeluaran (Kuitansi / Nota Belanja)'
                                                            : 'Menunggu Pengusul Mengunggah Bukti SPJ'}
                                                </span>
                                            </div>
                                            <p className="text-[11px] leading-relaxed text-muted-foreground">
                                                {document.is_spj_revision
                                                    ? 'Verifikator keuangan meminta perbaikan berkas kuitansi belanja riil kegiatan. Silakan tambah atau sesuaikan bukti di bawah, lalu serahkan kembali berkas SPJ ke Subbag Keuangan.'
                                                    : hasBuktiSpj
                                                      ? canAddSpj
                                                        ? 'Seluruh kuitansi/nota yang diunggah siap diverifikasi. Klik "Serahkan SPJ ke Subbag Keuangan" untuk mengirimkan berkas.'
                                                        : 'Seluruh bukti kuitansi dan nota belanja diunggah secara mandiri oleh mahasiswa/unit pengusul. Silakan periksa validasi batas tarif SBM pada daftar di bawah.'
                                                      : canAddSpj
                                                        ? 'Pengusul wajib mengunggah minimal satu berkas bukti belanja sebelum berkas dapat diserahkan ke Subbag Keuangan atau diteruskan ke PPK.'
                                                        : 'Pengusul (mahasiswa) wajib mengunggah minimal satu bukti kuitansi riil sebelum berkas dapat diproses ke verifikasi lanjutan.'}
                                            </p>
                                        </div>
                                        {canAddSpj && (
                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                <Button
                                                    size="sm"
                                                    onClick={() => setOpenSpjDialog(true)}
                                                    className={`h-8 gap-1.5 text-xs font-semibold shadow-xs ${
                                                        document.is_spj_revision
                                                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                                            : hasBuktiSpj
                                                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                              : 'bg-amber-600 hover:bg-amber-700 text-white'
                                                    }`}
                                                >
                                                    <Plus className="size-3.5" />
                                                    <span>Tambah Bukti SPJ</span>
                                                </Button>
                                                {isApplicant && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={handleSubmitSpjToFinance}
                                                        disabled={isSubmittingSpj || !hasBuktiSpj}
                                                        className={`h-8 gap-1.5 text-xs font-semibold ${
                                                            document.is_spj_revision
                                                                ? 'border-rose-600 text-rose-700 hover:bg-rose-100 dark:border-rose-500 dark:text-rose-300 dark:hover:bg-rose-950/50'
                                                                : 'border-emerald-600 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500 dark:text-emerald-300 dark:hover:bg-emerald-950/50'
                                                        }`}
                                                        title={!hasBuktiSpj ? "Unggah minimal satu kuitansi terlebih dahulu" : "Kirimkan berkas SPJ ke Subbag Keuangan"}
                                                    >
                                                        <Send className="size-3.5" />
                                                        <span>{isSubmittingSpj ? 'Mengirimkan...' : document.is_spj_revision ? 'Kirimkan Ulang Berkas SPJ' : 'Serahkan SPJ ke Subbag Keuangan'}</span>
                                                    </Button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Quick link to Bukti Pengeluaran Module */}
                                <div className="flex items-center justify-between pt-1">
                                    <div className="text-muted-foreground text-xs">
                                        Total {document.bukti_pengeluarans?.length || 0} bukti kuitansi tercatat
                                    </div>
                                    <Link
                                        href="/bukti-pengeluaran"
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                                    >
                                        <span>Buka Menu Rekap Bukti Pengeluaran Fakultas</span>
                                        <ArrowUpRight className="size-3" />
                                    </Link>
                                </div>

                                {!document.bukti_pengeluarans || document.bukti_pengeluarans.length === 0 ? (
                                    <div className="text-muted-foreground rounded-lg border border-dashed p-8 text-center">
                                        <Receipt className="mx-auto size-8 opacity-40" />
                                        <p className="mt-2 text-sm">Belum ada bukti pengeluaran SPJ yang tercatat.</p>
                                    </div>
                                ) : (
                                    <div className="divide-y rounded-lg border">
                                        {document.bukti_pengeluarans.map((bukti) => (
                                            <div
                                                key={bukti.id}
                                                className="flex flex-col gap-2 p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                                            >
                                                <div>
                                                    <p className="text-foreground text-sm font-semibold">{bukti.jenis_bukti}</p>
                                                    {bukti.standar_biaya && (
                                                        <p className="text-muted-foreground mt-0.5">
                                                            Acuan SBM: {bukti.standar_biaya.uraian_belanja} (Maks:{' '}
                                                            {formatCurrency(bukti.standar_biaya.batas_tarif)})
                                                        </p>
                                                    )}
                                                    <div className="mt-1 flex flex-wrap items-center gap-2">
                                                        <span className="bg-muted rounded px-1.5 py-0.5 font-medium">
                                                            Fisik: {bukti.status_fisik}
                                                        </span>
                                                        <span
                                                            className={`rounded px-1.5 py-0.5 font-semibold ${
                                                                bukti.status_validasi_sbm === 'Sesuai SBM'
                                                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                                                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                                            }`}
                                                        >
                                                            {bukti.status_validasi_sbm}
                                                        </span>
                                                        {bukti.file_digital && (
                                                            <a
                                                                href={bukti.file_digital_url || `/storage/${bukti.file_digital}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                                                            >
                                                                <FileText className="size-3" />
                                                                <span>Lihat Berkas SPJ</span>
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-foreground text-sm font-extrabold">{formatCurrency(bukti.nominal)}</span>
                                                    {canAddSpj && (
                                                        <Button
                                                            size="icon"
                                                            variant="ghost"
                                                            className="text-destructive hover:bg-destructive/10 size-7"
                                                            onClick={() => {
                                                                if (confirm('Hapus bukti pengeluaran ini?')) {
                                                                    spjForm.delete(
                                                                        route('dokumen-pengajuan.bukti-pengeluaran.destroy', [document.id, bukti.id]),
                                                                    );
                                                                }
                                                            }}
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Tab Content 3: Realisasi & SAKTI */}
                        {activeTab === 'realisasi' && (
                            <div className="bg-card space-y-4 rounded-xl border p-5 shadow-xs dark:border-neutral-800">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <Landmark className="size-5 text-primary" />
                                            <h3 className="text-foreground text-base font-bold">Pencatatan Realisasi Anggaran & Modul SAKTI</h3>
                                        </div>
                                        <p className="text-muted-foreground text-xs mt-0.5">
                                            Integrasi pencatatan pencairan dana, akun MAK belanja, nomor SP2D Kemenkeu, dan rekonsiliasi SPJ tanpa rekap manual
                                        </p>
                                    </div>
                                    {canInputRealisasi ? (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                asChild
                                                className="h-8 gap-1.5 text-xs font-semibold border-blue-500/40 text-blue-700 hover:bg-blue-50 hover:text-blue-800 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-950/50 shadow-xs"
                                            >
                                                <a href={PORTAL_SAKTI_URL} target="_blank" rel="noopener noreferrer">
                                                    <ExternalLink className="size-3.5" />
                                                    <span>Buka Portal SAKTI</span>
                                                </a>
                                            </Button>
                                            <Dialog open={openRealisasiDialog} onOpenChange={setOpenRealisasiDialog}>
                                                <DialogTrigger asChild>
                                                    <Button size="sm" className="h-8 gap-1.5 text-xs font-semibold shadow-xs">
                                                        <Landmark className="size-3.5" />
                                                        <span>{document.realisasi_anggaran ? 'Ubah Data SAKTI' : 'Catat Realisasi SAKTI'}</span>
                                                    </Button>
                                                </DialogTrigger>
                                            <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden shadow-2xl">
                                                <div className="p-5 pb-4 border-b bg-card shrink-0">
                                                    <DialogHeader>
                                                        <DialogTitle className="text-base font-bold flex items-center gap-2.5">
                                                            <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                                                                <Landmark className="size-4.5" />
                                                            </div>
                                                            <div>
                                                                <span>Pencatatan Realisasi SAKTI Kemenkeu</span>
                                                                <p className="text-xs text-muted-foreground font-normal mt-0.5">
                                                                    Rekam data pencairan riil untuk usulan <strong className="text-foreground font-semibold">{document.nomor_pengajuan}</strong>
                                                                </p>
                                                            </div>
                                                        </DialogTitle>
                                                    </DialogHeader>
                                                </div>

                                                <form onSubmit={handleRealisasiSubmit} className="flex flex-col flex-1 overflow-hidden">
                                                    <div className="p-5 space-y-4 overflow-y-auto max-h-[calc(90vh-140px)]">
                                                        {/* Direct External Link to Official Portal SAKTI Kemenkeu */}
                                                        <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                                            <div className="space-y-0.5">
                                                                <span className="font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                                                                    <Landmark className="size-3.5 shrink-0" />
                                                                    <span>Akses Langsung Portal SAKTI Kemenkeu RI</span>
                                                                </span>
                                                                <p className="text-[11px] text-muted-foreground">
                                                                    Buka portal resmi SAKTI di tab baru untuk memproses SPP/SPM/SP2D sebelum mencatat hasil realisasinya di sini.
                                                                </p>
                                                            </div>
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                asChild
                                                                className="h-7.5 shrink-0 gap-1.5 text-xs font-semibold border-blue-500/40 bg-background text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-950/50"
                                                            >
                                                                <a href={PORTAL_SAKTI_URL} target="_blank" rel="noopener noreferrer">
                                                                    <ExternalLink className="size-3" />
                                                                    <span>sakti.kemenkeu.go.id</span>
                                                                </a>
                                                            </Button>
                                                        </div>

                                                        {/* Auto-Calculation Quick Action Banner */}
                                                        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs space-y-2.5">
                                                            <div className="flex items-center justify-between text-xs">
                                                                <span className="font-semibold text-primary flex items-center gap-1.5">
                                                                    <Sparkles className="size-3.5 text-primary" />
                                                                    <span>Tarik Cepat Otomatis (Anti-Rekap Manual)</span>
                                                                </span>
                                                                <span className="text-[11px] text-muted-foreground">
                                                                    {document.bukti_pengeluarans?.length || 0} Bukti SPJ terlampir
                                                                </span>
                                                            </div>
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-7.5 text-xs bg-background hover:bg-primary/10 hover:text-primary hover:border-primary/40 font-medium transition-colors"
                                                                    onClick={() => {
                                                                        realisasiForm.setData('total_realisasi', String(Math.round(Number(document.total_usulan))));
                                                                    }}
                                                                >
                                                                    <FileText className="size-3 mr-1 text-primary" />
                                                                    <span>Gunakan Pagu Usulan ({formatCurrency(document.total_usulan)})</span>
                                                                </Button>
                                                                {totalNominalSpj > 0 && (
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="h-7.5 text-xs bg-background hover:bg-emerald-500/10 hover:text-emerald-700 hover:border-emerald-500/40 font-medium transition-colors dark:hover:text-emerald-300"
                                                                        onClick={() => {
                                                                            realisasiForm.setData('total_realisasi', String(Math.round(totalNominalSpj)));
                                                                        }}
                                                                    >
                                                                        <Receipt className="size-3 mr-1 text-emerald-600" />
                                                                        <span>Salin Total Kuitansi SPJ ({formatCurrency(totalNominalSpj)})</span>
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                                                            {/* Kategori Akun Belanja (MAK DJPb / SAKTI) */}
                                                            <div className="space-y-1.5 sm:col-span-2">
                                                                <div className="flex items-center justify-between">
                                                                    <Label htmlFor="kategori_akun" className="text-xs font-semibold">
                                                                        Kategori Akun Belanja (MAK DJPb / SAKTI) <span className="text-destructive">*</span>
                                                                    </Label>
                                                                    <span className="text-[10px] text-muted-foreground font-medium">Standar DJPb Kemenkeu</span>
                                                                </div>
                                                                <Select
                                                                    value={realisasiForm.data.kategori_akun}
                                                                    onValueChange={(val) => realisasiForm.setData('kategori_akun', val)}
                                                                >
                                                                    <SelectTrigger id="kategori_akun" className="h-8 text-xs w-full bg-background">
                                                                        <SelectValue placeholder="Pilih Akun Belanja SAKTI" />
                                                                    </SelectTrigger>
                                                                    <SelectContent className="max-h-72">
                                                                        {KODE_AKUN_GROUPS.map((group) => (
                                                                            <SelectGroup key={group}>
                                                                                <SelectLabel className="text-[11px] font-bold text-primary">{group}</SelectLabel>
                                                                                {KODE_AKUN_LIST.filter((item) => item.group === group).map((item) => (
                                                                                    <SelectItem key={item.code} value={item.fullLabel} className="text-xs">
                                                                                        <span className="font-semibold">{item.code}</span> - {item.nama}
                                                                                    </SelectItem>
                                                                                ))}
                                                                            </SelectGroup>
                                                                        ))}
                                                                    </SelectContent>
                                                                </Select>
                                                                {selectedRealisasiAkun && (
                                                                    <div className="rounded-lg border border-primary/20 bg-primary/5 p-2.5 text-xs text-muted-foreground flex items-start gap-2.5 mt-1">
                                                                        <Info className="size-3.5 text-primary shrink-0 mt-0.5" />
                                                                        <div className="space-y-0.5 flex-1">
                                                                            <div className="flex items-center gap-2">
                                                                                <span className="font-semibold text-foreground text-xs">{selectedRealisasiAkun.fullLabel}</span>
                                                                            </div>
                                                                            <p className="text-[11px] leading-relaxed text-foreground/80">{selectedRealisasiAkun.deskripsi}</p>
                                                                            {selectedRealisasiAkun.contoh && (
                                                                                <p className="text-[10px] text-primary font-medium pt-0.5">
                                                                                    <strong>Contoh:</strong> {selectedRealisasiAkun.contoh}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Nilai Realisasi SP2D */}
                                                            <div className="space-y-1.5">
                                                                <Label htmlFor="total_realisasi" className="text-xs font-semibold">
                                                                    Nilai Realisasi SP2D (Rp) <span className="text-destructive">*</span>
                                                                </Label>
                                                                <div className="relative">
                                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground pointer-events-none">
                                                                        Rp
                                                                    </span>
                                                                    <Input
                                                                        id="total_realisasi"
                                                                        type="number"
                                                                        min="0"
                                                                        max="999999999999"
                                                                        step="any"
                                                                        value={realisasiForm.data.total_realisasi}
                                                                        onChange={(e) => realisasiForm.setData('total_realisasi', e.target.value)}
                                                                        placeholder="Contoh: 17500000"
                                                                        className="h-8 pl-9 text-xs font-mono font-semibold bg-background"
                                                                        required
                                                                    />
                                                                </div>
                                                                {realisasiForm.data.total_realisasi && !isNaN(Number(realisasiForm.data.total_realisasi)) && Number(realisasiForm.data.total_realisasi) > 0 && (
                                                                    <p className="text-[10.5px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                                                                        <Check className="size-3 shrink-0" />
                                                                        <span>Terbilang: {formatCurrency(realisasiForm.data.total_realisasi)}</span>
                                                                    </p>
                                                                )}
                                                                {realisasiForm.errors.total_realisasi && (
                                                                    <p className="text-destructive text-[11px] font-semibold">{realisasiForm.errors.total_realisasi}</p>
                                                                )}
                                                            </div>

                                                            {/* Nomor SPBy / SPP / SP2D SAKTI */}
                                                            <div className="space-y-1.5">
                                                                <Label htmlFor="nomor_sp2d" className="text-xs font-semibold">
                                                                    Nomor SPBy / SPP / SP2D SAKTI
                                                                </Label>
                                                                <Input
                                                                    id="nomor_sp2d"
                                                                    value={realisasiForm.data.nomor_sp2d}
                                                                    onChange={(e) => realisasiForm.setData('nomor_sp2d', e.target.value)}
                                                                    placeholder="Contoh: SP2D/2026/0411"
                                                                    className="h-8 text-xs font-mono bg-background"
                                                                />
                                                                <p className="text-[10px] text-muted-foreground">
                                                                    Nomor referensi bukti dari aplikasi SAKTI.
                                                                </p>
                                                            </div>

                                                            {/* Tanggal Terbit SP2D / Pencairan */}
                                                            <div className="space-y-1.5">
                                                                <Label htmlFor="tgl_pencairan" className="text-xs font-semibold">
                                                                    Tanggal Terbit SP2D / Pencairan <span className="text-destructive">*</span>
                                                                </Label>
                                                                <div className="relative">
                                                                    <Calendar className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                                                                    <Input
                                                                        id="tgl_pencairan"
                                                                        type="date"
                                                                        value={realisasiForm.data.tgl_pencairan}
                                                                        onChange={(e) => realisasiForm.setData('tgl_pencairan', e.target.value)}
                                                                        className="h-8 pl-8 text-xs font-mono dark:[color-scheme:dark] [color-scheme:light] bg-background w-full"
                                                                        required
                                                                    />
                                                                </div>
                                                                {realisasiForm.data.tgl_pencairan && (
                                                                    <p className="text-[10.5px] text-muted-foreground flex items-center gap-1 font-medium">
                                                                        <Check className="size-3 text-primary shrink-0" />
                                                                        <span>{formatIndonesianDate(realisasiForm.data.tgl_pencairan)}</span>
                                                                    </p>
                                                                )}
                                                            </div>

                                                            {/* Status Pencairan SAKTI */}
                                                            <div className="space-y-1.5">
                                                                <Label htmlFor="status_pencairan" className="text-xs font-semibold">
                                                                    Status Pencairan SAKTI <span className="text-destructive">*</span>
                                                                </Label>
                                                                <Select
                                                                    value={realisasiForm.data.status_pencairan}
                                                                    onValueChange={(val) => realisasiForm.setData('status_pencairan', val)}
                                                                >
                                                                    <SelectTrigger id="status_pencairan" className="h-8 text-xs w-full bg-background">
                                                                        <SelectValue placeholder="Pilih status" />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                        <SelectItem value="Dana Cair (SP2D Selesai)" className="text-xs font-medium">
                                                                            Dana Cair (SP2D Selesai)
                                                                        </SelectItem>
                                                                        <SelectItem value="Diproses di SAKTI" className="text-xs font-medium">
                                                                            Diproses di SAKTI
                                                                        </SelectItem>
                                                                        <SelectItem value="SPM Diterbitkan" className="text-xs font-medium">
                                                                            SPM Diterbitkan
                                                                        </SelectItem>
                                                                        <SelectItem value="Pending Rekonsiliasi" className="text-xs font-medium">
                                                                            Pending Rekonsiliasi
                                                                        </SelectItem>
                                                                    </SelectContent>
                                                                </Select>
                                                                <p className="text-[10px] text-muted-foreground">
                                                                    Progres pencairan oleh Staf Keuangan.
                                                                </p>
                                                            </div>

                                                            {/* Catatan / Ringkasan SPJ & SAKTI */}
                                                            <div className="space-y-1.5 sm:col-span-2">
                                                                <Label htmlFor="catatan" className="text-xs font-semibold">
                                                                    Catatan / Ringkasan SPJ & SAKTI
                                                                </Label>
                                                                <textarea
                                                                    id="catatan"
                                                                    rows={2}
                                                                    className="border-input placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border bg-background px-3 py-2 text-xs shadow-xs focus-visible:ring-1 focus-visible:outline-none"
                                                                    placeholder="Keterangan transfer, nomor rekening penampung, atau detail rekonsiliasi kas..."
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
                                                        </div>
                                                    </div>

                                                    {/* Fixed Footer */}
                                                    <div className="p-4 px-6 border-t bg-muted/20 flex items-center justify-end gap-2 shrink-0">
                                                        <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => setOpenRealisasiDialog(false)}>
                                                            Batal
                                                        </Button>
                                                        <Button type="submit" size="sm" disabled={realisasiForm.processing} className="h-8 gap-1.5 text-xs font-semibold shadow-xs">
                                                            <CheckCircle2 className="size-3.5" />
                                                            <span>{realisasiForm.processing ? 'Menyimpan...' : 'Simpan Realisasi SAKTI'}</span>
                                                        </Button>
                                                    </div>
                                                </form>
                                            </DialogContent>
                                        </Dialog>
                                        </div>
                                    ) : isPimpinan ? (
                                        <span className="border-border bg-muted/60 text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium">
                                            <Eye className="size-3.5 text-primary" />
                                            <span>Mode Pemantauan Pimpinan (Read-Only)</span>
                                        </span>
                                    ) : null}
                                </div>

                                {document.realisasi_anggaran ? (
                                    <div className="space-y-4">
                                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                            <div className="bg-muted/20 rounded-xl border p-4 space-y-1">
                                                <span className="text-muted-foreground text-xs font-medium">Nilai Realisasi SP2D</span>
                                                <p className="text-foreground text-xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                                                    {formatCurrency(document.realisasi_anggaran.total_realisasi)}
                                                </p>
                                                <p className="text-[10px] text-muted-foreground">
                                                    Pagu usulan: {formatCurrency(document.total_usulan)}
                                                </p>
                                            </div>

                                            <div className="bg-muted/20 rounded-xl border p-4 space-y-1">
                                                <span className="text-muted-foreground text-xs font-medium">Status Modul SAKTI</span>
                                                <p className="text-sm font-bold text-teal-700 dark:text-teal-400">
                                                    {document.realisasi_anggaran.status_pencairan}
                                                </p>
                                                {document.realisasi_anggaran.tgl_pencairan && (
                                                    <p className="text-[10px] text-muted-foreground">
                                                        SP2D Terbit: {formatDate(document.realisasi_anggaran.tgl_pencairan)}
                                                    </p>
                                                )}
                                            </div>

                                            <div className="bg-muted/20 rounded-xl border p-4 space-y-1">
                                                <span className="text-muted-foreground text-xs font-medium">Nomor Referensi SAKTI</span>
                                                <p className="text-sm font-bold font-mono text-foreground truncate">
                                                    {(document.realisasi_anggaran as any).nomor_sp2d || 'SP2D/2026/OTOMATIS'}
                                                </p>
                                                <p className="text-[10px] text-muted-foreground">Nomor arsip Staf Keuangan</p>
                                            </div>

                                            <div className="bg-muted/20 rounded-xl border p-4 space-y-1">
                                                <span className="text-muted-foreground text-xs font-medium">Efisiensi / Sisa Pagu</span>
                                                {(() => {
                                                    const sisa = Number(document.total_usulan) - Number(document.realisasi_anggaran.total_realisasi);
                                                    return (
                                                        <>
                                                            <p className={`text-xl font-extrabold font-mono ${sisa >= 0 ? 'text-indigo-700 dark:text-indigo-400' : 'text-amber-700 dark:text-amber-400'}`}>
                                                                {formatCurrency(Math.abs(sisa))}
                                                            </p>
                                                            <p className="text-[10px] text-muted-foreground">
                                                                {sisa >= 0 ? 'Saldo dikembalikan ke pagu prodi' : 'Realisasi melebihi usulan awal'}
                                                            </p>
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        </div>

                                        {(() => {
                                            const catatanRealisasi = getRealisasiCatatan(document.realisasi_anggaran);
                                            return (
                                                <div className="rounded-xl border bg-muted/30 p-4 text-xs space-y-2">
                                                    <div className={cn('flex flex-wrap items-center justify-between gap-2', catatanRealisasi && 'border-b pb-2')}>
                                                        <span className="font-semibold text-foreground">Akun Belanja SAKTI:</span>
                                                        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold text-[11px]">
                                                            {document.realisasi_anggaran.kategori_akun || '521211 - Belanja Bahan / Operasional'}
                                                        </span>
                                                    </div>
                                                    {catatanRealisasi && (
                                                        <div className="pt-1 text-muted-foreground leading-relaxed">
                                                            <strong className="text-foreground">Catatan Rekapitulasi SPJ:</strong>{' '}
                                                            {catatanRealisasi}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    </div>
                                ) : (
                                    <div className="text-muted-foreground rounded-lg border border-dashed p-8 text-center space-y-2">
                                        <Landmark className="mx-auto size-8 opacity-40" />
                                        <p className="text-sm font-medium">Belum ada data pencairan SAKTI yang dicatat.</p>
                                        <p className="text-xs text-muted-foreground max-w-md mx-auto">
                                            {isPimpinan
                                                ? 'Menunggu Staf Keuangan merekam data pencairan SP2D / SAKTI untuk dokumen ini. Pimpinan dapat memantau perkembangan serapan anggaran setelah data dicatat.'
                                                : 'Staf keuangan dapat mengakses Portal SAKTI Kemenkeu dan mengklik tombol "Catat Realisasi SAKTI" di atas untuk menyinkronkan data kuitansi SPJ ke modul pencairan anggaran secara otomatis tanpa perlu rekap manual.'}
                                        </p>
                                        {canInputRealisasi && (
                                            <div className="pt-2">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    asChild
                                                    className="h-8 gap-1.5 text-xs font-semibold border-blue-500/40 text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-950/50"
                                                >
                                                    <a href={PORTAL_SAKTI_URL} target="_blank" rel="noopener noreferrer">
                                                        <ExternalLink className="size-3.5" />
                                                        <span>Buka Portal SAKTI Kemenkeu (sakti.kemenkeu.go.id)</span>
                                                    </a>
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Right Column (1 Col): Document Meta & Applicant Info */}
                    <div className="space-y-6">
                        {/* Financial Information Card */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-muted-foreground text-sm font-bold tracking-wider uppercase">
                                    Rincian Usulan Anggaran
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4 text-xs">
                                <div>
                                    <span className="text-muted-foreground">Total Usulan Dana:</span>
                                    <p className="text-foreground mt-0.5 text-2xl font-extrabold">{formatCurrency(document.total_usulan)}</p>
                                </div>

                                <div className="space-y-2 border-t pt-3">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Unit / Prodi:</span>
                                        <span className="text-foreground text-right font-semibold">{document.unit_pengusul || document.user?.unit || '-'}</span>
                                    </div>
                                    <div className="flex justify-between items-start gap-2">
                                        <span className="text-muted-foreground">Kode Akun (MAK):</span>
                                        <span className="text-foreground text-right font-semibold text-[11px] bg-muted/60 px-2 py-0.5 rounded border">
                                            {document.kode_akun || '521211 - Belanja Bahan'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Target IKU:</span>
                                        <span className="text-foreground text-right font-semibold">{document.iku_target || 'IKU 1: Kesiapan Lulusan'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Tanggal Pelaksanaan:</span>
                                        <span className="text-foreground text-right font-semibold">{formatDate(document.tgl_pelaksanaan)}</span>
                                    </div>
                                </div>

                                <div className="border-t pt-3">
                                    <span className="text-muted-foreground">Uraian Kegiatan:</span>
                                    <p className="text-foreground bg-muted/30 mt-1 rounded-md border p-2.5 leading-relaxed whitespace-pre-line">
                                        {document.uraian}
                                    </p>
                                </div>

                                <div className="border-t pt-3 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground font-semibold text-xs">Lampiran Berkas Kegiatan:</span>
                                        <Badge variant="outline" className="text-[10px]">2 Berkas Terpisah</Badge>
                                    </div>

                                    {/* 1. KAK / TOR / Proposal Kegiatan (dilengkapi RAB) */}
                                    <div className="p-2.5 rounded-lg border bg-muted/20 space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                                                <FileText className="size-3 text-blue-600 dark:text-blue-400" />
                                                <span>1. KAK / TOR / Proposal & RAB</span>
                                            </span>
                                            <Badge variant="secondary" className="text-[9px] px-1.5 py-0 bg-blue-500/10 text-blue-700 dark:text-blue-300">
                                                Wajib PDF
                                            </Badge>
                                        </div>
                                        <ProposalPreviewModal
                                            document={document}
                                            triggerButton={
                                                <Button variant="outline" size="sm" className="w-full gap-1.5 border-primary/30 text-primary hover:bg-primary/5 font-semibold text-xs h-7.5">
                                                    <Eye className="size-3" />
                                                    <span>Tinjau Naskah Proposal & RAB</span>
                                                </Button>
                                            }
                                        />
                                        {document.file_proposal && (
                                            <Button asChild variant="ghost" size="sm" className="w-full gap-1.5 text-[11px] h-6 text-muted-foreground hover:text-foreground">
                                                <a href={route('dokumen-pengajuan.proposal.download', document.id)} download>
                                                    <Download className="size-3" />
                                                    <span>Unduh Berkas Proposal (.PDF)</span>
                                                </a>
                                            </Button>
                                        )}
                                    </div>

                                    {/* 2. Dokumen Pendukung Lainnya */}
                                    <div className="p-2.5 rounded-lg border bg-muted/20 space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                                                <Paperclip className="size-3 text-purple-600 dark:text-purple-400" />
                                                <span>2. Dokumen Pendukung Lainnya</span>
                                            </span>
                                            {document.file_pendukung ? (
                                                <Badge variant="secondary" className="text-[9px] px-1.5 py-0 bg-purple-500/10 text-purple-700 dark:text-purple-300">
                                                    Terlampir
                                                </Badge>
                                            ) : (
                                                <Badge variant="outline" className="text-[9px] px-1.5 py-0 text-muted-foreground">
                                                    Kosong
                                                </Badge>
                                            )}
                                        </div>
                                        <p className="text-[10px] text-muted-foreground">
                                            Undangan kegiatan, rincian anggaran spreadsheet, & berkas pendukung (PDF/Doc/XLS)
                                        </p>
                                        {document.file_pendukung ? (
                                            <div className="space-y-1 pt-0.5">
                                                <Button asChild variant="outline" size="sm" className="w-full gap-1.5 border-purple-500/30 text-purple-700 dark:text-purple-300 hover:bg-purple-500/5 font-semibold text-xs h-7.5">
                                                    <a href={route('dokumen-pengajuan.pendukung.view', document.id)} target="_blank" rel="noreferrer">
                                                        <Eye className="size-3" />
                                                        <span>Buka Dokumen Pendukung</span>
                                                    </a>
                                                </Button>
                                                <Button asChild variant="ghost" size="sm" className="w-full gap-1.5 text-[11px] h-6 text-muted-foreground hover:text-foreground">
                                                    <a href={route('dokumen-pengajuan.pendukung.download', document.id)} download>
                                                        <Download className="size-3" />
                                                        <span>Unduh Dokumen Pendukung</span>
                                                    </a>
                                                </Button>
                                            </div>
                                        ) : (
                                            <p className="text-[10px] text-muted-foreground italic text-center py-1">
                                                Tidak ada berkas pendukung yang dilampirkan
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Applicant User Card */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-muted-foreground text-sm font-bold tracking-wider uppercase">Data Pengusul</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-xs">
                                <div className="flex items-center gap-3">
                                    <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-full text-sm font-bold">
                                        {document.user?.name?.charAt(0) ?? 'U'}
                                    </div>
                                    <div>
                                        <p className="text-foreground text-sm font-bold">{document.user?.name}</p>
                                        <p className="text-muted-foreground">NIP/NIM: {document.user?.nip_nim ?? '-'}</p>
                                    </div>
                                </div>

                                <div className="text-muted-foreground space-y-2 border-t pt-3">
                                    <div className="flex items-center gap-2">
                                        <Building2 className="size-3.5 shrink-0" />
                                        <span>{document.user?.unit ?? 'Unit Kerja / Fakultas'}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <UserIcon className="size-3.5 shrink-0" />
                                        <span>Email: {document.user?.email}</span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            {/* Delete Confirmation Dialog */}
            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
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
                                Anda akan menghapus pengajuan <strong className="text-foreground">{document.nomor_pengajuan}</strong> (<span className="text-foreground">{document.nama_kegiatan}</span>).
                            </span>
                            <span className="block text-[11px] bg-destructive/10 text-destructive p-2.5 rounded-lg border border-destructive/20 text-left mt-2">
                                <strong>Perhatian:</strong> Dokumen yang berstatus <strong>{document.status_terkini}</strong> dapat dibatalkan atau dihapus. Seluruh data usulan, riwayat tracking, dan berkas proposal PDF akan dihapus secara permanen dari sistem dan tidak dapat dipulihkan.
                            </span>
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isDeleting}
                            onClick={() => setDeleteDialogOpen(false)}
                            className="text-xs"
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isDeleting}
                            onClick={handleDeleteDocument}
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

            {/* Pimpinan Decision Review Modal */}
            <Dialog open={openPimpinanDialog} onOpenChange={setOpenPimpinanDialog}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader className="border-b pb-3">
                        <div className="flex items-center gap-2 text-primary">
                            <ShieldCheck className="size-5" />
                            <DialogTitle className="text-base font-bold">
                                Peninjauan & Keputusan Perizinan Kegiatan (Wakil Dekan II FSTI)
                            </DialogTitle>
                        </div>
                        <DialogDescription className="text-xs text-muted-foreground pt-1">
                            Tinjau kelayakan usulan kegiatan mencakup tujuan, target luaran output, kepatuhan IKU, dan estimasi anggaran RAB sebelum menerbitkan keputusan resmi.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handlePimpinanSubmit} className="space-y-4 py-2">
                        {/* Section 1: Detail Lengkap Perizinan Kegiatan */}
                        <div className="rounded-xl border bg-muted/30 p-4 space-y-3.5 text-xs">
                            <div className="flex items-center justify-between border-b pb-2">
                                <span className="font-bold text-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
                                    <FileText className="size-3.5 text-primary" />
                                    Informasi Lengkap Usulan Kegiatan
                                </span>
                                <span className="font-mono text-[11px] text-muted-foreground font-semibold">
                                    {document.nomor_pengajuan}
                                </span>
                            </div>

                            {/* Nama Kegiatan */}
                            <div className="space-y-1">
                                <span className="text-muted-foreground font-medium text-[11px]">Nama Kegiatan / Usulan:</span>
                                <div className="text-sm font-bold text-foreground bg-background rounded-lg border p-2.5">
                                    {document.nama_kegiatan}
                                </div>
                            </div>

                            {/* Unit Pengusul & Tanggal Pelaksanaan */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <span className="text-muted-foreground font-medium text-[11px]">Unit / Program Studi Pengusul:</span>
                                    <div className="font-semibold text-foreground bg-background rounded-lg border p-2">
                                        {document.unit_pengusul || document.user?.unit || '-'}
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <span className="text-muted-foreground font-medium text-[11px]">Tanggal Pelaksanaan Acara:</span>
                                    <div className="font-semibold text-foreground bg-background rounded-lg border p-2">
                                        {formatDate(document.tgl_pelaksanaan)}
                                    </div>
                                </div>
                            </div>

                            {/* Tujuan & Uraian Kegiatan */}
                            <div className="space-y-1">
                                <span className="text-muted-foreground font-medium text-[11px]">Tujuan & Latar Belakang Kegiatan:</span>
                                <div className="text-foreground bg-background rounded-lg border p-2.5 leading-relaxed whitespace-pre-line">
                                    {document.uraian || 'Tidak ada uraian tujuan kegiatan.'}
                                </div>
                            </div>

                            {/* Target Output / Luaran */}
                            <div className="space-y-1">
                                <span className="text-muted-foreground font-medium text-[11px]">Target Output & Indikator Capaian Kegiatan:</span>
                                <div className="text-foreground bg-background rounded-lg border p-2.5 flex items-start gap-2 leading-relaxed">
                                    <Target className="size-4 text-primary shrink-0 mt-0.5" />
                                    <span>
                                        {document.uraian
                                            ? `Luaran Kegiatan: ${document.uraian}`
                                            : 'Target luaran dan output capaian kegiatan.'}
                                    </span>
                                </div>
                            </div>

                            {/* IKU & Total RAB Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="p-2.5 bg-background rounded-lg border space-y-1">
                                    <span className="text-muted-foreground text-[11px] font-medium flex items-center gap-1.5">
                                        <Sparkles className="size-3.5 text-amber-500" />
                                        Target IKU yang Didukung:
                                    </span>
                                    <div className="font-bold text-primary text-xs">
                                        {document.iku_target || 'IKU 1: Lulusan Mendapat Pekerjaan yang Layak'}
                                    </div>
                                </div>

                                <div className="p-2.5 bg-primary/5 rounded-lg border border-primary/20 space-y-1">
                                    <span className="text-foreground text-[11px] font-medium flex items-center gap-1.5">
                                        <Scale className="size-3.5 text-primary" />
                                        Total Estimasi Anggaran (RAB):
                                    </span>
                                    <div className="font-mono font-extrabold text-sm text-primary">
                                        {formatCurrency(document.total_usulan)}
                                    </div>
                                </div>
                            </div>

                            {/* Seluruh Dokumen Terkait */}
                            <div className="space-y-1.5 border-t pt-2.5">
                                <span className="text-muted-foreground font-medium text-[11px]">Seluruh Dokumen & Lampiran Terkait:</span>
                                <div className="flex flex-wrap items-center gap-2">
                                    <ProposalPreviewModal
                                        document={document}
                                        triggerButton={
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="h-8 gap-1.5 text-xs border-primary/30 text-primary hover:bg-primary/5 font-semibold"
                                            >
                                                <Eye className="size-3.5" />
                                                <span>Tinjau Naskah Proposal & KAK (PDF)</span>
                                            </Button>
                                        }
                                    />
                                    {document.file_proposal && (
                                        <Button
                                            asChild
                                            variant="ghost"
                                            size="sm"
                                            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <a href={route('dokumen-pengajuan.proposal.download', document.id)} download>
                                                <Download className="size-3.5" />
                                                <span>Unduh Proposal (.PDF)</span>
                                            </a>
                                        </Button>
                                    )}
                                    {document.file_pendukung && (
                                        <>
                                            <Button
                                                asChild
                                                variant="outline"
                                                size="sm"
                                                className="h-8 gap-1.5 text-xs border-purple-500/30 text-purple-700 dark:text-purple-300 hover:bg-purple-500/5 font-semibold"
                                            >
                                                <a href={route('dokumen-pengajuan.pendukung.view', document.id)} target="_blank" rel="noreferrer">
                                                    <Paperclip className="size-3.5" />
                                                    <span>Buka Dokumen Pendukung</span>
                                                </a>
                                            </Button>
                                            <Button
                                                asChild
                                                variant="ghost"
                                                size="sm"
                                                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                            >
                                                <a href={route('dokumen-pengajuan.pendukung.download', document.id)} download>
                                                    <Download className="size-3.5" />
                                                    <span>Unduh Dokumen Pendukung</span>
                                                </a>
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Tombol Keputusan Akhir (Setujui / Tolak) */}
                        <div className="space-y-2 pt-1">
                            <Label className="text-xs font-semibold">
                                Keputusan Akhir Wakil Dekan II *
                            </Label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => pimpinanForm.setData('keputusan', 'Disetujui')}
                                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 cursor-pointer ${
                                        pimpinanForm.data.keputusan === 'Disetujui'
                                            ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 ring-2 ring-emerald-500/20 shadow-xs'
                                            : 'border-border bg-card hover:bg-muted/40 text-muted-foreground'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-bold text-xs flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                                            <CheckCircle2 className="size-4" />
                                            Setujui Usulan
                                        </span>
                                        {pimpinanForm.data.keputusan === 'Disetujui' && (
                                            <span className="size-2 rounded-full bg-emerald-600" />
                                        )}
                                    </div>
                                    <span className="text-[11px] leading-tight text-muted-foreground">
                                        Kegiatan diizinkan berjalan & terbit persetujuan SK
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => pimpinanForm.setData('keputusan', 'Ditolak')}
                                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 cursor-pointer ${
                                        pimpinanForm.data.keputusan === 'Ditolak'
                                            ? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100 ring-2 ring-rose-500/20 shadow-xs'
                                            : 'border-border bg-card hover:bg-muted/40 text-muted-foreground'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-bold text-xs flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                                            <XCircle className="size-4" />
                                            Tolak Usulan
                                        </span>
                                        {pimpinanForm.data.keputusan === 'Ditolak' && (
                                            <span className="size-2 rounded-full bg-rose-600" />
                                        )}
                                    </div>
                                    <span className="text-[11px] leading-tight text-muted-foreground">
                                        Kegiatan ditolak tidak memenuhi ketentuan (Final)
                                    </span>
                                </button>
                            </div>
                        </div>

                        {/* Section 3: Kolom Alasan / Catatan Keputusan dari Wakil Dekan */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="catatan" className="text-xs font-semibold">
                                    Alasan & Catatan Pertimbangan Keputusan *
                                </Label>
                                <span className="text-[10px] text-muted-foreground">Wajib diisi oleh Wakil Dekan</span>
                            </div>
                            <textarea
                                id="catatan"
                                rows={3}
                                value={pimpinanForm.data.catatan}
                                onChange={(e) => pimpinanForm.setData('catatan', e.target.value)}
                                placeholder={
                                    pimpinanForm.data.keputusan === 'Disetujui'
                                        ? 'Tuliskan catatan arahan pelaksanaan atau pertimbangan persetujuan kegiatan...'
                                        : 'Tuliskan alasan penolakan perizinan kegiatan secara jelas...'
                                }
                                className="w-full rounded-md border p-2.5 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary leading-relaxed"
                                required
                            />
                            {pimpinanForm.errors.catatan && (
                                <p className="text-destructive text-[11px]">{pimpinanForm.errors.catatan}</p>
                            )}
                        </div>

                        {/* Footer */}
                        <DialogFooter className="gap-2 pt-3 border-t">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setOpenPimpinanDialog(false)}
                                className="h-8 text-xs"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={pimpinanForm.processing}
                                className={`h-8 gap-1.5 text-xs font-semibold shadow-xs ${
                                    pimpinanForm.data.keputusan === 'Disetujui'
                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                        : 'bg-rose-600 hover:bg-rose-700 text-white'
                                }`}
                            >
                                {pimpinanForm.data.keputusan === 'Disetujui' ? (
                                    <>
                                        <CheckCircle2 className="size-3.5" />
                                        <span>Terbitkan Keputusan: Setujui Usulan</span>
                                    </>
                                ) : (
                                    <>
                                        <XCircle className="size-3.5" />
                                        <span>Terbitkan Keputusan: Tolak Usulan</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
