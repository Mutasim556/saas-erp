<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Grocery\Models\ExpenseCategory;
use Modules\Grocery\Models\ExpenseTemplate;
use Modules\Grocery\Services\ExpenseService;
use Tests\TestCase;

class DailyExpenseTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected int $businessId;
    protected ExpenseCategory $category;
    protected int $cashAccountId;
    protected ExpenseService $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->businessId = DB::table('businesses')->insertGetId([
            'name' => 'Test Daily Expense Biz',
            'slug' => 'test-daily-expense-biz-' . uniqid(),
            'created_by' => $this->user->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->service = app(ExpenseService::class);
        $this->service->seedDefaultCategories($this->businessId, $this->user->id);

        $this->category = ExpenseCategory::query()
            ->where('business_id', $this->businessId)
            ->firstOrFail();

        if (!Schema::hasTable('grocery_financial_accounts')) {
            Schema::create('grocery_financial_accounts', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id');
                $table->string('name');
                $table->string('account_type')->default('cash');
                $table->decimal('opening_balance', 15, 2)->default(0);
                $table->decimal('current_balance', 15, 2)->default(0);
                $table->string('status')->default('active');
                $table->timestamps();
            });
        }

        $this->cashAccountId = DB::table('grocery_financial_accounts')->insertGetId([
            'business_id' => $this->businessId,
            'name' => 'Main Cash',
            'account_type' => 'cash',
            'opening_balance' => 20000,
            'current_balance' => 20000,
            'status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_p1_quick_expense_posting(): void
    {
        $expense = $this->service->createExpense($this->businessId, $this->user->id, [
            'title' => 'Tea & Refreshments',
            'category_id' => $this->category->id,
            'expense_date' => now('Asia/Dhaka')->toDateString(),
            'action' => 'post',
            'lines' => [
                ['description' => 'Tea & Refreshments', 'quantity' => 1, 'unit_amount' => 350],
            ],
            'payments' => [
                ['account_id' => $this->cashAccountId, 'payment_method' => 'cash', 'amount' => 350],
            ],
        ]);

        $this->assertEquals(350.00, (float) $expense->total_amount);
        $this->assertEquals(350.00, (float) $expense->paid_amount);
        $this->assertEquals(0.00, (float) $expense->outstanding_amount);
        $this->assertEquals(19650.00, (float) DB::table('grocery_financial_accounts')->where('id', $this->cashAccountId)->value('current_balance'));
    }

    public function test_p2_unpaid_expense(): void
    {
        $expense = $this->service->createExpense($this->businessId, $this->user->id, [
            'title' => 'Unpaid Utility',
            'category_id' => $this->category->id,
            'expense_date' => now('Asia/Dhaka')->toDateString(),
            'action' => 'post',
            'lines' => [
                ['description' => 'Utility Bill', 'quantity' => 1, 'unit_amount' => 2500],
            ],
        ]);

        $this->assertEquals(2500.00, (float) $expense->outstanding_amount);
        $this->assertEquals(20000.00, (float) DB::table('grocery_financial_accounts')->where('id', $this->cashAccountId)->value('current_balance'));
    }

    public function test_p3_partial_payment_and_subsequent_settlement(): void
    {
        $expense = $this->service->createExpense($this->businessId, $this->user->id, [
            'title' => 'Equipment Repair',
            'category_id' => $this->category->id,
            'expense_date' => now('Asia/Dhaka')->toDateString(),
            'action' => 'post',
            'lines' => [
                ['description' => 'Repair', 'quantity' => 1, 'unit_amount' => 5000],
            ],
            'payments' => [
                ['account_id' => $this->cashAccountId, 'payment_method' => 'cash', 'amount' => 2000],
            ],
        ]);

        $this->assertEquals(3000.00, (float) $expense->outstanding_amount);

        $expense = $this->service->recordPayment($expense, $this->user->id, [
            'account_id' => $this->cashAccountId,
            'payment_method' => 'cash',
            'amount' => 1000,
        ]);

        $this->assertEquals(5000.00, (float) $expense->total_amount);
        $this->assertEquals(3000.00, (float) $expense->paid_amount);
        $this->assertEquals(2000.00, (float) $expense->outstanding_amount);
    }

    public function test_p6_template_creation_and_zero_financial_effect(): void
    {
        $template = ExpenseTemplate::create([
            'business_id' => $this->businessId,
            'name' => 'Monthly Shop Rent',
            'category_id' => $this->category->id,
            'suggested_amount' => 15000,
            'amount_type' => 'fixed',
            'is_active' => true,
            'created_by' => $this->user->id,
        ]);

        $this->assertDatabaseHas('grocery_expense_templates', ['id' => $template->id, 'name' => 'Monthly Shop Rent']);
        $this->assertEquals(20000.00, (float) DB::table('grocery_financial_accounts')->where('id', $this->cashAccountId)->value('current_balance'));
    }

    public function test_daily_register_and_templates_routes_render(): void
    {
        $this->withoutMiddleware()->actingAs($this->user)->withSession(['current_business_id' => $this->businessId]);

        $this->get('/grocery/expenses/daily-register')->assertOk();
        $this->get('/grocery/expenses/templates')->assertOk();
        $this->get('/grocery/expenses/daily-statement')->assertOk();
        $this->get('/grocery/expenses/reconciliation')->assertOk();
    }
}
