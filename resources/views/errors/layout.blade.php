<!DOCTYPE html>
<html lang="{{ app()->getLocale() === 'bn' ? 'bn' : 'en' }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $code }} — {{ $title }} | SaaS ERP</title>
    <style>
        :root {
            --bg-base: #080D19;
            --bg-secondary: #10182C;
            --bg-glow: #252251;
            --text-primary: #EEF3FF;
            --text-secondary: #CBD5E1;
            --text-muted: #94A3B8;
            --border-subtle: rgba(148, 163, 184, 0.15);
            --code-gradient: linear-gradient(130deg, #C7D2FE, #818CF8, #38BDF8);
            --btn-gradient: linear-gradient(120deg, #4338CA, #6366F1);
        }
        @media (prefers-color-scheme: light) {
            :root {
                --bg-base: #F8FAFC;
                --bg-secondary: #FFFFFF;
                --bg-glow: #E0E7FF;
                --text-primary: #0F172A;
                --text-secondary: #475569;
                --text-muted: #64748B;
                --border-subtle: rgba(15, 23, 42, 0.10);
                --code-gradient: linear-gradient(130deg, #312E81, #6366F1, #0369A1);
                --btn-gradient: linear-gradient(120deg, #4338CA, #4F46E5);
            }
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            min-height: 100dvh;
            display: flex;
            flex-direction: column;
            font-family: Inter, 'Noto Sans Bengali', system-ui, -apple-system, sans-serif;
            background: radial-gradient(ellipse at 50% 42%, var(--bg-glow) 0%, var(--bg-secondary) 44%, var(--bg-base) 80%);
            color: var(--text-primary);
            -webkit-font-smoothing: antialiased;
        }
        header, footer {
            padding: 20px 24px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 13px;
            color: var(--text-muted);
        }
        .brand {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            font-weight: 700;
            font-size: 15px;
            color: var(--text-primary);
            text-decoration: none;
        }
        .brand-badge {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            background: var(--btn-gradient);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            color: #fff;
        }
        main {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px 20px;
        }
        .card {
            width: 100%;
            max-width: 560px;
            text-align: center;
            animation: pageEnter 400ms ease-out both;
        }
        .illustration {
            width: 180px;
            height: 150px;
            margin: 0 auto 12px;
            animation: floatSlow 5s ease-in-out infinite;
        }
        .code {
            font-size: clamp(76px, 14vw, 136px);
            font-weight: 800;
            line-height: 1;
            letter-spacing: -0.04em;
            background: var(--code-gradient);
            -webkit-background-clip: text;
            background-clip: text;
            color: transparent;
        }
        h1 {
            margin-top: 12px;
            font-size: clamp(24px, 4vw, 30px);
            font-weight: 700;
            color: var(--text-primary);
            animation: titleEnter 250ms ease-out both;
        }
        p {
            margin-top: 10px;
            font-size: 15px;
            line-height: 1.6;
            color: var(--text-secondary);
        }
        .actions {
            margin-top: 28px;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: center;
            gap: 12px;
        }
        .btn-primary {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            height: 46px;
            padding: 0 22px;
            border-radius: 10px;
            background: var(--btn-gradient);
            color: #FFFFFF;
            font-size: 14px;
            font-weight: 600;
            text-decoration: none;
            transition: transform 180ms ease, filter 180ms ease;
        }
        .btn-primary:hover { transform: translateY(-1px); filter: brightness(1.08); }
        .btn-secondary {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            height: 46px;
            padding: 0 20px;
            border-radius: 10px;
            border: 1px solid var(--border-subtle);
            color: var(--text-primary);
            font-size: 14px;
            font-weight: 500;
            text-decoration: none;
            background: transparent;
            cursor: pointer;
        }
        @keyframes pageEnter {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        @keyframes titleEnter {
            from { opacity: 0; transform: translateY(6px); }
            to { opacity: 1; transform: translateY(0); }
        }
        @keyframes floatSlow {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-8px); }
        }
        @media (prefers-reduced-motion: reduce) {
            .card, .illustration, h1 { animation: none !important; }
            .btn-primary { transition: none !important; }
        }
    </style>
</head>
<body>
    <header>
        <a href="/" class="brand">
            <span class="brand-badge">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                </svg>
            </span>
            <span>SaaS ERP</span>
        </a>
        <span>HTTP {{ $code }}</span>
    </header>

    <main>
        <div class="card">
            <svg class="illustration" viewBox="0 0 200 160" fill="none" aria-hidden="true">
                <circle cx="100" cy="80" r="64" stroke="rgba(129,140,248,0.22)" stroke-width="1.5" stroke-dasharray="5 5"/>
                <circle cx="100" cy="80" r="46" fill="rgba(99,102,241,0.12)" stroke="rgba(129,140,248,0.35)" stroke-width="1.5"/>
                <path d="M100 44l28 11v23c0 18-12 33-28 38-16-5-28-20-28-38V55l28-11z" fill="rgba(99,102,241,0.22)" stroke="#818CF8" stroke-width="2.2"/>
                <circle cx="100" cy="78" r="7" fill="#38BDF8"/>
            </svg>
            <div class="code">{{ $code }}</div>
            <h1>{{ $title }}</h1>
            <p>{{ $description }}</p>
            <div class="actions">
                <a href="{{ $primaryHref ?? '/' }}" class="btn-primary">{{ $primaryLabel ?? (app()->getLocale() === 'bn' ? 'হোমপেজে ফিরে যান' : 'Back to Homepage') }}</a>
            </div>
        </div>
    </main>

    <footer>
        <span>&copy; {{ date('Y') }} SaaS ERP Platform</span>
        <span>Secure Cloud Workspace</span>
    </footer>
</body>
</html>
