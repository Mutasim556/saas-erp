<?php

namespace Modules\Grocery\Tests\Feature;

use Modules\Core\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Database\Schema\Blueprint;
use Modules\Grocery\Models\Expense;
use Modules\Grocery\Models\ExpenseCategory;
use Modules\Grocery\Services\ExpenseService;
use Tests\TestCase;

class ExpenseTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected int $businessId;
    protected ExpenseCategory $category;
    protected int $cashAccountId;
    protected int $bankAccountId;
    protected ExpenseService $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->businessId = DB::table('businesses')->insertGetId([
            'name' => 'Test Grocery Expense Biz',
            'slug' => 'test-grocery-expense-biz-' . uniqid(),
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
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        $this->cashAccountId = DB::table('grocery_financial_accounts')->insertGetId([
            'business_id' => $this->businessId,
            'name' => 'Main Cash',
            'account_type' => 'cash',
            'opening_balance' => 50000,
            'current_balance' => 50000,
            'status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->bankAccountId = DB::table('grocery_financial_accounts')->insertGetId([
            'business_id' => $this->businessId,
            'name' => 'BRAC Bank',
            'account_type' => 'bank',
            'opening_balance' => 100000,
            'current_balance' => 100000,
            'status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_x1_paid_expense_reduces_cash_balance(): void
    {
        $expense = $this->service->createExpense($this->businessId, $this->user->id, [
            'title' => 'Electricity Bill',
            'category_id' => $this->category->id,
            'expense_date' => now('Asia/Dhaka')->toDateString(),
            'action' => 'post',
            'lines' => [
                ['description' => 'DESCO Monthly Bill', 'quantity' => 1, 'unit_amount' => 4500],
            ],
            'payments' => [
                ['account_id' => $this->cashAccountId, 'payment_method' => 'cash', 'amount' => 4500],
            ],
        ]);

        $this->assertEquals('posted', $expense->status);
        $this->assertEquals('paid', $expense->payment_status);
        $this->assertEquals(4500.00, (float) $expense->total_amount);
        $this->assertEquals(4500.00, (float) $expense->paid_amount);
        $this->assertEquals(0.00, (float) $expense->outstanding_amount);

        $cashBalance = (float) DB::table('grocery_financial_accounts')->where('id', $this->cashAccountId)->value('current_balance');
        $this->assertEquals(45500.00, $cashBalance);
    }

    public function test_x2_unpaid_expense_creates_payable_without_account_outflow(): void
    {
        $expense = $this->service->createExpense($this->businessId, $this->user->id, [
            'title' => 'Shop Rent',
            'category_id' => $this->category->id,
            'expense_date' => now('Asia/Dhaka')->toDateString(),
            'action' => 'post',
            'lines' => [
                ['description' => 'Monthly Rent', 'quantity' => 1, 'unit_amount' => 15000],
            ],
        ]);

        $this->assertEquals('posted', $expense->status);
        $this->assertEquals('unpaid', $expense->payment_status);
        $this->assertEquals(15000.00, (float) $expense->outstanding_amount);

        $cashBalance = (float) DB::table('grocery_financial_accounts')->where('id', $this->cashAccountId)->value('current_balance');
        $this->assertEquals(50000.00, $cashBalance);
    }

    public function test_x3_partial_mixed_payment_and_later_settlement(): void
    {
        $expense = $this->service->createExpense($this->businessId, $this->user->id, [
            'title' => 'Equipment Maintenance',
            'category_id' => $this->category->id,
            'expense_date' => now('Asia/Dhaka')->toDateString(),
            'action' => 'post',
            'lines' => [
                ['description' => 'Repair & Parts', 'quantity' => 1, 'unit_amount' => 10000],
            ],
            'payments' => [
                ['account_id' => $this->cashAccountId, 'payment_method' => 'cash', 'amount' => 4000],
                ['account_id' => $this->bankAccountId, 'payment_method' => 'bank', 'amount' => 3000],
            ],
        ]);

        $this->assertEquals('partially_paid', $expense->payment_status);
        $this->assertEquals(7000.00, (float) $expense->paid_amount);
        $this->assertEquals(3000.00, (float) $expense->outstanding_amount);

        // Settle remaining 3000
        $expense = $this->service->recordPayment($expense, $this->user->id, [
            'account_id' => $this->cashAccountId,
            'payment_method' => 'cash',
            'amount' => 3000,
        ]);

        $this->assertEquals('paid', $expense->payment_status);
        $this->assertEquals(10000.00, (float) $expense->paid_amount);
        $this->assertEquals(0.00, (float) $expense->outstanding_amount);

        $cashBalance = (float) DB::table('grocery_financial_accounts')->where('id', $this->cashAccountId)->value('current_balance');
        $bankBalance = (float) DB::table('grocery_financial_accounts')->where('id', $this->bankAccountId)->value('current_balance');
        $this->assertEquals(43000.00, $cashBalance);
        $this->assertEquals(97000.00, $bankBalance);
    }

    public function test_x7_draft_expense_does_not_affect_account_balances(): void
    {
        $expense = $this->service->createExpense($this->businessId, $this->user->id, [
            'title' => 'Draft Expense',
            'category_id' => $this->category->id,
            'expense_date' => now('Asia/Dhaka')->toDateString(),
            'action' => 'draft',
            'lines' => [
                ['description' => 'Draft Item', 'quantity' => 1, 'unit_amount' => 5000],
            ],
            'payments' => [
                ['account_id' => $this->cashAccountId, 'payment_method' => 'cash', 'amount' => 5000],
            ],
        ]);

        $this->assertEquals('draft', $expense->status);
        $cashBalance = (float) DB::table('grocery_financial_accounts')->where('id', $this->cashAccountId)->value('current_balance');
        $this->assertEquals(50000.00, $cashBalance);
    }

    public function test_x8_reversal_restores_account_balance(): void
    {
        $expense = $this->service->createExpense($this->businessId, $this->user->id, [
            'title' => 'Reversible Expense',
            'category_id' => $this->category->id,
            'expense_date' => now('Asia/Dhaka')->toDateString(),
            'action' => 'post',
            'lines' => [
                ['description' => 'Mistaken Entry', 'quantity' => 1, 'unit_amount' => 2500],
            ],
            'payments' => [
                ['account_id' => $this->cashAccountId, 'payment_method' => 'cash', 'amount' => 2500],
            ],
        ]);

        $this->assertEquals(47500.00, (float) DB::table('grocery_financial_accounts')->where('id', $this->cashAccountId)->value('current_balance'));

        $reversed = $this->service->reverse($expense, $this->user->id, 'Entered in error');
        $this->assertEquals('reversed', $reversed->status);
        $this->assertEquals(50000.00, (float) DB::table('grocery_financial_accounts')->where('id', $this->cashAccountId)->value('current_balance'));
    }

    public function test_expense_routes_render_successfully(): void
    {
        $this->withoutMiddleware()->actingAs($this->user)->withSession(['current_business_id' => $this->businessId]);

        $this->get('/grocery/expenses')->assertOk();
        $this->get('/grocery/expenses/create')->assertOk();
        $this->get('/grocery/expenses/categories')->assertOk();
        $this->get('/grocery/expenses/reports')->assertOk();
    }
}
