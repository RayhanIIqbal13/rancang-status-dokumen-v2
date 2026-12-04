import { RealisasiAnggaran } from '@/types';
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function extractCatatanRekapSpj(raw?: string | null): string {
    let current = raw;
    for (let i = 0; i < 3; i++) {
        if (typeof current !== 'string') return '';
        const trimmed = current.trim();
        if (!trimmed) return '';
        if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
            try {
                const parsed = JSON.parse(trimmed) as Record<string, unknown>;
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    if (typeof parsed.catatan === 'string') {
                        current = parsed.catatan;
                        continue;
                    }
                    return '';
                }
            } catch {
                return trimmed;
            }
        }
        return trimmed;
    }
    return '';
}

export function getRealisasiCatatan(
    realisasi?: Pick<RealisasiAnggaran, 'catatan' | 'draf_rekap_spj'> | null,
): string {
    const parsedCatatan = extractCatatanRekapSpj(realisasi?.catatan);
    if (parsedCatatan) return parsedCatatan;
    return extractCatatanRekapSpj(realisasi?.draf_rekap_spj);
}
