"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { getConfig, type SplitConfig } from "@/lib/contract";
import { generateSplitUrl, copyToClipboard } from "@/lib/utils";
import WalletConnect from "@/components/WalletConnect";
import SplitDetail from "@/components/SplitDetail";

export default function SplitDetailPage() {
  const params = useParams();
  const splitIdParam = params?.id as string;

  const [config, setConfig] = useState<SplitConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectedWallet, setConnectedWallet] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Parse split ID from URL
  const splitId = splitIdParam ? BigInt(splitIdParam) : null;

  // Restore wallet from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedKey = localStorage.getItem("stellarsplit_wallet");
      if (savedKey) {
        setConnectedWallet(savedKey);
      }
    }
  }, []);

  // Load split configuration
  const loadConfig = async () => {
    if (!splitId) {
      setError("Invalid split ID");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const fetchedConfig = await getConfig(splitId);
      setConfig(fetchedConfig);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load split configuration. It may not exist."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [splitId]);

  const handleCopyLink = async () => {
    if (!splitId) return;
    const url = generateSplitUrl(splitId);
    try {
      await copyToClipboard(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center justify-center py-20">
          <svg className="animate-spin h-10 w-10 text-stellar-purple" viewBox="0 0 24 24">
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
          <span className="ml-3 text-lg text-gray-600">Loading split configuration...</span>
        </div>
      </div>
    );
  }

  if (error || !config || !splitId) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-red-50 border border-red-200 rounded-xl p-8 text-center">
          <svg
            className="w-12 h-12 text-red-600 mx-auto mb-4"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
              clipRule="evenodd"
            />
          </svg>
          <h3 className="text-lg font-semibold text-red-900 mb-2">Split Not Found</h3>
          <p className="text-red-800 mb-6">
            {error || "The requested split configuration does not exist."}
          </p>
          <a
            href="/"
            className="inline-block px-6 py-3 font-semibold text-white bg-gradient-stellar rounded-lg hover:opacity-90 transition-opacity"
          >
            Return to Homepage
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-4xl font-bold text-gray-900">
            Split #{splitId.toString()}
          </h1>
          <button
            onClick={handleCopyLink}
            className="px-4 py-2 text-sm font-medium text-stellar-purple border border-stellar-purple rounded-lg hover:bg-stellar-purple hover:text-white transition-colors"
          >
            {copied ? "Link Copied!" : "Copy Share Link"}
          </button>
        </div>
        <p className="text-lg text-gray-600">
          Public split payment configuration. Anyone can trigger a distribution.
        </p>
      </div>

      {/* Wallet Connection */}
      <div className="flex justify-center mb-8">
        <WalletConnect />
      </div>

      {/* Split Details */}
      <SplitDetail
        config={config}
        splitId={splitId}
        connectedWallet={connectedWallet}
        onUpdate={loadConfig}
      />

      {/* Info Box */}
      <div className="mt-8 bg-blue-50 border border-blue-200 rounded-xl p-6">
        <h3 className="font-semibold text-blue-900 mb-2">How to use this split</h3>
        <ul className="space-y-2 text-sm text-blue-800">
          <li className="flex gap-2">
            <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span>
              <strong>For payers:</strong> Connect your wallet, enter the amount you
              want to distribute, and click "Distribute". The split happens automatically
              in a single transaction.
            </span>
          </li>
          <li className="flex gap-2">
            <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span>
              <strong>For the owner:</strong> You can update recipients or temporarily
              deactivate the split at any time. The token address cannot be changed.
            </span>
          </li>
          <li className="flex gap-2">
            <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span>
              <strong>Security:</strong> This split is powered by an immutable Soroban
              smart contract. Once funds are sent, they are automatically distributed
              according to the configured shares — no one can intercept or redirect them.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}
