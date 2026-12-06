export type PurchaseReportTab =
    | 'overview'
    | 'register'
    | 'periodic'
    | 'products'
    | 'suppliers'
    | 'price-history'
    | 'landed-cost'
    | 'receiving'
    | 'payments'
    | 'returns-discounts';

export interface SelectOption {
    value: string;
    label: string;
}

export interface PurchaseReportFilters {
    preset: string;
    from_date: string;
    to_date: string;
    supplier_id: number | null;
    warehouse_id: number | null;
    shop_id: number | null;
    product_id: number | null;
    search: string;
    granularity: string;
}

export interface PurchaseRegisterRow {
    id: number;
    invoice_number: string;
    supplier_invoice_number: string;
    invoice_date: string;
    due_date: string | null;
    supplier_name: string;
    warehouse_name: string;
    shop_name: string;
    item_count: number;
    gross_value: number | null;
    discount: number | null;
    tax: number | null;
    landed_expenses: number | null;
    net_total: number | null;
    status: string;
}

export interface PaginatedResult<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
}

export interface PurchaseDetailsPayload {
    id: number;
    invoice_number: string;
    supplier_invoice_number: string | null;
    invoice_date: string;
    supplier_name: string;
    warehouse_name: string;
    status: string;
    subtotal: number | null;
    discount_total: number | null;
    landed_expenses: number | null;
    total: number | null;
    items: Array<{
        id: number;
        product_name: string;
        sku: string;
        quantity: number;
        base_quantity: number;
        unit_purchase_price: number | null;
        gross_line_amount: number | null;
    }>;
}
