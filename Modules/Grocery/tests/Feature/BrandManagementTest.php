<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Actions\CreateBusinessAction;
use Modules\Grocery\Actions\CreateBrandAction;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Brand;
use Tests\TestCase;

class BrandManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_brand_routes(): void
    {
        $this->get(route('grocery.brands.index'))->assertRedirect(route('login'));
        $this->get(route('grocery.brands.create'))->assertRedirect(route('login'));
    }

    public function test_owner_can_create_brand_with_auto_code_and_bangla_name(): void
    {
        $owner = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id])
            ->post(route('grocery.brands.store'), [
                'name' => 'Radhuni',
                'name_bn' => 'রাঁধুনী',
                'manufacturer' => 'Square Food & Beverage',
                'country_code' => 'BD',
                'website' => 'https://example.com',
                'color' => 'red',
            ])
            ->assertRedirect();

        $brand = Brand::forBusiness($biz)->firstOrFail();
        $this->assertSame('BRD-0001', $brand->code);
        $this->assertSame('radhuni', $brand->slug);
        $this->assertSame('BD', $brand->country_code);
    }

    public function test_invalid_website_and_color_are_rejected(): void
    {
        $owner = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id])
            ->post(route('grocery.brands.store'), [
                'name' => 'Bad Brand',
                'website' => 'javascript:alert(1)',
                'color' => 'neon',
            ])
            ->assertSessionHasErrors(['website', 'color']);
    }

    public function test_brand_status_switch_and_cross_business_isolation(): void
    {
        $ownerA = User::factory()->create();
        $ownerB = User::factory()->create();

        $bizA = app(CreateBusinessAction::class)->execute($ownerA, ['name' => 'Biz A']);
        $bizB = app(CreateBusinessAction::class)->execute($ownerB, ['name' => 'Biz B']);

        $brandA = app(CreateBrandAction::class)->execute($ownerA, $bizA, ['name' => 'PRAN']);

        $this->actingAs($ownerA)
            ->withSession(['active_business_id' => $bizA->id])
            ->patch(route('grocery.brands.status', $brandA), ['status' => CategoryStatus::Inactive->value])
            ->assertRedirect();

        $this->assertSame(CategoryStatus::Inactive, $brandA->fresh()->status);

        // Cross-business access denied
        $this->actingAs($ownerB)
            ->withSession(['active_business_id' => $bizB->id])
            ->get(route('grocery.brands.show', $brandA))
            ->assertForbidden();
    }

    public function test_owner_can_import_bangladesh_brand_templates_without_duplicates(): void
    {
        $owner = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id])
            ->post(route('grocery.brands.import-template'))
            ->assertRedirect();

        $this->assertSame(21, Brand::forBusiness($biz)->count());

        // Second import does not duplicate
        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id])
            ->post(route('grocery.brands.import-template'))
            ->assertRedirect();

        $this->assertSame(21, Brand::forBusiness($biz)->count());
    }
}
