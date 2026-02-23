import { motion } from "framer-motion";

const traditional = [
  "Static risk checks",
  "Manual liquidation",
  "Quarterly reassessment",
  "Subjective credit analysis",
];

const invoiceGuard = [
  "Daily risk reassessment (CRON)",
  "Automated liquidation threshold",
  "Deterministic on-chain enforcement",
  "Consensus-verified risk scoring",
];

const ComparisonBlock = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-border rounded-sm overflow-hidden">
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      viewport={{ once: true }}
      className="p-5 bg-card"
    >
      <h3 className="text-[10px] font-mono text-muted-foreground/60 mb-4 uppercase tracking-wider">
        Traditional Private Credit
      </h3>
      <ul className="space-y-2.5">
        {traditional.map((item) => (
          <li key={item} className="flex items-center gap-2.5 text-xs text-muted-foreground">
            <span className="w-1 h-1 rounded-full bg-muted-foreground/30 shrink-0" />
            {item}
          </li>
        ))}
      </ul>
    </motion.div>

    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      transition={{ duration: 0.4, delay: 0.1 }}
      viewport={{ once: true }}
      className="p-5 bg-card"
    >
      <h3 className="text-[10px] font-mono text-primary/70 mb-4 uppercase tracking-wider">
        InvoiceGuard Protocol
      </h3>
      <ul className="space-y-2.5">
        {invoiceGuard.map((item) => (
          <li key={item} className="flex items-center gap-2.5 text-xs text-foreground">
            <span className="w-1 h-1 rounded-full bg-primary shrink-0" />
            {item}
          </li>
        ))}
      </ul>
    </motion.div>
  </div>
);

export default ComparisonBlock;
