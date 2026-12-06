import { Badge } from '@/components/ui/badge';
import { router } from '@inertiajs/react';
import { useState } from 'react';

interface StatusSwitchProps {
    status: string;
    href?: string;
    url?: string;
    disabled?: boolean;
    label?: string;
}

export function StatusSwitch({ status, href, url, disabled = false, label = 'Toggle status' }: StatusSwitchProps) {
    const targetUrl = href ?? url ?? '';
    const [loading, setLoading] = useState(false);

    if (status === 'archived') {
        return (
            <Badge variant="outline" className="text-xs text-muted-foreground">
                Archived
            </Badge>
        );
    }

    const isActive = status === 'active';

    const toggle = () => {
        if (disabled || loading) return;
        setLoading(true);
        router.patch(
            targetUrl,
            { status: isActive ? 'inactive' : 'active' },
            {
                preserveScroll: true,
                onFinish: () => setLoading(false),
            },
        );
    };

    return (
        <button
            type="button"
            role="switch"
            aria-checked={isActive}
            aria-label={label}
            disabled={disabled || loading}
            onClick={toggle}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${
                isActive ? 'bg-emerald-600' : 'bg-muted-foreground/30'
            }`}
        >
            <span
                className={`pointer-events-none block size-4 rounded-full bg-white shadow-xs transition-transform duration-200 motion-reduce:transition-none ${
                    isActive ? 'translate-x-4' : 'translate-x-0'
                }`}
            />
        </button>
    );
}
