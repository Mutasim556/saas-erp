import { cn } from '@/lib/utils';
import { type NavItem } from '@/types';
import { Link } from '@inertiajs/react';
import { CalendarClock, Globe, LockKeyhole, Palette, Settings, UserRound } from 'lucide-react';
import { type PropsWithChildren } from 'react';

const navGroups: Array<{ label: string; items: Array<NavItem & { description: string }> }> = [
    {
        label: 'ACCOUNT',
        items: [
            { title: 'Profile', url: '/settings/profile', icon: UserRound, description: 'Personal info & account' },
            { title: 'Password', url: '/settings/password', icon: LockKeyhole, description: 'Security & password' },
        ],
    },
    {
        label: 'PREFERENCES',
        items: [
            { title: 'Appearance', url: '/settings/appearance', icon: Palette, description: 'Theme & display mode' },
            { title: 'Date & Time', url: '/settings/date-time', icon: CalendarClock, description: 'Global date formatting' },
            { title: 'Language & Region', url: '/settings/localization', icon: Globe, description: 'English / বাংলা & numerals' },
        ],
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';

    return (
        <div className="mx-auto w-full max-w-[1600px] space-y-6 p-3 sm:p-4 lg:p-6">
            <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                    <Settings className="h-5 w-5" />
                </div>
                <div>
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Settings Center</h1>
                    <p className="text-xs text-muted-foreground sm:text-sm">
                        Manage your profile, security, appearance and global ERP preferences.
                    </p>
                </div>
            </div>

            <div className="flex flex-col gap-6 lg:flex-row">
                <aside className="w-full shrink-0 lg:w-60">
                    <nav className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:rounded-[14px] lg:border lg:bg-card lg:p-3">
                        {navGroups.map((group) => (
                            <div key={group.label} className="flex gap-1.5 lg:flex-col lg:gap-1">
                                <div className="hidden px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground lg:block">
                                    {group.label}
                                </div>
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    const active = currentPath === item.url;
                                    return (
                                        <Link
                                            key={item.url}
                                            href={item.url}
                                            prefetch
                                            className={cn(
                                                'flex shrink-0 items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm transition-colors duration-150',
                                                active
                                                    ? 'border-l-4 border-l-primary bg-primary/10 font-medium text-primary'
                                                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                                            )}
                                        >
                                            {Icon && <Icon className="h-4 w-4 shrink-0" />}
                                            <div className="min-w-0">
                                                <div className="truncate">{item.title}</div>
                                                <div className="hidden truncate text-xs font-normal text-muted-foreground lg:block">
                                                    {item.description}
                                                </div>
                                            </div>
                                        </Link>
                                    );
                                })}
                            </div>
                        ))}
                    </nav>
                </aside>

                <div className="min-w-0 flex-1">{children}</div>
            </div>
        </div>
    );
}
