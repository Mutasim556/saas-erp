<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Modules\Grocery\Models\Expense;
use Modules\Grocery\Models\ExpenseCategory;
use Modules\Grocery\Models\Shop;
use Modules\Grocery\Models\Warehouse;
use Modules\Grocery\Services\ExpenseService;

class ExpenseController extends Controller
{
    public function __construct(
        protected ExpenseService $expenseService
    ) {}

    protected function resolveBusinessId(Request $request): int
    {
        $user = Auth::user();
        $businessId = $user?->current_business_id
            ?? session('current_business_id')
            ?? DB::table('businesses')->where('created_by', $user?->id)->value('id')
            ?? DB::table('businesses')->value('id');

        abort_if(!$businessId, 403, 'No active business selected.');

        return (int) $businessId;
    }

    public function index(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);
        $this->expenseService->seedDefaultCategories($businessId, Auth::id());

        $query = Expense::query()
            ->where('business_id', $businessId)
            ->with(['category', 'shop', 'warehouse', 'payments'])
            ->latest('expense_date')
            ->latest('id');

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('expense_no', 'like', "%{$search}%")
                    ->orWhere('title', 'like', "%{$search}%")
                    ->orWhere('payee_name', 'like', "%{$search}%");
            });
        }

        if ($request->filled('status') && $request->input('status') !== 'all') {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('payment_status') && $request->input('payment_status') !== 'all') {
            $query->where('payment_status', $request->input('payment_status'));
        }

        if ($request->filled('category_id') && $request->input('category_id') !== 'all') {
            $query->where('category_id', (int) $request->input('category_id'));
        }

        $expenses = $query->paginate((int) $request->input('per_page', 15))->withQueryString();

        $postedQuery = Expense::query()
            ->where('business_id', $businessId)
            ->where('status', 'posted');

        $totalExpense = (float) (clone $postedQuery)->sum('total_amount');
        $totalPaid = (float) (clone $postedQuery)->sum('paid_amount');
        $totalDue = (float) (clone $postedQuery)->sum('outstanding_amount');
        $pendingApprovalCount = Expense::query()
            ->where('business_id', $businessId)
            ->where('status', 'submitted')
            ->count();
        $draftCount = Expense::query()
            ->where('business_id', $businessId)
            ->where('status', 'draft')
            ->count();
        $thisMonthTotal = (float) (clone $postedQuery)
            ->whereBetween('expense_date', [now()->startOfMonth()->toDateString(), now()->endOfMonth()->toDateString()])
            ->sum('total_amount');

        // Category breakdown for chart
        $categoryBreakdown = Expense::query()
            ->where('grocery_expenses.business_id', $businessId)
            ->where('grocery_expenses.status', 'posted')
            ->join('grocery_expense_lines', 'grocery_expenses.id', '=', 'grocery_expense_lines.expense_id')
            ->join('grocery_expense_categories', 'grocery_expense_lines.category_id', '=', 'grocery_expense_categories.id')
            ->selectRaw('grocery_expense_categories.name as name, COALESCE(SUM(grocery_expense_lines.line_total), 0) as total')
            ->groupBy('grocery_expense_categories.id', 'grocery_expense_categories.name')
            ->orderByDesc('total')
            ->limit(6)
            ->get();

        // Monthly trend (last 6 months)
        $monthlyTrend = Expense::query()
            ->where('business_id', $businessId)
            ->where('status', 'posted')
            ->where('expense_date', '>=', now()->subMonths(5)->startOfMonth()->toDateString())
            ->selectRaw("SUBSTR(expense_date, 1, 7) as month, COALESCE(SUM(total_amount), 0) as total, COALESCE(SUM(paid_amount), 0) as paid")
            ->groupBy('month')
            ->orderBy('month')
            ->get();

        $categories = ExpenseCategory::query()
            ->where('business_id', $businessId)
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'code']);

        $accounts = DB::table('grocery_financial_accounts')
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->orderBy('name')
            ->get(['id', 'name', 'account_type', 'current_balance']);

        return Inertia::render('Grocery::Expenses/Index', [
            'expenses' => $expenses,
            'kpis' => [
                'totalExpense' => $totalExpense,
                'totalPaid' => $totalPaid,
                'totalDue' => $totalDue,
                'pendingApprovalCount' => $pendingApprovalCount,
                'draftCount' => $draftCount,
                'thisMonthTotal' => $thisMonthTotal,
            ],
            'categoryBreakdown' => $categoryBreakdown,
            'monthlyTrend' => $monthlyTrend,
            'categories' => $categories,
            'accounts' => $accounts,
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'status' => (string) $request->input('status', 'all'),
                'payment_status' => (string) $request->input('payment_status', 'all'),
                'category_id' => (string) $request->input('category_id', 'all'),
            ],
        ]);
    }

    public function create(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);
        $this->expenseService->seedDefaultCategories($businessId, Auth::id());

        $categories = ExpenseCategory::query()
            ->where('business_id', $businessId)
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'code']);

        $shops = DB::table('shops')
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->orderBy('name')
            ->get(['id', 'name']);

        $warehouses = DB::table('warehouses')
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name']);

        $accounts = DB::table('grocery_financial_accounts')
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->orderBy('name')
            ->get(['id', 'name', 'account_type', 'current_balance']);

        return Inertia::render('Grocery::Expenses/Create', [
            'categories' => $categories,
            'shops' => $shops,
            'warehouses' => $warehouses,
            'accounts' => $accounts,
            'today' => now('Asia/Dhaka')->toDateString(),
        ]);
    }

    public function store(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'category_id' => 'required|integer|exists:grocery_expense_categories,id',
            'expense_date' => 'required|date',
            'due_date' => 'nullable|date',
            'shop_id' => 'nullable|integer',
            'warehouse_id' => 'nullable|integer',
            'payee_name' => 'nullable|string|max:255',
            'payee_phone' => 'nullable|string|max:50',
            'reference_no' => 'nullable|string|max:120',
            'notes' => 'nullable|string',
            'action' => 'nullable|in:draft,submit,post',
            'lines' => 'required|array|min:1',
            'lines.*.description' => 'required|string|max:255',
            'lines.*.quantity' => 'nullable|numeric|min:0.01',
            'lines.*.unit_amount' => 'required|numeric|min:0.01',
            'lines.*.tax_amount' => 'nullable|numeric|min:0',
            'payments' => 'nullable|array',
            'payments.*.account_id' => 'required_with:payments|integer',
            'payments.*.payment_method' => 'nullable|string|max:50',
            'payments.*.amount' => 'required_with:payments|numeric|min:0.01',
            'payments.*.reference_no' => 'nullable|string|max:120',
            'payments.*.notes' => 'nullable|string',
        ]);

        $expense = $this->expenseService->createExpense($businessId, (int) Auth::id(), $validated);

        return redirect()
            ->route('grocery.expenses.index')
            ->with('success', "Expense {$expense->expense_no} saved successfully.");
    }

    public function approve(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $expense = Expense::query()->where('business_id', $businessId)->findOrFail($id);

        $this->expenseService->approve($expense, (int) Auth::id());

        return back()->with('success', "Expense {$expense->expense_no} approved.");
    }

    public function post(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $expense = Expense::query()->where('business_id', $businessId)->findOrFail($id);

        $this->expenseService->post($expense, (int) Auth::id());

        return back()->with('success', "Expense {$expense->expense_no} posted.");
    }

    public function pay(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $expense = Expense::query()->where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'account_id' => 'required|integer',
            'payment_method' => 'required|string|max:50',
            'amount' => 'required|numeric|min:0.01',
            'payment_date' => 'nullable|date',
            'reference_no' => 'nullable|string|max:120',
            'notes' => 'nullable|string',
        ]);

        $this->expenseService->recordPayment($expense, (int) Auth::id(), $validated);

        return back()->with('success', "Payment recorded for {$expense->expense_no}.");
    }

    public function reverse(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $expense = Expense::query()->where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'reason' => 'required|string|max:500',
        ]);

        $this->expenseService->reverse($expense, (int) Auth::id(), $validated['reason']);

        return back()->with('success', "Expense {$expense->expense_no} reversed.");
    }

    public function categories(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);
        $this->expenseService->seedDefaultCategories($businessId, Auth::id());

        $query = ExpenseCategory::query()
            ->where('business_id', $businessId)
            ->with('parent:id,name')
            ->withCount('children');

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
            });
        }

        if ($request->filled('classification') && $request->input('classification') !== 'all') {
            $query->where('classification', $request->input('classification'));
        }

        if ($request->filled('status') && $request->input('status') !== 'all') {
            $query->where('is_active', $request->input('status') === 'active');
        }

        if ($request->filled('requires_approval') && $request->input('requires_approval') !== 'all') {
            $query->where('requires_approval', $request->input('requires_approval') === 'yes');
        }

        if ($request->filled('requires_attachment') && $request->input('requires_attachment') !== 'all') {
            $query->where('requires_attachment', $request->input('requires_attachment') === 'yes');
        }

        if ($request->filled('parent_id') && $request->input('parent_id') !== 'all') {
            if ($request->input('parent_id') === 'root') {
                $query->whereNull('parent_id');
            } elseif ($request->input('parent_id') === 'sub') {
                $query->whereNotNull('parent_id');
            } else {
                $query->where('parent_id', (int) $request->input('parent_id'));
            }
        }

        $categories = $query
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get()
            ->map(function ($cat) {
                $cat->expenses_count = DB::table('grocery_expense_lines')
                    ->where('category_id', $cat->id)
                    ->distinct('expense_id')
                    ->count('expense_id');
                $cat->posted_total = (float) DB::table('grocery_expense_lines')
                    ->join('grocery_expenses', 'grocery_expense_lines.expense_id', '=', 'grocery_expenses.id')
                    ->where('grocery_expense_lines.category_id', $cat->id)
                    ->where('grocery_expenses.status', 'posted')
                    ->sum('grocery_expense_lines.line_total');
                return $cat;
            });

        if ($request->input('export') === 'csv') {
            $headers = [
                'Content-Type' => 'text/csv',
                'Content-Disposition' => 'attachment; filename="expense-categories.csv"',
            ];
            return response()->stream(function () use ($categories) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['Code', 'Name', 'Bangla Name', 'Parent', 'Classification', 'Approval Required', 'Docs Required', 'Status', 'Linked Expenses', 'Posted Total (BDT)']);
                foreach ($categories as $c) {
                    fputcsv($out, [
                        $c->code,
                        $c->name,
                        $c->name_bn,
                        $c->parent?->name ?? 'Main Category',
                        $c->classification,
                        $c->requires_approval ? 'Yes' : 'No',
                        $c->requires_attachment ? 'Yes' : 'No',
                        $c->is_active ? 'Active' : 'Inactive',
                        $c->expenses_count,
                        $c->posted_total,
                    ]);
                }
                fclose($out);
            }, 200, $headers);
        }

        $allCategories = ExpenseCategory::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name', 'name_bn', 'code', 'parent_id', 'classification', 'is_active', 'requires_approval']);

        $kpis = [
            'totalCategories' => $allCategories->count(),
            'activeCategories' => $allCategories->where('is_active', true)->count(),
            'subcategoriesCount' => $allCategories->whereNotNull('parent_id')->count(),
            'approvalRequiredCount' => $allCategories->where('requires_approval', true)->count(),
            'inactiveCategories' => $allCategories->where('is_active', false)->count(),
            'postedTotal' => (float) DB::table('grocery_expense_lines')
                ->join('grocery_expenses', 'grocery_expense_lines.expense_id', '=', 'grocery_expenses.id')
                ->where('grocery_expenses.business_id', $businessId)
                ->where('grocery_expenses.status', 'posted')
                ->sum('grocery_expense_lines.line_total'),
        ];

        return Inertia::render('Grocery::Expenses/Categories', [
            'categories' => $categories,
            'parentOptions' => $allCategories->whereNull('parent_id')->values(),
            'kpis' => $kpis,
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'classification' => (string) $request->input('classification', 'all'),
                'status' => (string) $request->input('status', 'all'),
                'requires_approval' => (string) $request->input('requires_approval', 'all'),
                'requires_attachment' => (string) $request->input('requires_attachment', 'all'),
                'parent_id' => (string) $request->input('parent_id', 'all'),
            ],
        ]);
    }

    public function storeCategory(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);

        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'name_bn' => 'nullable|string|max:150',
            'code' => 'nullable|string|max:50',
            'parent_id' => 'nullable|integer|exists:grocery_expense_categories,id',
            'classification' => 'required|in:operating,administrative,selling_distribution,warehouse,employee,financial,other',
            'icon' => 'nullable|string|max:50',
            'color' => 'nullable|string|max:30',
            'description' => 'nullable|string|max:500',
            'requires_approval' => 'boolean',
            'requires_attachment' => 'boolean',
            'sort_order' => 'nullable|integer|min:0',
            'is_active' => 'boolean',
        ]);

        $code = strtoupper(trim((string) ($validated['code'] ?? '')));
        if ($code === '') {
            $code = strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $validated['name']), 0, 8)) ?: 'CAT';
        }

        if (ExpenseCategory::where('business_id', $businessId)->where('code', $code)->exists()) {
            $code .= '-' . random_int(10, 99);
        }

        ExpenseCategory::create([
            'business_id' => $businessId,
            'parent_id' => $validated['parent_id'] ?? null,
            'name' => $validated['name'],
            'name_bn' => $validated['name_bn'] ?? null,
            'code' => $code,
            'classification' => $validated['classification'],
            'icon' => $validated['icon'] ?? 'FolderTree',
            'color' => $validated['color'] ?? 'indigo',
            'description' => $validated['description'] ?? null,
            'requires_approval' => (bool) ($validated['requires_approval'] ?? false),
            'requires_attachment' => (bool) ($validated['requires_attachment'] ?? false),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'created_by' => Auth::id(),
        ]);

        return back()->with('success', 'Expense category created.');
    }

    public function updateCategory(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $category = ExpenseCategory::query()->where('business_id', $businessId)->findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'name_bn' => 'nullable|string|max:150',
            'code' => 'required|string|max:50',
            'parent_id' => 'nullable|integer|exists:grocery_expense_categories,id',
            'classification' => 'required|in:operating,administrative,selling_distribution,warehouse,employee,financial,other',
            'icon' => 'nullable|string|max:50',
            'color' => 'nullable|string|max:30',
            'description' => 'nullable|string|max:500',
            'requires_approval' => 'boolean',
            'requires_attachment' => 'boolean',
            'sort_order' => 'nullable|integer|min:0',
            'is_active' => 'boolean',
        ]);

        $parentId = $validated['parent_id'] ?? null;
        if ($parentId === $category->id) {
            return back()->withErrors(['parent_id' => 'A category cannot be its own parent.']);
        }

        $code = strtoupper(trim($validated['code']));
        if (ExpenseCategory::where('business_id', $businessId)->where('code', $code)->where('id', '!=', $category->id)->exists()) {
            return back()->withErrors(['code' => 'Category code already exists for this business.']);
        }

        $category->update([
            'parent_id' => $parentId,
            'name' => $validated['name'],
            'name_bn' => $validated['name_bn'] ?? null,
            'code' => $code,
            'classification' => $validated['classification'],
            'icon' => $validated['icon'] ?? $category->icon,
            'color' => $validated['color'] ?? $category->color,
            'description' => $validated['description'] ?? null,
            'requires_approval' => (bool) ($validated['requires_approval'] ?? false),
            'requires_attachment' => (bool) ($validated['requires_attachment'] ?? false),
            'sort_order' => (int) ($validated['sort_order'] ?? $category->sort_order),
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return back()->with('success', 'Expense category updated.');
    }

    public function toggleCategoryStatus(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $category = ExpenseCategory::query()->where('business_id', $businessId)->findOrFail($id);

        $category->update(['is_active' => !$category->is_active]);

        return back()->with('success', $category->is_active ? 'Category activated.' : 'Category deactivated.');
    }

    public function destroyCategory(Request $request, int $id)
    {
        $businessId = $this->resolveBusinessId($request);
        $category = ExpenseCategory::query()->where('business_id', $businessId)->findOrFail($id);

        $hasLines = DB::table('grocery_expense_lines')->where('category_id', $category->id)->exists();
        $hasChildren = $category->children()->exists();

        if ($hasLines || $hasChildren) {
            return back()->withErrors([
                'category' => 'Cannot delete a category that has linked expenses or subcategories. Deactivate it instead.',
            ]);
        }

        $category->delete();

        return back()->with('success', 'Expense category deleted.');
    }

    public function reports(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);

        $from = $request->input('from', now('Asia/Dhaka')->startOfMonth()->toDateString());
        $to = $request->input('to', now('Asia/Dhaka')->endOfMonth()->toDateString());

        $baseQuery = Expense::query()
            ->where('business_id', $businessId)
            ->where('status', 'posted')
            ->whereBetween('expense_date', [$from, $to]);

        if ($request->input('export') === 'csv') {
            $rows = (clone $baseQuery)->with('category')->orderBy('expense_date')->get();
            $headers = [
                'Content-Type' => 'text/csv',
                'Content-Disposition' => 'attachment; filename="expense-report.csv"',
            ];
            return response()->stream(function () use ($rows) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['Expense No', 'Date', 'Title', 'Category', 'Payee', 'Total (BDT)', 'Paid (BDT)', 'Due (BDT)', 'Payment Status']);
                foreach ($rows as $r) {
                    fputcsv($out, [
                        $r->expense_no,
                        $r->expense_date?->format('Y-m-d'),
                        $r->title,
                        $r->category?->name,
                        $r->payee_name,
                        $r->total_amount,
                        $r->paid_amount,
                        $r->due_amount,
                        $r->payment_status,
                    ]);
                }
                fclose($out);
            }, 200, $headers);
        }

        $summary = [
            'totalExpense' => (float) (clone $baseQuery)->sum('total_amount'),
            'totalPaid' => (float) (clone $baseQuery)->sum('paid_amount'),
            'totalDue' => (float) (clone $baseQuery)->sum('outstanding_amount'),
            'expenseCount' => (clone $baseQuery)->count(),
            'paidCount' => (clone $baseQuery)->where('payment_status', 'paid')->count(),
            'unpaidOrPartialCount' => (clone $baseQuery)->whereIn('payment_status', ['unpaid', 'partially_paid'])->count(),
        ];

        $byCategory = Expense::query()
            ->where('grocery_expenses.business_id', $businessId)
            ->where('grocery_expenses.status', 'posted')
            ->whereBetween('grocery_expenses.expense_date', [$from, $to])
            ->join('grocery_expense_lines', 'grocery_expenses.id', '=', 'grocery_expense_lines.expense_id')
            ->join('grocery_expense_categories', 'grocery_expense_lines.category_id', '=', 'grocery_expense_categories.id')
            ->selectRaw("grocery_expense_categories.name as category_name, 'operating' as expense_type, COUNT(DISTINCT grocery_expenses.id) as count, COALESCE(SUM(grocery_expense_lines.line_total), 0) as total_amount, COALESCE(SUM(grocery_expenses.paid_amount), 0) as paid_amount, COALESCE(SUM(grocery_expenses.outstanding_amount), 0) as due_amount")
            ->groupBy('grocery_expense_categories.id', 'grocery_expense_categories.name')
            ->orderByDesc('total_amount')
            ->get();

        return Inertia::render('Grocery::Expenses/Reports', [
            'summary' => $summary,
            'byCategory' => $byCategory,
            'filters' => [
                'from' => $from,
                'to' => $to,
            ],
        ]);
    }
}
