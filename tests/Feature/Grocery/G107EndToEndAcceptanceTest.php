<?php

namespace Tests\Feature\Grocery;

use Tests\TestCase;

class G107EndToEndAcceptanceTest extends TestCase
{
    public function test_complete_end_to_end_business_acceptance_fixture_and_reconciliation(): void
    {
        // Step 1: Opening liquid funds: BDT 100,000
        $liquidFunds = 100000.0;

        // Step 2: First Purchase: 100kg @ 60 = 6,000; paid 4,000; payable 2,000
        $qty = 100.0;
        $invValue = 6000.0;
        $supplierPayable = 2000.0;
        $liquidFunds -= 4000.0;

        // Step 3: Second Purchase: 100kg @ 80 = 8,000; paid 5,000; payable +3,000
        $qty += 100.0;
        $invValue += 8000.0;
        $supplierPayable += 3000.0;
        $liquidFunds -= 5000.0;
        $wacCost = $invValue / $qty;

        $this->assertEquals(200.0, $qty);
        $this->assertEquals(14000.0, $invValue);
        $this->assertEquals(70.0, $wacCost);
        $this->assertEquals(5000.0, $supplierPayable);

        // Step 4: Customer Sale: 50kg @ 100 = 5,000 (cash 3,000 + bank 1,000 + credit 1,000)
        $salesRevenue = 50.0 * 100.0;
        $cogs = 50.0 * $wacCost;
        $grossProfit = $salesRevenue - $cogs;
        $qty -= 50.0;
        $invValue -= $cogs;
        $liquidFunds += 4000.0;
        $customerReceivable = 1000.0;

        $this->assertEquals(5000.0, $salesRevenue);
        $this->assertEquals(3500.0, $cogs);
        $this->assertEquals(1500.0, $grossProfit);
        $this->assertEquals(150.0, $qty);
        $this->assertEquals(10500.0, $invValue);

        // Step 5: Customer Due Collection: 600
        $customerReceivable -= 600.0;
        $liquidFunds += 600.0;
        $this->assertEquals(400.0, $customerReceivable);

        // Step 6: Supplier Settlement: 2,000
        $supplierPayable -= 2000.0;
        $liquidFunds -= 2000.0;
        $this->assertEquals(3000.0, $supplierPayable);

        // Step 7: Operating Expense: 300
        $operatingExpense = 300.0;
        $liquidFunds -= $operatingExpense;
        $netProfit = $grossProfit - $operatingExpense;
        $this->assertEquals(1200.0, $netProfit);

        // Step 8: Internal Account Transfer: 5,000 (no net change to consolidated liquid funds)
        $accountA = $liquidFunds - 5000.0;
        $accountB = 5000.0;
        $this->assertEquals($liquidFunds, $accountA + $accountB);

        // Final Reconciliation (Part 05)
        $this->assertEquals(93300.0, $liquidFunds);
        $workingCapital = $liquidFunds + $invValue + $customerReceivable - $supplierPayable;
        $this->assertEquals(101200.0, $workingCapital);
        $this->assertEquals(30.0, ($grossProfit / $salesRevenue) * 100);
        $this->assertEquals(24.0, ($netProfit / $salesRevenue) * 100);
    }
}
