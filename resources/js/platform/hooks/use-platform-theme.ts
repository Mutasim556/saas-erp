import { useEffect, useState } from 'react';

export type PlatformPaletteKey = 'indigo' | 'emerald' | 'ocean' | 'violet' | 'teal' | 'rose' | 'midnight';

export interface PlatformThemePrefs {
    palette: PlatformPaletteKey;
    sidebarStyle: 'gradient' | 'solid';
    topbarStyle: 'surface' | 'match_sidebar';
    density: 'comfortable' | 'compact';
    animationSpeed: number;
}

export const PLATFORM_PALETTES: Record<
    PlatformPaletteKey,
    { label: string; sidebar: string; sidebarSolid: string; primary: string; accent: string }
> = {
    indigo: {
        label: 'Indigo',
        sidebar: 'linear-gradient(165deg, #111827 0%, #312E81 100%)',
        sidebarSolid: '#1E1B4B',
        primary: 'linear-gradient(100deg, #4338CA 0%, #6366F1 100%)',
        accent: '#818CF8',
    },
    emerald: {
        label: 'Emerald',
        sidebar: 'linear-gradient(165deg, #022C22 0%, #064E3B 100%)',
        sidebarSolid: '#064E3B',
        primary: 'linear-gradient(100deg, #047857 0%, #10B981 100%)',
        accent: '#34D399',
    },
    ocean: {
        label: 'Ocean',
        sidebar: 'linear-gradient(165deg, #082F49 0%, #0C4A6E 100%)',
        sidebarSolid: '#0C4A6E',
        primary: 'linear-gradient(100deg, #0369A1 0%, #0EA5E9 100%)',
        accent: '#38BDF8',
    },
    violet: {
        label: 'Violet',
        sidebar: 'linear-gradient(165deg, #1E103D 0%, #4C1D95 100%)',
        sidebarSolid: '#4C1D95',
        primary: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 100%)',
        accent: '#C084FC',
    },
    teal: {
        label: 'Teal',
        sidebar: 'linear-gradient(165deg, #042F2E 0%, #134E4A 100%)',
        sidebarSolid: '#134E4A',
        primary: 'linear-gradient(100deg, #0F766E 0%, #14B8A6 100%)',
        accent: '#2DD4BF',
    },
    rose: {
        label: 'Rose',
        sidebar: 'linear-gradient(165deg, #3B0A20 0%, #881337 100%)',
        sidebarSolid: '#881337',
        primary: 'linear-gradient(100deg, #BE123C 0%, #E11D48 100%)',
        accent: '#FB7185',
    },
    midnight: {
        label: 'Midnight',
        sidebar: 'linear-gradient(165deg, #020617 0%, #1E293B 100%)',
        sidebarSolid: '#1E293B',
        primary: 'linear-gradient(100deg, #334155 0%, #475569 100%)',
        accent: '#94A3B8',
    },
};

export const DEFAULT_PLATFORM_THEME: PlatformThemePrefs = {
    palette: 'indigo',
    sidebarStyle: 'gradient',
    topbarStyle: 'surface',
    density: 'comfortable',
    animationSpeed: 800,
};

const STORAGE_KEY = 'platform_theme_prefs_v1';

export function usePlatformTheme() {
    const [prefs, setPrefs] = useState<PlatformThemePrefs>(() => {
        if (typeof window === 'undefined') return DEFAULT_PLATFORM_THEME;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? { ...DEFAULT_PLATFORM_THEME, ...JSON.parse(raw) } : DEFAULT_PLATFORM_THEME;
        } catch {
            return DEFAULT_PLATFORM_THEME;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
        } catch {
            // ignore storage errors
        }
    }, [prefs]);

    const paletteConfig = PLATFORM_PALETTES[prefs.palette] ?? PLATFORM_PALETTES.indigo;

    return {
        prefs,
        setPrefs,
        paletteConfig,
        resetDefaults: () => setPrefs(DEFAULT_PLATFORM_THEME),
    };
}
