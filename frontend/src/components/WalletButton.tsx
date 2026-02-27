import { ConnectKitButton } from "connectkit";
import { useDisconnect } from "wagmi";

const WalletButton = () => {
  const { disconnect } = useDisconnect();

  return (
    <ConnectKitButton.Custom>
      {({ isConnected, show, truncatedAddress, ensName }) =>
        isConnected ? (
          <div className="flex items-center gap-1.5">
            <button
              onClick={show}
              className="px-3 py-1 text-[10px] font-mono rounded-sm border border-border hover:border-muted-foreground/30 transition-colors text-muted-foreground hover:text-foreground"
            >
              {ensName ?? truncatedAddress}
            </button>
            <button
              onClick={() => disconnect()}
              className="px-2 py-1 text-[10px] font-mono rounded-sm border border-border hover:border-destructive/50 hover:text-destructive transition-colors text-muted-foreground/50"
              title="Disconnect wallet"
            >
              ✕
            </button>
          </div>
        ) : (
          <button
            onClick={show}
            className="px-3 py-1 text-[10px] font-mono rounded-sm border border-border hover:border-muted-foreground/30 transition-colors text-muted-foreground hover:text-foreground"
          >
            Connect
          </button>
        )
      }
    </ConnectKitButton.Custom>
  );
};

export default WalletButton;
