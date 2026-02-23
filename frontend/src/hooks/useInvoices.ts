import { useMemo } from "react";
import { useReadContract, useReadContracts } from "wagmi";
import { formatEther } from "viem";
import {
  INVOICE_TOKEN_ADDRESS,
  InvoiceTokenAbi,
} from "@/config/contracts";
import {
  type Invoice,
  type MonitorEntry,
  type RiskHistoryEntry,
  deriveStatus,
  calculateAdvanceRate,
} from "@/types/invoice";

const zeroAddress = "0x0000000000000000000000000000000000000000" as `0x${string}`;

// ── Fetch all invoices ──────────────────────────────────────────────────

export function useAllInvoices() {
  const { data: nextId, isLoading: loadingCount } = useReadContract({
    address: INVOICE_TOKEN_ADDRESS,
    abi: InvoiceTokenAbi,
    functionName: "nextInvoiceId",
  });

  const invoiceCount = nextId ? Number(nextId) - 1 : 0;
  const ids = useMemo(
    () => Array.from({ length: invoiceCount }, (_, i) => i + 1),
    [invoiceCount]
  );

  const contracts = useMemo(
    () =>
      ids.flatMap((id) => [
        {
          address: INVOICE_TOKEN_ADDRESS,
          abi: InvoiceTokenAbi,
          functionName: "getInvoice" as const,
          args: [BigInt(id)],
        },
        {
          address: INVOICE_TOKEN_ADDRESS,
          abi: InvoiceTokenAbi,
          functionName: "invoiceToInvestor" as const,
          args: [BigInt(id)],
        },
      ]),
    [ids]
  );

  const { data: results, isLoading: loadingInvoices, refetch } = useReadContracts({
    contracts,
    query: { enabled: invoiceCount > 0 },
  });

  const invoices: Invoice[] = useMemo(() => {
    if (!results || results.length === 0) return [];
    return ids.map((id, i) => {
      const invoiceResult = results[i * 2];
      const investorResult = results[i * 2 + 1];

      if (invoiceResult.status !== "success" || !invoiceResult.result) {
        return null;
      }

      const inv = invoiceResult.result as any;
      const investor =
        investorResult.status === "success"
          ? (investorResult.result as `0x${string}`)
          : null;

      const riskScore = Number(inv.riskScore);
      return {
        id,
        ipfsHash: inv.ipfsHash,
        debtorName: inv.debtorName,
        amount: inv.amount as bigint,
        dueDate: Number(inv.dueDate),
        riskScore,
        isPaid: inv.isPaid as boolean,
        lastAssessed: Number(inv.lastAssessed),
        seller: inv.seller as `0x${string}`,
        isLiquidated: inv.isLiquidated as boolean,
        liquidationPrice: inv.liquidationPrice as bigint,
        status: deriveStatus(inv.isPaid, inv.isLiquidated, riskScore),
        advanceRate: calculateAdvanceRate(riskScore),
        investor: investor && investor !== zeroAddress ? investor : null,
      } satisfies Invoice;
    }).filter(Boolean) as Invoice[];
  }, [results, ids]);

  return {
    data: invoices,
    isLoading: loadingCount || loadingInvoices,
    refetch,
  };
}

// ── Fetch single invoice ────────────────────────────────────────────────

export function useInvoice(invoiceId: number) {
  const { data: invoiceData, isLoading: loadingInvoice } = useReadContract({
    address: INVOICE_TOKEN_ADDRESS,
    abi: InvoiceTokenAbi,
    functionName: "getInvoice",
    args: [BigInt(invoiceId)],
    query: { enabled: invoiceId > 0 },
  });

  const { data: investorData } = useReadContract({
    address: INVOICE_TOKEN_ADDRESS,
    abi: InvoiceTokenAbi,
    functionName: "invoiceToInvestor",
    args: [BigInt(invoiceId)],
    query: { enabled: invoiceId > 0 },
  });

  const invoice: Invoice | null = useMemo(() => {
    if (!invoiceData) return null;
    const inv = invoiceData as any;
    if (inv.amount === 0n) return null;

    const riskScore = Number(inv.riskScore);
    const investor = investorData as `0x${string}` | undefined;

    return {
      id: invoiceId,
      ipfsHash: inv.ipfsHash,
      debtorName: inv.debtorName,
      amount: inv.amount as bigint,
      dueDate: Number(inv.dueDate),
      riskScore,
      isPaid: inv.isPaid as boolean,
      lastAssessed: Number(inv.lastAssessed),
      seller: inv.seller as `0x${string}`,
      isLiquidated: inv.isLiquidated as boolean,
      liquidationPrice: inv.liquidationPrice as bigint,
      status: deriveStatus(inv.isPaid, inv.isLiquidated, riskScore),
      advanceRate: calculateAdvanceRate(riskScore),
      investor: investor && investor !== zeroAddress ? investor : null,
    } satisfies Invoice;
  }, [invoiceData, investorData, invoiceId]);

  return { data: invoice, isLoading: loadingInvoice };
}

// ── Format helpers ──────────────────────────────────────────────────────

export function formatAmount(amount: bigint): string {
  return `${formatEther(amount)} ETH`;
}

export function formatDueDate(unixTimestamp: number): string {
  return new Date(unixTimestamp * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
