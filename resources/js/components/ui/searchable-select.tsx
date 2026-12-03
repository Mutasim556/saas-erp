import { Check, ChevronDown, Loader2, Search, X } from 'lucide-react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export interface SearchableSelectOption {
    value: string;
    label: string;
    sublabel?: string;
    keywords?: string;
    badge?: string;
    disabled?: boolean;
}

export interface SearchableSelectProps {
    options: SearchableSelectOption[];
    value?: string | null;
    onValueChange: (value: string) => void;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    disabled?: boolean;
    clearable?: boolean;
    loading?: boolean;
    className?: string;
    triggerClassName?: string;
    leadingIcon?: React.ReactNode;
    onSearchChange?: (query: string) => void;
}

const OPEN_EVENT = 'ui012-searchable-select-open';

export function SearchableSelect({
    options,
    value,
    onValueChange,
    placeholder = 'Select an option...',
    searchPlaceholder = 'Search...',
    emptyText = 'No matching results found.',
    disabled = false,
    clearable = false,
    loading = false,
    className,
    triggerClassName,
    leadingIcon,
    onSearchChange,
}: SearchableSelectProps) {
    const instanceId = useId();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlightIndex, setHighlightIndex] = useState(0);
    const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean }>({
        top: 0,
        left: 0,
        width: 240,
        openUp: false,
    });

    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);

    const selectedOption = useMemo(
        () => options.find((o) => o.value === String(value ?? '')),
        [options, value],
    );

    const filteredOptions = useMemo(() => {
        if (onSearchChange) return options;
        const q = query.trim().toLowerCase();
        if (!q) return options;
        return options.filter(
            (o) =>
                o.label.toLowerCase().includes(q) ||
                (o.sublabel ?? '').toLowerCase().includes(q) ||
                (o.keywords ?? '').toLowerCase().includes(q),
        );
    }, [options, query, onSearchChange]);

    const updatePosition = useCallback(() => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const openUp = spaceBelow < 260 && rect.top > 260;
        setCoords({
            top: openUp ? rect.top - 4 : rect.bottom + 4,
            left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 240) - 8)),
            width: Math.max(rect.width, 220),
            openUp,
        });
    }, []);

    const close = useCallback(() => {
        setOpen(false);
        setQuery('');
    }, []);

    useEffect(() => {
        if (!open) return;
        updatePosition();
        window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: instanceId }));
        const timer = window.setTimeout(() => searchInputRef.current?.focus(), 20);

        const onOtherOpen = (e: Event) => {
            if ((e as CustomEvent).detail !== instanceId) {
                close();
            }
        };
        const onMouseDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) {
                return;
            }
            close();
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                close();
            }
        };
        const onScrollOrResize = () => updatePosition();

        window.addEventListener(OPEN_EVENT, onOtherOpen);
        document.addEventListener('mousedown', onMouseDown, true);
        document.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('resize', onScrollOrResize);
        window.addEventListener('scroll', onScrollOrResize, true);

        return () => {
            window.clearTimeout(timer);
            window.removeEventListener(OPEN_EVENT, onOtherOpen);
            document.removeEventListener('mousedown', onMouseDown, true);
            document.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('resize', onScrollOrResize);
            window.removeEventListener('scroll', onScrollOrResize, true);
        };
    }, [open, instanceId, close, updatePosition]);

    const handleSelect = (opt: SearchableSelectOption) => {
        if (opt.disabled) return;
        onValueChange(opt.value);
        close();
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHighlightIndex((i) => Math.min(filteredOptions.length - 1, i + 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlightIndex((i) => Math.max(0, i - 1));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const opt = filteredOptions[highlightIndex];
            if (opt && !opt.disabled) {
                handleSelect(opt);
            }
        }
    };

    return (
        <div className={cn('relative w-full', className)}>
            <button
                ref={triggerRef}
                type="button"
                disabled={disabled}
                aria-expanded={open}
                aria-haspopup="listbox"
                onClick={() => {
                    if (!disabled) {
                        setOpen((prev) => !prev);
                        setHighlightIndex(0);
                    }
                }}
                className={cn(
                    'flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-background px-2.5 text-left text-xs shadow-xs transition-colors hover:bg-muted/30 focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
                    triggerClassName,
                )}
            >
                <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate">
                    {leadingIcon && <span className="shrink-0 text-muted-foreground">{leadingIcon}</span>}
                    <span className={cn('truncate', !selectedOption && 'text-muted-foreground')}>
                        {selectedOption ? selectedOption.label : placeholder}
                    </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                    {clearable && selectedOption && !disabled && (
                        <span
                            role="button"
                            tabIndex={-1}
                            aria-label="Clear selection"
                            onClick={(e) => {
                                e.stopPropagation();
                                onValueChange('');
                                close();
                            }}
                            className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <X className="h-3 w-3" />
                        </span>
                    )}
                    <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', open && 'rotate-180')} />
                </span>
            </button>

            {open &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        ref={panelRef}
                        role="listbox"
                        style={{
                            position: 'fixed',
                            top: coords.openUp ? undefined : coords.top,
                            bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
                            left: coords.left,
                            width: coords.width,
                            zIndex: 9999,
                        }}
                        className="rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-xl"
                    >
                        <div className="relative mb-1.5">
                            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={query}
                                onChange={(e) => {
                                    setQuery(e.target.value);
                                    setHighlightIndex(0);
                                    onSearchChange?.(e.target.value);
                                }}
                                onKeyDown={handleKeyDown}
                                placeholder={searchPlaceholder}
                                className="h-7 w-full rounded-md border bg-background pl-8 pr-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                            />
                        </div>

                        <div className="max-h-60 overflow-y-auto">
                            {loading ? (
                                <div className="flex items-center justify-center gap-1.5 py-4 text-xs text-muted-foreground">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Searching...
                                </div>
                            ) : filteredOptions.length === 0 ? (
                                <div className="py-4 text-center text-xs text-muted-foreground">{emptyText}</div>
                            ) : (
                                filteredOptions.map((opt, idx) => {
                                    const isSelected = opt.value === String(value ?? '');
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            disabled={opt.disabled}
                                            onMouseEnter={() => setHighlightIndex(idx)}
                                            onClick={() => handleSelect(opt)}
                                            className={cn(
                                                'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors',
                                                idx === highlightIndex && 'bg-accent text-accent-foreground',
                                                isSelected && 'font-semibold',
                                                opt.disabled && 'cursor-not-allowed opacity-50',
                                            )}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate">{opt.label}</div>
                                                {opt.sublabel && <div className="truncate text-[10px] text-muted-foreground">{opt.sublabel}</div>}
                                            </div>
                                            {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>,
                    document.body,
                )}
        </div>
    );
}
