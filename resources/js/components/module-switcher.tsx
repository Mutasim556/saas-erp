import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { type ModuleShellConfig } from '@/types/navigation';
import { Link } from '@inertiajs/react';
import { Check, ChevronsUpDown } from 'lucide-react';

interface ModuleSwitcherProps {
    moduleConfig: ModuleShellConfig;
}

export function ModuleSwitcher({ moduleConfig }: ModuleSwitcherProps) {
    const CurrentIcon = moduleConfig.icon;
    const modules = moduleConfig.availableModules ?? [
        {
            name: moduleConfig.name,
            identifier: moduleConfig.identifier,
            href: moduleConfig.homeHref,
            icon: moduleConfig.icon,
        },
    ];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1.5 px-2.5 text-xs font-medium">
                    <CurrentIcon className="size-3.5 text-[var(--grocery-primary)]" aria-hidden="true" />
                    <span className="hidden sm:inline">{moduleConfig.name}</span>
                    <ChevronsUpDown className="size-3 text-muted-foreground" aria-hidden="true" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Active Module</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {modules.map((mod) => {
                    const Icon = mod.icon;
                    const isActive = mod.identifier === moduleConfig.identifier;
                    return (
                        <DropdownMenuItem key={mod.identifier} asChild>
                            <Link href={mod.href} className="flex items-center justify-between">
                                <span className="flex items-center gap-2">
                                    <Icon className="size-4" aria-hidden="true" />
                                    <span>{mod.name}</span>
                                </span>
                                {isActive && <Check className="size-3.5 text-[var(--grocery-primary)]" />}
                            </Link>
                        </DropdownMenuItem>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
