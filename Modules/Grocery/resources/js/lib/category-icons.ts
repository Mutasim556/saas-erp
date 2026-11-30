import {
    Apple,
    Bean,
    Carrot,
    Cookie,
    CupSoda,
    Droplet,
    Fish,
    House,
    Leaf,
    type LucideIcon,
    Milk,
    Package,
    ShoppingBasket,
    Sparkles,
    Wheat,
} from 'lucide-react';

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
    Package,
    Wheat,
    Bean,
    Droplet,
    Leaf,
    Milk,
    CupSoda,
    Cookie,
    Apple,
    Carrot,
    Fish,
    ShoppingBasket,
    House,
    Sparkles,
};

export const CATEGORY_COLORS: Record<string, { label: string; badgeClass: string; iconClass: string; swatchClass: string }> = {
    emerald: {
        label: 'Emerald',
        badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        iconClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
        swatchClass: 'bg-emerald-500',
    },
    indigo: {
        label: 'Indigo',
        badgeClass: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
        iconClass: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
        swatchClass: 'bg-indigo-500',
    },
    amber: {
        label: 'Amber',
        badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
        iconClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
        swatchClass: 'bg-amber-500',
    },
    blue: {
        label: 'Blue',
        badgeClass: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
        iconClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
        swatchClass: 'bg-blue-500',
    },
    orange: {
        label: 'Orange',
        badgeClass: 'border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300',
        iconClass: 'bg-orange-500/12 text-orange-600 dark:text-orange-400',
        swatchClass: 'bg-orange-500',
    },
    red: {
        label: 'Red',
        badgeClass: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
        iconClass: 'bg-red-500/12 text-red-600 dark:text-red-400',
        swatchClass: 'bg-red-500',
    },
    pink: {
        label: 'Pink',
        badgeClass: 'border-pink-500/30 bg-pink-500/10 text-pink-700 dark:text-pink-300',
        iconClass: 'bg-pink-500/12 text-pink-600 dark:text-pink-400',
        swatchClass: 'bg-pink-500',
    },
    cyan: {
        label: 'Cyan',
        badgeClass: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
        iconClass: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400',
        swatchClass: 'bg-cyan-500',
    },
    violet: {
        label: 'Violet',
        badgeClass: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
        iconClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
        swatchClass: 'bg-violet-500',
    },
};

export function getCategoryIcon(name?: string | null): LucideIcon {
    if (name && CATEGORY_ICONS[name]) {
        return CATEGORY_ICONS[name];
    }
    return Package;
}

export function getCategoryColor(color?: string | null) {
    if (color && CATEGORY_COLORS[color]) {
        return CATEGORY_COLORS[color];
    }
    return CATEGORY_COLORS.emerald;
}
