import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import RiskGauge from "./RiskGauge";
import StatusBadge from "./StatusBadge";
import type { Invoice } from "@/types/invoice";
import { formatInvoiceId } from "@/types/invoice";
import { formatAmount, formatDueDate } from "@/hooks/useInvoices";

const InvoiceCard = ({ invoice }: { invoice: Invoice }) => {
  const isLiquidated = invoice.status === "liquidated";

  return (
    <Link to={`/invoice/${invoice.id}`}>
      <div
        className={cn(
          "bg-card border rounded-sm p-5 transition-colors hover:border-muted-foreground/30",
          isLiquidated ? "border-liquidated" : "border-border"
        )}
      >
        {isLiquidated && (
          <div className="mb-3 px-2.5 py-1.5 rounded-sm bg-destructive/8 text-destructive text-[10px] font-mono uppercase tracking-wider">
            Liquidated — Discount Exit Available
          </div>
        )}

        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="font-mono text-[10px] text-muted-foreground/50 mb-0.5">{formatInvoiceId(invoice.id)}</p>
            <h3 className="text-xs font-medium text-foreground">{invoice.debtorName}</h3>
          </div>
          <RiskGauge score={invoice.riskScore} size={52} />
        </div>

        <div className="flex items-end justify-between mt-3 pt-3 border-t border-border">
          <div>
            <p className="text-sm font-mono text-foreground">{formatAmount(invoice.amount)}</p>
            <p className="text-[10px] text-muted-foreground/50 font-mono mt-0.5">Due {formatDueDate(invoice.dueDate)}</p>
          </div>
          <StatusBadge status={invoice.status} />
        </div>

        {isLiquidated && (
          <button className="w-full mt-3 py-2 rounded-sm bg-destructive text-destructive-foreground text-xs font-mono">
            Claim Liquidation
          </button>
        )}

        {invoice.status === "active" && (
          <button className="w-full mt-3 py-2 rounded-sm bg-primary text-primary-foreground text-xs font-mono">
            Purchase
          </button>
        )}
      </div>
    </Link>
  );
};

export default InvoiceCard;
