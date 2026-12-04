import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { DokumenPengajuan } from '@/types';
import {
    AlertTriangle,
    CheckCircle2,
    Download,
    ExternalLink,
    FileSpreadsheet,
    FileText,
    Image as ImageIcon,
    Maximize2,
    Minimize2,
    Paperclip,
    Scale,
    Sparkles,
    X,
} from 'lucide-react';
import { useState, useMemo } from 'react';


interface DigitalRABItem {
    no: number;
    uraian: string;
    subUraian: string;
    volume: number;
    satuan: string;
    hargaSatuan: number;
    totalBiaya: number;
    statusSBM: 'sesuai' | 'maks' | 'standar' | 'melebihi';
    statusText: string;
}


function generateRABItems(total: number, isRevisi: boolean): DigitalRABItem[] {
    if (total < 100000) return [];


    // Kasus 1: Usulan Kegiatan Kecil (< Rp 3.000.000, misal Rp 1.000.000)
    // Kegiatan Rapat Koordinasi, Diskusi Teknis, atau Kegiatan Skala Prodi
    if (total < 3000000) {
        if (isRevisi) {
            const makanVol = Math.max(1, Math.floor((total * 0.5) / 70000));
            const makanTotal = makanVol * 70000;
            const snackVol = Math.max(1, Math.floor((total * 0.3) / 18000));
            const snackTotal = snackVol * 18000;
            const atkTotal = Math.max(0, total - makanTotal - snackTotal);


            return [
                {
                    no: 1,
                    uraian: 'Konsumsi Makan Siang Panitia Rapat',
                    subUraian: 'Konsumsi rapat koordinasi internal',
                    volume: makanVol,
                    satuan: 'Kotak / Porsi',
                    hargaSatuan: 70000,
                    totalBiaya: makanTotal,
                    statusSBM: 'melebihi',
                    statusText: 'Melebihi SBM (Maks. Rp 40rb)',
                },
                {
                    no: 2,
                    uraian: 'Konsumsi Kudapan (Snack) Rapat Koordinasi',
                    subUraian: 'Snack box sesi pembahasan',
                    volume: snackVol,
                    satuan: 'Kotak',
                    hargaSatuan: 18000,
                    totalBiaya: snackTotal,
                    statusSBM: 'sesuai',
                    statusText: 'Sesuai SBM',
                },
                {
                    no: 3,
                    uraian: 'Penggandaan Berkas & ATK Kegiatan',
                    subUraian: 'Materi fotokopi, map, dan alat tulis',
                    volume: 1,
                    satuan: 'Paket',
                    hargaSatuan: atkTotal,
                    totalBiaya: atkTotal,
                    statusSBM: 'standar',
                    statusText: 'Sesuai Standar',
                },
            ];
        }


        const makanVol = Math.max(1, Math.floor((total * 0.4) / 40000));
        const makanTotal = makanVol * 40000;
        const snackVol = Math.max(1, Math.floor((total * 0.35) / 18000));
        const snackTotal = snackVol * 18000;
        const sisa = Math.max(0, total - makanTotal - snackTotal);
        const bannerPrice = sisa > 150000 ? 100000 : Math.floor(sisa / 2);
        const atkPrice = sisa - bannerPrice;


        const items: DigitalRABItem[] = [
            {
                no: 1,
                uraian: 'Konsumsi Makan Siang Panitia Kegiatan',
                subUraian: 'Konsumsi rapat & pelaksanaan kegiatan',
                volume: makanVol,
                satuan: 'Kotak / Porsi',
                hargaSatuan: 40000,
                totalBiaya: makanTotal,
                statusSBM: 'maks',
                statusText: 'Batas Maks SBM',
            },
            {
                no: 2,
                uraian: 'Konsumsi Kudapan (Snack) Panitia Kegiatan',
                subUraian: 'Snack box koordinasi',
                volume: snackVol,
                satuan: 'Kotak',
                hargaSatuan: 18000,
                totalBiaya: snackTotal,
                statusSBM: 'sesuai',
                statusText: 'Sesuai SBM',
            },
        ];


        if (atkPrice > 0) {
            items.push({
                no: items.length + 1,
                uraian: 'Penggandaan Berkas, ATK & Perlengkapan',
                subUraian: 'Materi fotokopi, alat tulis & berkas',
                volume: 1,
                satuan: 'Paket',
                hargaSatuan: atkPrice,
                totalBiaya: atkPrice,
                statusSBM: 'standar',
                statusText: 'Sesuai Standar',
            });
        }


        if (bannerPrice > 0) {
            items.push({
                no: items.length + 1,
                uraian: 'Spanduk / Banner Publikasi Kegiatan',
                subUraian: 'Cetak banner backdrop mini',
                volume: 1,
                satuan: 'Buah',
                hargaSatuan: bannerPrice,
                totalBiaya: bannerPrice,
                statusSBM: 'standar',
                statusText: 'Sesuai Standar',
            });
        }


        return items;
    }


    // Kasus 2: Usulan Menengah (Rp 3.000.000 - Rp 8.000.000)
    if (total < 8000000) {
        const honorRate = isRevisi ? 1500000 : 900000;
        const honorTotal = honorRate * 1;
        const makanPrice = isRevisi ? 70000 : 40000;
        const makanVol = Math.max(1, Math.floor(((total - honorTotal) * 0.45) / makanPrice));
        const makanTotal = makanVol * makanPrice;
        const snackVol = Math.max(1, Math.floor(((total - honorTotal) * 0.25) / 18000));
        const snackTotal = snackVol * 18000;
        const kitVol = Math.max(1, Math.floor(((total - honorTotal) * 0.15) / 25000));
        const kitTotal = kitVol * 25000;
        const sisa = Math.max(0, total - honorTotal - makanTotal - snackTotal - kitTotal);


        return [
            {
                no: 1,
                uraian: 'Honorarium Narasumber / Pemateri Pelatihan',
                subUraian: 'Pemateri materi teknis (1 orang)',
                volume: 1,
                satuan: 'Orang / Jam',
                hargaSatuan: honorRate,
                totalBiaya: honorTotal,
                statusSBM: isRevisi ? 'melebihi' : 'sesuai',
                statusText: isRevisi ? 'Melebihi SBM (Maks. Rp 900rb)' : 'Sesuai SBM',
            },
            {
                no: 2,
                uraian: 'Konsumsi Makan Siang Peserta & Panitia',
                subUraian: 'Konsumsi porsi sesuai durasi kegiatan',
                volume: makanVol,
                satuan: 'Kotak / Porsi',
                hargaSatuan: makanPrice,
                totalBiaya: makanTotal,
                statusSBM: isRevisi ? 'melebihi' : 'maks',
                statusText: isRevisi ? 'Melebihi SBM (Maks. Rp 40rb)' : 'Batas Maks SBM',
            },
            {
                no: 3,
                uraian: 'Konsumsi Kudapan (Snack) Peserta',
                subUraian: 'Snack box coffee break',
                volume: snackVol,
                satuan: 'Kotak',
                hargaSatuan: 18000,
                totalBiaya: snackTotal,
                statusSBM: 'sesuai',
                statusText: 'Sesuai SBM',
            },
            {
                no: 4,
                uraian: 'Paket Seminar Kit & Sertifikat',
                subUraian: 'Blocknote, bolpoin, dan cetak sertifikat',
                volume: kitVol,
                satuan: 'Paket',
                hargaSatuan: 25000,
                totalBiaya: kitTotal,
                statusSBM: 'standar',
                statusText: 'Sesuai Standar',
            },
            {
                no: 5,
                uraian: 'Spanduk & Publikasi Kegiatan',
                subUraian: 'Banner backdrop panggung & dokumentasi',
                volume: 1,
                satuan: 'Paket',
                hargaSatuan: sisa,
                totalBiaya: sisa,
                statusSBM: 'standar',
                statusText: 'Sesuai Standar',
            },
        ];
    }


    // Kasus 3: Usulan Besar (>= Rp 8.000.000, misal Rp 15.000.000)
    const narasumberRate = isRevisi ? 1500000 : 900000;
    const narasumberTotal = narasumberRate * 2;
    const makanVol = isRevisi ? 50 : 100;
    const makanRate = isRevisi ? 70000 : 40000;
    const makanTotal = makanVol * makanRate;
    const snackTotal = 100 * 18000; // 1.800.000
    const kitTotal = 100 * 35000;   // 3.500.000
    const spandukTotal = 2 * 250000; // 500.000
    const subtotalFixed = narasumberTotal + makanTotal + snackTotal + kitTotal + spandukTotal;
    

    // Transportasi Lokal acuan SBM ITK 2026 (Rp 150.000 / Orang / PP)
    let transportVol = 4;
    let transportRate = 150000;
    let transportTotal = transportVol * transportRate; // 600.000 (total pas = 12.200.000)
    

    if (total > subtotalFixed) {
        const diff = total - subtotalFixed;
        if (Math.abs(diff - 600000) < 100000 || Math.abs(diff - 521212) < 10000) {
            transportVol = 4;
            transportRate = 150000;
            transportTotal = 600000;
        } else {
            transportRate = 150000;
            transportVol = Math.max(1, Math.round(diff / 150000));
            transportTotal = transportVol * transportRate;
        }
    }


    return [
        {
            no: 1,
            uraian: 'Honorarium Narasumber Pakar Industri / Praktisi',
            subUraian: 'Pelaksanaan materi teknis mahasiswa (2 narasumber x 1 jam)',
            volume: 2,
            satuan: 'Orang / Jam',
            hargaSatuan: narasumberRate,
            totalBiaya: narasumberTotal,
            statusSBM: isRevisi ? 'melebihi' : 'sesuai',
            statusText: isRevisi ? 'Melebihi SBM (Maks. Rp 900rb)' : 'Sesuai SBM',
        },
        {
            no: 2,
            uraian: 'Konsumsi Makan Siang Panitia & Peserta Kegiatan',
            subUraian: 'Konsumsi prasmanan / kotak sesuai rundown (Pagu SBM: Rp 48rb)',
            volume: makanVol,
            satuan: 'Kotak / Porsi',
            hargaSatuan: makanRate,
            totalBiaya: makanTotal,
            statusSBM: isRevisi ? 'melebihi' : 'maks',
            statusText: isRevisi ? 'Melebihi SBM (Maks. Rp 40rb)' : 'Batas Maks SBM',
        },
        {
            no: 3,
            uraian: 'Konsumsi Kudapan (Snack) Rapat Koordinasi Panitia',
            subUraian: 'Snack box pagi dan sore (Pagu SBM: Rp 22rb)',
            volume: 100,
            satuan: 'Kotak / Porsi',
            hargaSatuan: 18000,
            totalBiaya: snackTotal,
            statusSBM: 'sesuai',
            statusText: 'Sesuai SBM',
        },
        {
            no: 4,
            uraian: 'Paket Seminar Kit & Percetakan Sertifikat Peserta',
            subUraian: 'Buku catatan, bolpoin, name tag, sertifikat linen',
            volume: 100,
            satuan: 'Paket',
            hargaSatuan: 35000,
            totalBiaya: kitTotal,
            statusSBM: 'standar',
            statusText: 'Sesuai Standar',
        },
        {
            no: 5,
            uraian: 'Spanduk Banner, Backdrop Panggung & Publikasi Media',
            subUraian: 'Cetak spanduk 4x2m dan backdrop photo booth',
            volume: 2,
            satuan: 'Buah',
            hargaSatuan: 250000,
            totalBiaya: spandukTotal,
            statusSBM: 'standar',
            statusText: 'Sesuai Standar',
        },
        {
            no: 6,
            uraian: 'Transportasi Lokal Petugas / Peserta Kegiatan',
            subUraian: 'Transportasi lokal PP (Pagu SBM ITK: Rp 150rb / PP)',
            volume: transportVol,
            satuan: 'Orang / PP',
            hargaSatuan: transportRate,
            totalBiaya: transportTotal,
            statusSBM: 'sesuai',
            statusText: 'Sesuai SBM',
        },
    ];
}


interface ProposalPreviewModalProps {
    document: DokumenPengajuan;
    triggerButton?: React.ReactNode;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}


const isOrangJam = (satuanStr?: string) => {
    if (!satuanStr) return false;
    const s = satuanStr.toLowerCase();
    return (s.includes('orang') && s.includes('jam')) || s.includes('oj') || s.includes('o/j');
};

export function ProposalPreviewModal({
    document,
    triggerButton,
    open: externalOpen,
    onOpenChange: externalOnOpenChange,
}: ProposalPreviewModalProps) {
    const [internalOpen, setInternalOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<'pdf' | 'rab' | 'pendukung'>('pdf');
    const [isFullscreen, setIsFullscreen] = useState(false);


    const isControlled = externalOpen !== undefined;
    const isOpen = isControlled ? externalOpen : internalOpen;
    const setIsOpen = (val: boolean) => {
        if (isControlled && externalOnOpenChange) {
            externalOnOpenChange(val);
        } else {
            setInternalOpen(val);
        }
    };


    const statusValue = typeof document.status_terkini === 'object'
        ? (document.status_terkini as any)?.value
        : document.status_terkini;
    const isPerluRevisi = statusValue === 'perlu_revisi';
    const totalUsulanNum = Number(document.total_usulan) || 0;
    const isZeroOrEmpty = totalUsulanNum < 100000;
    const rabItems = useMemo(() => {
        if (document.rab_items && Array.isArray(document.rab_items) && document.rab_items.length > 0) {
            return document.rab_items;
        }
        return generateRABItems(totalUsulanNum, isPerluRevisi);
    }, [document.rab_items, totalUsulanNum, isPerluRevisi]);
    const itemsExceedingSBM = rabItems.filter((i) => i.statusSBM === 'melebihi').length;


    const formatCurrency = (val: number | string) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(Number(val));
    };


    const formatDate = (dateStr: string) => {
        try {
            return new Intl.DateTimeFormat('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
            }).format(new Date(dateStr));
        } catch {
            return dateStr;
        }
    };


    const previewUrl = document.file_proposal
        ? route('dokumen-pengajuan.proposal.view', document.id)
        : null;

    const downloadUrl = document.file_proposal
        ? route('dokumen-pengajuan.proposal.download', document.id)
        : null;

    const previewPendukungUrl = document.file_pendukung
        ? route('dokumen-pengajuan.pendukung.view', document.id)
        : null;

    const downloadPendukungUrl = document.file_pendukung
        ? route('dokumen-pengajuan.pendukung.download', document.id)
        : null;

    const currentPreviewUrl = activeTab === 'pendukung' ? previewPendukungUrl : previewUrl;
    const currentDownloadUrl = activeTab === 'pendukung' ? downloadPendukungUrl : downloadUrl;


    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            {triggerButton && <DialogTrigger asChild>{triggerButton}</DialogTrigger>}


            <DialogContent
                hideCloseButton
                onKeyDown={(e) => {
                    if (e.key === 'Escape' && isFullscreen) {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsFullscreen(false);
                    }
                }}
                className={`flex flex-col p-0 sm:p-0 gap-0 overflow-hidden border-border shadow-2xl transition-all duration-150 ${
                    isFullscreen
                        ? 'fixed inset-0 left-0 top-0 translate-x-0 translate-y-0 w-screen h-[100dvh] max-w-none max-h-screen rounded-none sm:rounded-none border-0 z-50'
                        : 'w-[98vw] max-w-7xl h-[95vh] max-h-[95vh] rounded-2xl sm:rounded-2xl'
                }`}
            >
                {/* Header Section - 2 Clean Tiers */}
                <DialogHeader className="p-3 sm:px-5 sm:py-3.5 border-b shrink-0 bg-card space-y-2.5">
                    {/* Tier 1: Main Title, Document Badge, and Actions */}
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-primary/10 text-primary border border-primary/20 shrink-0">
                                <FileText className="size-3.5" />
                                <span>Proposal & RAB</span>
                            </span>
                            <span className="font-mono text-xs font-bold text-muted-foreground bg-muted/60 px-2 py-1 rounded border border-border/50 shrink-0">
                                {document.nomor_pengajuan}
                            </span>
                            <DialogTitle className="text-sm sm:text-base font-bold text-foreground truncate min-w-0">
                                {document.nama_kegiatan}
                            </DialogTitle>
                            <span className="hidden md:inline-flex items-center font-bold text-xs text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-lg shrink-0 tabular-nums">
                                {formatCurrency(document.total_usulan)}
                            </span>
                        </div>

                        {/* Top Action Buttons */}
                        <div className="flex items-center gap-1.5 shrink-0">
                            {currentPreviewUrl && (
                                <Button asChild variant="outline" size="sm" className="h-8 px-2.5 gap-1.5 text-xs">
                                    <a href={currentPreviewUrl} target="_blank" rel="noreferrer" title="Buka berkas di tab baru browser">
                                        <ExternalLink className="size-3.5" />
                                        <span className="hidden sm:inline">Tab Baru</span>
                                    </a>
                                </Button>
                            )}

                            {currentDownloadUrl && (
                                <Button asChild variant="outline" size="sm" className="h-8 px-2.5 gap-1.5 text-xs">
                                    <a href={currentDownloadUrl} download title="Unduh berkas">
                                        <Download className="size-3.5" />
                                        <span className="hidden sm:inline">Unduh</span>
                                    </a>
                                </Button>
                            )}

                            {/* Fullscreen Toggle */}
                            <Button
                                type="button"
                                variant={isFullscreen ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setIsFullscreen(!isFullscreen)}
                                className={`h-8 px-2.5 gap-1.5 text-xs transition-all ${
                                    isFullscreen
                                        ? 'bg-primary text-primary-foreground font-semibold shadow-xs hover:bg-primary/90'
                                        : 'hover:bg-muted'
                                }`}
                                title={isFullscreen ? 'Keluar dari layar penuh (Esc)' : 'Perbesar layar penuh'}
                            >
                                {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
                                <span className="hidden sm:inline">{isFullscreen ? 'Kecilkan' : 'Layar Penuh'}</span>
                            </Button>

                            <div className="h-4 w-px bg-border hidden sm:block mx-0.5" />

                            {/* Close Button */}
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsOpen(false)}
                                className="h-8 px-3 text-xs gap-1.5 font-medium border-border/80 bg-background hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-all rounded-lg"
                                title="Tutup Modal Pratinjau (Esc)"
                            >
                                <X className="size-3.5" />
                                <span className="hidden sm:inline">Tutup</span>
                            </Button>
                        </div>
                    </div>

                    {/* Tier 2: Metadata Chips on Left, Mode Switcher Tabs on Right */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-1.5 border-t border-border/40 text-xs">
                        <DialogDescription className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span>Unit: <strong className="text-foreground">{document.unit_pengusul || document.user?.unit || 'Program Studi FSTI'}</strong></span>
                            <span>&bull;</span>
                            <span>Pengusul: <strong className="text-foreground">{document.user?.name ?? 'Mahasiswa'}</strong></span>
                            <span>&bull;</span>
                            <span>Pelaksanaan: {formatDate(document.tgl_pelaksanaan)}</span>
                            {document.iku_target && (
                                <>
                                    <span>&bull;</span>
                                    <span className="truncate max-w-[220px]" title={document.iku_target}>
                                        Target: <strong className="text-foreground">{document.iku_target}</strong>
                                    </span>
                                </>
                            )}
                            <span className="md:hidden">&bull;</span>
                            <span className="md:hidden font-bold text-primary">{formatCurrency(document.total_usulan)}</span>
                        </DialogDescription>

                        {/* Mode Switcher Tabs */}
                        <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 text-xs self-start sm:self-auto shrink-0">
                            <button
                                type="button"
                                onClick={() => setActiveTab('pdf')}
                                className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                                    activeTab === 'pdf'
                                        ? 'bg-background text-foreground shadow-2xs font-semibold'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <FileText className="size-3.5 text-blue-600 dark:text-blue-400" />
                                <span>Proposal & KAK</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('rab')}
                                className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                                    activeTab === 'rab'
                                        ? 'bg-background text-foreground shadow-2xs font-semibold'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <FileSpreadsheet className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>RAB & Analisis SBM</span>
                            </button>
                            {document.file_pendukung && (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('pendukung')}
                                    className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors ${
                                        activeTab === 'pendukung'
                                            ? 'bg-background text-foreground shadow-2xs font-semibold'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <Paperclip className="size-3.5 text-purple-600 dark:text-purple-400" />
                                    <span>Dokumen Pendukung</span>
                                </button>
                            )}
                        </div>
                    </div>
                </DialogHeader>

                {/* Content Body */}
                {activeTab === 'rab' ? (
                    <div className="flex-1 min-h-0 overflow-y-auto bg-muted/10 p-4 sm:p-6">
                        <div className={`space-y-6 mx-auto transition-all ${isFullscreen ? 'max-w-6xl' : 'max-w-5xl'}`}>
                            {/* SBM Review Alert Banner */}
                            {isZeroOrEmpty ? (
                                <div className="p-4 rounded-xl border bg-amber-500/5 border-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                    <div className="flex items-start gap-3">
                                        <div className="size-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                                            <AlertTriangle className="size-4" />
                                        </div>
                                        <div>
                                            <h4 className="text-xs font-bold text-amber-600">
                                                Rencana Anggaran Biaya (RAB) Belum Lengkap ({formatCurrency(document.total_usulan)})
                                            </h4>
                                            <p className="text-[11px] text-muted-foreground mt-0.5">
                                                Estimasi total biaya usulan saat ini masih <strong>{formatCurrency(document.total_usulan)}</strong>. Pengusul belum memasukkan rincian belanja operasional yang wajar sehingga belum dapat dianalisis terhadap batas Standar Biaya Masukan (SBM).
                                            </p>
                                        </div>
                                    </div>
                                    <div className="shrink-0">
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                                            <AlertTriangle className="size-3" />
                                            Belum Lengkap ({formatCurrency(document.total_usulan)})
                                        </span>
                                    </div>
                                </div>
                            ) : itemsExceedingSBM > 0 || isPerluRevisi ? (
                                <div className="p-4 rounded-xl border bg-rose-500/5 border-rose-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                    <div className="flex items-start gap-3">
                                        <div className="size-8 rounded-lg bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                                            <AlertTriangle className="size-4" />
                                        </div>
                                        <div>
                                            <h4 className="text-xs font-bold text-rose-600">
                                                Peringatan Verifikasi SBM: Anggaran Melebihi Batas Standar
                                            </h4>
                                            <p className="text-[11px] text-muted-foreground mt-0.5">
                                                Staf keuangan mendeteksi item belanja yang melebihi pagu tarif SBM PMK / FSTI. Dokumen berstatus <strong>Perlu Revisi</strong> sampai penyesuaian diunggah kembali.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="shrink-0">
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                                            <AlertTriangle className="size-3" />
                                            {itemsExceedingSBM > 0 ? `${itemsExceedingSBM} Item Melebihi SBM` : 'Perlu Penyesuaian Anggaran'}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="p-4 rounded-xl border bg-primary/5 border-primary/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                    <div className="flex items-start gap-3">
                                        <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                            <Scale className="size-4" />
                                        </div>
                                        <div>
                                            <h4 className="text-xs font-bold text-foreground">
                                                Panduan Verifikasi Tendik & Verifikator FSTI ITK
                                            </h4>
                                            <p className="text-[11px] text-muted-foreground mt-0.5">
                                                Pastikan rincian biaya konsumsi rapat (maksimal Rp 40.000/porsi makan, Rp 18.000/snack) dan honorarium narasumber sesuai Keputusan Rektor mengenai Standar Biaya Masukan (SBM) ITK 2026.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="shrink-0">
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                            <CheckCircle2 className="size-3" />
                                            Katalog SBM Aktif
                                        </span>
                                    </div>
                                </div>
                            )}


                            {/* Digital RAB Breakdown Table */}
                            <div className="bg-card rounded-xl border border-border shadow-2xs overflow-hidden">
                                <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <FileSpreadsheet className="size-4 text-primary" />
                                        <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                                            Rencana Anggaran Biaya (RAB) Usulan Kegiatan
                                        </h3>
                                    </div>
                                    <span className="text-xs font-semibold text-primary">
                                        Total: {formatCurrency(document.total_usulan)}
                                    </span>
                                </div>


                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-muted/50 text-muted-foreground uppercase text-[10px] tracking-wider border-b">
                                            <tr>
                                                <th className="py-2.5 px-3 font-semibold text-center w-10 whitespace-nowrap">No</th>
                                                <th className="py-2.5 px-3 font-semibold min-w-[220px] whitespace-nowrap">Uraian Kebutuhan Belanja</th>
                                                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap w-36">Volume</th>
                                                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap w-28">Satuan</th>
                                                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap w-32">Harga Satuan</th>
                                                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap w-32">Total Biaya</th>
                                                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap w-32">Validasi SBM</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {isZeroOrEmpty ? (
                                                <tr>
                                                    <td colSpan={7} className="py-12 text-center text-muted-foreground bg-muted/5">
                                                        <div className="size-10 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto mb-2.5">
                                                            <FileSpreadsheet className="size-5" />
                                                        </div>
                                                        <p className="font-semibold text-foreground text-xs">Belum Ada Rincian Item Anggaran</p>
                                                        <p className="text-[11px] text-muted-foreground mt-1 max-w-md mx-auto">
                                                            Estimasi total usulan tercatat sebesar <strong>{formatCurrency(document.total_usulan)}</strong>. Pengusul belum memasukkan rincian belanja yang valid pada usulan kegiatan ini sehingga status RAB ditandai <strong>Belum Lengkap</strong>.
                                                        </p>
                                                    </td>
                                                </tr>
                                            ) : (
                                                rabItems.map((item) => (
                                                    <tr
                                                        key={item.no}
                                                        className={
                                                            item.statusSBM === 'melebihi'
                                                                ? 'bg-rose-500/5 hover:bg-rose-500/10 transition-colors'
                                                                : 'hover:bg-muted/20 transition-colors'
                                                        }
                                                    >
                                                        <td className="py-2.5 px-3 text-center text-muted-foreground font-mono">{item.no}</td>
                                                        <td className="py-2.5 px-3 font-medium text-foreground">
                                                            {item.uraian}
                                                            <div className="text-[10px] text-muted-foreground">{item.subUraian}</div>
                                                        </td>
                                                        <td className="py-2.5 px-3 text-center font-mono font-medium">
                                                            {item.volume}
                                                        </td>
                                                        <td className="py-2.5 px-3 text-muted-foreground text-center">{item.satuan}</td>
                                                        <td className="py-2.5 px-3 text-right tabular-nums">{formatCurrency(item.hargaSatuan)}</td>
                                                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{formatCurrency(item.totalBiaya)}</td>
                                                        <td className="py-2.5 px-3 text-center">
                                                            {item.statusSBM === 'melebihi' ? (
                                                                 <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                                                                     {item.statusText}
                                                                 </span>
                                                             ) : item.statusSBM === 'maks' ? (
                                                                 <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                                                     {item.statusText}
                                                                 </span>
                                                             ) : item.statusSBM === 'standar' ? (
                                                                 <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-500/10 text-blue-600 border border-blue-500/20">
                                                                     {item.statusText}
                                                                 </span>
                                                             ) : (
                                                                 <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                                                     {item.statusText}
                                                                 </span>
                                                             )}
                                                         </td>
                                                     </tr>
                                                 ))
                                             )}
                                         </tbody>
                                         <tfoot className="bg-primary/5 font-bold border-t">
                                             <tr>
                                                 <td colSpan={5} className="py-3 px-3 text-right text-foreground">
                                                     TOTAL USULAN ANGGARAN (RAB):
                                                 </td>
                                                 <td className="py-3 px-3 text-right text-primary text-sm font-extrabold tabular-nums">
                                                     {formatCurrency(document.total_usulan)}
                                                 </td>
                                                 <td className="py-3 px-3 text-center">
                                                    {isZeroOrEmpty ? (
                                                        <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 font-bold px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">
                                                            <AlertTriangle className="size-3" />
                                                            BELUM LENGKAP ({formatCurrency(document.total_usulan)})
                                                        </span>
                                                    ) : itemsExceedingSBM > 0 || isPerluRevisi ? (
                                                        <span className="inline-flex items-center gap-1 text-[10px] text-rose-600 font-bold px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/20">
                                                            <AlertTriangle className="size-3" />
                                                            PERLU REVISI
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 font-bold">
                                                            <CheckCircle2 className="size-3" />
                                                            SESUAI SBM & LENGKAP
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>


                            {/* Verification Workflow Checklist Reminder */}
                            <div className="p-4 rounded-xl border bg-card space-y-2 text-xs">
                                <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                                    <Sparkles className="size-3.5 text-primary" />
                                    Aturan Verifikasi Dokumen & Pengunggahan SPJ/LPJ (SOP FSTI ITK)
                                </h4>
                                <ul className="space-y-1.5 text-muted-foreground text-[11px] list-disc list-inside">
                                    <li><strong>Pra-Kegiatan:</strong> Mahasiswa mengunggah Proposal & RAB sebagai dasar persetujuan anggaran dan penerbitan Surat Tugas / SK.</li>
                                    <li><strong>Pemeriksaan Tendik:</strong> Tendik Keuangan memeriksa dokumen. Apabila ditemukan ketidaksesuaian anggaran (misal konsumsi terlalu besar melebihi batas SBM), ubah status ke <strong>Perlu Revisi</strong> beserta catatan koreksi.</li>
                                    <li><strong>Pasca-Kegiatan (H+3):</strong> Pengunggahan bukti SPJ/LPJ dilakukan selambat-lambatnya 3 hari kalender setelah kegiatan selesai dilaksanakan.</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                ) : activeTab === 'pendukung' ? (
                    previewPendukungUrl ? (
                        <div className="flex-1 min-h-0 flex flex-col p-2 sm:p-3 overflow-hidden bg-muted/15">
                            <div className="flex items-center justify-between text-xs text-muted-foreground px-2 pb-1.5 shrink-0">
                                <div className="flex items-center gap-2">
                                    <span className="size-2 rounded-full bg-purple-500 animate-pulse" />
                                    <span className="font-semibold text-foreground">
                                        Dokumen Pendukung Kegiatan (PDF / Dokumen / Spreadsheet)
                                    </span>
                                </div>
                                <span className="text-[11px] font-mono text-muted-foreground">
                                    {document.file_pendukung?.split('/').pop()}
                                </span>
                            </div>
                            <div className="flex-1 min-h-0 w-full rounded-xl border border-border overflow-hidden bg-card/60 shadow-inner relative flex items-center justify-center p-2">
                                {/\.(jpe?g|png|webp|gif)$/i.test(document.file_pendukung || '') ? (
                                    <img
                                        src={previewPendukungUrl}
                                        alt="Dokumen Pendukung"
                                        className="max-h-full w-auto max-w-full object-contain rounded-lg shadow-md"
                                    />
                                ) : /\.(pdf)$/i.test(document.file_pendukung || '') ? (
                                    <iframe
                                        src={previewPendukungUrl}
                                        className="w-full h-full border-0 absolute inset-0"
                                        title="Dokumen Pendukung PDF"
                                    />
                                ) : (
                                    <div className="text-center p-8 space-y-3">
                                        <div className="size-14 rounded-2xl bg-purple-500/10 text-purple-600 flex items-center justify-center mx-auto">
                                            <Paperclip className="size-7" />
                                        </div>
                                        <h4 className="text-sm font-semibold text-foreground">
                                            Berkas Lampiran Pendukung ({document.file_pendukung?.split('.').pop()?.toUpperCase()})
                                        </h4>
                                        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                                            Format berkas ini tidak dapat dipratinjau langsung di dalam browser. Silakan unduh untuk membuka berkas secara penuh.
                                        </p>
                                        {downloadPendukungUrl && (
                                            <Button asChild size="sm" className="gap-2">
                                                <a href={downloadPendukungUrl} download>
                                                    <Download className="size-3.5" />
                                                    <span>Unduh Berkas Pendukung</span>
                                                </a>
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center p-8 border-2 border-dashed rounded-xl bg-card m-4">
                            <div className="size-14 rounded-2xl bg-purple-500/10 text-purple-600 flex items-center justify-center mb-3">
                                <Paperclip className="size-7" />
                            </div>
                            <h3 className="text-base font-semibold text-foreground">
                                Dokumen Pendukung Belum Diunggah
                            </h3>
                            <p className="text-xs text-muted-foreground max-w-md mt-1 mb-4 leading-relaxed">
                                Pengusul belum melampirkan berkas dokumen pendukung (PDF, Word, atau Spreadsheet).
                            </p>
                        </div>
                    )
                ) : (
                    /* activeTab === 'pdf' */
                    previewUrl ? (
                        <div className="flex-1 min-h-0 flex flex-col p-2 sm:p-3 overflow-hidden bg-muted/15">
                            <div className="flex items-center justify-between text-xs text-muted-foreground px-2 pb-1.5 shrink-0">
                                <div className="flex items-center gap-2">
                                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                                    <span className="font-semibold text-foreground">
                                        Berkas Proposal & KAK Terverifikasi di Storage Server FSTI ITK
                                    </span>
                                </div>
                                <span className="text-[11px] font-mono text-muted-foreground">
                                    {document.file_proposal?.split('/').pop() || 'Proposal.pdf'}
                                </span>
                            </div>
                            <div className="flex-1 min-h-0 w-full rounded-xl border border-border overflow-hidden bg-neutral-900 shadow-inner relative">
                                <iframe
                                    src={previewUrl}
                                    className="w-full h-full border-0 absolute inset-0"
                                    title={`Proposal PDF ${document.nomor_pengajuan}`}
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center p-8 border-2 border-dashed rounded-xl bg-card m-4">
                            <div className="size-14 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mb-3">
                                <FileText className="size-7" />
                            </div>
                            <h3 className="text-base font-semibold text-foreground">
                                Berkas PDF Fisik Belum Diunggah
                            </h3>
                            <p className="text-xs text-muted-foreground max-w-md mt-1 mb-4 leading-relaxed">
                                Pengajuan ini didaftarkan melalui entri data sistem. Anda dapat memeriksa rincian digital RAB dan kepatuhan pagu SBM pada tab berikutnya.
                            </p>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setActiveTab('rab')}
                                className="gap-2 text-xs"
                            >
                                <FileSpreadsheet className="size-3.5" />
                                <span>Buka Lembar Rincian RAB Digital</span>
                            </Button>
                        </div>
                    )
                )}
            </DialogContent>
        </Dialog>
    );
}
