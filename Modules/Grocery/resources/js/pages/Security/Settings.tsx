import { FormEvent, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Settings } from 'lucide-react';

export default function SecuritySettings({ settings }: { settings: any }) {
    const [form, setForm] = useState({
        max_login_attempts: settings?.max_login_attempts ?? 5,
        session_timeout_minutes: settings?.session_timeout_minutes ?? 120,
        require_strong_password: Boolean(settings?.require_strong_password ?? true),
        notify_on_new_session: Boolean(settings?.notify_on_new_session ?? false),
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        router.post('/grocery/security/settings', form);
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Security Settings', href: '/grocery/security/settings' }]}>
            <Head title="Security Settings" />
            <div className="p-4 md:p-6">
                <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <Settings className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold">Security Settings</h1>
                        <p className="text-xs text-muted-foreground">Configure authentication protection and session policies.</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="max-w-2xl space-y-4 rounded-xl border bg-card p-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-xs font-medium">Max Failed Login Attempts</label>
                            <Input type="number" min={3} max={20} value={form.max_login_attempts} onChange={(e) => setForm({ ...form, max_login_attempts: Number(e.target.value) })} />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium">Session Timeout (Minutes)</label>
                            <Input type="number" min={15} max={1440} value={form.session_timeout_minutes} onChange={(e) => setForm({ ...form, session_timeout_minutes: Number(e.target.value) })} />
                        </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={form.require_strong_password} onChange={(e) => setForm({ ...form, require_strong_password: e.target.checked })} />
                        Require strong passwords for employee accounts
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={form.notify_on_new_session} onChange={(e) => setForm({ ...form, notify_on_new_session: e.target.checked })} />
                        Record security alert on new device session
                    </label>
                    <div className="pt-2">
                        <Button type="submit" className="bg-emerald-600 text-white hover:bg-emerald-700">Save Changes</Button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
