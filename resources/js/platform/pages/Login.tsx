import { FormEvent, useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';

export default function PlatformLogin() {
    const form = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const [showPassword, setShowPassword] = useState(false);
    const [emailFocused, setEmailFocused] = useState(false);
    const [passwordFocused, setPasswordFocused] = useState(false);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/admin/login');
    };

    const emailActive = emailFocused || form.data.email.length > 0;
    const passwordActive = passwordFocused || form.data.password.length > 0;

    return (
        <>
            <Head title="Platform Administrator Sign In" />

            <style>{`
                @keyframes liquidFloatA {
                    0%, 100% {
                        transform: translate(0px, 0px) scale(1) rotate(0deg);
                        border-radius: 42% 58% 70% 30% / 45% 45% 55% 55%;
                    }
                    33% {
                        transform: translate(28px, -22px) scale(1.06) rotate(12deg);
                        border-radius: 58% 42% 45% 55% / 55% 35% 65% 45%;
                    }
                    66% {
                        transform: translate(-18px, 18px) scale(0.96) rotate(-8deg);
                        border-radius: 38% 62% 52% 48% / 40% 60% 40% 60%;
                    }
                }
                @keyframes liquidFloatB {
                    0%, 100% {
                        transform: translate(0px, 0px) scale(1) rotate(0deg);
                        border-radius: 55% 45% 38% 62% / 48% 58% 42% 52%;
                    }
                    50% {
                        transform: translate(-26px, 24px) scale(1.08) rotate(-14deg);
                        border-radius: 40% 60% 62% 38% / 60% 40% 58% 42%;
                    }
                }
                @keyframes liquidFloatC {
                    0%, 100% {
                        transform: translate(0px, 0px) scale(1);
                        border-radius: 60% 40% 55% 45% / 50% 60% 40% 50%;
                    }
                    50% {
                        transform: translate(22px, -26px) scale(1.07);
                        border-radius: 45% 55% 40% 60% / 62% 38% 52% 48%;
                    }
                }
            `}</style>

            <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-[#060913] px-4 py-8 text-white selection:bg-cyan-400/30">
                {/* Liquid animated background blobs */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div
                        className="absolute -left-24 -top-20 h-[360px] w-[360px] opacity-80 blur-[2px] sm:h-[430px] sm:w-[430px]"
                        style={{
                            background: 'linear-gradient(135deg, #00d2ff 0%, #0066ff 100%)',
                            animation: 'liquidFloatA 12s ease-in-out infinite',
                        }}
                    />
                    <div
                        className="absolute right-[12%] top-[14%] h-[210px] w-[210px] opacity-75 blur-[1px] sm:h-[260px] sm:w-[260px]"
                        style={{
                            background: 'linear-gradient(135deg, #00f5a0 0%, #00d9f5 100%)',
                            animation: 'liquidFloatB 10s ease-in-out infinite',
                        }}
                    />
                    <div
                        className="absolute -bottom-24 -right-20 h-[320px] w-[320px] opacity-75 blur-[2px] sm:h-[390px] sm:w-[390px]"
                        style={{
                            background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
                            animation: 'liquidFloatC 14s ease-in-out infinite',
                        }}
                    />
                </div>

                {/* Glassmorphism Login Card */}
                <div className="relative z-10 w-full max-w-[400px] rounded-3xl border border-white/15 bg-white/[0.07] p-7 shadow-[0_24px_64px_rgba(0,0,0,0.55)] backdrop-blur-2xl sm:p-9">
                    {form.wasSuccessful ? (
                        <div className="flex flex-col items-center justify-center py-10 text-center">
                            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/20 shadow-[0_0_28px_rgba(16,185,129,0.45)]">
                                <CheckCircle2 className="h-9 w-9 text-emerald-400" />
                            </div>
                            <h2 className="text-xl font-bold tracking-tight text-emerald-400">
                                Login Successful!
                            </h2>
                            <p className="mt-1.5 text-sm text-slate-300">
                                Welcome back! Redirecting to Platform Admin...
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Top Avatar / Badge */}
                            <div className="mb-6 flex flex-col items-center text-center">
                                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-tr from-cyan-400 to-blue-600 shadow-[0_0_26px_rgba(34,211,238,0.45)]">
                                    <ShieldCheck className="h-7 w-7 text-white" />
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight text-white">
                                    Welcome Back
                                </h1>
                                <p className="mt-1 text-sm text-slate-300/80">
                                    Sign in to continue to Platform Admin
                                </p>
                            </div>

                            {form.errors.email && (
                                <div className="mb-5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200">
                                    {form.errors.email}
                                </div>
                            )}

                            <form onSubmit={submit} className="space-y-5">
                                {/* Email Floating Label Input */}
                                <div className="relative">
                                    <label
                                        htmlFor="email"
                                        className={`pointer-events-none absolute left-3.5 transition-all duration-200 ${
                                            emailActive
                                                ? '-top-2.5 rounded bg-[#0c1428]/90 px-1.5 text-[11px] font-medium text-cyan-300'
                                                : 'top-3.5 text-sm text-slate-300/75'
                                        }`}
                                    >
                                        Email Address
                                    </label>
                                    <input
                                        id="email"
                                        type="email"
                                        required
                                        autoComplete="username"
                                        value={form.data.email}
                                        onFocus={() => setEmailFocused(true)}
                                        onBlur={() => setEmailFocused(false)}
                                        onChange={(e) => form.setData('email', e.target.value)}
                                        className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 text-sm text-white outline-none transition-all duration-200 focus:border-cyan-400 focus:bg-white/[0.09] focus:ring-2 focus:ring-cyan-400/25"
                                    />
                                </div>

                                {/* Password Floating Label Input */}
                                <div className="relative">
                                    <label
                                        htmlFor="password"
                                        className={`pointer-events-none absolute left-3.5 transition-all duration-200 ${
                                            passwordActive
                                                ? '-top-2.5 rounded bg-[#0c1428]/90 px-1.5 text-[11px] font-medium text-cyan-300'
                                                : 'top-3.5 text-sm text-slate-300/75'
                                        }`}
                                    >
                                        Password
                                    </label>
                                    <input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        value={form.data.password}
                                        onFocus={() => setPasswordFocused(true)}
                                        onBlur={() => setPasswordFocused(false)}
                                        onChange={(e) => form.setData('password', e.target.value)}
                                        className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.06] pl-4 pr-11 text-sm text-white outline-none transition-all duration-200 focus:border-cyan-400 focus:bg-white/[0.09] focus:ring-2 focus:ring-cyan-400/25"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-300/75 transition-colors hover:text-white"
                                    >
                                        {showPassword ? (
                                            <EyeOff className="h-4 w-4" />
                                        ) : (
                                            <Eye className="h-4 w-4" />
                                        )}
                                    </button>
                                </div>

                                {/* Remember Me & Guarded Badge */}
                                <div className="flex items-center justify-between text-xs">
                                    <label className="flex cursor-pointer items-center gap-2 text-slate-300 select-none">
                                        <input
                                            type="checkbox"
                                            checked={form.data.remember}
                                            onChange={(e) =>
                                                form.setData('remember', e.target.checked)
                                            }
                                            className="h-3.5 w-3.5 rounded border-white/25 bg-white/10 text-cyan-400 focus:ring-cyan-400/40"
                                        />
                                        Remember me
                                    </label>
                                    <span className="font-medium text-cyan-300/90">
                                        Platform Guard
                                    </span>
                                </div>

                                {/* Gradient Submit Button */}
                                <button
                                    type="submit"
                                    disabled={form.processing}
                                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-600 text-sm font-bold tracking-wider text-white uppercase shadow-[0_8px_24px_rgba(59,130,246,0.4)] transition-all duration-200 hover:brightness-110 hover:shadow-[0_10px_28px_rgba(34,211,238,0.45)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {form.processing ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Signing In...
                                        </>
                                    ) : (
                                        'Login'
                                    )}
                                </button>
                            </form>

                            <p className="mt-6 text-center text-xs text-slate-300/70">
                                Authorized SaaS Platform Administrators only
                            </p>
                        </>
                    )}
                </div>
            </div>
        </>
    );
}
