import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NotificationItem, SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { Bell, BellOff, CheckCheck, CheckCircle2, ChevronRight, Clock, FileText, Receipt, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

export function NotificationDropdown() {
    const { notifications = [], auth } = usePage<SharedData>().props;
    const userRole = auth?.user?.role;

    // Track read notification IDs in localStorage so users can dismiss badge
    const [readIds, setReadIds] = useState<number[]>([]);

    useEffect(() => {
        try {
            const stored = localStorage.getItem('sak_read_notifications');
            if (stored) {
                setReadIds(JSON.parse(stored));
            }
        } catch {
            // ignore JSON error
        }
    }, []);

    const markAllAsRead = () => {
        const allIds = notifications.map((n) => n.id);
        setReadIds(allIds);
        try {
            localStorage.setItem('sak_read_notifications', JSON.stringify(allIds));
        } catch {
            // ignore
        }
    };

    const markItemAsRead = (id: number) => {
        if (!readIds.includes(id)) {
            const updated = [...readIds, id];
            setReadIds(updated);
            try {
                localStorage.setItem('sak_read_notifications', JSON.stringify(updated));
            } catch {
                // ignore
            }
        }
    };

    const unreadCount = notifications.filter((n) => !readIds.includes(n.id)).length;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground hover:bg-muted relative flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors focus:outline-hidden"
                    title={unreadCount > 0 ? `${unreadCount} proposal baru membutuhkan tindakan` : 'Notifikasi Proposal'}
                >
                    <Bell className="size-4" />
                    {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white shadow-xs">
                            <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose-400 opacity-75" />
                            <span className="relative">{unreadCount > 9 ? '9+' : unreadCount}</span>
                        </span>
                    )}
                </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
                align="end"
                side="bottom"
                sideOffset={6}
                className="border-border/80 bg-background/95 w-[calc(100vw-2rem)] max-w-sm rounded-2xl p-0 shadow-2xl backdrop-blur-md sm:w-96"
            >
                {/* Header */}
                <div className="border-border/70 flex items-center justify-between border-b px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                        <div className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-md">
                            <Sparkles className="size-3.5" />
                        </div>
                        <span className="text-foreground text-xs font-semibold">
                            {userRole === 'pengusul'
                                ? 'Notifikasi Usulan & SPJ'
                                : userRole === 'pimpinan'
                                  ? 'Dokumen Menunggu SK & Persetujuan'
                                  : 'Notifikasi Proposal & SPJ Masuk'}
                        </span>
                        {unreadCount > 0 && (
                            <Badge variant="destructive" className="h-5 px-1.5 text-[10px] font-semibold">
                                {unreadCount} Baru
                            </Badge>
                        )}
                    </div>

                    {unreadCount > 0 && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={markAllAsRead}
                            className="text-muted-foreground hover:text-foreground h-6 gap-1 px-1.5 text-[10px]"
                        >
                            <CheckCheck className="size-3" />
                            <span>Tandai dibaca</span>
                        </Button>
                    )}
                </div>

                {/* Notifications List */}
                <DropdownMenuGroup className="divide-border/30 max-h-[360px] divide-y overflow-y-auto">
                    {notifications.length === 0 ? (
                        <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                            <div className="bg-muted/60 text-muted-foreground mb-2 flex size-10 items-center justify-center rounded-full">
                                <BellOff className="size-5" />
                            </div>
                            <span className="text-foreground text-xs font-semibold">
                                {userRole === 'pengusul'
                                    ? 'Belum Ada Notifikasi'
                                    : userRole === 'pimpinan'
                                      ? 'Tidak Ada Dokumen Menunggu SK'
                                      : 'Belum Ada Proposal atau SPJ Masuk'}
                            </span>
                            <span className="text-muted-foreground mt-0.5 text-[11px]">
                                {userRole === 'pengusul'
                                    ? 'Belum ada pembaruan status usulan atau persetujuan SPJ saat ini.'
                                    : userRole === 'pimpinan'
                                      ? 'Tidak ada usulan berkas dalam antrean Menunggu SK / Penetapan Universitas saat ini.'
                                      : 'Tidak ada proposal atau berkas SPJ baru dalam antrean verifikasi saat ini.'}
                            </span>
                        </div>
                    ) : (
                        notifications.map((item: NotificationItem) => {
                            const isUnread = !readIds.includes(item.id);
                            const isSpj = item.type === 'spj_diverifikasi' || item.status_terkini === 'SPJ Diterima & Diverifikasi';
                            const isApproved = item.type === 'approved_upload_spj' || item.type === 'proposal_disetujui' || item.status_terkini === 'Disetujui, Kegiatan Berjalan';
                            const isNeedsApproval = item.type === 'needs_approval' || item.status_terkini === 'Menunggu SK / Penetapan Universitas' || item.status_terkini === 'Verifikasi Fakultas' || item.type === 'new_proposal' || item.type === 'verifikasi_fakultas';

                            return (
                                <DropdownMenuItem
                                    key={`notif-${item.id}`}
                                    onClick={() => {
                                        markItemAsRead(item.id);
                                        router.visit(item.url);
                                    }}
                                    className={`focus:bg-muted/60 flex cursor-pointer items-start gap-2.5 px-3.5 py-3 transition-colors ${
                                        isSpj
                                            ? isUnread
                                                ? 'bg-purple-500/10 hover:bg-purple-500/15 dark:bg-purple-950/30'
                                                : 'hover:bg-muted/40'
                                            : isApproved
                                              ? isUnread
                                                  ? 'bg-emerald-500/10 hover:bg-emerald-500/15 dark:bg-emerald-950/30'
                                                  : 'hover:bg-muted/40'
                                              : isNeedsApproval
                                                ? isUnread
                                                    ? 'bg-amber-500/10 hover:bg-amber-500/15 dark:bg-amber-950/30'
                                                    : 'hover:bg-muted/40'
                                                : isUnread
                                                  ? 'bg-primary/5 hover:bg-primary/10'
                                                  : 'hover:bg-muted/40'
                                    }`}
                                >
                                    <div
                                        className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${
                                            isSpj
                                                ? 'bg-purple-500/20 text-purple-600 dark:text-purple-400'
                                                : isApproved
                                                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                                  : isNeedsApproval
                                                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                                    : isUnread
                                                      ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                                                      : 'bg-muted text-muted-foreground'
                                        }`}
                                    >
                                        {isSpj ? (
                                            <Receipt className="size-4" />
                                        ) : isApproved ? (
                                            <CheckCircle2 className="size-4" />
                                        ) : isNeedsApproval ? (
                                            <Clock className="size-4" />
                                        ) : (
                                            <FileText className="size-4" />
                                        )}
                                    </div>

                                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                        <div className="flex items-center justify-between gap-1">
                                            <span
                                                className={`font-mono text-[10px] font-bold ${
                                                    isSpj
                                                        ? 'text-purple-600 dark:text-purple-400'
                                                        : isApproved
                                                          ? 'text-emerald-600 dark:text-emerald-400'
                                                          : isNeedsApproval
                                                            ? 'text-amber-600 dark:text-amber-400'
                                                            : 'text-indigo-600 dark:text-indigo-400'
                                                }`}
                                            >
                                                {item.nomor_pengajuan}
                                            </span>
                                            <span className="text-muted-foreground shrink-0 text-[10px]">{item.time_ago}</span>
                                        </div>

                                        {isSpj ? (
                                            <div className="space-y-0.5">
                                                <p className="text-[11px] font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1">
                                                    <Receipt className="size-3 shrink-0" />
                                                    <span>Tahap 6: SPJ Diterima &amp; Siap Diverifikasi</span>
                                                </p>
                                                <p className="text-[10px] text-purple-900/90 dark:text-purple-300 font-medium leading-tight">
                                                    Tindakan: Periksa kuitansi &rarr; Tentukan <strong>Diteruskan ke PPK</strong> atau <strong>Perlu Revisi</strong>
                                                </p>
                                            </div>
                                        ) : isApproved ? (
                                            <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                                                <CheckCircle2 className="size-3 shrink-0" />
                                                <span>{item.title}</span>
                                            </p>
                                        ) : isNeedsApproval ? (
                                            <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                                                <Clock className="size-3 shrink-0" />
                                                <span>{item.title}</span>
                                            </p>
                                        ) : (
                                            <p className="text-[11px] font-bold text-primary flex items-center gap-1">
                                                <FileText className="size-3 shrink-0" />
                                                <span>{item.title}</span>
                                            </p>
                                        )}

                                        <p className="text-foreground line-clamp-1 text-xs font-semibold">{item.nama_kegiatan}</p>

                                        <div className="mt-0.5 flex items-center justify-between gap-2">
                                            <span className="text-muted-foreground truncate text-[10px]">
                                                {item.user_name} &bull; {item.user_unit}
                                            </span>
                                            <span className="text-foreground shrink-0 text-[10px] font-semibold">
                                                Rp {Number(item.total_usulan).toLocaleString('id-ID')}
                                            </span>
                                        </div>

                                        <div className="mt-1 flex items-center gap-1.5">
                                            {isSpj ? (
                                                <span className="py-0.5 inline-flex items-center gap-1 rounded-md border border-purple-400 bg-purple-500/20 px-2 text-[9px] font-bold text-purple-800 dark:border-purple-700 dark:text-purple-200">
                                                    <Receipt className="size-2.5" />
                                                    Verifikasi: Teruskan ke PPK / Revisi &rarr;
                                                </span>
                                            ) : isApproved ? (
                                                userRole === 'pengusul' ? (
                                                    <span className="py-0.2 inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-500/15 px-1.5 text-[9px] font-bold text-emerald-700 dark:border-emerald-800 dark:text-emerald-300">
                                                        <CheckCircle2 className="size-2.5" />
                                                        Unggah Bukti SPJ Sekarang &rarr;
                                                    </span>
                                                ) : (
                                                    <span className="py-0.2 inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-500/15 px-1.5 text-[9px] font-bold text-emerald-700 dark:border-emerald-800 dark:text-emerald-300">
                                                        <CheckCircle2 className="size-2.5" />
                                                        Disetujui Pimpinan &rarr;
                                                    </span>
                                                )
                                            ) : isNeedsApproval ? (
                                                <span className="py-0.2 inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-500/15 px-1.5 text-[9px] font-bold text-amber-700 dark:border-amber-800 dark:text-amber-300">
                                                    <Clock className="size-2.5" />
                                                    {item.status_terkini === 'Menunggu SK / Penetapan Universitas' ? 'Perlu SK & Persetujuan Dekanat \u2192' : 'Perlu Verifikasi Berkas \u2192'}
                                                </span>
                                            ) : (
                                                <span className="py-0.2 inline-flex items-center rounded-md border border-blue-200 bg-blue-500/10 px-1.5 text-[9px] font-semibold text-blue-600 dark:border-blue-900 dark:text-blue-400">
                                                    {item.status_terkini}
                                                </span>
                                            )}
                                            {isUnread && <span className="size-1.5 rounded-full bg-rose-500" title="Belum dibaca" />}
                                        </div>
                                    </div>
                                </DropdownMenuItem>
                            );
                        })
                    )}
                </DropdownMenuGroup>

                <DropdownMenuSeparator className="m-0" />

                {/* Footer link to full proposals page */}
                <div className="bg-muted/30 p-2 text-center">
                    <Button asChild variant="ghost" size="sm" className="h-7 w-full justify-center gap-1 text-xs">
                        <Link href={userRole === 'admin' || userRole === 'staf_keuangan' || userRole === 'pimpinan' ? '/verifikasi-dokumen' : '/dokumen-pengajuan'}>
                            <span>
                                {userRole === 'admin' || userRole === 'staf_keuangan' || userRole === 'pimpinan'
                                    ? 'Buka Menu Verifikasi Dokumen'
                                    : 'Lihat Semua Dokumen Pengajuan'}
                            </span>
                            <ChevronRight className="size-3" />
                        </Link>
                    </Button>
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
