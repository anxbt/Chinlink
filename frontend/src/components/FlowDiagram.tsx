import { motion } from "framer-motion";

const steps = [
  "HTTP Request",
  "AI Risk Engine",
  "CRE Oracle",
  "On-chain Update",
  "Liquidation Trigger",
];

const FlowDiagram = () => (
  <div className="flex items-center justify-start gap-0 overflow-x-auto">
    {steps.map((step, i) => (
      <div key={step} className="flex items-center">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ delay: i * 0.08, duration: 0.3 }}
          viewport={{ once: true }}
          className="px-3 py-2 border border-border rounded-sm bg-secondary text-[11px] font-mono text-muted-foreground whitespace-nowrap"
        >
          {step}
        </motion.div>
        {i < steps.length - 1 && (
          <span className="text-muted-foreground/30 font-mono text-[10px] mx-1.5">→</span>
        )}
      </div>
    ))}
  </div>
);

export default FlowDiagram;
