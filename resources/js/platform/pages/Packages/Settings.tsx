import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head } from '@inertiajs/react';
import { Settings } from 'lucide-react';

export default function PackageSettings({ admin, defaults }: any) {
    return (
        <PlatformLayout admin={admin} title="Package Settings">
            <Head title="Package Settings" />
            <div className="space-y-6">
                <div className="flex items-center gap-3">
                    <Settings className="h-6 w-6 text-indigo-400" />
                    <div>
                        <h1 className="text-2xl font-bold">Package Default Settings</h1>
                        <p className="text-xs text-muted-foreground">Defaults applied to newly created subscription packages.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-2xl border bg-card p-6 text-xs">
                    <div>
                        <div className="text-muted-foreground">Default Currency</div>
                        <div className="mt-1 font-semibold text-sm">{defaults.default_currency}</div>
                    </div>
                    <div>
                        <div className="text-muted-foreground">Default Billing Interval</div>
                        <div className="mt-1 font-semibold text-sm capitalize">{defaults.default_interval}</div>
                    </div>
                    <div>
                        <div className="text-muted-foreground">Default Trial Duration</div>
                        <div className="mt-1 font-semibold text-sm">{defaults.default_trial_days} days</div>
                    </div>
                    <div>
                        <div className="text-muted-foreground">Default Visibility</div>
                        <div className="mt-1 font-semibold text-sm capitalize">{defaults.default_visibility}</div>
                    </div>
                </div>
            </div>
        </PlatformLayout>
    );
}
