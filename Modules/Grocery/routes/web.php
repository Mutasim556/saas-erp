<?php

use Illuminate\Support\Facades\Route;
use Modules\Grocery\Http\Controllers\BarcodeController;
use Modules\Grocery\Http\Controllers\BatchController;
use Modules\Grocery\Http\Controllers\BrandController;
use Modules\Grocery\Http\Controllers\CategoryController;
use Modules\Grocery\Http\Controllers\CurrentStockController;
use Modules\Grocery\Http\Controllers\CustomerCollectionController;
use Modules\Grocery\Http\Controllers\CustomerController;
use Modules\Grocery\Http\Controllers\CustomerCreditController;
use Modules\Grocery\Http\Controllers\CustomerGroupController;
use Modules\Grocery\Http\Controllers\CustomerLedgerController;
use Modules\Grocery\Http\Controllers\CustomerOpeningBalanceController;
use Modules\Grocery\Http\Controllers\CustomerStatementController;
use Modules\Grocery\Http\Controllers\ExpiryController;
use Modules\Grocery\Http\Controllers\GroceryController;
use Modules\Grocery\Http\Controllers\InventoryController;
use Modules\Grocery\Http\Controllers\LowStockController;
use Modules\Grocery\Http\Controllers\OpeningStockController;
use Modules\Grocery\Http\Controllers\PricingController;
use Modules\Grocery\Http\Controllers\ProductAttributeController;
use Modules\Grocery\Http\Controllers\ProductController;
use Modules\Grocery\Http\Controllers\ProductImportExportController;
use Modules\Grocery\Http\Controllers\ProductVariantController;
use Modules\Grocery\Http\Controllers\PaymentSettingsController;
use Modules\Grocery\Http\Controllers\Phase04NavigationController;
use Modules\Grocery\Http\Controllers\PosController;
use Modules\Grocery\Http\Controllers\SalesInvoiceController;
use Modules\Grocery\Http\Controllers\SalesPaymentController;
use Modules\Grocery\Http\Controllers\DamagedStockController;
use Modules\Grocery\Http\Controllers\DocumentPrintController;
use Modules\Grocery\Http\Controllers\ExpiryWriteOffController;
use Modules\Grocery\Http\Controllers\HeldSaleController;
use Modules\Grocery\Http\Controllers\StockTransferController;
use Modules\Grocery\Http\Controllers\WastageController;
use Modules\Grocery\Http\Controllers\RepackingController;
use Modules\Grocery\Http\Controllers\BarcodeLabelController;
use Modules\Grocery\Http\Controllers\CashRegisterController;
use Modules\Grocery\Http\Controllers\ExpenseController;
use Modules\Grocery\Http\Controllers\ReorderController;
use Modules\Grocery\Http\Controllers\SalesReturnController;
use Modules\Grocery\Http\Controllers\PurchaseInvoiceController;
use Modules\Grocery\Http\Controllers\ShopPricingController;
use Modules\Grocery\Http\Controllers\SkuController;
use Modules\Grocery\Http\Controllers\StockLedgerController;
use Modules\Grocery\Http\Controllers\StockSafetyController;
use Modules\Grocery\Http\Controllers\SubcategoryController;
use Modules\Grocery\Http\Controllers\SupplierController;
use Modules\Grocery\Http\Controllers\SupplierOpeningBalanceController;
use Modules\Grocery\Http\Controllers\TaxSettingsController;
use Modules\Grocery\Http\Controllers\UnitController;
use Modules\Grocery\Http\Controllers\UnitConversionController;
use Modules\Grocery\Http\Controllers\ValuationController;

Route::middleware(['auth', 'verified', 'business.active'])->group(function () {
    Route::get('/grocery', [GroceryController::class, 'index'])->name('grocery.dashboard');

    Route::middleware(['business.context.verify'])->prefix('grocery/sales-invoices')->name('grocery.sales-invoices.')->group(function () {
        Route::get('/', [SalesInvoiceController::class, 'index'])->name('index');
        Route::get('/export', [SalesInvoiceController::class, 'export'])->name('export');
        Route::post('/from-pos', [SalesInvoiceController::class, 'storeFromPos'])->name('from-pos');
        Route::post('/numbering-settings', [SalesInvoiceController::class, 'updateNumberingSettings'])->name('numbering-settings.update');
        Route::get('/{saleInvoice}', [SalesInvoiceController::class, 'show'])->name('show');
        Route::put('/{saleInvoice}', [SalesInvoiceController::class, 'update'])->name('update');
        Route::post('/{saleInvoice}/validate', [SalesInvoiceController::class, 'validateDraft'])->name('validate');
        Route::post('/{saleInvoice}/cancel', [SalesInvoiceController::class, 'cancel'])->name('cancel');
        Route::post('/{saleInvoice}/post', [SalesInvoiceController::class, 'post'])->name('post');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/pos')->name('grocery.pos.')->group(function () {
        Route::get('/', [PosController::class, 'index'])->name('index');
        Route::get('/catalog', [PosController::class, 'catalog'])->name('catalog');
        Route::get('/scan', [PosController::class, 'scan'])->name('scan');
        Route::get('/customers', [PosController::class, 'customers'])->name('customers');
        Route::post('/customers', [PosController::class, 'storeCustomer'])->name('customers.store');
        Route::get('/customers/{customer}/summary', [PosController::class, 'customerSummary'])->name('customer-summary');
        Route::get('/customers/{customer}/financial-modal-data', [PosController::class, 'customerModalData'])->name('customer-modal-data');
        Route::get('/customers/{customer}/obligations', [PosController::class, 'customerObligations'])->name('customer-obligations');
        Route::post('/settlement/preview', [PosController::class, 'settlementPreview'])->name('settlement.preview');
        Route::get('/draft', [PosController::class, 'showDraft'])->name('draft.show');
        Route::put('/draft', [PosController::class, 'saveDraft'])->name('draft.save');
        Route::delete('/draft', [PosController::class, 'clearDraft'])->name('draft.clear');
        Route::post('/draft/revalidate', [PosController::class, 'revalidateDraft'])->name('draft.revalidate');
        Route::post('/units/calculate-by-amount', [PosController::class, 'calculateByAmount'])->name('units.by-amount');
        Route::post('/units/convert-line', [PosController::class, 'convertLineUnit'])->name('units.convert-line');
        Route::get('/pricing/details', [PosController::class, 'pricingDetails'])->name('pricing.details');
        Route::post('/pricing/override', [PosController::class, 'overrideLinePrice'])->name('pricing.override');
        Route::post('/pricing/preview-reprice', [PosController::class, 'previewReprice'])->name('pricing.preview-reprice');
        Route::post('/discounts/validate', [PosController::class, 'validateDiscounts'])->name('discounts.validate');
        Route::post('/discounts/approve', [PosController::class, 'approveDiscount'])->name('discounts.approve');
        Route::post('/checkout', [PosController::class, 'checkout'])->name('checkout');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/sales-payments')->name('grocery.sales-payments.')->group(function () {
        Route::get('/', [SalesPaymentController::class, 'index'])->name('index');
        Route::get('/export', [SalesPaymentController::class, 'export'])->name('export');
        Route::get('/reports', [SalesPaymentController::class, 'reports'])->name('reports');
        Route::get('/reconciliation', [SalesPaymentController::class, 'reconciliation'])->name('reconciliation');
        Route::get('/{salePayment}', [SalesPaymentController::class, 'show'])->name('show');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/settings/payments')->name('grocery.settings.payments.')->group(function () {
        Route::get('/', [PaymentSettingsController::class, 'index'])->name('index');
        Route::post('/methods', [PaymentSettingsController::class, 'storeMethod'])->name('methods.store');
        Route::match(['put', 'patch', 'post'], '/methods/{paymentMethod}', [PaymentSettingsController::class, 'updateMethod'])->name('methods.update');
        Route::post('/accounts', [PaymentSettingsController::class, 'storeAccount'])->name('accounts.store');
        Route::match(['put', 'patch', 'post'], '/accounts/{financialAccount}', [PaymentSettingsController::class, 'updateAccount'])->name('accounts.update');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/settings/tax')->name('grocery.settings.tax.')->group(function () {
        Route::get('/', [TaxSettingsController::class, 'index'])->name('index');
        Route::post('/profiles', [TaxSettingsController::class, 'storeProfile'])->name('profiles.store');
        Route::match(['put', 'patch', 'post'], '/profiles/{taxProfile}', [TaxSettingsController::class, 'updateProfile'])->name('profiles.update');
        Route::post('/general', [TaxSettingsController::class, 'updateSettings'])->name('general.update');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/categories')->name('grocery.categories.')->group(function () {
        Route::get('/', [CategoryController::class, 'index'])->name('index');
        Route::get('/create', [CategoryController::class, 'create'])->name('create');
        Route::post('/', [CategoryController::class, 'store'])->name('store');
        Route::post('/import-templates', [CategoryController::class, 'importTemplates'])->name('import-templates');
        Route::get('/{category}', [CategoryController::class, 'show'])->name('show');
        Route::get('/{category}/edit', [CategoryController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{category}', [CategoryController::class, 'update'])->name('update');
        Route::patch('/{category}/status', [CategoryController::class, 'updateStatus'])->name('status');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/subcategories')->name('grocery.subcategories.')->group(function () {
        Route::get('/', [SubcategoryController::class, 'index'])->name('index');
        Route::get('/create', [SubcategoryController::class, 'create'])->name('create');
        Route::post('/', [SubcategoryController::class, 'store'])->name('store');
        Route::post('/import-templates', [SubcategoryController::class, 'importTemplates'])->name('import-templates');
        Route::get('/{subcategory}', [SubcategoryController::class, 'show'])->name('show');
        Route::get('/{subcategory}/edit', [SubcategoryController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{subcategory}', [SubcategoryController::class, 'update'])->name('update');
        Route::patch('/{subcategory}/status', [SubcategoryController::class, 'updateStatus'])->name('status');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/brands')->name('grocery.brands.')->group(function () {
        Route::get('/', [BrandController::class, 'index'])->name('index');
        Route::get('/create', [BrandController::class, 'create'])->name('create');
        Route::post('/', [BrandController::class, 'store'])->name('store');
        Route::post('/import-template', [BrandController::class, 'importTemplate'])->name('import-template');
        Route::get('/{brand}', [BrandController::class, 'show'])->name('show');
        Route::get('/{brand}/edit', [BrandController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{brand}', [BrandController::class, 'update'])->name('update');
        Route::patch('/{brand}/status', [BrandController::class, 'updateStatus'])->name('status');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/units')->name('grocery.units.')->group(function () {
        Route::get('/', [UnitController::class, 'index'])->name('index');
        Route::get('/create', [UnitController::class, 'create'])->name('create');
        Route::post('/', [UnitController::class, 'store'])->name('store');
        Route::post('/import-templates', [UnitController::class, 'importTemplates'])->name('import-templates');
        Route::get('/{unit}', [UnitController::class, 'show'])->name('show');
        Route::get('/{unit}/edit', [UnitController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{unit}', [UnitController::class, 'update'])->name('update');
        Route::patch('/{unit}/status', [UnitController::class, 'updateStatus'])->name('status');
        Route::patch('/{unit}/archive', [UnitController::class, 'archive'])->name('archive');
        Route::patch('/{unit}/restore', [UnitController::class, 'restore'])->name('restore');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/unit-conversions')->name('grocery.unit-conversions.')->group(function () {
        Route::get('/', [UnitConversionController::class, 'index'])->name('index');
        Route::get('/create', [UnitConversionController::class, 'create'])->name('create');
        Route::post('/', [UnitConversionController::class, 'store'])->name('store');
        Route::post('/import-template', [UnitConversionController::class, 'importTemplate'])->name('import-template');
        Route::post('/calculate', [UnitConversionController::class, 'calculate'])->name('calculate');
        Route::get('/{unitConversion}', [UnitConversionController::class, 'show'])->name('show');
        Route::get('/{unitConversion}/edit', [UnitConversionController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{unitConversion}', [UnitConversionController::class, 'update'])->name('update');
        Route::patch('/{unitConversion}/status', [UnitConversionController::class, 'updateStatus'])->name('status');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/products')->name('grocery.products.')->group(function () {
        Route::get('/import', [ProductImportExportController::class, 'importPage'])->name('import');
        Route::post('/import/execute', [ProductImportExportController::class, 'execute'])->name('import.execute');
        Route::get('/import-history', [ProductImportExportController::class, 'history'])->name('import-history');
        Route::get('/import-template', [ProductImportExportController::class, 'template'])->name('import-template');
        Route::get('/export', [ProductImportExportController::class, 'export'])->name('export');
        Route::get('/', [ProductController::class, 'index'])->name('index');
        Route::get('/create', [ProductController::class, 'create'])->name('create');
        Route::post('/', [ProductController::class, 'store'])->name('store');
        Route::get('/{product}', [ProductController::class, 'show'])->name('show');
        Route::get('/{product}/edit', [ProductController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{product}', [ProductController::class, 'update'])->name('update');
        Route::patch('/{product}/status', [ProductController::class, 'updateStatus'])->name('status');
        Route::patch('/{product}/archive', [ProductController::class, 'archive'])->name('archive');
        Route::patch('/{product}/restore', [ProductController::class, 'restore'])->name('restore');
        Route::post('/{product}/variants', [ProductVariantController::class, 'store'])->name('variants.store');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/product-variants')->name('grocery.product-variants.')->group(function () {
        Route::patch('/{variant}/status', [ProductVariantController::class, 'updateStatus'])->name('status');
        Route::patch('/{variant}/archive', [ProductVariantController::class, 'archive'])->name('archive');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/product-attributes')->name('grocery.product-attributes.')->group(function () {
        Route::get('/', [ProductAttributeController::class, 'index'])->name('index');
        Route::post('/', [ProductAttributeController::class, 'store'])->name('store');
        Route::patch('/{attribute}/status', [ProductAttributeController::class, 'updateStatus'])->name('status');
        Route::post('/{attribute}/values', [ProductAttributeController::class, 'storeValue'])->name('values.store');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/skus')->name('grocery.skus.')->group(function () {
        Route::get('/', [SkuController::class, 'index'])->name('index');
        Route::get('/settings', [SkuController::class, 'settings'])->name('settings');
        Route::put('/settings', [SkuController::class, 'updateSettings'])->name('settings.update');
        Route::post('/preview', [SkuController::class, 'preview'])->name('preview');
        Route::post('/generate-missing', [SkuController::class, 'generateMissing'])->name('generate-missing');
        Route::patch('/{variant}/correct', [SkuController::class, 'correct'])->name('correct');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/barcodes')->name('grocery.barcodes.')->group(function () {
        Route::get('/', [BarcodeController::class, 'index'])->name('index');
        Route::get('/create', [BarcodeController::class, 'create'])->name('create');
        Route::post('/', [BarcodeController::class, 'store'])->name('store');
        Route::post('/generate-missing', [BarcodeController::class, 'generateMissing'])->name('generate-missing');
        Route::get('/lookup', [BarcodeController::class, 'lookupPage'])->name('lookup-page');
        Route::post('/lookup', [BarcodeController::class, 'lookup'])->name('lookup');
        Route::patch('/{barcode}/status', [BarcodeController::class, 'updateStatus'])->name('status');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery')->name('grocery.pricing.')->group(function () {
        Route::get('/pricing', [PricingController::class, 'index'])->name('index');
        Route::post('/pricing/calculate', [PricingController::class, 'calculate'])->name('calculate');
        Route::get('/pricing-policies', [PricingController::class, 'policies'])->name('policies');
        Route::post('/pricing-policies', [PricingController::class, 'storePolicy'])->name('policies.store');
        Route::post('/pricing-policies/seed', [PricingController::class, 'seedPolicies'])->name('policies.seed');
        Route::get('/price-approvals', [PricingController::class, 'approvals'])->name('approvals');
        Route::post('/price-approvals/{priceChangeRequest}/approve', [PricingController::class, 'approve'])->name('approve');
        Route::post('/price-approvals/{priceChangeRequest}/reject', [PricingController::class, 'reject'])->name('reject');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/shop-pricing')->name('grocery.shop-pricing.')->group(function () {
        Route::get('/', [ShopPricingController::class, 'index'])->name('index');
        Route::post('/', [ShopPricingController::class, 'store'])->name('store');
        Route::get('/comparison', [ShopPricingController::class, 'comparison'])->name('comparison');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/inventory')->name('grocery.inventory.')->group(function () {
        Route::get('/', [InventoryController::class, 'overview'])->name('overview');
        Route::get('/movements', [InventoryController::class, 'movements'])->name('movements');
        Route::get('/balances', [InventoryController::class, 'balances'])->name('balances');
        Route::get('/reconciliation', [InventoryController::class, 'reconciliation'])->name('reconciliation');
        Route::post('/reconciliation/run', [InventoryController::class, 'runReconciliation'])->name('reconciliation.run');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/opening-stock')->name('grocery.opening-stock.')->group(function () {
        Route::get('/', [OpeningStockController::class, 'index'])->name('index');
        Route::get('/create', [OpeningStockController::class, 'create'])->name('create');
        Route::post('/', [OpeningStockController::class, 'store'])->name('store');
        Route::get('/{openingStock}', [OpeningStockController::class, 'show'])->name('show');
        Route::get('/{openingStock}/edit', [OpeningStockController::class, 'edit'])->name('edit');
        Route::put('/{openingStock}', [OpeningStockController::class, 'update'])->name('update');
        Route::post('/{openingStock}/post', [OpeningStockController::class, 'post'])->name('post');
        Route::post('/{openingStock}/cancel', [OpeningStockController::class, 'cancel'])->name('cancel');
        Route::post('/{openingStock}/reverse', [OpeningStockController::class, 'reverse'])->name('reverse');
        Route::get('/{openingStock}/export', [OpeningStockController::class, 'export'])->name('export');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/batches')->name('grocery.batches.')->group(function () {
        Route::get('/', [BatchController::class, 'index'])->name('index');
        Route::get('/create', [BatchController::class, 'create'])->name('create');
        Route::post('/', [BatchController::class, 'store'])->name('store');
        Route::get('/{batch}', [BatchController::class, 'show'])->name('show');
        Route::get('/{batch}/edit', [BatchController::class, 'edit'])->name('edit');
        Route::put('/{batch}', [BatchController::class, 'update'])->name('update');
        Route::post('/{batch}/block', [BatchController::class, 'block'])->name('block');
        Route::post('/{batch}/unblock', [BatchController::class, 'unblock'])->name('unblock');
        Route::post('/{batch}/archive', [BatchController::class, 'archive'])->name('archive');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/expiry')->name('grocery.expiry.')->group(function () {
        Route::get('/', [ExpiryController::class, 'index'])->name('index');
        Route::get('/settings', [ExpiryController::class, 'settings'])->name('settings');
        Route::post('/settings', [ExpiryController::class, 'updateSettings'])->name('settings.update');
        Route::get('/export', [ExpiryController::class, 'export'])->name('export');
        Route::post('/notifications/{notification}/read', [ExpiryController::class, 'markNotificationRead'])->name('notifications.read');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/current-stock')->name('grocery.current-stock.')->group(function () {
        Route::get('/', [CurrentStockController::class, 'index'])->name('index');
        Route::get('/export', [CurrentStockController::class, 'export'])->name('export');
        Route::get('/{variant}', [CurrentStockController::class, 'show'])->name('show');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/stock-ledger')->name('grocery.stock-ledger.')->group(function () {
        Route::get('/', [StockLedgerController::class, 'index'])->name('index');
        Route::get('/export', [StockLedgerController::class, 'export'])->name('export');
        Route::get('/pdf', [StockLedgerController::class, 'pdf'])->name('pdf');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/valuation')->name('grocery.valuation.')->group(function () {
        Route::get('/', [ValuationController::class, 'index'])->name('index');
        Route::post('/settings', [ValuationController::class, 'updateSettings'])->name('settings.update');
        Route::get('/export', [ValuationController::class, 'export'])->name('export');
        Route::get('/pdf', [ValuationController::class, 'pdf'])->name('pdf');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/stock-safety')->name('grocery.stock-safety.')->group(function () {
        Route::get('/', [StockSafetyController::class, 'index'])->name('index');
        Route::post('/audit', [StockSafetyController::class, 'runAudit'])->name('audit');
        Route::post('/validate', [StockSafetyController::class, 'validateAdvisory'])->name('validate');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/low-stock')->name('grocery.low-stock.')->group(function () {
        Route::get('/', [LowStockController::class, 'index'])->name('index');
        Route::post('/policies', [LowStockController::class, 'storePolicy'])->name('policies.store');
        Route::post('/evaluate', [LowStockController::class, 'evaluate'])->name('evaluate');
        Route::post('/alerts/{alert}/acknowledge', [LowStockController::class, 'acknowledge'])->name('alerts.acknowledge');
        Route::get('/export', [LowStockController::class, 'export'])->name('export');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/customer-collections')->name('grocery.customer-collections.')->group(function () {
        Route::get('/', [CustomerCollectionController::class, 'index'])->name('index');
        Route::get('/create', [CustomerCollectionController::class, 'create'])->name('create');
        Route::post('/', [CustomerCollectionController::class, 'store'])->name('store');
        Route::get('/export', [CustomerCollectionController::class, 'export'])->name('export');
        Route::get('/customer/{customer}/history', [CustomerCollectionController::class, 'customerHistory'])->name('customer-history');
        Route::get('/{customerCollection}', [CustomerCollectionController::class, 'show'])->name('show');
        Route::get('/{customerCollection}/receipt', [CustomerCollectionController::class, 'receipt'])->name('receipt');
        Route::get('/{customerCollection}/pdf', [CustomerCollectionController::class, 'pdf'])->name('pdf');
        Route::get('/{customerCollection}/edit', [CustomerCollectionController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{customerCollection}', [CustomerCollectionController::class, 'update'])->name('update');
        Route::post('/{customerCollection}/post', [CustomerCollectionController::class, 'post'])->name('post');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/customer-credit-limits')->name('grocery.customer-credit-limits.')->group(function () {
        Route::get('/', [CustomerCreditController::class, 'index'])->name('index');
        Route::post('/business-settings', [CustomerCreditController::class, 'updateBusinessSettings'])->name('business-settings');
        Route::post('/credit-check', [CustomerCreditController::class, 'creditCheck'])->name('credit-check');
        Route::get('/export', [CustomerCreditController::class, 'export'])->name('export');
        Route::get('/{customer}/edit', [CustomerCreditController::class, 'edit'])->name('edit');
        Route::put('/{customer}', [CustomerCreditController::class, 'update'])->name('update');
        Route::post('/{customer}/suspend', [CustomerCreditController::class, 'suspend'])->name('suspend');
        Route::post('/{customer}/reinstate', [CustomerCreditController::class, 'reinstate'])->name('reinstate');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/customer-opening-balances')->name('grocery.customer-opening-balances.')->group(function () {
        Route::get('/', [CustomerOpeningBalanceController::class, 'index'])->name('index');
        Route::get('/create', [CustomerOpeningBalanceController::class, 'create'])->name('create');
        Route::post('/', [CustomerOpeningBalanceController::class, 'store'])->name('store');
        Route::get('/export', [CustomerOpeningBalanceController::class, 'export'])->name('export');
        Route::get('/{openingBalance}', [CustomerOpeningBalanceController::class, 'show'])->name('show');
        Route::get('/{openingBalance}/edit', [CustomerOpeningBalanceController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{openingBalance}', [CustomerOpeningBalanceController::class, 'update'])->name('update');
        Route::post('/{openingBalance}/post', [CustomerOpeningBalanceController::class, 'post'])->name('post');
        Route::post('/{openingBalance}/reverse', [CustomerOpeningBalanceController::class, 'reverse'])->name('reverse');
        Route::post('/{openingBalance}/cancel', [CustomerOpeningBalanceController::class, 'cancel'])->name('cancel');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/customer-groups')->name('grocery.customer-groups.')->group(function () {
        Route::get('/', [CustomerGroupController::class, 'index'])->name('index');
        Route::get('/create', [CustomerGroupController::class, 'create'])->name('create');
        Route::post('/', [CustomerGroupController::class, 'store'])->name('store');
        Route::post('/import-templates', [CustomerGroupController::class, 'importTemplates'])->name('import-templates');
        Route::post('/pricing-preview', [CustomerGroupController::class, 'pricingPreview'])->name('pricing-preview');
        Route::get('/export', [CustomerGroupController::class, 'export'])->name('export');
        Route::get('/{customerGroup}', [CustomerGroupController::class, 'show'])->name('show');
        Route::get('/{customerGroup}/edit', [CustomerGroupController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{customerGroup}', [CustomerGroupController::class, 'update'])->name('update');
        Route::patch('/{customerGroup}/status', [CustomerGroupController::class, 'updateStatus'])->name('status');
        Route::post('/{customerGroup}/bulk-assign', [CustomerGroupController::class, 'bulkAssign'])->name('bulk-assign');
        Route::delete('/{customerGroup}/members/{customer}', [CustomerGroupController::class, 'removeMember'])->name('members.remove');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/customers')->name('grocery.customers.')->group(function () {
        Route::get('/statements', [CustomerStatementController::class, 'index'])->name('statements.index');
        Route::get('/statements/export', [CustomerStatementController::class, 'export'])->name('statements.export');
        Route::get('/ledger', [CustomerLedgerController::class, 'index'])->name('ledger.index');
        Route::get('/ledger/export', [CustomerLedgerController::class, 'export'])->name('ledger.export');
        Route::get('/ledger/{customer}/modal-ledger', [CustomerLedgerController::class, 'modalLedger'])->name('ledger.modal-ledger');
        Route::get('/ledger/{customer}/modal-collection', [CustomerLedgerController::class, 'modalCollectionForm'])->name('ledger.modal-collection');
        Route::get('/ledger/{customer}/modal-statement', [CustomerLedgerController::class, 'modalStatement'])->name('ledger.modal-statement');
        Route::get('/', [CustomerController::class, 'index'])->name('index');
        Route::get('/create', [CustomerController::class, 'create'])->name('create');
        Route::post('/', [CustomerController::class, 'store'])->name('store');
        Route::post('/ensure-walk-in', [CustomerController::class, 'ensureWalkIn'])->name('ensure-walk-in');
        Route::get('/import-template', [CustomerController::class, 'importTemplate'])->name('import-template');
        Route::post('/import', [CustomerController::class, 'import'])->name('import');
        Route::get('/export', [CustomerController::class, 'export'])->name('export');
        Route::get('/{customer}', [CustomerController::class, 'show'])->name('show');
        Route::get('/{customer}/edit', [CustomerController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{customer}', [CustomerController::class, 'update'])->name('update');
        Route::patch('/{customer}/status', [CustomerController::class, 'updateStatus'])->name('status');
        Route::get('/{customer}/image', [CustomerController::class, 'showImage'])->name('image');
        Route::post('/{customer}/contacts', [CustomerController::class, 'storeContact'])->name('contacts.store');
        Route::put('/{customer}/contacts/{contact}', [CustomerController::class, 'updateContact'])->name('contacts.update');
        Route::delete('/{customer}/contacts/{contact}', [CustomerController::class, 'destroyContact'])->name('contacts.destroy');
        Route::post('/{customer}/addresses', [CustomerController::class, 'storeAddress'])->name('addresses.store');
        Route::put('/{customer}/addresses/{address}', [CustomerController::class, 'updateAddress'])->name('addresses.update');
        Route::delete('/{customer}/addresses/{address}', [CustomerController::class, 'destroyAddress'])->name('addresses.destroy');
        Route::post('/{customer}/documents', [CustomerController::class, 'storeDocument'])->name('documents.store');
        Route::get('/{customer}/documents/{document}', [CustomerController::class, 'downloadDocument'])->name('documents.download');
        Route::delete('/{customer}/documents/{document}', [CustomerController::class, 'destroyDocument'])->name('documents.destroy');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/suppliers')->name('grocery.suppliers.')->group(function () {
        Route::get('/payments', [Phase04NavigationController::class, 'supplierPayments'])->name('payments.index');
        Route::post('/payments', [Phase04NavigationController::class, 'storeSupplierPayment'])->name('payments.store');
        Route::post('/payments/{payment}/post', [Phase04NavigationController::class, 'postSupplierPayment'])->name('payments.post');
        Route::post('/payments/{payment}/reverse', [Phase04NavigationController::class, 'reverseSupplierPayment'])->name('payments.reverse');
        Route::get('/ledger', [Phase04NavigationController::class, 'supplierLedger'])->name('ledger.index');
        Route::get('/', [SupplierController::class, 'index'])->name('index');
        Route::get('/create', [SupplierController::class, 'create'])->name('create');
        Route::post('/', [SupplierController::class, 'store'])->name('store');
        Route::get('/export', [SupplierController::class, 'export'])->name('export');
        Route::get('/{supplier}', [SupplierController::class, 'show'])->name('show');
        Route::get('/{supplier}/edit', [SupplierController::class, 'edit'])->name('edit');
        Route::put('/{supplier}', [SupplierController::class, 'update'])->name('update');
        Route::post('/{supplier}/products', [SupplierController::class, 'mapProduct'])->name('products.map');
        Route::post('/{supplier}/return-policy', [SupplierController::class, 'updateReturnPolicy'])->name('return-policy.update');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/supplier-opening-balances')->name('grocery.supplier-opening-balances.')->group(function () {
        Route::get('/', [SupplierOpeningBalanceController::class, 'index'])->name('index');
        Route::get('/create', [SupplierOpeningBalanceController::class, 'create'])->name('create');
        Route::post('/', [SupplierOpeningBalanceController::class, 'store'])->name('store');
        Route::get('/export', [SupplierOpeningBalanceController::class, 'export'])->name('export');
        Route::get('/{openingBalance}', [SupplierOpeningBalanceController::class, 'show'])->name('show');
        Route::post('/{openingBalance}/post', [SupplierOpeningBalanceController::class, 'post'])->name('post');
        Route::post('/{openingBalance}/reverse', [SupplierOpeningBalanceController::class, 'reverse'])->name('reverse');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/purchases')->name('grocery.purchases.')->group(function () {
        Route::get('/', [PurchaseInvoiceController::class, 'index'])->name('index');
        Route::get('/create', [PurchaseInvoiceController::class, 'create'])->name('create');
        Route::post('/', [PurchaseInvoiceController::class, 'store'])->name('store');
        Route::get('/export', [PurchaseInvoiceController::class, 'export'])->name('export');
        Route::get('/{purchase}', [PurchaseInvoiceController::class, 'show'])->name('show');
        Route::get('/{purchase}/edit', [PurchaseInvoiceController::class, 'edit'])->name('edit');
        Route::put('/{purchase}', [PurchaseInvoiceController::class, 'update'])->name('update');
        Route::post('/{purchase}/cancel', [PurchaseInvoiceController::class, 'cancel'])->name('cancel');
        Route::post('/{purchase}/validate-posting', [PurchaseInvoiceController::class, 'validatePosting'])->name('validate-posting');
        Route::post('/{purchase}/post', [PurchaseInvoiceController::class, 'post'])->name('post');
        Route::get('/{purchase}/reconcile', [PurchaseInvoiceController::class, 'reconcile'])->name('reconcile');
        Route::post('/{purchase}/items/{item}/refresh-conversion', [PurchaseInvoiceController::class, 'refreshItemConversion'])->name('items.refresh-conversion');
        Route::post('/conversion-preview', [PurchaseInvoiceController::class, 'previewConversion'])->name('conversion-preview');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery')->name('grocery.')->group(function () {
        Route::get('/purchase-orders', [Phase04NavigationController::class, 'purchaseOrders'])->name('purchase-orders.index');
        Route::post('/purchase-orders', [Phase04NavigationController::class, 'storePurchaseOrder'])->name('purchase-orders.store');
        Route::post('/purchase-orders/{order}/approve', [Phase04NavigationController::class, 'approvePurchaseOrder'])->name('purchase-orders.approve');
        Route::post('/purchase-orders/{order}/close', [Phase04NavigationController::class, 'closePurchaseOrder'])->name('purchase-orders.close');
        Route::get('/goods-receiving', [Phase04NavigationController::class, 'goodsReceiving'])->name('goods-receiving.index');
        Route::post('/goods-receiving', [Phase04NavigationController::class, 'storeGoodsReceipt'])->name('goods-receiving.store');
        Route::post('/goods-receiving/{receipt}/post', [Phase04NavigationController::class, 'postGoodsReceipt'])->name('goods-receiving.post');
        Route::get('/purchase-returns', [Phase04NavigationController::class, 'purchaseReturns'])->name('purchase-returns.index');
        Route::post('/purchase-returns', [Phase04NavigationController::class, 'storePurchaseReturn'])->name('purchase-returns.store');
        Route::post('/purchase-returns/{purchaseReturn}/dispatch', [Phase04NavigationController::class, 'dispatchPurchaseReturn'])->name('purchase-returns.dispatch');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/sales-returns')->name('grocery.sales-returns.')->group(function () {
        Route::get('/', [SalesReturnController::class, 'index'])->name('index');
        Route::get('/create', [SalesReturnController::class, 'create'])->name('create');
        Route::get('/export', [SalesReturnController::class, 'export'])->name('export');
        Route::get('/invoices/search', [SalesReturnController::class, 'searchInvoices'])->name('invoices.search');
        Route::get('/invoices/{invoice}/context', [SalesReturnController::class, 'invoiceContext'])->name('invoices.context');
        Route::post('/preview', [SalesReturnController::class, 'preview'])->name('preview');
        Route::post('/draft', [SalesReturnController::class, 'saveDraft'])->name('draft');
        Route::post('/exchange', [SalesReturnController::class, 'exchange'])->name('exchange');
        Route::post('/', [SalesReturnController::class, 'store'])->name('store');
        Route::get('/{salesReturn}', [SalesReturnController::class, 'show'])->name('show');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/stock-transfers')->name('grocery.stock-transfers.')->group(function () {
        Route::get('/', [StockTransferController::class, 'index'])->name('index');
        Route::get('/create', [StockTransferController::class, 'create'])->name('create');
        Route::post('/', [StockTransferController::class, 'store'])->name('store');
        Route::get('/lookup-stock', [StockTransferController::class, 'lookupStock'])->name('lookup-stock');
        Route::get('/{stockTransfer}', [StockTransferController::class, 'show'])->name('show');
        Route::get('/{stockTransfer}/edit', [StockTransferController::class, 'edit'])->name('edit');
        Route::put('/{stockTransfer}', [StockTransferController::class, 'update'])->name('update');
        Route::post('/{stockTransfer}/submit', [StockTransferController::class, 'submit'])->name('submit');
        Route::post('/{stockTransfer}/approve', [StockTransferController::class, 'approve'])->name('approve');
        Route::post('/{stockTransfer}/reject', [StockTransferController::class, 'reject'])->name('reject');
        Route::post('/{stockTransfer}/cancel', [StockTransferController::class, 'cancel'])->name('cancel');
        Route::get('/{stockTransfer}/pdf', [StockTransferController::class, 'pdf'])->name('pdf');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/expiry-write-offs')->name('grocery.expiry-write-offs.')->group(function () {
        Route::get('/', [ExpiryWriteOffController::class, 'index'])->name('index');
        Route::get('/create', [ExpiryWriteOffController::class, 'create'])->name('create');
        Route::post('/', [ExpiryWriteOffController::class, 'store'])->name('store');
        Route::get('/{expiryWriteOff}', [ExpiryWriteOffController::class, 'show'])->name('show');
        Route::post('/{expiryWriteOff}/approve', [ExpiryWriteOffController::class, 'approve'])->name('approve');
        Route::post('/{expiryWriteOff}/reject', [ExpiryWriteOffController::class, 'reject'])->name('reject');
        Route::post('/{expiryWriteOff}/return-supplier', [ExpiryWriteOffController::class, 'returnToSupplier'])->name('return-supplier');
        Route::post('/{expiryWriteOff}/post', [ExpiryWriteOffController::class, 'postWriteOff'])->name('post');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/damaged-stock')->name('grocery.damaged-stock.')->group(function () {
        Route::get('/', [DamagedStockController::class, 'index'])->name('index');
        Route::get('/create', [DamagedStockController::class, 'create'])->name('create');
        Route::post('/', [DamagedStockController::class, 'store'])->name('store');
        Route::get('/{damageReport}', [DamagedStockController::class, 'show'])->name('show');
        Route::post('/{damageReport}/quarantine', [DamagedStockController::class, 'quarantine'])->name('quarantine');
        Route::post('/{damageReport}/inspect', [DamagedStockController::class, 'inspect'])->name('inspect');
        Route::post('/{damageReport}/approve', [DamagedStockController::class, 'approve'])->name('approve');
        Route::post('/{damageReport}/recover', [DamagedStockController::class, 'recover'])->name('recover');
        Route::post('/{damageReport}/return-supplier', [DamagedStockController::class, 'returnToSupplier'])->name('return-supplier');
        Route::post('/{damageReport}/write-off', [DamagedStockController::class, 'writeOff'])->name('write-off');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/wastage')->name('grocery.wastage.')->group(function () {
        Route::get('/', [WastageController::class, 'index'])->name('index');
        Route::get('/create', [WastageController::class, 'create'])->name('create');
        Route::post('/', [WastageController::class, 'store'])->name('store');
        Route::get('/reasons', [WastageController::class, 'reasons'])->name('reasons.index');
        Route::post('/reasons', [WastageController::class, 'storeReason'])->name('reasons.store');
        Route::put('/reasons/{reasonId}', [WastageController::class, 'updateReason'])->name('reasons.update');
        Route::delete('/reasons/{reasonId}', [WastageController::class, 'destroyReason'])->name('reasons.destroy');
        Route::get('/reports', [WastageController::class, 'reports'])->name('reports');
        Route::get('/{id}', [WastageController::class, 'show'])->name('show');
        Route::post('/{id}/approve', [WastageController::class, 'approve'])->name('approve');
        Route::post('/{id}/reject', [WastageController::class, 'reject'])->name('reject');
        Route::post('/{id}/post', [WastageController::class, 'post'])->name('post');
        Route::post('/{id}/lines/{lineId}/resolve', [WastageController::class, 'resolveLine'])->name('lines.resolve');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/repacking')->name('grocery.repacking.')->group(function () {
        Route::get('/', [RepackingController::class, 'index'])->name('index');
        Route::get('/create', [RepackingController::class, 'create'])->name('create');
        Route::post('/', [RepackingController::class, 'store'])->name('store');
        Route::get('/templates', [RepackingController::class, 'templates'])->name('templates.index');
        Route::post('/templates', [RepackingController::class, 'storeTemplate'])->name('templates.store');
        Route::delete('/templates/{templateId}', [RepackingController::class, 'destroyTemplate'])->name('templates.destroy');
        Route::get('/reports', [RepackingController::class, 'reports'])->name('reports');
        Route::get('/{id}', [RepackingController::class, 'show'])->name('show');
        Route::post('/{id}/approve', [RepackingController::class, 'approve'])->name('approve');
        Route::post('/{id}/reject', [RepackingController::class, 'reject'])->name('reject');
        Route::post('/{id}/cancel', [RepackingController::class, 'cancel'])->name('cancel');
        Route::post('/{id}/post', [RepackingController::class, 'post'])->name('post');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/barcode-labels')->name('grocery.barcode-labels.')->group(function () {
        Route::get('/', [BarcodeLabelController::class, 'index'])->name('index');
        Route::get('/create', [BarcodeLabelController::class, 'create'])->name('create');
        Route::post('/', [BarcodeLabelController::class, 'store'])->name('store');
        Route::get('/designer', [BarcodeLabelController::class, 'designer'])->name('designer');
        Route::post('/templates', [BarcodeLabelController::class, 'storeTemplate'])->name('templates.store');
        Route::put('/templates/{id}', [BarcodeLabelController::class, 'updateTemplate'])->name('templates.update');
        Route::post('/printers', [BarcodeLabelController::class, 'storePrinter'])->name('printers.store');
        Route::post('/generate-barcode', [BarcodeLabelController::class, 'generateBarcode'])->name('generate-barcode');
        Route::post('/{id}/reprint', [BarcodeLabelController::class, 'reprint'])->name('reprint');
        Route::get('/reports', [BarcodeLabelController::class, 'reports'])->name('reports');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/reorder-management')->name('grocery.reorder-management.')->group(function () {
        Route::get('/', [ReorderController::class, 'index'])->name('index');
        Route::get('/create', [ReorderController::class, 'create'])->name('create');
        Route::post('/', [ReorderController::class, 'store'])->name('store');
        Route::post('/evaluate', [ReorderController::class, 'evaluate'])->name('evaluate');
        Route::post('/policies', [ReorderController::class, 'storePolicy'])->name('policies.store');
        Route::post('/settings', [ReorderController::class, 'saveSettings'])->name('settings.save');
        Route::get('/reports', [ReorderController::class, 'reports'])->name('reports');
    });

    // Expenses (G077 & G078)
    Route::prefix('grocery/expenses')->name('grocery.expenses.')->group(function () {
        Route::get('/', [ExpenseController::class, 'index'])->name('index');
        Route::get('/daily-register', [ExpenseController::class, 'dailyRegister'])->name('daily-register');
        Route::get('/daily-statement', [ExpenseController::class, 'dailyStatement'])->name('daily-statement');
        Route::get('/reconciliation', [ExpenseController::class, 'reconciliation'])->name('reconciliation');
        Route::get('/templates', [ExpenseController::class, 'templates'])->name('templates');
        Route::post('/templates', [ExpenseController::class, 'storeTemplate'])->name('templates.store');
        Route::put('/templates/{id}', [ExpenseController::class, 'updateTemplate'])->name('templates.update');
        Route::post('/templates/{id}/toggle-status', [ExpenseController::class, 'toggleTemplateStatus'])->name('templates.toggle');
        Route::delete('/templates/{id}', [ExpenseController::class, 'destroyTemplate'])->name('templates.destroy');
        Route::get('/create', [ExpenseController::class, 'create'])->name('create');
        Route::post('/', [ExpenseController::class, 'store'])->name('store');
        Route::get('/categories', [ExpenseController::class, 'categories'])->name('categories');
        Route::post('/categories', [ExpenseController::class, 'storeCategory'])->name('categories.store');
        Route::put('/categories/{id}', [ExpenseController::class, 'updateCategory'])->name('categories.update');
        Route::post('/categories/{id}/toggle-status', [ExpenseController::class, 'toggleCategoryStatus'])->name('categories.toggle');
        Route::delete('/categories/{id}', [ExpenseController::class, 'destroyCategory'])->name('categories.destroy');
        Route::get('/reports', [ExpenseController::class, 'reports'])->name('reports');
        Route::post('/{id}/approve', [ExpenseController::class, 'approve'])->name('approve');
        Route::post('/{id}/post', [ExpenseController::class, 'post'])->name('post');
        Route::post('/{id}/pay', [ExpenseController::class, 'pay'])->name('pay');
        Route::post('/{id}/reverse', [ExpenseController::class, 'reverse'])->name('reverse');
    });

    // Cash Registers (G079)
    Route::prefix('grocery/cash-registers')->name('grocery.cash-registers.')->group(function () {
        Route::get('/', [CashRegisterController::class, 'index'])->name('index');
        Route::get('/registers', [CashRegisterController::class, 'registers'])->name('registers');
        Route::post('/registers', [CashRegisterController::class, 'storeRegister'])->name('registers.store');
        Route::put('/registers/{id}', [CashRegisterController::class, 'updateRegister'])->name('registers.update');
        Route::get('/history', [CashRegisterController::class, 'history'])->name('history');
        Route::get('/movements', [CashRegisterController::class, 'movements'])->name('movements');
        Route::post('/shifts/open', [CashRegisterController::class, 'openShift'])->name('shifts.open');
        Route::post('/shifts/{id}/cash-in', [CashRegisterController::class, 'cashIn'])->name('shifts.cash-in');
        Route::post('/shifts/{id}/cash-out', [CashRegisterController::class, 'cashOut'])->name('shifts.cash-out');
        Route::post('/shifts/{id}/count', [CashRegisterController::class, 'countCash'])->name('shifts.count');
        Route::post('/shifts/{id}/approve-variance', [CashRegisterController::class, 'approveVariance'])->name('shifts.approve-variance');
        Route::post('/shifts/{id}/close', [CashRegisterController::class, 'closeShift'])->name('shifts.close');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/held-sales')->name('grocery.held-sales.')->group(function () {
        Route::get('/', [HeldSaleController::class, 'manage'])->name('index');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/pos/held-sales')->name('grocery.pos.held-sales.')->group(function () {
        Route::get('/', [HeldSaleController::class, 'index'])->name('index');
        Route::post('/', [HeldSaleController::class, 'store'])->name('store');
        Route::get('/{heldSale}', [HeldSaleController::class, 'show'])->name('show');
        Route::get('/{heldSale}/printable', [HeldSaleController::class, 'printable'])->name('printable');
        Route::patch('/{heldSale}/notes', [HeldSaleController::class, 'updateNotes'])->name('notes');
        Route::post('/{heldSale}/resume', [HeldSaleController::class, 'resume'])->name('resume');
        Route::post('/{heldSale}/complete', [HeldSaleController::class, 'complete'])->name('complete');
        Route::post('/{heldSale}/cancel', [HeldSaleController::class, 'cancel'])->name('cancel');
        Route::post('/{heldSale}/recover', [HeldSaleController::class, 'recover'])->name('recover');
        Route::post('/bulk-delete', [HeldSaleController::class, 'bulkDestroy'])->name('bulk-destroy');
        Route::post('/{id}/restore', [HeldSaleController::class, 'restore'])->name('restore');
        Route::delete('/{heldSale}', [HeldSaleController::class, 'destroy'])->name('destroy');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/printing')->name('grocery.printing.')->group(function () {
        Route::get('/{documentType}/preview', [DocumentPrintController::class, 'preview'])->name('preview.standalone');
        Route::get('/{documentType}/{documentId}/preview', [DocumentPrintController::class, 'preview'])->name('preview');
        Route::get('/{documentType}/pdf', [DocumentPrintController::class, 'downloadPdf'])->name('pdf.standalone');
        Route::get('/{documentType}/{documentId}/pdf', [DocumentPrintController::class, 'downloadPdf'])->name('pdf');
        Route::post('/{documentType}/audit', [DocumentPrintController::class, 'recordPrintAudit'])->name('audit.standalone');
        Route::post('/{documentType}/{documentId}/audit', [DocumentPrintController::class, 'recordPrintAudit'])->name('audit');
    });

    Route::middleware(['business.context.verify'])->prefix('grocery/settings/printing')->name('grocery.settings.printing.')->group(function () {
        Route::get('/', [DocumentPrintController::class, 'settings'])->name('index');
        Route::post('/', [DocumentPrintController::class, 'updateSettings'])->name('update');
        Route::post('/profiles', [DocumentPrintController::class, 'storeProfile'])->name('profiles.store');
        Route::delete('/profiles/{profile}', [DocumentPrintController::class, 'deleteProfile'])->name('profiles.destroy');
    });

    Route::middleware(['business.context.verify'])->group(function () {
        Route::get('grocery/in-transit-stock', [\Modules\Grocery\Http\Controllers\InTransitInventoryController::class, 'index'])->name('grocery.in-transit.index');
        Route::post('grocery/stock-transfers/{stockTransfer}/dispatch', [\Modules\Grocery\Http\Controllers\InTransitInventoryController::class, 'dispatchStore'])->name('grocery.stock-transfers.dispatch');
        Route::post('grocery/stock-transfer-dispatches/{dispatch}/receive', [\Modules\Grocery\Http\Controllers\InTransitInventoryController::class, 'receiveStore'])->name('grocery.stock-transfers.receive');
        Route::post('grocery/stock-transfer-discrepancies/{discrepancy}/resolve', [\Modules\Grocery\Http\Controllers\InTransitInventoryController::class, 'resolveDiscrepancy'])->name('grocery.stock-transfers.discrepancies.resolve');
        Route::post('grocery/in-transit-custodies/{custody}/return', [\Modules\Grocery\Http\Controllers\InTransitInventoryController::class, 'returnToSource'])->name('grocery.in-transit.return');
        Route::get('grocery/stock-transfer-dispatches/{dispatch}/pdf', [\Modules\Grocery\Http\Controllers\InTransitInventoryController::class, 'dispatchPdf'])->name('grocery.stock-transfers.dispatch.pdf');
        Route::get('grocery/stock-transfer-receipts/{receipt}/pdf', [\Modules\Grocery\Http\Controllers\InTransitInventoryController::class, 'receiptPdf'])->name('grocery.stock-transfers.receipt.pdf');

        Route::prefix('grocery/stock-adjustments')->name('grocery.stock-adjustments.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'index'])->name('index');
            Route::get('/create', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'create'])->name('create');
            Route::post('/', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'store'])->name('store');
            Route::get('/{stockAdjustment}/edit', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'edit'])->name('edit');
            Route::put('/{stockAdjustment}', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'update'])->name('update');
            Route::post('/{stockAdjustment}/submit', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'submit'])->name('submit');
            Route::post('/{stockAdjustment}/approve', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'approve'])->name('approve');
            Route::post('/{stockAdjustment}/reject', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'reject'])->name('reject');
            Route::post('/{stockAdjustment}/post', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'post'])->name('post');
            Route::post('/{stockAdjustment}/reverse', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'reverse'])->name('reverse');
            Route::get('/{stockAdjustment}/pdf', [\Modules\Grocery\Http\Controllers\StockAdjustmentController::class, 'pdf'])->name('pdf');
        });

        Route::prefix('grocery/stock-counts')->name('grocery.stock-counts.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'index'])->name('index');
            Route::get('/create', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'create'])->name('create');
            Route::post('/', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'store'])->name('store');
            Route::get('/{stockCount}', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'show'])->name('show');
            Route::post('/{stockCount}/start', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'start'])->name('start');
            Route::post('/{stockCount}/record', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'recordCount'])->name('record');
            Route::post('/{stockCount}/recount', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'requestRecount'])->name('recount');
            Route::post('/{stockCount}/approve-adjustment', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'approveAndGenerateAdjustment'])->name('approve-adjustment');
            Route::post('/{stockCount}/complete', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'complete'])->name('complete');
            Route::get('/{stockCount}/pdf', [\Modules\Grocery\Http\Controllers\StockCountController::class, 'pdf'])->name('pdf');
        });

        Route::prefix('grocery/cogs')->name('grocery.cogs.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\CogsController::class, 'workspace'])->defaults('tab', 'overview')->name('index');
            Route::get('/ledger', [\Modules\Grocery\Http\Controllers\CogsController::class, 'workspace'])->defaults('tab', 'ledger')->name('ledger');
            Route::get('/product-cost-history', [\Modules\Grocery\Http\Controllers\CogsController::class, 'workspace'])->defaults('tab', 'product-history')->name('product-cost-history');
            Route::get('/cost-layers', [\Modules\Grocery\Http\Controllers\CogsController::class, 'workspace'])->defaults('tab', 'cost-layers')->name('cost-layers');
            Route::get('/landed-costs', [\Modules\Grocery\Http\Controllers\CogsController::class, 'workspace'])->defaults('tab', 'landed-costs')->name('landed-costs');
            Route::get('/returns', [\Modules\Grocery\Http\Controllers\CogsController::class, 'workspace'])->defaults('tab', 'returns')->name('returns');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\CogsController::class, 'workspace'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/reports', [\Modules\Grocery\Http\Controllers\CogsController::class, 'workspace'])->defaults('tab', 'reports')->name('reports');
            Route::get('/settings', [\Modules\Grocery\Http\Controllers\CogsController::class, 'workspace'])->defaults('tab', 'settings')->name('settings');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\CogsController::class, 'export'])->name('export');
            Route::get('/pdf', [\Modules\Grocery\Http\Controllers\CogsController::class, 'pdf'])->name('pdf');
        });

        Route::prefix('grocery/profitability')->name('grocery.profitability.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'workspace'])->defaults('tab', 'overview')->name('index');
            Route::get('/products', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'workspace'])->defaults('tab', 'products')->name('products');
            Route::get('/categories', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'workspace'])->defaults('tab', 'categories')->name('categories');
            Route::get('/shops', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'workspace'])->defaults('tab', 'shops')->name('shops');
            Route::get('/margins', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'workspace'])->defaults('tab', 'margins')->name('margins');
            Route::get('/discounts', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'workspace'])->defaults('tab', 'discounts')->name('discounts');
            Route::get('/returns', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'workspace'])->defaults('tab', 'returns')->name('returns');
            Route::get('/reports', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'workspace'])->defaults('tab', 'reports')->name('reports');
            Route::get('/settings', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'workspace'])->defaults('tab', 'settings')->name('settings');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'export'])->name('export');
            Route::get('/pdf', [\Modules\Grocery\Http\Controllers\ProfitabilityController::class, 'pdf'])->name('pdf');
        });

        Route::prefix('grocery/profit-loss')->name('grocery.profit-loss.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'overview')->name('index');
            Route::get('/statement', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'statement')->name('statement');
            Route::get('/expenses', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'expenses')->name('expenses');
            Route::get('/other-income-expenses', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'other-income-expenses')->name('other-income-expenses');
            Route::get('/inventory-losses', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'inventory-losses')->name('inventory-losses');
            Route::get('/shops', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'shops')->name('shops');
            Route::get('/comparison', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'comparison')->name('comparison');
            Route::get('/reports', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'reports')->name('reports');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/settings', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'workspace'])->defaults('tab', 'settings')->name('settings');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'export'])->name('export');
            Route::get('/pdf', [\Modules\Grocery\Http\Controllers\ProfitLossController::class, 'pdf'])->name('pdf');
        });

        Route::prefix('grocery/financial-closing')->name('grocery.financial-closing.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'workspace'])->defaults('tab', 'overview')->name('index');
            Route::get('/daily', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'workspace'])->defaults('tab', 'daily')->name('daily');
            Route::get('/monthly', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'workspace'])->defaults('tab', 'monthly')->name('monthly');
            Route::get('/annual', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'workspace'])->defaults('tab', 'annual')->name('annual');
            Route::get('/periods', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'workspace'])->defaults('tab', 'periods')->name('periods');
            Route::get('/history', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'workspace'])->defaults('tab', 'history')->name('history');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'workspace'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/reports', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'workspace'])->defaults('tab', 'reports')->name('reports');
            Route::get('/settings', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'workspace'])->defaults('tab', 'settings')->name('settings');
            Route::post('/periods', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'storePeriod'])->name('periods.store');
            Route::post('/periods/{id}/close', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'close'])->name('periods.close');
            Route::post('/periods/{id}/reopen', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'reopen'])->name('periods.reopen');
            Route::get('/periods/{id}/pdf', [\Modules\Grocery\Http\Controllers\FinancialClosingController::class, 'pdf'])->name('periods.pdf');
        });

        Route::prefix('grocery/financial-position')->name('grocery.financial-position.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'overview')->name('index');
            Route::get('/assets', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'assets')->name('assets');
            Route::get('/liabilities', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'liabilities')->name('liabilities');
            Route::get('/working-capital', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'working-capital')->name('working-capital');
            Route::get('/obligations', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'obligations')->name('obligations');
            Route::get('/equity', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'equity')->name('equity');
            Route::get('/statement', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'statement')->name('statement');
            Route::get('/history', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'history')->name('history');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/reports', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'reports')->name('reports');
            Route::get('/settings', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'workspace'])->defaults('tab', 'settings')->name('settings');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'export'])->name('export');
            Route::get('/pdf', [\Modules\Grocery\Http\Controllers\FinancialPositionController::class, 'pdf'])->name('pdf');
        });

        Route::prefix('grocery/cash-flow')->name('grocery.cash-flow.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'overview')->name('index');
            Route::get('/statement', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'statement')->name('statement');
            Route::get('/inflows', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'inflows')->name('inflows');
            Route::get('/outflows', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'outflows')->name('outflows');
            Route::get('/operating', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'operating')->name('operating');
            Route::get('/investing', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'investing')->name('investing');
            Route::get('/financing', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'financing')->name('financing');
            Route::get('/forecast', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'forecast')->name('forecast');
            Route::get('/profit-comparison', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'profit-comparison')->name('profit-comparison');
            Route::get('/financial-summary', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'financial-summary')->name('financial-summary');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/reports', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'reports')->name('reports');
            Route::get('/settings', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'workspace'])->defaults('tab', 'settings')->name('settings');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'export'])->name('export');
            Route::get('/pdf', [\Modules\Grocery\Http\Controllers\CashFlowController::class, 'pdf'])->name('pdf');
        });

        Route::get('grocery', fn () => redirect()->route('grocery.dashboard.index'));

        Route::prefix('grocery/dashboard')->name('grocery.dashboard.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\ExecutiveDashboardController::class, 'workspace'])->defaults('tab', 'overview')->name('index');
            Route::get('/overview', [\Modules\Grocery\Http\Controllers\ExecutiveDashboardController::class, 'workspace'])->defaults('tab', 'overview')->name('overview');
            Route::get('/sales', [\Modules\Grocery\Http\Controllers\ExecutiveDashboardController::class, 'workspace'])->defaults('tab', 'sales')->name('sales');
            Route::get('/inventory', [\Modules\Grocery\Http\Controllers\ExecutiveDashboardController::class, 'workspace'])->defaults('tab', 'inventory')->name('inventory');
            Route::get('/finance', [\Modules\Grocery\Http\Controllers\ExecutiveDashboardController::class, 'workspace'])->defaults('tab', 'finance')->name('finance');
            Route::get('/alerts', [\Modules\Grocery\Http\Controllers\ExecutiveDashboardController::class, 'workspace'])->defaults('tab', 'alerts')->name('alerts');
            Route::get('/settings', [\Modules\Grocery\Http\Controllers\ExecutiveDashboardController::class, 'workspace'])->defaults('tab', 'settings')->name('settings');
            Route::get('/pdf', [\Modules\Grocery\Http\Controllers\ExecutiveDashboardController::class, 'pdf'])->name('pdf');
        });

        Route::prefix('grocery/reports/sales')->name('grocery.reports.sales.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'overview')->name('index');
            Route::get('/register', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'register')->name('register');
            Route::get('/periodic', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'periodic')->name('periodic');
            Route::get('/products', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'products')->name('products');
            Route::get('/categories', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'categories')->name('categories');
            Route::get('/customers', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'customers')->name('customers');
            Route::get('/locations', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'locations')->name('locations');
            Route::get('/payments', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'payments')->name('payments');
            Route::get('/returns-discounts', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'returns-discounts')->name('returns_discounts');
            Route::get('/profitability', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'index'])->defaults('tab', 'profitability')->name('profitability');
            Route::get('/preview', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'preview'])->name('preview');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'export'])->name('export');
            Route::get('/invoices/{invoiceId}', [\Modules\Grocery\Http\Controllers\SalesReportController::class, 'invoiceDetails'])->name('invoice_details');
        });

        Route::prefix('grocery/reports/purchases')->name('grocery.reports.purchases.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'overview')->name('index');
            Route::get('/register', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'register')->name('register');
            Route::get('/periodic', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'periodic')->name('periodic');
            Route::get('/products', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'products')->name('products');
            Route::get('/suppliers', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'suppliers')->name('suppliers');
            Route::get('/price-history', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'price-history')->name('price_history');
            Route::get('/landed-cost', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'landed-cost')->name('landed_cost');
            Route::get('/receiving', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'receiving')->name('receiving');
            Route::get('/payments', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'payments')->name('payments');
            Route::get('/returns-discounts', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'index'])->defaults('tab', 'returns-discounts')->name('returns_discounts');
            Route::get('/preview', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'preview'])->name('preview');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'export'])->name('export');
            Route::get('/invoices/{invoiceId}', [\Modules\Grocery\Http\Controllers\PurchaseReportController::class, 'purchaseDetails'])->name('invoice_details');
        });

        Route::prefix('grocery/reports/inventory')->name('grocery.reports.inventory.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'overview')->name('index');
            Route::get('/stock-position', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'stock-position')->name('stock_position');
            Route::get('/movements', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'movements')->name('movements');
            Route::get('/valuation', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'valuation')->name('valuation');
            Route::get('/aging', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'aging')->name('aging');
            Route::get('/turnover', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'turnover')->name('turnover');
            Route::get('/warehouses', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'warehouses')->name('warehouses');
            Route::get('/risks', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'risks')->name('risks');
            Route::get('/losses', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'losses')->name('losses');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'index'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/preview', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'preview'])->name('preview');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\InventoryReportController::class, 'export'])->name('export');
        });

        Route::prefix('grocery/reports/customers')->name('grocery.reports.customers.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'overview')->name('index');
            Route::get('/performance', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'performance')->name('performance');
            Route::get('/purchase-history', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'purchase-history')->name('purchase_history');
            Route::get('/groups', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'groups')->name('groups');
            Route::get('/credit', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'credit')->name('credit');
            Route::get('/receivables-aging', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'receivables-aging')->name('receivables_aging');
            Route::get('/collections', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'collections')->name('collections');
            Route::get('/advances', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'advances')->name('advances');
            Route::get('/retention', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'retention')->name('retention');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'index'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/preview', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'preview'])->name('preview');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\CustomerReportController::class, 'export'])->name('export');
        });

        Route::prefix('grocery/reports/suppliers')->name('grocery.reports.suppliers.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'overview')->name('index');
            Route::get('/performance', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'performance')->name('performance');
            Route::get('/purchase-history', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'purchase-history')->name('purchase_history');
            Route::get('/products-prices', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'products-prices')->name('products_prices');
            Route::get('/delivery', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'delivery')->name('delivery');
            Route::get('/payables-aging', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'payables-aging')->name('payables_aging');
            Route::get('/payments', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'payments')->name('payments');
            Route::get('/advances', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'advances')->name('advances');
            Route::get('/returns', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'returns')->name('returns');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'index'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/preview', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'preview'])->name('preview');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\SupplierReportController::class, 'export'])->name('export');
        });

        Route::prefix('grocery/reports/expenses')->name('grocery.reports.expenses.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\ExpenseReportController::class, 'index'])->name('index');
            Route::get('/preview', [\Modules\Grocery\Http\Controllers\ExpenseReportController::class, 'preview'])->name('preview');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\ExpenseReportController::class, 'export'])->name('export');
        });

        Route::prefix('grocery/reports/profitability')->name('grocery.reports.profitability.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'overview')->name('index');
            Route::get('/products', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'products')->name('products');
            Route::get('/categories-brands', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'categories-brands')->name('categories_brands');
            Route::get('/shops', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'shops')->name('shops');
            Route::get('/sales-channels', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'sales-channels')->name('sales_channels');
            Route::get('/customers', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'customers')->name('customers');
            Route::get('/cost-prices', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'cost-prices')->name('cost_prices');
            Route::get('/discounts-returns', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'discounts-returns')->name('discounts_returns');
            Route::get('/margin-alerts', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'margin-alerts')->name('margin_alerts');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'index'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/preview', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'preview'])->name('preview');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\ProfitabilityReportController::class, 'export'])->name('export');
        });

        Route::prefix('grocery/reports/stock-movements')->name('grocery.reports.stock_movements.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'overview')->name('index');
            Route::get('/register', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'register')->name('register');
            Route::get('/products', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'products')->name('products');
            Route::get('/warehouses', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'warehouses')->name('warehouses');
            Route::get('/in-out', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'in-out')->name('in_out');
            Route::get('/transfers', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'transfers')->name('transfers');
            Route::get('/adjustments', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'adjustments')->name('adjustments');
            Route::get('/losses', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'losses')->name('losses');
            Route::get('/batches-repacking', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'batches-repacking')->name('batches_repacking');
            Route::get('/reconciliation', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'index'])->defaults('tab', 'reconciliation')->name('reconciliation');
            Route::get('/preview', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'preview'])->name('preview');
            Route::get('/export', [\Modules\Grocery\Http\Controllers\StockMovementReportController::class, 'export'])->name('export');
        });

        Route::prefix('grocery/reports')->name('grocery.reports.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\ReportCenterController::class, 'index'])->name('center');
            Route::get('/builder/create', [\Modules\Grocery\Http\Controllers\ReportCenterController::class, 'builderCreate'])->name('builder.create');
            Route::get('/builder/export', [\Modules\Grocery\Http\Controllers\ReportCenterController::class, 'builderExport'])->name('builder.export');
            Route::get('/saved', [\Modules\Grocery\Http\Controllers\ReportCenterController::class, 'saved'])->name('saved');
            Route::get('/exports', [\Modules\Grocery\Http\Controllers\ReportCenterController::class, 'exports'])->name('exports');
        });

        Route::prefix('grocery/dashboard')->name('grocery.dashboard.')->group(function () {
            Route::get('/customize', [\Modules\Grocery\Http\Controllers\BusinessIntelligenceController::class, 'customize'])->name('customize');
            Route::get('/widgets', [\Modules\Grocery\Http\Controllers\BusinessIntelligenceController::class, 'widgets'])->name('widgets');
            Route::get('/comparison', [\Modules\Grocery\Http\Controllers\BusinessIntelligenceController::class, 'comparison'])->name('comparison');
            Route::get('/reporting-health', [\Modules\Grocery\Http\Controllers\BusinessIntelligenceController::class, 'reportingHealth'])->name('reporting_health');
        });

        Route::prefix('grocery/employees')->name('grocery.employees.')->group(function () {
            Route::get('/dashboard', [\Modules\Grocery\Http\Controllers\EmployeeController::class, 'dashboard'])->name('dashboard');
            Route::get('/', [\Modules\Grocery\Http\Controllers\EmployeeController::class, 'index'])->name('index');
            Route::get('/create', [\Modules\Grocery\Http\Controllers\EmployeeController::class, 'create'])->name('create');
            Route::post('/', [\Modules\Grocery\Http\Controllers\EmployeeController::class, 'store'])->name('store');
            Route::get('/activity', [\Modules\Grocery\Http\Controllers\EmployeeActivityController::class, 'activity'])->name('activity');
        });

        Route::get('/grocery/audit-logs', [\Modules\Grocery\Http\Controllers\EmployeeActivityController::class, 'auditLogs'])->name('grocery.audit_logs.index');

        Route::prefix('grocery/security')->name('grocery.security.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\SecurityCenterController::class, 'index'])->name('index');
            Route::get('/protection', [\Modules\Grocery\Http\Controllers\SecurityProtectionController::class, 'protection'])->name('protection');
            Route::get('/data-protection', [\Modules\Grocery\Http\Controllers\SecurityProtectionController::class, 'dataProtection'])->name('data_protection');
            Route::get('/security-events', [\Modules\Grocery\Http\Controllers\SecurityProtectionController::class, 'securityEvents'])->name('security_events');
            Route::get('/login-history', [\Modules\Grocery\Http\Controllers\SecurityCenterController::class, 'loginHistory'])->name('login_history');
            Route::get('/sessions', [\Modules\Grocery\Http\Controllers\SecurityCenterController::class, 'sessions'])->name('sessions');
            Route::post('/sessions/revoke-others', [\Modules\Grocery\Http\Controllers\SecurityCenterController::class, 'revokeOtherSessions'])->name('sessions.revoke_others');
            Route::post('/sessions/{sessionId}/revoke', [\Modules\Grocery\Http\Controllers\SecurityCenterController::class, 'revokeSession'])->name('sessions.revoke');
            Route::get('/settings', [\Modules\Grocery\Http\Controllers\SecurityCenterController::class, 'settings'])->name('settings');
            Route::post('/settings', [\Modules\Grocery\Http\Controllers\SecurityCenterController::class, 'updateSettings'])->name('settings.update');
        });

        Route::prefix('grocery/roles')->name('grocery.roles.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\RolePermissionController::class, 'index'])->name('index');
            Route::get('/create', [\Modules\Grocery\Http\Controllers\RolePermissionController::class, 'create'])->name('create');
            Route::post('/', [\Modules\Grocery\Http\Controllers\RolePermissionController::class, 'store'])->name('store');
        });

        Route::prefix('grocery/permissions')->name('grocery.permissions.')->group(function () {
            Route::get('/matrix', [\Modules\Grocery\Http\Controllers\RolePermissionController::class, 'matrix'])->name('matrix');
            Route::get('/access-review', [\Modules\Grocery\Http\Controllers\RolePermissionController::class, 'accessReview'])->name('access_review');
            Route::post('/access-review/evaluate', [\Modules\Grocery\Http\Controllers\RolePermissionController::class, 'evaluateAccess'])->name('access_review.evaluate');
        });

        Route::prefix('grocery/settings/backups')->name('grocery.settings.backups.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\BackupCenterController::class, 'index'])->name('index');
            Route::post('/', [\Modules\Grocery\Http\Controllers\BackupCenterController::class, 'store'])->name('store');
            Route::post('/schedules', [\Modules\Grocery\Http\Controllers\BackupCenterController::class, 'storeSchedule'])->name('schedules.store');
            Route::post('/schedules/{id}/toggle', [\Modules\Grocery\Http\Controllers\BackupCenterController::class, 'toggleSchedule'])->name('schedules.toggle');
            Route::post('/{publicRef}/verify', [\Modules\Grocery\Http\Controllers\BackupCenterController::class, 'verify'])->name('verify');
            Route::post('/{publicRef}/restore-verify', [\Modules\Grocery\Http\Controllers\BackupCenterController::class, 'restoreVerify'])->name('restore_verify');
            Route::get('/{publicRef}/download', [\Modules\Grocery\Http\Controllers\BackupCenterController::class, 'download'])->name('download');
            Route::delete('/{publicRef}', [\Modules\Grocery\Http\Controllers\BackupCenterController::class, 'destroy'])->name('destroy');
        });

        Route::prefix('grocery/settings')->name('grocery.settings.')->group(function () {
            Route::get('/', [\Modules\Grocery\Http\Controllers\SettingsCenterController::class, 'index'])->name('index');
            Route::get('/system', [\Modules\Grocery\Http\Controllers\SettingsCenterController::class, 'system'])->name('system');
            Route::get('/{category}', [\Modules\Grocery\Http\Controllers\SettingsCenterController::class, 'show'])->name('category');
            Route::put('/{category}', [\Modules\Grocery\Http\Controllers\SettingsCenterController::class, 'update'])->name('category.update');
            Route::post('/{category}/restore-defaults', [\Modules\Grocery\Http\Controllers\SettingsCenterController::class, 'restoreDefaults'])->name('category.restore');
        });
    });
});
