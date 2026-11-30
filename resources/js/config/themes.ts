import { type ThemeColor } from '@/hooks/use-appearance';

export interface ThemeDefinition {
    id: ThemeColor;
    name: string;
    description: string;
    primary: string;
    primaryDark: string;
    sidebarGradient: string;
    lightGradient: string;
}

export const THEME_REGISTRY: ThemeDefinition[] = [
    {
        id: 'emerald',
        name: 'Emerald',
        description: 'Fresh and natural.',
        primary: '#047857',
        primaryDark: '#043C2C',
        sidebarGradient: 'linear-gradient(180deg, #043C2C 0%, #065F46 60%, #047857 100%)',
        lightGradient: 'linear-gradient(135deg, #E6F5ED 0%, #F8FAFC 50%, #E0F2FE 100%)',
    },
    {
        id: 'indigo',
        name: 'Indigo',
        description: 'Professional and elegant.',
        primary: '#4338CA',
        primaryDark: '#24205F',
        sidebarGradient: 'linear-gradient(180deg, #24205F 0%, #3730A3 60%, #4338CA 100%)',
        lightGradient: 'linear-gradient(135deg, #EEEDFC 0%, #F8FAFC 50%, #F5E8FF 100%)',
    },
    {
        id: 'ocean',
        name: 'Ocean',
        description: 'Clean and modern.',
        primary: '#0369A1',
        primaryDark: '#082F49',
        sidebarGradient: 'linear-gradient(180deg, #082F49 0%, #075985 60%, #0369A1 100%)',
        lightGradient: 'linear-gradient(135deg, #E4F2FC 0%, #F8FAFC 50%, #ECFDF5 100%)',
    },
    {
        id: 'violet',
        name: 'Violet',
        description: 'Premium and creative.',
        primary: '#6D28D9',
        primaryDark: '#3B0764',
        sidebarGradient: 'linear-gradient(180deg, #3B0764 0%, #5B21B6 60%, #6D28D9 100%)',
        lightGradient: 'linear-gradient(135deg, #F0E9FC 0%, #F8FAFC 50%, #FCE7F3 100%)',
    },
    {
        id: 'teal',
        name: 'Teal',
        description: 'Calm and sophisticated.',
        primary: '#0F766E',
        primaryDark: '#042F2E',
        sidebarGradient: 'linear-gradient(180deg, #042F2E 0%, #115E59 60%, #0F766E 100%)',
        lightGradient: 'linear-gradient(135deg, #E0F5F1 0%, #F8FAFC 50%, #E0F2FE 100%)',
    },
];

export interface TopbarThemeDefinition {
    id: import('@/hooks/use-appearance').TopbarTheme;
    name: string;
    start: string;
    end: string;
    foreground: string;
}

export const TOPBAR_THEMES: TopbarThemeDefinition[] = [
    { id: 'white', name: 'White', start: '#FFFFFF', end: '#F1F5F9', foreground: '#0F172A' },
    { id: 'midnight', name: 'Midnight', start: '#0F172A', end: '#334155', foreground: '#FFFFFF' },
    { id: 'emerald', name: 'Emerald', start: '#064E3B', end: '#047857', foreground: '#FFFFFF' },
    { id: 'royal-blue', name: 'Royal Blue', start: '#1E3A8A', end: '#1D4ED8', foreground: '#FFFFFF' },
    { id: 'purple', name: 'Purple', start: '#4C1D95', end: '#6D28D9', foreground: '#FFFFFF' },
    { id: 'rose', name: 'Rose', start: '#881337', end: '#BE185D', foreground: '#FFFFFF' },
    { id: 'amber', name: 'Amber', start: '#F59E0B', end: '#FCD34D', foreground: '#422006' },
    { id: 'teal', name: 'Teal', start: '#134E4A', end: '#0F766E', foreground: '#FFFFFF' },
    { id: 'soft-blue', name: 'Soft Blue', start: '#DBEAFE', end: '#E0F2FE', foreground: '#1E3A8A' },
    { id: 'soft-mint', name: 'Soft Mint', start: '#D1FAE5', end: '#ECFDF5', foreground: '#064E3B' },
];
