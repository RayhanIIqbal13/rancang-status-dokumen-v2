import { useEffect, useState } from 'react';

export type Appearance = 'light' | 'dark' | 'system';

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;

const applyTheme = (appearance: Appearance) => {
    if (typeof document === 'undefined') return;
    const isDark = appearance === 'dark' || (appearance === 'system' && prefersDark());
    document.documentElement.classList.toggle('dark', isDark);
};

const getSavedAppearance = (): Appearance => {
    if (typeof window === 'undefined') return 'system';
    try {
        const appearance = localStorage.getItem('appearance') as Appearance | null;
        if (appearance && ['light', 'dark', 'system'].includes(appearance)) {
            return appearance;
        }
        const prefs = localStorage.getItem('dashboard_preferences');
        if (prefs) {
            const parsed = JSON.parse(prefs);
            if (parsed.themeMode && ['light', 'dark', 'system'].includes(parsed.themeMode)) {
                return parsed.themeMode;
            }
        }
    } catch {
        // fallback
    }
    return 'system';
};

const syncDashboardPreferences = (mode: Appearance) => {
    try {
        const prefs = localStorage.getItem('dashboard_preferences');
        const parsed = prefs ? JSON.parse(prefs) : {};
        parsed.themeMode = mode;
        localStorage.setItem('dashboard_preferences', JSON.stringify(parsed));
    } catch {
        // fallback
    }
};

export function initializeTheme() {
    if (typeof window === 'undefined') return;
    const savedAppearance = getSavedAppearance();
    applyTheme(savedAppearance);

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', () => {
        const current = getSavedAppearance();
        if (current === 'system') {
            applyTheme('system');
        }
    });
}

export function useAppearance() {
    const [appearance, setAppearance] = useState<Appearance>(() => getSavedAppearance());

    const updateAppearance = (mode: Appearance) => {
        setAppearance(mode);
        try {
            localStorage.setItem('appearance', mode);
            syncDashboardPreferences(mode);
        } catch {
            // fallback
        }
        applyTheme(mode);
    };

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const handleStorage = (e: StorageEvent) => {
            if (e.key === 'appearance' && e.newValue) {
                const mode = e.newValue as Appearance;
                if (['light', 'dark', 'system'].includes(mode)) {
                    setAppearance(mode);
                    applyTheme(mode);
                }
            } else if (e.key === 'dashboard_preferences' && e.newValue) {
                try {
                    const parsed = JSON.parse(e.newValue);
                    if (parsed.themeMode && ['light', 'dark', 'system'].includes(parsed.themeMode)) {
                        setAppearance(parsed.themeMode);
                        applyTheme(parsed.themeMode);
                    }
                } catch {
                    // fallback
                }
            }
        };

        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    return { appearance, updateAppearance };
}
