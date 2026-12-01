<?php

namespace Modules\Grocery\Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierType;
use Modules\Grocery\Models\Unit;
use Modules\Grocery\Models\UnitConversion;
use Tests\TestCase;

class CreateEditConsistencyTest extends TestCase
{
    use RefreshDatabase;

    private function createContext(): array
    {
        $user = User::factory()->create(['email_verified_at' => now()]);
        $business = Business::create([
            'owner_id' => $user->id,
            'created_by' => $user->id,
            'name' => 'Consistency Mart',
            'slug' => 'consistency-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $business->users()->attach($user->id, ['role' => 'owner']);

        $shop = Shop::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'name' => 'Khilkhet Branch',
            'slug' => 'khilkhet-branch',
            'code' => 'SHP-01',
            'status' => 'active',
        ]);

        $warehouse = Warehouse::forceCreate([
            'business_id' => $business->id,
            'shop_id' => $shop->id,
            'created_by' => $user->id,
            'name' => 'Main Warehouse',
            'code' => 'WH-01',
            'status' => 'active',
        ]);

        return [$user, $business, $shop, $warehouse];
    }

    public function test_supplier_create_edit_round_trip_preserves_all_fields_and_related_records(): void
    {
        [$user, $business] = $this->createContext();

        $type = SupplierType::forceCreate([
            'business_id' => $business->id,
            'name' => 'Wholesale Distributor',
            'code' => 'WHOLESALE',
            'status' => 'active',
        ]);

        $this->actingAs($user)
            ->withSession(['current_business_id' => $business->id])
            ->post('/grocery/suppliers', [
                'name' => 'Padma Agro Traders',
                'name_bn' => 'পদ্মা এগ্রো ট্রেডার্স',
                'supplier_type_id' => $type->id,
                'legal_business_name' => 'Padma Agro Traders Ltd.',
                'primary_phone' => '01711000111',
                'alternative_phone' => '01811000222',
                'email' => 'sales@padmaagro.test',
                'website' => 'https://padmaagro.test',
                'trade_license_number' => 'TL-998877',
                'bin_number' => 'BIN-112233',
                'tin_number' => 'TIN-445566',
                'payment_terms_type' => 'credit',
                'credit_period_days' => 30,
                'credit_limit' => 250000,
                'default_lead_time_days' => 3,
                'is_preferred' => true,
                'primary_contact_name' => 'Karim Uddin',
                'address_line' => 'House 12, Badamtoli',
                'district' => 'Dhaka',
                'area' => 'Badamtoli',
                'notes' => 'Morning delivery preferred',
            ])
            ->assertRedirect();

        $supplier = Supplier::where('business_id', $business->id)->firstOrFail();

        // Edit page loads contacts, addresses, and all fields
        $this->actingAs($user)
            ->withSession(['current_business_id' => $business->id])
            ->get("/grocery/suppliers/{$supplier->id}/edit")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Grocery::Suppliers/Edit', false)
                ->where('supplier.legal_business_name', 'Padma Agro Traders Ltd.')
                ->where('supplier.alternative_phone', '01811000222')
                ->where('supplier.credit_period_days', 30)
                ->where('supplier.is_preferred', true)
                ->has('supplier.contacts', 1)
                ->has('supplier.addresses', 1)
            );

        // Update only a subset of fields + contact/address and confirm unrelated fields are NOT erased
        $this->actingAs($user)
            ->withSession(['current_business_id' => $business->id])
            ->put("/grocery/suppliers/{$supplier->id}", [
                'name' => 'Padma Agro Traders Updated',
                'supplier_type_id' => $type->id,
                'payment_terms_type' => 'cash_and_credit',
                'credit_period_days' => 45,
                'credit_limit' => 300000,
                'status' => 'active',
                'primary_contact_name' => 'Karim Uddin Khan',
                'address_line' => 'House 14, Badamtoli',
            ])
            ->assertRedirect("/grocery/suppliers/{$supplier->id}");

        $supplier->refresh();
        $this->assertSame('Padma Agro Traders Updated', $supplier->name);
        $this->assertSame('Padma Agro Traders Ltd.', $supplier->legal_business_name);
        $this->assertSame('01811000222', $supplier->alternative_phone);
        $this->assertSame('TL-998877', $supplier->trade_license_number);
        $this->assertSame(45, $supplier->credit_period_days);
        $this->assertTrue($supplier->is_preferred);
        $this->assertSame('Karim Uddin Khan', $supplier->contacts()->where('is_primary', true)->first()?->name);
        $this->assertSame('House 14, Badamtoli', $supplier->addresses()->first()?->address_line);
    }

    public function test_supplier_edit_is_tenant_isolated(): void
    {
        [$userA, $businessA] = $this->createContext();
        $userB = User::factory()->create(['email_verified_at' => now()]);
        $businessB = Business::create([
            'owner_id' => $userB->id,
            'created_by' => $userB->id,
            'name' => 'Other Mart',
            'slug' => 'other-mart',
            'business_type' => 'grocery',
            'is_active' => true,
        ]);
        $businessB->users()->attach($userB->id, ['role' => 'owner']);

        $supplierB = Supplier::forceCreate([
            'business_id' => $businessB->id,
            'created_by' => $userB->id,
            'supplier_code' => 'SUP-999001',
            'name' => 'Isolated Supplier',
            'payment_terms_type' => 'cash',
            'status' => 'active',
        ]);

        $this->actingAs($userA)
            ->withSession(['current_business_id' => $businessA->id])
            ->get("/grocery/suppliers/{$supplierB->id}/edit")
            ->assertNotFound();
    }

    public function test_unit_conversion_edit_persists_ratio_description_and_status(): void
    {
        [$user, $business] = $this->createContext();
        $kg = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Kilogram',
            'code' => 'KG',
            'short_name' => 'kg',
            'unit_type' => 'weight',
        ]);
        $mon = Unit::forceCreate([
            'business_id' => $business->id,
            'name' => 'Mon',
            'code' => 'MON',
            'short_name' => 'mon',
            'unit_type' => 'weight',
        ]);

        $conversion = UnitConversion::forceCreate([
            'business_id' => $business->id,
            'from_unit_id' => $mon->id,
            'to_unit_id' => $kg->id,
            'numerator' => '40',
            'denominator' => '1',
            'description' => 'Standard Mon',
            'status' => 'active',
        ]);

        $this->actingAs($user)
            ->withSession(['current_business_id' => $business->id])
            ->put("/grocery/unit-conversions/{$conversion->id}", [
                'numerator' => '37.324',
                'denominator' => '1',
                'description' => 'Updated Seer-based Mon',
                'status' => 'inactive',
            ])
            ->assertRedirect();

        $conversion->refresh();
        $this->assertSame('Updated Seer-based Mon', $conversion->description);
        $this->assertSame('inactive', $conversion->status->value);
    }

    public function test_posted_purchase_invoice_cannot_be_edited(): void
    {
        [$user, $business, $shop, $warehouse] = $this->createContext();
        $supplier = Supplier::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'supplier_code' => 'SUP-0001',
            'name' => 'Test Vendor',
            'payment_terms_type' => 'credit',
            'status' => 'active',
        ]);

        $postedInvoice = PurchaseInvoice::forceCreate([
            'business_id' => $business->id,
            'created_by' => $user->id,
            'supplier_id' => $supplier->id,
            'purchasing_shop_id' => $shop->id,
            'receiving_warehouse_id' => $warehouse->id,
            'invoice_number' => 'PUR-900001',
            'invoice_date' => now()->toDateString(),
            'document_status' => 'posted',
            'payment_arrangement' => 'credit',
        ]);

        $this->actingAs($user)
            ->withSession(['current_business_id' => $business->id])
            ->get("/grocery/purchases/{$postedInvoice->id}/edit")
            ->assertForbidden();
    }
}
