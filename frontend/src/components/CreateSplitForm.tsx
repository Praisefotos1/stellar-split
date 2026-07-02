"use client";

import { useState } from "react";
import { createSplit, type Recipient } from "@/lib/contract";
import {
  validateRecipients,
  validateSharesSum,
  distributeEqualShares,
  bpsToPercentage,
  TOTAL_BPS,
} from "@/lib/utils";
import RecipientRow from "./RecipientRow";

interface CreateSplitFormProps {
  ownerAddress: string;
  onSuccess: (splitId: bigint) => void;
}

export default function CreateSplitForm({ ownerAddress, onSuccess }: CreateSplitFormProps) {
  const [tokenAddress, setTokenAddress] = useState("");
  const [recipients, setRecipients] = useState<Recipient[]>([
    { address: "", share_bps: 5000 },
    { address: "", share_bps: 5000 },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sharesValidation = validateSharesSum(recipients);
  const allValidation = validateRecipients(recipients);

  const handleAddRecipient = () => {
    if (recipients.length >= 20) {
      setError("Maximum 20 recipients allowed");
      return;
    }
    setRecipients([...recipients, { address: "", share_bps: 0 }]);
  };

  const handleRemoveRecipient = (index: number) => {
    if (recipients.length <= 2) {
      setError("Minimum 2 recipients required");
      return;
    }
    setRecipients(recipients.filter((_, i) => i !== index));
    setError(null);
  };

  const handleRecipientChange = (index: number, recipient: Recipient) => {
    const updated = [...recipients];
    updated[index] = recipient;
    setRecipients(updated);
    setError(null);
  };

  const handleAutoDistribute = () => {
    const shares = distributeEqualShares(recipients.length);
    setRecipients(
      recipients.map((r, i) => ({
        ...r,
        share_bps: shares[i],
      }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate token address
    if (!/^C[A-Z0-9]{55}$/.test(tokenAddress)) {
      setError("Invalid token address. Must start with C and be 56 characters.");
      return;
    }

    // Validate recipients
    if (!allValidation.valid) {
      setError(allValidation.errors[0]);
      return;
    }

    setLoading(true);

    try {
      const splitId = await createSplit(ownerAddress, tokenAddress, recipients);
      onSuccess(splitId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create split");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Token Address */}
      <div>
        <label htmlFor="token" className="block text-sm font-medium text-gray-700 mb-2">
          Token Contract Address
        </label>
        <input
          type="text"
          id="token"
          value={tokenAddress}
          onChange={(e) => setTokenAddress(e.target.value)}
          placeholder="CBGT..."
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-stellar-purple focus:border-transparent font-mono text-sm"
          required
        />
        <p className="mt-1 text-xs text-gray-500">
          The Stellar asset contract address (starts with C)
        </p>
      </div>

      {/* Recipients */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className="block text-sm font-medium text-gray-700">
            Recipients ({recipients.length})
          </label>
          <button
            type="button"
            onClick={handleAutoDistribute}
            className="text-sm text-stellar-purple hover:text-stellar-blue font-medium"
          >
            Auto-distribute equal shares
          </button>
        </div>

        <div className="space-y-3">
          {recipients.map((recipient, index) => (
            <RecipientRow
              key={index}
              index={index}
              recipient={recipient}
              onChange={(r) => handleRecipientChange(index, r)}
              onRemove={() => handleRemoveRecipient(index)}
              canRemove={recipients.length > 2}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleAddRecipient}
          disabled={recipients.length >= 20}
          className="mt-3 w-full py-2 text-sm font-medium text-stellar-purple border border-stellar-purple rounded-lg hover:bg-stellar-purple hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          + Add Recipient
        </button>
      </div>

      {/* Shares Validation Display */}
      <div
        className={`rounded-lg p-4 border ${
          sharesValidation.valid
            ? "bg-green-50 border-green-200"
            : "bg-yellow-50 border-yellow-200"
        }`}
      >
        <div className="flex items-center gap-2">
          {sharesValidation.valid ? (
            <svg
              className="w-5 h-5 text-green-600"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <svg
              className="w-5 h-5 text-yellow-600"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
          )}
          <div>
            <p
              className={`text-sm font-medium ${
                sharesValidation.valid ? "text-green-800" : "text-yellow-800"
              }`}
            >
              Total: {sharesValidation.sum} bps / {TOTAL_BPS} bps (
              {bpsToPercentage(sharesValidation.sum)})
            </p>
            {sharesValidation.error && (
              <p className="text-xs text-yellow-700 mt-1">
                {sharesValidation.error}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        disabled={loading || !sharesValidation.valid}
        className="w-full py-3 font-semibold text-white bg-gradient-stellar rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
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
            Creating Split...
          </span>
        ) : (
          "Create Split"
        )}
      </button>
    </form>
  );
}
