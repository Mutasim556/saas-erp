import { useEffect, useState } from 'react';

export type Appearance = 'light' | 'dark' | 'system';
export type ThemeColor = 'emerald' | 'indigo' | 'ocean' | 'violet' | 'teal';
export type TopbarTheme =
    | 'white'
    | 'midnight'
    | 'emerald'
    | 'royal-blue'
    | 'purple'
    | 'rose'
    | 'amber'
    | 'teal'
    | 'soft-blue'
    | 'soft-mint';
export type TopbarStyle = 'solid' | 'gradient';
export type TopbarColorMode = 'match_sidebar' | 'independent';

export const THEME_COLORS: Array<{ id: ThemeColor; label: string; swatch: string }> = [
    { id: 'emerald', label: 'Emerald', swatch: '#047857' },
    { id: 'indigo', label: 'Indigo', swatch: '#4338CA' },
    { id: 'ocean', label: 'Ocean', swatch: '#0369A1' },
    { id: 'violet', label: 'Violet', swatch: '#6D28D9' },
    { id: 'teal', label: 'Teal', swatch: '#0F766E' },
];

const VALID_THEMES: ThemeColor[] = ['emerald', 'indigo', 'ocean', 'violet', 'teal'];
const VALID_TOPBAR_THEMES: TopbarTheme[] = [
    'white',
    'midnight',
    'emerald',
    'royal-blue',
    'purple',
    'rose',
    'amber',
    'teal',
    'soft-blue',
    'soft-mint',
];
const VALID_TOPBAR_STYLES: TopbarStyle[] = ['solid', 'gradient'];
const VALID_TOPBAR_MODES: TopbarColorMode[] = ['match_sidebar', 'independent'];

const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

const applyTheme = (appearance: Appearance) => {
    const isDark = appearance === 'dark' || (appearance === 'system' && prefersDark());

    document.documentElement.classList.toggle('dark', isDark);
};

const applyThemeColor = (color: ThemeColor) => {
    const safeColor = VALID_THEMES.includes(color) ? color : 'emerald';
    document.documentElement.setAttribute('data-theme', safeColor);
};

const applyEffectiveTopbar = (mode: TopbarColorMode, colorTheme: ThemeColor, topbarTheme: TopbarTheme) => {
    if (mode === 'match_sidebar') {
        document.documentElement.setAttribute('data-topbar', colorTheme);
    } else {
        const safe = VALID_TOPBAR_THEMES.includes(topbarTheme) ? topbarTheme : 'midnight';
        document.documentElement.setAttribute('data-topbar', safe);
    }
};

const applyTopbarStyle = (style: TopbarStyle) => {
    const safe = VALID_TOPBAR_STYLES.includes(style) ? style : 'gradient';
    document.documentElement.setAttribute('data-topbar-style', safe);
};

const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

const handleSystemThemeChange = () => {
    const currentAppearance = localStorage.getItem('appearance') as Appearance;
    applyTheme(currentAppearance || 'system');
};

export function initializeTheme() {
    const savedAppearance = (localStorage.getItem('appearance') as Appearance) || 'system';
    const savedColor = (localStorage.getItem('themeColor') as ThemeColor) || 'emerald';
    const savedTopbarTheme = (localStorage.getItem('topbarTheme') as TopbarTheme) || 'midnight';
    const savedTopbarStyle = (localStorage.getItem('topbarStyle') as TopbarStyle) || 'gradient';
    const savedTopbarMode = (localStorage.getItem('topbarColorMode') as TopbarColorMode) || 'independent';

    applyTheme(savedAppearance);
    applyThemeColor(savedColor);
    applyEffectiveTopbar(savedTopbarMode, savedColor, savedTopbarTheme);
    applyTopbarStyle(savedTopbarStyle);

    mediaQuery.addEventListener('change', handleSystemThemeChange);
}

export function useAppearance() {
    const [appearance, setAppearance] = useState<Appearance>('system');
    const [themeColor, setThemeColor] = useState<ThemeColor>('emerald');
    const [topbarTheme, setTopbarTheme] = useState<TopbarTheme>('midnight');
    const [topbarStyle, setTopbarStyle] = useState<TopbarStyle>('gradient');
    const [topbarColorMode, setTopbarColorMode] = useState<TopbarColorMode>('independent');

    const updateAppearance = (mode: Appearance) => {
        setAppearance(mode);
        localStorage.setItem('appearance', mode);
        applyTheme(mode);
    };

    const updateThemeColor = (color: ThemeColor) => {
        const safeColor = VALID_THEMES.includes(color) ? color : 'emerald';
        setThemeColor(safeColor);
        localStorage.setItem('themeColor', safeColor);
        applyThemeColor(safeColor);
        const currentMode = (localStorage.getItem('topbarColorMode') as TopbarColorMode) || topbarColorMode;
        const currentTopbar = (localStorage.getItem('topbarTheme') as TopbarTheme) || topbarTheme;
        applyEffectiveTopbar(currentMode, safeColor, currentTopbar);
    };

    const updateTopbarTheme = (theme: TopbarTheme) => {
        const safe = VALID_TOPBAR_THEMES.includes(theme) ? theme : 'midnight';
        setTopbarTheme(safe);
        localStorage.setItem('topbarTheme', safe);
        const currentMode = (localStorage.getItem('topbarColorMode') as TopbarColorMode) || topbarColorMode;
        if (currentMode === 'independent') {
            applyEffectiveTopbar('independent', themeColor, safe);
        }
    };

    const updateTopbarStyle = (style: TopbarStyle) => {
        const safe = VALID_TOPBAR_STYLES.includes(style) ? style : 'gradient';
        setTopbarStyle(safe);
        localStorage.setItem('topbarStyle', safe);
        applyTopbarStyle(safe);
    };

    const updateTopbarColorMode = (mode: TopbarColorMode) => {
        const safe = VALID_TOPBAR_MODES.includes(mode) ? mode : 'independent';
        setTopbarColorMode(safe);
        localStorage.setItem('topbarColorMode', safe);
        const currentColor = (localStorage.getItem('themeColor') as ThemeColor) || themeColor;
        const currentTopbar = (localStorage.getItem('topbarTheme') as TopbarTheme) || topbarTheme;
        applyEffectiveTopbar(safe, currentColor, currentTopbar);
    };

    useEffect(() => {
        const savedAppearance = (localStorage.getItem('appearance') as Appearance | null) || 'system';
        const savedColor = (localStorage.getItem('themeColor') as ThemeColor | null) || 'emerald';
        const savedTopbarTheme = (localStorage.getItem('topbarTheme') as TopbarTheme | null) || 'midnight';
        const savedTopbarStyle = (localStorage.getItem('topbarStyle') as TopbarStyle | null) || 'gradient';
        const savedTopbarMode = (localStorage.getItem('topbarColorMode') as TopbarColorMode | null) || 'independent';

        setAppearance(savedAppearance);
        setThemeColor(savedColor);
        setTopbarTheme(savedTopbarTheme);
        setTopbarStyle(savedTopbarStyle);
        setTopbarColorMode(savedTopbarMode);

        applyTheme(savedAppearance);
        applyThemeColor(savedColor);
        applyEffectiveTopbar(savedTopbarMode, savedColor, savedTopbarTheme);
        applyTopbarStyle(savedTopbarStyle);

        return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
    }, []);

    return {
        appearance,
        updateAppearance,
        themeColor,
        updateThemeColor,
        topbarTheme,
        updateTopbarTheme,
        topbarStyle,
        updateTopbarStyle,
        topbarColorMode,
        updateTopbarColorMode,
    };
}
