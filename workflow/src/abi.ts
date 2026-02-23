/**
 * InvoiceToken contract ABI — viem-compatible const export.
 *
 * Only includes the functions and events referenced by the CRE workflow:
 *   - getInvoice(uint256)         → read invoice struct
 *   - getUnpaidInvoices()         → read array of unpaid IDs
 *   - SettlementRequested event   → log trigger target
 */
export const InvoiceTokenAbi = [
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
    type: "event",
    name: "SettlementRequested",
    inputs: [
      { name: "invoiceId", type: "uint256", indexed: true },
      { name: "reason", type: "string", indexed: false },
    ],
  },
] as const;
