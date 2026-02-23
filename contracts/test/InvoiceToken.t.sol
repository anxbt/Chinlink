// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/InvoiceToken.sol";

contract InvoiceTokenTest is Test {
    InvoiceToken public token;
    address public seller = address(0xA);
    address public investor = address(0xB);
    address public debtor = address(0xC);

    // Default test invoice parameters
    string constant IPFS_HASH = "QmX5bToHfKxjKXK2mfK2m";
    string constant DEBTOR_NAME = "AcmeCorp";
    uint256 constant AMOUNT = 1 ether;
    uint256 constant RISK_SCORE = 45;

    function setUp() public {
        // Deploy with address(0) forwarder to bypass auth (local testing)
        token = new InvoiceToken(address(0));
        // Fund accounts
        vm.deal(seller, 10 ether);
        vm.deal(investor, 10 ether);
    }

    // ─── Helpers ────────────────────────────────────────────────────────

    function _dueDate() internal view returns (uint256) {
        return block.timestamp + 30 days;
    }

    function _buildTokenizeReport(
        string memory ipfsHash,
        string memory debtorName,
        uint256 amount,
        uint256 dueDate,
        uint256 riskScore,
        address _seller
    ) internal pure returns (bytes memory) {
        return bytes.concat(
            bytes1(0x00),
            abi.encode(ipfsHash, debtorName, amount, dueDate, riskScore, _seller)
        );
    }

    function _buildReleaseReport(uint256 invoiceId) internal pure returns (bytes memory) {
        return bytes.concat(
            bytes1(0x01),
            abi.encode(invoiceId)
        );
    }

    function _buildUpdateRiskReport(uint256 invoiceId, uint256 newScore) internal pure returns (bytes memory) {
        return bytes.concat(
            bytes1(0x02),
            abi.encode(invoiceId, newScore)
        );
    }

    function _tokenizeDefaultInvoice() internal returns (uint256) {
        bytes memory report = _buildTokenizeReport(
            IPFS_HASH, DEBTOR_NAME, AMOUNT, _dueDate(), RISK_SCORE, seller
        );
        token.onReport("", report);
        return 1; // First invoice ID
    }

    // ─── Tokenization Tests ─────────────────────────────────────────────

    function test_tokenizeInvoice_success() public {
        uint256 dueDate = _dueDate();
        bytes memory report = _buildTokenizeReport(
            IPFS_HASH, DEBTOR_NAME, AMOUNT, dueDate, RISK_SCORE, seller
        );

        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.InvoiceTokenized(1, DEBTOR_NAME, AMOUNT, RISK_SCORE, 85);

        token.onReport("", report);

        // Verify storage
        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertEq(inv.ipfsHash, IPFS_HASH);
        assertEq(inv.debtorName, DEBTOR_NAME);
        assertEq(inv.amount, AMOUNT);
        assertEq(inv.dueDate, dueDate);
        assertEq(inv.riskScore, RISK_SCORE);
        assertFalse(inv.isPaid);
        assertEq(inv.seller, seller);
        assertEq(token.nextInvoiceId(), 2);
    }

    function test_tokenizeInvoice_revertsOnZeroAmount() public {
        bytes memory report = _buildTokenizeReport(
            IPFS_HASH, DEBTOR_NAME, 0, _dueDate(), RISK_SCORE, seller
        );

        vm.expectRevert(InvoiceToken.ZeroAmount.selector);
        token.onReport("", report);
    }

    function test_tokenizeInvoice_revertsOnInvalidRiskScore() public {
        bytes memory report = _buildTokenizeReport(
            IPFS_HASH, DEBTOR_NAME, AMOUNT, _dueDate(), 101, seller
        );

        vm.expectRevert(InvoiceToken.InvalidRiskScore.selector);
        token.onReport("", report);
    }

    function test_tokenizeInvoice_revertsOnPastDueDate() public {
        bytes memory report = _buildTokenizeReport(
            IPFS_HASH, DEBTOR_NAME, AMOUNT, block.timestamp - 1, RISK_SCORE, seller
        );

        vm.expectRevert(InvoiceToken.InvalidDueDate.selector);
        token.onReport("", report);
    }

    function test_tokenizeInvoice_emitsCorrectAdvanceRates() public {
        // Low risk (0-30) → 95%
        bytes memory reportLow = _buildTokenizeReport(
            IPFS_HASH, "LowRisk", AMOUNT, _dueDate(), 20, seller
        );
        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.InvoiceTokenized(1, "LowRisk", AMOUNT, 20, 95);
        token.onReport("", reportLow);

        // Medium risk (31-60) → 85%
        bytes memory reportMed = _buildTokenizeReport(
            IPFS_HASH, "MedRisk", AMOUNT, _dueDate(), 50, seller
        );
        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.InvoiceTokenized(2, "MedRisk", AMOUNT, 50, 85);
        token.onReport("", reportMed);

        // High risk (61-80) → 75%
        bytes memory reportHigh = _buildTokenizeReport(
            IPFS_HASH, "HighRisk", AMOUNT, _dueDate(), 70, seller
        );
        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.InvoiceTokenized(3, "HighRisk", AMOUNT, 70, 75);
        token.onReport("", reportHigh);

        // Critical risk (81-100) → 65%
        bytes memory reportCrit = _buildTokenizeReport(
            IPFS_HASH, "CritRisk", AMOUNT, _dueDate(), 90, seller
        );
        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.InvoiceTokenized(4, "CritRisk", AMOUNT, 90, 65);
        token.onReport("", reportCrit);
    }

    // ─── Purchase Tests ─────────────────────────────────────────────────

    function test_purchaseInvoice_success() public {
        _tokenizeDefaultInvoice();

        uint256 advanceAmount = (AMOUNT * 85) / 100; // Risk score 45 → 85%
        uint256 sellerBalBefore = seller.balance;

        vm.prank(investor);
        token.purchaseInvoice{value: advanceAmount}(1);

        assertEq(token.invoiceToInvestor(1), investor);
        assertEq(seller.balance, sellerBalBefore + advanceAmount);
    }

    function test_purchaseInvoice_revertsOnNonExistent() public {
        vm.prank(investor);
        vm.expectRevert(InvoiceToken.InvoiceNotFound.selector);
        token.purchaseInvoice{value: 1 ether}(999);
    }

    function test_purchaseInvoice_revertsOnInsufficientPayment() public {
        _tokenizeDefaultInvoice();

        uint256 advanceAmount = (AMOUNT * 85) / 100;

        vm.prank(investor);
        vm.expectRevert(InvoiceToken.InsufficientPayment.selector);
        token.purchaseInvoice{value: advanceAmount - 1}(1);
    }

    function test_purchaseInvoice_revertsOnAlreadyPurchased() public {
        _tokenizeDefaultInvoice();

        uint256 advanceAmount = (AMOUNT * 85) / 100;

        vm.prank(investor);
        token.purchaseInvoice{value: advanceAmount}(1);

        address investor2 = address(0xD);
        vm.deal(investor2, 10 ether);
        vm.prank(investor2);
        vm.expectRevert(InvoiceToken.InvoiceAlreadyPurchased.selector);
        token.purchaseInvoice{value: advanceAmount}(1);
    }

    // ─── Settlement / Payment Release Tests ─────────────────────────────

    function test_releasePayment_revertsBeforeDueDate() public {
        _tokenizeDefaultInvoice();

        bytes memory report = _buildReleaseReport(1);

        vm.expectRevert(InvoiceToken.DueDateNotReached.selector);
        token.onReport("", report);
    }

    function test_releasePayment_succeedsAfterDueDate() public {
        _tokenizeDefaultInvoice();

        // Warp past due date
        vm.warp(block.timestamp + 31 days);

        bytes memory report = _buildReleaseReport(1);

        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.PaymentReleased(1);

        token.onReport("", report);

        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertTrue(inv.isPaid);
    }

    function test_releasePayment_revertsOnAlreadyPaid() public {
        _tokenizeDefaultInvoice();
        vm.warp(block.timestamp + 31 days);

        bytes memory report = _buildReleaseReport(1);
        token.onReport("", report);

        vm.expectRevert(InvoiceToken.InvoiceAlreadyPaid.selector);
        token.onReport("", report);
    }

    function test_requestSettlement_emitsEvent() public {
        _tokenizeDefaultInvoice();

        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.SettlementRequested(1, "Due date reached");

        token.requestSettlement(1, "Due date reached");
    }

    function test_requestSettlement_revertsOnPaid() public {
        _tokenizeDefaultInvoice();
        vm.warp(block.timestamp + 31 days);
        token.onReport("", _buildReleaseReport(1));

        vm.expectRevert(InvoiceToken.InvoiceAlreadyPaid.selector);
        token.requestSettlement(1, "Already paid");
    }

    // ─── Risk Score Update Tests ────────────────────────────────────────

    function test_updateRiskScore_noAlertOnSmallChange() public {
        _tokenizeDefaultInvoice(); // Risk score = 45

        bytes memory report = _buildUpdateRiskReport(1, 50); // Delta = 5

        // Expect NO RiskAlert event (we record logs and check none were emitted)
        vm.recordLogs();
        token.onReport("", report);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        // Should have no RiskAlert events
        bool hasAlert = false;
        bytes32 riskAlertSig = keccak256("RiskAlert(uint256,uint256,uint256)");
        for (uint256 i = 0; i < logs.length; i++) {
            if (logs[i].topics[0] == riskAlertSig) {
                hasAlert = true;
            }
        }
        assertFalse(hasAlert, "Should not emit RiskAlert for small change");

        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertEq(inv.riskScore, 50);
    }

    function test_updateRiskScore_emitsAlertOnBigChange() public {
        _tokenizeDefaultInvoice(); // Risk score = 45

        bytes memory report = _buildUpdateRiskReport(1, 80); // Delta = 35

        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.RiskAlert(1, 45, 80);

        token.onReport("", report);

        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertEq(inv.riskScore, 80);
    }

    function test_updateRiskScore_revertsOnInvalidScore() public {
        _tokenizeDefaultInvoice();

        bytes memory report = _buildUpdateRiskReport(1, 101);

        vm.expectRevert(InvoiceToken.InvalidRiskScore.selector);
        token.onReport("", report);
    }

    // ─── View Function Tests ────────────────────────────────────────────

    function test_getUnpaidInvoices_excludesPaid() public {
        // Tokenize 3 invoices
        token.onReport("", _buildTokenizeReport(IPFS_HASH, "Company1", AMOUNT, _dueDate(), 30, seller));
        token.onReport("", _buildTokenizeReport(IPFS_HASH, "Company2", AMOUNT, _dueDate(), 40, seller));
        token.onReport("", _buildTokenizeReport(IPFS_HASH, "Company3", AMOUNT, _dueDate(), 50, seller));

        // Pay invoice #2
        vm.warp(block.timestamp + 31 days);
        token.onReport("", _buildReleaseReport(2));

        uint256[] memory unpaid = token.getUnpaidInvoices();
        assertEq(unpaid.length, 2);
        assertEq(unpaid[0], 1);
        assertEq(unpaid[1], 3);
    }

    function test_getAdvanceRate_tiers() public view {
        assertEq(token.getAdvanceRate(0), 95);
        assertEq(token.getAdvanceRate(30), 95);
        assertEq(token.getAdvanceRate(31), 85);
        assertEq(token.getAdvanceRate(60), 85);
        assertEq(token.getAdvanceRate(61), 75);
        assertEq(token.getAdvanceRate(80), 75);
        assertEq(token.getAdvanceRate(81), 65);
        assertEq(token.getAdvanceRate(100), 65);
    }

    // ─── Forwarder Auth Test ────────────────────────────────────────────

    function test_onReport_revertsOnUnauthorizedForwarder() public {
        // Deploy with a specific forwarder
        InvoiceToken guarded = new InvoiceToken(address(0xF));

        bytes memory report = _buildTokenizeReport(
            IPFS_HASH, DEBTOR_NAME, AMOUNT, _dueDate(), RISK_SCORE, seller
        );

        // Call from wrong address
        vm.prank(address(0xBEEF));
        vm.expectRevert(InvoiceToken.UnauthorizedForwarder.selector);
        guarded.onReport("", report);
    }

    // ─── Invalid Prefix Test ────────────────────────────────────────────

    function test_onReport_revertsOnInvalidPrefix() public {
        bytes memory report = bytes.concat(bytes1(0xFF), abi.encode(uint256(1)));

        vm.expectRevert(InvoiceToken.InvalidReportPrefix.selector);
        token.onReport("", report);
    }

    // ═══════════════════════════════════════════════════════════════════
    //  RISK-BASED LIQUIDATION TESTS
    // ═══════════════════════════════════════════════════════════════════

    // ─── Helper: tokenize + purchase so investor is assigned ────────────

    function _tokenizeAndPurchase() internal returns (uint256) {
        uint256 id = _tokenizeDefaultInvoice(); // riskScore = 45
        uint256 advanceAmount = (AMOUNT * 85) / 100;
        vm.prank(investor);
        token.purchaseInvoice{value: advanceAmount}(id);
        return id;
    }

    // ─── Auto-Liquidation on Risk Update ─────────────────────────────────

    function test_updateRiskScore_liquidatesAtThreshold() public {
        _tokenizeAndPurchase(); // invoice #1 with riskScore 45

        // Update to exactly the liquidation threshold (80)
        bytes memory report = _buildUpdateRiskReport(1, 80);

        // Should emit both RiskAlert (delta=35) and RiskLiquidated
        uint256 expectedLiqPrice = (AMOUNT * (10000 - 1500)) / 10000; // 85% of face

        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.RiskAlert(1, 45, 80);
        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.RiskLiquidated(1, 80, expectedLiqPrice);

        token.onReport("", report);

        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertTrue(inv.isLiquidated);
        assertEq(inv.liquidationPrice, expectedLiqPrice);
        assertEq(inv.riskScore, 80);
    }

    function test_updateRiskScore_liquidatesAboveThreshold() public {
        _tokenizeAndPurchase();

        bytes memory report = _buildUpdateRiskReport(1, 95);
        token.onReport("", report);

        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertTrue(inv.isLiquidated);
        assertEq(inv.liquidationPrice, (AMOUNT * 8500) / 10000);
    }

    function test_updateRiskScore_noLiquidationBelowThreshold() public {
        _tokenizeAndPurchase();

        // 79 is just below threshold
        bytes memory report = _buildUpdateRiskReport(1, 79);
        token.onReport("", report);

        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertFalse(inv.isLiquidated);
        assertEq(inv.liquidationPrice, 0);
    }

    function test_updateRiskScore_doesNotDoubleLiquidate() public {
        _tokenizeAndPurchase();

        // First update triggers liquidation
        token.onReport("", _buildUpdateRiskReport(1, 85));
        InvoiceToken.Invoice memory inv1 = token.getInvoice(1);
        assertTrue(inv1.isLiquidated);
        uint256 firstLiqPrice = inv1.liquidationPrice;

        // Second update should NOT re-trigger (already liquidated)
        vm.recordLogs();
        token.onReport("", _buildUpdateRiskReport(1, 95));
        Vm.Log[] memory logs = vm.getRecordedLogs();

        bool hasLiqEvent = false;
        bytes32 liqSig = keccak256("RiskLiquidated(uint256,uint256,uint256)");
        for (uint256 i = 0; i < logs.length; i++) {
            if (logs[i].topics[0] == liqSig) hasLiqEvent = true;
        }
        assertFalse(hasLiqEvent, "Should not emit RiskLiquidated twice");

        // liquidationPrice should remain unchanged
        InvoiceToken.Invoice memory inv2 = token.getInvoice(1);
        assertEq(inv2.liquidationPrice, firstLiqPrice);
    }

    function test_updateRiskScore_noLiquidationIfAlreadyPaid() public {
        _tokenizeDefaultInvoice();
        vm.warp(block.timestamp + 31 days);
        token.onReport("", _buildReleaseReport(1)); // mark paid

        // Score goes high on an already-paid invoice — no liquidation
        token.onReport("", _buildUpdateRiskReport(1, 90));
        InvoiceToken.Invoice memory inv = token.getInvoice(1);
        assertFalse(inv.isLiquidated);
    }

    // ─── purchaseInvoice Blocked on Liquidated ──────────────────────────

    function test_purchaseInvoice_revertsOnLiquidated() public {
        _tokenizeDefaultInvoice();

        // Liquidate via risk update
        token.onReport("", _buildUpdateRiskReport(1, 85));

        uint256 advanceAmount = (AMOUNT * 65) / 100; // critical tier
        vm.prank(investor);
        vm.expectRevert(InvoiceToken.InvoiceLiquidated.selector);
        token.purchaseInvoice{value: advanceAmount}(1);
    }

    // ─── requestSettlement Blocked on Liquidated ────────────────────────

    function test_requestSettlement_revertsOnLiquidated() public {
        _tokenizeDefaultInvoice();

        token.onReport("", _buildUpdateRiskReport(1, 90));

        vm.expectRevert(InvoiceToken.InvoiceLiquidated.selector);
        token.requestSettlement(1, "Due date reached");
    }

    // ─── claimLiquidation Tests ─────────────────────────────────────────

    function test_claimLiquidation_success() public {
        uint256 id = _tokenizeAndPurchase();

        // Fund the contract so it can pay out
        uint256 liqPrice = (AMOUNT * 8500) / 10000;
        vm.deal(address(token), liqPrice);

        // Trigger liquidation
        token.onReport("", _buildUpdateRiskReport(id, 85));

        uint256 investorBalBefore = investor.balance;

        vm.expectEmit(true, false, false, true);
        emit InvoiceToken.LiquidationClaimed(id, investor, liqPrice);

        vm.prank(investor);
        token.claimLiquidation(id);

        InvoiceToken.Invoice memory inv = token.getInvoice(id);
        assertTrue(inv.isPaid, "Should be marked paid after liquidation claim");
        assertEq(investor.balance, investorBalBefore + liqPrice);
    }

    function test_claimLiquidation_revertsIfNotLiquidated() public {
        _tokenizeAndPurchase();

        vm.prank(investor);
        vm.expectRevert(InvoiceToken.NotLiquidated.selector);
        token.claimLiquidation(1);
    }

    function test_claimLiquidation_revertsIfAlreadyPaid() public {
        uint256 id = _tokenizeAndPurchase();
        uint256 liqPrice = (AMOUNT * 8500) / 10000;
        vm.deal(address(token), liqPrice * 2);

        token.onReport("", _buildUpdateRiskReport(id, 85));

        vm.prank(investor);
        token.claimLiquidation(id);

        // Second claim should revert
        vm.prank(investor);
        vm.expectRevert(InvoiceToken.InvoiceAlreadyPaid.selector);
        token.claimLiquidation(id);
    }

    function test_claimLiquidation_revertsIfNotInvestor() public {
        uint256 id = _tokenizeAndPurchase();
        uint256 liqPrice = (AMOUNT * 8500) / 10000;
        vm.deal(address(token), liqPrice);

        token.onReport("", _buildUpdateRiskReport(id, 85));

        address rando = address(0xDEAD);
        vm.prank(rando);
        vm.expectRevert(InvoiceToken.NotInvestor.selector);
        token.claimLiquidation(id);
    }

    function test_claimLiquidation_revertsOnNonExistent() public {
        vm.prank(investor);
        vm.expectRevert(InvoiceToken.InvoiceNotFound.selector);
        token.claimLiquidation(999);
    }

    // ─── Liquidation Price Calculation ──────────────────────────────────

    function test_liquidationPrice_calculatedCorrectly() public {
        // Tokenize at various amounts and verify 15% discount
        uint256[] memory amounts = new uint256[](3);
        amounts[0] = 1 ether;
        amounts[1] = 2.5 ether;
        amounts[2] = 0.001 ether;

        for (uint256 i = 0; i < amounts.length; i++) {
            token.onReport("", _buildTokenizeReport(
                IPFS_HASH, DEBTOR_NAME, amounts[i], _dueDate(), 45, seller
            ));
            uint256 id = i + 1;

            token.onReport("", _buildUpdateRiskReport(id, 85));

            InvoiceToken.Invoice memory inv = token.getInvoice(id);
            uint256 expected = (amounts[i] * 8500) / 10000;
            assertEq(inv.liquidationPrice, expected);
        }
    }
}
