import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, useForm } from '@inertiajs/react';
import { Settings } from 'lucide-react';
import { FormEvent } from 'react';

interface Props {
    admin: any;
    settings: {
        platform_name: string;
        support_email: string;
        default_language: string;
    };
}

export default function PlatformSettings({ admin, settings }: Props) {
    const form = useForm({
        platform_name: settings.platform_name,
        support_email: settings.support_email,
        default_language: settings.default_language,
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.put('/admin/settings', { preserveScroll: true });
    };

    return (
        <PlatformLayout admin={admin} title="Platform Settings">
            <Head title="Platform Settings" />
            <div className="max-w-2xl space-y-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-700 text-white">
                        <Settings className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Platform Settings</h1>
                        <p className="text-xs text-muted-foreground sm:text-sm">
                            Platform-level presentation settings (isolated from tenant business settings).
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 rounded-[14px] border bg-card p-6">
                    <div className="space-y-1">
                        <Label>Platform Name</Label>
                        <Input required value={form.data.platform_name} onChange={(e) => form.setData('platform_name', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                        <Label>Support Email</Label>
                        <Input type="email" value={form.data.support_email} onChange={(e) => form.setData('support_email', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                        <Label>Default Platform Language</Label>
                        <select
                            value={form.data.default_language}
                            onChange={(e) => form.setData('default_language', e.target.value)}
                            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                            <option value="en">English (en)</option>
                            <option value="bn">বাংলা (bn)</option>
                        </select>
                    </div>
                    <div className="flex justify-end pt-2">
                        <Button type="submit" disabled={form.processing} className="bg-indigo-700 text-white hover:bg-indigo-800">
                            Save Platform Settings
                        </Button>
                    </div>
                </form>
            </div>
        </PlatformLayout>
    );
}
