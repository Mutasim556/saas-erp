<?php

namespace Modules\Grocery\Enums;

enum BatchStatus: string
{
    case Active = 'active';
    case Blocked = 'blocked';
    case Archived = 'archived';

    public function label(): string
    {
        return match ($this) {
            self::Active => 'Active',
            self::Blocked => 'Blocked',
            self::Archived => 'Archived',
        };
    }
}
