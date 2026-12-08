import {
    Activity,
    Building2,
    LayoutDashboard,
    Package,
    Settings,
    ShieldAlert,
    type LucideIcon,
} from 'lucide-react';

export interface NavSubItem {
    id: string;
    label: string;
    href: string;
    permission?: string;
    matchPatterns?: string[];
}

export interface NavParentItem {
    id: string;
    label: string;
    icon: LucideIcon;
    href?: string;
    permission?: string;
    children?: NavSubItem[];
}

export interface NavSection {
    id: string;
    label: string;
    items: NavParentItem[];
}

export const PLATFORM_NAV_SECTIONS: NavSection[] = [
    {
        id: 'workspace',
        label: 'WORKSPACE',
        items: [
            {
                id: 'overview',
                label: 'Overview',
                icon: LayoutDashboard,
                href: '/admin/dashboard',
            },
        ],
    },
    {
        id: 'management',
        label: 'MANAGEMENT',
        items: [
            {
                id: 'business_management',
                label: 'Business Management',
                icon: Building2,
                permission: 'businesses.view',
                children: [
                    {
                        id: 'businesses',
                        label: 'Businesses',
                        href: '/admin/businesses',
                        permission: 'businesses.view',
                        matchPatterns: ['^/admin/businesses/?$', '^/admin/businesses/\\d+(/edit)?$'],
                    },
                    {
                        id: 'register_business',
                        label: 'Register Business',
                        href: '/admin/businesses/create',
                        permission: 'businesses.create',
                    },
                    {
                        id: 'lifecycle_history',
                        label: 'Lifecycle History',
                        href: '/admin/businesses/lifecycle-history',
                        permission: 'businesses.view',
                    },
                ],
            },
            {
                id: 'subscription_management',
                label: 'Subscription Management',
                icon: Package,
                permission: 'businesses.view',
                children: [
                    {
                        id: 'packages',
                        label: 'Subscription Packages',
                        href: '/admin/packages',
                        permission: 'businesses.view',
                        matchPatterns: ['^/admin/packages/?$', '^/admin/packages/create$', '^/admin/packages/\\d+(/edit)?$'],
                    },
                    {
                        id: 'package_features',
                        label: 'Feature Catalog',
                        href: '/admin/packages/features',
                        permission: 'businesses.view',
                    },
                    {
                        id: 'package_pricing',
                        label: 'Pricing Management',
                        href: '/admin/packages/pricing',
                        permission: 'businesses.view',
                    },
                    {
                        id: 'package_compare',
                        label: 'Compare Packages',
                        href: '/admin/packages/compare',
                        permission: 'businesses.view',
                    },
                    {
                        id: 'package_history',
                        label: 'Package History',
                        href: '/admin/packages/history',
                        permission: 'audit.view',
                    },
                    {
                        id: 'package_settings',
                        label: 'Package Settings',
                        href: '/admin/packages/settings',
                        permission: 'settings.view',
                    },
                ],
            },
            {
                id: 'administration',
                label: 'Administration',
                icon: Activity,
                children: [
                    {
                        id: 'administrators',
                        label: 'Administrators',
                        href: '/admin/administrators',
                        permission: 'administrators.view',
                    },
                    {
                        id: 'platform_activity',
                        label: 'Platform Activity',
                        href: '/admin/activity',
                        permission: 'audit.view',
                    },
                ],
            },
            {
                id: 'security_center',
                label: 'Security Center',
                icon: ShieldAlert,
                permission: 'security.sessions.view',
                children: [
                    {
                        id: 'security_overview',
                        label: 'Security Overview',
                        href: '/admin/security',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_cloudflare',
                        label: 'Cloudflare Firewall',
                        href: '/admin/security/cloudflare',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_auto_blocking',
                        label: 'Automatic IP Protection',
                        href: '/admin/security/auto-blocking',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_devices',
                        label: 'Device & Session Security',
                        href: '/admin/security/devices',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_file_integrity',
                        label: 'File Integrity Monitoring',
                        href: '/admin/security/file-integrity',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_database',
                        label: 'Database & Tenant Security',
                        href: '/admin/security/database',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_vulnerabilities',
                        label: 'Vulnerability Management',
                        href: '/admin/security/vulnerabilities',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_live_monitoring',
                        label: 'Live Threat Monitoring',
                        href: '/admin/security/live-monitoring',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_threat_map',
                        label: 'Geographic Threat Map',
                        href: '/admin/security/threat-map',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_health',
                        label: 'Security Health',
                        href: '/admin/security/health',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_incidents',
                        label: 'Security Incidents',
                        href: '/admin/security/incidents',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_restricted_activity',
                        label: 'Restricted Activity',
                        href: '/admin/security/restricted-activity',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_sensitive_files',
                        label: 'Sensitive File Attempts',
                        href: '/admin/security/sensitive-file-attempts',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_user_investigations',
                        label: 'User Investigations',
                        href: '/admin/security/user-investigations',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_network_intelligence',
                        label: 'Network Intelligence',
                        href: '/admin/security/network-intelligence',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_vulnerabilities',
                        label: 'Vulnerability Findings',
                        href: '/admin/security/vulnerabilities',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'geo_restrictions',
                        label: 'Geographic Access Control',
                        href: '/admin/security/geo-restrictions',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_evidence',
                        label: 'Security Evidence',
                        href: '/admin/security/evidence',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_notifications',
                        label: 'Security Notifications',
                        href: '/admin/security/notifications',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_analytics',
                        label: 'Security Analytics',
                        href: '/admin/security/analytics',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_reports',
                        label: 'Security Reports',
                        href: '/admin/security/reports',
                        permission: 'security.sessions.view',
                    },
                    {
                        id: 'security_logging',
                        label: 'Logging & Retention',
                        href: '/admin/security/settings/logging',
                        permission: 'settings.view',
                    },
                    {
                        id: 'security_settings',
                        label: 'Security Settings',
                        href: '/admin/security/settings',
                        permission: 'settings.view',
                    },
                ],
            },
            {
                id: 'settings',
                label: 'Settings',
                icon: Settings,
                permission: 'settings.view',
                children: [
                    {
                        id: 'settings_general',
                        label: 'General Settings',
                        href: '/admin/settings/general',
                        matchPatterns: ['^/admin/settings/?$', '^/admin/settings/general$'],
                    },
                    { id: 'settings_branding', label: 'Branding & Identity', href: '/admin/settings/branding' },
                    { id: 'settings_appearance', label: 'Appearance & Themes', href: '/admin/settings/appearance' },
                    { id: 'settings_localization', label: 'Language & Localization', href: '/admin/settings/localization' },
                    { id: 'settings_datetime', label: 'Date & Time', href: '/admin/settings/date-time' },
                    { id: 'settings_notifications', label: 'Notifications', href: '/admin/settings/notifications' },
                    { id: 'settings_email', label: 'Email Configuration', href: '/admin/settings/email' },
                    { id: 'settings_security', label: 'Security & Access', href: '/admin/settings/security' },
                    { id: 'settings_onboarding', label: 'Business Onboarding', href: '/admin/settings/onboarding' },
                    { id: 'settings_dashboard', label: 'Dashboard Preferences', href: '/admin/settings/dashboard' },
                    { id: 'settings_system', label: 'System Information', href: '/admin/settings/system' },
                    { id: 'settings_audit', label: 'Settings Audit History', href: '/admin/settings/audit-history' },
                ],
            },
        ],
    },
];

export function isSubItemActive(currentPath: string, item: NavSubItem): boolean {
    const cleanPath = currentPath.split('?')[0];
    if (item.matchPatterns && item.matchPatterns.length > 0) {
        return item.matchPatterns.some((pattern) => new RegExp(pattern).test(cleanPath));
    }

    return cleanPath === item.href;
}

export function isParentActive(currentPath: string, item: NavParentItem): boolean {
    const cleanPath = currentPath.split('?')[0];
    if (item.href) {
        return cleanPath === item.href;
    }

    return (item.children ?? []).some((child) => isSubItemActive(cleanPath, child));
}

export function formatRoleLabel(role?: string): string {
    const map: Record<string, string> = {
        super_admin: 'Super Administrator',
        platform_admin: 'Platform Administrator',
        business_management_admin: 'Business Management Admin',
        support_admin: 'Support Administrator',
        auditor: 'Read-only Auditor',
    };

    return (role && map[role]) || role || 'Administrator';
}
