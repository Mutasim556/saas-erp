<?php

namespace Modules\Grocery\Enums;

enum CategoryStatus: string
{
    case Active = 'active';
    case Inactive = 'inactive';
    case Archived = 'archived';
}
