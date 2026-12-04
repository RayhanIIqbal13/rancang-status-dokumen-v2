import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePickerInput } from '@/components/ui/date-picker-input';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DEFAULT_KODE_AKUN, KODE_AKUN_GROUPS, KODE_AKUN_LIST } from '@/constants/kode-akun';
import { FSTI_UNITS_STRUCTURE, PROPOSAL_UNITS } from '@/constants/units';
import AppLayout from '@/layouts/app-layout';
import { BreadcrumbItem, StandarBiaya, User } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    FileSpreadsheet,
    FileText,
    FileUp,
    Image,
    Info,
    Paperclip,
    Plus,
    RotateCcw,
    Scale,
    Send,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import React, { useRef, useState, useEffect, useMemo } from 'react';

interface CreateProps {
    budgetTypes?: string[];
    standarBiayaList?: StandarBiaya[];
    unitsList?: string[];
    ikuList?: string[];
}

export interface RABItemForm {
    id: string;
    uraian: string;
    subUraian: string;
    volume: number | string; // Jumlah Orang / Qty
    durasi?: number | string; // Durasi Jam / Frekuensi
    satuan: string;
    hargaSatuan: number | string;
    batasPaguSBM: number | null;
    kategori: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Status Dokumen', href: '/dokumen-pengajuan' },
    { title: 'Pengajuan Baru', href: '/dokumen-pengajuan/create' },
];

const TEMPLATE_SEMINAR: RABItemForm[] = [
    {
        id: '1',
        uraian: 'Honorarium Narasumber Pakar Industri / Praktisi',
        subUraian: 'Materi teknis mahasiswa (2 narasumber x 1 jam)',
        volume: 2,
        durasi: 1,
        satuan: 'Orang / Jam',
        hargaSatuan: 900000,
        batasPaguSBM: 900000,
        kategori: 'Honorarium',
    },
    {
        id: '2',
        uraian: 'Konsumsi Rapat / Kegiatan (Makan Berat)',
        subUraian: 'Konsumsi prasmanan / kotak sesuai rundown',
        volume: 100,
        durasi: 1,
        satuan: 'Kotak / Porsi',
        hargaSatuan: 40000,
        batasPaguSBM: 48000,
        kategori: 'Konsumsi',
    },
    {
        id: '3',
        uraian: 'Konsumsi Kudapan / Snack Rapat',
        subUraian: 'Snack box coffee break pagi & sore',
        volume: 100,
        durasi: 1,
        satuan: 'Kotak / Porsi',
        hargaSatuan: 18000,
        batasPaguSBM: 22000,
        kategori: 'Konsumsi',
    },
    {
        id: '4',
        uraian: 'Paket Seminar Kit & Percetakan Sertifikat Peserta',
        subUraian: 'Buku catatan, bolpoin, name tag, sertifikat linen',
        volume: 100,
        durasi: 1,
        satuan: 'Paket',
        hargaSatuan: 35000,
        batasPaguSBM: null,
        kategori: 'Perlengkapan',
    },
    {
        id: '5',
        uraian: 'Spanduk Banner, Backdrop Panggung & Publikasi Media',
        subUraian: 'Cetak spanduk 4x2m dan backdrop photo booth',
        volume: 2,
        durasi: 1,
        satuan: 'Buah',
        hargaSatuan: 250000,
        batasPaguSBM: null,
        kategori: 'Publikasi',
    },
    {
        id: '6',
        uraian: 'Transportasi Lokal Petugas / Peserta Kegiatan',
        subUraian: 'Transportasi lokal PP panitia/peserta luar Balikpapan',
        volume: 4,
        durasi: 1,
        satuan: 'Orang / PP',
        hargaSatuan: 150000,
        batasPaguSBM: 150000,
        kategori: 'Transportasi',
    },
];

const TEMPLATE_RAPAT: RABItemForm[] = [
    {
        id: '1',
        uraian: 'Konsumsi Rapat / Kegiatan (Makan Berat)',
        subUraian: 'Makan siang peserta rapat koordinasi',
        volume: 35,
        durasi: 1,
        satuan: 'Kotak / Porsi',
        hargaSatuan: 45000,
        batasPaguSBM: 48000,
        kategori: 'Konsumsi',
    },
    {
        id: '2',
        uraian: 'Konsumsi Kudapan / Snack Rapat',
        subUraian: 'Snack box sesi pembahasan',
        volume: 35,
        durasi: 1,
        satuan: 'Kotak / Porsi',
        hargaSatuan: 20000,
        batasPaguSBM: 22000,
        kategori: 'Konsumsi',
    },
    {
        id: '3',
        uraian: 'Honorarium Moderator Seminar / Workshop',
        subUraian: 'Pemandu sesi diskusi (1 kegiatan)',
        volume: 1,
        durasi: 1,
        satuan: 'OK (Orang / Kegiatan)',
        hargaSatuan: 700000,
        batasPaguSBM: 700000,
        kategori: 'Honorarium',
    },
    {
        id: '4',
        uraian: 'Penggandaan Berkas, ATK & Perlengkapan',
        subUraian: 'Fotokopi materi, map, dan ATK rapat',
        volume: 1,
        durasi: 1,
        satuan: 'Paket',
        hargaSatuan: 525000,
        batasPaguSBM: null,
        kategori: 'Perlengkapan',
    },
];

const TEMPLATE_PELATIHAN: RABItemForm[] = [
    {
        id: '1',
        uraian: 'Honorarium Narasumber Pakar Industri / Praktisi',
        subUraian: 'Instruktur materi teknis praktikum (1 narasumber x 2 jam)',
        volume: 1,
        durasi: 2,
        satuan: 'Orang / Jam',
        hargaSatuan: 900000,
        batasPaguSBM: 900000,
        kategori: 'Honorarium',
    },
    {
        id: '2',
        uraian: 'Konsumsi Rapat / Kegiatan (Makan Berat)',
        subUraian: 'Makan siang peserta pelatihan',
        volume: 50,
        durasi: 1,
        satuan: 'Kotak / Porsi',
        hargaSatuan: 40000,
        batasPaguSBM: 48000,
        kategori: 'Konsumsi',
    },
    {
        id: '3',
        uraian: 'Konsumsi Kudapan / Snack Rapat',
        subUraian: 'Snack box coffee break',
        volume: 50,
        durasi: 1,
        satuan: 'Kotak / Porsi',
        hargaSatuan: 18000,
        batasPaguSBM: 22000,
        kategori: 'Konsumsi',
    },
    {
        id: '4',
        uraian: 'Paket Modul & Sertifikat Peserta Pelatihan',
        subUraian: 'Cetak modul materi dan sertifikat ber-SK',
        volume: 50,
        durasi: 1,
        satuan: 'Paket',
        hargaSatuan: 30000,
        batasPaguSBM: null,
        kategori: 'Perlengkapan',
    },
    {
        id: '5',
        uraian: 'Transportasi Lokal Petugas / Peserta Kegiatan',
        subUraian: 'Transportasi pemateri lokal PP',
        volume: 4,
        durasi: 1,
        satuan: 'Orang / PP',
        hargaSatuan: 150000,
        batasPaguSBM: 150000,
        kategori: 'Transportasi',
    },
];

const isOrangJam = (satuanStr?: string) => {
    if (!satuanStr) return false;
    const s = satuanStr.toLowerCase();
    return (s.includes('orang') && s.includes('jam')) || s.includes('oj') || s.includes('o/j');
};

export default function DokumenCreate({
    budgetTypes: initialBudgetTypes,
    standarBiayaList = [],
    unitsList,
    ikuList,
}: CreateProps) {
    const page = usePage<{ auth: { user: User } }>();
    const authUser = page.props.auth?.user;

    const rawUnits = unitsList && unitsList.length > 0 ? unitsList : PROPOSAL_UNITS;
    const defaultUnits = rawUnits.filter(
        (u) =>
            u !== 'Biro Perencanaan dan Keuangan ITK' &&
            u !== 'Subbag Keuangan & Verifikasi FSTI ITK' &&
            u !== 'Dekanat FSTI ITK'
    );

    const defaultIKU = ikuList && ikuList.length > 0 ? ikuList : [
        'IKU 1: Lulusan Mendapat Pekerjaan yang Layak',
        'IKU 2: Mahasiswa Mendapat Pengalaman di Luar Kampus',
        'IKU 3: Dosen Berkegiatan di Luar Kampus',
        'IKU 4: Praktisi Mengajar di Dalam Kampus / Kualifikasi Dosen',
        'IKU 5: Hasil Riset & Pengabdian Masyarakat Diterapkan',
        'IKU 6: Program Studi Bekerjasama dengan Mitra Kelas Dunia',
        'IKU 7: Kelas Kolaboratif dan Partisipatif',
        'IKU 8: Program Studi Terakreditasi Internasional / Unggul',
    ];

    const initialUnit = authUser?.unit && defaultUnits.includes(authUser.unit)
        ? authUser.unit
        : (defaultUnits.find((u) => u.includes('Sistem Informasi')) || defaultUnits[0]);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [fileError, setFileError] = useState<string | null>(null);

    const filePendukungInputRef = useRef<HTMLInputElement | null>(null);
    const [isDraggingPendukung, setIsDraggingPendukung] = useState(false);
    const [filePendukungError, setFilePendukungError] = useState<string | null>(null);

    const [rabItems, setRabItems] = useState<RABItemForm[]>(TEMPLATE_SEMINAR);
    const [showSbmWarningDialog, setShowSbmWarningDialog] = useState(false);
    const [dateWarning, setDateWarning] = useState<string | null>(null);

    const todayDate = useMemo(() => {
        return new Date().toISOString().split('T')[0];
    }, []);

    const budgetTypes =
        initialBudgetTypes && initialBudgetTypes.length > 0
            ? initialBudgetTypes
            : defaultUnits;

    const { data, setData, post, processing, errors } = useForm({
        nama_kegiatan: '',
        unit_pengusul: initialUnit,
        kode_akun: DEFAULT_KODE_AKUN,
        iku_target: defaultIKU[0],
        jenis_anggaran: initialUnit,
        uraian: '',
        tgl_pelaksanaan: '',
        total_usulan: '',
        rab_items: [] as any[],
        file_proposal: null as File | null,
        file_pendukung: null as File | null,
    });

    const selectedAkun = useMemo(() => {
        return KODE_AKUN_LIST.find((a) => a.fullLabel === data.kode_akun || a.code === data.kode_akun) || KODE_AKUN_LIST[3];
    }, [data.kode_akun]);

    const formatCurrency = (val: string | number) => {
        if (!val) return 'Rp 0';
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(Number(val));
    };

    // Calculate sum of all RAB items (Volume Orang x Durasi Jam x Tarif)
    const calculatedTotal = useMemo(() => {
        return rabItems.reduce((acc, item) => {
            const isOJ = isOrangJam(item.satuan);
            const vol = Number(item.volume) || 0;
            const jam = isOJ ? (Number(item.durasi) || 1) : 1;
            return acc + vol * jam * (Number(item.hargaSatuan) || 0);
        }, 0);
    }, [rabItems]);

    // Keep data.total_usulan and data.rab_items synced
    useEffect(() => {
        const formattedItems = rabItems.map((item, idx) => {
            let statusSBM: 'sesuai' | 'maks' | 'standar' | 'melebihi' = 'standar';
            let statusText = 'Sesuai Standar';

            if (item.batasPaguSBM && item.batasPaguSBM > 0) {
                if (item.hargaSatuan > item.batasPaguSBM) {
                    statusSBM = 'melebihi';
                    statusText = `Melebihi SBM (Maks. Rp ${item.batasPaguSBM.toLocaleString('id-ID')})`;
                } else if (item.hargaSatuan === item.batasPaguSBM) {
                    statusSBM = 'maks';
                    statusText = 'Batas Maks SBM';
                } else {
                    statusSBM = 'sesuai';
                    statusText = 'Sesuai SBM';
                }
            }

            const isOJ = isOrangJam(item.satuan);
            const vol = Number(item.volume) || 0;
            const jam = isOJ ? (Number(item.durasi) || 1) : 1;
            const subtotal = vol * jam * (Number(item.hargaSatuan) || 0);

            return {
                no: idx + 1,
                uraian: item.uraian,
                subUraian: item.subUraian,
                volume: vol,
                durasi: isOJ ? jam : null,
                durasiJam: isOJ ? jam : null,
                volumeDisplay: isOJ ? `${vol} Orang × ${jam} Jam` : `${vol}`,
                satuan: item.satuan,
                hargaSatuan: item.hargaSatuan,
                totalBiaya: subtotal,
                statusSBM,
                statusText,
            };
        });

        setData((prev) => ({
            ...prev,
            total_usulan: String(calculatedTotal),
            rab_items: formattedItems,
        }));
    }, [rabItems, calculatedTotal]);

    const handleItemChange = (id: string, field: keyof RABItemForm, value: any) => {
        setRabItems((prev) =>
            prev.map((item) => {
                if (item.id === id) {
                    return { ...item, [field]: value };
                }
                return item;
            })
        );
    };

    const handleNumberChange = (id: string, field: keyof RABItemForm, rawValue: string) => {
        // Hanya izinkan digit angka
        const digitsOnly = rawValue.replace(/\D/g, '');
        if (digitsOnly === '') {
            handleItemChange(id, field, '');
            return;
        }
        // Bersihkan leading zero yang tidak diinginkan (misal "010" -> "10", "05" -> "5")
        const stripped = digitsOnly.replace(/^0+(?=\d)/, '');
        const num = parseInt(stripped, 10);
        handleItemChange(id, field, isNaN(num) ? '' : num);
    };

    const handleSelectSBM = (id: string, sbmIdStr: string) => {
        if (!sbmIdStr || sbmIdStr === 'custom') {
            handleItemChange(id, 'batasPaguSBM', null);
            handleItemChange(id, 'kategori', 'Umum');
            return;
        }

        const sbm = standarBiayaList.find((s) => String(s.id) === sbmIdStr);
        if (sbm) {
            setRabItems((prev) =>
                prev.map((item) => {
                    if (item.id === id) {
                        const tarifNum = Number(sbm.batas_tarif) || 0;
                        return {
                            ...item,
                            uraian: sbm.uraian_belanja,
                            satuan: sbm.satuan,
                            hargaSatuan: tarifNum,
                            batasPaguSBM: tarifNum,
                            kategori: sbm.kategori,
                        };
                    }
                    return item;
                })
            );
        }
    };

    const handleAddItem = () => {
        const newItem: RABItemForm = {
            id: String(Date.now()),
            uraian: 'Item Belanja Operasional Baru',
            subUraian: 'Keperluan teknis kegiatan',
            volume: 1,
            durasi: 1,
            satuan: 'Paket',
            hargaSatuan: 100000,
            batasPaguSBM: null,
            kategori: 'Umum',
        };
        setRabItems((prev) => [...prev, newItem]);
    };

    const handleRemoveItem = (id: string) => {
        if (rabItems.length <= 1) {
            alert('Minimal harus ada 1 item rincian anggaran belanja.');
            return;
        }
        setRabItems((prev) => prev.filter((item) => item.id !== id));
    };

    const validateAndSetPdfFile = (file: File) => {
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (!isPdf) {
            setFileError(
                `Format berkas tidak valid! Berkas KAK/TOR/Proposal Kegiatan wajib berformat PDF (.pdf). Berkas "${file.name}" tidak dapat diproses.`
            );
            setData('file_proposal', null);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            setFileError('Ukuran berkas proposal melebihi batas maksimal 10 MB.');
            setData('file_proposal', null);
            return;
        }

        setFileError(null);
        setData('file_proposal', file);
    };

    const validateAndSetPendukungFile = (file: File) => {
        const validExtensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv'];
        const fileNameLower = file.name.toLowerCase();
        const isValid = validExtensions.some((ext) => fileNameLower.endsWith(ext));

        if (!isValid) {
            setFilePendukungError(
                `Format berkas tidak valid! Berkas pendukung hanya mendukung format PDF, dokumen (DOC, DOCX), atau spreadsheet (XLS, XLSX, CSV). Format gambar dan ZIP tidak diperkenankan. Berkas "${file.name}" tidak dapat diproses.`
            );
            setData('file_pendukung', null);
            if (filePendukungInputRef.current) {
                filePendukungInputRef.current.value = '';
            }
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            setFilePendukungError('Ukuran berkas dokumen pendukung melebihi batas maksimal 10 MB.');
            setData('file_pendukung', null);
            return;
        }

        setFilePendukungError(null);
        setData('file_pendukung', file);
    };

    const handleDateChange = (val: string) => {
        setData('tgl_pelaksanaan', val);
        if (val && val > todayDate) {
            setDateWarning('Tanggal pelaksanaan hanya bisa tanggal mundur (hari ini atau tanggal sebelumnya). Tidak boleh memilih tanggal di masa depan.');
        } else {
            setDateWarning(null);
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!data.tgl_pelaksanaan) {
            alert('Tanggal pelaksanaan kegiatan wajib ditentukan.');
            return;
        }

        if (data.tgl_pelaksanaan > todayDate) {
            alert('Tanggal pelaksanaan hanya boleh tanggal mundur (hari ini atau tanggal sebelumnya). Tidak diperkenankan memilih tanggal di masa depan.');
            return;
        }

        if (itemsExceeding.length > 0) {
            setShowSbmWarningDialog(true);
            return;
        }

        executeSubmit();
    };

    const executeSubmit = () => {
        if (itemsExceeding.length > 0) {
            setShowSbmWarningDialog(true);
            return;
        }
        setShowSbmWarningDialog(false);
        post(route('dokumen-pengajuan.store'), {
            forceFormData: true,
        });
    };

    const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            validateAndSetPdfFile(e.dataTransfer.files[0]);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            validateAndSetPdfFile(e.target.files[0]);
        }
    };

    const removeFile = () => {
        setData('file_proposal', null);
        setFileError(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handlePendukungDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDraggingPendukung(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            validateAndSetPendukungFile(e.dataTransfer.files[0]);
        }
    };

    const handlePendukungSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            validateAndSetPendukungFile(e.target.files[0]);
        }
    };

    const removeFilePendukung = () => {
        setData('file_pendukung', null);
        setFilePendukungError(null);
        if (filePendukungInputRef.current) {
            filePendukungInputRef.current.value = '';
        }
    };

    const handleResetForm = () => {
        setRabItems(TEMPLATE_SEMINAR);
        setDateWarning(null);
        setFileError(null);
        setFilePendukungError(null);
        setData({
            nama_kegiatan: '',
            unit_pengusul: initialUnit,
            kode_akun: DEFAULT_KODE_AKUN,
            iku_target: defaultIKU[0],
            jenis_anggaran: initialUnit,
            uraian: '',
            tgl_pelaksanaan: '',
            total_usulan: '',
            rab_items: [],
            file_proposal: null,
            file_pendukung: null,
        });
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        if (filePendukungInputRef.current) {
            filePendukungInputRef.current.value = '';
        }
    };

    const itemsExceeding = rabItems.filter(
        (item) => item.batasPaguSBM && item.batasPaguSBM > 0 && item.hargaSatuan > item.batasPaguSBM
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Pengajuan Usulan Kegiatan (Proposal & RAB) - SAK ITK" />

            <div className="@container/main flex w-full flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto">
                {/* Page Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <Button asChild variant="outline" size="icon" className="size-8 rounded-lg shrink-0">
                            <Link href={route('dokumen-pengajuan.index')}>
                                <ArrowLeft className="size-4" />
                            </Link>
                        </Button>
                        <div>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                                <h1 className="text-foreground text-lg sm:text-xl font-bold tracking-tight">
                                    Pengajuan Usulan Kegiatan (Proposal & RAB)
                                </h1>
                                <span className="border-primary/20 bg-primary/10 text-primary inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap">
                                    Tahap Pra-Kegiatan
                                </span>
                            </div>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                                Form pendaftaran usulan kegiatan beserta rincian Rencana Anggaran Biaya (RAB) mengacu tarif SBM ITK 2026
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={handleResetForm}
                            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            title="Hapus dan bersihkan seluruh isian form"
                        >
                            <RotateCcw className="size-3.5" />
                            <span>Reset Form</span>
                        </Button>
                        <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                            <Link href={route('dokumen-pengajuan.index')}>Batal</Link>
                        </Button>
                        <Button
                            type="submit"
                            form="dokumen-create-form"
                            size="sm"
                            disabled={processing}
                            className={`h-8 gap-1.5 text-xs shadow-xs font-semibold ${
                                itemsExceeding.length > 0
                                    ? 'bg-rose-600 hover:bg-rose-700 text-white ring-2 ring-rose-500/20'
                                    : ''
                            }`}
                            title={
                                itemsExceeding.length > 0
                                    ? `${itemsExceeding.length} item belanja melebihi pagu SBM. Wajib direvisi sebelum kirim.`
                                    : 'Kirim Usulan & Berkas'
                            }
                        >
                            {itemsExceeding.length > 0 ? (
                                <>
                                    <AlertTriangle className="size-3.5" />
                                    <span>Revisi SBM Dulu ({itemsExceeding.length})</span>
                                </>
                            ) : (
                                <>
                                    <Send className="size-3.5" />
                                    <span>{processing ? 'Mengunggah...' : 'Kirim Usulan & Berkas'}</span>
                                </>
                            )}
                        </Button>
                    </div>
                </div>

                {/* Workflow Guidance Notice */}
                <div className="p-4 rounded-xl border bg-blue-50/70 border-blue-200 dark:bg-blue-950/30 dark:border-blue-900 flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200 shadow-2xs">
                    <Info className="size-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                        <p className="font-semibold text-blue-950 dark:text-blue-100">
                            Ketentuan Penyusunan RAB Berdasarkan Standar Biaya Masukan (SBM ITK 2026):
                        </p>
                        <p className="text-[11px] leading-relaxed text-blue-800/90 dark:text-blue-300">
                            1. Susun rincian item belanja pada tabel RAB di bawah. <strong>Total biaya RAB akan terkalkulasi otomatis</strong>.<br />
                            2. Setiap harga satuan yang diajukan langsung divalidasi terhadap batas pagu resmi SBM (misal: Konsumsi Makan Siang maks. Rp 48.000, Snack maks. Rp 22.000, Transport Lokal maks. Rp 150.000).<br />
                            3. Jika ada item yang melebihi pagu SBM, sesuaikan harga atau volume agar tidak ditolak verifikator keuangan.
                        </p>
                    </div>
                </div>

                {/* Main Form Wrapping All Sections */}
                <form id="dokumen-create-form" onSubmit={submit} className="flex flex-col gap-6">
                    {/* Top Row: Section 1 (2 cols) & Summary/Checklist (1 col) */}
                    <div className="grid gap-5 lg:grid-cols-3">
                        {/* Section 1: Informasi Kegiatan & Unit Pengusul */}
                        <div className="space-y-5 lg:col-span-2">
                            <div className="bg-card space-y-4 rounded-xl border p-5 shadow-2xs">
                                <div className="border-b pb-3">
                                    <h2 className="text-foreground text-sm font-semibold tracking-tight">
                                        1. Informasi Kegiatan & Unit Pengusul
                                    </h2>
                                    <p className="text-muted-foreground mt-0.5 text-xs">Identitas kegiatan, Program Studi pengusul, dan target IKU</p>
                                </div>

                                {/* Nama Kegiatan */}
                                <div className="space-y-1.5">
                                    <Label htmlFor="nama_kegiatan" className="text-xs font-medium">
                                        Nama Kegiatan / Usulan <span className="text-destructive">*</span>
                                    </Label>
                                    <Input
                                        id="nama_kegiatan"
                                        value={data.nama_kegiatan}
                                        onChange={(e) => setData('nama_kegiatan', e.target.value)}
                                        placeholder="Contoh: Seminar Nasional Kecerdasan Buatan & Big Data 2026"
                                        className="h-8 text-xs"
                                        required
                                    />
                                    {errors.nama_kegiatan && <p className="text-destructive text-[11px]">{errors.nama_kegiatan}</p>}
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    {/* Unit / Program Studi Pengusul */}
                                    <div className="space-y-1.5">
                                        <Label htmlFor="unit_pengusul" className="text-xs font-medium">
                                            Unit / Program Studi Pengusul <span className="text-destructive">*</span>
                                        </Label>
                                        <Select
                                            value={data.unit_pengusul}
                                            onValueChange={(val) => {
                                                setData((prev) => ({
                                                    ...prev,
                                                    unit_pengusul: val,
                                                    jenis_anggaran: val,
                                                }));
                                            }}
                                        >
                                            <SelectTrigger id="unit_pengusul" className="h-8 text-xs">
                                                <SelectValue placeholder="Pilih Program Studi / Unit" />
                                            </SelectTrigger>
                                            <SelectContent className="max-h-72">
                                                {FSTI_UNITS_STRUCTURE.map((group) => (
                                                    <SelectGroup key={group.group}>
                                                        <SelectLabel className="text-[11px] font-bold text-primary">{group.group}</SelectLabel>
                                                        {group.units.map((u) => (
                                                            <SelectItem key={u.name} value={u.name} className="text-xs">
                                                                <span>{u.name}</span>
                                                                {u.desc && <span className="text-muted-foreground ml-1.5 font-normal">({u.desc})</span>}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectGroup>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        {errors.unit_pengusul && <p className="text-destructive text-[11px]">{errors.unit_pengusul}</p>}
                                    </div>

                                    {/* Tanggal Pelaksanaan (Hanya Tanggal Mundur / Sebelumnya) */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <Label htmlFor="tgl_pelaksanaan" className="text-xs font-medium">
                                                Tanggal Pelaksanaan <span className="text-destructive">*</span>
                                            </Label>
                                            <span className="text-[10px] text-muted-foreground">Maks. Hari Ini (Hanya Tanggal Mundur)</span>
                                        </div>
                                        <DatePickerInput
                                            id="tgl_pelaksanaan"
                                            value={data.tgl_pelaksanaan}
                                            onChange={handleDateChange}
                                            max={todayDate}
                                            placeholder="YYYY-MM-DD atau pilih dari kalender"
                                            required
                                        />
                                        {dateWarning && (
                                            <p className="text-rose-600 dark:text-rose-400 text-[11px] font-semibold flex items-center gap-1 mt-1">
                                                <AlertCircle className="size-3 shrink-0" />
                                                <span>{dateWarning}</span>
                                            </p>
                                        )}
                                        {errors.tgl_pelaksanaan && <p className="text-destructive text-[11px]">{errors.tgl_pelaksanaan}</p>}
                                    </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    {/* Target IKU */}
                                    <div className="space-y-1.5">
                                        <Label htmlFor="iku_target" className="text-xs font-medium">
                                            Indikator Kinerja Utama (IKU) yang Didukung
                                        </Label>
                                        <Select value={data.iku_target} onValueChange={(val) => setData('iku_target', val)}>
                                            <SelectTrigger id="iku_target" className="h-8 text-xs">
                                                <SelectValue placeholder="Pilih Target IKU" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {defaultIKU.map((iku) => (
                                                    <SelectItem key={iku} value={iku} className="text-xs">
                                                        {iku}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        {errors.iku_target && <p className="text-destructive text-[11px]">{errors.iku_target}</p>}
                                    </div>

                                    {/* Kode Akun Belanja (MAK DJPb / SAKTI Kemenkeu) */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <Label htmlFor="kode_akun" className="text-xs font-medium">
                                                Kode Akun Belanja (MAK SAKTI) <span className="text-destructive">*</span>
                                            </Label>
                                            <span className="text-[10px] text-muted-foreground">Standar DJPb Kemenkeu</span>
                                        </div>
                                        <Select value={data.kode_akun} onValueChange={(val) => setData('kode_akun', val)}>
                                            <SelectTrigger id="kode_akun" className="h-8 text-xs">
                                                <SelectValue placeholder="Pilih Kode Akun (MAK)" />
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
                                        {errors.kode_akun && <p className="text-destructive text-[11px]">{errors.kode_akun}</p>}
                                    </div>
                                </div>

                                {/* Penjelasan Panduan Penggunaan Kode Akun Berdasarkan DJPb */}
                                {selectedAkun && (
                                    <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground flex items-start gap-2.5">
                                        <Info className="size-4 text-primary shrink-0 mt-0.5" />
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-bold text-foreground text-xs">{selectedAkun.fullLabel}</span>
                                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">{selectedAkun.group}</span>
                                            </div>
                                            <p className="text-[11px] leading-relaxed text-foreground/80">{selectedAkun.deskripsi}</p>
                                            <p className="text-[10px] text-primary/90 font-medium">
                                                <strong>Contoh Realisasi Kegiatan:</strong> {selectedAkun.contoh}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {/* Uraian Kegiatan */}
                                <div className="space-y-1.5">
                                    <Label htmlFor="uraian" className="text-xs font-medium">
                                        Uraian Singkat & Target Luaran <span className="text-destructive">*</span>
                                    </Label>
                                    <textarea
                                        id="uraian"
                                        rows={3}
                                        className="border-input placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-xs shadow-xs transition-colors focus-visible:ring-1 focus-visible:outline-none"
                                        placeholder="Jelaskan latar belakang, tujuan kegiatan, jumlah peserta/narasumber, dan indikator output capaian..."
                                        value={data.uraian}
                                        onChange={(e) => setData('uraian', e.target.value)}
                                        required
                                    />
                                    {errors.uraian && <p className="text-destructive text-[11px]">{errors.uraian}</p>}
                                </div>
                            </div>
                        </div>

                        {/* Top Right Sidebar: Ringkasan & Ketentuan (1 col) */}
                        <div className="space-y-4">
                            {/* Summary Box */}
                            <div className="bg-card space-y-3 rounded-xl border p-4 shadow-2xs">
                                <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                    <Scale className="size-3.5 text-primary" />
                                    Ringkasan Usulan Anggaran
                                </h3>
                                <div className="space-y-2 text-xs">
                                    <div className="flex items-center justify-between pb-2 border-b">
                                        <span className="text-muted-foreground">Jumlah Item Belanja:</span>
                                        <span className="font-bold text-foreground">{rabItems.length} Pos Belanja</span>
                                    </div>
                                    <div className="flex items-center justify-between pb-2 border-b">
                                        <span className="text-muted-foreground">Total Estimasi RAB:</span>
                                        <span className="font-bold font-mono text-primary text-sm">{formatCurrency(calculatedTotal)}</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground">Kepatuhan SBM:</span>
                                        <span>
                                            {itemsExceeding.length > 0 ? (
                                                <span className="text-rose-600 font-bold text-[11px] inline-flex items-center gap-1">
                                                    <AlertTriangle className="size-3" />
                                                    {itemsExceeding.length} Melebihi Pagu
                                                </span>
                                            ) : (
                                                <span className="text-emerald-600 font-bold text-[11px] inline-flex items-center gap-1">
                                                    <CheckCircle2 className="size-3" />
                                                    100% Sesuai Pagu SBM
                                                </span>
                                            )}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Checklist Guidelines Card */}
                            <div className="bg-card space-y-2.5 rounded-xl border p-4 shadow-2xs">
                                <h3 className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
                                    Ketentuan Pengajuan
                                </h3>
                                <div className="text-muted-foreground space-y-2 text-xs">
                                    <div className="flex items-start gap-2">
                                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                                        <span className="text-[11px] leading-tight">RAB wajib mengacu tarif Standar Biaya Masukan (SBM) ITK 2026.</span>
                                    </div>
                                    <div className="flex items-start gap-2">
                                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                                        <span className="text-[11px] leading-tight">Usulan diajukan selambat-lambatnya 14 hari sebelum pelaksanaan.</span>
                                    </div>
                                    <div className="flex items-start gap-2">
                                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                                        <span className="text-[11px] leading-tight">Lampirkan susunan kepanitiaan dan rundown jadwal yang jelas.</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Middle Row: Section 2: Interactive RAB & SBM Item Builder - FULL CONTAINER WIDTH */}
                    <div id="section-rab" className="w-full scroll-mt-6">
                        <div className="bg-card space-y-4 rounded-xl border p-5 shadow-2xs">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <FileSpreadsheet className="size-4 text-primary" />
                                        <h2 className="text-foreground text-sm font-semibold tracking-tight">
                                            2. Penyusunan Rincian Anggaran Biaya (RAB) Acuan SBM
                                        </h2>
                                    </div>
                                    <p className="text-muted-foreground mt-0.5 text-xs">
                                        Tentukan volume, satuan, dan tarif belanja. Sistem membandingkannya langsung dengan pagu SBM ITK 2026.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handleAddItem}
                                        className="h-8 text-xs gap-1.5 border-primary/30 text-primary hover:bg-primary/5 shadow-2xs font-medium"
                                    >
                                        <Plus className="size-3.5" />
                                        <span>Tambah Baris</span>
                                    </Button>
                                </div>
                            </div>

                            {/* Quick Presets / Templates */}
                            <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-muted/40 text-xs">
                                <span className="text-muted-foreground font-semibold flex items-center gap-1.5 mr-1">
                                    <Sparkles className="size-3.5 text-amber-500" />
                                    Paket Cepat SBM:
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setRabItems(TEMPLATE_SEMINAR)}
                                    className="px-3 py-1 rounded-md border border-border bg-background hover:bg-primary/10 hover:text-primary transition-colors font-medium shadow-2xs"
                                >
                                    Seminar / Workshop (~Rp 12.2 Jt)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRabItems(TEMPLATE_RAPAT)}
                                    className="px-3 py-1 rounded-md border border-border bg-background hover:bg-primary/10 hover:text-primary transition-colors font-medium shadow-2xs"
                                >
                                    Rapat Koordinasi (~Rp 3.5 Jt)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRabItems(TEMPLATE_PELATIHAN)}
                                    className="px-3 py-1 rounded-md border border-border bg-background hover:bg-primary/10 hover:text-primary transition-colors font-medium shadow-2xs"
                                >
                                    Pelatihan Teknis (~Rp 6.8 Jt)
                                </button>
                            </div>

                            {/* Table of RAB Items - Spacious with Orang & Jam Separated */}
                            <div className="overflow-x-auto rounded-lg border border-border bg-card">
                                <table className="w-full text-left text-xs min-w-[1020px]">
                                    <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px] tracking-wider border-b">
                                        <tr>
                                            <th className="py-3 px-3 font-semibold text-center w-12 whitespace-nowrap">No</th>
                                            <th className="py-3 px-3 font-semibold min-w-[300px] whitespace-nowrap">Uraian Belanja / Acuan SBM</th>
                                            <th className="py-3 px-3 font-semibold text-center w-40 whitespace-nowrap">Volume</th>
                                            <th className="py-3 px-3 font-semibold text-center w-36 whitespace-nowrap">Satuan</th>
                                            <th className="py-3 px-3 font-semibold text-right w-36 whitespace-nowrap">Harga Satuan (Rp)</th>
                                            <th className="py-3 px-3 font-semibold text-right w-36 whitespace-nowrap">Subtotal (Rp)</th>
                                            <th className="py-3 px-3 font-semibold text-center w-32 whitespace-nowrap">Validasi SBM</th>
                                            <th className="py-3 px-2 font-semibold text-center w-12 whitespace-nowrap">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {rabItems.map((item, idx) => {
                                            const isOJ = isOrangJam(item.satuan);
                                            const vol = Number(item.volume) || 0;
                                            const jam = isOJ ? (Number(item.durasi) || 1) : 1;
                                            const subtotal = vol * jam * (Number(item.hargaSatuan) || 0);
                                            const isExceeded = item.batasPaguSBM && item.batasPaguSBM > 0 && item.hargaSatuan > item.batasPaguSBM;
                                            const isMax = item.batasPaguSBM && item.batasPaguSBM > 0 && item.hargaSatuan === item.batasPaguSBM;
                                            const isSesuai = item.batasPaguSBM && item.batasPaguSBM > 0 && item.hargaSatuan < item.batasPaguSBM;

                                            return (
                                                <tr
                                                    key={item.id}
                                                    className={isExceeded ? 'bg-rose-500/5 hover:bg-rose-500/10 transition-colors' : 'hover:bg-muted/20 transition-colors'}
                                                >
                                                    <td className="py-2.5 px-3 text-center text-muted-foreground font-mono">
                                                        {idx + 1}
                                                    </td>

                                                    <td className="py-2.5 px-3">
                                                        <Input
                                                            value={item.uraian}
                                                            onChange={(e) => handleItemChange(item.id, 'uraian', e.target.value)}
                                                            className="h-8 text-xs font-medium px-2.5 w-full"
                                                            placeholder="Nama item belanja..."
                                                        />
                                                        {/* Optional SBM selector helper */}
                                                        {standarBiayaList.length > 0 && (
                                                            <div className="mt-1.5">
                                                                <select
                                                                    className="w-full text-xs text-muted-foreground bg-muted/30 rounded border border-input px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary truncate"
                                                                    onChange={(e) => handleSelectSBM(item.id, e.target.value)}
                                                                    defaultValue=""
                                                                >
                                                                    <option value="" disabled>
                                                                        Pilih Acuan SBM Resmi ITK 2026...
                                                                    </option>
                                                                    {standarBiayaList.map((sbm) => (
                                                                        <option key={sbm.id} value={String(sbm.id)}>
                                                                            [{sbm.kategori}] {sbm.uraian_belanja} (Maks. Rp {Number(sbm.batas_tarif).toLocaleString('id-ID')})
                                                                        </option>
                                                                    ))}
                                                                    <option value="custom">Item Bebas / Non-SBM</option>
                                                                </select>
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Volume Cell: Khusus satuan Orang / Jam dibuat pisah [Orang] x [Jam], satuan lainnya single input biasa */}
                                                    <td className="py-2.5 px-3 text-center">
                                                        {isOJ ? (
                                                            <div className="flex items-center justify-center gap-1.5 mx-auto">
                                                                <div className="flex flex-col items-center">
                                                                    <Input
                                                                        type="text"
                                                                        inputMode="numeric"
                                                                        value={item.volume === '' ? '' : item.volume}
                                                                        onFocus={(e) => e.target.select()}
                                                                        onChange={(e) => handleNumberChange(item.id, 'volume', e.target.value)}
                                                                        onBlur={() => {
                                                                            if (item.volume === '' || Number(item.volume) < 1) {
                                                                                handleItemChange(item.id, 'volume', 1);
                                                                            }
                                                                        }}
                                                                        className="h-8 w-14 text-xs text-center font-mono px-1"
                                                                        placeholder="Org"
                                                                        title="Jumlah Orang"
                                                                    />
                                                                    <span className="text-[10px] text-muted-foreground font-medium mt-0.5">Orang</span>
                                                                </div>
                                                                <span className="text-muted-foreground font-bold text-xs pb-3.5">&times;</span>
                                                                <div className="flex flex-col items-center">
                                                                    <Input
                                                                        type="text"
                                                                        inputMode="numeric"
                                                                        value={item.durasi === '' ? '' : (item.durasi ?? 1)}
                                                                        onFocus={(e) => e.target.select()}
                                                                        onChange={(e) => handleNumberChange(item.id, 'durasi', e.target.value)}
                                                                        onBlur={() => {
                                                                            if (item.durasi === '' || Number(item.durasi) < 1) {
                                                                                handleItemChange(item.id, 'durasi', 1);
                                                                            }
                                                                        }}
                                                                        className="h-8 w-14 text-xs text-center font-mono px-1"
                                                                        placeholder="Jam"
                                                                        title="Jumlah Jam"
                                                                    />
                                                                    <span className="text-[10px] text-muted-foreground font-medium mt-0.5">Jam</span>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="flex flex-col items-center justify-center">
                                                                <Input
                                                                    type="text"
                                                                    inputMode="numeric"
                                                                    value={item.volume === '' ? '' : item.volume}
                                                                    onFocus={(e) => e.target.select()}
                                                                    onChange={(e) => handleNumberChange(item.id, 'volume', e.target.value)}
                                                                    onBlur={() => {
                                                                        if (item.volume === '' || Number(item.volume) < 1) {
                                                                            handleItemChange(item.id, 'volume', 1);
                                                                        }
                                                                    }}
                                                                    className="h-8 w-20 text-xs text-center font-mono px-2"
                                                                />
                                                                <span className="text-[10px] text-transparent mt-0.5 select-none">-</span>
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Satuan (Terkunci SBM / Non-editable) */}
                                                    <td className="py-2.5 px-3 text-center">
                                                        <div className="flex flex-col items-center justify-center">
                                                            <div
                                                                className="h-8 px-2.5 w-full rounded-md border border-input/60 bg-muted/40 dark:bg-muted/20 flex items-center justify-center text-xs font-medium text-foreground select-none cursor-default shadow-2xs"
                                                                title="Satuan otomatis terkunci sesuai acuan Standar Biaya Masukan (SBM) resmi dan tidak dapat diedit manual"
                                                            >
                                                                <span className="truncate">{item.satuan || '-'}</span>
                                                            </div>
                                                            <span className="text-[10px] text-transparent mt-0.5 select-none">-</span>
                                                        </div>
                                                    </td>

                                                    {/* Harga Satuan */}
                                                    <td className="py-2.5 px-3">
                                                        <Input
                                                            type="text"
                                                            inputMode="numeric"
                                                            value={item.hargaSatuan === '' ? '' : item.hargaSatuan}
                                                            onFocus={(e) => e.target.select()}
                                                            onChange={(e) => handleNumberChange(item.id, 'hargaSatuan', e.target.value)}
                                                            onBlur={() => {
                                                                if (item.hargaSatuan === '' || Number(item.hargaSatuan) < 0) {
                                                                    handleItemChange(item.id, 'hargaSatuan', 0);
                                                                }
                                                            }}
                                                            className={`h-8 text-xs text-right font-mono px-2.5 w-full ${
                                                                isExceeded ? 'border-rose-500 bg-rose-500/10 text-rose-600 font-bold focus-visible:ring-rose-500' : ''
                                                            }`}
                                                        />
                                                        {item.batasPaguSBM ? (
                                                            <div
                                                                className={`text-[10px] text-right mt-1 font-mono ${
                                                                    isExceeded ? 'text-rose-600 font-bold' : 'text-muted-foreground'
                                                                }`}
                                                            >
                                                                {isExceeded
                                                                    ? `Pagu: Rp ${item.batasPaguSBM.toLocaleString('id-ID')} (Wajib direvisi)`
                                                                    : `Pagu: Rp ${item.batasPaguSBM.toLocaleString('id-ID')}`}
                                                            </div>
                                                        ) : (
                                                            <span className="text-[10px] text-transparent mt-1 select-none block">-</span>
                                                        )}
                                                    </td>

                                                    <td className="py-2.5 px-3 text-right font-semibold font-mono tabular-nums text-foreground whitespace-nowrap">
                                                        {formatCurrency(subtotal)}
                                                    </td>

                                                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                        {isExceeded ? (
                                                            <span
                                                                className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-600 border border-rose-500/20"
                                                                title={`Melebihi pagu SBM (Maks. Rp ${item.batasPaguSBM?.toLocaleString('id-ID')})`}
                                                            >
                                                                Melebihi SBM
                                                            </span>
                                                        ) : isMax ? (
                                                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                                                Batas Maks SBM
                                                            </span>
                                                        ) : isSesuai ? (
                                                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                                                Sesuai SBM
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-600 border border-blue-500/20">
                                                                Sesuai Standar
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td className="py-2.5 px-2 text-center">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleRemoveItem(item.id)}
                                                            className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md"
                                                            title="Hapus baris ini"
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </Button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot className="bg-primary/5 font-bold border-t">
                                        <tr>
                                            <td colSpan={5} className="py-3 px-3 text-right text-foreground font-semibold">
                                                TOTAL BIAYA USULAN ANGGARAN (RAB):
                                            </td>
                                            <td className="py-3 px-3 text-right text-primary text-sm font-extrabold font-mono tabular-nums whitespace-nowrap">
                                                {formatCurrency(calculatedTotal)}
                                            </td>
                                            <td colSpan={2} className="py-3 px-3 text-center">
                                                {itemsExceeding.length > 0 ? (
                                                    <span className="inline-flex items-center gap-1 text-[11px] text-rose-600 font-bold px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20">
                                                        <AlertTriangle className="size-3" />
                                                        {itemsExceeding.length} Item Perlu Revisi
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                                                        <CheckCircle2 className="size-3" />
                                                        Semua Tarif Valid SBM
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Row: Section 3 Upload (2 cols) & Alur 8 Tahap SOP Card (1 col) */}
                    <div className="grid gap-5 lg:grid-cols-3">
                        <div className="lg:col-span-2 space-y-4">
                            {/* Section 3: File Upload Card */}
                            <div className="bg-card space-y-4 rounded-xl border p-5 shadow-2xs">
                                <div className="border-b pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h2 className="text-foreground text-sm font-semibold tracking-tight flex items-center gap-2">
                                            <span>3. Lampiran Berkas Pengajuan</span>
                                            <Badge variant="outline" className="text-[10px] font-semibold">2 Kategori Lampiran</Badge>
                                        </h2>
                                    </div>
                                    <p className="text-muted-foreground mt-0.5 text-xs">
                                        Pisahkan antara naskah KAK/TOR/Proposal utama dengan dokumen pendukung kegiatan lainnya sesuai panduan fakultas.
                                    </p>
                                </div>

                                {/* 3A: KAK / TOR / Proposal Kegiatan (dilengkapi RAB) */}
                                <div className="rounded-xl border border-border/80 bg-muted/10 p-4 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <div className="flex size-7 items-center justify-center rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400">
                                                <FileText className="size-4" />
                                            </div>
                                            <div>
                                                <h3 className="text-xs font-bold text-foreground">
                                                    KAK / TOR / Proposal Kegiatan (yang dilengkapi dengan RAB kegiatan) <span className="text-destructive">*</span>
                                                </h3>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Naskah usulan resmi memuat latar belakang, sasaran, susunan panitia, dan rincian RAB (PDF, maks 10 MB)
                                                </p>
                                            </div>
                                        </div>
                                        <Badge variant="secondary" className="text-[10px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20">
                                            Format PDF
                                        </Badge>
                                    </div>

                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setIsDragging(true);
                                        }}
                                        onDragLeave={() => setIsDragging(false)}
                                        onDrop={handleFileDrop}
                                        onClick={() => fileInputRef.current?.click()}
                                        className={`cursor-pointer rounded-xl border-2 border-dashed p-4 text-center transition-all ${
                                            isDragging
                                                ? 'border-primary bg-primary/10 scale-[0.99]'
                                                : 'border-input hover:border-primary/50 bg-background/60 hover:bg-muted/30'
                                        }`}
                                    >
                                        <div className="bg-card text-primary mx-auto flex size-10 items-center justify-center rounded-xl border shadow-2xs">
                                            <FileUp className="size-5" />
                                        </div>
                                        <div className="text-muted-foreground mt-2 text-xs">
                                            <span className="text-primary font-semibold hover:underline">
                                                Pilih file PDF Proposal / KAK
                                            </span>
                                            <span> atau seret dan jatuhkan berkas ke sini</span>
                                            <input
                                                ref={fileInputRef}
                                                id="file_proposal"
                                                type="file"
                                                className="sr-only"
                                                accept=".pdf,application/pdf"
                                                onChange={handleFileSelect}
                                            />

                                            {fileError && (
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="mt-2.5 p-2.5 rounded-lg border bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-800 dark:text-rose-200 flex items-center gap-2 text-xs font-semibold text-left"
                                                >
                                                    <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                                                    <span>{fileError}</span>
                                                </div>
                                            )}

                                            {data.file_proposal ? (
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="border-primary/30 bg-primary/10 text-primary mt-3 inline-flex items-center gap-3 rounded-xl border px-3.5 py-1.5 text-xs font-semibold shadow-2xs"
                                                >
                                                    <FileText className="size-4 shrink-0" />
                                                    <div className="text-left">
                                                        <div className="font-bold text-foreground line-clamp-1">{data.file_proposal.name}</div>
                                                        <div className="text-[10px] text-muted-foreground">
                                                             Ukuran: {(data.file_proposal.size / (1024 * 1024)).toFixed(2)} MB &bull; Status: Siap Diunggah
                                                        </div>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={removeFile}
                                                        className="size-6 rounded-md hover:bg-destructive/10 hover:text-destructive text-muted-foreground ml-2"
                                                        title="Hapus / Ganti File"
                                                    >
                                                        <X className="size-3.5" />
                                                    </Button>
                                                </div>
                                            ) : (
                                                <p className="text-muted-foreground mt-1.5 text-[11px]">
                                                    Format berkas harus PDF (.pdf) &bull; Maksimal ukuran file 10 MB
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    {errors.file_proposal && <p className="text-destructive text-[11px] font-medium mt-1">{errors.file_proposal}</p>}
                                </div>

                                {/* 3B: Dokumen Pendukung Lainnya */}
                                <div className="rounded-xl border border-border/80 bg-muted/10 p-4 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <div className="flex size-7 items-center justify-center rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-400">
                                                <Paperclip className="size-4" />
                                            </div>
                                            <div>
                                                <h3 className="text-xs font-bold text-foreground">
                                                    Dokumen Pendukung Lainnya
                                                </h3>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Dokumen Pendukung Berupa Poster Pelatihan, Undangan Kegiatan, Informasi detail Kegiatan dan lain-lain
                                                </p>
                                            </div>
                                        </div>
                                        <Badge variant="secondary" className="text-[10px] bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20">
                                            PDF, Document, Spreadsheet
                                        </Badge>
                                    </div>

                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setIsDraggingPendukung(true);
                                        }}
                                        onDragLeave={() => setIsDraggingPendukung(false)}
                                        onDrop={handlePendukungDrop}
                                        onClick={() => filePendukungInputRef.current?.click()}
                                        className={`cursor-pointer rounded-xl border-2 border-dashed p-4 text-center transition-all ${
                                            isDraggingPendukung
                                                ? 'border-purple-500 bg-purple-500/10 scale-[0.99]'
                                                : 'border-input hover:border-purple-500/50 bg-background/60 hover:bg-muted/30'
                                        }`}
                                    >
                                        <div className="bg-card text-purple-600 dark:text-purple-400 mx-auto flex size-10 items-center justify-center rounded-xl border shadow-2xs">
                                            <Paperclip className="size-5" />
                                        </div>
                                        <div className="text-muted-foreground mt-2 text-xs">
                                            <span className="text-purple-600 dark:text-purple-400 font-semibold hover:underline">
                                                Pilih dokumen pendukung
                                            </span>
                                            <span> atau seret dan jatuhkan berkas ke sini</span>
                                            <input
                                                ref={filePendukungInputRef}
                                                id="file_pendukung"
                                                type="file"
                                                className="sr-only"
                                                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv"
                                                onChange={handlePendukungSelect}
                                            />

                                            {filePendukungError && (
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="mt-2.5 p-2.5 rounded-lg border bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-800 dark:text-rose-200 flex items-center gap-2 text-xs font-semibold text-left"
                                                >
                                                    <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                                                    <span>{filePendukungError}</span>
                                                </div>
                                            )}

                                            {data.file_pendukung ? (
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300 mt-3 inline-flex items-center gap-3 rounded-xl border px-3.5 py-1.5 text-xs font-semibold shadow-2xs"
                                                >
                                                    <Paperclip className="size-4 shrink-0" />
                                                    <div className="text-left">
                                                        <div className="font-bold text-foreground line-clamp-1">{data.file_pendukung.name}</div>
                                                        <div className="text-[10px] text-muted-foreground">
                                                            Ukuran: {(data.file_pendukung.size / (1024 * 1024)).toFixed(2)} MB &bull; Status: Siap Diunggah
                                                        </div>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={removeFilePendukung}
                                                        className="size-6 rounded-md hover:bg-destructive/10 hover:text-destructive text-muted-foreground ml-2"
                                                        title="Hapus / Ganti File"
                                                    >
                                                        <X className="size-3.5" />
                                                    </Button>
                                                </div>
                                            ) : (
                                                <p className="text-muted-foreground mt-1.5 text-[11px]">
                                                    Upload 1 supported file: PDF, document, or spreadsheet. (Maksimal 10 MB)
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    {errors.file_pendukung && <p className="text-destructive text-[11px] font-medium mt-1">{errors.file_pendukung}</p>}
                                </div>
                            </div>
                        </div>

                        {/* Status Flow Information Card (1 col) */}
                        <div>
                            <div className="from-primary/5 to-card space-y-3 rounded-xl border bg-linear-to-t p-4 shadow-2xs h-full">
                                <div className="flex items-center gap-2">
                                    <div className="bg-muted text-primary flex size-7 items-center justify-center rounded-lg border">
                                        <Sparkles className="size-3.5" />
                                    </div>
                                    <div>
                                        <h3 className="text-foreground text-xs font-semibold">Alur 8 Tahapan Dokumen</h3>
                                        <p className="text-muted-foreground text-[11px]">SOP Verifikasi SAK ITK</p>
                                    </div>
                                </div>

                                <p className="text-muted-foreground text-xs leading-relaxed">
                                    Dokumen yang Anda daftarkan otomatis memperoleh Nomor Registrasi dan masuk ke tahap:
                                </p>

                                <div className="bg-background/80 space-y-2 rounded-lg border p-2.5">
                                    <div className="flex items-center gap-2">
                                        <span className="flex size-5 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                            1
                                        </span>
                                        <span className="text-foreground text-xs font-semibold">Tahap 1: Diajukan</span>
                                    </div>
                                    <p className="text-muted-foreground pl-7 text-[11px] leading-normal">
                                        Diteruskan otomatis ke Subbag Keuangan Fakultas untuk verifikasi kelengkapan berkas & kesesuaian SBM.
                                    </p>
                                </div>

                                <div className="text-muted-foreground space-y-1 pt-1 text-[11px]">
                                    <p className="text-foreground font-medium">Tahapan Berikutnya:</p>
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-1.5 text-[11px]">
                                            <div className="bg-muted-foreground size-1.5 rounded-full" />
                                            <span>2. Verifikasi Fakultas</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px]">
                                            <div className="bg-muted-foreground size-1.5 rounded-full" />
                                            <span>3. Perlu Revisi (bila ada koreksi)</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px]">
                                            <div className="bg-muted-foreground size-1.5 rounded-full" />
                                            <span>4. Menunggu SK Penetapan</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px]">
                                            <div className="bg-muted-foreground size-1.5 rounded-full" />
                                            <span>5-8. Disetujui s/d Dana Cair</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-2xs">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <Scale className="size-4 text-primary shrink-0" />
                            <span>Total Usulan Anggaran:</span>
                            <span className="text-base font-extrabold font-mono text-primary tabular-nums">
                                {formatCurrency(calculatedTotal)}
                            </span>
                            <span className="text-muted-foreground">({rabItems.length} pos belanja)</span>
                            {itemsExceeding.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full ml-1">
                                    <AlertTriangle className="size-3" />
                                    {itemsExceeding.length} Melebihi Pagu (Terkunci)
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={handleResetForm}
                                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                title="Hapus dan bersihkan seluruh isian form"
                            >
                                <RotateCcw className="size-3.5" />
                                <span>Reset Form</span>
                            </Button>
                            <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                                <Link href={route('dokumen-pengajuan.index')}>Batal</Link>
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                size="sm"
                                className={`h-8 gap-1.5 text-xs shadow-xs font-semibold px-4 ${
                                    itemsExceeding.length > 0
                                        ? 'bg-rose-600 hover:bg-rose-700 text-white ring-2 ring-rose-500/20'
                                        : ''
                                }`}
                                title={
                                    itemsExceeding.length > 0
                                        ? `${itemsExceeding.length} item belanja melebihi SBM. Harus direvisi sebelum kirim.`
                                        : 'Kirimkan Usulan Dokumen'
                                }
                            >
                                {itemsExceeding.length > 0 ? (
                                    <>
                                        <AlertTriangle className="size-3.5" />
                                        <span>Revisi SBM Dahulu ({itemsExceeding.length} Item)</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="size-3.5" />
                                        <span>{processing ? 'Menyimpan & Mengunggah...' : 'Kirimkan Usulan Dokumen'}</span>
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                </form>

                {/* Pop-up Dialog: Validasi Nilai Pembelian Melebihi SBM */}
                <Dialog open={showSbmWarningDialog} onOpenChange={setShowSbmWarningDialog}>
                    <DialogContent className="max-w-lg">
                        <DialogHeader>
                            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                                <AlertTriangle className="size-5 shrink-0" />
                                <DialogTitle className="text-base font-bold">
                                    Pengajuan Ditolak: Nilai Pembelian Melebihi SBM
                                </DialogTitle>
                            </div>
                            <DialogDescription className="text-xs text-muted-foreground pt-1.5 leading-relaxed">
                                Dokumen usulan tidak dapat dikirim karena terdapat <strong>{itemsExceeding.length} item belanja</strong> pada RAB Anda yang diajukan dengan tarif melebihi pagu resmi Standar Biaya Masukan (SBM) ITK 2026. Anda <strong>harus merevisi anggaran terlebih dahulu</strong> agar sesuai atau di bawah plafon resmi sebelum dapat mengajukan.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-2 py-2 max-h-60 overflow-y-auto">
                            <div className="p-3 rounded-lg border border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200 text-xs flex items-start gap-2.5">
                                <AlertCircle className="size-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                                <div>
                                    <span className="font-bold">Pengiriman Usulan Diblokir Sementara:</span>
                                    <p className="text-[11px] mt-0.5 leading-normal">
                                        Silakan turunkan harga satuan pada tabel RAB berikut hingga statusnya berubah menjadi <em>Sesuai SBM</em>.
                                    </p>
                                </div>
                            </div>

                            <div className="text-[11px] font-bold text-foreground pt-1">Daftar Item Belanja Melebihi Plafon:</div>
                            <div className="divide-y rounded-lg border bg-rose-50/40 dark:bg-rose-950/20 text-xs">
                                {itemsExceeding.map((item, i) => {
                                    const diff = Number(item.hargaSatuan) - (item.batasPaguSBM || 0);
                                    return (
                                        <div key={item.id} className="p-2.5 space-y-1">
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="font-semibold text-foreground">
                                                    {i + 1}. {item.uraian}
                                                </span>
                                                <span className="text-[10px] font-bold text-rose-600 font-mono shrink-0">
                                                    +Rp {diff.toLocaleString('id-ID')} (Melampaui Pagu)
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono">
                                                <span>Tarif Diajukan: Rp {Number(item.hargaSatuan).toLocaleString('id-ID')}</span>
                                                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                                    Batas Maks SBM: Rp {item.batasPaguSBM?.toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <DialogFooter className="flex flex-col sm:flex-row justify-end gap-2 pt-2 border-t">
                            <Button
                                type="button"
                                variant="default"
                                onClick={() => {
                                    setShowSbmWarningDialog(false);
                                    const el = document.getElementById('section-rab');
                                    if (el) {
                                        el.scrollIntoView({ behavior: 'smooth' });
                                    }
                                }}
                                className="h-8 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
                            >
                                Tutup & Revisi RAB Sekarang
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
