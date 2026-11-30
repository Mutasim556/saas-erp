<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Actions\CreateBusinessAction;
use Modules\Grocery\Actions\CreateCategoryAction;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Category;
use Tests\TestCase;

class CategoryManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_category_routes(): void
    {
        $this->get(route('grocery.categories.index'))->assertRedirect(route('login'));
        $this->get(route('grocery.categories.create'))->assertRedirect(route('login'));
    }

    public function test_owner_can_create_root_category_with_auto_code_and_unicode_slug(): void
    {
        $owner = User::factory()->create();
        $business = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('grocery.categories.store'), [
                'name' => 'চাল ও শস্য',
                'name_bn' => 'চাল ও শস্য',
                'icon' => 'Wheat',
                'color' => 'amber',
                'sort_order' => 1,
            ])
            ->assertRedirect();

        $category = Category::forBusiness($business)->firstOrFail();
        $this->assertNull($category->parent_id);
        $this->assertSame('CAT-0001', $category->code);
        $this->assertNotEmpty($category->slug);
        $this->assertSame('Wheat', $category->icon);
        $this->assertSame('amber', $category->color);
    }

    public function test_invalid_icon_and_color_are_rejected(): void
    {
        $owner = User::factory()->create();
        $business = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('grocery.categories.store'), [
                'name' => 'Spices',
                'icon' => 'ArbitraryScriptIcon',
                'color' => 'neon-pink',
            ])
            ->assertSessionHasErrors(['icon', 'color']);
    }

    public function test_category_code_is_unique_within_business_but_allowed_across_businesses(): void
    {
        $ownerA = User::factory()->create();
        $ownerB = User::factory()->create();

        $bizA = app(CreateBusinessAction::class)->execute($ownerA, ['name' => 'Biz A']);
        $bizB = app(CreateBusinessAction::class)->execute($ownerB, ['name' => 'Biz B']);

        app(CreateCategoryAction::class)->execute($ownerA, $bizA, ['name' => 'Rice', 'code' => 'RICE']);
        app(CreateCategoryAction::class)->execute($ownerB, $bizB, ['name' => 'Rice', 'code' => 'RICE']);

        $this->actingAs($ownerA)
            ->withSession(['active_business_id' => $bizA->id])
            ->post(route('grocery.categories.store'), [
                'name' => 'Basmati Rice',
                'code' => 'RICE',
            ])
            ->assertSessionHasErrors('code');
    }

    public function test_cross_business_category_access_and_stale_tab_are_rejected(): void
    {
        $ownerA = User::factory()->create();
        $ownerB = User::factory()->create();

        $bizA = app(CreateBusinessAction::class)->execute($ownerA, ['name' => 'Biz A']);
        $bizB = app(CreateBusinessAction::class)->execute($ownerB, ['name' => 'Biz B']);

        $catA = app(CreateCategoryAction::class)->execute($ownerA, $bizA, ['name' => 'Cat A']);

        // Owner B cannot view or update Biz A's category
        $this->actingAs($ownerB)
            ->withSession(['active_business_id' => $bizB->id])
            ->get(route('grocery.categories.show', $catA))
            ->assertForbidden();

        // Stale tab check
        $this->actingAs($ownerA)
            ->withSession(['active_business_id' => $bizA->id])
            ->post(route('grocery.categories.store'), [
                'context_business_id' => $bizB->id,
                'name' => 'Stale Cat',
            ])
            ->assertSessionHasErrors('context_business_id');
    }

    public function test_owner_can_import_bangladesh_templates_without_duplicates(): void
    {
        $owner = User::factory()->create();
        $business = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('grocery.categories.import-templates'))
            ->assertRedirect();

        $this->assertSame(18, Category::forBusiness($business)->count());

        // Second import does not duplicate
        $this->actingAs($owner)
            ->withSession(['active_business_id' => $business->id])
            ->post(route('grocery.categories.import-templates'))
            ->assertRedirect();

        $this->assertSame(18, Category::forBusiness($business)->count());
    }
}
