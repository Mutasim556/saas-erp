import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { chromium } from 'playwright-core';

const BASE_URL = 'http://127.0.0.1:8000';
const AUDIT_DIR = path.resolve('storage/app/audits/INVENTORY_MODULE_AUDIT_V2');

const FOLDERS = [
    '00_AUDIT_REPORTS',
    '01_INVENTORY_OVERVIEW',
    '02_CURRENT_STOCK',
    '03_STOCK_LEDGER',
    '04_INVENTORY_VALUATION',
    '05_STOCK_MOVEMENTS',
    '06_STOCK_BALANCES',
    '07_STOCK_RECONCILIATION',
    '08_STOCK_SAFETY',
    '09_OPENING_STOCK',
    '10_WAREHOUSES',
    '11_STOCK_TRANSFERS',
    '12_STOCK_ADJUSTMENTS',
    '13_PHYSICAL_STOCK_COUNT',
    '14_BATCH_MANAGEMENT',
    '15_REPACKING',
    '16_DAMAGE_AND_WASTAGE',
    '17_EXPIRY_MANAGEMENT',
    '18_LOW_STOCK_ALERTS',
    '19_SHARED_UI_COMPONENTS',
    '20_ADDITIONAL_DISCOVERED_PAGES',
];

for (const f of FOLDERS) {
    fs.mkdirSync(path.join(AUDIT_DIR, f), { recursive: true });
}

const ROUTES = [
    { id: '01', folder: '01_INVENTORY_OVERVIEW', name: 'Inventory Overview', url: '/grocery/inventory', task: 'G024' },
    { id: '02', folder: '02_CURRENT_STOCK', name: 'Current Stock', url: '/grocery/current-stock', task: 'G025' },
    { id: '03', folder: '03_STOCK_LEDGER', name: 'Stock Ledger', url: '/grocery/stock-ledger', task: 'G026' },
    { id: '04', folder: '04_INVENTORY_VALUATION', name: 'Inventory Valuation', url: '/grocery/valuation', task: 'G032' },
    { id: '05', folder: '05_STOCK_MOVEMENTS', name: 'Stock Movements', url: '/grocery/inventory/movements', task: 'G027' },
    { id: '06', folder: '06_STOCK_BALANCES', name: 'Stock Balances', url: '/grocery/inventory/balances', task: 'G028' },
    { id: '07', folder: '07_STOCK_RECONCILIATION', name: 'Stock Reconciliation', url: '/grocery/inventory/reconciliation', task: 'G029' },
    { id: '08', folder: '08_STOCK_SAFETY', name: 'Stock Safety', url: '/grocery/stock-safety', task: 'G033' },
    { id: '09', folder: '09_OPENING_STOCK', name: 'Opening Stock', url: '/grocery/opening-stock', task: 'G030' },
    { id: '10', folder: '10_WAREHOUSES', name: 'Warehouses', url: '/businesses/warehouses', task: 'G023' },
    { id: '11', folder: '11_STOCK_TRANSFERS', name: 'Stock Transfers', url: '/grocery/stock-transfers', task: 'G067' },
    { id: '11b', folder: '11_STOCK_TRANSFERS', name: 'Stock Transfers Create', url: '/grocery/stock-transfers/create', task: 'G067' },
    { id: '12', folder: '12_STOCK_ADJUSTMENTS', name: 'Stock Adjustments', url: '/grocery/stock-adjustments', task: 'G069' },
    { id: '12b', folder: '12_STOCK_ADJUSTMENTS', name: 'Stock Adjustments Create', url: '/grocery/stock-adjustments/create', task: 'G069' },
    { id: '13', folder: '13_PHYSICAL_STOCK_COUNT', name: 'Physical Stock Count', url: '/grocery/stock-counts', task: 'G070' },
    { id: '13b', folder: '13_PHYSICAL_STOCK_COUNT', name: 'Physical Stock Count Create', url: '/grocery/stock-counts/create', task: 'G070' },
    { id: '14', folder: '14_BATCH_MANAGEMENT', name: 'Batch Management', url: '/grocery/batches', task: 'G031' },
    { id: '17', folder: '17_EXPIRY_MANAGEMENT', name: 'Expiry Management', url: '/grocery/expiry', task: 'G033' },
    { id: '18', folder: '18_LOW_STOCK_ALERTS', name: 'Low Stock Alerts', url: '/grocery/low-stock', task: 'G034' },
    { id: '20', folder: '20_ADDITIONAL_DISCOVERED_PAGES', name: 'In-Transit Stock', url: '/grocery/in-transit-stock', task: 'G068' },
];

function sha256(filePath) {
    return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
});

const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await context.newPage();

const errors = [];
page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push({ type: 'console', text: msg.text(), url: page.url(), timestamp: new Date().toISOString() });
});
page.on('pageerror', (err) => {
    errors.push({ type: 'pageerror', text: err.message, url: page.url(), timestamp: new Date().toISOString() });
});

// Authenticate
await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
await page.fill('input[type="email"]', 'test@example.com');
await page.fill('input[type="password"]', 'password');
await Promise.all([
    page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15000 }),
    page.click('button[type="submit"]'),
]);

// Mandatory Authentication Checkpoint
await page.goto(`${BASE_URL}/grocery/inventory`, { waitUntil: 'networkidle', timeout: 15000 });
const checkpointUrl = page.url();
if (checkpointUrl.includes('/login')) {
    console.error('AUTHENTICATION CHECKPOINT FAILED: Redirected to /login');
    await browser.close();
    process.exit(1);
}

const manifest = [];
const perf = [];
const actions = [];
const hashGroups = {};

for (const r of ROUTES) {
    const t0 = Date.now();
    let httpStatus = 200;
    let status = 'PASS';
    let finalUrl = '';
    try {
        const res = await page.goto(`${BASE_URL}${r.url}`, { waitUntil: 'networkidle', timeout: 15000 });
        httpStatus = res ? res.status() : 0;
        finalUrl = page.url();
        if (finalUrl.includes('/login')) status = 'AUTHENTICATION_FAILED';
        else if (httpStatus === 404) status = 'ROUTE_NOT_FOUND';
        else if (httpStatus >= 400) status = 'FAIL';
    } catch (e) {
        status = 'FAIL';
        errors.push({ type: 'navigation', text: e.message, url: r.url, timestamp: new Date().toISOString() });
    }
    const loadMs = Date.now() - t0;

    for (const vp of [
        { label: 'desktop', width: 1920, height: 1080, fullPage: true },
        { label: 'mobile', width: 390, height: 844, fullPage: false },
    ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(250);
        const fileName = `${r.id}_${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}__${vp.label}.png`;
        const relPath = `${r.folder}/${fileName}`;
        const absPath = path.join(AUDIT_DIR, relPath);
        await page.screenshot({ path: absPath, fullPage: vp.fullPage });
        const hash = sha256(absPath);
        hashGroups[hash] = hashGroups[hash] || [];
        hashGroups[hash].push(relPath);

        manifest.push({
            screenshot_id: `${r.id}_${vp.label}`,
            relative_path: relPath,
            menu: r.name,
            requested_url: r.url,
            final_url: finalUrl,
            authenticated: !finalUrl.includes('/login'),
            http_status: httpStatus,
            functional_result: status,
            resolution: `${vp.width}x${vp.height}`,
            sha256: hash,
            timestamp: new Date().toISOString(),
        });
    }

    perf.push({ menu: r.name, route: r.url, load_ms: loadMs, http_status: httpStatus });
    actions.push(`${r.id},"${r.name}","${r.url}","${finalUrl}","${r.task}",${httpStatus},${status},${loadMs}ms`);
}

await browser.close();

const uniqueHashes = Object.keys(hashGroups).length;
const duplicateGroups = Object.entries(hashGroups).filter(([, files]) => files.length > 1);

fs.writeFileSync(path.join(AUDIT_DIR, '00_AUDIT_REPORTS/SCREENSHOT_MANIFEST.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(
    path.join(AUDIT_DIR, '00_AUDIT_REPORTS/SCREENSHOT_DUPLICATE_REPORT.json'),
    JSON.stringify({ total_files: manifest.length, unique_files: uniqueHashes, duplicate_groups: duplicateGroups }, null, 2)
);
fs.writeFileSync(path.join(AUDIT_DIR, '00_AUDIT_REPORTS/BROWSER_ERRORS.json'), JSON.stringify(errors, null, 2));
fs.writeFileSync(path.join(AUDIT_DIR, '00_AUDIT_REPORTS/PERFORMANCE_REPORT.json'), JSON.stringify(perf, null, 2));
fs.writeFileSync(
    path.join(AUDIT_DIR, '00_AUDIT_REPORTS/ACTION_RESULTS.csv'),
    'id,menu,requested_url,final_url,task,http_status,status,load_ms\n' + actions.join('\n')
);

console.log(`V2 Complete: ${manifest.length} screenshots, ${uniqueHashes} unique, ${errors.length} errors.`);
