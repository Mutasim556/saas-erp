<?php

namespace Modules\Business\Enums;

enum WarehouseType: string
{
    case SalesFloor = 'sales_floor';
    case Backroom = 'backroom';
    case CentralWarehouse = 'central_warehouse';
    case Godown = 'godown';
    case ColdStorage = 'cold_storage';
    case DistributionCenter = 'distribution_center';
    case Quarantine = 'quarantine';
    case DamagedStock = 'damaged_stock';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::SalesFloor => 'Sales Floor',
            self::Backroom => 'Backroom',
            self::CentralWarehouse => 'Central Warehouse',
            self::Godown => 'Godown',
            self::ColdStorage => 'Cold Storage',
            self::DistributionCenter => 'Distribution Center',
            self::Quarantine => 'Quarantine',
            self::DamagedStock => 'Damaged Stock',
            self::Other => 'Other',
        };
    }

    public function isEligibleForSale(): bool
    {
        return ! in_array($this, [self::Quarantine, self::DamagedStock], true);
    }
}
