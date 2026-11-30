<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Actions\CreateBusinessAction;
use Modules\Grocery\Actions\CreateCategoryAction;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Category;
use Tests\TestCase;

class SubcategoryManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_subcategory_routes(): void
    {
        $this->get(route('grocery.subcategories.index'))->assertRedirect(route('login'));
        $this->get(route('grocery.subcategories.create'))->assertRedirect(route('login'));
    }

    public function test_owner_can_create_subcategory_under_active_root_category(): void
    {
        $owner = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);
        $parent = app(CreateCategoryAction::class)->execute($owner, $biz, ['name' => 'Rice and Grains']);

        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id])
            ->post(route('grocery.subcategories.store'), [
                'parent_id' => $parent->id,
                'name' => 'Miniket Rice',
                'name_bn' => 'মিনিকেট চাল',
                'icon' => 'Wheat',
                'color' => 'amber',
            ])
            ->assertRedirect();

        $sub = Category::forBusiness($biz)->subcategories()->firstOrFail();
        $this->assertSame($parent->id, $sub->parent_id);
        $this->assertTrue($sub->isSubcategory());
        $this->assertTrue($sub->isEffectivelyActive());
    }

    public function test_third_level_nesting_and_inactive_parent_are_rejected(): void
    {
        $owner = User::factory()->create();
        $biz = app(CreateBusinessAction::class)->execute($owner, ['name' => 'Dhaka Mart']);
        $root = app(CreateCategoryAction::class)->execute($owner, $biz, ['name' => 'Root']);
        $sub = app(CreateCategoryAction::class)->execute($owner, $biz, [
            'parent_id' => $root->id,
            'name' => 'Sub',
        ]);

        // Cannot nest under a subcategory (3rd level)
        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id])
            ->post(route('grocery.subcategories.store'), [
                'parent_id' => $sub->id,
                'name' => 'Level 3',
            ])
            ->assertSessionHasErrors('parent_id');

        // Cannot create under inactive parent
        $root->update(['status' => CategoryStatus::Inactive]);
        $this->actingAs($owner)
            ->withSession(['active_business_id' => $biz->id])
            ->post(route('grocery.subcategories.store'), [
                'parent_id' => $root->id,
                'name' => 'Under Inactive',
            ])
            ->assertSessionHasErrors('parent_id');

        // Subcategory becomes effectively inactive when parent is inactive
        $this->assertFalse($sub->fresh()->isEffectivelyActive());
    }

    public function test_owner_can_reassign_subcategory_parent_and_cross_business_is_rejected(): void
    {
        $ownerA = User::factory()->create();
        $ownerB = User::factory()->create();

        $bizA = app(CreateBusinessAction::class)->execute($ownerA, ['name' => 'Biz A']);
        $bizB = app(CreateBusinessAction::class)->execute($ownerB, ['name' => 'Biz B']);

        $parent1 = app(CreateCategoryAction::class)->execute($ownerA, $bizA, ['name' => 'Parent 1']);
        $parent2 = app(CreateCategoryAction::class)->execute($ownerA, $bizA, ['name' => 'Parent 2']);
        $parentB = app(CreateCategoryAction::class)->execute($ownerB, $bizB, ['name' => 'Parent B']);

        $sub = app(CreateCategoryAction::class)->execute($ownerA, $bizA, [
            'parent_id' => $parent1->id,
            'name' => 'Sub A',
        ]);

        // Reassign to Parent 2
        $this->actingAs($ownerA)
            ->withSession(['active_business_id' => $bizA->id])
            ->put(route('grocery.subcategories.update', $sub), [
                'parent_id' => $parent2->id,
                'name' => 'Sub A',
                'code' => $sub->code,
            ])
            ->assertRedirect();

        $this->assertSame($parent2->id, $sub->fresh()->parent_id);

        // Cross-business parent rejected
        $this->actingAs($ownerA)
            ->withSession(['active_business_id' => $bizA->id])
            ->put(route('grocery.subcategories.update', $sub), [
                'parent_id' => $parentB->id,
                'name' => 'Sub A',
                'code' => $sub->code,
            ])
            ->assertSessionHasErrors('parent_id');
    }
}
