export type InvoiceStatus = "active" | "high-risk" | "liquidated" | "settled";

export interface Invoice {
  id: number;
  ipfsHash: string;
  debtorName: string;
  amount: bigint;
  dueDate: number;
  riskScore: number;
  isPaid: boolean;
  lastAssessed: number;
  seller: `0x${string}`;
  isLiquidated: boolean;
  liquidationPrice: bigint;
  status: InvoiceStatus;
  advanceRate: number;
  investor: `0x${string}` | null;
}

export interface RiskHistoryEntry {
  date: string;
  oldScore: number;
  newScore: number;
  event?: string;
}

export interface MonitorEntry {
  invoiceId: number;
  oldScore: number;
  newScore: number;
  delta: number;
  liquidationTriggered: boolean;
  blockNumber: bigint;
}

export function deriveStatus(
  isPaid: boolean,
  isLiquidated: boolean,
  riskScore: number
): InvoiceStatus {
  if (isPaid) return "settled";
  if (isLiquidated) return "liquidated";
  if (riskScore >= 60) return "high-risk";
  return "active";
}

export function calculateAdvanceRate(riskScore: number): number {
  if (riskScore <= 30) return 95;
  if (riskScore <= 60) return 85;
  if (riskScore <= 80) return 75;
  return 65;
}

export function formatInvoiceId(id: number): string {
  return `INV-#${id}`;
}
