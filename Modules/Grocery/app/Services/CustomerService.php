<?php

namespace Modules\Grocery\Services;

use App\Support\PhoneNormalizer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAddress;
use Modules\Grocery\Models\CustomerAuditLog;
use Modules\Grocery\Models\CustomerContact;
use Modules\Grocery\Models\CustomerDocument;

class CustomerService
{
    public function previewNextCustomerCode(int $businessId): string
    {
        $last = Customer::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->value('customer_code');

        return $this->formatNextCode($last);
    }

    private function generateCustomerCodeLocked(int $businessId): string
    {
        $last = Customer::query()
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->lockForUpdate()
            ->value('customer_code');

        return $this->formatNextCode($last);
    }

    private function formatNextCode(?string $last): string
    {
        $nextNumber = 1;
        if (is_string($last) && preg_match('/CUS-(\d+)/', $last, $matches)) {
            $nextNumber = ((int) $matches[1]) + 1;
        }

        return 'CUS-'.str_pad((string) $nextNumber, 6, '0', STR_PAD_LEFT);
    }

    /**
     * @return array<int, array{id: int, customer_code: string, name: string}>
     */
    public function findDuplicatePhoneWarnings(int $businessId, ?string $phone, ?int $ignoreCustomerId = null): array
    {
        $normalized = PhoneNormalizer::normalize($phone);
        if ($normalized === null || $normalized === '') {
            return [];
        }

        $query = Customer::query()
            ->where('business_id', $businessId)
            ->where('primary_phone', $normalized);

        if ($ignoreCustomerId !== null) {
            $query->where('id', '!=', $ignoreCustomerId);
        }

        return $query->get(['id', 'customer_code', 'name'])
            ->map(fn (Customer $c) => [
                'id' => $c->id,
                'customer_code' => $c->customer_code,
                'name' => $c->name,
            ])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createCustomer(int $businessId, int $actorId, array $data): Customer
    {
        return DB::transaction(function () use ($businessId, $actorId, $data) {
            $isWalkIn = (bool) ($data['is_walk_in'] ?? false);

            if ($isWalkIn && Customer::query()->where('business_id', $businessId)->where('is_walk_in', true)->exists()) {
                throw ValidationException::withMessages([
                    'is_walk_in' => 'A walk-in customer already exists for this business.',
                ]);
            }

            $allowCredit = $isWalkIn ? false : (bool) ($data['allow_credit'] ?? false);
            $creditRequested = $isWalkIn ? false : (bool) ($data['credit_eligibility_requested'] ?? $allowCredit);
            $primaryPhone = PhoneNormalizer::normalize($data['primary_phone'] ?? null);
            $alternativePhone = PhoneNormalizer::normalize($data['alternative_phone'] ?? null);

            $customer = Customer::create([
                'business_id' => $businessId,
                'customer_code' => $this->generateCustomerCodeLocked($businessId),
                'identity_type' => $data['identity_type'] ?? 'individual',
                'customer_type' => $data['customer_type'] ?? 'retail',
                'customer_group_id' => $data['customer_group_id'] ?? null,
                'is_walk_in' => $isWalkIn,
                'name' => $data['name'],
                'name_bn' => $data['name_bn'] ?? null,
                'legal_organization_name' => ($data['identity_type'] ?? 'individual') === 'organization'
                    ? ($data['legal_organization_name'] ?? null)
                    : null,
                'primary_phone' => $primaryPhone,
                'alternative_phone' => $alternativePhone,
                'email' => $data['email'] ?? null,
                'website' => $data['website'] ?? null,
                'primary_contact_person' => $data['primary_contact_person'] ?? null,
                'registration_shop_id' => $data['registration_shop_id'] ?? null,
                'preferred_shop_id' => $data['preferred_shop_id'] ?? null,
                'preferred_language' => $data['preferred_language'] ?? 'en',
                'pricing_preference' => $data['pricing_preference'] ?? 'retail',
                'national_id' => $data['national_id'] ?? null,
                'date_of_birth' => $data['date_of_birth'] ?? null,
                'gender' => $data['gender'] ?? null,
                'address_line' => $data['address_line'] ?? null,
                'district' => $data['district'] ?? null,
                'area' => $data['area'] ?? null,
                'postal_code' => $data['postal_code'] ?? null,
                'tax_id' => $data['tax_id'] ?? null,
                'allow_credit' => $allowCredit,
                'credit_eligibility_requested' => $creditRequested,
                'credit_limit' => $allowCredit ? ($data['credit_limit'] ?? null) : null,
                'credit_period_days' => $allowCredit ? ($data['credit_period_days'] ?? null) : null,
                'status' => $data['status'] ?? 'active',
                'notes' => $data['notes'] ?? null,
                'created_by' => $actorId,
                'updated_by' => $actorId,
            ]);

            if (! empty($data['primary_contact_person']) && ! empty($primaryPhone)) {
                CustomerContact::create([
                    'business_id' => $businessId,
                    'customer_id' => $customer->id,
                    'name' => $data['primary_contact_person'],
                    'mobile' => $primaryPhone,
                    'email' => $data['email'] ?? null,
                    'is_primary' => true,
                    'status' => 'active',
                ]);
            }

            if (! empty($data['address_line'])) {
                CustomerAddress::create([
                    'business_id' => $businessId,
                    'customer_id' => $customer->id,
                    'address_type' => ($data['identity_type'] ?? 'individual') === 'organization' ? 'business' : 'residential',
                    'district' => $data['district'] ?? null,
                    'area' => $data['area'] ?? null,
                    'postal_code' => $data['postal_code'] ?? null,
                    'address_line' => $data['address_line'],
                    'is_primary' => true,
                    'status' => 'active',
                ]);
            }

            $this->recordAudit($customer, $actorId, 'created', [
                'customer_code' => $customer->customer_code,
                'name' => $customer->name,
                'identity_type' => $customer->identity_type,
            ]);

            return $customer;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateCustomer(Customer $customer, int $actorId, array $data): Customer
    {
        return DB::transaction(function () use ($customer, $actorId, $data) {
            $pick = static fn (string $key, mixed $current): mixed => array_key_exists($key, $data) ? $data[$key] : $current;

            $isWalkIn = array_key_exists('is_walk_in', $data)
                ? (bool) $data['is_walk_in']
                : $customer->is_walk_in;

            if ($isWalkIn && ! $customer->is_walk_in) {
                $exists = Customer::query()
                    ->where('business_id', $customer->business_id)
                    ->where('is_walk_in', true)
                    ->where('id', '!=', $customer->id)
                    ->exists();

                if ($exists) {
                    throw ValidationException::withMessages([
                        'is_walk_in' => 'Another walk-in customer already exists for this business.',
                    ]);
                }
            }

            $allowCredit = $isWalkIn
                ? false
                : (array_key_exists('allow_credit', $data) ? (bool) $data['allow_credit'] : $customer->allow_credit);

            $creditRequested = $isWalkIn
                ? false
                : (array_key_exists('credit_eligibility_requested', $data)
                    ? (bool) $data['credit_eligibility_requested']
                    : $customer->credit_eligibility_requested);

            $primaryPhone = array_key_exists('primary_phone', $data)
                ? PhoneNormalizer::normalize($data['primary_phone'])
                : $customer->primary_phone;

            $alternativePhone = array_key_exists('alternative_phone', $data)
                ? PhoneNormalizer::normalize($data['alternative_phone'])
                : $customer->alternative_phone;

            $identityType = $pick('identity_type', $customer->identity_type);

            $customer->update([
                'identity_type' => $identityType,
                'customer_type' => $pick('customer_type', $customer->customer_type),
                'customer_group_id' => $pick('customer_group_id', $customer->customer_group_id),
                'is_walk_in' => $isWalkIn,
                'name' => $data['name'],
                'name_bn' => $pick('name_bn', $customer->name_bn),
                'legal_organization_name' => $identityType === 'organization'
                    ? $pick('legal_organization_name', $customer->legal_organization_name)
                    : null,
                'primary_phone' => $primaryPhone,
                'alternative_phone' => $alternativePhone,
                'email' => $pick('email', $customer->email),
                'website' => $pick('website', $customer->website),
                'primary_contact_person' => $pick('primary_contact_person', $customer->primary_contact_person),
                'registration_shop_id' => $pick('registration_shop_id', $customer->registration_shop_id),
                'preferred_shop_id' => $pick('preferred_shop_id', $customer->preferred_shop_id),
                'preferred_language' => $pick('preferred_language', $customer->preferred_language),
                'pricing_preference' => $pick('pricing_preference', $customer->pricing_preference),
                'national_id' => $pick('national_id', $customer->national_id),
                'date_of_birth' => $pick('date_of_birth', $customer->date_of_birth?->format('Y-m-d')),
                'gender' => $pick('gender', $customer->gender),
                'address_line' => $pick('address_line', $customer->address_line),
                'district' => $pick('district', $customer->district),
                'area' => $pick('area', $customer->area),
                'postal_code' => $pick('postal_code', $customer->postal_code),
                'tax_id' => $pick('tax_id', $customer->tax_id),
                'allow_credit' => $allowCredit,
                'credit_eligibility_requested' => $creditRequested,
                'credit_limit' => $allowCredit ? $pick('credit_limit', $customer->credit_limit) : null,
                'credit_period_days' => $allowCredit ? $pick('credit_period_days', $customer->credit_period_days) : null,
                'status' => $pick('status', $customer->status),
                'notes' => $pick('notes', $customer->notes),
                'updated_by' => $actorId,
            ]);

            $this->recordAudit($customer, $actorId, 'updated', [
                'name' => $customer->name,
                'status' => $customer->status,
            ]);

            return $customer->fresh();
        });
    }

    public function ensureWalkInCustomer(int $businessId, int $actorId): Customer
    {
        $existing = Customer::query()
            ->where('business_id', $businessId)
            ->where('is_walk_in', true)
            ->first();

        if ($existing) {
            return $existing;
        }

        return $this->createCustomer($businessId, $actorId, [
            'identity_type' => 'individual',
            'customer_type' => 'retail',
            'is_walk_in' => true,
            'name' => 'Walk-in Customer',
            'name_bn' => 'সাধারণ ক্রেতা',
            'preferred_language' => 'bn',
            'pricing_preference' => 'retail',
            'allow_credit' => false,
            'credit_eligibility_requested' => false,
            'status' => 'active',
            'notes' => 'Default anonymous walk-in customer for counter POS sales.',
        ]);
    }

    public function updateStatus(Customer $customer, int $actorId, string $status): Customer
    {
        if ($customer->is_walk_in && $status === 'archived') {
            throw ValidationException::withMessages([
                'status' => 'Walk-in customer cannot be archived while designated as walk-in.',
            ]);
        }

        $oldStatus = $customer->status;
        $customer->update([
            'status' => $status,
            'updated_by' => $actorId,
        ]);

        $this->recordAudit($customer, $actorId, 'status_changed', [
            'from' => $oldStatus,
            'to' => $status,
        ]);

        return $customer->fresh();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function addContact(Customer $customer, int $actorId, array $data): CustomerContact
    {
        return DB::transaction(function () use ($customer, $actorId, $data) {
            $isPrimary = (bool) ($data['is_primary'] ?? false);
            if ($isPrimary) {
                $customer->contacts()->update(['is_primary' => false]);
            }

            $contact = CustomerContact::create([
                'business_id' => $customer->business_id,
                'customer_id' => $customer->id,
                'name' => $data['name'],
                'designation' => $data['designation'] ?? null,
                'mobile' => PhoneNormalizer::normalize($data['mobile']) ?? $data['mobile'],
                'email' => $data['email'] ?? null,
                'is_primary' => $isPrimary,
                'status' => $data['status'] ?? 'active',
            ]);

            $this->recordAudit($customer, $actorId, 'contact_added', ['contact_id' => $contact->id, 'name' => $contact->name]);

            return $contact;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateContact(CustomerContact $contact, int $actorId, array $data): CustomerContact
    {
        return DB::transaction(function () use ($contact, $actorId, $data) {
            $isPrimary = (bool) ($data['is_primary'] ?? $contact->is_primary);
            if ($isPrimary) {
                CustomerContact::query()
                    ->where('customer_id', $contact->customer_id)
                    ->where('id', '!=', $contact->id)
                    ->update(['is_primary' => false]);
            }

            $contact->update([
                'name' => $data['name'],
                'designation' => $data['designation'] ?? null,
                'mobile' => PhoneNormalizer::normalize($data['mobile']) ?? $data['mobile'],
                'email' => $data['email'] ?? null,
                'is_primary' => $isPrimary,
                'status' => $data['status'] ?? $contact->status,
            ]);

            $this->recordAudit($contact->customer, $actorId, 'contact_updated', ['contact_id' => $contact->id]);

            return $contact->fresh();
        });
    }

    public function deleteContact(CustomerContact $contact, int $actorId): void
    {
        $customer = $contact->customer;
        $contactId = $contact->id;
        $contact->delete();
        $this->recordAudit($customer, $actorId, 'contact_deleted', ['contact_id' => $contactId]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function addAddress(Customer $customer, int $actorId, array $data): CustomerAddress
    {
        return DB::transaction(function () use ($customer, $actorId, $data) {
            $isPrimary = (bool) ($data['is_primary'] ?? false);
            if ($isPrimary) {
                $customer->addresses()->update(['is_primary' => false]);
            }

            $address = CustomerAddress::create([
                'business_id' => $customer->business_id,
                'customer_id' => $customer->id,
                'address_type' => $data['address_type'] ?? 'residential',
                'division' => $data['division'] ?? null,
                'district' => $data['district'] ?? null,
                'upazila' => $data['upazila'] ?? null,
                'area' => $data['area'] ?? null,
                'postal_code' => $data['postal_code'] ?? null,
                'address_line' => $data['address_line'],
                'is_primary' => $isPrimary,
                'status' => $data['status'] ?? 'active',
            ]);

            $this->recordAudit($customer, $actorId, 'address_added', ['address_id' => $address->id, 'type' => $address->address_type]);

            return $address;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateAddress(CustomerAddress $address, int $actorId, array $data): CustomerAddress
    {
        return DB::transaction(function () use ($address, $actorId, $data) {
            $isPrimary = (bool) ($data['is_primary'] ?? $address->is_primary);
            if ($isPrimary) {
                CustomerAddress::query()
                    ->where('customer_id', $address->customer_id)
                    ->where('id', '!=', $address->id)
                    ->update(['is_primary' => false]);
            }

            $address->update([
                'address_type' => $data['address_type'] ?? $address->address_type,
                'division' => $data['division'] ?? null,
                'district' => $data['district'] ?? null,
                'upazila' => $data['upazila'] ?? null,
                'area' => $data['area'] ?? null,
                'postal_code' => $data['postal_code'] ?? null,
                'address_line' => $data['address_line'],
                'is_primary' => $isPrimary,
                'status' => $data['status'] ?? $address->status,
            ]);

            $this->recordAudit($address->customer, $actorId, 'address_updated', ['address_id' => $address->id]);

            return $address->fresh();
        });
    }

    public function deleteAddress(CustomerAddress $address, int $actorId): void
    {
        $customer = $address->customer;
        $addressId = $address->id;
        $address->delete();
        $this->recordAudit($customer, $actorId, 'address_deleted', ['address_id' => $addressId]);
    }

    public function storeDocument(Customer $customer, int $actorId, UploadedFile $file, string $title, string $documentType): CustomerDocument
    {
        $path = $file->store("grocery/customers/{$customer->business_id}/{$customer->id}", 'local');

        $document = CustomerDocument::create([
            'business_id' => $customer->business_id,
            'customer_id' => $customer->id,
            'title' => $title,
            'document_type' => $documentType,
            'file_path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getClientMimeType(),
            'file_size' => $file->getSize() ?: 0,
            'uploaded_by' => $actorId,
        ]);

        $this->recordAudit($customer, $actorId, 'document_uploaded', ['document_id' => $document->id, 'title' => $title]);

        return $document;
    }

    public function deleteDocument(CustomerDocument $document, int $actorId): void
    {
        $customer = $document->customer;
        $docId = $document->id;
        if ($document->file_path && Storage::disk('local')->exists($document->file_path)) {
            Storage::disk('local')->delete($document->file_path);
        }
        $document->delete();
        $this->recordAudit($customer, $actorId, 'document_deleted', ['document_id' => $docId]);
    }

    public function updateImage(Customer $customer, int $actorId, UploadedFile $image): Customer
    {
        if ($customer->image_path && Storage::disk('local')->exists($customer->image_path)) {
            Storage::disk('local')->delete($customer->image_path);
        }

        $path = $image->store("grocery/customers/{$customer->business_id}/{$customer->id}/avatar", 'local');
        $customer->update(['image_path' => $path, 'updated_by' => $actorId]);

        $this->recordAudit($customer, $actorId, 'image_updated');

        return $customer->fresh();
    }

    /**
     * @param  array<string, mixed>|null  $changes
     */
    public function recordAudit(Customer $customer, ?int $actorId, string $action, ?array $changes = null): void
    {
        CustomerAuditLog::create([
            'business_id' => $customer->business_id,
            'customer_id' => $customer->id,
            'actor_id' => $actorId,
            'action' => $action,
            'changes' => $changes,
            'created_at' => now(),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function presentCustomer(Customer $customer, bool $canViewPersonalData): array
    {
        $payload = [
            'id' => $customer->id,
            'business_id' => $customer->business_id,
            'customer_code' => $customer->customer_code,
            'identity_type' => $customer->identity_type ?? 'individual',
            'customer_type' => $customer->customer_type,
            'customer_group_id' => $customer->customer_group_id,
            'customer_group' => $customer->relationLoaded('customerGroup') && $customer->customerGroup
                ? [
                    'id' => $customer->customerGroup->id,
                    'name' => $customer->customerGroup->name,
                    'color' => $customer->customerGroup->color,
                    'pricing_preference' => $customer->customerGroup->pricing_preference,
                ]
                : null,
            'is_walk_in' => (bool) $customer->is_walk_in,
            'name' => $customer->name,
            'name_bn' => $customer->name_bn,
            'legal_organization_name' => $customer->legal_organization_name,
            'has_image' => ! empty($customer->image_path),
            'registration_shop_id' => $customer->registration_shop_id,
            'preferred_shop_id' => $customer->preferred_shop_id,
            'registration_shop' => $customer->relationLoaded('registrationShop') && $customer->registrationShop
                ? ['id' => $customer->registrationShop->id, 'name' => $customer->registrationShop->name]
                : null,
            'preferred_shop' => $customer->relationLoaded('preferredShop') && $customer->preferredShop
                ? ['id' => $customer->preferredShop->id, 'name' => $customer->preferredShop->name]
                : null,
            'preferred_language' => $customer->preferred_language ?? 'en',
            'pricing_preference' => $customer->pricing_preference ?? 'retail',
            'district' => $customer->district,
            'area' => $customer->area,
            'allow_credit' => (bool) $customer->allow_credit,
            'credit_eligibility_requested' => (bool) $customer->credit_eligibility_requested,
            'credit_limit' => $customer->credit_limit,
            'credit_period_days' => $customer->credit_period_days,
            'status' => $customer->status,
            'created_at' => $customer->created_at?->toISOString(),
            'updated_at' => $customer->updated_at?->toISOString(),
            'pii_masked' => ! $canViewPersonalData,
        ];

        if ($canViewPersonalData) {
            return array_merge($payload, [
                'primary_phone' => $customer->primary_phone,
                'alternative_phone' => $customer->alternative_phone,
                'email' => $customer->email,
                'website' => $customer->website,
                'primary_contact_person' => $customer->primary_contact_person,
                'national_id' => $customer->national_id,
                'date_of_birth' => $customer->date_of_birth?->format('Y-m-d'),
                'gender' => $customer->gender,
                'address_line' => $customer->address_line,
                'postal_code' => $customer->postal_code,
                'tax_id' => $customer->tax_id,
                'notes' => $customer->notes,
            ]);
        }

        return array_merge($payload, [
            'primary_phone' => $this->maskPhone($customer->primary_phone),
            'alternative_phone' => $this->maskPhone($customer->alternative_phone),
            'email' => $this->maskEmail($customer->email),
            'website' => $customer->website,
            'primary_contact_person' => $customer->primary_contact_person,
            'national_id' => $this->maskIdentifier($customer->national_id),
            'date_of_birth' => null,
            'gender' => null,
            'address_line' => null,
            'postal_code' => null,
            'tax_id' => $this->maskIdentifier($customer->tax_id),
            'notes' => null,
        ]);
    }

    private function maskPhone(?string $phone): ?string
    {
        if ($phone === null || $phone === '') {
            return null;
        }

        $len = strlen($phone);
        if ($len <= 6) {
            return str_repeat('*', $len);
        }

        return substr($phone, 0, 5).str_repeat('*', $len - 8).substr($phone, -3);
    }

    private function maskEmail(?string $email): ?string
    {
        if ($email === null || $email === '' || ! str_contains($email, '@')) {
            return null;
        }

        [$local, $domain] = explode('@', $email, 2);

        return substr($local, 0, 1).'***@'.$domain;
    }

    private function maskIdentifier(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        $len = strlen($value);
        if ($len <= 4) {
            return str_repeat('*', $len);
        }

        return str_repeat('*', $len - 4).substr($value, -4);
    }
}
