// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/InvoiceToken.sol";

/**
 * @title E2ETest
 * @notice Full end-to-end local test. Run with:
 *   forge test --match-contract E2ETest -vvv
 */
contract E2ETest is Test {

    InvoiceToken token;
    address seller   = address(0xA);
    address investor = address(0xB);

    // ─── Setup ───────────────────────────────────────────────────────────────
    function setUp() public {
        token = new InvoiceToken(address(0)); // forwarder=0 bypasses auth on Anvil
        vm.deal(seller,   10 ether);
        vm.deal(investor, 10 ether);
    }

    // ─── Report Builders ─────────────────────────────────────────────────────
    function _tokRep(uint256 amount, uint256 score, uint256 due) internal view returns (bytes memory) {
        return bytes.concat(
            bytes1(0x00),
            abi.encode("QmHashTest", "TestCorp", amount, due, score, seller)
        );
    }

    function _relRep(uint256 id) internal pure returns (bytes memory) {
        return bytes.concat(bytes1(0x01), abi.encode(id));
    }

    function _riskRep(uint256 id, uint256 score) internal pure returns (bytes memory) {
        return bytes.concat(bytes1(0x02), abi.encode(id, score));
    }

    // ═══════════════════════════════════════════════════════════════════════
    // Full E2E — Single invoice: Tokenize → Purchase → CRON → Liquidation → Claim
    // ═══════════════════════════════════════════════════════════════════════

    function test_e2e_liquidationPath() public {
        emit log("==== E2E: Liquidation Path ====");

        // ── 1. Tokenize ──────────────────────────────────────────────────────
        emit log("STEP 1: Tokenize invoice #1 (risk=45)");
        uint256 due = block.timestamp + 30 days;
        token.onReport("", _tokRep(1 ether, 45, due));

        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertEq(inv.amount, 1 ether,  "amount");
        assertEq(inv.riskScore, 45,    "riskScore");
        assertFalse(inv.isPaid,        "not paid");
        assertFalse(inv.isLiquidated,  "not liquidated");
        emit log("  [PASS] Invoice #1 tokenized");

        // ── 2. Purchase ───────────────────────────────────────────────────────
        emit log("STEP 2: Purchase invoice #1");
        uint256 advance = (1 ether * 85) / 100; // risk 45 → 85% advance
        uint256 sellerBal = seller.balance;

        vm.prank(investor);
        token.purchaseInvoice{value: advance}(1);

        assertEq(token.invoiceToInvestor(1), investor, "investor assigned");
        assertGt(seller.balance, sellerBal,            "seller received funds");
        emit log("  [PASS] Invoice #1 purchased by investor");

        // ── 3. CRON: safe risk update (no liquidation) ────────────────────────
        emit log("STEP 3: CRON risk update 45->55 (no liquidation)");
        token.onReport("", _riskRep(1, 55));

        InvoiceToken.Invoice memory inv3 = token.getInvoice(1);
        assertEq(inv3.riskScore, 55,    "score updated to 55");
        assertFalse(inv3.isLiquidated,  "NOT liquidated at 55");
        emit log("  [PASS] Score=55, no liquidation");

        // ── 4. CRON: liquidation trigger (score crosses 80) ───────────────────
        emit log("STEP 4: CRON risk update 55->85 (triggers liquidation)");
        token.onReport("", _riskRep(1, 85));

        InvoiceToken.Invoice memory inv4 = token.getInvoice(1);
        assertEq(inv4.riskScore, 85,                                "score=85");
        assertTrue(inv4.isLiquidated,                               "IS liquidated");
        uint256 expectedLiqPrice = (1 ether * 8500) / 10000;
        assertEq(inv4.liquidationPrice, expectedLiqPrice,           "liqPrice=85% face");
        emit log("  [PASS] Score=85, auto-liquidated, liqPrice correct");

        // Verify blocked paths
        vm.expectRevert(InvoiceToken.InvoiceLiquidated.selector);
        vm.prank(investor);
        token.purchaseInvoice{value: 1 ether}(1);
        emit log("  [PASS] purchaseInvoice blocked on liquidated invoice");

        vm.expectRevert(InvoiceToken.InvoiceLiquidated.selector);
        token.requestSettlement(1, "blocked");
        emit log("  [PASS] requestSettlement blocked on liquidated invoice");

        // ── 5. Claim Liquidation ──────────────────────────────────────────────
        emit log("STEP 5: Claim liquidation");
        vm.deal(address(token), expectedLiqPrice); // fund contract for payout

        uint256 invBalBefore = investor.balance;
        vm.prank(investor);
        token.claimLiquidation(1);

        InvoiceToken.Invoice memory inv5 = token.getInvoice(1);
        assertTrue(inv5.isPaid,                        "isPaid after claim");
        assertEq(investor.balance, invBalBefore + expectedLiqPrice, "payout received");
        emit log("  [PASS] Liquidation claimed, investor paid");

        // Double-claim reverts
        vm.expectRevert(InvoiceToken.InvoiceAlreadyPaid.selector);
        vm.prank(investor);
        token.claimLiquidation(1);
        emit log("  [PASS] Double claim reverts");

        emit log("==== LIQUIDATION PATH: ALL PASS ====");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // Full E2E — Settlement path: Tokenize → Request Settlement → Release
    // ═══════════════════════════════════════════════════════════════════════

    function test_e2e_settlementPath() public {
        emit log("==== E2E: Settlement Path ====");

        // ── 6. Tokenize invoice #2 ────────────────────────────────────────────
        emit log("STEP 6: Tokenize invoice #2 (risk=20, low risk)");
        uint256 due2 = block.timestamp + 30 days;
        token.onReport("", bytes.concat(
            bytes1(0x00),
            abi.encode("QmHash002", "SupplyChain LLC", 2 ether, due2, 20, seller)
        ));

        InvoiceToken.Invoice memory inv2 = token.getInvoice(1);
        assertEq(inv2.amount, 2 ether, "amount=2e");
        assertEq(inv2.riskScore, 20,   "risk=20");
        emit log("  [PASS] Invoice #2 tokenized");

        // ── 7. Request Settlement ──────────────────────────────────────────────
        emit log("STEP 7: Request settlement");
        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.SettlementRequested(1, "Due date reached");
        token.requestSettlement(1, "Due date reached");
        emit log("  [PASS] SettlementRequested event emitted");

        // ── 8. Trigger Settlement via onReport(0x01) ───────────────────────────
        emit log("STEP 8: Trigger settlement (warp past due date, onReport 0x01)");
        vm.warp(block.timestamp + 31 days);
        token.onReport("", _relRep(1));

        InvoiceToken.Invoice memory invSettled = token.getInvoice(1);
        assertTrue(invSettled.isPaid,       "isPaid = true");
        assertFalse(invSettled.isLiquidated,"NOT liquidated");
        emit log("  [PASS] Invoice settled, isPaid=true");

        // Double settlement reverts
        vm.expectRevert(InvoiceToken.InvoiceAlreadyPaid.selector);
        token.onReport("", _relRep(1));
        emit log("  [PASS] Double settlement reverts");

        emit log("==== SETTLEMENT PATH: ALL PASS ====");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // CRON: Verify risk-score-only update (no liquidation) works in isolation
    // ═══════════════════════════════════════════════════════════════════════

    function test_e2e_cronRiskUpdate_noLiquidation() public {
        emit log("==== E2E: CRON safe update only ====");
        uint256 due = block.timestamp + 30 days;
        token.onReport("", _tokRep(1 ether, 30, due));

        // CRON: update to 79 (just below threshold)
        token.onReport("", _riskRep(1, 79));
        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertEq(inv.riskScore, 79,    "score=79");
        assertFalse(inv.isLiquidated,  "NOT liquidated at 79");
        emit log("  [PASS] CRON score=79, no liquidation (threshold is 80)");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // Verify forwarder auth (Anvil uses address(0) bypass)
    // ═══════════════════════════════════════════════════════════════════════

    function test_e2e_forwarderAuth_bypassed() public {
        emit log("==== E2E: Forwarder bypass on Anvil ====");
        // address(0) forwarder means any caller can call onReport
        uint256 due = block.timestamp + 10 days;
        vm.prank(address(0xDEAD)); // random caller
        token.onReport("", _tokRep(0.5 ether, 10, due));
        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertEq(inv.amount, 0.5 ether, "tokenized by anyone with forwarder=0");
        emit log("  [PASS] Forwarder=0 allows any caller (expected for Anvil)");
    }
}
