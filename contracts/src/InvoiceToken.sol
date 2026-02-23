// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title InvoiceToken
 * @notice AI-powered invoice factoring with real-time risk monitoring via Chainlink CRE
 * @dev Uses report-based pattern: CRE workflow sends signed reports via onReport()
 *      Report routing: 0x00 = tokenize, 0x01 = release payment, 0x02 = update risk score
 *
 * ── Risk-Based Liquidation Design ──────────────────────────────────────
 * When a CRON-triggered risk update pushes an invoice's score at or above
 * the LIQUIDATION_THRESHOLD (80), the invoice is automatically marked as
 * liquidated. A discounted liquidationPrice (15% below face value) is
 * calculated and stored. Normal purchase and settlement paths are blocked
 * for liquidated invoices; instead the investor must call claimLiquidation()
 * to receive the discounted payout. This prevents stale high-risk invoices
 * from remaining in the marketplace at their original price and gives
 * investors a clear, deterministic exit path when debtor quality degrades.
 * ───────────────────────────────────────────────────────────────────────
 */
contract InvoiceToken {
    // ─── Data Structures ────────────────────────────────────────────────

    struct Invoice {
        string ipfsHash;        // IPFS CID of the invoice PDF
        string debtorName;      // Company name of the debtor
        uint256 amount;         // Invoice amount in wei
        uint256 dueDate;        // Unix timestamp when payment is due
        uint256 riskScore;      // AI-assessed risk score (0-100)
        bool isPaid;            // Whether the invoice has been settled
        uint256 lastAssessed;   // Timestamp of last risk assessment
        address seller;         // Original invoice seller
        bool isLiquidated;      // Whether the invoice has been risk-liquidated
        uint256 liquidationPrice; // Discounted price for liquidation claims
    }

    // ─── Constants ──────────────────────────────────────────────────────

    /// @notice Risk score at or above which an invoice is auto-liquidated
    uint256 public constant LIQUIDATION_THRESHOLD = 80;

    /// @notice Discount applied to face value on liquidation (15% = 1500 BPS)
    uint256 public constant LIQUIDATION_DISCOUNT_BPS = 1500;

    // ─── State Variables ────────────────────────────────────────────────

    uint256 public nextInvoiceId;
    mapping(uint256 => Invoice) public invoices;
    mapping(uint256 => address) public invoiceToInvestor;
    address public immutable forwarder;

    // ─── Events ─────────────────────────────────────────────────────────

    event InvoiceTokenized(
        uint256 indexed invoiceId,
        string debtorName,
        uint256 amount,
        uint256 riskScore,
        uint256 advanceRate
    );

    event SettlementRequested(
        uint256 indexed invoiceId,
        string reason
    );

    event PaymentReleased(
        uint256 indexed invoiceId
    );

    event RiskAlert(
        uint256 indexed invoiceId,
        uint256 oldScore,
        uint256 newScore
    );

    event InvoicePurchased(
        uint256 indexed invoiceId,
        address indexed investor,
        uint256 paidAmount
    );

    /// @notice Emitted when a risk score update triggers automatic liquidation
    event RiskLiquidated(
        uint256 indexed invoiceId,
        uint256 riskScore,
        uint256 liquidationPrice
    );

    /// @notice Emitted when an investor claims their liquidation payout
    event LiquidationClaimed(
        uint256 indexed invoiceId,
        address investor,
        uint256 amount
    );

    // ─── Errors ─────────────────────────────────────────────────────────

    error UnauthorizedForwarder();
    error InvalidReportPrefix();
    error InvoiceNotFound();
    error InvoiceAlreadyPaid();
    error DueDateNotReached();
    error InsufficientPayment();
    error InvoiceAlreadyPurchased();
    error ZeroAmount();
    error InvalidRiskScore();
    error InvalidDueDate();
    error InvoiceLiquidated();
    error NotInvestor();
    error NotLiquidated();

    // ─── Constructor ────────────────────────────────────────────────────

    /**
     * @param _forwarder CRE forwarder address. Use address(0) on Anvil to bypass auth.
     *        On Sepolia: 0x15fc6ae953e024d975e77382eeec56a9101f9f88
     */
    constructor(address _forwarder) {
        forwarder = _forwarder;
        nextInvoiceId = 1;
    }

    // ─── CRE Entry Point ────────────────────────────────────────────────

    /**
     * @notice Called by the CRE forwarder with a signed report
     * @param metadata Report metadata (unused in this implementation)
     * @param report Encoded report data with routing prefix
     */
    function onReport(bytes calldata metadata, bytes calldata report) external {
        // On Anvil (forwarder == address(0)), skip auth check
        if (forwarder != address(0) && msg.sender != forwarder) {
            revert UnauthorizedForwarder();
        }
        _processReport(report);
    }

    // ─── Report Routing ─────────────────────────────────────────────────

    /**
     * @dev Routes reports based on first byte prefix
     *      0x00 = tokenize invoice
     *      0x01 = release payment
     *      0x02 = update risk score
     */
    function _processReport(bytes calldata report) internal {
        require(report.length > 0, "Empty report");

        uint8 prefix = uint8(report[0]);
        bytes calldata payload = report[1:];

        if (prefix == 0x00) {
            (
                string memory ipfsHash,
                string memory debtorName,
                uint256 amount,
                uint256 dueDate,
                uint256 riskScore,
                address seller
            ) = abi.decode(payload, (string, string, uint256, uint256, uint256, address));
            _tokenizeInvoice(ipfsHash, debtorName, amount, dueDate, riskScore, seller);
        } else if (prefix == 0x01) {
            uint256 invoiceId = abi.decode(payload, (uint256));
            _releasePayment(invoiceId);
        } else if (prefix == 0x02) {
            (uint256 invoiceId, uint256 newScore) = abi.decode(payload, (uint256, uint256));
            _updateRiskScore(invoiceId, newScore);
        } else {
            revert InvalidReportPrefix();
        }
    }

    // ─── Internal Functions ─────────────────────────────────────────────

    function _tokenizeInvoice(
        string memory ipfsHash,
        string memory debtorName,
        uint256 amount,
        uint256 dueDate,
        uint256 riskScore,
        address seller
    ) internal {
        if (amount == 0) revert ZeroAmount();
        if (riskScore > 100) revert InvalidRiskScore();
        if (dueDate <= block.timestamp) revert InvalidDueDate();

        uint256 invoiceId = nextInvoiceId++;

        invoices[invoiceId] = Invoice({
            ipfsHash: ipfsHash,
            debtorName: debtorName,
            amount: amount,
            dueDate: dueDate,
            riskScore: riskScore,
            isPaid: false,
            lastAssessed: block.timestamp,
            seller: seller,
            isLiquidated: false,
            liquidationPrice: 0
        });

        uint256 advanceRate = _calculateAdvanceRate(riskScore);

        emit InvoiceTokenized(invoiceId, debtorName, amount, riskScore, advanceRate);
    }

    function _releasePayment(uint256 invoiceId) internal {
        Invoice storage inv = invoices[invoiceId];
        if (inv.amount == 0) revert InvoiceNotFound();
        if (inv.isPaid) revert InvoiceAlreadyPaid();
        if (block.timestamp < inv.dueDate) revert DueDateNotReached();

        inv.isPaid = true;
        emit PaymentReleased(invoiceId);
    }

    /**
     * @dev Update the risk score for an invoice. If the new score reaches
     *      or exceeds the LIQUIDATION_THRESHOLD and the invoice is still
     *      active (not paid, not already liquidated), the invoice is
     *      automatically marked as liquidated. A discounted price is
     *      calculated and stored for investor claims.
     */
    function _updateRiskScore(uint256 invoiceId, uint256 newScore) internal {
        Invoice storage inv = invoices[invoiceId];
        if (inv.amount == 0) revert InvoiceNotFound();
        if (newScore > 100) revert InvalidRiskScore();

        uint256 oldScore = inv.riskScore;
        inv.riskScore = newScore;
        inv.lastAssessed = block.timestamp;

        // Emit alert if score changed significantly (> 20 points)
        uint256 delta = oldScore > newScore ? oldScore - newScore : newScore - oldScore;
        if (delta > 20) {
            emit RiskAlert(invoiceId, oldScore, newScore);
        }

        // ── Risk-Based Liquidation ──────────────────────────────────────
        // Auto-liquidate when score breaches threshold on an active invoice
        if (newScore >= LIQUIDATION_THRESHOLD && !inv.isPaid && !inv.isLiquidated) {
            inv.isLiquidated = true;
            // Discounted price = face value minus 15%
            inv.liquidationPrice = (inv.amount * (10000 - LIQUIDATION_DISCOUNT_BPS)) / 10000;
            emit RiskLiquidated(invoiceId, newScore, inv.liquidationPrice);
        }
    }

    // ─── Public Functions ───────────────────────────────────────────────

    /**
     * @notice Request settlement for an invoice (emits event for CRE Log trigger)
     * @dev Reverts if the invoice has been liquidated — use claimLiquidation() instead
     * @param invoiceId The ID of the invoice to settle
     * @param reason Reason for settlement request
     */
    function requestSettlement(uint256 invoiceId, string calldata reason) external {
        Invoice storage inv = invoices[invoiceId];
        if (inv.amount == 0) revert InvoiceNotFound();
        if (inv.isPaid) revert InvoiceAlreadyPaid();
        if (inv.isLiquidated) revert InvoiceLiquidated();

        emit SettlementRequested(invoiceId, reason);
    }

    /**
     * @notice Purchase an invoice token by paying the advance amount
     * @dev Reverts if the invoice has been liquidated — cannot purchase at original price
     * @param invoiceId The ID of the invoice to purchase
     */
    function purchaseInvoice(uint256 invoiceId) external payable {
        Invoice storage inv = invoices[invoiceId];
        if (inv.amount == 0) revert InvoiceNotFound();
        if (inv.isPaid) revert InvoiceAlreadyPaid();
        if (inv.isLiquidated) revert InvoiceLiquidated();
        if (invoiceToInvestor[invoiceId] != address(0)) revert InvoiceAlreadyPurchased();

        uint256 advanceRate = _calculateAdvanceRate(inv.riskScore);
        uint256 advanceAmount = (inv.amount * advanceRate) / 100;

        if (msg.value < advanceAmount) revert InsufficientPayment();

        invoiceToInvestor[invoiceId] = msg.sender;

        // Transfer advance to seller
        (bool success, ) = payable(inv.seller).call{value: msg.value}("");
        require(success, "Transfer failed");

        emit InvoicePurchased(invoiceId, msg.sender, msg.value);
    }

    /**
     * @notice Claim liquidation payout for a risk-liquidated invoice
     * @dev Only the assigned investor may claim. The liquidationPrice (face value
     *      minus 15% discount) is transferred to the investor. The invoice is then
     *      marked as paid to prevent double payouts.
     *
     *      Safety: isPaid is set to true BEFORE the external call to prevent
     *      reentrancy. Even without a reentrancy guard, the isPaid check at the
     *      top of this function blocks re-entry.
     *
     * @param invoiceId The ID of the liquidated invoice
     */
    function claimLiquidation(uint256 invoiceId) external {
        Invoice storage inv = invoices[invoiceId];
        if (inv.amount == 0) revert InvoiceNotFound();
        if (!inv.isLiquidated) revert NotLiquidated();
        if (inv.isPaid) revert InvoiceAlreadyPaid();
        if (invoiceToInvestor[invoiceId] != msg.sender) revert NotInvestor();

        // Mark as paid FIRST to prevent reentrancy / double payout
        inv.isPaid = true;

        uint256 payout = inv.liquidationPrice;

        (bool success, ) = payable(msg.sender).call{value: payout}("");
        require(success, "Liquidation transfer failed");

        emit LiquidationClaimed(invoiceId, msg.sender, payout);
    }

    // ─── View Functions ─────────────────────────────────────────────────

    /**
     * @notice Get invoice details
     * @param invoiceId The ID of the invoice
     * @return Invoice struct
     */
    function getInvoice(uint256 invoiceId) external view returns (Invoice memory) {
        return invoices[invoiceId];
    }

    /**
     * @notice Get all unpaid invoice IDs
     * @return Array of unpaid invoice IDs
     */
    function getUnpaidInvoices() external view returns (uint256[] memory) {
        uint256 count = 0;
        for (uint256 i = 1; i < nextInvoiceId; i++) {
            if (!invoices[i].isPaid && invoices[i].amount > 0) {
                count++;
            }
        }

        uint256[] memory result = new uint256[](count);
        uint256 idx = 0;
        for (uint256 i = 1; i < nextInvoiceId; i++) {
            if (!invoices[i].isPaid && invoices[i].amount > 0) {
                result[idx++] = i;
            }
        }

        return result;
    }

    /**
     * @notice Get the advance rate based on risk score
     * @param riskScore Risk score (0-100)
     * @return Advance rate percentage (65-95)
     */
    function getAdvanceRate(uint256 riskScore) external pure returns (uint256) {
        return _calculateAdvanceRate(riskScore);
    }

    // ─── Internal Helpers ───────────────────────────────────────────────

    /**
     * @dev Calculate advance rate from risk score
     *      0-30: 95% (low risk, high advance)
     *      31-60: 85% (medium risk)
     *      61-80: 75% (high risk, lower advance)
     *      81-100: 65% (critical risk, lowest advance)
     */
    function _calculateAdvanceRate(uint256 riskScore) internal pure returns (uint256) {
        if (riskScore <= 30) return 95;
        if (riskScore <= 60) return 85;
        if (riskScore <= 80) return 75;
        return 65;
    }

    /// @notice Allow the contract to receive ETH for liquidation payouts
    receive() external payable {}
}
