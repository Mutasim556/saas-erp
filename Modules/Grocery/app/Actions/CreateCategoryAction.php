<?php

namespace Modules\Grocery\Actions;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Business;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Category;

class CreateCategoryAction
{
    /**
     * Atomically create a root-level grocery category under the given business.
     *
     * @param  array<string, mixed>  $data
     */
    public function execute(User $user, Business $business, array $data): Category
    {
        return DB::transaction(function () use ($user, $business, $data) {
            $lockedBusiness = Business::where('id', $business->id)->lockForUpdate()->firstOrFail();

            $code = ! empty($data['code'])
                ? strtoupper(trim((string) $data['code']))
                : $this->generateUniqueCode($lockedBusiness);

            $slug = $this->generateUniqueSlug($lockedBusiness, (string) $data['name']);

            $parentId = null;
            if (! empty($data['parent_id'])) {
                $parent = Category::forBusiness($lockedBusiness)
                    ->where('id', (int) $data['parent_id'])
                    ->first();

                if (! $parent || ! $parent->isRoot() || ! $parent->isActive()) {
                    throw ValidationException::withMessages([
                        'parent_id' => 'The selected parent category must be an active root category belonging to this business.',
                    ]);
                }

                $parentId = $parent->id;
            }

            $category = new Category([
                'name' => $data['name'],
                'name_bn' => $data['name_bn'] ?? null,
                'code' => $code,
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'image' => $data['image'] ?? null,
                'icon' => $data['icon'] ?? 'Package',
                'color' => $data['color'] ?? 'emerald',
                'sort_order' => (int) ($data['sort_order'] ?? 0),
                'status' => $data['status'] ?? CategoryStatus::Active->value,
            ]);

            $category->business_id = $lockedBusiness->id;
            $category->parent_id = $parentId;
            $category->created_by = $user->id;
            $category->save();

            return $category;
        });
    }

    private function generateUniqueCode(Business $business): string
    {
        $count = Category::forBusiness($business)->count() + 1;
        do {
            $code = 'CAT-'.str_pad((string) $count, 4, '0', STR_PAD_LEFT);
            $count++;
        } while (Category::forBusiness($business)->where('code', $code)->exists());

        return $code;
    }

    private function generateUniqueSlug(Business $business, string $name): string
    {
        $base = Str::slug($name);
        if ($base === '') {
            $base = 'cat-'.strtolower(Str::random(6));
        }

        $slug = $base;
        $counter = 1;

        while (Category::forBusiness($business)->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }
}
