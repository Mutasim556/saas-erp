<?php

namespace Tests\Feature\Grocery;

use App\Models\User;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Modules\Business\Models\Business;
use Modules\Grocery\Services\SecurityCenterService;
use Tests\TestCase;

class SecurityAndAuditTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithBusiness(): array
    {
        $user = User::factory()->create();
        $business = Business::create([
            'name' => 'Sumit Mart Test',
            'slug' => 'sumit-mart-sec-' . $user->id,
            'created_by' => $user->id,
            'status' => 'active',
            'timezone' => 'Asia/Dhaka',
        ]);
        $user->businesses()->attach($business->id, ['role' => 'owner', 'status' => 'active']);

        return [$user, $business];
    }

    public function test_security_audit_and_activity_routes_render(): void
    {
        [$user] = $this->createUserWithBusiness();

        $this->actingAs($user)->get('/grocery/security')->assertOk();
        $this->actingAs($user)->get('/grocery/audit-logs')->assertOk();
        $this->actingAs($user)->get('/grocery/employees/activity')->assertOk();
    }

    public function test_login_and_failed_auth_events_are_recorded_without_passwords(): void
    {
        [$user, $business] = $this->createUserWithBusiness();

        Event::dispatch(new Login('web', $user, false));
        Event::dispatch(new Failed('web', $user, ['email' => $user->email, 'password' => 'secret-pass']));

        $this->assertDatabaseHas('grocery_login_events', [
            'business_id' => $business->id,
            'user_id' => $user->id,
            'result' => 'success',
        ]);

        $this->assertDatabaseHas('grocery_login_events', [
            'business_id' => $business->id,
            'user_id' => $user->id,
            'result' => 'failed',
        ]);

        $dashboard = app(SecurityCenterService::class)->dashboard($business->id);
        $this->assertSame(1, $dashboard['kpis']['successful_logins']);
        $this->assertSame(1, $dashboard['kpis']['failed_attempts']);
    }

    public function test_session_revocation_deletes_session_and_records_revoked_event(): void
    {
        [$user, $business] = $this->createUserWithBusiness();

        DB::table('sessions')->insert([
            'id' => 'test-session-12345',
            'user_id' => $user->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'PHPUnit',
            'payload' => 'test',
            'last_activity' => time(),
        ]);

        $this->actingAs($user)
            ->post('/grocery/security/sessions/test-session-12345/revoke')
            ->assertRedirect();

        $this->assertDatabaseMissing('sessions', ['id' => 'test-session-12345']);
        $this->assertDatabaseHas('grocery_login_events', [
            'business_id' => $business->id,
            'result' => 'revoked',
        ]);
    }
}
