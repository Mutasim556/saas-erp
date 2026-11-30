<?php

namespace Modules\Business\Enums;

enum BusinessStatus: string
{
    case Active = 'active';
    case Inactive = 'inactive';
    case Archived = 'archived';
}
