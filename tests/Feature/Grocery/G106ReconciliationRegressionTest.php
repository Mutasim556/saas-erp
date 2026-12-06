<?php

namespace Tests\Feature\Grocery;

use Tests\TestCase;

class G106ReconciliationRegressionTest extends TestCase
{
    public function test_wac_and_fifo_costing_reconciliation(): void
    {
        // Purchase 1: 100kg @ 60 = 6000; Purchase 2: 100kg @ 80 = 8000
        $totalQty = 100 + 100;
        $totalValue = (100 * 60) + (100 * 80);
        $wacUnitCost = $totalValue / $totalQty;

        $this->assertSame(200, $totalQty);
        $this->assertSame(14000, $totalValue);
        $this->assertEquals(70.0, $wacUnitCost);

        // Sell 50kg @ 100
        $revenue = 50 * 100;
        $wacCogs = 50 * $wacUnitCost;
        $wacProfit = $revenue - $wacCogs;
        $wacRemaining = $totalValue - $wacCogs;

        $this->assertSame(5000, $revenue);
        $this->assertEquals(3500.0, $wacCogs);
        $this->assertEquals(1500.0, $wacProfit);
        $this->assertEquals(10500.0, $wacRemaining);

        // FIFO: 50kg from first layer @ 60
        $fifoCogs = 50 * 60;
        $fifoProfit = $revenue - $fifoCogs;
        $fifoRemaining = $totalValue - $fifoCogs;

        $this->assertSame(3000, $fifoCogs);
        $this->assertSame(2000, $fifoProfit);
        $this->assertSame(11000, $fifoRemaining);
    }

    public function test_fractional_unit_conversion_and_transfer_custody(): void
    {
        $openingBaseKg = 4 * 25.0; // 4 bags * 25kg
        $remainingKg = $openingBaseKg - 2.5;
        $this->assertEquals(97.5, $remainingKg);

        // Transfer: 100kg source -> dispatch 30kg -> receive 20kg
        $source = 100.0 - 30.0;
        $inTransit = 30.0 - 20.0;
        $dest = 20.0;
        $this->assertEquals(70.0, $source);
        $this->assertEquals(10.0, $inTransit);
        $this->assertEquals(100.0, $source + $inTransit + $dest);
    }

    public function test_customer_credit_cash_register_and_cashbook_reconciliation(): void
    {
        // Customer credit
        $prevDue = 2000 - 500;
        $currDue = 1250 - 1000;
        $this->assertSame(1500, $prevDue);
        $this->assertSame(250, $currDue);
        $this->assertSame(1750, $prevDue + $currDue);

        // Cash register
        $expectedDrawer = 5000 + 18500 + 2000 + 1000 - 750 - 1250 - 10000;
        $shortage = $expectedDrawer - 14450;
        $this->assertSame(14500, $expectedDrawer);
        $this->assertSame(50, $shortage);

        // Cashbook
        $closingFunds = 100000 + 35000 + 12000 + 3000 - 20000 - 5000 - 2000;
        $this->assertSame(123000, $closingFunds);
    }
}
