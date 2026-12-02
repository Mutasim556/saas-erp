<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Modules\Business\Models\Business;
use Modules\Grocery\Database\Seeders\GroceryCustomerDemoSeeder;
use Modules\Grocery\Models\Customer;
use Tests\TestCase;

class CustomerManagementTest extends TestCase
{
    use RefreshDatabase;

    private function createBusinessOwner(string $slug = 'test-grocery-mart'): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Test Grocery Mart',
            'slug' => $slug,
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner', 'status' => 'active']);

        return [$user, $business];
    }

    public function test_owner_can_create_edit_and_export_customers_with_phone_normalization(): void
    {
        [$owner, $business] = $this->createBusinessOwner();

        $this->actingAs($owner)
            ->get('/grocery/customers')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Grocery::Customers/Index', false)
                ->where('canManage', true)
                ->where('canViewPersonalData', true)
            );

        $this->actingAs($owner)
            ->post('/grocery/customers', [
                'identity_type' => 'organization',
                'customer_type' => 'wholesale',
                'is_walk_in' => false,
                'name' => 'Karim Traders',
                'name_bn' => 'করিম ট্রেডার্স',
                'legal_organization_name' => 'Karim Traders Ltd.',
                'primary_contact_person' => 'Md. Karim',
                'primary_phone' => '01711-223344',
                'alternative_phone' => '01811223344',
                'email' => 'karim@example.com',
                'preferred_language' => 'bn',
                'pricing_preference' => 'wholesale',
                'address_line' => 'House 12, Road 4',
                'district' => 'Dhaka',
                'area' => 'Dhanmondi',
                'postal_code' => '1209',
                'credit_eligibility_requested' => true,
                'status' => 'active',
                'notes' => 'Weekly rice buyer',
            ])
            ->assertRedirect();

        $customer = Customer::query()->where('business_id', $business->id)->firstOrFail();
        $this->assertSame('CUS-000001', $customer->customer_code);
        $this->assertSame('organization', $customer->identity_type);
        $this->assertSame('+8801711223344', $customer->primary_phone);
        $this->assertTrue($customer->credit_eligibility_requested);

        // Edit round-trip preserves unrelated fields
        $this->actingAs($owner)
            ->put("/grocery/customers/{$customer->id}", [
                'identity_type' => 'organization',
                'customer_type' => 'vip',
                'is_walk_in' => false,
                'name' => 'Karim Traders Updated',
                'primary_phone' => '01711223344',
                'status' => 'active',
            ])
            ->assertRedirect("/grocery/customers/{$customer->id}");

        $customer->refresh();
        $this->assertSame('Karim Traders Updated', $customer->name);
        $this->assertSame('vip', $customer->customer_type);
        $this->assertSame('করিম ট্রেডার্স', $customer->name_bn);
        $this->assertSame('House 12, Road 4', $customer->address_line);

        // Export CSV & XLSX
        $this->actingAs($owner)->get('/grocery/customers/export?format=csv')->assertOk();
        $this->actingAs($owner)->get('/grocery/customers/export?format=xlsx')->assertOk();
    }

    public function test_duplicate_phone_generates_warning_without_blocking_creation(): void
    {
        [$ownerA, $businessA] = $this->createBusinessOwner('mart-dup');

        $this->actingAs($ownerA)
            ->post('/grocery/customers', [
                'identity_type' => 'individual',
                'customer_type' => 'retail',
                'name' => 'Rahim',
                'primary_phone' => '01711000111',
                'status' => 'active',
            ])
            ->assertRedirect();

        $this->actingAs($ownerA)
            ->post('/grocery/customers', [
                'identity_type' => 'individual',
                'customer_type' => 'retail',
                'name' => 'Rahim Household',
                'primary_phone' => '+8801711-000111',
                'status' => 'active',
            ])
            ->assertRedirect()
            ->assertSessionHas('warning');

        $this->assertSame(2, Customer::query()->where('business_id', $businessA->id)->count());
    }

    public function test_contacts_addresses_and_private_documents_crud(): void
    {
        Storage::fake('local');
        [$owner, $business] = $this->createBusinessOwner('mart-sub');

        $customer = Customer::create([
            'business_id' => $business->id,
            'customer_code' => 'CUS-000001',
            'identity_type' => 'organization',
            'customer_type' => 'wholesale',
            'name' => 'Dhaka Mart',
            'status' => 'active',
            'created_by' => $owner->id,
        ]);

        // Contact CRUD
        $this->actingAs($owner)
            ->post("/grocery/customers/{$customer->id}/contacts", [
                'name' => 'Kamal',
                'mobile' => '01711999888',
                'is_primary' => true,
            ])
            ->assertRedirect();
        $contact = $customer->contacts()->firstOrFail();
        $this->assertSame('+8801711999888', $contact->mobile);
        $this->actingAs($owner)->delete("/grocery/customers/{$customer->id}/contacts/{$contact->id}")->assertRedirect();

        // Address CRUD
        $this->actingAs($owner)
            ->post("/grocery/customers/{$customer->id}/addresses", [
                'address_type' => 'delivery',
                'district' => 'Dhaka',
                'area' => 'Mirpur',
                'address_line' => 'Plot 5, Section 10',
                'is_primary' => true,
            ])
            ->assertRedirect();
        $address = $customer->addresses()->firstOrFail();
        $this->actingAs($owner)->delete("/grocery/customers/{$customer->id}/addresses/{$address->id}")->assertRedirect();

        // Document Upload & Private Download
        $file = UploadedFile::fake()->create('license.pdf', 100, 'application/pdf');
        $this->actingAs($owner)
            ->post("/grocery/customers/{$customer->id}/documents", [
                'title' => 'Trade License',
                'document_type' => 'trade_license',
                'file' => $file,
            ])
            ->assertRedirect();
        $doc = $customer->documents()->firstOrFail();
        $this->actingAs($owner)->get("/grocery/customers/{$customer->id}/documents/{$doc->id}")->assertOk();
        $this->actingAs($owner)->delete("/grocery/customers/{$customer->id}/documents/{$doc->id}")->assertRedirect();
    }

    public function test_import_dry_run_create_and_demo_seeder_idempotency(): void
    {
        [$owner, $business] = $this->createBusinessOwner('mart-imp');

        $csv = "name,identity_type,customer_type,primary_phone,pricing_preference,preferred_language,status\n"
            ."Import Buyer,individual,retail,01711555666,retail,en,active\n";
        $file = UploadedFile::fake()->createWithContent('customers.csv', $csv);

        $this->actingAs($owner)
            ->postJson('/grocery/customers/import', [
                'file' => $file,
                'mode' => 'create',
                'dry_run' => true,
            ])
            ->assertOk()
            ->assertJsonPath('dry_run', true)
            ->assertJsonPath('valid_rows', 1)
            ->assertJsonPath('created_count', 0);

        $this->actingAs($owner)
            ->postJson('/grocery/customers/import', [
                'file' => $file,
                'mode' => 'create',
                'dry_run' => false,
            ])
            ->assertOk()
            ->assertJsonPath('created_count', 1);

        // Demo seeder idempotency (50 customers: 1 walk-in + 49 demo)
        $seeder = app(GroceryCustomerDemoSeeder::class);
        $seeder->run($business->id, false);
        $countAfterFirst = Customer::query()->where('business_id', $business->id)->count();
        $seeder->run($business->id, false);
        $countAfterSecond = Customer::query()->where('business_id', $business->id)->count();

        $this->assertSame($countAfterFirst, $countAfterSecond);
        $this->assertGreaterThanOrEqual(50, $countAfterFirst);
    }
}
