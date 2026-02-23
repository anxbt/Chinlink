export interface Invoice {
  id: string;
  debtorName: string;
  amount: number;
  dueDate: string;
  riskScore: number;
  status: "active" | "high-risk" | "liquidated" | "settled";
  advanceRate: number;
  liquidationThreshold: number;
  liquidationDiscount: number;
  riskHistory: { date: string; score: number; event?: string }[];
}

export const invoices: Invoice[] = [
  {
    id: "INV-0x7A3F",
    debtorName: "Meridian Capital Corp",
    amount: 2_450_000,
    dueDate: "2026-04-15",
    riskScore: 23,
    status: "active",
    advanceRate: 85,
    liquidationThreshold: 80,
    liquidationDiscount: 12,
    riskHistory: [
      { date: "2026-01-15", score: 12 },
      { date: "2026-01-22", score: 15 },
      { date: "2026-02-01", score: 18 },
      { date: "2026-02-08", score: 20 },
      { date: "2026-02-15", score: 23 },
    ],
  },
  {
    id: "INV-0xB2E1",
    debtorName: "Ashford Industries Ltd",
    amount: 1_780_000,
    dueDate: "2026-03-28",
    riskScore: 67,
    status: "high-risk",
    advanceRate: 75,
    liquidationThreshold: 80,
    liquidationDiscount: 15,
    riskHistory: [
      { date: "2026-01-10", score: 30 },
      { date: "2026-01-20", score: 42 },
      { date: "2026-02-01", score: 55 },
      { date: "2026-02-10", score: 61 },
      { date: "2026-02-18", score: 67 },
    ],
  },
  {
    id: "INV-0xD4C8",
    debtorName: "Greystone Logistics Inc",
    amount: 3_120_000,
    dueDate: "2026-03-01",
    riskScore: 92,
    status: "liquidated",
    advanceRate: 80,
    liquidationThreshold: 80,
    liquidationDiscount: 18,
    riskHistory: [
      { date: "2026-01-05", score: 45 },
      { date: "2026-01-15", score: 58 },
      { date: "2026-01-25", score: 72 },
      { date: "2026-02-05", score: 81, event: "Threshold Breach" },
      { date: "2026-02-12", score: 92, event: "Liquidation Triggered" },
    ],
  },
  {
    id: "INV-0xF1A6",
    debtorName: "Pinnacle Trade Finance",
    amount: 890_000,
    dueDate: "2026-02-28",
    riskScore: 8,
    status: "settled",
    advanceRate: 90,
    liquidationThreshold: 80,
    liquidationDiscount: 10,
    riskHistory: [
      { date: "2026-01-01", score: 5 },
      { date: "2026-01-15", score: 7 },
      { date: "2026-02-01", score: 8 },
    ],
  },
  {
    id: "INV-0x9E3B",
    debtorName: "Vectis Capital Partners",
    amount: 5_600_000,
    dueDate: "2026-05-10",
    riskScore: 41,
    status: "active",
    advanceRate: 82,
    liquidationThreshold: 80,
    liquidationDiscount: 14,
    riskHistory: [
      { date: "2026-01-20", score: 22 },
      { date: "2026-02-01", score: 30 },
      { date: "2026-02-10", score: 35 },
      { date: "2026-02-18", score: 41 },
    ],
  },
  {
    id: "INV-0x6D2F",
    debtorName: "Harmon Steel & Alloys",
    amount: 1_250_000,
    dueDate: "2026-04-02",
    riskScore: 85,
    status: "liquidated",
    advanceRate: 78,
    liquidationThreshold: 80,
    liquidationDiscount: 20,
    riskHistory: [
      { date: "2026-01-08", score: 50 },
      { date: "2026-01-22", score: 65 },
      { date: "2026-02-05", score: 78 },
      { date: "2026-02-12", score: 82, event: "Threshold Breach" },
      { date: "2026-02-19", score: 85, event: "Liquidation Triggered" },
    ],
  },
];

export interface MonitorEntry {
  invoiceId: string;
  oldScore: number;
  newScore: number;
  delta: number;
  liquidationTriggered: boolean;
  timestamp: string;
}

export const monitorEntries: MonitorEntry[] = [
  { invoiceId: "INV-0x7A3F", oldScore: 20, newScore: 23, delta: 3, liquidationTriggered: false, timestamp: "2026-02-21T06:00:00Z" },
  { invoiceId: "INV-0xB2E1", oldScore: 61, newScore: 67, delta: 6, liquidationTriggered: false, timestamp: "2026-02-21T06:00:00Z" },
  { invoiceId: "INV-0xD4C8", oldScore: 81, newScore: 92, delta: 11, liquidationTriggered: true, timestamp: "2026-02-21T06:00:00Z" },
  { invoiceId: "INV-0x9E3B", oldScore: 35, newScore: 41, delta: 6, liquidationTriggered: false, timestamp: "2026-02-21T06:00:00Z" },
  { invoiceId: "INV-0x6D2F", oldScore: 78, newScore: 85, delta: 7, liquidationTriggered: true, timestamp: "2026-02-21T06:00:00Z" },
];
