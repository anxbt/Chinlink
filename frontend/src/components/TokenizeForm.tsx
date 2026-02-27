import { useState } from "react";
import { useForm } from "react-hook-form";
import { useAccount } from "wagmi";
import { parseEther } from "viem";
import { useTokenize } from "@/hooks/useTokenize";
import { useTokenizeDirect } from "@/hooks/useTokenizeDirect";
import { CRE_HTTP_ENDPOINT } from "@/config/contracts";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface FormValues {
  debtorName: string;
  amount: string;
  dueDate: string;
  ipfsHash: string;
  riskScore: string;
}

// If CRE endpoint is localhost or empty, use direct on-chain path
const useDirectPath =
  !CRE_HTTP_ENDPOINT ||
  CRE_HTTP_ENDPOINT.includes("localhost") ||
  CRE_HTTP_ENDPOINT.includes("127.0.0.1");

const TokenizeForm = () => {
  const [open, setOpen] = useState(false);
  const { address } = useAccount();
  const tokenizeCre = useTokenize();
  const tokenizeDirect = useTokenizeDirect();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>();

  const isPending = useDirectPath ? tokenizeDirect.isPending : tokenizeCre.isPending;

  const onSubmit = (data: FormValues) => {
    const dueDateUnix = Math.floor(new Date(data.dueDate).getTime() / 1000);

    if (useDirectPath) {
      // Direct on-chain path: encode + call onReport directly (requires forwarder=address(0))
      tokenizeDirect.tokenize({
        ipfsHash: data.ipfsHash,
        debtorName: data.debtorName,
        amount: parseEther(data.amount),
        dueDate: dueDateUnix,
        riskScore: data.riskScore ? Number(data.riskScore) : 50,
        seller: address as `0x${string}`,
      });
      // The hook handles toast + cache invalidation; close on success via useEffect below
      reset();
      setOpen(false);
    } else {
      // CRE HTTP trigger path: POST to workflow endpoint
      tokenizeCre.mutate(
        {
          ipfsHash: data.ipfsHash,
          debtorName: data.debtorName,
          amount: parseEther(data.amount).toString(),
          dueDate: dueDateUnix,
          riskScore: data.riskScore ? Number(data.riskScore) : undefined,
          seller: address,
        },
        {
          onSuccess: () => {
            reset();
            setOpen(false);
          },
        }
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="px-2.5 py-1 text-[10px] font-mono rounded-sm border border-border hover:border-muted-foreground/30 transition-colors text-primary hover:text-foreground">
          + New
        </button>
      </DialogTrigger>
      <DialogContent className="bg-card border-border max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="text-sm font-mono">
            Tokenize Invoice
            {useDirectPath && (
              <span className="ml-2 text-[9px] font-mono text-muted-foreground/50 uppercase tracking-wider">
                direct / on-chain
              </span>
            )}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-2">
          <div>
            <label className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider block mb-1">
              Debtor Name
            </label>
            <input
              {...register("debtorName", { required: true })}
              className="w-full px-3 py-2 rounded-sm bg-secondary border border-border text-xs font-mono text-foreground focus:outline-none focus:border-primary"
              placeholder="Meridian Capital Corp"
            />
            {errors.debtorName && <p className="text-[10px] text-destructive mt-1">Required</p>}
          </div>
          <div>
            <label className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider block mb-1">
              Amount (ETH)
            </label>
            <input
              {...register("amount", { required: true })}
              type="number"
              step="0.001"
              className="w-full px-3 py-2 rounded-sm bg-secondary border border-border text-xs font-mono text-foreground focus:outline-none focus:border-primary"
              placeholder="0.01"
            />
            {errors.amount && <p className="text-[10px] text-destructive mt-1">Required</p>}
          </div>
          <div>
            <label className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider block mb-1">
              Due Date
            </label>
            <input
              {...register("dueDate", { required: true })}
              type="date"
              min={new Date(Date.now() + 86400000).toISOString().split("T")[0]}
              className="w-full px-3 py-2 rounded-sm bg-secondary border border-border text-xs font-mono text-foreground focus:outline-none focus:border-primary"
            />
            {errors.dueDate && <p className="text-[10px] text-destructive mt-1">Required</p>}
          </div>
          <div>
            <label className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider block mb-1">
              IPFS Hash
            </label>
            <input
              {...register("ipfsHash", { required: true })}
              className="w-full px-3 py-2 rounded-sm bg-secondary border border-border text-xs font-mono text-foreground focus:outline-none focus:border-primary"
              placeholder="QmYwAPJzv5CZsnA..."
            />
            {errors.ipfsHash && <p className="text-[10px] text-destructive mt-1">Required</p>}
          </div>
          <div>
            <label className="text-[10px] font-mono text-muted-foreground/60 uppercase tracking-wider block mb-1">
              Risk Score <span className="text-muted-foreground/30">(0–100{useDirectPath ? ", required for direct mode" : ", optional — AI will assess"})</span>
            </label>
            <input
              {...register("riskScore", { min: 0, max: 100, required: useDirectPath })}
              type="number"
              min="0"
              max="100"
              className="w-full px-3 py-2 rounded-sm bg-secondary border border-border text-xs font-mono text-foreground focus:outline-none focus:border-primary"
              placeholder={useDirectPath ? "45" : "Leave blank — AI will score automatically"}
            />
            {errors.riskScore && <p className="text-[10px] text-destructive mt-1">Required (0–100)</p>}
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="w-full py-2 rounded-sm bg-primary text-primary-foreground text-xs font-mono disabled:opacity-50"
          >
            {isPending
              ? "Confirming..."
              : useDirectPath
                ? "Tokenize Invoice (on-chain)"
                : "Tokenize Invoice (via CRE)"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default TokenizeForm;
