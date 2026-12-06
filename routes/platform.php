<?php

use App\Http\Controllers\Platform\PlatformAuthController;
use App\Http\Controllers\Platform\PlatformBusinessController;
use App\Http\Controllers\Platform\PlatformDashboardController;
use App\Http\Middleware\EnsurePlatformAdmin;
use Illuminate\Support\Facades\Route;

Route::prefix('admin')->name('platform.')->group(function () {
    Route::get('/login', [PlatformAuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [PlatformAuthController::class, 'login'])->name('login.attempt');

    Route::middleware(EnsurePlatformAdmin::class)->group(function () {
        Route::post('/logout', [PlatformAuthController::class, 'logout'])->name('logout');
        Route::get('/dashboard', [PlatformDashboardController::class, 'dashboard'])->name('dashboard');
        Route::get('/businesses', [PlatformBusinessController::class, 'index'])->name('businesses');
        Route::get('/businesses/export', [PlatformBusinessController::class, 'export'])->name('businesses.export');
        Route::get('/businesses/create', [PlatformBusinessController::class, 'create'])->name('businesses.create');
        Route::post('/businesses', [PlatformBusinessController::class, 'store'])->name('businesses.store');
        Route::put('/businesses/{id}', [PlatformBusinessController::class, 'update'])->name('businesses.update');
        Route::get('/businesses/lifecycle-history', [PlatformBusinessController::class, 'lifecycleHistory'])->name('businesses.lifecycle');
        Route::get('/businesses/lifecycle-history/export', [PlatformBusinessController::class, 'exportLifecycleHistory'])->name('businesses.lifecycle.export');
        Route::post('/businesses/{id}/status', [PlatformBusinessController::class, 'transitionStatus'])->name('businesses.status');
        Route::get('/administrators', [PlatformDashboardController::class, 'administrators'])->name('administrators');
        Route::post('/administrators', [PlatformDashboardController::class, 'storeAdministrator'])->name('administrators.store');
        Route::post('/administrators/{id}/toggle', [PlatformDashboardController::class, 'toggleAdministrator'])->name('administrators.toggle');
        Route::get('/activity', [PlatformDashboardController::class, 'activity'])->name('activity');
        Route::get('/settings', [PlatformDashboardController::class, 'settings'])->name('settings');
        Route::put('/settings', [PlatformDashboardController::class, 'updateSettings'])->name('settings.update');
    });
});
