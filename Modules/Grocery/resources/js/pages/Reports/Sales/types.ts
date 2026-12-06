export type SalesReportTab =
    | 'overview'
    | 'register'
    | 'periodic'
    | 'products'
    | 'categories'
    | 'customers'
    | 'locations'
    | 'payments'
    | 'returns-discounts'
    | 'profitability';

export interface SelectOption {
    value: string;
    label: string;
}

export interface SalesReportFilters {
    preset: string;
    from_date: string;
    to_date: string;
    shop_id: number | null;
    warehouse_id: number | null;
    sales_type: string | null;
    category_id: number | null;
    brand_id: number | null;
    customer_id: number | null;
    customer_group_id: number | null;
    cashier_id: number | null;
    payment_method_id: number | null;
    settlement_status: string | null;
    search: string;
    granularity: string;
    sort_by: string;
    sort_dir: string;
}

export interface SalesRegisterRow {
    id: number;
    invoice_number: string;
    posted_at: string;
    customer_name: string;
    customer_type: string;
    shop_name: string;
    cashier_name: string;
    sale_type: string;
    item_count: number;
    gross_sales: number;
    discount: number;
    tax: number;
    original_total: number;
    return_adjustment: number;
    net_revenue: number;
    confirmed_settlement: number;
    outstanding_balance: number;
    payment_status: string;
    status: string;
    historical_cogs?: number;
    gross_profit?: number;
    gross_margin?: number | null;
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

export interface InvoiceDetailsPayload {
    id: number;
    invoice_number: string;
    posted_at: string;
    customer_name: string;
    shop_name: string;
    cashier_name: string;
    sale_type: string;
    status: string;
    payment_status: string;
    gross_subtotal: number;
    discount_total: number;
    tax_total: number;
    grand_total: number;
    paid_total: number;
    due_total: number;
    lines: Array<{
        id: number;
        product_name: string;
        sku: string;
        quantity: number;
        unit_price: number;
        discount_amount: number;
        line_total: number;
        total_cost?: number;
        gross_profit?: number;
    }>;
    payments: Array<{
        id: number;
        method: string;
        retained_amount: number;
        tendered_amount: number;
        change_amount: number;
        paid_at: string;
    }>;
}
