# InvoiceGuard

> **Decentralized Credit Risk & Liquidation Engine for Tokenized Private Debt**
>
> Continuous risk reassessment. Deterministic liquidation enforcement. Powered by Chainlink CRE.

---

## 🌍 Live Deployment

- **Frontend:** [https://your-demo-link.vercel.app](https://your-demo-link.vercel.app)
- **Sepolia Contract:** [`0x013E47Bfc9C25902Ef05A5699fF9c47149Aba759`](https://sepolia.etherscan.io/address/0x013E47Bfc9C25902Ef05A5699fF9c47149Aba759)
- **Workflow Repository:** [github.com/your-username/invoiceguard](https://github.com/your-username/invoiceguard)

---

## 🚨 The Problem

Private credit markets rely on static underwriting.

Once an invoice is financed:

- Risk is rarely reassessed.
- Deteriorating debtors go unnoticed.
- Liquidation requires manual intervention.
- Capital remains exposed.

**There is a structural lag between risk deterioration and capital protection.**

---

## ✅ The Solution

InvoiceGuard is a decentralized credit risk automation engine built using Chainlink's **Compute Runtime Environment (CRE)**.

It:

- Tokenizes invoices on-chain
- Continuously reassesses risk using CRE CRON triggers
- Automatically enforces liquidation when risk crosses threshold
- Enables deterministic capital protection

> This is not a marketplace.
> It is a **credit risk infrastructure layer**.

---

## 🧠 How It Works

**Step 1 — Tokenize Invoice**
CRE HTTP Trigger → Assign consensus risk → Mint invoice on-chain

**Step 2 — Investor Funds**
Advance rate determined by risk score → Capital deployed on-chain

**Step 3 — Continuous Monitoring**
CRE CRON trigger reassesses unpaid invoices

**Step 4 — Liquidation Enforcement**
If `riskScore ≥ 80` → contract transitions to `isLiquidated = true`

**Step 5 — Claim Exit**
Investor claims liquidation payout (15% discount enforced on-chain)

### Architecture Diagram

```mermaid
flowchart TB
    subgraph Triggers["CRE Triggers"]
        HTTP["HTTP Trigger"]
        CRON["CRON Trigger<br/>(Daily)"]
        LOG["Log Trigger"]
    end

    subgraph CRE["Chainlink CRE Workflow"]
        AI["Gemini AI<br/>Risk Scoring"]
        ENCODE["ABI Encode<br/>Report"]
        CONSENSUS["Consensus<br/>Aggregation"]
    end

    subgraph Contract["InvoiceToken.sol (Sepolia)"]
        ONREPORT["onReport()"]
        TOK["0x00 → Tokenize"]
        RELEASE["0x01 → Release Payment"]
        UPDATE["0x02 → Update Risk"]
        LIQ{"riskScore ≥ 80?"}
        LIQUIDATED["isLiquidated = true"]
    end

    subgraph Users["User Actions"]
        SELLER["Seller<br/>Uploads Invoice"]
        INVESTOR["Investor<br/>Purchases Invoice"]
        CLAIM["Investor<br/>Claims Liquidation"]
        SETTLE["Request<br/>Settlement"]
    end

    SELLER -->|"invoice data"| HTTP
    HTTP --> AI --> CONSENSUS --> ENCODE --> ONREPORT
    ONREPORT --> TOK

    CRON --> AI
    ONREPORT --> UPDATE
    UPDATE --> LIQ
    LIQ -->|Yes| LIQUIDATED
    LIQUIDATED --> CLAIM

    SETTLE -->|"emits event"| LOG
    LOG --> ONREPORT
    ONREPORT --> RELEASE

    INVESTOR -->|"pays advance"| TOK
```

---

## 🔗 Chainlink CRE Integration (Core of This Project)

InvoiceGuard uses all three CRE trigger types in a unified financial state machine:

| Trigger Type | Purpose | Contract Effect |
|---|---|---|
| **HTTP Trigger** | Tokenization | Calls `onReport` (`0x00` prefix) |
| **CRON Trigger** | Risk reassessment | Calls `_updateRiskScore` (`0x02` prefix) |
| **Log Trigger** | Settlement automation | Calls `_releasePayment` (`0x01` prefix) |

**CRE is not decorative.**

Risk updates directly modify financial state. Consensus-verified off-chain computation is required before altering on-chain liquidation logic. A centralized cron server would introduce manipulation risk.

CRE ensures:

- Deterministic execution
- Consensus aggregation
- Tamper-resistant state transitions

---

## ⚙️ Smart Contract Architecture

**Core Contract:** `InvoiceToken.sol`

Key features:

- `onReport(bytes metadata, bytes report)` — CRE entry point
- Prefix-based routing:
  - `0x00` → Tokenize
  - `0x01` → Release payment
  - `0x02` → Update risk
- Liquidation threshold: **80**
- Liquidation discount: **15%**
- Basis point math for precision
- State-change-before-external-call pattern
- Reserve-backed liquidation payouts

---

## 📊 Liquidation Logic

```solidity
if (newScore >= LIQUIDATION_THRESHOLD && !isPaid && !isLiquidated) {
    isLiquidated = true;
    liquidationPrice = amount * (10000 - 1500) / 10000;
}
```

**Deterministic. No human approval.**

---

## 🧪 CRE Workflow Trigger Walkthrough

To test locally using `cre workflow simulate`:

### Trigger 0 — HTTP (Tokenization)

```bash
cd workflow
cre workflow simulate . --broadcast
# Select trigger-index: 0
```

Payload:

```json
{
  "ipfsHash": "QmDemo123",
  "debtorName": "Meridian Capital Corp",
  "amount": "2500000000000000000",
  "dueDate": 1756684800,
  "seller": "0xSELLER_ADDRESS"
}
```

<!-- INSERT HTTP SIMULATION SCREENSHOT HERE -->

### Trigger 1 — CRON (Risk Reassessment)

```bash
cre workflow simulate . --broadcast
# Select trigger-index: 1
```

Expected output:

```
[CRON] Found unpaid invoices
[CRON] Updating risk...
[TX] Status: 2
```

<!-- INSERT CRON SIMULATION SCREENSHOT HERE -->

### Trigger 2 — LOG (Settlement)

Requires a real `SettlementRequested` event on-chain.

```bash
cre workflow simulate . \
  --broadcast \
  --trigger-index 2 \
  --evm-tx-hash 0xTRANSACTION_HASH \
  --evm-event-index 0
```

<!-- INSERT LOG TRIGGER SCREENSHOT HERE -->

---

## 🖥️ Frontend Overview

### Dashboard

- Active invoices
- Liquidated invoices
- Risk gauge visualization

### Invoice Detail

- Advance rate calculation
- Liquidation threshold display
- Claim liquidation button

### Monitor Page

- Total unpaid value
- High-risk count
- Liquidated count
- Real-time on-chain state

<!-- INSERT DASHBOARD SCREENSHOT HERE -->

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Smart Contracts | Solidity 0.8.x, Foundry |
| CRE Workflow | TypeScript, Chainlink CRE SDK |
| AI Risk Scoring | Google Gemini API |
| Frontend | React, Vite |
| Web3 | Wagmi, Viem |
| Network | Ethereum Sepolia Testnet |

---

## 🚀 Local Setup

### Smart Contracts

```bash
cd contracts
forge install
forge build
forge test
```

### CRE Workflow

```bash
cd workflow
bun install
cre workflow simulate . --broadcast
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

#### Environment Variables (`.env`)

```bash
VITE_CONTRACT_ADDRESS=0x013E47Bfc9C25902Ef05A5699fF9c47149Aba759
VITE_NETWORK=sepolia
VITE_CRE_HTTP_ENDPOINT=http://localhost:8080/workflow
VITE_WC_PROJECT_ID=your_walletconnect_project_id
```

---

##  Challenges We Faced

- CRE forwarder gating on Sepolia
- Ensuring correct report prefix routing
- Syncing frontend with contract events
- Ensuring deterministic demo flows

---

## Accomplishments

- Implemented all three CRE triggers
- Built prefix-based report routing
- Designed on-chain liquidation enforcement
- Created end-to-end tokenization → monitoring → liquidation lifecycle
- Demonstrated deterministic capital protection

---

##  Roadmap

- Integrate regulated credit data providers
- Add escrow-based settlement module
- Deploy to mainnet
- Integrate with RWA marketplaces
- Add secondary trading module

---

## 🔒 Why This Matters

InvoiceGuard transforms:

> Off-chain credit intelligence →
> Consensus-verified computation →
> Deterministic on-chain liquidation enforcement.

**CRE is the control layer.**