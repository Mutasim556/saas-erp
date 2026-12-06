<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ExpenseReportTest extends TestCase
{
    use RefreshDatabase;

    private function createAuthenticatedUserWithBusiness(): array
    {
        $user = User::factory()->create();

        $businessId = DB::table('businesses')->insertGetId([
            'name' => 'Sumit Mart Test',
            'slug' => 'sumit-mart-test-' . uniqid(),
            'currency' => 'BDT',
            'timezone' => 'Asia/Dhaka',
            'created_by' => $user->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('business_users')->insert([
            'business_id' => $businessId,
            'user_id' => $user->id,
            'role' => 'owner',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->actingAs($user);
        session(['current_business_id' => $businessId]);

        return [$user, $businessId];
    }

    public function test_expense_report_tabs_render_and_return_ok(): void
    {
        [, $businessId] = $this->createAuthenticatedUserWithBusiness();

        $catId = DB::table('grocery_expense_categories')->insertGetId([
            'business_id' => $businessId,
            'code' => 'UTIL',
            'name' => 'Utilities',
            'classification' => 'operating',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $expenseId = DB::table('grocery_expenses')->insertGetId([
            'business_id' => $businessId,
            'expense_ref' => 'EXP-TEST-001',
            'title' => 'Electricity Bill',
            'expense_date' => now()->toDateString(),
            'status' => 'posted',
            'payment_status' => 'partial',
            'subtotal' => 5000,
            'discount_amount' => 0,
            'tax_amount' => 0,
            'total_amount' => 5000,
            'paid_amount' => 3000,
            'outstanding_amount' => 2000,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('grocery_expense_lines')->insert([
            'expense_id' => $expenseId,
            'business_id' => $businessId,
            'category_id' => $catId,
            'description' => 'Monthly electricity',
            'quantity' => 1,
            'unit_amount' => 5000,
            'line_total' => 5000,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('grocery_expense_payments')->insert([
            'expense_id' => $expenseId,
            'business_id' => $businessId,
            'payment_ref' => 'EPAY-001',
            'payment_date' => now()->toDateString(),
            'payment_method' => 'cash',
            'amount' => 3000,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $tabs = [
            'overview',
            'register',
            'categories',
            'trends',
            'shops',
            'payments',
            'outstanding',
            'approvals',
            'efficiency',
            'reconciliation',
        ];

        foreach ($tabs as $tab) {
            $response = $this->get('/grocery/reports/expenses?tab=' . $tab);
            $response->assertStatus(200);
        }
    }

    public function test_expense_report_preview_and_export_work(): void
    {
        $this->createAuthenticatedUserWithBusiness();

        $this->get('/grocery/reports/expenses/preview')->assertStatus(200);
        $this->get('/grocery/reports/expenses/export')->assertStatus(200);
    }
}
