"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import WalletConnect from "@/components/WalletConnect";

export default function HomePage() {
  const [splitId, setSplitId] = useState("");
  const router = useRouter();

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (splitId.trim()) {
      router.push(`/split/${splitId.trim()}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Hero Section */}
      <div className="text-center mb-16">
        <h1 className="text-5xl font-bold text-gray-900 mb-4">
          Send once. <span className="bg-gradient-stellar bg-clip-text text-transparent">Pay everyone.</span>
        </h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          Trustless on-chain payment splitting for the Stellar ecosystem.
          Create a split configuration, and every payment automatically
          distributes to all recipients instantly — no manual transfers,
          no trust required.
        </p>
      </div>

      {/* Wallet Connect */}
      <div className="flex justify-center mb-12">
        <WalletConnect />
      </div>

      {/* Split Lookup */}
      <div className="max-w-2xl mx-auto bg-white border border-gray-200 rounded-xl p-8 shadow-sm">
        <h2 className="text-2xl font-semibold text-gray-900 mb-4">
          Look Up a Split
        </h2>
        <p className="text-gray-600 mb-6">
          Enter a split ID to view its configuration and trigger distributions.
        </p>
        <form onSubmit={handleLookup} className="flex gap-3">
          <input
            type="number"
            value={splitId}
            onChange={(e) => setSplitId(e.target.value)}
            placeholder="Enter split ID (e.g., 1)"
            min="1"
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-stellar-purple focus:border-transparent"
            required
          />
          <button
            type="submit"
            className="px-8 py-3 font-semibold text-white bg-gradient-stellar rounded-lg hover:opacity-90 transition-opacity"
          >
            View Split
          </button>
        </form>
      </div>

      {/* Features Grid */}
      <div className="mt-20 grid md:grid-cols-3 gap-8">
        <div className="text-center">
          <div className="w-12 h-12 bg-stellar-purple/10 rounded-lg flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-stellar-purple" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Trustless</h3>
          <p className="text-gray-600">
            No intermediaries. Once configured, payments split automatically
            on-chain with cryptographic guarantees.
          </p>
        </div>

        <div className="text-center">
          <div className="w-12 h-12 bg-stellar-blue/10 rounded-lg flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-stellar-blue" fill="currentColor" viewBox="0 0 20 20">
              <path d="M13 7H7v6h6V7z" />
              <path fillRule="evenodd" d="M7 2a1 1 0 012 0v1h2V2a1 1 0 112 0v1h2a2 2 0 012 2v2h1a1 1 0 110 2h-1v2h1a1 1 0 110 2h-1v2a2 2 0 01-2 2h-2v1a1 1 0 11-2 0v-1H9v1a1 1 0 11-2 0v-1H5a2 2 0 01-2-2v-2H2a1 1 0 110-2h1V9H2a1 1 0 010-2h1V5a2 2 0 012-2h2V2zM5 5h10v10H5V5z" clipRule="evenodd" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Transparent</h3>
          <p className="text-gray-600">
            Every split configuration is publicly auditable on-chain.
            Track all distributions in real time.
          </p>
        </div>

        <div className="text-center">
          <div className="w-12 h-12 bg-stellar-purple/10 rounded-lg flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-stellar-purple" fill="currentColor" viewBox="0 0 20 20">
              <path d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM15.657 5.757a1 1 0 00-1.414-1.414l-.707.707a1 1 0 001.414 1.414l.707-.707zM18 10a1 1 0 01-1 1h-1a1 1 0 110-2h1a1 1 0 011 1zM5.05 6.464A1 1 0 106.464 5.05l-.707-.707a1 1 0 00-1.414 1.414l.707.707zM5 10a1 1 0 01-1 1H3a1 1 0 110-2h1a1 1 0 011 1zM8 16v-1h4v1a2 2 0 11-4 0zM12 14c.015-.34.208-.646.477-.859a4 4 0 10-4.954 0c.27.213.462.519.476.859h4.002z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Instant</h3>
          <p className="text-gray-600">
            Payments distribute to all recipients in a single transaction.
            Fast, efficient, and predictable.
          </p>
        </div>
      </div>

      {/* Use Cases */}
      <div className="mt-20 bg-gradient-to-br from-stellar-purple/5 to-stellar-blue/5 border border-stellar-purple/20 rounded-xl p-8">
        <h2 className="text-2xl font-semibold text-gray-900 mb-6 text-center">
          Perfect for...
        </h2>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-stellar-purple flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <div>
              <h3 className="font-semibold text-gray-900">Team Revenue Sharing</h3>
              <p className="text-sm text-gray-600">
                Automatically split revenue from your dApp, protocol, or project
                among contributors.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-stellar-purple flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <div>
              <h3 className="font-semibold text-gray-900">Grant Co-Recipients</h3>
              <p className="text-sm text-gray-600">
                Receive Wave grants or other funding with multiple team members
                automatically.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-stellar-purple flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <div>
              <h3 className="font-semibold text-gray-900">Royalty Distributions</h3>
              <p className="text-sm text-gray-600">
                Split NFT royalties or licensing fees among creators and rights holders.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-stellar-purple flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <div>
              <h3 className="font-semibold text-gray-900">Bounty Pool Distribution</h3>
              <p className="text-sm text-gray-600">
                Allocate bounty rewards among multiple contributors fairly and transparently.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="mt-16 text-center">
        <a
          href="/create"
          className="inline-block px-8 py-4 text-lg font-semibold text-white bg-gradient-stellar rounded-lg hover:opacity-90 transition-opacity"
        >
          Create Your First Split
        </a>
      </div>
    </div>
  );
}
