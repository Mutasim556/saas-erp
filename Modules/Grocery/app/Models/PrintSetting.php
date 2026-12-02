<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;

class PrintSetting extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_print_settings';

    protected $fillable = [
        'business_id',
        'shop_id',
        'business_name_en',
        'business_name_bn',
        'logo_path',
        'show_logo',
        'address_en',
        'address_bn',
        'phone',
        'email',
        'website',
        'tax_registration_no',
        'accent_color',
        'default_paper_size',
        'default_language',
        'numeral_style',
        'default_copy_mode',
        'default_copy_count',
        'auto_open_print_dialog',
        'a4_margin_top_mm',
        'a4_margin_right_mm',
        'a4_margin_bottom_mm',
        'a4_margin_left_mm',
        'thermal_80_width_mm',
        'thermal_80_margin_mm',
        'thermal_58_width_mm',
        'thermal_58_margin_mm',
        'show_product_bangla_name',
        'show_sku',
        'show_product_barcode',
        'show_discount_detail',
        'show_customer_account_summary',
        'show_signatures',
        'show_invoice_barcode',
        'show_qr_code',
        'header_message',
        'footer_message',
        'thank_you_message',
        'thank_you_message_bn',
        'return_policy_text',
        'customer_signature_label',
        'authorized_signature_label',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'show_logo' => 'boolean',
            'auto_open_print_dialog' => 'boolean',
            'show_product_bangla_name' => 'boolean',
            'show_sku' => 'boolean',
            'show_product_barcode' => 'boolean',
            'show_discount_detail' => 'boolean',
            'show_customer_account_summary' => 'boolean',
            'show_signatures' => 'boolean',
            'show_invoice_barcode' => 'boolean',
            'show_qr_code' => 'boolean',
            'default_copy_count' => 'integer',
            'a4_margin_top_mm' => 'float',
            'a4_margin_right_mm' => 'float',
            'a4_margin_bottom_mm' => 'float',
            'a4_margin_left_mm' => 'float',
            'thermal_80_width_mm' => 'float',
            'thermal_80_margin_mm' => 'float',
            'thermal_58_width_mm' => 'float',
            'thermal_58_margin_mm' => 'float',
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }
}
