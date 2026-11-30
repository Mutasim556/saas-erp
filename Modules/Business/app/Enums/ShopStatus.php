<?php

namespace Modules\Business\Enums;

enum ShopStatus: string
{
    case Active = 'active';
    case Inactive = 'inactive';
    case Archived = 'archived';
}
