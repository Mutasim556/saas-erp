<?php

namespace Modules\Grocery\Enums;

enum StockMovementType: string
{
    case OpeningStock = 'opening_stock';
    case PurchaseReceipt = 'purchase_receipt';
    case PurchaseReturn = 'purchase_return';
    case Sale = 'sale';
    case SalesReturn = 'sales_return';
    case TransferOut = 'transfer_out';
    case TransferIn = 'transfer_in';
    case AdjustmentIn = 'adjustment_in';
    case AdjustmentOut = 'adjustment_out';
    case Damage = 'damage';
    case Expiry = 'expiry';
    case Wastage = 'wastage';
    case RepackIn = 'repack_in';
    case RepackOut = 'repack_out';
    case Reversal = 'reversal';

    public function defaultDirection(): string
    {
        return match ($this) {
            self::OpeningStock,
            self::PurchaseReceipt,
            self::SalesReturn,
            self::TransferIn,
            self::AdjustmentIn,
            self::RepackIn => 'in',
            self::PurchaseReturn,
            self::Sale,
            self::TransferOut,
            self::AdjustmentOut,
            self::Damage,
            self::Expiry,
            self::Wastage,
            self::RepackOut => 'out',
            self::Reversal => 'in',
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::OpeningStock => 'Opening Stock',
            self::PurchaseReceipt => 'Purchase Receipt',
            self::PurchaseReturn => 'Purchase Return',
            self::Sale => 'Sale',
            self::SalesReturn => 'Sales Return',
            self::TransferOut => 'Transfer Out',
            self::TransferIn => 'Transfer In',
            self::AdjustmentIn => 'Adjustment In',
            self::AdjustmentOut => 'Adjustment Out',
            self::Damage => 'Damage',
            self::Expiry => 'Expiry',
            self::Wastage => 'Wastage',
            self::RepackIn => 'Repack In',
            self::RepackOut => 'Repack Out',
            self::Reversal => 'Reversal',
        };
    }

    public function labelBn(): string
    {
        return match ($this) {
            self::OpeningStock => 'প্রারম্ভিক মজুদ',
            self::PurchaseReceipt => 'ক্রয় গ্রহণ',
            self::PurchaseReturn => 'ক্রয় ফেরত',
            self::Sale => 'বিক্রয়',
            self::SalesReturn => 'বিক্রয় ফেরত',
            self::TransferOut => 'স্থানান্তর বহির্গমন',
            self::TransferIn => 'স্থানান্তর আগমন',
            self::AdjustmentIn => 'সমন্বয় বৃদ্ধি',
            self::AdjustmentOut => 'সমন্বয় হ্রাস',
            self::Damage => 'ক্ষতিগ্রস্ত',
            self::Expiry => 'মেয়াদোত্তীর্ণ',
            self::Wastage => 'অপচয়',
            self::RepackIn => 'রিপ্যাক আগমন',
            self::RepackOut => 'রিপ্যাক বহির্গমন',
            self::Reversal => 'রিভার্সাল',
        };
    }
}
