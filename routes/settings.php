<?php

use App\Http\Controllers\Settings\AppearanceController;
use App\Http\Controllers\Settings\DateTimeController;
use App\Http\Controllers\Settings\LocalizationController;
use App\Http\Controllers\Settings\PasswordController;
use App\Http\Controllers\Settings\ProfileController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware('auth')->group(function () {
    Route::redirect('settings', 'settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::get('settings/password', [PasswordController::class, 'edit'])->name('password.edit');
    Route::put('settings/password', [PasswordController::class, 'update'])->name('password.update');

    Route::get('settings/appearance', function () {
        return Inertia::render('settings/appearance');
    })->name('appearance');
    Route::patch('settings/appearance', [AppearanceController::class, 'update'])->name('appearance.update');

    Route::get('settings/date-time', [DateTimeController::class, 'edit'])->name('date-time');
    Route::patch('settings/date-time', [DateTimeController::class, 'update'])->name('date-time.update');

    Route::get('settings/localization', [LocalizationController::class, 'edit'])->name('localization');
    Route::put('settings/localization', [LocalizationController::class, 'update'])->name('localization.update');
    Route::post('localization/switch', [LocalizationController::class, 'switchLocale'])->name('localization.switch');
});
