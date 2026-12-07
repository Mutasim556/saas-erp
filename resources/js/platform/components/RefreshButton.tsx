import { Button } from '@/components/ui/button';
import { router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useState } from 'react';

interface Props {
    label?: string;
    className?: string;
    variant?: 'default' | 'secondary' | 'outline' | 'ghost';
    iconClassName?: string;
}

export default function RefreshButton({
    label = 'Refresh',
    className = '',
    variant = 'secondary',
    iconClassName = 'mr-1.5 h-4 w-4',
}: Props) {
    const [status, setStatus] = useState<'idle' | 'refreshing' | 'done'>('idle');

    const handleRefresh = () => {
        if (status !== 'idle') return;
        setStatus('refreshing');
        const startedAt = Date.now();

        router.reload({
            onFinish: () => {
                const elapsed = Date.now() - startedAt;
                const remaining = Math.max(0, 700 - elapsed);
                setTimeout(() => {
                    setStatus('done');
                    setTimeout(() => setStatus('idle'), 1500);
                }, remaining);
            },
        });
    };

    return (
        <Button
            type="button"
            variant={status === 'done' ? 'default' : variant}
            size="sm"
            disabled={status === 'refreshing'}
            onClick={handleRefresh}
            className={`transition-all duration-300 ${
                status === 'done'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-600 border-0'
                    : className
            }`}
        >
            {status === 'done' ? (
                <>
                    <Check className={iconClassName} />
                    <span>Done!</span>
                </>
            ) : (
                <>
                    <svg
                        className={`${iconClassName} ${status === 'refreshing' ? 'animate-spin' : ''}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2.3"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                        />
                    </svg>
                    <span>{status === 'refreshing' ? 'Refreshing...' : label}</span>
                </>
            )}
        </Button>
    );
}
