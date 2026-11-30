import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TOPBAR_THEMES } from '@/config/themes';
import { THEME_COLORS, useAppearance } from '@/hooks/use-appearance';
import { Check, Link2, Monitor, Moon, Sun } from 'lucide-react';
import { HTMLAttributes } from 'react';

export default function AppearanceToggleDropdown({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
    const {
        appearance,
        updateAppearance,
        themeColor,
        updateThemeColor,
        topbarTheme,
        updateTopbarTheme,
        topbarColorMode,
        updateTopbarColorMode,
    } = useAppearance();

    const getCurrentIcon = () => {
        switch (appearance) {
            case 'dark':
                return <Moon className="h-5 w-5" />;
            case 'light':
                return <Sun className="h-5 w-5" />;
            default:
                return <Monitor className="h-5 w-5" />;
        }
    };

    return (
        <div className={className} {...props}>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9 rounded-md" aria-label="Appearance settings">
                        {getCurrentIcon()}
                        <span className="sr-only">Toggle theme</span>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuLabel className="text-xs text-muted-foreground">Mode</DropdownMenuLabel>
                    <DropdownMenuItem onClick={() => updateAppearance('light')} className="justify-between">
                        <span className="flex items-center gap-2">
                            <Sun className="h-4 w-4" />
                            Light
                        </span>
                        {appearance === 'light' && <Check className="h-3.5 w-3.5" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => updateAppearance('dark')} className="justify-between">
                        <span className="flex items-center gap-2">
                            <Moon className="h-4 w-4" />
                            Dark
                        </span>
                        {appearance === 'dark' && <Check className="h-3.5 w-3.5" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => updateAppearance('system')} className="justify-between">
                        <span className="flex items-center gap-2">
                            <Monitor className="h-4 w-4" />
                            System
                        </span>
                        {appearance === 'system' && <Check className="h-3.5 w-3.5" />}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs text-muted-foreground">Theme Color</DropdownMenuLabel>
                    {THEME_COLORS.map((item) => (
                        <DropdownMenuItem
                            key={item.id}
                            onClick={() => updateThemeColor(item.id)}
                            className="justify-between"
                        >
                            <span className="flex items-center gap-2">
                                <span
                                    className="size-3 rounded-full border border-black/10"
                                    style={{ backgroundColor: item.swatch }}
                                />
                                {item.label}
                            </span>
                            {themeColor === item.id && <Check className="h-3.5 w-3.5" />}
                        </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs text-muted-foreground">Topbar Color</DropdownMenuLabel>
                    <DropdownMenuItem
                        onClick={() =>
                            updateTopbarColorMode(topbarColorMode === 'match_sidebar' ? 'independent' : 'match_sidebar')
                        }
                        className="justify-between"
                    >
                        <span className="flex items-center gap-2">
                            <Link2 className="h-3.5 w-3.5" />
                            Match Sidebar
                        </span>
                        {topbarColorMode === 'match_sidebar' && <Check className="h-3.5 w-3.5" />}
                    </DropdownMenuItem>
                    <div className="grid grid-cols-5 gap-1.5 px-2 py-1.5">
                        {TOPBAR_THEMES.map((tb) => (
                            <button
                                key={tb.id}
                                type="button"
                                title={tb.name}
                                aria-label={`Topbar ${tb.name}`}
                                onClick={() => {
                                    updateTopbarColorMode('independent');
                                    updateTopbarTheme(tb.id);
                                }}
                                className={`flex size-6 items-center justify-center rounded-full border transition-transform hover:scale-110 ${
                                    topbarColorMode === 'independent' && topbarTheme === tb.id
                                        ? 'ring-2 ring-primary ring-offset-1'
                                        : 'border-black/15'
                                }`}
                                style={{ background: `linear-gradient(135deg, ${tb.start}, ${tb.end})` }}
                            >
                                {topbarColorMode === 'independent' && topbarTheme === tb.id && (
                                    <Check className="size-3" style={{ color: tb.foreground }} />
                                )}
                            </button>
                        ))}
                    </div>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
