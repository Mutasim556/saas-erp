<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Actions\Unit\CreateUnitAction;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Enums\UnitType;
use Modules\Grocery\Http\Requests\Unit\StoreUnitRequest;
use Modules\Grocery\Http\Requests\Unit\UpdateUnitRequest;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Support\BangladeshUnitTemplates;

class UnitController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Unit::class);

        $businessId = $this->businessContext->resolve(request())->id;
        $search = trim((string) $request->query('search', ''));
        $unitType = (string) $request->query('unit_type', '');
        $status = (string) $request->query('status', '');

        $query = Unit::query()
            ->forBusiness($businessId)
            ->orderBy('sort_order')
            ->orderBy('name');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('short_name', 'like', "%{$search}%")
                    ->orWhere('short_name_bn', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
            });
        }

        if ($unitType !== '' && $unitType !== 'all') {
            $query->ofType($unitType);
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        } else {
            $query->where('status', '!=', CategoryStatus::Archived->value);
        }

        $units = $query->paginate(24)->withQueryString();

        $allUnits = Unit::query()->forBusiness($businessId);
        $stats = [
            'total' => (clone $allUnits)->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'active' => (clone $allUnits)->where('status', CategoryStatus::Active->value)->count(),
            'decimal_enabled' => (clone $allUnits)->where('allow_decimal', true)->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'base_units' => (clone $allUnits)->where('is_base_unit', true)->where('status', '!=', CategoryStatus::Archived->value)->count(),
            'archived' => (clone $allUnits)->where('status', CategoryStatus::Archived->value)->count(),
        ];

        return Inertia::render('Grocery::Units/Index', [
            'units' => $units,
            'stats' => $stats,
            'unitTypes' => UnitType::options(),
            'filters' => [
                'search' => $search,
                'unit_type' => $unitType ?: 'all',
                'status' => $status ?: 'all',
            ],
            'can' => [
                'create' => Gate::allows('create', Unit::class),
                'update' => Gate::allows('create', Unit::class),
                'delete' => Gate::allows('create', Unit::class),
            ],
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', Unit::class);

        return Inertia::render('Grocery::Units/Create', [
            'unitTypes' => UnitType::options(),
        ]);
    }

    public function store(StoreUnitRequest $request, CreateUnitAction $action): RedirectResponse
    {
        $unit = $action->execute(
            $this->businessContext->resolve(request())->id,
            $request->validated(),
            $request->user()?->id
        );

        return redirect()
            ->route('grocery.units.index')
            ->with('success', "Unit \"{$unit->name}\" created successfully.");
    }

    public function show(Request $request, Unit $unit): Response
    {
        Gate::authorize('view', $unit);

        return Inertia::render('Grocery::Units/Show', [
            'unit' => $unit,
            'unitTypes' => UnitType::options(),
            'can' => [
                'update' => $request->user()?->can('update', $unit) ?? false,
                'delete' => $request->user()?->can('delete', $unit) ?? false,
            ],
        ]);
    }

    public function edit(Unit $unit): Response
    {
        Gate::authorize('update', $unit);

        return Inertia::render('Grocery::Units/Edit', [
            'unit' => $unit,
            'unitTypes' => UnitType::options(),
        ]);
    }

    public function update(UpdateUnitRequest $request, Unit $unit): RedirectResponse
    {
        $data = $request->validated();
        $allowDecimal = (bool) ($data['allow_decimal'] ?? false);
        $decimalPrecision = $allowDecimal
            ? max(0, min(4, (int) ($data['decimal_precision'] ?? 2)))
            : 0;

        $unit->update([
            'name' => trim((string) $data['name']),
            'name_bn' => isset($data['name_bn']) && $data['name_bn'] !== '' ? trim((string) $data['name_bn']) : null,
            'short_name' => trim((string) $data['short_name']),
            'short_name_bn' => isset($data['short_name_bn']) && $data['short_name_bn'] !== '' ? trim((string) $data['short_name_bn']) : null,
            'code' => ! empty($data['code']) ? strtoupper(trim((string) $data['code'])) : $unit->code,
            'unit_type' => $data['unit_type'],
            'allow_decimal' => $allowDecimal,
            'decimal_precision' => $decimalPrecision,
            'is_base_unit' => (bool) ($data['is_base_unit'] ?? false),
            'description' => isset($data['description']) && $data['description'] !== '' ? trim((string) $data['description']) : null,
            'color' => $data['color'] ?? $unit->color,
            'status' => $data['status'] ?? $unit->status->value,
            'sort_order' => (int) ($data['sort_order'] ?? $unit->sort_order),
            'updated_by' => $request->user()?->id,
        ]);

        return redirect()
            ->route('grocery.units.index')
            ->with('success', "Unit \"{$unit->name}\" updated successfully.");
    }

    public function updateStatus(Request $request, Unit $unit): RedirectResponse
    {
        Gate::authorize('update', $unit);

        $validated = $request->validate([
            'status' => ['required', Rule::in([CategoryStatus::Active->value, CategoryStatus::Inactive->value])],
        ]);

        $unit->update([
            'status' => $validated['status'],
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Unit \"{$unit->name}\" status updated.");
    }

    public function archive(Request $request, Unit $unit): RedirectResponse
    {
        Gate::authorize('update', $unit);

        $unit->update([
            'status' => CategoryStatus::Archived->value,
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Unit \"{$unit->name}\" archived.");
    }

    public function restore(Request $request, Unit $unit): RedirectResponse
    {
        Gate::authorize('update', $unit);

        $unit->update([
            'status' => CategoryStatus::Active->value,
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', "Unit \"{$unit->name}\" restored.");
    }

    public function importTemplates(Request $request, CreateUnitAction $action): RedirectResponse
    {
        Gate::authorize('create', Unit::class);

        $businessId = $this->businessContext->resolve(request())->id;
        $created = 0;

        foreach (BangladeshUnitTemplates::all() as $template) {
            $exists = Unit::withTrashed()
                ->where('business_id', $businessId)
                ->where('short_name', $template['short_name'])
                ->exists();

            if (! $exists) {
                $action->execute($businessId, $template, $request->user()?->id);
                $created++;
            }
        }

        $message = $created > 0
            ? "Imported {$created} Bangladesh grocery unit templates."
            : 'All Bangladesh grocery unit templates are already imported.';

        return back()->with('success', $message);
    }
}
