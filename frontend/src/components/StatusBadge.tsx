import { cn } from "@/lib/utils";

type Status = "active" | "high-risk" | "liquidated" | "settled";

const statusStyles: Record<Status, string> = {
  active: "bg-primary/10 text-primary",
  "high-risk": "bg-warning/10 text-warning",
  liquidated: "bg-destructive/10 text-destructive",
  settled: "bg-muted text-muted-foreground",
};

const statusLabels: Record<Status, string> = {
  active: "Active",
  "high-risk": "High Risk",
  liquidated: "Liquidated",
  settled: "Settled",
};

const StatusBadge = ({ status }: { status: Status }) => (
  <span
    className={cn(
      "inline-flex items-center px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider rounded-sm",
      statusStyles[status]
    )}
  >
    {statusLabels[status]}
  </span>
);

export default StatusBadge;
