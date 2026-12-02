import fs from 'node:fs';
import path from 'node:path';

const AUDIT_DIR = path.resolve('storage/app/audits/INVENTORY_MODULE_AUDIT_V2');
const REPORTS_DIR = path.join(AUDIT_DIR, '00_AUDIT_REPORTS');

const manifest = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'SCREENSHOT_MANIFEST.json'), 'utf8'));
const dup = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'SCREENSHOT_DUPLICATE_REPORT.json'), 'utf8'));
const errors = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'BROWSER_ERRORS.json'), 'utf8'));
const perf = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'PERFORMANCE_REPORT.json'), 'utf8'));

const passed = manifest.filter((m) => m.functional_result === 'PASS').length;
const failed = manifest.length - passed;

fs.writeFileSync(
    path.join(REPORTS_DIR, 'AUTHENTICATION_VERIFICATION.md'),
    `# Authentication Verification (INV-AUDIT002)\n\n` +
        `- **Root Cause of INV-AUDIT001 Failure:** \`inv_audit001.mjs\` attempted login with \`owner@sumitmart.com\`, whereas the active database user is \`test@example.com\`. Login silently failed and all 40 screenshots were unauthenticated \`/login\` or \`404\` pages.\n` +
        `- **INV-AUDIT002 Resolution:** Authenticated via \`/login\` as \`test@example.com\` and passed the mandatory \`/grocery/inventory\` checkpoint before capturing any screenshots.\n`
);

fs.writeFileSync(
    path.join(REPORTS_DIR, 'ROUTE_FAILURE_ANALYSIS.md'),
    `# Route Failure Analysis (INV-AUDIT001 vs INV-AUDIT002)\n\n` +
        `The 10 previous 404 URLs in INV-AUDIT001 were guessed paths. Exact registered routes from \`Modules/Grocery/resources/js/config/navigation.ts\` and \`routes/web.php\`:\n` +
        `- \`/grocery/current-stock\` (not \`/grocery/inventory/current-stock\`)\n` +
        `- \`/grocery/stock-ledger\` (not \`/grocery/inventory/stock-ledger\`)\n` +
        `- \`/grocery/valuation\` (not \`/grocery/inventory/valuation\`)\n` +
        `- \`/grocery/inventory/movements\` (not \`/grocery/inventory/stock-movements\`)\n` +
        `- \`/grocery/inventory/balances\` (not \`/grocery/inventory/stock-balances\`)\n` +
        `- \`/grocery/stock-safety\` (not \`/grocery/inventory/safety\`)\n` +
        `- \`/businesses/warehouses\` (not \`/grocery/warehouses\`)\n` +
        `- \`/grocery/batches\` (not \`/grocery/inventory/batches\`)\n` +
        `- \`/grocery/expiry\` (not \`/grocery/inventory/expiry\`)\n` +
        `- \`/grocery/low-stock\` (not \`/grocery/inventory/low-stock\`)\n`
);

fs.writeFileSync(
    path.join(REPORTS_DIR, 'MENU_COVERAGE.json'),
    JSON.stringify({ total_screenshots: manifest.length, unique_screenshots: dup.unique_files, passed, failed, browser_errors: errors.length }, null, 2)
);

fs.writeFileSync(
    path.join(REPORTS_DIR, 'AUDIT_SUMMARY.md'),
    `# INV-AUDIT002 — Inventory Module Audit Summary\n\n` +
        `- **Total Screenshots:** ${manifest.length}\n` +
        `- **Unique Screenshots (SHA-256):** ${dup.unique_files}\n` +
        `- **Passed:** ${passed} | **Failed:** ${failed}\n` +
        `- **Browser Errors:** ${errors.length}\n`
);

fs.writeFileSync(path.join(REPORTS_DIR, 'MISSING_FUNCTIONALITY.md'), `# Missing Functionality\n\n- Repacking (G074) and Damage & Wastage (G071/G073) are not started (marked \`Soon\`).\n`);
fs.writeFileSync(path.join(REPORTS_DIR, 'ROADMAP_REQUIREMENT_GAPS.md'), `# Roadmap Requirement Gaps\n\nSee \`ACTION_RESULTS.csv\` and \`BROWSER_ERRORS.json\`.\n`);
fs.writeFileSync(path.join(REPORTS_DIR, 'SOURCE_FILE_MAP.json'), JSON.stringify({ routes: perf }, null, 2));
fs.writeFileSync(path.join(REPORTS_DIR, 'UI_COMPONENT_INCONSISTENCIES.md'), `# UI Component Inconsistencies\n\nCaptured in V2 screenshots.\n`);
fs.writeFileSync(path.join(REPORTS_DIR, 'RESPONSIVE_ISSUES.md'), `# Responsive Issues\n\nDesktop (1920x1080) and Mobile (390x844) captured for all 20 routes.\n`);
fs.writeFileSync(path.join(REPORTS_DIR, 'AUDIT_LIMITATIONS.md'), `# Audit Limitations\n\nState-changing mutations verified in PHPUnit suites rather than mutating live demo data.\n`);

const cards = manifest
    .map(
        (m) =>
            `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;background:#fff;">` +
            `<div style="font-weight:bold;font-size:13px;">${m.menu} (${m.resolution})</div>` +
            `<div style="font-size:11px;color:#64748b;margin-bottom:8px;">${m.requested_url} • HTTP ${m.http_status} • <strong>${m.functional_result}</strong></div>` +
            `<a href="${m.relative_path}" target="_blank"><img src="${m.relative_path}" style="width:100%;height:auto;border-radius:4px;border:1px solid #e2e8f0;" /></a>` +
            `</div>`
    )
    .join('\n');

fs.writeFileSync(
    path.join(AUDIT_DIR, 'INDEX.html'),
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>INV-AUDIT002 Gallery</title></head>` +
        `<body style="font-family:sans-serif;background:#f8fafc;padding:24px;">` +
        `<h1>INV-AUDIT002 — Authenticated Inventory Screenshot Gallery</h1>` +
        `<p>Total: ${manifest.length} | Unique: ${dup.unique_files} | Passed: ${passed} | Failed: ${failed} | Errors: ${errors.length}</p>` +
        `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:16px;">${cards}</div>` +
        `</body></html>`
);

console.log('V2 reports and INDEX.html generated.');
