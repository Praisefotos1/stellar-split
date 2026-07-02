/**
 * Freighter wallet integration helpers for StellarSplit.
 *
 * Provides functions to connect to the Freighter browser extension,
 * retrieve the current network, and sign transactions.
 */

import { isConnected, getPublicKey, signTransaction, getNetwork } from "@stellar/freighter-api";

export type NetworkType = "TESTNET" | "PUBLIC";

/**
 * Connect to Freighter wallet and retrieve the user's public key.
 *
 * @returns The user's Stellar public key (G... address)
 * @throws Error if Freighter is not installed or user denies access
 */
export async function connectWallet(): Promise<string> {
  // Check if Freighter is installed
  const connected = await isConnected();
  if (!connected) {
    throw new Error(
      "Freighter wallet is not installed. Please install it from https://www.freighter.app/"
    );
  }

  // Request public key (triggers connection permission if needed)
  const publicKey = await getPublicKey();
  if (!publicKey) {
    throw new Error("Failed to retrieve public key. User may have denied access.");
  }

  return publicKey;
}

/**
 * Get the currently selected network from Freighter.
 *
 * @returns "TESTNET" or "PUBLIC"
 * @throws Error if Freighter is not installed or network cannot be determined
 */
export async function getWalletNetwork(): Promise<NetworkType> {
  const connected = await isConnected();
  if (!connected) {
    throw new Error("Freighter wallet is not installed.");
  }

  const network = await getNetwork();
  if (network !== "TESTNET" && network !== "PUBLIC") {
    throw new Error(`Unsupported network: ${network}`);
  }

  return network;
}

/**
 * Sign a transaction XDR using Freighter.
 *
 * @param xdr Transaction envelope XDR string to sign
 * @param network Network to sign for ("TESTNET" or "PUBLIC")
 * @returns Signed transaction XDR string
 * @throws Error if signing fails or user rejects
 */
export async function signTransactionXdr(
  xdr: string,
  network: NetworkType = "TESTNET"
): Promise<string> {
  const connected = await isConnected();
  if (!connected) {
    throw new Error("Freighter wallet is not installed.");
  }

  // Map network type to Freighter network parameter
  const networkPassphrase =
    network === "TESTNET"
      ? "Test SDF Network ; September 2015"
      : "Public Global Stellar Network ; September 2015";

  const signedXdr = await signTransaction(xdr, {
    network: networkPassphrase,
    accountToSign: undefined, // Use the currently selected account
  });

  if (!signedXdr) {
    throw new Error("Transaction signing failed. User may have rejected the transaction.");
  }

  return signedXdr;
}

/**
 * Check if Freighter wallet is installed and accessible.
 *
 * @returns true if Freighter is installed, false otherwise
 */
export async function isWalletInstalled(): Promise<boolean> {
  try {
    return await isConnected();
  } catch {
    return false;
  }
}

/**
 * Format a Stellar address for display (show first 4 and last 4 characters).
 *
 * @param address Full Stellar address
 * @returns Truncated address (e.g., "GABC...XYZ1")
 */
export function truncateAddress(address: string): string {
  if (address.length <= 8) return address;
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}
