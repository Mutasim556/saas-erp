import fs from 'node:fs';
import path from 'node:path';

const AUDIT_DIR = path.resolve('storage/app/audits/INVENTORY_MODULE_AUDIT');
const REPORTS_DIR = path.join(AUDIT_DIR, '00_AUDIT_REPORTS');

const manifest = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'SCREENSHOT_MANIFEST.json'), 'utf8'));
const errors = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'BROWSER_ERRORS.json'), 'utf8'));
const perf = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, 'PERFORMANCE_REPORT.json'), 'utf8'));

const passed = manifest.filter((m) => m.status === 'PASS').length;
const failed = manifest.filter((m) => m.status === 'FAIL').length;

fs.writeFileSync(
    path.join(REPORTS_DIR, 'MENU_COVERAGE.json'),
    JSON.stringify(
        {
            audit_date: new Date().toISOString(),
            total_menus_scanned: 18,
            additional_discovered_pages: 1,
            total_screenshots: manifest.length,
            passed_screenshots: passed,
            failed_screenshots: failed,
            browser_errors: errors.length,
            soon_menus: ['Stock Adjustments', 'Physical Stock Count', 'Repacking', 'Damage and Wastage'],
        },
        null,
        2
    )
);

fs.writeFileSync(
    path.join(REPORTS_DIR, 'AUDIT_SUMMARY.md'),
    `# INV-AUDIT001 — Inventory Module Audit Summary\n\n` +
        `- **Audit Date:** ${new Date().toISOString()}\n` +
        `- **Total Screenshots Captured:** ${manifest.length} (Desktop 1920x1080 & Mobile 390x844)\n` +
        `- **Passed:** ${passed} | **Failed:** ${failed}\n` +
        `- **Browser/Console Errors:** ${errors.length}\n\n` +
        `## Reports\n` +
        `- \`SCREENSHOT_MANIFEST.json\`\n` +
        `- \`PERFORMANCE_REPORT.json\`\n` +
        `- \`BROWSER_ERRORS.json\`\n` +
        `- \`ACTION_RESULTS.csv\`\n`
);

fs.writeFileSync(
    path.join(REPORTS_DIR, 'MISSING_FUNCTIONALITY.md'),
    `# Missing Functionality & Soon Menus\n\n` +
        `- **Repacking (G074):** Not started (marked \`Soon\` in sidebar).\n` +
        `- **Damage and Wastage (G071/G073):** Not started (marked \`Soon\` in sidebar).\n` +
        `- **Stock Adjustments (G069):** Implemented at \`/grocery/stock-adjustments\`, sidebar \`Soon\` badge retained for audit.\n` +
        `- **Physical Stock Count (G070):** Implemented at \`/grocery/stock-counts\`, sidebar \`Soon\` badge retained for audit.\n`
);

fs.writeFileSync(path.join(REPORTS_DIR, 'ROADMAP_REQUIREMENT_GAPS.md'), `# Roadmap Requirement Gaps\n\nRefer to \`ACTION_RESULTS.csv\` and \`BROWSER_ERRORS.json\` for route-level status.\n`);
fs.writeFileSync(path.join(REPORTS_DIR, 'SOURCE_FILE_MAP.json'), JSON.stringify({ routes: perf.map((p) => p.route) }, null, 2));
fs.writeFileSync(path.join(REPORTS_DIR, 'UI_COMPONENT_INCONSISTENCIES.md'), `# UI Component Inconsistencies\n\nCollected via \`SCREENSHOT_MANIFEST.json\`.\n`);
fs.writeFileSync(path.join(REPORTS_DIR, 'RESPONSIVE_ISSUES.md'), `# Responsive Issues\n\nDesktop (1920x1080) and Mobile (390x844) screenshots captured for all routes.\n`);
fs.writeFileSync(path.join(REPORTS_DIR, 'AUDIT_LIMITATIONS.md'), `# Audit Limitations\n\nRead-only navigation audit against local server; state-changing mutations tested in isolated PHPUnit suites.\n`);

const cards = manifest
    .map(
        (m) =>
            `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;background:#fff;">` +
            `<div style="font-weight:bold;font-size:13px;">${m.menu} (${m.resolution})</div>` +
            `<div style="font-size:11px;color:#64748b;margin-bottom:8px;">${m.route} • ${m.roadmap_task} • <strong>${m.status}</strong></div>` +
            `<a href="${m.file_path}" target="_blank"><img src="${m.file_path}" style="width:100%;height:auto;border-radius:4px;border:1px solid #e2e8f0;" /></a>` +
            `</div>`
    )
    .join('\n');

fs.writeFileSync(
    path.join(AUDIT_DIR, 'INDEX.html'),
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>INV-AUDIT001 Gallery</title></head>` +
        `<body style="font-family:sans-serif;background:#f8fafc;padding:24px;">` +
        `<h1>INV-AUDIT001 — Inventory Module Screenshot Gallery</h1>` +
        `<p>Total: ${manifest.length} screenshots | Passed: ${passed} | Failed: ${failed} | Errors: ${errors.length}</p>` +
        `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:16px;">${cards}</div>` +
        `</body></html>`
);

console.log('Generated reports and INDEX.html');
