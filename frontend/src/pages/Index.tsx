import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useBlockNumber } from "wagmi";
import ComparisonBlock from "@/components/ComparisonBlock";
import FlowDiagram from "@/components/FlowDiagram";
import CRETriggers from "@/components/CRETriggers";
import { useAllInvoices, formatAmount } from "@/hooks/useInvoices";

const Index = () => {
  const { data: invoices } = useAllInvoices();
  const { data: blockNumber } = useBlockNumber();

  const activeCount = invoices.filter((i) => i.status === "active").length;
  const totalNotional = invoices.reduce((sum, i) => sum + i.amount, 0n);
  const liquidatedCount = invoices.filter((i) => i.status === "liquidated").length;

  const stats = [
    { label: "Active Invoices", value: activeCount.toString() },
    { label: "Total Notional", value: invoices.length > 0 ? formatAmount(totalNotional) : "0 ETH" },
    { label: "Liquidations", value: liquidatedCount.toString() },
    { label: "On-chain Invoices", value: invoices.length.toString() },
    { label: "Oracle Block", value: blockNumber ? `#${blockNumber.toLocaleString()}` : "..." },
  ];

  return (
    <div className="bg-gradient-main min-h-screen pt-11">
      {/* System Header */}
      <section className="border-b border-border">
        <div className="container mx-auto px-6 py-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-widest mb-2">
                  Protocol / Credit Risk Oracle
                </p>
                <h1 className="text-lg font-semibold text-foreground leading-tight mb-1">
                  Decentralized Credit Risk Oracle for Private Debt
                </h1>
                <p className="text-xs text-muted-foreground max-w-lg">
                  Continuous on-chain risk monitoring. Automated liquidation enforcement.
                  Deterministic, risk-adjusted, consensus-verified.
                </p>
              </div>
              <div className="hidden md:flex gap-2">
                <Link
                  to="/dashboard"
                  className="px-4 py-1.5 rounded-sm bg-secondary text-secondary-foreground text-xs font-mono border border-border hover:border-muted-foreground/30 transition-colors"
                >
                  Invoices →
                </Link>
                <Link
                  to="/monitor"
                  className="px-4 py-1.5 rounded-sm bg-secondary text-secondary-foreground text-xs font-mono border border-border hover:border-muted-foreground/30 transition-colors"
                >
                  Monitor →
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Protocol Stats Bar */}
      <section className="border-b border-border">
        <div className="container mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-5 divide-x divide-border">
            {stats.map((stat) => (
              <div key={stat.label} className="py-3 px-4 first:pl-0">
                <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider mb-0.5">{stat.label}</p>
                <p className="text-sm font-mono text-foreground">{stat.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison — Spec Table */}
      <section className="container mx-auto px-6 py-10 border-b border-border">
        <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-widest mb-4">
          Infrastructure Comparison
        </p>
        <ComparisonBlock />
      </section>

      {/* Pipeline */}
      <section className="container mx-auto px-6 py-10 border-b border-border">
        <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-widest mb-4">
          Risk Assessment Pipeline
        </p>
        <div className="border border-border rounded-sm p-5 bg-card">
          <FlowDiagram />
        </div>
      </section>

      {/* CRE Triggers */}
      <section className="container mx-auto px-6 py-10 border-b border-border">
        <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-widest mb-4">
          CRE Trigger Architecture
        </p>
        <CRETriggers />
      </section>

      {/* Footer */}
      <footer className="py-6">
        <div className="container mx-auto px-6 flex items-center justify-between">
          <span className="text-[10px] font-mono text-muted-foreground/40">
            InvoiceGuard Protocol — Deterministic credit risk enforcement
          </span>
          <span className="text-[10px] font-mono text-muted-foreground/30">
            MIT Licensed
          </span>
        </div>
      </footer>
    </div>
  );
};

export default Index;
