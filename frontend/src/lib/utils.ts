/**
 * Utility functions for StellarSplit frontend.
 *
 * Provides percentage validation, formatting helpers, and
 * basis points conversion utilities.
 */

import type { Recipient } from "./contract";

/** Total basis points representing 100% */
export const TOTAL_BPS = 10_000;

/** Minimum number of recipients per split */
export const MIN_RECIPIENTS = 2;

/** Maximum number of recipients per split */
export const MAX_RECIPIENTS = 20;

/**
 * Validate that recipient shares sum to exactly 10000 basis points (100%).
 *
 * @param recipients List of recipients to validate
 * @returns Object with `valid` flag and optional `error` message
 */
export function validateSharesSum(recipients: Recipient[]): {
  valid: boolean;
  error?: string;
  sum: number;
} {
  const sum = recipients.reduce((acc, r) => acc + r.share_bps, 0);

  if (sum === TOTAL_BPS) {
    return { valid: true, sum };
  }

  if (sum < TOTAL_BPS) {
    return {
      valid: false,
      error: `Shares sum to ${sum} bps. Need ${TOTAL_BPS - sum} more bps to reach 100%.`,
      sum,
    };
  }

  return {
    valid: false,
    error: `Shares sum to ${sum} bps. ${sum - TOTAL_BPS} bps over 100%.`,
    sum,
  };
}

/**
 * Validate recipient count constraints.
 *
 * @param recipients List of recipients to validate
 * @returns Object with `valid` flag and optional `error` message
 */
export function validateRecipientCount(recipients: Recipient[]): {
  valid: boolean;
  error?: string;
} {
  if (recipients.length < MIN_RECIPIENTS) {
    return {
      valid: false,
      error: `Must have at least ${MIN_RECIPIENTS} recipients. Currently: ${recipients.length}.`,
    };
  }

  if (recipients.length > MAX_RECIPIENTS) {
    return {
      valid: false,
      error: `Cannot exceed ${MAX_RECIPIENTS} recipients. Currently: ${recipients.length}.`,
    };
  }

  return { valid: true };
}

/**
 * Validate that no recipient has a zero share.
 *
 * @param recipients List of recipients to validate
 * @returns Object with `valid` flag and optional `error` message
 */
export function validateNoZeroShares(recipients: Recipient[]): {
  valid: boolean;
  error?: string;
} {
  const zeroShareIndex = recipients.findIndex((r) => r.share_bps === 0);
  if (zeroShareIndex !== -1) {
    return {
      valid: false,
      error: `Recipient ${zeroShareIndex + 1} has a zero share. All recipients must have at least 1 bps.`,
    };
  }
  return { valid: true };
}

/**
 * Validate a Stellar address format.
 *
 * @param address Address to validate
 * @returns true if valid, false otherwise
 */
export function isValidStellarAddress(address: string): boolean {
  // Basic validation: must start with G and be 56 characters
  return /^G[A-Z0-9]{55}$/.test(address);
}

/**
 * Convert basis points to percentage string.
 *
 * @param bps Basis points (0-10000)
 * @param decimals Number of decimal places (default: 2)
 * @returns Formatted percentage string (e.g., "33.33%")
 */
export function bpsToPercentage(bps: number, decimals: number = 2): string {
  return `${(bps / 100).toFixed(decimals)}%`;
}

/**
 * Convert percentage to basis points.
 *
 * @param percentage Percentage value (0-100)
 * @returns Basis points (0-10000)
 */
export function percentageToBps(percentage: number): number {
  return Math.round(percentage * 100);
}

/**
 * Format a large number with thousand separators.
 *
 * @param value Number to format
 * @returns Formatted string (e.g., "1,000,000")
 */
export function formatNumber(value: number | bigint): string {
  return value.toLocaleString("en-US");
}

/**
 * Distribute remaining basis points evenly to fill exactly 10000.
 * Useful for auto-generating equal splits.
 *
 * @param count Number of recipients
 * @returns Array of basis point values that sum to exactly 10000
 */
export function distributeEqualShares(count: number): number[] {
  if (count <= 0) return [];

  const baseShare = Math.floor(TOTAL_BPS / count);
  const remainder = TOTAL_BPS - baseShare * count;

  const shares = Array(count).fill(baseShare);

  // Distribute remainder to first recipients
  for (let i = 0; i < remainder; i++) {
    shares[i] += 1;
  }

  return shares;
}

/**
 * Validate all recipient rules in a single call.
 *
 * @param recipients List of recipients to validate
 * @returns Object with `valid` flag and array of error messages
 */
export function validateRecipients(recipients: Recipient[]): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Validate count
  const countValidation = validateRecipientCount(recipients);
  if (!countValidation.valid && countValidation.error) {
    errors.push(countValidation.error);
  }

  // Validate addresses
  recipients.forEach((r, idx) => {
    if (!isValidStellarAddress(r.address)) {
      errors.push(`Recipient ${idx + 1}: Invalid Stellar address format.`);
    }
  });

  // Validate no zero shares
  const zeroShareValidation = validateNoZeroShares(recipients);
  if (!zeroShareValidation.valid && zeroShareValidation.error) {
    errors.push(zeroShareValidation.error);
  }

  // Validate shares sum
  const sumValidation = validateSharesSum(recipients);
  if (!sumValidation.valid && sumValidation.error) {
    errors.push(sumValidation.error);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Generate a shareable URL for a split detail page.
 *
 * @param splitId Split ID
 * @param baseUrl Base URL (defaults to current origin in browser)
 * @returns Full URL to split detail page
 */
export function generateSplitUrl(splitId: bigint, baseUrl?: string): string {
  const base = baseUrl || (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/split/${splitId}`;
}

/**
 * Copy text to clipboard.
 *
 * @param text Text to copy
 * @returns Promise that resolves when copy succeeds
 */
export async function copyToClipboard(text: string): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    throw new Error("Clipboard API not available");
  }
  await navigator.clipboard.writeText(text);
}
