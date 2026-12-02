export type PosAvailabilityStatus =
    | 'available'
    | 'low_stock'
    | 'out_of_stock'
    | 'not_initialized'
    | 'restricted'
    | 'fully_restricted';

export type PosPricingMode = 'automatic' | 'retail' | 'wholesale';

export type PosViewMode = 'comfortable' | 'compact' | 'list';

export type PosAvailabilityFilter = 'all' | 'available' | 'out_of_stock' | 'missing_price' | 'uninitialized';

export function formatBdtNumber(value: number | string | null | undefined): string {
    const num = Number(value ?? 0);
    if (!Number.isFinite(num)) return '0.00';
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatBdt(value: number | string | null | undefined): string {
    return `৳${formatBdtNumber(value)}`;
}

export type PosDiscountType = 'none' | 'fixed' | 'percentage';

export interface PosDiscountPolicySummary {
    enable_product_discount: boolean;
    enable_invoice_discount: boolean;
    max_cashier_product_pct: string;
    max_cashier_invoice_pct: string;
    max_combined_pct: string;
    require_reason: boolean;
    product_presets: number[];
    invoice_presets: number[];
    is_elevated_user: boolean;
}

export interface PosDiscountReason {
    id: number;
    code: string;
    label: string;
    label_bn?: string | null;
    requires_note: boolean;
}

export interface PosInvoiceDiscountState {
    invoice_discount_type: PosDiscountType;
    invoice_discount_input: string;
    invoice_discount_amount: string;
    invoice_discount_reason_id: number | null;
    invoice_discount_reason: string;
    invoice_discount_note: string;
    discount_approval_id: number | null;
    invoice_discount_error?: string | null;
    invoice_requires_approval?: boolean;
}

export type PosLineValidationStatus =
    | 'valid'
    | 'missing_price'
    | 'price_changed'
    | 'insufficient_stock'
    | 'invalid_quantity'
    | 'invalid_sales_unit'
    | 'product_inactive'
    | 'restricted_inventory'
    | 'stale_draft'
    | 'below_wholesale_minimum'
    | 'tier_not_authorized'
    | 'unauthorized_override'
    | 'below_minimum_price'
    | 'invalid_discount'
    | 'discount_approval_required'
    | 'tax_unresolved'
    | 'tax_rate_changed';

export interface PosTaxBreakdownItem {
    tax_profile_id: number | null;
    tax_rate_version_id: number | null;
    profile_code: string | null;
    profile_name: string;
    classification: string;
    component_name: string;
    inclusion_mode: string;
    rate: string;
    taxable_net_sales: string;
    included_tax: string;
    additional_tax: string;
    total_tax: string;
    payable_total: string;
}

export interface PosUnitOption {
    variant_unit_id: number | null;
    unit_id: number;
    unit_short_name: string;
    unit_name: string;
    unit_type?: string;
    numerator: string;
    denominator: string;
    conversion_factor: string;
    allow_decimal: boolean;
    decimal_precision: number;
    resolved_price?: string | null;
    price_status?: string;
}

export interface PosCatalogItem {
    id: number;
    product_id: number;
    variant_unit_id?: number | null;
    numerator?: string;
    denominator?: string;
    unit_conversion_factor?: string;
    sku: string;
    name: string;
    name_bn?: string | null;
    variant_name: string;
    product_type: string;
    category_id?: number | null;
    category_name?: string | null;
    category_icon?: string | null;
    category_color?: string | null;
    unit_short_name: string;
    base_unit_short_name?: string;
    allow_decimal?: boolean;
    decimal_precision?: number;
    available_units?: PosUnitOption[];
    image_path?: string | null;
    resolved_price: string | null;
    resolved_tier: string;
    price_source?: string;
    price_status: string;
    pricing_policy_id?: number | null;
    minimum_quantity?: string | null;
    retail_price?: string | null;
    wholesale_price?: string | null;
    wholesale_minimum_quantity?: string | null;
    has_pending_approval?: boolean;
    price_warnings?: string[];
    available_quantity: string;
    eligible_quantity?: string;
    eligible_base_quantity?: string;
    restricted_quantity?: string;
    on_hand_quantity: string;
    stock_initialized: boolean;
    availability_status?: PosAvailabilityStatus;
    can_sell?: boolean;
}

export interface PosCartItem extends PosCatalogItem {
    draft_line_id: string;
    variant_id: number;
    barcode?: string | null;
    quantity: number;
    base_quantity: number;
    previous_price?: string | null;
    original_unit_price?: string | null;
    is_price_overridden?: boolean;
    override_reason?: string | null;
    override_by?: number | null;
    override_at?: string | null;
    minimum_selling_price?: string | null;
    notes?: string;
    validation_status: PosLineValidationStatus;
    validation_message?: string | null;
    // G058 Product & Allocated Invoice Discounts
    gross_line_amount?: string;
    line_discount_type?: PosDiscountType;
    line_discount_input?: string;
    line_discount_amount?: string;
    line_discount_reason_id?: number | null;
    line_discount_reason?: string | null;
    line_discount_note?: string | null;
    net_before_invoice_discount?: string;
    allocated_invoice_discount?: string;
    final_line_amount?: string;
    discount_excluded?: boolean;
    product_discount_excluded?: boolean;
    line_discount_error?: string | null;
    line_requires_approval?: boolean;
    discount_approval_id?: number | null;
    minimum_price_warning?: string | null;
    // G059 Tax & VAT Snapshot Fields
    tax_profile_id?: number | null;
    tax_rate_version_id?: number | null;
    tax_profile_name?: string | null;
    tax_classification?: string | null;
    tax_inclusion_mode?: string | null;
    tax_rate?: string | null;
    taxable_base?: string;
    included_tax_amount?: string;
    additional_tax_amount?: string;
    net_sales_amount?: string;
    final_payable_amount?: string;
    tax_status?: string;
}

export interface PosCategory {
    id: number;
    name: string;
    name_bn?: string | null;
    code?: string;
    icon?: string | null;
    color?: string | null;
}

export interface PosCustomer {
    id: number;
    customer_code: string;
    name: string;
    name_bn?: string | null;
    primary_phone?: string | null;
    is_walk_in: boolean;
    pricing_preference: string;
    group_name?: string | null;
    wholesale_eligible?: boolean;
}

export interface PosCustomerSummary {
    customer_id: number;
    customer_code: string;
    name: string;
    is_walk_in: boolean;
    group_name?: string | null;
    pricing_preference: string;
    wholesale_eligible?: boolean;
    is_initialized: boolean;
    authorization_status: string;
    current_exposure: string;
    overdue_amount: string;
    overdue_count: number;
    available_advance: string;
    credit_limit: string;
    available_unused_limit: string;
}

export function getCartLineKey(item: Pick<PosCatalogItem, 'id' | 'variant_unit_id'>): string {
    return `${item.id}:${item.variant_unit_id ?? 'base'}`;
}

export function getDisplayVariant(item: Pick<PosCatalogItem, 'name' | 'variant_name'>): string | null {
    const prod = item.name.trim().toLowerCase();
    const variant = item.variant_name.trim().toLowerCase();
    if (!variant || variant === prod) {
        return null;
    }
    return item.variant_name;
}

/**
 * Exact 2-decimal minor-unit line subtotal calculation to avoid binary float drift.
 */
export function computeLineSubtotal(quantity: number, unitPrice: string | number | null): number {
    if (unitPrice === null || unitPrice === undefined) return 0;
    const pricePaisa = Math.round(Number(unitPrice) * 100);
    const qtyMilli = Math.round(quantity * 1000);
    return Math.round((pricePaisa * qtyMilli) / 1000) / 100;
}

export function countDecimalPlaces(raw: string): number {
    const trimmed = raw.trim().replace(/0+$/, '');
    const dotIdx = trimmed.indexOf('.');
    if (dotIdx === -1) return 0;
    return Math.max(0, trimmed.length - dotIdx - 1);
}

export function getEffectiveAvailability(item: PosCatalogItem): {
    status: PosAvailabilityStatus | 'price_not_configured';
    label: string;
    badgeClass: string;
    eligible: number;
    canSell: boolean;
} {
    const eligible = Number(item.eligible_quantity ?? item.available_quantity ?? 0);
    const hasPrice = item.price_status === 'resolved' && item.resolved_price !== null;
    const isBelowMinWholesale = item.price_status === 'below_wholesale_minimum';
    const rawStatus = item.availability_status;

    if (!item.stock_initialized || rawStatus === 'not_initialized') {
        return {
            status: 'not_initialized',
            label: 'Not Initialized',
            badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/25',
            eligible,
            canSell: false,
        };
    }

    if (rawStatus === 'fully_restricted') {
        return {
            status: 'fully_restricted',
            label: 'Restricted Stock',
            badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
            eligible,
            canSell: false,
        };
    }

    if (eligible <= 0 || rawStatus === 'out_of_stock') {
        return {
            status: 'out_of_stock',
            label: 'Out of Stock',
            badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
            eligible,
            canSell: false,
        };
    }

    if (!hasPrice && !isBelowMinWholesale) {
        return {
            status: 'price_not_configured',
            label: item.resolved_tier === 'wholesale' ? 'No Wholesale Price' : 'Price Not Set',
            badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
            eligible,
            canSell: false,
        };
    }

    if (isBelowMinWholesale) {
        return {
            status: 'available',
            label: `Min ${item.minimum_quantity ?? '—'} ${item.unit_short_name}`,
            badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
            eligible,
            canSell: true,
        };
    }

    if (rawStatus === 'restricted') {
        return {
            status: 'restricted',
            label: `${eligible} ${item.unit_short_name} (Partial Restr.)`,
            badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
            eligible,
            canSell: true,
        };
    }

    if (rawStatus === 'low_stock') {
        return {
            status: 'low_stock',
            label: `Low: ${eligible} ${item.unit_short_name}`,
            badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
            eligible,
            canSell: true,
        };
    }

    return {
        status: 'available',
        label: `${eligible} ${item.unit_short_name}`,
        badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        eligible,
        canSell: true,
    };
}

export interface PosRepriceReviewLine {
    draft_line_id: string;
    name: string;
    variant_name: string;
    quantity: string;
    unit_short_name: string;
    previous_tier: string;
    proposed_tier: string;
    previous_unit_price: string | null;
    proposed_unit_price: string | null;
    previous_subtotal: string;
    proposed_subtotal: string;
    difference: string;
    reason: string;
    validation_status: PosLineValidationStatus;
    validation_message?: string | null;
    is_price_overridden: boolean;
    can_retain_existing: boolean;
}

export interface PosRepricePreview {
    has_changes: boolean;
    has_blocking_errors: boolean;
    previous_subtotal: string;
    proposed_subtotal: string;
    subtotal_difference: string;
    lines: PosRepriceReviewLine[];
    items: any[];
}
