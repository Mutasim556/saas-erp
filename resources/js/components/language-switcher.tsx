import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useLocalization } from '@/hooks/use-localization';
import { router } from '@inertiajs/react';
import { Check, Globe } from 'lucide-react';

export function LanguageSwitcher() {
    const { locale } = useLocalization();

    const switchTo = (nextLocale: 'en' | 'bn') => {
        if (nextLocale === locale) return;
        router.post(
            '/localization/switch',
            { locale: nextLocale },
            { preserveScroll: true, preserveState: false },
        );
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1.5 px-2 text-xs font-medium"
                    aria-label="Switch language"
                >
                    <Globe className="h-4 w-4" />
                    <span className="uppercase">{locale}</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onClick={() => switchTo('en')} className="flex items-center justify-between">
                    <span>English (EN)</span>
                    {locale === 'en' && <Check className="h-3.5 w-3.5 text-primary" />}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => switchTo('bn')} className="flex items-center justify-between">
                    <span>বাংলা (BN)</span>
                    {locale === 'bn' && <Check className="h-3.5 w-3.5 text-primary" />}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
