/**
 * useTokenizeDirect
 *
 * Fallback tokenize path when CRE HTTP trigger is unavailable (e.g., org is GATED).
 * Encodes the tokenize report bytes and calls `onReport(0x00...)` directly on the
 * InvoiceToken contract via the connected wallet.
 *
 * Only works when the contract was deployed with `forwarder = address(0)`.
 */
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useEffect } from "react";
import { encodeAbiParameters, parseAbiParameters, concat, toBytes } from "viem";
import { INVOICE_TOKEN_ADDRESS, InvoiceTokenAbi } from "@/config/contracts";

export interface DirectTokenizeInput {
    ipfsHash: string;
    debtorName: string;
    /** Amount in wei (as bigint) */
    amount: bigint;
    /** Unix timestamp for due date */
    dueDate: number;
    /** Risk score 0–100 */
    riskScore: number;
    /** Seller address */
    seller: `0x${string}`;
}

function buildTokenizeReport(input: DirectTokenizeInput): `0x${string}` {
    // prefix 0x00 + abi.encode(ipfsHash, debtorName, amount, dueDate, riskScore, seller)
    const encoded = encodeAbiParameters(
        parseAbiParameters("string, string, uint256, uint256, uint256, address"),
        [
            input.ipfsHash,
            input.debtorName,
            input.amount,
            BigInt(input.dueDate),
            BigInt(input.riskScore),
            input.seller,
        ]
    );
    // Prepend 0x00 prefix byte
    const prefix = new Uint8Array([0x00]);
    const encodedBytes = toBytes(encoded);
    const report = concat([prefix, encodedBytes]);
    // Convert back to hex string
    return ("0x" + Buffer.from(report).toString("hex")) as `0x${string}`;
}

export function useTokenizeDirect() {
    const queryClient = useQueryClient();
    const { writeContract, data: hash, isPending, error } = useWriteContract();
    const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

    useEffect(() => {
        if (isSuccess) {
            toast.success("Invoice tokenized on-chain! Block confirmed.");
            queryClient.invalidateQueries({ queryKey: ["readContract"] });
            queryClient.invalidateQueries({ queryKey: ["readContracts"] });
        }
    }, [isSuccess, queryClient]);

    useEffect(() => {
        if (error) {
            const msg = error.message.split("\n")[0];
            toast.error(`Direct tokenize failed: ${msg}`);
        }
    }, [error]);

    const tokenize = (input: DirectTokenizeInput) => {
        const report = buildTokenizeReport(input);
        writeContract({
            address: INVOICE_TOKEN_ADDRESS,
            abi: InvoiceTokenAbi,
            functionName: "onReport",
            args: ["0x", report],
        });
    };

    return { tokenize, isPending: isPending || isConfirming, isSuccess, hash };
}
