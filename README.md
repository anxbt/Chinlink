# InvoiceGuard v2

> AI-powered invoice factoring with real-time risk monitoring using Chainlink CRE.

**Built for Chainlink Convergence Hackathon 2026**

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              USER LAYER                                 │
│  Seller (Uploads) │ Investor (Purchases) │ Debtor (Pays) │ Auditor     │
└──────────────────────────────┬──────────────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────────────┐
│                         CRE WORKFLOW LAYER                              │
│                                                                         │
│  HTTP Trigger ──→ Gemini AI Risk Score ──→ EVM Write (Tokenize)        │
│  Log Trigger  ──→ Verify Due Date ──→ EVM Write (Release Payment)      │
│  CRON Trigger ──→ AI Re-assess All ──→ EVM Write (Update Risk Scores)  │
│                                                                         │
│  Capabilities: HTTPClient · EVMClient · CronCapability                  │
└──────────────────────────────┬──────────────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────────────┐
│                         BLOCKCHAIN LAYER (Sepolia)                      │
│                                                                         │
│  InvoiceToken.sol                                                       │
│  ├── onReport() ─→ _processReport() routing by prefix byte             │
│  ├── 0x00: _tokenizeInvoice()  → InvoiceTokenized event                │
│  ├── 0x01: _releasePayment()   → PaymentReleased event                 │
│  ├── 0x02: _updateRiskScore()  → RiskAlert event (if Δ > 20)           │
│  ├── purchaseInvoice()         → InvoicePurchased event                 │
│  └── requestSettlement()       → SettlementRequested event (Log trigger)│
└─────────────────────────────────────────────────────────────────────────┘
```

## Key Differentiator

**Continuous Risk Monitoring via CRON Trigger** — Traditional factoring assesses risk once at origination. InvoiceGuard re-assesses ALL unpaid invoices daily using Gemini AI, updating risk scores on-chain and alerting investors to significant changes.

## Project Structure

```
invoiceguard-v2/
├── contracts/              # Foundry — Solidity smart contracts
│   ├── src/InvoiceToken.sol
│   ├── test/InvoiceToken.t.sol
│   └── script/Deploy.s.sol
├── workflow/               # Chainlink CRE — TypeScript workflows
│   ├── src/workflow.ts
│   ├── src/triggers/       # HTTP, Log, CRON handlers
│   └── src/utils/          # Gemini AI, ABI encoding
├── frontend/               # React + Vite + Tailwind
│   └── src/pages/          # Landing, Dashboard, Tokenize, Detail, Monitor
├── .env.example
└── README.md
```

## Quick Start

### Prerequisites

- [Foundry](https://book.getfoundry.sh/getting-started/installation)
- [Bun](https://bun.sh/) (v1.3+)
- [Chainlink CRE CLI](https://docs.chain.link/cre)
- Gemini API key ([Google AI Studio](https://aistudio.google.com/))

### 1. Clone & Configure

```bash
git clone https://github.com/YOUR_USERNAME/invoiceguard-v2.git
cd invoiceguard-v2
cp .env.example .env
# Edit .env with your keys
```

### 2. Smart Contracts

```bash
cd contracts

# Run tests (21 tests)
forge test -vvv

# Deploy to local Anvil
anvil &
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast

# Deploy to Sepolia
FORWARDER=0x15fc6ae953e024d975e77382eeec56a9101f9f88 \
forge script script/Deploy.s.sol \
  --rpc-url $SEPOLIA_RPC_URL \
  --private-key $CRE_ETH_PRIVATE_KEY \
  --broadcast --verify
```

### 3. CRE Workflow

```bash
cd workflow
bun install

# Update config.staging.json with deployed contract address

# Compile workflow
cre workflow compile

# Simulate triggers
cre workflow simulate --trigger http \
  --payload '{"ipfsHash":"QmTest","debtorName":"AcmeCorp","amount":"1000000000000000000","dueDate":1750000000}'

# Deploy to staging
cre workflow deploy --target staging-settings
```

### 4. Frontend

```bash
cd frontend
bun install
bun run dev
# Open http://localhost:5173
```

## Smart Contract

**InvoiceToken.sol** — Report-driven contract using Chainlink CRE's `onReport` pattern.

| Function | Description |
|----------|-------------|
| `onReport(metadata, report)` | CRE entry point — routes by prefix byte |
| `purchaseInvoice(invoiceId)` | Buy invoice NFT by paying advance amount |
| `requestSettlement(invoiceId, reason)` | Triggers Log-based automated settlement |
| `getInvoice(invoiceId)` | Read invoice details |
| `getUnpaidInvoices()` | List all active invoices |

### Risk Score → Advance Rate

| Score | Risk Level | Advance Rate |
|-------|-----------|-------------|
| 0-30  | Low       | 95%         |
| 31-60 | Medium    | 85%         |
| 61-80 | High      | 75%         |
| 81-100| Critical  | 65%         |

## CRE Workflow Triggers

| Trigger | Type | Fires When | Action |
|---------|------|-----------|--------|
| HTTP | `POST` | New invoice submission | AI risk score → mint NFT |
| Log | `SettlementRequested` event | Settlement requested | Verify & release payment |
| CRON | `0 0 * * *` (daily midnight) | Scheduled | Re-assess all unpaid invoices |

## Deployed Contracts

| Network | Contract | Address |
|---------|----------|---------|
| Sepolia | InvoiceToken | TBD |
| Sepolia | CRE Forwarder | `0x15fc6ae953e024d975e77382eeec56a9101f9f88` |

## Tech Stack

- **Smart Contracts**: Solidity 0.8.24 + Foundry
- **Workflow**: TypeScript + Chainlink CRE SDK
- **AI**: Google Gemini 2.0 Flash
- **Frontend**: React 18 + Vite + Tailwind CSS 4
- **Storage**: IPFS (via Pinata)
- **Network**: Ethereum Sepolia Testnet

## Test Results

```
Ran 21 tests for test/InvoiceToken.t.sol:InvoiceTokenTest
[PASS] test_getAdvanceRate_tiers()
[PASS] test_getUnpaidInvoices_excludesPaid()
[PASS] test_onReport_revertsOnInvalidPrefix()
[PASS] test_onReport_revertsOnUnauthorizedForwarder()
[PASS] test_purchaseInvoice_revertsOnAlreadyPurchased()
[PASS] test_purchaseInvoice_revertsOnInsufficientPayment()
[PASS] test_purchaseInvoice_revertsOnNonExistent()
[PASS] test_purchaseInvoice_success()
[PASS] test_releasePayment_revertsBeforeDueDate()
[PASS] test_releasePayment_revertsOnAlreadyPaid()
[PASS] test_releasePayment_succeedsAfterDueDate()
[PASS] test_requestSettlement_emitsEvent()
[PASS] test_requestSettlement_revertsOnPaid()
[PASS] test_tokenizeInvoice_emitsCorrectAdvanceRates()
[PASS] test_tokenizeInvoice_revertsOnInvalidRiskScore()
[PASS] test_tokenizeInvoice_revertsOnPastDueDate()
[PASS] test_tokenizeInvoice_revertsOnZeroAmount()
[PASS] test_tokenizeInvoice_success()
[PASS] test_updateRiskScore_emitsAlertOnBigChange()
[PASS] test_updateRiskScore_noAlertOnSmallChange()
[PASS] test_updateRiskScore_revertsOnInvalidScore()

Suite result: ok. 21 passed; 0 failed; 0 skipped
```

## License

MIT

---

*Built for Chainlink Convergence 2026 Hackathon*
