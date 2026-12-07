<?php

namespace Modules\SaaSAdmin\Providers;

use Illuminate\Support\ServiceProvider;

class SaaSAdminServiceProvider extends ServiceProvider
{
    protected string $name = 'SaaSAdmin';
    protected string $nameLower = 'saasadmin';

    public function boot(): void
    {
        $this->registerConfig();
        $this->loadMigrationsFrom(module_path($this->name, 'database/migrations'));
        $routesPath = module_path($this->name, 'routes/web.php');
        if (file_exists($routesPath)) {
            $this->loadRoutesFrom($routesPath);
        }
    }

    public function register(): void
    {
        //
    }

    protected function registerConfig(): void
    {
        $configPath = module_path($this->name, 'config/config.php');
        if (file_exists($configPath)) {
            $this->mergeConfigFrom($configPath, $this->nameLower);
        }
    }
}
