import { motion } from "framer-motion";

const triggers = [
  { type: "HTTP Trigger", desc: "Invoice Tokenization", label: "POST" },
  { type: "Log Trigger", desc: "Settlement Detection", label: "EVENT" },
  { type: "CRON Trigger", desc: "Risk Reassessment", label: "0 6 * * *" },
];

const CRETriggers = () => (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-border rounded-sm overflow-hidden">
    {triggers.map((t, i) => (
      <motion.div
        key={t.type}
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        transition={{ delay: i * 0.08, duration: 0.3 }}
        viewport={{ once: true }}
        className="p-4 bg-card"
      >
        <span className="text-[10px] font-mono text-primary/60 block mb-2">{t.label}</span>
        <h4 className="text-xs font-mono text-foreground mb-0.5">{t.type}</h4>
        <p className="text-[11px] text-muted-foreground">{t.desc}</p>
      </motion.div>
    ))}
  </div>
);

export default CRETriggers;
