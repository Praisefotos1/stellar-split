"use client";

import { useState } from "react";
import { type SplitConfig } from "@/lib/contract";
import { distribute, deactivate, reactivate } from "@/lib/contract";
import { bpsToPercentage, formatNumber, truncateAddress } from "@/lib/utils";
import TransactionStatus from "./TransactionStatus";

interface SplitDetailProps {
  config: SplitConfig;
  splitId: bigint;
  connectedWallet: string | null;
  onUpdate: () => void;
}

export default function SplitDetail({
  config,
  splitId,
  connectedWallet,
  onUpdate,
}: SplitDetailProps) {
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [txStatus, setTxStatus] = useState<"idle" | "pending" | "success" | "error">("idle");
  const [txMessage, setTxMessage] = useState<string>("");

  const isOwner = connectedWallet === config.owner;

  const handleDistribute = async () => {
    if (!connectedWallet) {
      setTxStatus("error");
      setTxMessage("Please connect your wallet first");
      return;
    }

    const amountBigInt = BigInt(amount);
    if (amountBigInt <= 0n) {
      setTxStatus("error");
      setTxMessage("Amount must be greater than zero");
      return;
    }

    setLoading(true);
    setTxStatus("pending");
    setTxMessage("Preparing transaction...");

    try {
      await distribute(connectedWallet, splitId, amountBigInt);
      setTxStatus("success");
      setTxMessage(`Successfully distributed ${formatNumber(amountBigInt)} tokens!`);
      setAmount("");
      onUpdate();
    } catch (err) {
      setTxStatus("error");
      setTxMessage(err instanceof Error ? err.message : "Distribution failed");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async () => {
    if (!isOwner) return;

    setLoading(true);
    setTxStatus("pending");
    setTxMessage(config.active ? "Deactivating split..." : "Reactivating split...");

    try {
      if (config.active) {
        await deactivate(splitId, connectedWallet!);
        setTxMessage("Split deactivated successfully");
      } else {
        await reactivate(splitId, connectedWallet!);
        setTxMessage("Split reactivated successfully");
      }
      setTxStatus("success");
      onUpdate();
    } catch (err) {
      setTxStatus("error");
      setTxMessage(err instanceof Error ? err.message : "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Badge */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span
            className={`px-3 py-1 rounded-full text-sm font-medium ${
              config.active
                ? "bg-green-100 text-green-800"
                : "bg-gray-100 text-gray-800"
            }`}
          >
            {config.active ? "Active" : "Inactive"}
          </span>
          <span className="text-sm text-gray-600">
            {formatNumber(config.total_distributions)} distributions
          </span>
        </div>

        {isOwner && (
          <button
            onClick={handleToggleActive}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            {config.active ? "Deactivate" : "Reactivate"}
          </button>
        )}
      </div>

      {/* Configuration Details */}
      <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
        <div>
          <h3 className="text-sm font-medium text-gray-500 mb-1">Owner</h3>
          <p className="text-sm font-mono text-gray-900">{config.owner}</p>
        </div>

        <div>
          <h3 className="text-sm font-medium text-gray-500 mb-1">Token Contract</h3>
          <p className="text-sm font-mono text-gray-900">{config.token}</p>
        </div>

        <div>
          <h3 className="text-sm font-medium text-gray-500 mb-2">
            Recipients ({config.recipients.length})
          </h3>
          <div className="space-y-2">
            {config.recipients.map((recipient, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                <span className="text-sm font-mono text-gray-700">
                  {truncateAddress(recipient.address)}
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-gray-900">
                    {bpsToPercentage(recipient.share_bps)}
                  </span>
                  <span className="text-xs text-gray-500">
                    ({recipient.share_bps} bps)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Distribute Panel */}
      {config.active && (
        <div className="bg-gradient-to-br from-stellar-purple/5 to-stellar-blue/5 border border-stellar-purple/20 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Trigger Distribution
          </h3>

          {connectedWallet ? (
            <div className="space-y-4">
              <div>
                <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-2">
                  Amount (in token units)
                </label>
                <input
                  type="number"
                  id="amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="1000000"
                  min="1"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-stellar-purple focus:border-transparent"
                  disabled={loading}
                />
                <p className="mt-1 text-xs text-gray-500">
                  Enter the total amount to split across all recipients
                </p>
              </div>

              <button
                onClick={handleDistribute}
                disabled={loading || !amount || BigInt(amount || "0") <= 0n}
                className="w-full py-3 font-semibold text-white bg-gradient-stellar rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Processing..." : "Distribute"}
              </button>
            </div>
          ) : (
            <p className="text-sm text-gray-600">
              Connect your wallet to trigger a distribution.
            </p>
          )}
        </div>
      )}

      {!config.active && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <p className="text-sm text-yellow-800">
            This split is currently inactive. Distributions cannot be triggered until the
            owner reactivates it.
          </p>
        </div>
      )}

      {/* Transaction Status */}
      {txStatus !== "idle" && (
        <TransactionStatus status={txStatus} message={txMessage} />
      )}
    </div>
  );
}
