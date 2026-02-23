import { ConnectKitButton } from "connectkit";

const WalletButton = () => {
  return (
    <ConnectKitButton.Custom>
      {({ isConnected, show, truncatedAddress, ensName }) => (
        <button
          onClick={show}
          className="px-3 py-1 text-[10px] font-mono rounded-sm border border-border hover:border-muted-foreground/30 transition-colors text-muted-foreground hover:text-foreground"
        >
          {isConnected ? (ensName ?? truncatedAddress) : "Connect"}
        </button>
      )}
    </ConnectKitButton.Custom>
  );
};

export default WalletButton;
