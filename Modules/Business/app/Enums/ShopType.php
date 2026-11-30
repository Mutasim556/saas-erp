<?php

namespace Modules\Business\Enums;

enum ShopType: string
{
    case Retail = 'retail';
    case Wholesale = 'wholesale';
    case Both = 'both';
}
