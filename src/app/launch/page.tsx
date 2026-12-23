import { LaunchStudio } from "@/components/LaunchStudio";

export default function LaunchPage() {
  return (
    <>
      <div className="state">
        <div className="kicker">Ink Sepolia test mode</div>
        <p>
          Launch Studio supports Ink Sepolia (chain 763373) and Ink Mainnet (chain 57073). Sepolia is the default so you can rehearse deployment and registration before any mainnet transaction.
          Switch networks only on the Deploy step. TrueInk never holds a private key.
        </p>
        <p>
          <a href="https://explorer-sepolia.inkonchain.com" target="_blank" rel="noreferrer">Open the Ink Sepolia explorer</a>
          {" · "}
          <a href="https://explorer.inkonchain.com" target="_blank" rel="noreferrer">Open the Ink Mainnet explorer</a>
        </p>
      </div>
      <LaunchStudio />
    </>
  );
}
