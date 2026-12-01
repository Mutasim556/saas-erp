<?php

namespace Modules\Grocery\Providers;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Modules\Grocery\Contracts\PricingCostProvider;
use Modules\Grocery\Models\Barcode;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerCollection;
use Modules\Grocery\Models\CustomerCreditPolicy;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\CustomerOpeningBalance;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductAttribute;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\UnitConversion;
use Modules\Grocery\Policies\BarcodePolicy;
use Modules\Grocery\Policies\BrandPolicy;
use Modules\Grocery\Policies\CategoryPolicy;
use Modules\Grocery\Policies\CustomerCollectionPolicy;
use Modules\Grocery\Policies\CustomerCreditPolicyPolicy;
use Modules\Grocery\Policies\CustomerGroupPolicy;
use Modules\Grocery\Policies\CustomerOpeningBalancePolicy;
use Modules\Grocery\Policies\CustomerPolicy;
use Modules\Grocery\Policies\ProductAttributePolicy;
use Modules\Grocery\Policies\ProductPolicy;
use Modules\Grocery\Policies\ProductVariantPolicy;
use Modules\Grocery\Policies\UnitConversionPolicy;
use Modules\Grocery\Policies\UnitPolicy;
use Modules\Grocery\Services\UnavailablePricingCostProvider;
use Nwidart\Modules\Traits\PathNamespace;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

class GroceryServiceProvider extends ServiceProvider
{
    use PathNamespace;

    protected string $name = 'Grocery';

    protected string $nameLower = 'grocery';

    /**
     * Boot the application events.
     */
    public function boot(): void
    {
        Gate::policy(Category::class, CategoryPolicy::class);
        Gate::policy(Customer::class, CustomerPolicy::class);
        Gate::policy(CustomerCollection::class, CustomerCollectionPolicy::class);
        Gate::policy(CustomerCreditPolicy::class, CustomerCreditPolicyPolicy::class);
        Gate::policy(CustomerGroup::class, CustomerGroupPolicy::class);
        Gate::policy(CustomerOpeningBalance::class, CustomerOpeningBalancePolicy::class);
        Gate::policy(Brand::class, BrandPolicy::class);
        Gate::policy(Unit::class, UnitPolicy::class);
        Gate::policy(UnitConversion::class, UnitConversionPolicy::class);
        Gate::policy(Product::class, ProductPolicy::class);
        Gate::policy(ProductAttribute::class, ProductAttributePolicy::class);
        Gate::policy(ProductVariant::class, ProductVariantPolicy::class);
        Gate::policy(Barcode::class, BarcodePolicy::class);

        $this->registerCommands();
        $this->registerCommandSchedules();
        $this->registerTranslations();
        $this->registerConfig();
        $this->registerViews();
        $this->loadMigrationsFrom(module_path($this->name, 'database/migrations'));
    }

    /**
     * Register the service provider.
     */
    public function register(): void
    {
        $this->app->bind(PricingCostProvider::class, UnavailablePricingCostProvider::class);
        $this->app->register(EventServiceProvider::class);
        $this->app->register(RouteServiceProvider::class);
    }

    /**
     * Register commands in the format of Command::class
     */
    protected function registerCommands(): void
    {
        // $this->commands([]);
    }

    /**
     * Register command Schedules.
     */
    protected function registerCommandSchedules(): void
    {
        // $this->app->booted(function () {
        //     $schedule = $this->app->make(Schedule::class);
        //     $schedule->command('inspire')->hourly();
        // });
    }

    /**
     * Register translations.
     */
    public function registerTranslations(): void
    {
        $langPath = resource_path('lang/modules/'.$this->nameLower);

        if (is_dir($langPath)) {
            $this->loadTranslationsFrom($langPath, $this->nameLower);
            $this->loadJsonTranslationsFrom($langPath);
        } else {
            $this->loadTranslationsFrom(module_path($this->name, 'lang'), $this->nameLower);
            $this->loadJsonTranslationsFrom(module_path($this->name, 'lang'));
        }
    }

    /**
     * Register config.
     */
    protected function registerConfig(): void
    {
        $relativeConfigPath = config('modules.paths.generator.config.path');
        $configPath = module_path($this->name, $relativeConfigPath);

        if (is_dir($configPath)) {
            $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($configPath));

            foreach ($iterator as $file) {
                if ($file->isFile() && $file->getExtension() === 'php') {
                    $relativePath = str_replace($configPath . DIRECTORY_SEPARATOR, '', $file->getPathname());
                    $configKey = $this->nameLower . '.' . str_replace([DIRECTORY_SEPARATOR, '.php'], ['.', ''], $relativePath);
                    $key = ($relativePath === 'config.php') ? $this->nameLower : $configKey;

                    $this->publishes([$file->getPathname() => config_path($relativePath)], 'config');
                    $this->mergeConfigFrom($file->getPathname(), $key);
                }
            }
        }
    }

    /**
     * Register views.
     */
    public function registerViews(): void
    {
        $viewPath = resource_path('views/modules/'.$this->nameLower);
        $sourcePath = module_path($this->name, 'resources/views');

        $this->publishes([$sourcePath => $viewPath], ['views', $this->nameLower.'-module-views']);

        $this->loadViewsFrom(array_merge($this->getPublishableViewPaths(), [$sourcePath]), $this->nameLower);

        $componentNamespace = $this->module_namespace($this->name, $this->app_path(config('modules.paths.generator.component-class.path')));
        Blade::componentNamespace($componentNamespace, $this->nameLower);
    }

    /**
     * Get the services provided by the provider.
     */
    public function provides(): array
    {
        return [];
    }

    private function getPublishableViewPaths(): array
    {
        $paths = [];
        foreach (config('view.paths') as $path) {
            if (is_dir($path.'/modules/'.$this->nameLower)) {
                $paths[] = $path.'/modules/'.$this->nameLower;
            }
        }

        return $paths;
    }
}
