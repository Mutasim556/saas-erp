<?php

namespace Tests\Feature\Security;

use Tests\TestCase;

class SensitiveFileProtectionTest extends TestCase
{
    public function test_sensitive_system_files_return_404_without_exposing_secrets(): void
    {
        $paths = [
            '/.env',
            '/.env.example',
            '/config/database.php',
            '/composer.json',
            '/composer.lock',
            '/package.json',
            '/.git/config',
            '/storage/logs/laravel.log',
            '/Modules/',
            '/database/',
            '/AGENTS.md',
            '/ERP_HANDOVER.md',
            '/artisan',
        ];

        foreach ($paths as $path) {
            $response = $this->get($path);
            $response->assertStatus(404);
            $response->assertHeader('X-Content-Type-Options', 'nosniff');
            $this->assertStringNotContainsString('APP_KEY=', $response->getContent());
            $this->assertStringNotContainsString('DB_PASSWORD=', $response->getContent());

            $head = $this->head($path);
            $head->assertStatus(404);
        }
    }

    public function test_normal_public_routes_remain_accessible(): void
    {
        $this->get('/admin/login')->assertStatus(200);
    }
}
