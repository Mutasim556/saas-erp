import { type ModuleShellConfig, type NavSection } from '@/types/navigation';
import {
    BarChart3,
    Boxes,
    LayoutDashboard,
    Package,
    Settings,
    ShoppingBag,
    ShoppingBasket,
    ShoppingCart,
    Truck,
    Users,
    Wallet,
} from 'lucide-react';

export const groceryNavSections: NavSection[] = [
    {
        label: 'WORKSPACE',
        items: [
            {
                title: 'Dashboard',
                href: '/grocery',
                icon: LayoutDashboard,
            },
        ],
    },
    {
        label: 'PRODUCT MANAGEMENT',
        groups: [
            {
                title: 'Products',
                icon: Package,
                defaultOpen: false,
                items: [
                    { title: 'Products', href: '/grocery/products', permission: 'grocery.products.view' },
    { title: 'Product Attributes', href: '/grocery/product-attributes', permission: 'grocery.products.view' },
    { title: 'SKU Management', href: '/grocery/skus', permission: 'grocery.products.view' },
    { title: 'SKU Settings', href: '/grocery/skus/settings', permission: 'grocery.products.create' },
    { title: 'Barcode Management', href: '/grocery/barcodes', permission: 'grocery.products.view' },
    { title: 'Barcode Lookup', href: '/grocery/barcodes/lookup', permission: 'grocery.products.view' },
    { title: 'Product Pricing', href: '/grocery/pricing', permission: 'grocery.products.view' },
    { title: 'Pricing Policies', href: '/grocery/pricing-policies', permission: 'grocery.products.view' },
    { title: 'Shop Pricing', href: '/grocery/shop-pricing', permission: 'grocery.products.view' },
    { title: 'Price Comparison', href: '/grocery/shop-pricing/comparison', permission: 'grocery.products.view' },
    { title: 'Pending Price Changes', href: '/grocery/price-approvals', permission: 'grocery.products.view' },
    { title: 'Categories', href: '/grocery/categories', permission: 'grocery.categories.view' },
                    { title: 'Subcategories', href: '/grocery/subcategories', permission: 'grocery.subcategories.view' },
                    { title: 'Brands', href: '/grocery/brands', permission: 'grocery.brands.view' },
                    { title: 'Units and Conversions', href: '/grocery/units', permission: 'grocery.units.view' },
                    { title: 'Unit Conversions', href: '/grocery/unit-conversions', permission: 'grocery.unit-conversions.view' },
                    { title: 'Import Products', href: '/grocery/products/import', permission: 'grocery.products.create' },
                    { title: 'Import History', href: '/grocery/products/import-history', permission: 'grocery.products.view' },
                    { title: 'Barcode Labels', href: null, disabled: true, badge: 'Soon', permission: 'grocery.labels.view' },
                ],
            },
        ],
    },
    {
        label: 'BUSINESS OPERATIONS',
        groups: [
            {
                title: 'Purchases',
                icon: ShoppingBag,
                defaultOpen: false,
                items: [
                    { title: 'Purchase List', href: '/grocery/purchases', permission: 'grocery.products.view' },
                    { title: 'New Purchase', href: '/grocery/purchases/create', permission: 'grocery.products.create' },
                    { title: 'Purchase Orders', href: '/grocery/purchase-orders', permission: 'grocery.products.view' },
                    { title: 'Goods Receiving', href: '/grocery/goods-receiving', permission: 'grocery.products.view' },
                    { title: 'Purchase Returns', href: '/grocery/purchase-returns', permission: 'grocery.products.view' },
                ],
            },
            {
                title: 'Sales',
                icon: ShoppingCart,
                defaultOpen: false,
                items: [
                    { title: 'Point of Sale', href: '/grocery/pos', permission: 'grocery.pos.access' },
                    { title: 'Sales List', href: '/grocery/sales-invoices', permission: 'grocery.products.view' },
                    { title: 'New Sale', href: '/grocery/pos', permission: 'grocery.pos.access' },
                    { title: 'Held Sales', href: '/grocery/held-sales', permission: 'grocery.products.view' },
                    { title: 'Sales Returns', href: '/grocery/sales-returns', permission: 'grocery.products.view' },
                ],
            },
            {
                title: 'Inventory',
                icon: Boxes,
                defaultOpen: false,
                items: [
                    { title: 'Inventory Overview', href: '/grocery/inventory', permission: 'grocery.products.view' },
                    { title: 'Current Stock', href: '/grocery/current-stock', permission: 'grocery.products.view' },
                    { title: 'Stock Ledger', href: '/grocery/stock-ledger', permission: 'grocery.products.view' },
                    { title: 'Inventory Valuation', href: '/grocery/valuation', permission: 'grocery.products.create' },
                    { title: 'Stock Movements', href: '/grocery/inventory/movements', permission: 'grocery.products.view' },
                    { title: 'Stock Balances', href: '/grocery/inventory/balances', permission: 'grocery.products.view' },
                    { title: 'Stock Reconciliation', href: '/grocery/inventory/reconciliation', permission: 'grocery.products.view' },
                    { title: 'Stock Safety', href: '/grocery/stock-safety', permission: 'grocery.products.view' },
                    { title: 'Opening Stock', href: '/grocery/opening-stock', permission: 'grocery.products.create' },
                    { title: 'Warehouses', href: '/businesses/warehouses', permission: 'grocery.warehouses.view' },
                    { title: 'Stock Transfers', href: '/grocery/stock-transfers', permission: 'grocery.products.view' },
                    { title: 'In-Transit Stock', href: '/grocery/in-transit-stock', permission: 'grocery.products.view' },
                    { title: 'Stock Adjustments', href: '/grocery/stock-adjustments', permission: 'grocery.adjustments.view' },
                    { title: 'Physical Stock Count', href: '/grocery/stock-counts', permission: 'grocery.counts.view' },
                    { title: 'Batch Management', href: '/grocery/batches', permission: 'grocery.products.view' },
                    { title: 'Repacking', href: null, disabled: true, badge: 'Soon', permission: 'grocery.repacking.view' },
                    { title: 'Damaged Stock', href: '/grocery/damaged-stock', permission: 'grocery.products.view' },
                    { title: 'Waste Management', href: '/grocery/wastage', permission: 'grocery.products.view' },
                    { title: 'Repacking', href: '/grocery/repacking', permission: 'grocery.products.view' },
                    { title: 'Barcode Labels', href: '/grocery/barcode-labels', permission: 'grocery.products.view' },
                    { title: 'Reorder Management', href: '/grocery/reorder-management', permission: 'grocery.products.view' },
                    { title: 'Expiry Management', href: '/grocery/expiry', permission: 'grocery.products.view' },
                    { title: 'Expired Stock Write-off', href: '/grocery/expiry-write-offs', permission: 'grocery.products.view' },
                    { title: 'Low Stock Alerts', href: '/grocery/low-stock', permission: 'grocery.products.view' },
                ],
            },
        ],
    },
    {
        label: 'RELATIONSHIPS',
        groups: [
            {
                title: 'Customers',
                icon: Users,
                defaultOpen: false,
                items: [
                    { title: 'Customer List', href: '/grocery/customers', permission: 'grocery.customers.view' },
                    { title: 'New Customer', href: '/grocery/customers/create', permission: 'grocery.customers.create' },
                    { title: 'Customer Groups', href: '/grocery/customer-groups', permission: 'grocery.customers.view' },
                    { title: 'Opening Balance', href: '/grocery/customer-opening-balances', permission: 'grocery.customers.create' },
                    { title: 'Credit Limits', href: '/grocery/customer-credit-limits', permission: 'grocery.customers.view' },
                    { title: 'Customer Ledger', href: '/grocery/customers/ledger', permission: 'grocery.customers.ledger' },
                    { title: 'Due Collection', href: '/grocery/customer-collections', permission: 'grocery.customers.collect' },
                    { title: 'Customer Statements', href: '/grocery/customers/statements', permission: 'grocery.customers.view' },
                ],
            },
            {
                title: 'Suppliers',
                icon: Truck,
                defaultOpen: false,
                items: [
                    { title: 'Supplier List', href: '/grocery/suppliers', permission: 'grocery.products.view' },
                    { title: 'New Supplier', href: '/grocery/suppliers/create', permission: 'grocery.products.create' },
                    { title: 'Opening Balance', href: '/grocery/supplier-opening-balances', permission: 'grocery.products.create' },
                    { title: 'Supplier Ledger', href: '/grocery/suppliers/ledger', permission: 'grocery.products.view' },
                    { title: 'Supplier Payments', href: '/grocery/suppliers/payments', permission: 'grocery.products.view' },
                ],
            },
        ],
    },
    {
        label: 'FINANCIAL MANAGEMENT',
        groups: [
            {
                title: 'Accounts',
                icon: Wallet,
                defaultOpen: false,
                items: [
                    { title: 'Expenses', href: '/grocery/expenses', permission: 'grocery.expenses.view' },
                    { title: 'Expense Categories', href: '/grocery/expenses/categories', permission: 'grocery.expenses.view' },
                    { title: 'Expense Reports', href: '/grocery/expenses/reports', permission: 'grocery.expenses.view' },
                    { title: 'Cashbook', href: null, disabled: true, badge: 'Soon', permission: 'grocery.cashbook.view' },
                    { title: 'Payments', href: '/grocery/sales-payments', permission: 'grocery.products.view' },
                    { title: 'Cash Registers', href: null, disabled: true, badge: 'Soon', permission: 'grocery.registers.view' },
                    { title: 'Daily Closing', href: null, disabled: true, badge: 'Soon', permission: 'grocery.closing.view' },
                ],
            },
        ],
    },
    {
        label: 'ANALYTICS',
        groups: [
            {
                title: 'Reports',
                icon: BarChart3,
                defaultOpen: false,
                items: [
                    { title: 'Sales Reports', href: null, disabled: true, badge: 'Soon', permission: 'grocery.reports.sales' },
                    { title: 'Purchase Reports', href: null, disabled: true, badge: 'Soon', permission: 'grocery.reports.purchases' },
                    { title: 'Inventory Reports', href: null, disabled: true, badge: 'Soon', permission: 'grocery.reports.inventory' },
                    { title: 'Profit Reports', href: null, disabled: true, badge: 'Soon', permission: 'grocery.reports.profit' },
                    { title: 'Customer Due Reports', href: null, disabled: true, badge: 'Soon', permission: 'grocery.reports.customer_dues' },
                    { title: 'Supplier Due Reports', href: null, disabled: true, badge: 'Soon', permission: 'grocery.reports.supplier_dues' },
                ],
            },
        ],
    },
    {
        label: 'ADMINISTRATION',
        groups: [
            {
                title: 'Settings',
                icon: Settings,
                defaultOpen: false,
                items: [
                    { title: 'Tax & VAT Settings', href: '/grocery/settings/tax', permission: 'grocery.products.view' },
                    { title: 'Payment Settings', href: '/grocery/settings/payments', permission: 'grocery.products.view' },
                    { title: 'Print & Invoice Settings', href: '/grocery/settings/printing', permission: 'grocery.products.view' },
                    { title: 'Grocery Settings', href: null, disabled: true, badge: 'Soon', permission: 'grocery.settings.manage' },
                    { title: 'Shops', href: '/businesses/shops', permission: 'business.shops.view' },
                    { title: 'Employees', href: null, disabled: true, badge: 'Soon', permission: 'business.employees.view' },
                    { title: 'Roles and Permissions', href: null, disabled: true, badge: 'Soon', permission: 'business.roles.view' },
                ],
            },
        ],
    },
];

export const groceryShellConfig: ModuleShellConfig = {
    name: 'Grocery',
    identifier: 'grocery',
    icon: ShoppingBasket,
    accentColorVar: '--grocery-primary',
    homeHref: '/grocery',
    navSections: groceryNavSections,
    availableModules: [
        {
            name: 'Grocery',
            identifier: 'grocery',
            href: '/grocery',
            icon: ShoppingBasket,
        },
    ],
};
