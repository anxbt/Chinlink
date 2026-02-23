import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAllInvoices, formatAmount } from "@/hooks/useInvoices";
import { formatInvoiceId } from "@/types/invoice";
import { LIQUIDATION_THRESHOLD } from "@/config/contracts";

const Monitor = () => {
  const { data: invoices, isLoading } = useAllInvoices();

  const unpaidInvoices = invoices.filter((i) => i.status !== "settled");
  const totalUnpaid = unpaidInvoices.reduce((sum, i) => sum + i.amount, 0n);
  const highRiskCount = invoices.filter((i) => i.riskScore >= 60).length;
  const liquidatedCount = invoices.filter((i) => i.status === "liquidated").length;

  if (isLoading) {
    return (
      <div className="bg-gradient-main min-h-screen pt-11">
        <div className="container mx-auto px-6 py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-5 bg-secondary rounded w-1/3" />
            <div className="h-32 bg-secondary rounded" />
            <div className="h-64 bg-secondary rounded" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-main min-h-screen pt-11">
      <div className="container mx-auto px-6 py-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-widest mb-1">
              Protocol / Risk Monitor
            </p>
            <h1 className="text-base font-semibold text-foreground">CRON Risk Reassessment</h1>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground/40">
            {invoices.length > 0 ? `${invoices.length} invoices on-chain` : "No invoices yet"}
          </span>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-px bg-border rounded-sm overflow-hidden mb-6">
          {[
            { label: "Total Unpaid", value: formatAmount(totalUnpaid) },
            { label: "High Risk", value: highRiskCount.toString(), warn: highRiskCount > 0 },
            { label: "Liquidated", value: liquidatedCount.toString(), danger: liquidatedCount > 0 },
          ].map((stat) => (
            <div key={stat.label} className="p-4 bg-card">
              <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider mb-1">{stat.label}</p>
              <p className={`text-lg font-mono ${
                stat.danger ? "text-destructive" : stat.warn ? "text-warning" : "text-foreground"
              }`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="border border-border rounded-sm bg-card overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                {["Invoice", "Debtor", "Risk Score", "Status", "Liquidated"].map((h) => (
                  <th key={h} className="text-left text-[10px] font-mono font-normal text-muted-foreground/60 uppercase tracking-wider px-4 py-2.5">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {unpaidInvoices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[10px] font-mono text-muted-foreground/40">
                    No unpaid invoices to monitor. Tokenize an invoice to begin.
                  </td>
                </tr>
              ) : (
                unpaidInvoices.map((invoice, i) => (
                  <motion.tr
                    key={invoice.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.04 }}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-4 py-2.5">
                      <Link to={`/invoice/${invoice.id}`} className="font-mono text-xs text-primary hover:underline">
                        {formatInvoiceId(invoice.id)}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-foreground">{invoice.debtorName}</td>
                    <td className={`px-4 py-2.5 font-mono text-xs ${
                      invoice.riskScore >= LIQUIDATION_THRESHOLD ? "text-destructive" :
                      invoice.riskScore >= 60 ? "text-warning" : "text-foreground"
                    }`}>
                      {invoice.riskScore}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`text-[10px] font-mono uppercase ${
                        invoice.status === "liquidated" ? "text-destructive" :
                        invoice.status === "high-risk" ? "text-warning" :
                        "text-muted-foreground"
                      }`}>
                        {invoice.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {invoice.isLiquidated ? (
                        <span className="text-[10px] font-mono text-destructive uppercase">Yes</span>
                      ) : (
                        <span className="text-[10px] font-mono text-muted-foreground/40">No</span>
                      )}
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Monitor;
