import { useAllInvoices, formatAmount } from "@/hooks/useInvoices";
import InvoiceCard from "@/components/InvoiceCard";
import TokenizeForm from "@/components/TokenizeForm";

const Dashboard = () => {
  const { data: invoices, isLoading } = useAllInvoices();
  const activeCount = invoices.filter((i) => i.status === "active").length;

  if (isLoading) {
    return (
      <div className="bg-gradient-main min-h-screen pt-11">
        <div className="container mx-auto px-6 py-8">
          <div className="flex items-end justify-between mb-6">
            <div>
              <p className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-widest mb-1">
                Protocol / Invoices
              </p>
              <h1 className="text-base font-semibold text-foreground">Invoice Marketplace</h1>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border rounded-sm overflow-hidden">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-background p-px">
                <div className="bg-card border border-border rounded-sm p-5 animate-pulse">
                  <div className="h-3 bg-secondary rounded w-1/3 mb-3" />
                  <div className="h-4 bg-secondary rounded w-2/3 mb-4" />
                  <div className="h-3 bg-secondary rounded w-1/2" />
                </div>
              </div>
            ))}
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
              Protocol / Invoices
            </p>
            <h1 className="text-base font-semibold text-foreground">Invoice Marketplace</h1>
          </div>
          <div className="flex items-center gap-4 text-[10px] font-mono text-muted-foreground/50">
            <span>{invoices.length} instruments</span>
            <span>{activeCount} active</span>
            <TokenizeForm />
          </div>
        </div>

        {invoices.length === 0 ? (
          <div className="border border-border rounded-sm bg-card p-10 text-center">
            <p className="text-xs font-mono text-muted-foreground/50">
              No invoices found. Tokenize your first invoice to get started.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border rounded-sm overflow-hidden">
            {invoices.map((inv) => (
              <div key={inv.id} className="bg-background p-px">
                <InvoiceCard invoice={inv} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
