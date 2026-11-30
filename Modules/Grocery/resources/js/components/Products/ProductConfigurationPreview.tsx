import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ProductTypeValue } from './ProductTypeSelector';

export interface UnitOption {
    id: number;
    name: string;
    short_name: string;
    unit_type: string;
    allow_decimal: boolean;
    decimal_precision: number;
}

interface ProductConfigurationPreviewProps {
    productType: ProductTypeValue;
    units: UnitOption[];
    baseUnitId: string;
    onBaseUnitChange: (id: string) => void;
    netContentQuantity: string;
    onNetContentQuantityChange: (val: string) => void;
    netContentUnitId: string;
    onNetContentUnitChange: (id: string) => void;
}

const LOOSE_COMPATIBLE = new Set(['weight', 'volume', 'count', 'length']);
const PACKAGED_COMPATIBLE = new Set(['package', 'count']);

export function ProductConfigurationPreview({
    productType,
    units,
    baseUnitId,
    onBaseUnitChange,
    netContentQuantity,
    onNetContentQuantityChange,
    netContentUnitId,
    onNetContentUnitChange,
}: ProductConfigurationPreviewProps) {
    const compatibleSet = productType === 'loose' ? LOOSE_COMPATIBLE : PACKAGED_COMPATIBLE;
    const compatibleUnits = units.filter((u) => compatibleSet.has(u.unit_type));
    const selectedBaseUnit = compatibleUnits.find((u) => String(u.id) === baseUnitId);

    const allowsFractional =
        productType === 'loose' &&
        selectedBaseUnit &&
        selectedBaseUnit.unit_type !== 'count' &&
        selectedBaseUnit.allow_decimal;

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">Inventory Unit & Quantity Configuration</CardTitle>
                <CardDescription>
                    Base inventory unit and optional net package content rules for {productType} products.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label>Base Inventory Unit *</Label>
                        <Select value={baseUnitId} onValueChange={onBaseUnitChange}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select base unit" />
                            </SelectTrigger>
                            <SelectContent>
                                {compatibleUnits.map((u) => (
                                    <SelectItem key={u.id} value={String(u.id)}>
                                        {u.name} ({u.short_name}) — {u.unit_type}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {selectedBaseUnit && (
                        <div className="flex flex-col justify-center rounded-lg border bg-muted/30 px-3 py-2 text-xs">
                            <div className="font-medium text-foreground">
                                Quantity Behavior:{' '}
                                {allowsFractional
                                    ? `Fractional allowed (up to ${selectedBaseUnit.decimal_precision} decimals)`
                                    : 'Whole-number quantities only'}
                            </div>
                            <div className="mt-1 flex gap-1.5">
                                <Badge variant="outline" className="capitalize">
                                    {selectedBaseUnit.unit_type}
                                </Badge>
                                <Badge variant="secondary">{selectedBaseUnit.short_name}</Badge>
                            </div>
                        </div>
                    )}
                </div>

                {productType === 'packaged' && (
                    <div className="grid gap-4 rounded-xl border bg-muted/20 p-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label>Net Content Quantity (Optional)</Label>
                            <Input
                                value={netContentQuantity}
                                onChange={(e) => onNetContentQuantityChange(e.target.value)}
                                placeholder="e.g. 1, 200, 500"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Net Content Unit (Optional)</Label>
                            <Select value={netContentUnitId} onValueChange={onNetContentUnitChange}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select content unit (e.g. g, mL, L)" />
                                </SelectTrigger>
                                <SelectContent>
                                    {units
                                        .filter((u) => u.unit_type === 'weight' || u.unit_type === 'volume')
                                        .map((u) => (
                                            <SelectItem key={u.id} value={String(u.id)}>
                                                {u.name} ({u.short_name})
                                            </SelectItem>
                                        ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
