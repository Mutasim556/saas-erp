import AppLogoIcon from '@/components/app-logo-icon';
import AppearanceToggleDropdown from '@/components/appearance-dropdown';
import { Link } from '@inertiajs/react';
import { CheckCircle2, ShieldCheck, Store } from 'lucide-react';
import { type PropsWithChildren } from 'react';

interface AuthSplitLayoutProps {
    title?: string;
    description?: string;
}

export default function AuthSplitLayout({ children, title, description }: PropsWithChildren<AuthSplitLayoutProps>) {
    return (
        <div className="relative grid min-h-dvh flex-col items-center justify-center px-4 py-8 sm:px-6 lg:max-w-none lg:grid-cols-2 lg:px-0 lg:py-0">
            {/* Left Branding Panel (Desktop) */}
            <div className="relative hidden h-full flex-col justify-between overflow-hidden bg-zinc-950 p-10 text-white lg:flex dark:border-r dark:border-border">
                <div
                    className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-[var(--grocery-primary)]/20 blur-3xl"
                    aria-hidden="true"
                />
                <div
                    className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-[var(--grocery-secondary)]/20 blur-3xl"
                    aria-hidden="true"
                />

                <Link href={route('home')} className="relative z-10 flex items-center gap-2.5 text-lg font-semibold">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-[var(--grocery-primary)] text-white">
                        <AppLogoIcon className="size-5 fill-current text-white" />
                    </div>
                    <span>SaaS ERP</span>
                </Link>

                <div className="relative z-10 my-auto max-w-md space-y-6">
                    <div className="space-y-3">
                        <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                            Built for Bangladesh Retail
                        </span>
                        <h2 className="text-3xl font-semibold tracking-tight text-white">
                            One platform for your shops, inventory, and accounts.
                        </h2>
                        <p className="text-sm leading-relaxed text-zinc-400">
                            Manage grocery and retail operations with multi-shop stock control, accurate costing, and
                            role-based access.
                        </p>
                    </div>

                    <ul className="space-y-3 text-sm text-zinc-300">
                        <li className="flex items-center gap-2.5">
                            <CheckCircle2 className="size-4 shrink-0 text-emerald-400" aria-hidden="true" />
                            <span>Multi-shop &amp; warehouse inventory tracking</span>
                        </li>
                        <li className="flex items-center gap-2.5">
                            <Store className="size-4 shrink-0 text-indigo-400" aria-hidden="true" />
                            <span>Fast POS with BDT, English &amp; Bangla support</span>
                        </li>
                        <li className="flex items-center gap-2.5">
                            <ShieldCheck className="size-4 shrink-0 text-amber-400" aria-hidden="true" />
                            <span>Tenant-isolated data &amp; audit-ready ledgers</span>
                        </li>
                    </ul>
                </div>

                <p className="relative z-10 text-xs text-zinc-500">
                    &copy; {new Date().getFullYear()} SaaS ERP. All rights reserved.
                </p>
            </div>

            {/* Right Form Panel */}
            <div className="relative flex w-full flex-col justify-center lg:p-8">
                <div className="absolute top-4 right-4 lg:top-6 lg:right-6">
                    <AppearanceToggleDropdown />
                </div>

                <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[380px]">
                    <Link
                        href={route('home')}
                        className="flex items-center justify-center gap-2 text-base font-semibold lg:hidden"
                    >
                        <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--grocery-primary)] text-white">
                            <AppLogoIcon className="size-4 fill-current text-white" />
                        </div>
                        <span>SaaS ERP</span>
                    </Link>

                    <div className="flex flex-col space-y-1.5 text-center sm:text-left">
                        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                        {description && <p className="text-sm text-muted-foreground">{description}</p>}
                    </div>

                    {children}
                </div>
            </div>
        </div>
    );
}
