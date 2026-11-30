<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Database\Seeders\GroceryUnitConversionSeeder;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\UnitType;
use Modules\Grocery\Http\Requests\UnitConversion\StoreUnitConversionRequest;
use Modules\Grocery\Http\Requests\UnitConversion\UpdateUnitConversionRequest;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\UnitConversion;
use Modules\Grocery\Services\UnitConversionService;

class UnitConversionController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected UnitConversionService $conversionService
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', UnitConversion::class);

        $businessId = $this->businessContext->resolve(request())->id;
        $search = trim((string) $request->query('search', ''));
        $unitType = (string) $request->query('unit_type', '');
        $status = (string) $request->query('status', '');
        $conversionType = (string) $request->query('conversion_type', '');

        $query = UnitConversion::query()
            ->forBusiness($businessId)
            ->with(['fromUnit', 'toUnit'])
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->whereHas('fromUnit', fn ($u) => $u->where('name', 'like', "%{$search}%")->orWhere('short_name', 'like', "%{$search}%"))
                    ->orWhereHas('toUnit', fn ($u) => $u->where('name', 'like', "%{$search}%")->orWhere('short_name', 'like', "%{$search}%"))
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if ($unitType !== '' && $unitType !== 'all') {
            $query->whereHas('fromUnit', fn ($u) => $u->where('unit_type', $unitType));
        }

        if ($conversionType !== '' && $conversionType !== 'all') {
            $query->where('conversion_type', $conversionType);
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        } else {
            $query->where('status', '!=', CategoryStatus::Archived->value);
        }

        $conversions = $query->paginate(20)->withQueryString();

        $all = UnitConversion::query()->forBusiness($businessId);
        $stats = [
            'total' => (clone $all)->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'active' => (clone $all)->where('status', CategoryStatus::Active->value)->count(),
            'inactive' => (clone $all)->where('status', CategoryStatus::Inactive->value)->count(),
            'groups' => Unit::query()->forBusiness($businessId)->active()->distinct('unit_type')->count('unit_type'),
        ];

        $units = Unit::query()
            ->forBusiness($businessId)
            ->active()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'name_bn', 'short_name', 'unit_type']);

        return Inertia::render('Grocery::UnitConversions/Index', [
            'conversions' => $conversions,
            'stats' => $stats,
            'units' => $units,
            'unitTypes' => UnitType::options(),
            'filters' => [
                'search' => $search,
                'unit_type' => $unitType ?: 'all',
                'status' => $status ?: 'all',
                'conversion_type' => $conversionType ?: 'all',
            ],
            'can' => [
                'create' => Gate::allows('create', UnitConversion::class),
                'update' => Gate::allows('create', UnitConversion::class),
                'delete' => Gate::allows('create', UnitConversion::class),
            ],
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', UnitConversion::class);

        $businessId = $this->businessContext->resolve(request())->id;
        $units = Unit::query()
            ->forBusiness($businessId)
            ->active()
            ->whereIn('unit_type', UnitConversionService::COMPATIBLE_TYPES)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'name_bn', 'short_name', 'unit_type']);

        return Inertia::render('Grocery::UnitConversions/Create', [
            'units' => $units,
            'unitTypes' => UnitType::options(),
        ]);
    }

    public function store(StoreUnitConversionRequest $request): RedirectResponse
    {
        $businessId = $this->businessContext->resolve(request())->id;
        $data = $request->validated();

        $fromUnit = Unit::query()->forBusiness($businessId)->find($data['from_unit_id']);
        $toUnit = Unit::query()->forBusiness($businessId)->find($data['to_unit_id']);

        if (! $fromUnit || ! $toUnit) {
            return back()->withErrors(['from_unit_id' => 'Selected units must belong to your active business.'])->withInput();
        }

        if (! $this->conversionService->areUnitsCompatible($fromUnit, $toUnit)) {
            return back()->withErrors(['to_unit_id' => 'Selected units are not compatible for standard/custom conversion.'])->withInput();
        }

        $numerator = (string) $data['numerator'];
        $denominator = (string) ($data['denominator'] ?? '1');

        return DB::transaction(function () use ($businessId, $fromUnit, $toUnit, $numerator, $denominator, $data, $request) {
            $duplicate = UnitConversion::query()
                ->forBusiness($businessId)
                ->where('from_unit_id', $fromUnit->id)
                ->where('to_unit_id', $toUnit->id)
                ->lockForUpdate()
                ->exists();

            if ($duplicate) {
                return back()->withErrors(['to_unit_id' => 'A conversion between these units already exists.'])->withInput();
            }

            $reverse = UnitConversion::query()
                ->forBusiness($businessId)
                ->where('from_unit_id', $toUnit->id)
                ->where('to_unit_id', $fromUnit->id)
                ->lockForUpdate()
                ->exists();

            if ($reverse) {
                return back()->withErrors(['to_unit_id' => 'A reverse conversion already exists; reverse conversions are handled automatically.'])->withInput();
            }

            UnitConversion::create([
                'business_id' => $businessId,
                'from_unit_id' => $fromUnit->id,
                'to_unit_id' => $toUnit->id,
                'numerator' => $numerator,
                'denominator' => $denominator,
                'conversion_type' => 'custom',
                'is_system_defined' => false,
                'description' => $data['description'] ?? null,
                'status' => $data['status'] ?? CategoryStatus::Active->value,
                'created_by' => $request->user()?->id,
                'updated_by' => $request->user()?->id,
            ]);

            return redirect()
                ->route('grocery.unit-conversions.index')
                ->with('success', "Conversion {$fromUnit->short_name} -> {$toUnit->short_name} created.");
        });
    }

    public function show(Request $request, UnitConversion $unitConversion): Response
    {
        Gate::authorize('view', $unitConversion);
        $unitConversion->load(['fromUnit', 'toUnit']);

        return Inertia::render('Grocery::UnitConversions/Show', [
            'conversion' => $unitConversion,
            'can' => [
                'update' => $request->user()?->can('update', $unitConversion) ?? false,
            ],
        ]);
    }

    public function edit(UnitConversion $unitConversion): Response|RedirectResponse
    {
        Gate::authorize('update', $unitConversion);

        if ($unitConversion->is_system_defined) {
            return redirect()
                ->route('grocery.unit-conversions.index')
                ->with('error', 'System-defined standard conversions cannot be edited.');
        }

        $unitConversion->load(['fromUnit', 'toUnit']);

        return Inertia::render('Grocery::UnitConversions/Edit', [
            'conversion' => $unitConversion,
        ]);
    }

    public function update(UpdateUnitConversionRequest $request, UnitConversion $unitConversion): RedirectResponse
    {
        if ($unitConversion->is_system_defined) {
            return redirect()
                ->route('grocery.unit-conversions.index')
                ->with('error', 'System-defined standard conversions cannot be modified.');
        }

        $data = $request->validated();

        $unitConversion->update([
            'numerator' => (string) $data['numerator'],
            'denominator' => (string) ($data['denominator'] ?? '1'),
            'description' => $data['description'] ?? null,
            'status' => $data['status'] ?? $unitConversion->status->value,
            'updated_by' => $request->user()?->id,
        ]);

        return redirect()
            ->route('grocery.unit-conversions.index')
            ->with('success', 'Unit conversion updated.');
    }

    public function updateStatus(Request $request, UnitConversion $unitConversion): RedirectResponse
    {
        Gate::authorize('update', $unitConversion);

        $validated = $request->validate([
            'status' => ['required', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
        ]);

        $unitConversion->update([
            'status' => $validated['status'],
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', 'Conversion status updated.');
    }

    public function importTemplate(Request $request, GroceryUnitConversionSeeder $seeder): RedirectResponse
    {
        Gate::authorize('create', UnitConversion::class);

        $summary = $seeder->importForBusiness($this->businessContext->resolve(request())->id, $request->user()?->id);

        if ($summary['created'] > 0) {
            $message = "Imported {$summary['created']} standard conversions.";
        } elseif ($summary['existing'] > 0) {
            $message = 'All available standard conversions are already imported.';
        } else {
            $message = 'No standard conversions could be imported. Please import Bangladesh Measurement Units first.';
        }

        return back()->with('success', $message);
    }

    public function calculate(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', UnitConversion::class);

        $validated = $request->validate([
            'from_unit_id' => ['required', 'integer'],
            'to_unit_id' => ['required', 'integer'],
            'quantity' => ['required', 'string', 'max:40'],
        ]);

        try {
            $result = $this->conversionService->convert(
                $this->businessContext->resolve(request())->id,
                (int) $validated['from_unit_id'],
                (int) $validated['to_unit_id'],
                (string) $validated['quantity']
            );

            return response()->json([
                'ok' => true,
                'result' => [
                    'input_quantity' => $result['input_quantity'],
                    'converted_quantity' => $result['converted_quantity'],
                    'factor' => $result['factor'],
                    'numerator' => $result['numerator'],
                    'denominator' => $result['denominator'],
                    'is_rounded' => $result['is_rounded'],
                    'path' => $result['path'],
                    'from_symbol' => $result['from_unit']->short_name,
                    'to_symbol' => $result['to_unit']->short_name,
                ],
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'ok' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
