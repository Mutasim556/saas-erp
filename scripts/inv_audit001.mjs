import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE_URL = 'http://127.0.0.1:8000';
const AUDIT_DIR = path.resolve('storage/app/audits/INVENTORY_MODULE_AUDIT');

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
    { id: '02', folder: '02_CURRENT_STOCK', name: 'Current Stock', url: '/grocery/inventory/current-stock', task: 'G025' },
    { id: '03', folder: '03_STOCK_LEDGER', name: 'Stock Ledger', url: '/grocery/inventory/stock-ledger', task: 'G026' },
    { id: '04', folder: '04_INVENTORY_VALUATION', name: 'Inventory Valuation', url: '/grocery/inventory/valuation', task: 'G032' },
    { id: '05', folder: '05_STOCK_MOVEMENTS', name: 'Stock Movements', url: '/grocery/inventory/stock-movements', task: 'G027' },
    { id: '06', folder: '06_STOCK_BALANCES', name: 'Stock Balances', url: '/grocery/inventory/stock-balances', task: 'G028' },
    { id: '07', folder: '07_STOCK_RECONCILIATION', name: 'Stock Reconciliation', url: '/grocery/inventory/reconciliation', task: 'G029' },
    { id: '08', folder: '08_STOCK_SAFETY', name: 'Stock Safety', url: '/grocery/inventory/safety', task: 'G033' },
    { id: '09', folder: '09_OPENING_STOCK', name: 'Opening Stock', url: '/grocery/opening-stock', task: 'G030' },
    { id: '10', folder: '10_WAREHOUSES', name: 'Warehouses', url: '/grocery/warehouses', task: 'G023' },
    { id: '11', folder: '11_STOCK_TRANSFERS', name: 'Stock Transfers', url: '/grocery/stock-transfers', task: 'G067' },
    { id: '11b', folder: '11_STOCK_TRANSFERS', name: 'Stock Transfers Create', url: '/grocery/stock-transfers/create', task: 'G067' },
    { id: '12', folder: '12_STOCK_ADJUSTMENTS', name: 'Stock Adjustments', url: '/grocery/stock-adjustments', task: 'G069' },
    { id: '12b', folder: '12_STOCK_ADJUSTMENTS', name: 'Stock Adjustments Create', url: '/grocery/stock-adjustments/create', task: 'G069' },
    { id: '13', folder: '13_PHYSICAL_STOCK_COUNT', name: 'Physical Stock Count', url: '/grocery/stock-counts', task: 'G070' },
    { id: '13b', folder: '13_PHYSICAL_STOCK_COUNT', name: 'Physical Stock Count Create', url: '/grocery/stock-counts/create', task: 'G070' },
    { id: '14', folder: '14_BATCH_MANAGEMENT', name: 'Batch Management', url: '/grocery/inventory/batches', task: 'G031' },
    { id: '17', folder: '17_EXPIRY_MANAGEMENT', name: 'Expiry Management', url: '/grocery/inventory/expiry', task: 'G033' },
    { id: '18', folder: '18_LOW_STOCK_ALERTS', name: 'Low Stock Alerts', url: '/grocery/inventory/low-stock', task: 'G034' },
    { id: '20', folder: '20_ADDITIONAL_DISCOVERED_PAGES', name: 'In-Transit Stock', url: '/grocery/in-transit-stock', task: 'G068' },
];

const manifest = [];
const errors = [];
const perf = [];
const actions = [];

const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
});

const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await context.newPage();

page.on('console', (msg) => {
    if (msg.type() === 'error') {
        errors.push({ type: 'console', text: msg.text(), url: page.url(), timestamp: new Date().toISOString() });
    }
});
page.on('pageerror', (err) => {
    errors.push({ type: 'pageerror', text: err.message, url: page.url(), timestamp: new Date().toISOString() });
});

// Login using demo credentials
await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
await page.fill('input[type="email"]', 'owner@sumitmart.com');
await page.fill('input[type="password"]', 'password');
await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }).catch(() => {}),
    page.click('button[type="submit"]'),
]);

for (const r of ROUTES) {
    const t0 = Date.now();
    let status = 'PASS';
    let httpStatus = 200;
    try {
        const res = await page.goto(`${BASE_URL}${r.url}`, { waitUntil: 'networkidle', timeout: 15000 });
        httpStatus = res ? res.status() : 0;
        if (httpStatus >= 400) status = 'FAIL';
    } catch (e) {
        status = 'FAIL';
        errors.push({ type: 'navigation', text: e.message, url: r.url, timestamp: new Date().toISOString() });
    }
    const loadMs = Date.now() - t0;

    // Desktop 1920x1080
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(300);
    const desktopFile = `${r.id}_${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}__desktop.png`;
    const desktopRel = `${r.folder}/${desktopFile}`;
    await page.screenshot({ path: path.join(AUDIT_DIR, desktopRel), fullPage: true });

    // Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    const mobileFile = `${r.id}_${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}__mobile.png`;
    const mobileRel = `${r.folder}/${mobileFile}`;
    await page.screenshot({ path: path.join(AUDIT_DIR, mobileRel), fullPage: false });

    const ts = new Date().toISOString();
    manifest.push({
        screenshot_id: `${r.id}_desktop`,
        file_path: desktopRel,
        menu: r.name,
        route: r.url,
        roadmap_task: r.task,
        resolution: '1920x1080',
        status,
        http_status: httpStatus,
        timestamp: ts,
    });
    manifest.push({
        screenshot_id: `${r.id}_mobile`,
        file_path: mobileRel,
        menu: r.name,
        route: r.url,
        roadmap_task: r.task,
        resolution: '390x844',
        status,
        http_status: httpStatus,
        timestamp: ts,
    });

    perf.push({ menu: r.name, route: r.url, load_ms: loadMs, http_status: httpStatus });
    actions.push(`${r.id},"${r.name}","${r.url}","${r.task}",${httpStatus},${status},${loadMs}ms`);
}

await browser.close();

fs.writeFileSync(path.join(AUDIT_DIR, '00_AUDIT_REPORTS/SCREENSHOT_MANIFEST.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(path.join(AUDIT_DIR, '00_AUDIT_REPORTS/BROWSER_ERRORS.json'), JSON.stringify(errors, null, 2));
fs.writeFileSync(path.join(AUDIT_DIR, '00_AUDIT_REPORTS/PERFORMANCE_REPORT.json'), JSON.stringify(perf, null, 2));
fs.writeFileSync(
    path.join(AUDIT_DIR, '00_AUDIT_REPORTS/ACTION_RESULTS.csv'),
    'id,menu,route,task,http_status,status,load_ms\n' + actions.join('\n')
);

console.log(`Captured ${manifest.length} screenshots, ${errors.length} errors.`);
