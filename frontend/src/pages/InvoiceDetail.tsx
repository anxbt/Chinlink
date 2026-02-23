import { useParams, Link } from "react-router-dom";
import { useAccount } from "wagmi";
import { useInvoice, formatAmount, formatDueDate } from "@/hooks/useInvoices";
import { usePurchaseInvoice, useClaimLiquidation, useRequestSettlement } from "@/hooks/useContractActions";
import { formatInvoiceId } from "@/types/invoice";
import { LIQUIDATION_THRESHOLD, LIQUIDATION_DISCOUNT_BPS } from "@/config/contracts";
import RiskGauge from "@/components/RiskGauge";
import StatusBadge from "@/components/StatusBadge";
import { motion } from "framer-motion";

const InvoiceDetail = () => {
  const { id } = useParams<{ id: string }>();
  const invoiceId = Number(id);
  const { data: invoice, isLoading } = useInvoice(invoiceId);
  const { isConnected } = useAccount();

  const { purchase, isPending: purchasePending } = usePurchaseInvoice();
  const { claim, isPending: claimPending } = useClaimLiquidation();
  const { requestSettlement, isPending: settlePending } = useRequestSettlement();

  if (isLoading) {
    return (
      <div className="bg-gradient-main min-h-screen pt-11">
        <div className="container mx-auto px-6 py-8 max-w-4xl">
          <div className="animate-pulse space-y-4">
            <div className="h-3 bg-secondary rounded w-1/4" />
            <div className="h-5 bg-secondary rounded w-1/2" />
            <div className="h-64 bg-secondary rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="bg-gradient-main min-h-screen pt-11 flex items-center justify-center">
        <div className="text-center">
          <p className="text-xs text-muted-foreground mb-3 font-mono">Invoice not found</p>
          <Link to="/dashboard" className="text-primary text-xs font-mono">← Back to Invoices</Link>
        </div>
      </div>
    );
  }

  const isLiquidated = invoice.status === "liquidated";
  const liquidationDiscountPercent = LIQUIDATION_DISCOUNT_BPS / 100;

  const riskEntries = [
    {
      date: invoice.lastAssessed > 0
        ? new Date(invoice.lastAssessed * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" })
        : "Current",
      score: invoice.riskScore,
      event: invoice.isLiquidated ? "Liquidation Triggered" : invoice.riskScore >= LIQUIDATION_THRESHOLD ? "Threshold Breach" : undefined,
    },
  ];

  return (
    <div className="bg-gradient-main min-h-screen pt-11">
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 mb-6 text-[10px] font-mono text-muted-foreground/50">
          <Link to="/dashboard" className="hover:text-foreground transition-colors">Invoices</Link>
          <span>/</span>
          <span className="text-foreground">{formatInvoiceId(invoice.id)}</span>
        </div>

        {/* Header */}
        <div className="flex items-start justify-between pb-6 border-b border-border mb-6">
          <div>
            <h1 className="text-base font-semibold text-foreground mb-0.5">{invoice.debtorName}</h1>
            <p className="font-mono text-[10px] text-muted-foreground/50">{formatInvoiceId(invoice.id)}</p>
          </div>
          <div className="flex items-center gap-4">
            <StatusBadge status={invoice.status} />
            <RiskGauge score={invoice.riskScore} size={72} />
          </div>
        </div>

        {isLiquidated && (
          <div className="mb-6 px-3 py-2 rounded-sm bg-destructive/8 border border-destructive/20 text-destructive text-[10px] font-mono uppercase tracking-wider">
            Liquidated — Discount exit at {liquidationDiscountPercent}% available
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-border rounded-sm overflow-hidden mb-6">
          {/* Risk History */}
          <div className="p-5 bg-card">
            <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider mb-4">
              Risk History
            </p>
            <div className="space-y-2.5">
              {riskEntries.map((entry, i) => {
                const barWidth = (entry.score / 100) * 100;
                const isThreshold = entry.score >= LIQUIDATION_THRESHOLD;
                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.06 }}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                      <span className="text-muted-foreground/50">{entry.date}</span>
                      <span style={{ color: isThreshold ? "hsl(0,62%,55%)" : "hsl(210,9%,58%)" }}>
                        {entry.score}
                      </span>
                    </div>
                    <div className="h-1 rounded-sm bg-secondary overflow-hidden">
                      <motion.div
                        className="h-full rounded-sm"
                        style={{
                          backgroundColor: isThreshold ? "hsl(0,62%,55%)" : "hsl(158,100%,33%)",
                        }}
                        initial={{ width: 0 }}
                        animate={{ width: `${barWidth}%` }}
                        transition={{ duration: 0.5, delay: i * 0.06 }}
                      />
                    </div>
                    {entry.event && (
                      <p className="text-[9px] text-destructive mt-0.5 font-mono uppercase tracking-wider">{entry.event}</p>
                    )}
                  </motion.div>
                );
              })}
              {riskEntries.length <= 1 && (
                <p className="text-[10px] font-mono text-muted-foreground/30 mt-2">
                  More history will appear after CRON risk reassessments.
                </p>
              )}
            </div>
          </div>

          {/* Financial Parameters */}
          <div className="p-5 bg-card">
            <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider mb-4">
              Parameters
            </p>
            <div className="space-y-3">
              {[
                { label: "Amount", value: formatAmount(invoice.amount) },
                { label: "Due Date", value: formatDueDate(invoice.dueDate) },
                { label: "Advance Rate", value: `${invoice.advanceRate}%` },
                { label: "Liq. Threshold", value: `${LIQUIDATION_THRESHOLD}` },
                { label: "Liq. Discount", value: `${liquidationDiscountPercent}%` },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-muted-foreground/50">{label}</span>
                  <span className="text-xs font-mono text-foreground">{value}</span>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-4 border-t border-border">
              <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider mb-3">
                Actions
              </p>
              {!isConnected ? (
                <p className="text-[10px] font-mono text-muted-foreground/40 text-center py-2">
                  Connect wallet to interact
                </p>
              ) : (
                <>
                  {(invoice.status === "active" || invoice.status === "high-risk") && !invoice.investor && (
                    <button
                      onClick={() => purchase(invoice.id, invoice.amount, invoice.advanceRate)}
                      disabled={purchasePending}
                      className="w-full py-2 rounded-sm bg-primary text-primary-foreground text-xs font-mono disabled:opacity-50"
                    >
                      {purchasePending ? "Confirming..." : `Purchase Invoice (${formatAmount((invoice.amount * BigInt(invoice.advanceRate)) / 100n)})`}
                    </button>
                  )}
                  {(invoice.status === "active" || invoice.status === "high-risk") && invoice.investor && (
                    <button
                      onClick={() => requestSettlement(invoice.id)}
                      disabled={settlePending}
                      className="w-full py-2 rounded-sm bg-secondary text-secondary-foreground text-xs font-mono border border-border disabled:opacity-50"
                    >
                      {settlePending ? "Requesting..." : "Request Settlement"}
                    </button>
                  )}
                  {isLiquidated && invoice.investor && (
                    <button
                      onClick={() => claim(invoice.id)}
                      disabled={claimPending}
                      className="w-full py-2 rounded-sm bg-destructive text-destructive-foreground text-xs font-mono disabled:opacity-50"
                    >
                      {claimPending ? "Claiming..." : "Claim Liquidation"}
                    </button>
                  )}
                  {isLiquidated && !invoice.investor && (
                    <p className="text-[10px] font-mono text-muted-foreground/40 text-center py-2">
                      Liquidated — No investor assigned
                    </p>
                  )}
                  {invoice.status === "settled" && (
                    <div className="text-[10px] font-mono text-muted-foreground/40 text-center py-2">
                      Settlement Complete
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceDetail;
