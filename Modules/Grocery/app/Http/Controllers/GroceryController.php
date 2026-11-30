<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class GroceryController extends Controller
{
    /**
     * Display the Grocery module welcome page.
     */
    public function index(): Response
    {
        return Inertia::render('Grocery::Dashboard/Index', [
            'module' => [
                'name' => config('grocery.name', 'Grocery'),
                'identifier' => config('grocery.identifier', 'grocery'),
                'version' => config('grocery.version', '1.0.0'),
                'description' => config('grocery.description', 'Grocery inventory and retail management.'),
                'currency' => config('grocery.defaults.currency', 'BDT'),
                'timezone' => config('grocery.defaults.timezone', 'Asia/Dhaka'),
                'supportedLocales' => config('grocery.defaults.supported_locales', ['en', 'bn']),
            ],
        ]);
    }
}
