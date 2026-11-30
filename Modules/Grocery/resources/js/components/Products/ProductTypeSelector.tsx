import { Check, Package, Scale } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type ProductTypeValue = 'loose' | 'packaged';

interface ProductTypeSelectorProps {
    value: ProductTypeValue;
    onChange: (value: ProductTypeValue) => void;
    disabled?: boolean;
}

const PRODUCT_TYPES: Array<{
    value: ProductTypeValue;
    title: string;
    titleBn: string;
    description: string;
    examples: string[];
    icon: typeof Scale;
    accentClass: string;
    selectedBorderClass: string;
    iconBgClass: string;
}> = [
    {
        value: 'loose',
        title: 'Loose Product',
        titleBn: 'খোলা পণ্য',
        description:
            'Products sold by measurable quantity or individual count, without requiring a fixed sealed retail package.',
        examples: ['Rice', 'Flour', 'Sugar', 'Lentils', 'Loose oil', 'Eggs'],
        icon: Scale,
        accentClass: 'text-emerald-600 dark:text-emerald-400',
        selectedBorderClass:
            'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-500/5 dark:bg-emerald-500/10',
        iconBgClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    },
    {
        value: 'packaged',
        title: 'Packaged Product',
        titleBn: 'প্যাকেটজাত পণ্য',
        description:
            'Products sold as identifiable packages, bottles, boxes or other whole retail units.',
        examples: ['Biscuits', 'Bottled oil', 'Packaged spices', 'Noodles', 'Soap'],
        icon: Package,
        accentClass: 'text-indigo-600 dark:text-indigo-400',
        selectedBorderClass:
            'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-500/5 dark:bg-indigo-500/10',
        iconBgClass: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
    },
];

export function ProductTypeSelector({ value, onChange, disabled = false }: ProductTypeSelectorProps) {
    return (
        <div role="radiogroup" aria-label="Product Type" className="grid gap-4 sm:grid-cols-2">
            {PRODUCT_TYPES.map((type) => {
                const Icon = type.icon;
                const isSelected = value === type.value;

                return (
                    <button
                        key={type.value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={disabled}
                        onClick={() => onChange(type.value)}
                        className={cn(
                            'group relative flex flex-col items-start rounded-xl border p-4 text-left transition-all motion-reduce:transition-none',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                            isSelected
                                ? type.selectedBorderClass
                                : 'border-border bg-card hover:border-muted-foreground/40 hover:shadow-sm',
                            disabled && 'cursor-not-allowed opacity-60'
                        )}
                    >
                        <div className="flex w-full items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div
                                    className={cn(
                                        'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                                        type.iconBgClass
                                    )}
                                >
                                    <Icon className="h-5 w-5" />
                                </div>
                                <div>
                                    <div className="font-semibold text-foreground">{type.title}</div>
                                    <div className={cn('text-xs font-medium', type.accentClass)}>
                                        {type.titleBn}
                                    </div>
                                </div>
                            </div>

                            {isSelected && (
                                <span
                                    className={cn(
                                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                                        type.iconBgClass
                                    )}
                                >
                                    <Check className="h-3.5 w-3.5" />
                                </span>
                            )}
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                            {type.description}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                            {type.examples.map((ex) => (
                                <Badge key={ex} variant="secondary" className="text-[11px] font-normal">
                                    {ex}
                                </Badge>
                            ))}
                        </div>
                    </button>
                );
            })}
        </div>
    );
}
