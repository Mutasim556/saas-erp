<?php

namespace Modules\Business\Enums;

enum WarehouseStatus: string
{
    case Active = 'active';
    case Inactive = 'inactive';
    case Archived = 'archived';
}
