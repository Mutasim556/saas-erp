<?php

use Illuminate\Support\Facades\Route;
use Modules\Grocery\Http\Controllers\BrandController;
use Modules\Grocery\Http\Controllers\CategoryController;
use Modules\Grocery\Http\Controllers\GroceryController;
use Modules\Grocery\Http\Controllers\ProductController;
use Modules\Grocery\Http\Controllers\SubcategoryController;
use Modules\Grocery\Http\Controllers\UnitController;
use Modules\Grocery\Http\Controllers\UnitConversionController;

Route::middleware(['auth', 'verified', 'business.active'])->group(function () {
    Route::get('/grocery', [GroceryController::class, 'index'])->name('grocery.dashboard');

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
        Route::get('/', [ProductController::class, 'index'])->name('index');
        Route::get('/create', [ProductController::class, 'create'])->name('create');
        Route::post('/', [ProductController::class, 'store'])->name('store');
        Route::get('/{product}', [ProductController::class, 'show'])->name('show');
        Route::get('/{product}/edit', [ProductController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{product}', [ProductController::class, 'update'])->name('update');
        Route::patch('/{product}/status', [ProductController::class, 'updateStatus'])->name('status');
        Route::patch('/{product}/archive', [ProductController::class, 'archive'])->name('archive');
        Route::patch('/{product}/restore', [ProductController::class, 'restore'])->name('restore');
    });
});
