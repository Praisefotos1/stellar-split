"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import WalletConnect from "@/components/WalletConnect";
import CreateSplitForm from "@/components/CreateSplitForm";
import { generateSplitUrl, copyToClipboard } from "@/lib/utils";

export default function CreatePage() {
  const [connectedWallet, setConnectedWallet] = useState<string | null>(null);
  const [createdSplitId, setCreatedSplitId] = useState<bigint | null>(null);
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  // Restore wallet from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedKey = localStorage.getItem("stellarsplit_wallet");
      if (savedKey) {
        setConnectedWallet(savedKey);
      }
    }
  }, []);

  const handleSuccess = (splitId: bigint) => {
    setCreatedSplitId(splitId);
  };

  const handleCopyLink = async () => {
    if (!createdSplitId) return;
    const url = generateSplitUrl(createdSplitId);
    try {
      await copyToClipboard(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleViewSplit = () => {
    if (createdSplitId) {
      router.push(`/split/${createdSplitId}`);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-900 mb-3">
          Create a Split Payment Configuration
        </h1>
        <p className="text-lg text-gray-600">
          Define your recipients and their shares. Once created, anyone can
          send tokens to this split and they'll be distributed automatically.
        </p>
      </div>

      {/* Wallet Connection */}
      <div className="flex justify-center mb-8">
        <WalletConnect />
      </div>

      {/* Success State */}
      {createdSplitId !== null && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-6 mb-8">
          <div className="flex items-start gap-3">
            <svg
              className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-green-900 mb-1">
                Split Created Successfully!
              </h3>
              <p className="text-green-800 mb-4">
                Your split ID is: <span className="font-mono font-bold">{createdSplitId.toString()}</span>
              </p>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-green-900 mb-1">
                    Shareable Link
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={generateSplitUrl(createdSplitId)}
                      readOnly
                      className="flex-1 px-3 py-2 bg-white border border-green-300 rounded-lg text-sm font-mono"
                    />
                    <button
                      onClick={handleCopyLink}
                      className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors"
                    >
                      {copied ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleViewSplit}
                  className="w-full py-3 font-semibold text-white bg-gradient-stellar rounded-lg hover:opacity-90 transition-opacity"
                >
                  View Split Configuration
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Form */}
      {!createdSplitId && connectedWallet && (
        <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm">
          <CreateSplitForm
            ownerAddress={connectedWallet}
            onSuccess={handleSuccess}
          />
        </div>
      )}

      {!createdSplitId && !connectedWallet && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-8 text-center">
          <svg
            className="w-12 h-12 text-yellow-600 mx-auto mb-4"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
              clipRule="evenodd"
            />
          </svg>
          <h3 className="text-lg font-semibold text-yellow-900 mb-2">
            Wallet Connection Required
          </h3>
          <p className="text-yellow-800">
            Please connect your Freighter wallet to create a split configuration.
          </p>
        </div>
      )}

      {/* Info Box */}
      <div className="mt-8 bg-blue-50 border border-blue-200 rounded-xl p-6">
        <h3 className="font-semibold text-blue-900 mb-2">How it works</h3>
        <ol className="space-y-2 text-sm text-blue-800">
          <li className="flex gap-2">
            <span className="font-semibold">1.</span>
            <span>
              Connect your wallet — you'll be the split owner with the ability to
              update recipients and control activation.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="font-semibold">2.</span>
            <span>
              Enter the token contract address and define recipients with their
              percentage shares (must sum to exactly 100%).
            </span>
          </li>
          <li className="flex gap-2">
            <span className="font-semibold">3.</span>
            <span>
              Submit the transaction — your split is deployed on-chain and
              receives a unique ID.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="font-semibold">4.</span>
            <span>
              Share the split link with anyone who needs to make payments.
              They can send tokens and the split happens automatically!
            </span>
          </li>
        </ol>
      </div>
    </div>
  );
}
