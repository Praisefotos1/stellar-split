import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StellarSplit - Trustless Payment Router",
  description:
    "Trustless on-chain split payment router for the Stellar ecosystem. Automatically distribute payments across multiple recipients in a single transaction.",
  keywords: [
    "Stellar",
    "Soroban",
    "smart contract",
    "payment splitting",
    "cryptocurrency",
    "blockchain",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <header className="border-b border-gray-200 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <a href="/" className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-stellar rounded-lg"></div>
                <span className="text-xl font-bold text-gray-900">StellarSplit</span>
              </a>
              <nav className="flex items-center gap-4">
                <a
                  href="/create"
                  className="text-sm font-medium text-gray-700 hover:text-stellar-purple transition-colors"
                >
                  Create Split
                </a>
                <a
                  href="https://github.com/yourusername/stellarsplit"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-gray-700 hover:text-stellar-purple transition-colors"
                >
                  GitHub
                </a>
              </nav>
            </div>
          </div>
        </header>

        <main className="min-h-screen">{children}</main>

        <footer className="border-t border-gray-200 bg-white mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="text-center text-sm text-gray-600">
              <p>
                Built with ❤️ for the Stellar ecosystem |{" "}
                <a
                  href="https://stellar.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-stellar-purple hover:text-stellar-blue"
                >
                  Stellar.org
                </a>
              </p>
              <p className="mt-2">
                Open source under MIT License | Powered by Soroban smart contracts
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
