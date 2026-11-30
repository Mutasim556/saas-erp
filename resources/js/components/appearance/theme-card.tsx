import { type ThemeDefinition } from '@/config/themes';
import { Check } from 'lucide-react';

interface ThemeCardProps {
    theme: ThemeDefinition;
    selected: boolean;
    onSelect: (id: ThemeDefinition['id']) => void;
}

export function ThemeCard({ theme, selected, onSelect }: ThemeCardProps) {
    return (
        <button
            type="button"
            onClick={() => onSelect(theme.id)}
            aria-pressed={selected}
            className={`group flex flex-col gap-3 rounded-xl border p-3 text-left transition-all duration-200 motion-reduce:transition-none ${
                selected
                    ? 'border-primary ring-2 ring-primary/30 bg-card shadow-sm'
                    : 'border-border/70 bg-card hover:border-primary/40 hover:shadow-xs'
            }`}
        >
            {/* Miniature Layout Preview */}
            <div
                className="flex h-24 w-full overflow-hidden rounded-lg border border-black/10 dark:border-white/10"
                style={{ background: theme.lightGradient }}
            >
                <div className="flex w-8 shrink-0 flex-col gap-1.5 p-1.5" style={{ background: theme.sidebarGradient }}>
                    <div className="h-2 w-full rounded-xs bg-white/80" />
                    <div className="h-1.5 w-4/5 rounded-xs bg-white/40" />
                    <div className="h-1.5 w-3/5 rounded-xs bg-white/40" />
                </div>
                <div className="flex flex-1 flex-col justify-between p-2">
                    <div className="h-2 w-1/2 rounded-xs bg-slate-300/80" />
                    <div className="flex items-center justify-between gap-2">
                        <div className="h-4 flex-1 rounded-xs bg-white/90 shadow-2xs" />
                        <div className="h-4 w-10 rounded-xs" style={{ backgroundColor: theme.primary }} />
                    </div>
                </div>
            </div>

            <div className="flex items-start justify-between gap-2">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{theme.name}</span>
                        <span
                            className="size-3 rounded-full border border-black/10"
                            style={{ backgroundColor: theme.primary }}
                        />
                    </div>
                    <p className="text-xs text-muted-foreground">{theme.description}</p>
                </div>
                {selected && (
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3" aria-hidden="true" />
                    </span>
                )}
            </div>
        </button>
    );
}
