<?php

namespace Modules\Business\Actions;

use App\Models\User;
use App\Support\PhoneNormalizer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\Business\Enums\BusinessRole;
use Modules\Business\Enums\BusinessStatus;
use Modules\Business\Enums\MembershipStatus;
use Modules\Business\Models\Business;
use Modules\Business\Models\BusinessUser;
use Modules\Business\Services\BusinessContextService;

class CreateBusinessAction
{
    public function __construct(
        private readonly BusinessContextService $contextService,
    ) {}

    /**
     * Atomically create a business, assign the authenticated user as owner, and set active context.
     *
     * @param  array<string, mixed>  $data
     */
    public function execute(User $user, array $data, ?Request $request = null): Business
    {
        $business = DB::transaction(function () use ($user, $data) {
            $slug = $this->generateUniqueSlug($data['name']);

            $business = Business::create([
                'name' => $data['name'],
                'name_bn' => $data['name_bn'] ?? null,
                'slug' => $slug,
                'email' => $data['email'] ?? null,
                'phone' => isset($data['phone']) ? PhoneNormalizer::normalize($data['phone']) : null,
                'address' => $data['address'] ?? null,
                'division' => $data['division'] ?? null,
                'district' => $data['district'] ?? null,
                'postal_code' => $data['postal_code'] ?? null,
                'country_code' => 'BD',
                'currency' => $data['currency'] ?? 'BDT',
                'timezone' => $data['timezone'] ?? 'Asia/Dhaka',
                'locale' => $data['locale'] ?? 'en',
                'trade_license_no' => $data['trade_license_no'] ?? null,
                'bin_number' => $data['bin_number'] ?? null,
                'tin_number' => $data['tin_number'] ?? null,
                'status' => BusinessStatus::Active,
                'created_by' => $user->id,
            ]);

            BusinessUser::create([
                'business_id' => $business->id,
                'user_id' => $user->id,
                'role' => BusinessRole::Owner,
                'status' => MembershipStatus::Active,
                'joined_at' => now(),
            ]);

            return $business;
        });

        if ($request) {
            $this->contextService->switchTo($request, $business);
        }

        return $business;
    }

    private function generateUniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'business';
        $slug = $base;
        $counter = 1;

        while (Business::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }
}
