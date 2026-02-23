import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CRE_HTTP_ENDPOINT } from "@/config/contracts";

interface TokenizeInput {
  ipfsHash: string;
  debtorName: string;
  amount: string;
  dueDate: number;
  seller?: string;
  riskScore?: number;
}

export function useTokenize() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: TokenizeInput) => {
      const res = await fetch(CRE_HTTP_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error(`CRE trigger failed: ${res.status}`);
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`Invoice submitted to CRE workflow (risk score: ${data?.riskScore ?? "pending"})`);
      queryClient.invalidateQueries({ queryKey: ["readContract"] });
      queryClient.invalidateQueries({ queryKey: ["readContracts"] });
    },
    onError: (err: Error) => {
      toast.error(`Tokenization failed: ${err.message}`);
    },
  });
}
