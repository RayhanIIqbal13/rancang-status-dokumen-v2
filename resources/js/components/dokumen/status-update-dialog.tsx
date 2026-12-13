import { ProposalPreviewModal } from '@/components/dokumen/proposal-preview-modal';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DocumentStatusType, DokumenPengajuan, StatusStageInfo, User } from '@/types';
import { router, useForm, usePage } from '@inertiajs/react';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, ExternalLink, Eye, FileText, FileUp, Info, Landmark, Paperclip, Plus, Receipt, RefreshCw, Send, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';

interface StatusUpdateDialogProps {
    document: DokumenPengajuan;
    stages: StatusStageInfo[];
    triggerButton?: React.ReactNode;
}

const getNextAllowedStages = (
    currentStatus: DocumentStatusType,
    userRole: string,
    isApplicantOwner: boolean,
    isSpjRevision?: boolean
): DocumentStatusType[] => {
    switch (currentStatus) {
        case 'Diajukan':
            if (userRole === 'staf_keuangan' || userRole === 'admin') {
                return ['Verifikasi Fakultas'];
            }
            return [];

        case 'Verifikasi Fakultas':
            if (userRole === 'staf_keuangan' || userRole === 'admin') {
                return ['Menunggu SK / Penetapan Institut', 'Perlu Revisi'];
            }
            return [];

        case 'Perlu Revisi':
            if (isSpjRevision) {
                if (isApplicantOwner || userRole === 'staf_keuangan' || userRole === 'admin') {
                    return ['SPJ Diterima & Diverifikasi'];
                }
            } else {
                if (isApplicantOwner || userRole === 'staf_keuangan' || userRole === 'admin') {
                    return ['Verifikasi Fakultas'];
                }
            }
            return [];

        case 'Menunggu SK / Penetapan Institut':
            if (userRole === 'pimpinan' || userRole === 'admin') {
                return ['Disetujui, Kegiatan Berjalan', 'Ditolak'];
            }
            return [];

        case 'Disetujui, Kegiatan Berjalan':
            if (isApplicantOwner || userRole === 'staf_keuangan' || userRole === 'admin') {
                return ['SPJ Diterima & Diverifikasi'];
            }
            return [];

        case 'SPJ Diterima & Diverifikasi':
            if (userRole === 'staf_keuangan' || userRole === 'admin') {
                return ['Diteruskan ke PPK', 'Perlu Revisi'];
            }
            return [];

        case 'Diteruskan ke PPK':
            if (userRole === 'staf_keuangan' || userRole === 'admin') {
                return ['Diproses di SAKTI', 'Perlu Revisi'];
            }
            return [];

        case 'Diproses di SAKTI':
            if (userRole === 'staf_keuangan' || userRole === 'admin') {
                return ['Dana Cair'];
            }
            return [];

        case 'Dana Cair':
        case 'Ditolak':
            return [];

        default:
            return [];
    }
};

export function StatusUpdateDialog({ document, stages, triggerButton }: StatusUpdateDialogProps) {
    const [open, setOpen] = useState(false);
    const [openPreview, setOpenPreview] = useState(false);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [adminOverride, setAdminOverride] = useState(false);
    const { auth } = usePage<{ auth: { user: User } }>().props;
    const currentUser = auth.user;

    const isApplicant = currentUser.role === 'pengusul';
    const isRevision = document.status_terkini === 'Perlu Revisi';
    const isSpjRevision = Boolean(document.is_spj_revision);

    const hasBuktiSpj = Boolean(
        document.has_bukti_spj ||
        (document.bukti_pengeluarans && document.bukti_pengeluarans.length > 0) ||
        ((document as any).jumlah_bukti_spj && (document as any).jumlah_bukti_spj > 0)
    );

    const hasRealisasiSakti = Boolean(
        document.realisasi_anggaran &&
        Number(document.realisasi_anggaran.total_realisasi) > 0 &&
        (document.realisasi_anggaran as any).nomor_sp2d
    );

    // Sequential allowed stages
    const allowedStageValues =
        currentUser.role === 'admin' && adminOverride
            ? stages.map((s) => s.value)
            : getNextAllowedStages(
                  document.status_terkini,
                  currentUser.role,
                  isApplicant && document.user_id === currentUser.id,
                  isSpjRevision
              );

    const selectableStages = stages.filter((stage) => allowedStageValues.includes(stage.value));

    // Determine initial stage
    const getInitialStage = (): DocumentStatusType => {
        if (document.status_terkini === 'SPJ Diterima & Diverifikasi') {
            return 'Diteruskan ke PPK';
        }
        if (isRevision && isSpjRevision) {
            return 'SPJ Diterima & Diverifikasi';
        }
        if (selectableStages.length > 0) {
            return selectableStages[0].value;
        }
        return document.status_terkini;
    };

    const initialStage = getInitialStage();
    const stageMeta = stages.find((s) => s.value === initialStage);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        tahap: initialStage,
        posisi_berkas: stageMeta?.default_posisi || document.latest_status_tracking?.posisi_berkas || '',
        catatan: '',
        file_proposal: null as File | null,
        file_pendukung: null as File | null,
    });

    // Update suggested default document position when stage changes
    const handleStageChange = (newStage: DocumentStatusType) => {
        const found = stages.find((s) => s.value === newStage);
        setData((prev) => ({
            ...prev,
            tahap: newStage,
            posisi_berkas: found?.default_posisi || prev.posisi_berkas,
        }));
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('dokumen-pengajuan.status.store', document.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setOpen(false);
                reset('catatan', 'file_proposal', 'file_pendukung');
            },
        });
    };

    const handleDelete = () => {
        router.delete(route('dokumen-pengajuan.destroy', document.id), {
            onBefore: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteConfirmOpen(false);
                setOpen(false);
            },
        });
    };

    useEffect(() => {
        if (open) {
            if (selectableStages.length > 0) {
                const nextTarget = selectableStages[0].value;
                const meta = stages.find((s) => s.value === nextTarget);
                setData((prev) => ({
                    ...prev,
                    tahap: nextTarget,
                    posisi_berkas: meta?.default_posisi || prev.posisi_berkas || '',
                    catatan: '',
                    file_proposal: null,
                    file_pendukung: null,
                }));
            }
        } else {
            clearErrors();
        }
    }, [open, document.status_terkini, adminOverride]);

    return (
        <>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                    {triggerButton ? (
                        triggerButton
                    ) : (
                        <Button size="sm" className="h-8 gap-1.5 text-xs shadow-xs">
                            {isApplicant && isRevision ? (
                                <>
                                    <RefreshCw className="size-3.5" />
                                    <span>{isSpjRevision ? 'Kirimkan Ulang SPJ' : 'Kirimkan Revisi'}</span>
                                </>
                            ) : (
                                <>
                                    <ArrowRight className="size-3.5" />
                                    <span>Perbarui Status</span>
                                </>
                            )}
                        </Button>
                    )}
                </DialogTrigger>
                <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto rounded-xl">
                    <DialogHeader className="border-b pb-3">
                        <DialogTitle className="text-base font-semibold tracking-tight">
                            {isApplicant && isRevision
                                ? isSpjRevision
                                    ? 'Kirimkan Ulang Kelengkapan SPJ'
                                    : 'Kirimkan Revisi Dokumen Usulan'
                                : 'Perbarui Status Dokumen'}
                        </DialogTitle>
                        <DialogDescription className="text-muted-foreground text-xs">
                            Dokumen: <strong className="text-foreground">{document.nomor_pengajuan}</strong> — {document.nama_kegiatan}
                        </DialogDescription>
                    </DialogHeader>

                    {/* Prominent Proposal & RAB Inspection Bar for Reviewer / Tendik */}
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-primary/5 border-primary/20 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <FileText className="size-4" />
                            </div>
                            <div className="min-w-0">
                                <div className="font-semibold text-foreground truncate">Dokumen Proposal & RAB Mahasiswa</div>
                                <div className="text-[11px] text-muted-foreground">Periksa rincian konsumsi & kesesuaian SBM</div>
                            </div>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setOpenPreview(true)}
                            className="h-7 text-xs gap-1.5 shrink-0 bg-background font-medium hover:bg-muted"
                        >
                            <Eye className="size-3 text-primary" />
                            <span>Lihat Berkas (PDF)</span>
                        </Button>
                    </div>

                    {/* Guidance & quick action choice for Stage 6 SPJ */}
                    {document.status_terkini === 'SPJ Diterima & Diverifikasi' && (
                        <div className="p-3.5 rounded-xl border border-purple-300 bg-purple-500/10 text-xs text-purple-950 dark:text-purple-200 dark:border-purple-800 space-y-2">
                            <div className="flex items-center gap-1.5 font-bold text-purple-800 dark:text-purple-300">
                                <Receipt className="size-4 shrink-0 text-purple-600 dark:text-purple-400" />
                                <span>Verifikasi Berkas Kuitansi SPJ (Tahap 6)</span>
                            </div>
                            <p className="text-[11px] leading-relaxed text-purple-900/90 dark:text-purple-200/90">
                                Pengusul telah menyerahkan bukti kuitansi belanja riil. Silakan pilih keputusan verifikasi berikut:
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                                <button
                                    type="button"
                                    onClick={() => handleStageChange('Diteruskan ke PPK')}
                                    className={`p-2.5 rounded-lg border text-left transition-all ${
                                        data.tahap === 'Diteruskan ke PPK'
                                            ? 'bg-emerald-600 text-white border-emerald-600 font-bold shadow-xs'
                                            : 'bg-background hover:bg-emerald-500/10 border-border text-foreground'
                                    }`}
                                >
                                    <div className="font-semibold flex items-center justify-between">
                                        <span>1. Diteruskan ke PPK</span>
                                        {data.tahap === 'Diteruskan ke PPK' && <CheckCircle2 className="size-3.5" />}
                                    </div>
                                    <div className={`text-[10px] mt-0.5 ${data.tahap === 'Diteruskan ke PPK' ? 'text-emerald-100' : 'text-muted-foreground'}`}>
                                        Kuitansi sah &amp; lengkap, lolos ke PPK
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleStageChange('Perlu Revisi')}
                                    className={`p-2.5 rounded-lg border text-left transition-all ${
                                        data.tahap === 'Perlu Revisi'
                                            ? 'bg-rose-600 text-white border-rose-600 font-bold shadow-xs'
                                            : 'bg-background hover:bg-rose-500/10 border-border text-foreground'
                                    }`}
                                >
                                    <div className="font-semibold flex items-center justify-between">
                                        <span>2. Perlu Revisi</span>
                                        {data.tahap === 'Perlu Revisi' && <CheckCircle2 className="size-3.5" />}
                                    </div>
                                    <div className={`text-[10px] mt-0.5 ${data.tahap === 'Perlu Revisi' ? 'text-rose-100' : 'text-muted-foreground'}`}>
                                        Kuitansi kurang/keliru, wajib revisi pengusul
                                    </div>
                                </button>
                            </div>
                        </div>
                    )}

                    <form onSubmit={submit} className="space-y-4 pt-1">
                        {/* Admin Override Banner */}
                        {currentUser.role === 'admin' && (
                            <div className="flex items-center justify-between p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
                                <span className="font-medium text-[11px]">Mode Override Admin</span>
                                <button
                                    type="button"
                                    onClick={() => setAdminOverride(!adminOverride)}
                                    className="text-[11px] underline font-semibold hover:text-amber-900 dark:hover:text-amber-200"
                                >
                                    {adminOverride ? 'Gunakan Alur Berurutan (Rekomendasi)' : 'Buka Semua Status (Darurat)'}
                                </button>
                            </div>
                        )}

                        {/* If applicant is submitting revision, provide separated file re-upload fields */}
                        {isApplicant && isRevision && isSpjRevision && (
                            <div className="p-3.5 rounded-xl border border-purple-300 bg-purple-500/10 text-xs text-purple-950 dark:text-purple-200 dark:border-purple-800 space-y-2">
                                <div className="flex items-center gap-1.5 font-bold text-purple-800 dark:text-purple-300">
                                    <Receipt className="size-4 shrink-0 text-purple-600 dark:text-purple-400" />
                                    <span>Penyerahan Ulang Kelengkapan Kuitansi SPJ</span>
                                </div>
                                <p className="text-[11px] leading-relaxed text-purple-900/90 dark:text-purple-200/90">
                                    Berkas kuitansi dan nota belanja riil akan diserahkan kembali ke <strong>Subbag Keuangan Fakultas</strong> untuk diperiksa ulang pada Tahap 6. Pastikan bukti belanja yang kurang/keliru telah Anda perbaiki pada tab <strong>Bukti Pengeluaran &amp; SPJ</strong> sebelum mengirimkan form ini.
                                </p>
                            </div>
                        )}

                        {isApplicant && isRevision && !isSpjRevision && (
                            <div className="space-y-3 p-3 rounded-lg border bg-muted/20">
                                <div className="space-y-1.5">
                                    <Label htmlFor="file_proposal_revisi" className="text-xs font-semibold flex items-center gap-1.5">
                                        <FileUp className="size-3.5 text-blue-600 dark:text-blue-400" />
                                        <span>1. KAK / TOR / Proposal & RAB Revisi (PDF)</span>
                                    </Label>
                                    <input
                                        id="file_proposal_revisi"
                                        type="file"
                                        accept=".pdf"
                                        className="text-xs file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer w-full"
                                        onChange={(e) => {
                                            if (e.target.files && e.target.files[0]) {
                                                setData('file_proposal', e.target.files[0]);
                                            }
                                        }}
                                    />
                                    {data.file_proposal && (
                                        <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mt-1">
                                            Berkas perbaikan proposal: {data.file_proposal.name} ({(data.file_proposal.size / 1024).toFixed(0)} KB)
                                        </p>
                                    )}
                                    {errors.file_proposal && <p className="text-destructive text-[11px]">{errors.file_proposal}</p>}
                                </div>

                                <div className="space-y-1.5 border-t pt-2">
                                    <Label htmlFor="file_pendukung_revisi" className="text-xs font-semibold flex items-center gap-1.5">
                                        <Paperclip className="size-3.5 text-purple-600 dark:text-purple-400" />
                                        <span>2. Dokumen Pendukung Baru (PDF, Dokumen, Spreadsheet - Opsional)</span>
                                    </Label>
                                    <input
                                        id="file_pendukung_revisi"
                                        type="file"
                                        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv"
                                        className="text-xs file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:bg-purple-600 file:text-white hover:file:bg-purple-700 cursor-pointer w-full"
                                        onChange={(e) => {
                                            if (e.target.files && e.target.files[0]) {
                                                setData('file_pendukung', e.target.files[0]);
                                            }
                                        }}
                                    />
                                    {data.file_pendukung && (
                                        <p className="text-[11px] text-purple-600 dark:text-purple-400 font-medium mt-1">
                                            Berkas pendukung baru: {data.file_pendukung.name} ({(data.file_pendukung.size / 1024).toFixed(0)} KB)
                                        </p>
                                    )}
                                    {errors.file_pendukung && <p className="text-destructive text-[11px]">{errors.file_pendukung}</p>}
                                </div>
                            </div>
                        )}

                        {/* Notice if rejected */}
                        {document.status_terkini === 'Ditolak' && (
                            <div className="p-3.5 rounded-lg border border-rose-300 bg-rose-50/80 dark:border-rose-900/50 dark:bg-rose-950/20 text-xs text-rose-900 dark:text-rose-200 space-y-1">
                                <div className="flex items-center gap-2 font-semibold text-rose-700 dark:text-rose-400">
                                    <XCircle className="size-4 shrink-0" />
                                    <span>Usulan Ditolak (Permanen &amp; Tidak Dapat Direvisi)</span>
                                </div>
                                <p className="text-[11px] leading-relaxed text-muted-foreground">
                                    Usulan kegiatan ini telah ditolak oleh Pimpinan (Dekanat) dan berstatus final. Dokumen yang telah ditolak tidak dapat diubah statusnya atau direvisi kembali.
                                </p>
                            </div>
                        )}

                        {/* Notice if waiting for Pimpinan approval */}
                        {selectableStages.length === 0 && document.status_terkini === 'Menunggu SK / Penetapan Institut' && (
                            <div className="p-3.5 rounded-lg border border-indigo-200 bg-indigo-50/70 dark:border-indigo-900/50 dark:bg-indigo-950/20 text-xs text-indigo-900 dark:text-indigo-200 space-y-1.5">
                                <div className="flex items-center gap-2 font-semibold text-indigo-700 dark:text-indigo-400">
                                    <ShieldCheck className="size-4 shrink-0" />
                                    <span>Wewenang Persetujuan Pimpinan (Wakil Dekan II)</span>
                                </div>
                                <p className="text-[11px] leading-relaxed text-muted-foreground">
                                    Dokumen saat ini berada pada tahap <strong>Menunggu SK / Penetapan Institut</strong>. Penetapan status <strong>Disetujui, Kegiatan Berjalan</strong> merupakan kewenangan Pimpinan Fakultas (Wakil Dekan II / Dekan).
                                </p>
                                <p className="text-[11px] leading-relaxed text-muted-foreground pt-1 border-t border-indigo-200/50 dark:border-indigo-800/40">
                                    Setelah disetujui Pimpinan, Staf Keuangan dapat melanjutkan tahap verifikasi SPJ, proses SAKTI, dan realisasi dana cair.
                                </p>
                            </div>
                        )}

                        {/* Notice if completed */}
                        {selectableStages.length === 0 && document.status_terkini === 'Dana Cair' && (
                            <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/20 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
                                <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
                                    <CheckCircle2 className="size-4 shrink-0" />
                                    <span>Alur Pengajuan Telah Selesai (Dana Cair)</span>
                                </div>
                                <p className="text-[11px] leading-relaxed text-muted-foreground">
                                    Seluruh rangkaian alur usulan, verifikasi, pelaksanaan kegiatan, verifikasi SPJ, dan pencairan anggaran telah selesai terealisasi.
                                </p>
                            </div>
                        )}

                        {/* Stage Selection - Only when selectable stages are available */}
                        {selectableStages.length > 0 && (
                            <>
                                <div className="space-y-1.5">
                                    <Label htmlFor="tahap" className="text-xs font-medium">
                                        Tahap / Status Alur <span className="text-destructive">*</span>
                                    </Label>
                                    <Select value={data.tahap} onValueChange={(val: DocumentStatusType) => handleStageChange(val)}>
                                        <SelectTrigger id="tahap" className="h-8 w-full text-xs">
                                            <SelectValue placeholder="Pilih status alur" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {selectableStages.map((stage) => (
                                                <SelectItem key={stage.value} value={stage.value} className="text-xs">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium">{stage.label}</span>
                                                        <span className="text-muted-foreground text-[10px]">(Oleh: {stage.updated_by})</span>
                                                    </div>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {errors.tahap && <p className="text-destructive text-[11px]">{errors.tahap}</p>}
                                    <p className="text-muted-foreground text-[11px]">{stages.find((s) => s.value === data.tahap)?.description}</p>
                                </div>

                                {/* Warning / Notification if proof of expense is missing */}
                                {data.tahap === 'Ditolak' && (
                                    <div className="rounded-lg border border-rose-300 bg-rose-50/90 dark:border-rose-900/50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-950 dark:text-rose-200 space-y-1.5">
                                        <div className="flex items-center gap-1.5 font-bold text-rose-800 dark:text-rose-300">
                                            <XCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                                            <span>Keputusan Penolakan Usulan Bersifat Final</span>
                                        </div>
                                        <p className="text-[11px] leading-relaxed text-rose-900/90 dark:text-rose-300">
                                            Usulan ini akan ditolak secara permanen dan pengusul <strong>tidak dapat mengajukan revisi kembali</strong>. Wajib mencantumkan alasan penolakan secara jelas pada kolom catatan di bawah.
                                        </p>
                                    </div>
                                )}

                                {!hasBuktiSpj && data.tahap === 'SPJ Diterima & Diverifikasi' && (
                                    <div className="rounded-lg border border-amber-300 bg-amber-50/90 dark:border-amber-900/50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-950 dark:text-amber-200 space-y-2">
                                        <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
                                            <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                            <span>Wajib Mengunggah Bukti Pengeluaran (Kuitansi / Nota)</span>
                                        </div>
                                        <p className="text-[11px] leading-relaxed text-amber-900/90 dark:text-amber-300">
                                            Pengusul <strong>belum mengunggah bukti pengeluaran</strong> untuk kegiatan ini. Sebelum berkas SPJ dapat diserahkan ke Subbag Keuangan, minimal 1 berkas bukti riil (kuitansi, nota, atau faktur belanja) wajib diunggah.
                                        </p>
                                    </div>
                                )}

                                {!hasBuktiSpj && data.tahap === 'Diteruskan ke PPK' && (
                                    <div className="rounded-lg border border-rose-300 bg-rose-50/90 dark:border-rose-900/50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-950 dark:text-rose-200 space-y-1.5">
                                        <div className="flex items-center gap-1.5 font-bold text-rose-800 dark:text-rose-300">
                                            <AlertTriangle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                                            <span>Tidak Dapat Diteruskan ke PPK — Bukti SPJ Belum Diunggah!</span>
                                        </div>
                                        <p className="text-[11px] leading-relaxed text-rose-900/90 dark:text-rose-300">
                                            Pengusul belum melampirkan berkas bukti pengeluaran (kuitansi/nota belanja). Berkas tidak dapat diteruskan ke Pejabat Pembuat Komitmen (PPK) sebelum bukti fisik & digital SPJ diunggah lengkap.
                                        </p>
                                    </div>
                                )}

                                {(currentUser.role === 'staf_keuangan' || currentUser.role === 'admin') &&
                                    (data.tahap === 'Diproses di SAKTI' || document.status_terkini === 'Diproses di SAKTI') && (
                                        <div className="rounded-lg border border-blue-200 bg-blue-50/80 dark:border-blue-900/50 dark:bg-blue-950/30 p-3.5 text-xs text-blue-950 dark:text-blue-200 space-y-2">
                                            <div className="flex items-center gap-1.5 font-bold text-blue-800 dark:text-blue-300">
                                                <Landmark className="size-4 shrink-0 text-blue-600 dark:text-blue-400" />
                                                <span>Tautan Langsung Portal SAKTI Kemenkeu RI</span>
                                            </div>
                                            <p className="text-[11px] leading-relaxed text-blue-900/90 dark:text-blue-300">
                                                Gunakan tautan di bawah untuk membuka aplikasi SAKTI Kementerian Keuangan pada tab baru saat menginput data SPP/SPM/SP2D, lalu catat realisasinya pada SAK ITK.
                                            </p>
                                            <div className="pt-0.5">
                                                <a
                                                    href="https://sakti.kemenkeu.go.id/"
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow-xs transition-colors"
                                                >
                                                    <ExternalLink className="size-3.5" />
                                                    <span>Buka Portal SAKTI Kemenkeu (sakti.kemenkeu.go.id)</span>
                                                </a>
                                            </div>
                                        </div>
                                    )}

                                {!hasRealisasiSakti && data.tahap === 'Dana Cair' && (
                                    <div className="rounded-lg border border-amber-300 bg-amber-50/90 dark:border-amber-900/50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-950 dark:text-amber-200 space-y-2">
                                        <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                                            <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                            <span>Tidak Dapat Dicairkan — Data Realisasi SAKTI Belum Dicatat!</span>
                                        </div>
                                        <p className="text-[11px] leading-relaxed text-amber-900/90 dark:text-amber-300">
                                            Sesuai SOP Keuangan FSTI, staf tidak diperkenankan mengubah status menjadi <strong>Dana Cair</strong> sebelum mencatat data <strong>Pencatatan Realisasi Anggaran & Modul SAKTI</strong> (Nomor SP2D Kemenkeu, Kode Akun MAK Belanja, dan Total Realisasi Riil).
                                        </p>
                                        <div className="pt-1">
                                            <a
                                                href={route('dokumen-pengajuan.show', document.id) + '?tab=realisasi'}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-md shadow-xs transition-colors"
                                                onClick={() => setOpen(false)}
                                            >
                                                <ArrowRight className="size-3.5" />
                                                <span>Buka Tab Realisasi & SAKTI untuk Catat SP2D</span>
                                            </a>
                                        </div>
                                    </div>
                                )}

                                {/* Document Position */}
                                <div className="space-y-1.5">
                                    <Label htmlFor="posisi_berkas" className="text-xs font-medium">
                                        Posisi Berkas Saat Ini <span className="text-destructive">*</span>
                                    </Label>
                                    <Input
                                        id="posisi_berkas"
                                        value={data.posisi_berkas}
                                        onChange={(e) => setData('posisi_berkas', e.target.value)}
                                        placeholder="Contoh: Subbag Keuangan Fakultas, Biro Perencanaan, PPK..."
                                        className="h-8 text-xs"
                                    />
                                    {errors.posisi_berkas && <p className="text-destructive text-[11px]">{errors.posisi_berkas}</p>}
                                    <p className="text-muted-foreground text-[11px]">Lokasi fisik atau unit kerja penanggung jawab berkas saat ini.</p>
                                </div>

                                {/* Notes / Revision Remarks */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="catatan" className="text-xs font-medium">
                                            {data.tahap === 'Perlu Revisi' ? (
                                                <span className="text-destructive flex items-center gap-1 font-semibold">
                                                    <AlertCircle className="size-3.5" />
                                                    Catatan Revisi Dokumen *
                                                </span>
                                            ) : (
                                                'Catatan / Keterangan Verifikasi'
                                            )}
                                        </Label>
                                        {data.tahap === 'Perlu Revisi' && <span className="text-destructive text-[10px] font-medium">Wajib diisi</span>}
                                    </div>
                                    <textarea
                                        id="catatan"
                                        rows={3}
                                        className={`placeholder:text-muted-foreground w-full rounded-md border bg-transparent px-3 py-2 text-xs shadow-xs transition-colors focus-visible:ring-1 focus-visible:outline-none ${
                                            errors.catatan ? 'border-destructive focus-visible:ring-destructive' : 'border-input focus-visible:ring-ring'
                                        }`}
                                        placeholder={
                                            data.tahap === 'Perlu Revisi'
                                                ? 'Tuliskan secara jelas poin-poin yang harus diperbaiki oleh pengusul...'
                                                : isApplicant && isRevision
                                                  ? 'Jelaskan rincian revisi yang telah Anda lakukan...'
                                                  : 'Tambahkan catatan verifikasi, nomor agenda, atau instruksi tindak lanjut...'
                                        }
                                        value={data.catatan}
                                        onChange={(e) => setData('catatan', e.target.value)}
                                    />
                                    {errors.catatan && <p className="text-destructive text-[11px]">{errors.catatan}</p>}
                                </div>
                            </>
                        )}

                    <DialogFooter className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 border-t pt-3">
                        <div>
                            {document.can_delete && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-8 gap-1.5 text-xs text-destructive border-destructive/30 hover:bg-destructive/10 w-full sm:w-auto font-medium"
                                    onClick={() => setDeleteConfirmOpen(true)}
                                    disabled={processing || isDeleting}
                                    title="Hapus / Batalkan usulan pengajuan ini"
                                >
                                    <Trash2 className="size-3.5" />
                                    <span>Hapus Pengajuan</span>
                                </Button>
                            )}
                        </div>
                        <div className="flex items-center justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => setOpen(false)}
                                disabled={processing || isDeleting}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    processing ||
                                    isDeleting ||
                                    selectableStages.length === 0 ||
                                    (!hasBuktiSpj && (
                                        data.tahap === 'SPJ Diterima & Diverifikasi' ||
                                        data.tahap === 'Diteruskan ke PPK' ||
                                        data.tahap === 'Diproses di SAKTI' ||
                                        data.tahap === 'Dana Cair'
                                    )) ||
                                    (data.tahap === 'Dana Cair' && !hasRealisasiSakti)
                                }
                                size="sm"
                                className="h-8 gap-1.5 text-xs shadow-xs font-semibold"
                            >
                                <Send className="size-3.5" />
                                <span>
                                    {processing
                                        ? 'Menyimpan...'
                                        : !hasBuktiSpj && (data.tahap === 'SPJ Diterima & Diverifikasi' || data.tahap === 'Diteruskan ke PPK')
                                          ? 'Wajib Unggah Bukti SPJ Dahulu'
                                          : data.tahap === 'Dana Cair' && !hasRealisasiSakti
                                            ? 'Wajib Catat Realisasi SAKTI Dahulu'
                                            : selectableStages.length === 0
                                              ? 'Status Tidak Dapat Diubah'
                                              : isApplicant && isRevision
                                                ? isSpjRevision
                                                  ? 'Simpan & Kirimkan Ulang SPJ'
                                                  : 'Simpan & Kirimkan Revisi'
                                                : 'Simpan Status Baru'}
                                </span>
                            </Button>
                        </div>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>

        {/* Dedicated PDF & RAB Viewer Modal for live inspection */}
        <ProposalPreviewModal
            open={openPreview}
            onOpenChange={setOpenPreview}
            document={document}
        />

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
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
                        onClick={() => setDeleteConfirmOpen(false)}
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
        </>
    );
}
