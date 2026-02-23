import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useEffect } from "react";
import {
  INVOICE_TOKEN_ADDRESS,
  InvoiceTokenAbi,
} from "@/config/contracts";

// ── Purchase Invoice ────────────────────────────────────────────────────

export function usePurchaseInvoice() {
  const queryClient = useQueryClient();
  const { writeContract, data: hash, isPending, error } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) {
      toast.success("Invoice purchased successfully!");
      queryClient.invalidateQueries({ queryKey: ["readContract"] });
      queryClient.invalidateQueries({ queryKey: ["readContracts"] });
    }
  }, [isSuccess, queryClient]);

  useEffect(() => {
    if (error) {
      toast.error(`Purchase failed: ${error.message.split("\n")[0]}`);
    }
  }, [error]);

  const purchase = (invoiceId: number, amount: bigint, advanceRate: number) => {
    const advanceAmount = (amount * BigInt(advanceRate)) / 100n;
    writeContract({
      address: INVOICE_TOKEN_ADDRESS,
      abi: InvoiceTokenAbi,
      functionName: "purchaseInvoice",
      args: [BigInt(invoiceId)],
      value: advanceAmount,
    });
  };

  return { purchase, isPending: isPending || isConfirming, isSuccess, error };
}

// ── Claim Liquidation ───────────────────────────────────────────────────

export function useClaimLiquidation() {
  const queryClient = useQueryClient();
  const { writeContract, data: hash, isPending, error } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) {
      toast.success("Liquidation claimed successfully!");
      queryClient.invalidateQueries({ queryKey: ["readContract"] });
      queryClient.invalidateQueries({ queryKey: ["readContracts"] });
    }
  }, [isSuccess, queryClient]);

  useEffect(() => {
    if (error) {
      toast.error(`Claim failed: ${error.message.split("\n")[0]}`);
    }
  }, [error]);

  const claim = (invoiceId: number) => {
    writeContract({
      address: INVOICE_TOKEN_ADDRESS,
      abi: InvoiceTokenAbi,
      functionName: "claimLiquidation",
      args: [BigInt(invoiceId)],
    });
  };

  return { claim, isPending: isPending || isConfirming, isSuccess, error };
}

// ── Request Settlement ──────────────────────────────────────────────────

export function useRequestSettlement() {
  const queryClient = useQueryClient();
  const { writeContract, data: hash, isPending, error } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) {
      toast.success("Settlement requested! CRE workflow will process it.");
      queryClient.invalidateQueries({ queryKey: ["readContract"] });
      queryClient.invalidateQueries({ queryKey: ["readContracts"] });
    }
  }, [isSuccess, queryClient]);

  useEffect(() => {
    if (error) {
      toast.error(`Settlement request failed: ${error.message.split("\n")[0]}`);
    }
  }, [error]);

  const requestSettlement = (invoiceId: number, reason: string = "Manual settlement request") => {
    writeContract({
      address: INVOICE_TOKEN_ADDRESS,
      abi: InvoiceTokenAbi,
      functionName: "requestSettlement",
      args: [BigInt(invoiceId), reason],
    });
  };

  return { requestSettlement, isPending: isPending || isConfirming, isSuccess, error };
}
