import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import WalletButton from "./WalletButton";
import TokenizeForm from "./TokenizeForm";

const links = [
  { to: "/", label: "Overview" },
  { to: "/dashboard", label: "Invoices" },
  { to: "/monitor", label: "Risk Monitor" },
];

const Navbar = () => {
  const { pathname } = useLocation();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-background">
      <div className="container mx-auto flex items-center justify-between h-11 px-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="font-mono text-xs text-muted-foreground tracking-wide uppercase">
            InvoiceGuard
          </Link>
          <span className="text-border">|</span>
          <div className="flex items-center gap-1">
            {links.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className={cn(
                  "px-3 py-1 text-xs font-mono transition-colors rounded-sm",
                  pathname === to
                    ? "text-foreground bg-secondary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <TokenizeForm />
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            <span className="text-[10px] font-mono text-muted-foreground">Sepolia</span>
          </div>
          <WalletButton />
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
