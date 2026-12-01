<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierAddress;
use Modules\Grocery\Models\SupplierContact;
use Modules\Grocery\Models\SupplierProduct;
use Modules\Grocery\Models\SupplierReturnPolicy;

class SupplierService
{
    public function generateSupplierCode(int $businessId): string
    {
        $last = Supplier::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('supplier_code');

        $nextNumber = 1;
        if (is_string($last) && preg_match('/SUP-(\d+)/', $last, $matches)) {
            $nextNumber = ((int) $matches[1]) + 1;
        }

        return 'SUP-'.str_pad((string) $nextNumber, 6, '0', STR_PAD_LEFT);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createSupplier(int $businessId, int $actorId, array $data): Supplier
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $supplier = Supplier::create([
                'business_id' => $businessId,
                'supplier_type_id' => $data['supplier_type_id'] ?? null,
                'supplier_code' => $this->generateSupplierCode($businessId),
                'name' => $data['name'],
                'name_bn' => $data['name_bn'] ?? null,
                'legal_business_name' => $data['legal_business_name'] ?? null,
                'primary_phone' => $data['primary_phone'] ?? null,
                'alternative_phone' => $data['alternative_phone'] ?? null,
                'email' => $data['email'] ?? null,
                'website' => $data['website'] ?? null,
                'trade_license_number' => $data['trade_license_number'] ?? null,
                'bin_number' => $data['bin_number'] ?? null,
                'tin_number' => $data['tin_number'] ?? null,
                'payment_terms_type' => $data['payment_terms_type'] ?? 'cash',
                'credit_period_days' => $data['credit_period_days'] ?? null,
                'credit_limit' => $data['credit_limit'] ?? null,
                'default_lead_time_days' => $data['default_lead_time_days'] ?? null,
                'is_preferred' => (bool) ($data['is_preferred'] ?? false),
                'status' => $data['status'] ?? 'active',
                'notes' => $data['notes'] ?? null,
                'created_by' => $actorId,
                'updated_by' => $actorId,
            ]);

            if (! empty($data['primary_contact_name']) && ! empty($data['primary_phone'])) {
                SupplierContact::create([
                    'business_id' => $businessId,
                    'supplier_id' => $supplier->id,
                    'name' => $data['primary_contact_name'],
                    'mobile' => $data['primary_phone'],
                    'email' => $data['email'] ?? null,
                    'is_primary' => true,
                    'status' => 'active',
                ]);
            }

            if (! empty($data['address_line'])) {
                SupplierAddress::create([
                    'business_id' => $businessId,
                    'supplier_id' => $supplier->id,
                    'address_type' => 'registered_office',
                    'district' => $data['district'] ?? null,
                    'area' => $data['area'] ?? null,
                    'address_line' => $data['address_line'],
                ]);
            }

            SupplierReturnPolicy::create([
                'business_id' => $businessId,
                'supplier_id' => $supplier->id,
            ]);

            return $supplier;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateSupplier(Supplier $supplier, int $actorId, array $data): Supplier
    {
        return DB::transaction(function () use ($supplier, $actorId, $data) {
            $pick = static fn (string $key, mixed $current): mixed => array_key_exists($key, $data) ? $data[$key] : $current;

            $supplier->update([
                'supplier_type_id' => $pick('supplier_type_id', $supplier->supplier_type_id),
                'name' => $data['name'],
                'name_bn' => $pick('name_bn', $supplier->name_bn),
                'legal_business_name' => $pick('legal_business_name', $supplier->legal_business_name),
                'primary_phone' => $pick('primary_phone', $supplier->primary_phone),
                'alternative_phone' => $pick('alternative_phone', $supplier->alternative_phone),
                'email' => $pick('email', $supplier->email),
                'website' => $pick('website', $supplier->website),
                'trade_license_number' => $pick('trade_license_number', $supplier->trade_license_number),
                'bin_number' => $pick('bin_number', $supplier->bin_number),
                'tin_number' => $pick('tin_number', $supplier->tin_number),
                'payment_terms_type' => $pick('payment_terms_type', $supplier->payment_terms_type),
                'credit_period_days' => $pick('credit_period_days', $supplier->credit_period_days),
                'credit_limit' => $pick('credit_limit', $supplier->credit_limit),
                'default_lead_time_days' => $pick('default_lead_time_days', $supplier->default_lead_time_days),
                'is_preferred' => array_key_exists('is_preferred', $data) ? (bool) $data['is_preferred'] : $supplier->is_preferred,
                'status' => $pick('status', $supplier->status),
                'notes' => $pick('notes', $supplier->notes),
                'updated_by' => $actorId,
            ]);

            if (array_key_exists('primary_contact_name', $data)) {
                $primaryContact = $supplier->contacts()->where('is_primary', true)->first();
                $contactName = trim((string) ($data['primary_contact_name'] ?? ''));

                if ($primaryContact && $contactName !== '') {
                    $primaryContact->update([
                        'name' => $contactName,
                        'mobile' => $supplier->primary_phone ?? $primaryContact->mobile,
                        'email' => $supplier->email ?? $primaryContact->email,
                    ]);
                } elseif (! $primaryContact && $contactName !== '' && ! empty($supplier->primary_phone)) {
                    SupplierContact::create([
                        'business_id' => $supplier->business_id,
                        'supplier_id' => $supplier->id,
                        'name' => $contactName,
                        'mobile' => $supplier->primary_phone,
                        'email' => $supplier->email,
                        'is_primary' => true,
                        'status' => 'active',
                    ]);
                }
            }

            if (array_key_exists('address_line', $data) || array_key_exists('district', $data) || array_key_exists('area', $data)) {
                $primaryAddress = $supplier->addresses()->where('address_type', 'registered_office')->first()
                    ?? $supplier->addresses()->first();
                $addressLine = trim((string) ($data['address_line'] ?? ($primaryAddress->address_line ?? '')));

                if ($primaryAddress && $addressLine !== '') {
                    $primaryAddress->update([
                        'district' => $pick('district', $primaryAddress->district),
                        'area' => $pick('area', $primaryAddress->area),
                        'address_line' => $addressLine,
                    ]);
                } elseif (! $primaryAddress && $addressLine !== '') {
                    SupplierAddress::create([
                        'business_id' => $supplier->business_id,
                        'supplier_id' => $supplier->id,
                        'address_type' => 'registered_office',
                        'district' => $data['district'] ?? null,
                        'area' => $data['area'] ?? null,
                        'address_line' => $addressLine,
                    ]);
                }
            }

            return $supplier;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function mapProduct(Supplier $supplier, array $data): SupplierProduct
    {
        $variant = ProductVariant::query()
            ->where('business_id', $supplier->business_id)
            ->findOrFail((int) $data['variant_id']);

        return SupplierProduct::updateOrCreate(
            [
                'business_id' => $supplier->business_id,
                'supplier_id' => $supplier->id,
                'variant_id' => $variant->id,
            ],
            [
                'supplier_product_code' => $data['supplier_product_code'] ?? null,
                'preferred_purchase_unit_id' => $data['preferred_purchase_unit_id'] ?? null,
                'minimum_order_quantity' => $data['minimum_order_quantity'] ?? null,
                'lead_time_days' => $data['lead_time_days'] ?? null,
                'is_preferred' => (bool) ($data['is_preferred'] ?? false),
                'status' => 'active',
            ],
        );
    }
}
