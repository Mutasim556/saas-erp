<?php

namespace Modules\SaaSAdmin\Tests\Feature;

use App\Models\PlatformAdmin;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SecurityNotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_normal_request_generates_no_security_notifications(): void
    {
        $this->get('/')->assertStatus(200);
        $this->assertEquals(0, DB::table('platform_security_notifications')->count());
    }

    public function test_sensitive_file_probe_creates_single_notification_for_repeated_requests(): void
    {
        Storage::fake('local');
        Mail::fake();

        PlatformAdmin::create([
            'reference' => 'ADM-NTF001',
            'name' => 'Security Admin',
            'email' => 'sec@platform.test',
            'password' => Hash::make('SecretPass123!'),
            'role' => 'platform_admin',
            'status' => 'active',
        ]);

        $user = User::factory()->create([
            'name' => 'Grocery Cashier',
            'email' => 'cashier@grocery.test',
        ]);

        // Repeat 3 times within the 5-minute window
        $this->actingAs($user, 'web')->get('/.env')->assertStatus(404);
        $this->actingAs($user, 'web')->get('/.env')->assertStatus(404);
        $this->actingAs($user, 'web')->get('/.env')->assertStatus(404);

        $this->assertEquals(1, DB::table('platform_security_incidents')->count());
        $this->assertEquals(1, DB::table('platform_security_notifications')->count());

        $notification = DB::table('platform_security_notifications')->first();
        $payload = json_decode((string) $notification->payload, true);
        $this->assertEquals('Grocery Cashier', $payload['actor_name'] ?? null);
        $this->assertTrue((bool) ($payload['actor_authenticated'] ?? false));
    }
}
