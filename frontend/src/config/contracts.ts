export const INVOICE_TOKEN_ADDRESS = (import.meta.env.VITE_CONTRACT_ADDRESS ??
  "0x8F61BF10258AB489d841B5dEdB49A98f738Cc430") as `0x${string}`;

export const CRE_HTTP_ENDPOINT =
  import.meta.env.VITE_CRE_HTTP_ENDPOINT ?? "http://localhost:8080/workflow";

export const LIQUIDATION_THRESHOLD = 80;
export const LIQUIDATION_DISCOUNT_BPS = 1500;

export const InvoiceTokenAbi = [
  // ── onReport (CRE forwarder or any caller when forwarder=0) ─────────
  {
    type: "function",
    name: "onReport",
    inputs: [
      { name: "metadata", type: "bytes" },
      { name: "report", type: "bytes" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  // ── Read Functions ──────────────────────────────────────────
  {
    type: "function",
    name: "getInvoice",
    inputs: [{ name: "invoiceId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "ipfsHash", type: "string" },
          { name: "debtorName", type: "string" },
          { name: "amount", type: "uint256" },
          { name: "dueDate", type: "uint256" },
          { name: "riskScore", type: "uint256" },
          { name: "isPaid", type: "bool" },
          { name: "lastAssessed", type: "uint256" },
          { name: "seller", type: "address" },
          { name: "isLiquidated", type: "bool" },
          { name: "liquidationPrice", type: "uint256" },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getUnpaidInvoices",
    inputs: [],
    outputs: [{ name: "", type: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getAdvanceRate",
    inputs: [{ name: "riskScore", type: "uint256" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "pure",
  },
  {
    type: "function",
    name: "nextInvoiceId",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "invoiceToInvestor",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
  // ── Write Functions ─────────────────────────────────────────
  {
    type: "function",
    name: "purchaseInvoice",
    inputs: [{ name: "invoiceId", type: "uint256" }],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "requestSettlement",
    inputs: [
      { name: "invoiceId", type: "uint256" },
      { name: "reason", type: "string" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "claimLiquidation",
    inputs: [{ name: "invoiceId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  // ── Events ──────────────────────────────────────────────────
  {
    type: "event",
    name: "InvoiceTokenized",
    inputs: [
      { name: "invoiceId", type: "uint256", indexed: true },
      { name: "debtorName", type: "string", indexed: false },
      { name: "amount", type: "uint256", indexed: false },
      { name: "riskScore", type: "uint256", indexed: false },
      { name: "advanceRate", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "InvoicePurchased",
    inputs: [
      { name: "invoiceId", type: "uint256", indexed: true },
      { name: "investor", type: "address", indexed: true },
      { name: "paidAmount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "SettlementRequested",
    inputs: [
      { name: "invoiceId", type: "uint256", indexed: true },
      { name: "reason", type: "string", indexed: false },
    ],
  },
  {
    type: "event",
    name: "PaymentReleased",
    inputs: [{ name: "invoiceId", type: "uint256", indexed: true }],
  },
  {
    type: "event",
    name: "RiskAlert",
    inputs: [
      { name: "invoiceId", type: "uint256", indexed: true },
      { name: "oldScore", type: "uint256", indexed: false },
      { name: "newScore", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "RiskLiquidated",
    inputs: [
      { name: "invoiceId", type: "uint256", indexed: true },
      { name: "riskScore", type: "uint256", indexed: false },
      { name: "liquidationPrice", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "LiquidationClaimed",
    inputs: [
      { name: "invoiceId", type: "uint256", indexed: true },
      { name: "investor", type: "address", indexed: false },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
] as const;
