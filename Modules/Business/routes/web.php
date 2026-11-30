<?php

use Illuminate\Support\Facades\Route;
use Modules\Business\Http\Controllers\BusinessController;
use Modules\Business\Http\Controllers\BusinessOnboardingController;
use Modules\Business\Http\Controllers\ShopController;
use Modules\Business\Http\Controllers\WarehouseController;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/onboarding/business', [BusinessOnboardingController::class, 'index'])->name('business.onboarding');
    Route::post('/onboarding/business', [BusinessOnboardingController::class, 'store'])->name('business.onboarding.store');

    Route::get('/businesses', [BusinessController::class, 'index'])->name('business.index');
    Route::get('/businesses/create', [BusinessController::class, 'create'])->name('business.create');
    Route::post('/businesses', [BusinessController::class, 'store'])->name('business.store');

    Route::middleware(['business.active', 'business.context.verify'])->prefix('businesses/shops')->name('business.shops.')->group(function () {
        Route::get('/', [ShopController::class, 'index'])->name('index');
        Route::get('/create', [ShopController::class, 'create'])->name('create');
        Route::post('/', [ShopController::class, 'store'])->name('store');
        Route::get('/{shop}', [ShopController::class, 'show'])->name('show');
        Route::get('/{shop}/edit', [ShopController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch', 'post'], '/{shop}', [ShopController::class, 'update'])->name('update');
        Route::patch('/{shop}/status', [ShopController::class, 'updateStatus'])->name('status');
        Route::post('/{shop}/primary', [ShopController::class, 'setPrimary'])->name('primary');
        Route::post('/{shop}/switch', [ShopController::class, 'switch'])->name('switch');
    });

    Route::middleware(['business.active', 'business.context.verify'])->prefix('businesses/warehouses')->name('business.warehouses.')->group(function () {
        Route::get('/', [WarehouseController::class, 'index'])->name('index');
        Route::get('/create', [WarehouseController::class, 'create'])->name('create');
        Route::post('/', [WarehouseController::class, 'store'])->name('store');
        Route::get('/{warehouse}', [WarehouseController::class, 'show'])->name('show');
        Route::get('/{warehouse}/edit', [WarehouseController::class, 'edit'])->name('edit');
        Route::match(['put', 'patch'], '/{warehouse}', [WarehouseController::class, 'update'])->name('update');
        Route::patch('/{warehouse}/status', [WarehouseController::class, 'updateStatus'])->name('status');
        Route::post('/{warehouse}/default', [WarehouseController::class, 'setDefault'])->name('default');
    });

    Route::get('/businesses/{business}', [BusinessController::class, 'show'])->name('business.show');
    Route::get('/businesses/{business}/edit', [BusinessController::class, 'edit'])->name('business.edit');
    Route::match(['put', 'patch', 'post'], '/businesses/{business}', [BusinessController::class, 'update'])->name('business.update');
    Route::post('/businesses/{business}/switch', [BusinessController::class, 'switch'])->name('business.switch');
});
