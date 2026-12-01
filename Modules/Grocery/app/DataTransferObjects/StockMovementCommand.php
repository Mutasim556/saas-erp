<?php

namespace Modules\Grocery\DataTransferObjects;

use DateTimeInterface;
use Modules\Grocery\Enums\StockMovementType;

readonly class StockMovementCommand
{
    public function __construct(
        public int $businessId,
        public int $actorId,
        public int $variantId,
        public int $warehouseId,
        public StockMovementType $movementType,
        public string $quantity,
        public int $unitId,
        public string $sourceType,
        public int $sourceId,
        public string $idempotencyKey,
        public ?int $sourceLineId = null,
        public ?string $movementGroupId = null,
        public ?DateTimeInterface $occurredAt = null,
        public ?string $notes = null,
        public ?string $directionOverride = null,
    ) {}

    public function direction(): string
    {
        return $this->directionOverride ?? $this->movementType->defaultDirection();
    }

    public function payloadHash(): string
    {
        return hash('sha256', json_encode([
            $this->businessId,
            $this->variantId,
            $this->warehouseId,
            $this->movementType->value,
            $this->direction(),
            $this->quantity,
            $this->unitId,
            $this->sourceType,
            $this->sourceId,
            $this->sourceLineId,
        ]));
    }
}
