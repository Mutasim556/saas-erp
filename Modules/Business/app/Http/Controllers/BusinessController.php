<?php

namespace Modules\Business\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Actions\CreateBusinessAction;
use Modules\Business\Http\Requests\StoreBusinessRequest;
use Modules\Business\Http\Requests\UpdateBusinessRequest;
use Modules\Business\Models\Business;
use Modules\Business\Services\BusinessContextService;

class BusinessController extends Controller
{
    use AuthorizesRequests;
    public function index(Request $request, BusinessContextService $contextService): Response
    {
        $activeBusiness = $contextService->resolve($request);

        $businesses = $request->user()
            ->businesses()
            ->orderBy('businesses.name')
            ->get()
            ->map(fn (Business $b) => [
                'id' => $b->id,
                'name' => $b->name,
                'name_bn' => $b->name_bn,
                'slug' => $b->slug,
                'email' => $b->email,
                'phone' => $b->phone,
                'logo_url' => $b->logo ? Storage::disk('public')->url($b->logo) : null,
                'status' => $b->status->value,
                'role' => $b->pivot->role?->value ?? $b->pivot->role,
                'currency' => $b->currency,
                'timezone' => $b->timezone,
                'is_active_context' => $activeBusiness?->id === $b->id,
            ]);

        return Inertia::render('Business::Businesses/Index', [
            'businesses' => $businesses,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Business::Businesses/Create');
    }

    public function store(StoreBusinessRequest $request, CreateBusinessAction $action): RedirectResponse
    {
        $business = $action->execute($request->user(), $request->validated(), $request);

        return redirect()->route('business.show', $business)->with('success', 'Business created successfully.');
    }

    public function show(Request $request, Business $business): Response
    {
        $this->authorize('view', $business);

        $membership = $business->memberships()->where('user_id', $request->user()->id)->first();

        return Inertia::render('Business::Businesses/Show', [
            'business' => [
                'id' => $business->id,
                'name' => $business->name,
                'name_bn' => $business->name_bn,
                'slug' => $business->slug,
                'email' => $business->email,
                'phone' => $business->phone,
                'logo_url' => $business->logo ? Storage::disk('public')->url($business->logo) : null,
                'address' => $business->address,
                'division' => $business->division,
                'district' => $business->district,
                'postal_code' => $business->postal_code,
                'currency' => $business->currency,
                'timezone' => $business->timezone,
                'locale' => $business->locale,
                'trade_license_no' => $business->trade_license_no,
                'bin_number' => $business->bin_number,
                'tin_number' => $business->tin_number,
                'status' => $business->status->value,
                'role' => $membership?->role?->value,
                'can_edit' => $request->user()->can('update', $business),
            ],
        ]);
    }

    public function edit(Business $business): Response
    {
        $this->authorize('update', $business);

        return Inertia::render('Business::Businesses/Edit', [
            'business' => [
                'id' => $business->id,
                'name' => $business->name,
                'name_bn' => $business->name_bn,
                'email' => $business->email,
                'phone' => $business->phone,
                'logo_url' => $business->logo ? Storage::disk('public')->url($business->logo) : null,
                'address' => $business->address,
                'division' => $business->division,
                'district' => $business->district,
                'postal_code' => $business->postal_code,
                'currency' => $business->currency,
                'timezone' => $business->timezone,
                'locale' => $business->locale,
                'trade_license_no' => $business->trade_license_no,
                'bin_number' => $business->bin_number,
                'tin_number' => $business->tin_number,
            ],
        ]);
    }

    public function update(UpdateBusinessRequest $request, Business $business): RedirectResponse
    {
        $data = $request->safe()->except(['logo']);

        if ($request->hasFile('logo')) {
            if ($business->logo) {
                Storage::disk('public')->delete($business->logo);
            }
            $data['logo'] = $request->file('logo')->store("businesses/{$business->id}/logos", 'public');
        }

        $business->update($data);

        return redirect()->route('business.show', $business)->with('success', 'Business updated successfully.');
    }

    public function switch(Request $request, Business $business, BusinessContextService $contextService): RedirectResponse
    {
        $this->authorize('switch', $business);

        if (! $contextService->switchTo($request, $business)) {
            abort(403, 'Unauthorized business context.');
        }

        return redirect()->route('grocery.dashboard')->with('success', "Switched to {$business->name}.");
    }
}
