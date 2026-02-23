import { useWatchContractEvent } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatEther } from "viem";
import {
  INVOICE_TOKEN_ADDRESS,
  InvoiceTokenAbi,
} from "@/config/contracts";

const EventListener = () => {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["readContract"] });
    queryClient.invalidateQueries({ queryKey: ["readContracts"] });
  };

  useWatchContractEvent({
    address: INVOICE_TOKEN_ADDRESS,
    abi: InvoiceTokenAbi,
    eventName: "InvoiceTokenized",
    onLogs(logs) {
      for (const log of logs) {
        toast.success(`Invoice Tokenized: ${log.args.debtorName} (Risk: ${log.args.riskScore?.toString()})`);
      }
      invalidate();
    },
  });

  useWatchContractEvent({
    address: INVOICE_TOKEN_ADDRESS,
    abi: InvoiceTokenAbi,
    eventName: "InvoicePurchased",
    onLogs(logs) {
      for (const log of logs) {
        toast.success(`Invoice #${log.args.invoiceId?.toString()} Purchased`);
      }
      invalidate();
    },
  });

  useWatchContractEvent({
    address: INVOICE_TOKEN_ADDRESS,
    abi: InvoiceTokenAbi,
    eventName: "RiskAlert",
    onLogs(logs) {
      for (const log of logs) {
        toast.warning(
          `Risk Alert: Invoice #${log.args.invoiceId?.toString()} — ${log.args.oldScore?.toString()} → ${log.args.newScore?.toString()}`
        );
      }
      invalidate();
    },
  });

  useWatchContractEvent({
    address: INVOICE_TOKEN_ADDRESS,
    abi: InvoiceTokenAbi,
    eventName: "RiskLiquidated",
    onLogs(logs) {
      for (const log of logs) {
        toast.error(`Liquidation Triggered: Invoice #${log.args.invoiceId?.toString()}`);
      }
      invalidate();
    },
  });

  useWatchContractEvent({
    address: INVOICE_TOKEN_ADDRESS,
    abi: InvoiceTokenAbi,
    eventName: "PaymentReleased",
    onLogs(logs) {
      for (const log of logs) {
        toast.success(`Payment Released: Invoice #${log.args.invoiceId?.toString()}`);
      }
      invalidate();
    },
  });

  useWatchContractEvent({
    address: INVOICE_TOKEN_ADDRESS,
    abi: InvoiceTokenAbi,
    eventName: "LiquidationClaimed",
    onLogs(logs) {
      for (const log of logs) {
        toast.success(`Liquidation Claimed: Invoice #${log.args.invoiceId?.toString()}`);
      }
      invalidate();
    },
  });

  return null;
};

export default EventListener;
