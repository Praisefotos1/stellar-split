"use client";

import { useState, useEffect } from "react";
import { connectWallet, isWalletInstalled, truncateAddress } from "@/lib/wallet";

export default function WalletConnect() {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [installed, setInstalled] = useState(true);

  useEffect(() => {
    // Check if Freighter is installed
    isWalletInstalled().then(setInstalled);
  }, []);

  const handleConnect = async () => {
    setLoading(true);
    setError(null);

    try {
      const key = await connectWallet();
      setPublicKey(key);
      // Store in localStorage for persistence across page loads
      if (typeof window !== "undefined") {
        localStorage.setItem("stellarsplit_wallet", key);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect wallet");
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    setPublicKey(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("stellarsplit_wallet");
    }
  };

  // Restore wallet from localStorage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedKey = localStorage.getItem("stellarsplit_wallet");
      if (savedKey) {
        setPublicKey(savedKey);
      }
    }
  }, []);

  if (!installed) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <p className="text-yellow-800 text-sm">
          Freighter wallet not detected.{" "}
          <a
            href="https://www.freighter.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold hover:text-yellow-900"
          >
            Install Freighter
          </a>{" "}
          to connect.
        </p>
      </div>
    );
  }

  if (publicKey) {
    return (
      <div className="flex items-center gap-3">
        <div className="bg-stellar-purple/10 border border-stellar-purple/20 rounded-lg px-4 py-2">
          <p className="text-stellar-purple font-mono text-sm">
            {truncateAddress(publicKey)}
          </p>
        </div>
        <button
          onClick={handleDisconnect}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        onClick={handleConnect}
        disabled={loading}
        className="px-6 py-3 font-semibold text-white bg-gradient-stellar rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Connecting...
          </span>
        ) : (
          "Connect Wallet"
        )}
      </button>
      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
