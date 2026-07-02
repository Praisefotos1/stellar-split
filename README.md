# StellarSplit

**Trustless on-chain split payment router for the Stellar ecosystem**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Soroban](https://img.shields.io/badge/Soroban-21.7.6-blue)](https://soroban.stellar.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14.2-black)](https://nextjs.org/)

---

## Problem Statement

Every project building on Stellar eventually faces the same challenge: **how to split an incoming payment automatically across multiple recipients**. Whether it's team payouts, royalty distributions, revenue sharing between protocol contributors, or Wave grant co-recipient arrangements, the current solution is manual and fragile:

- **Off-chain bank transfers** that are slow, expensive, and only work for fiat
- **Multiple manual Stellar operations** per payment, which is error-prone and requires trust in whoever is doing the splitting
- **Centralized intermediaries** that hold funds temporarily, introducing custody risk

**StellarSplit solves this** by letting you define a named split configuration (a list of recipient addresses + their percentage shares) as an immutable smart contract. Once created, anyone can send tokens to the contract, and it distributes instantly and trustlessly to every recipient in a single transaction. The split happens **on-chain**, is **auditable**, and is **irreversible** — no one can intercept, delay, or selectively censor payments.

## Why This Matters to Stellar

Stellar's mission is to create equitable access to the global financial system. StellarSplit advances this mission by:

1. **Enabling Transparent Collaboration**: Open-source teams, DAOs, and grant co-recipients can receive funds together without needing a trusted treasurer or escrow agent.

2. **Supporting Financial Inclusion Use Cases**: Remittance senders can split payments across multiple family members in a single transaction, reducing costs and complexity.

3. **Unlocking Programmable Royalties**: Artists, musicians, and creators can encode perpetual royalty splits into NFTs and other digital assets, ensuring fair compensation without middlemen.

4. **Powering Ecosystem Growth**: Wave grantees, bounty recipients, and contributors can receive shared rewards automatically, reducing friction and enabling larger, more diverse teams.

By making payment splitting **trustless**, **transparent**, and **instant**, StellarSplit removes a key friction point in building on Stellar.

---

## Architecture Overview

```
                 ┌──────────────────────────────────────┐
                 │          Sender (any address)        │
                 │     Authorizes transaction with      │
                 │      Freighter or other wallet       │
                 └──────────────┬───────────────────────┘
                                │
                                │ send tokens (amount = 1000)
                                ▼
                 ┌──────────────────────────────────────┐
                 │      StellarSplit Smart Contract     │
                 │                                      │
                 │  Split ID: 42                        │
                 │  Token: USDC (CAB3...)               │
                 │  Owner: GABC...                      │
                 │  Recipients:                         │
                 │    • Recipient A: 50% (5000 bps)     │
                 │    • Recipient B: 30% (3000 bps)     │
                 │    • Recipient C: 20% (2000 bps)     │
                 │  Active: true                        │
                 └──────────────┬───────────────────────┘
                                │
                 ┌──────────────┼──────────────┐
                 │              │              │
                 ▼              ▼              ▼
        ┌────────────┐  ┌────────────┐  ┌────────────┐
        │Recipient A │  │Recipient B │  │Recipient C │
        │            │  │            │  │            │
        │   500      │  │   300      │  │   200      │
        │  tokens    │  │  tokens    │  │  tokens    │
        └────────────┘  └────────────┘  └────────────┘
```

**Flow**:
1. Owner creates a split configuration (token + recipients + shares).
2. Anyone sends tokens to the contract with the split ID.
3. Contract distributes tokens atomically to all recipients in a single transaction.
4. Recipients receive funds instantly with no manual steps.

---

## Contract API Reference

| Function | Parameters | Authorization Required | Returns | Description |
|----------|------------|------------------------|---------|-------------|
| `create` | `owner: Address`<br>`token: Address`<br>`recipients: Vec<Recipient>` | `owner` | `u64` (split ID) | Create a new split configuration. Shares must sum to 10000 bps. |
| `distribute` | `sender: Address`<br>`split_id: u64`<br>`amount: i128` | `sender` | `()` | Distribute tokens to all recipients according to their shares. |
| `get_config` | `split_id: u64` | None (public) | `SplitConfig` | Retrieve split configuration by ID. |
| `update_recipients` | `split_id: u64`<br>`recipients: Vec<Recipient>` | `owner` | `()` | Update recipient list. Shares must sum to 10000 bps. |
| `deactivate` | `split_id: u64` | `owner` | `()` | Disable distributions for this split. |
| `reactivate` | `split_id: u64` | `owner` | `()` | Re-enable distributions for this split. |

**Types**:
```rust
struct Recipient {
    address: Address,     // Stellar address (G...)
    share_bps: u32,       // Share in basis points (1 bps = 0.01%, 10000 bps = 100%)
}

struct SplitConfig {
    owner: Address,
    token: Address,
    recipients: Vec<Recipient>,
    total_distributions: u64,
    active: bool,
}
```

---

## Local Setup

### Prerequisites

- **Rust** (1.74.0 or later): [Install Rust](https://rustup.rs/)
- **stellar CLI** (v21.5.1 or later): [Install Stellar CLI](https://developers.stellar.org/docs/tools/developer-tools/cli/stellar-cli)
- **Node.js** (18+ with npm): [Install Node](https://nodejs.org/)
- **Freighter Wallet**: [Install Freighter](https://www.freighter.app/)

### Clone and Build

```bash
# Clone the repository
git clone https://github.com/yourusername/stellarsplit.git
cd stellarsplit

# Build the smart contract
stellar contract build

# Run contract tests
cargo test --package split-router

# Install frontend dependencies
cd frontend
npm install
```

### Run Tests

```bash
# Run all contract tests
cargo test

# Expected output: 14 tests pass (unit + integration tests)
```

### Start Frontend

```bash
cd frontend
npm run dev
```

Frontend will be available at `http://localhost:3000`.

---

## Deployment

### Testnet Deployment

The repository includes a complete deployment script that handles building, optimizing, and deploying to Soroban Testnet:

```bash
./scripts/deploy_testnet.sh
```

**What it does**:
1. Builds the contract with `stellar contract build`
2. Optimizes the WASM binary
3. Creates a deployer identity (or uses existing)
4. Funds the deployer via Friendbot
5. Deploys the contract to Testnet
6. Writes the contract ID to `frontend/.env.local`
7. Prints a Stellar Explorer link

**After deployment**, you'll see output like:
```
Contract ID: CBGT7U3XOLPLREDV5YW4K3OCKQ6DB3DXMUKNTJVG3N6QIP2K3IGHV7TJ
Network: Testnet

View on Stellar Explorer:
https://stellar.expert/explorer/testnet/contract/CBGT...
```

### Create a Split via CLI

```bash
./scripts/create_split.sh \
  GABC...1234 \
  CBGT...ASDF \
  GDEF...5678:5000 \
  GHIJ...9012:3000 \
  GKLM...3456:2000
```

**Arguments**:
- `GABC...1234`: Owner address
- `CBGT...ASDF`: Token contract address
- Recipient specs in format `ADDRESS:SHARE_BPS`

### Trigger a Distribution via CLI

```bash
./scripts/invoke_distribute.sh SENDER_ADDRESS SPLIT_ID AMOUNT
```

**Example**:
```bash
./scripts/invoke_distribute.sh GABC...1234 1 1000000
```

---

## Use Cases

### 1. Team Revenue Sharing

**Scenario**: A three-person development team builds a Stellar dApp that generates fee revenue.

**Solution**: Create a split with 50/30/20 shares. Point all fee revenue to the split address. Every incoming payment is automatically distributed to all team members based on their contribution agreements.

**Benefits**:
- No manual accounting or bank transfers
- Transparent and auditable on-chain
- Instant settlement (no waiting for monthly payouts)

---

### 2. Grant Co-Recipients (Wave Program)

**Scenario**: Three developers collaborate on a Stellar Wave grant application. The grant is approved for $10,000 USDC.

**Solution**: Create a split owned by the team lead with recipients set to all three developers' addresses (shares based on agreed contribution). The Wave program sends the grant to the split in a single transaction, and all three developers receive their shares instantly.

**Benefits**:
- No need for a single "grantee" to redistribute manually
- Eliminates trust issues around fund distribution
- Wave administrators can verify the split configuration is fair before sending funds

---

### 3. Royalty Distribution for Creators

**Scenario**: An artist sells an NFT with perpetual royalties split among the original artist (70%), the gallery that hosted the sale (20%), and a charitable organization (10%).

**Solution**: Encode the split ID in the NFT metadata. Every time the NFT is resold, the marketplace contract sends royalties to the split, which automatically distributes to all three parties.

**Benefits**:
- Immutable royalty terms (cannot be changed after the NFT is minted)
- Works across any marketplace that honors the standard
- Transparent for buyers (they can verify splits before purchase)

---

### 4. Bounty Pool Distribution

**Scenario**: A DAO allocates 50,000 XLM to a bug bounty program. Three researchers contribute to finding a critical vulnerability and should split the reward 40/35/25 based on their contributions.

**Solution**: The DAO creates a split with the three researchers' addresses. Once the DAO approves the reward, they trigger a single distribution of 50,000 XLM, which is split automatically.

**Benefits**:
- No DAO member needs to manually calculate and send three separate transactions
- Researchers receive funds simultaneously (no "who gets paid first" disputes)
- On-chain proof of payment for accountability

---

## Contributing

We welcome contributions from the Stellar community! StellarSplit is designed to integrate seamlessly with the [Stellar Development Foundation's Wave Program](https://www.stellar.org/blog/wave-program).

### How to Contribute

1. **Fork the repository** and create a feature branch:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**:
   - Follow existing code style (run `cargo fmt` for Rust, `npm run lint` for TypeScript)
   - Write tests for new functionality
   - Update documentation if adding new features

3. **Run tests**:
   ```bash
   cargo test        # Contract tests
   npm test          # Frontend tests (if applicable)
   ```

4. **Commit with conventional commit messages**:
   ```bash
   git commit -m "feat: add recipient auto-sort by share"
   git commit -m "fix: handle zero-amount distribution edge case"
   git commit -m "docs: update ARCHITECTURE with new storage model"
   ```

5. **Push and open a pull request**:
   ```bash
   git push origin feature/your-feature-name
   ```

### Wave Program Issue Complexity Tiers

Issues are labeled with Wave-compatible complexity tiers. See the [Wave Issues section](#wave-program-acceptance) below for specific recommendations.

---

## Wave Program Acceptance

StellarSplit is **production-ready** and designed for acceptance into the [Stellar Development Foundation's Wave Program](https://www.stellar.org/blog/wave-program). Here's why:

### Acceptance Criteria Met

✅ **Solves a Real Problem**: Every collaborative project on Stellar needs payment splitting. This is a fundamental building block.

✅ **Production Quality**: Comprehensive test suite (14+ tests), security documentation, and architectural documentation demonstrate maturity.

✅ **Composable**: Other contracts can call StellarSplit as a primitive, enabling complex financial instruments (vesting schedules, conditional payouts, etc.).

✅ **Developer-Friendly**: Complete frontend, deployment scripts, and API documentation lower the barrier to adoption.

✅ **Open Source**: MIT license enables anyone to audit, fork, or extend.

✅ **Aligned with Stellar's Mission**: Advances financial inclusion by making transparent, trustless collaboration accessible globally.

### Recommended First 10 Wave Issues

These issues are scoped for Wave participants at different skill levels:

| # | Title | Complexity | Description | Skills |
|---|-------|------------|-------------|--------|
| 1 | Add recipient address validation to frontend form | Trivial | Validate addresses match Stellar G... format before submission | TypeScript, React |
| 2 | Display split share as pie chart visualization | Trivial | Use Chart.js or similar to show share distribution visually | TypeScript, React, UI |
| 3 | Implement dark mode toggle in frontend | Trivial | Add Tailwind dark mode classes and localStorage persistence | CSS, React |
| 4 | Add CLI command to list all splits for an owner | Medium | Extend scripts to query and filter splits by owner address | Bash, stellar CLI |
| 5 | Implement export split config as JSON | Trivial | Add button to download split configuration as JSON file | TypeScript, React |
| 6 | Add support for memo field in distributions | Medium | Allow senders to attach memos to distribution transactions | Rust, Soroban SDK |
| 7 | Create split template library (common splits) | Medium | Prebuilt configs: 50/50, thirds, equal 5-way, etc. | TypeScript, React |
| 8 | Implement pagination for split recipient list | Trivial | Display recipients in pages of 5 for >10 recipient splits | TypeScript, React |
| 9 | Add email notifications for recipients (off-chain) | Medium | Off-chain service that monitors events and emails recipients | Node.js, webhooks |
| 10 | Write integration guide for marketplace NFT royalties | High | Document + sample code for NFT marketplace royalty integration | Rust, Soroban, docs |

### Which Issue Should a New Contributor Pick?

**Recommended: Issue #1 (Address Validation)** or **Issue #5 (Export JSON)**

**Why**:
- **Low risk**: These are frontend-only changes with no impact on the smart contract.
- **Fast feedback loop**: Changes are visible immediately in the UI.
- **Self-contained**: No dependencies on other issues.
- **Beginner-friendly**: Clear acceptance criteria (address must match regex, JSON must download).

**Next steps after completing your first issue**: Move to Issue #2 (pie chart), Issue #7 (templates), or Issue #9 (notifications) to gain experience with different parts of the stack.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

MIT License means:
- ✅ Commercial use allowed
- ✅ Modification allowed
- ✅ Distribution allowed
- ✅ Private use allowed
- ⚠️ Provided "as is" with no warranty

---

## Links

- **Stellar Documentation**: [https://developers.stellar.org/](https://developers.stellar.org/)
- **Soroban Documentation**: [https://soroban.stellar.org/](https://soroban.stellar.org/)
- **Freighter Wallet**: [https://www.freighter.app/](https://www.freighter.app/)
- **Stellar Quest (Learn Soroban)**: [https://quest.stellar.org/](https://quest.stellar.org/)
- **Wave Program**: [https://www.stellar.org/blog/wave-program](https://www.stellar.org/blog/wave-program)

---

## Support

- **GitHub Issues**: [https://github.com/yourusername/stellarsplit/issues](https://github.com/yourusername/stellarsplit/issues)
- **Stellar Discord**: Join the #soroban channel for technical discussions
- **Documentation**: See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/SECURITY.md](docs/SECURITY.md)

---

**Built with ❤️ for the Stellar ecosystem**

*StellarSplit: Send once. Pay everyone.*
