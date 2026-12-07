<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use Nwidart\Modules\Facades\Module;
use Tests\TestCase;

class SaaSAdminModuleBootTest extends TestCase
{
    public function test_saas_admin_module_is_enabled_and_config_loads(): void
    {
        $module = Module::find('SaaSAdmin');

        $this->assertNotNull($module);
        $this->assertTrue($module->isEnabled());
        $this->assertEquals('SaaSAdmin', config('saasadmin.name'));
        $this->assertTrue((bool) config('saasadmin.protected_platform_module'));
    }

    public function test_admin_login_route_is_accessible(): void
    {
        $this->get('/admin/login')->assertOk();
    }
}
