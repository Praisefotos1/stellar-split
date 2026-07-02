"use client";

import { type Recipient } from "@/lib/contract";
import { bpsToPercentage, percentageToBps } from "@/lib/utils";

interface RecipientRowProps {
  index: number;
  recipient: Recipient;
  onChange: (recipient: Recipient) => void;
  onRemove: () => void;
  canRemove: boolean;
}

export default function RecipientRow({
  index,
  recipient,
  onChange,
  onRemove,
  canRemove,
}: RecipientRowProps) {
  const handleAddressChange = (address: string) => {
    onChange({ ...recipient, address });
  };

  const handleShareChange = (value: string) => {
    // Allow empty string for editing
    if (value === "") {
      onChange({ ...recipient, share_bps: 0 });
      return;
    }

    const numValue = parseFloat(value);
    if (isNaN(numValue)) return;

    // Clamp between 0 and 100
    const clamped = Math.max(0, Math.min(100, numValue));
    onChange({ ...recipient, share_bps: percentageToBps(clamped) });
  };

  const handleBpsChange = (value: string) => {
    // Allow empty string for editing
    if (value === "") {
      onChange({ ...recipient, share_bps: 0 });
      return;
    }

    const numValue = parseInt(value, 10);
    if (isNaN(numValue)) return;

    // Clamp between 0 and 10000
    const clamped = Math.max(0, Math.min(10000, numValue));
    onChange({ ...recipient, share_bps: clamped });
  };

  return (
    <div className="flex items-start gap-2">
      <div className="flex-shrink-0 w-8 h-10 flex items-center justify-center text-sm font-medium text-gray-500">
        {index + 1}
      </div>

      {/* Address Input */}
      <div className="flex-1">
        <input
          type="text"
          value={recipient.address}
          onChange={(e) => handleAddressChange(e.target.value)}
          placeholder="GABC..."
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-stellar-purple focus:border-transparent font-mono text-sm"
          required
        />
      </div>

      {/* Percentage Input */}
      <div className="flex-shrink-0 w-24">
        <div className="relative">
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={recipient.share_bps === 0 ? "" : (recipient.share_bps / 100).toFixed(2)}
            onChange={(e) => handleShareChange(e.target.value)}
            placeholder="0.00"
            className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-stellar-purple focus:border-transparent text-sm text-right"
            required
          />
          <span className="absolute right-3 top-2 text-sm text-gray-500 pointer-events-none">
            %
          </span>
        </div>
      </div>

      {/* BPS Input (alternative input) */}
      <div className="flex-shrink-0 w-28">
        <div className="relative">
          <input
            type="number"
            step="1"
            min="0"
            max="10000"
            value={recipient.share_bps === 0 ? "" : recipient.share_bps}
            onChange={(e) => handleBpsChange(e.target.value)}
            placeholder="0"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-stellar-purple focus:border-transparent text-sm text-right"
            required
          />
          <span className="absolute right-3 top-2 text-xs text-gray-500 pointer-events-none">
            bps
          </span>
        </div>
      </div>

      {/* Remove Button */}
      <button
        type="button"
        onClick={onRemove}
        disabled={!canRemove}
        className="flex-shrink-0 w-10 h-10 flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
        title={canRemove ? "Remove recipient" : "Minimum 2 recipients required"}
      >
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
            clipRule="evenodd"
          />
        </svg>
      </button>
    </div>
  );
}
