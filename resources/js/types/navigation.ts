import { type LucideIcon } from 'lucide-react';

export interface NavItem {
    title: string;
    href: string | null;
    icon?: LucideIcon;
    disabled?: boolean;
    badge?: string;
    permission?: string;
    feature?: string;
}

export interface NavGroup {
    title: string;
    icon?: LucideIcon;
    items: NavItem[];
    defaultOpen?: boolean;
    permission?: string;
    feature?: string;
}

export interface NavSection {
    label: string;
    items?: NavItem[];
    groups?: NavGroup[];
}

export interface ModuleOption {
    name: string;
    identifier: string;
    href: string;
    icon: LucideIcon;
}

export interface ModuleShellConfig {
    name: string;
    identifier: string;
    icon: LucideIcon;
    accentColorVar: string;
    homeHref: string;
    navSections: NavSection[];
    availableModules?: ModuleOption[];
}
