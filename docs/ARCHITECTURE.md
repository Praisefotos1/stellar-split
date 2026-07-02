# StellarSplit Architecture

This document details the design decisions, algorithms, and technical architecture of the StellarSplit payment router contract.

## Table of Contents

1. [System Overview](#system-overview)
2. [Design Principles](#design-principles)
3. [Data Model](#data-model)
4. [Storage Architecture](#storage-architecture)
5. [Distribution Algorithm](#distribution-algorithm)
6. [Event System](#event-system)
7. [Security Architecture](#security-architecture)

---

## System Overview

StellarSplit is a Soroban smart contract that enables trustless, automatic payment splitting across multiple recipients. The contract stores named split configurations (owner + token + recipients + shares) and executes atomic distributions where a single incoming payment is divided proportionally in a single transaction.

```
┌─────────────┐
│   Sender    │──────┐
└─────────────┘      │
                     │ Amount: 1000
                     ▼
            ┌────────────────┐
            │  StellarSplit  │
            │   Contract     │
            └────────────────┘
                     │
         ┌───────────┼───────────┐
         │           │           │
         ▼           ▼           ▼
   Recipient A  Recipient B  Recipient C
     (50%)        (30%)        (20%)
      500          300          200
```

The contract enforces three immutable guarantees:

1. **Atomicity**: Either all recipients receive their share, or the entire transaction reverts.
2. **Precision**: The sum of distributed amounts always equals the input amount exactly (no funds lost to rounding).
3. **Authorization**: Only the split owner can modify configuration; only authorized senders can trigger distributions.

---

## Design Principles

### 1. Immutability by Default

The token address in a split configuration **cannot be changed** after creation. This is a deliberate trust-minimization choice: recipients who agree to join a split for a specific token (e.g., USDC) should never wake up to find the owner has switched it to a different asset.

The owner can:
- Update the recipient list and shares
- Temporarily deactivate the split
- Reactivate the split

The owner **cannot**:
- Change the token address
- Upgrade the contract logic (no upgradeability path)
- Withdraw or intercept funds mid-distribution

### 2. Basis Points Over Percentages

We use **basis points (bps)** for share representation instead of raw percentages or floating-point values:

- **1 bps = 0.01%**
- **10000 bps = 100%**

**Why basis points?**

1. **Precision**: Enables fractional percentages (33.33% = 3333 bps) without floating-point arithmetic.
2. **Integer arithmetic**: All Soroban contract calculations use `u32` and `i128` integer types — no rounding errors.
3. **Exact validation**: We can require shares to sum to exactly 10000 bps, guaranteeing 100% distribution.

Example:
```rust
// Three-way split: 50% / 30% / 20%
Recipient { address: A, share_bps: 5000 }  // 50.00%
Recipient { address: B, share_bps: 3000 }  // 30.00%
Recipient { address: C, share_bps: 2000 }  // 20.00%
// Sum: 10000 bps ✓
```

### 3. Hard Recipient Cap

The contract enforces a maximum of **20 recipients** per split. This cap exists for three reasons:

1. **Predictable gas costs**: Distribution loops over recipients; unbounded iteration would create unpredictable and potentially prohibitive transaction costs.
2. **Ledger resource limits**: Soroban contracts are subject to per-transaction resource budgets. A hard cap ensures distributions never exceed these limits.
3. **User experience**: If a legitimate use case requires >20 recipients, the solution is hierarchical splits (one parent split distributing to 20 child splits), not a single monolithic configuration.

The minimum is **2 recipients** — a single-recipient split is nonsensical (just send directly).

---

## Data Model

### `Recipient`
```rust
pub struct Recipient {
    pub address: Address,    // Stellar address (G...)
    pub share_bps: u32,      // Share in basis points (0-10000)
}
```

### `SplitConfig`
```rust
pub struct SplitConfig {
    pub owner: Address,               // Can update/deactivate
    pub token: Address,               // Immutable token contract (C...)
    pub recipients: Vec<Recipient>,   // 2-20 recipients
    pub total_distributions: u64,     // Running counter
    pub active: bool,                 // On/off switch
}
```

**Field Invariants:**

- `recipients.len()` ∈ [2, 20]
- Sum of all `share_bps` = 10000 exactly
- No recipient can have `share_bps = 0`
- `token` is immutable (cannot be updated after `create`)

---

## Storage Architecture

### Storage Keys

```rust
pub enum DataKey {
    Config(u64),   // Persistent: split_id → SplitConfig
    NextId,        // Instance: global autoincrement counter
}
```

### Persistent Storage with TTL Bumping

Split configurations use **persistent storage** with TTL (time-to-live) extension on every access:

```rust
const LEDGER_BUMP_AMOUNT: u32 = 518_400;  // ~30 days at 5s/ledger
const LEDGER_THRESHOLD: u32 = 432_000;    // Bump when <25 days remain
```

**Why persistent over instance storage?**

- **Instance storage** is cheaper but tied to the contract instance lifecycle. If the contract is ever reinstalled, all instance data is lost.
- **Persistent storage** survives contract reinstallation and is the correct choice for user-facing data that must remain accessible indefinitely as long as it's actively used.

**TTL Bumping Strategy:**

On every `load_config()` (read) and `store_config()` (write), we call:
```rust
env.storage()
    .persistent()
    .extend_ttl(&key, LEDGER_THRESHOLD, LEDGER_BUMP_AMOUNT);
```

This extends the storage entry by 30 days whenever it's accessed. **Active splits never expire** — only abandoned configurations (no reads or writes for >25 days) will eventually be archived.

### ID Generation

The `NextId` counter uses **instance storage** (cheaper, frequently accessed) and autoincrements on every `create()`:

```rust
pub fn get_next_id(env: &Env) -> u64 {
    let current: u64 = env.storage().instance().get(&NextId).unwrap_or(1);
    env.storage().instance().set(&NextId, &(current + 1));
    current
}
```

IDs start at 1 and are sequential. This is a deliberate simplicity choice over random IDs or address-derived keys — sequential IDs are easy to enumerate for indexers and create human-friendly URLs (`/split/42`).

---

## Distribution Algorithm

The `distribute()` function must satisfy this invariant:

> **Dust Invariant**: The sum of all distributed amounts MUST equal the input amount exactly, with zero loss to rounding.

### Algorithm

```rust
for (idx, recipient) in recipients.iter().enumerate() {
    let recipient_amount = (amount * share_bps as i128) / 10000;
    // ... transfer recipient_amount to recipient.address
    total_distributed += recipient_amount;
}

// Calculate dust (rounding remainder)
let dust = amount - total_distributed;

// Send dust to the last recipient
if dust > 0 {
    transfer_additional(last_recipient, dust);
}
```

### Why the last recipient gets dust

When dividing an indivisible amount (e.g., 100 tokens) among fractional shares (33.33% / 33.33% / 33.34%), integer division introduces rounding errors:

```
100 * 3333 / 10000 = 33  (floor)
100 * 3333 / 10000 = 33  (floor)
100 * 3334 / 10000 = 33  (floor)
─────────────────────────────
Total distributed = 99
Dust = 1
```

The last recipient receives 33 + 1 = **34 tokens**, ensuring the full 100 is distributed.

**Why last, not first?**

Consistency. The last recipient is typically the "remainder recipient" in accounting systems. Alternatively, we could rotate dust allocation per distribution, but that adds complexity without meaningful benefit.

### Proof of Invariant

Let:
- `A` = input amount
- `s_i` = share_bps for recipient `i`
- `d_i` = floor(`A * s_i / 10000`)

Then:
```
total_distributed = Σ d_i
dust = A - Σ d_i
final_distribution = Σ d_i + dust = A
```

Thus `final_distribution = A` (QED).

---

## Event System

The contract emits structured events for off-chain indexers and frontend applications:

### Event Schema

| Event | Topics | Data | Emitted When |
|-------|--------|------|--------------|
| `("split", "created")` | `split_id: u64` | — | `create()` succeeds |
| `("split", "distributed")` | `split_id: u64` | `amount: i128` | `distribute()` succeeds |
| `("split", "updated")` | `split_id: u64` | — | `update_recipients()` succeeds |
| `("split", "deactivated")` | `split_id: u64` | — | `deactivate()` succeeds |
| `("split", "reactivated")` | `split_id: u64` | — | `reactivate()` succeeds |

### Why These Events?

1. **`created`**: Allows indexers to maintain a registry of all splits and their owners.
2. **`distributed`**: Critical for analytics (total volume, distribution frequency) and recipient notifications.
3. **`updated`**: Recipients can monitor for configuration changes affecting their share.
4. **`deactivated` / `reactivated`**: Status changes that affect whether distributions can proceed.

All events include the `split_id` in topics for efficient filtering. The `distributed` event includes `amount` in data for volume tracking.

---

## Security Architecture

See [SECURITY.md](./SECURITY.md) for the full threat model and security properties.

### Authorization Model

```
┌─────────────────────────────────────────────┐
│              SplitConfig                    │
│  ┌────────────────────────────────────────┐ │
│  │ owner: Address                         │ │
│  │  ↳ Can: update_recipients, deactivate │ │
│  │         reactivate                     │ │
│  │  ✗ Cannot: change token, upgrade      │ │
│  └────────────────────────────────────────┘ │
│                                             │
│  distribute(sender, split_id, amount)       │
│    ↳ sender.require_auth()                  │
│    ↳ Anyone can call (public function)      │
└─────────────────────────────────────────────┘
```

- **Owner-only operations**: `update_recipients`, `deactivate`, `reactivate` all call `config.owner.require_auth()`.
- **Public distribution**: `distribute()` requires `sender.require_auth()` but any address can be the sender — this enables third-party payments (e.g., an escrow contract distributing on behalf of a buyer).

### No Upgrade Path

The contract has **no upgrade function**. Once deployed, the logic is immutable. This is a trust-minimization feature: recipients can audit the contract code once and be certain the behavior will never change.

If a critical bug is discovered, the owner's only recourse is to `deactivate()` the split and migrate to a new contract instance. This is by design — forced migration is preferable to a backdoor upgrade mechanism.

---

## Performance Characteristics

| Operation | Gas Cost | Notes |
|-----------|----------|-------|
| `create` | O(n) | Linear in recipient count (validation loop) |
| `distribute` | O(n) | Linear in recipient count (transfer loop) |
| `get_config` | O(1) | Single storage read + TTL bump |
| `update_recipients` | O(n) | Linear in new recipient count (validation loop) |
| `deactivate` / `reactivate` | O(1) | Single storage write |

The 20-recipient cap ensures worst-case `distribute()` cost is bounded and predictable.

---

## Future Extensibility

While the contract itself is immutable, future versions could add:

1. **Hierarchical splits**: A split whose recipients are themselves split contracts, enabling >20 effective recipients.
2. **Time-based vesting**: Recipients receive proportional shares over time rather than instantly.
3. **Conditional logic**: Distributions only execute if certain on-chain conditions are met (e.g., price oracle thresholds).
4. **Batch distributions**: A single transaction distributes across multiple split IDs, useful for DAO treasury operations.

These would be separate contracts that interoperate with StellarSplit via standard Soroban contract calls.

---

## Appendix: Design Alternatives Considered

### Why Not Account-Based Storage?

We considered keying configs by `owner` address rather than sequential ID:
```rust
DataKey::ConfigByOwner(Address, u32)  // owner → index → config
```

**Rejected because:**
- More complex enumeration (need secondary index)
- Breaks clean separation: one owner can create many splits
- Sequential IDs are simpler for public links and indexers

### Why Not Floating-Point Shares?

Some L1 contracts use `f64` for percentage shares.

**Rejected because:**
- Soroban SDK does not support floating-point types in `#[contracttype]`
- Integer arithmetic is deterministic and avoids precision loss
- Basis points achieve the same expressiveness (0.01% granularity)

### Why Not Pull-Based Distribution?

Instead of the sender initiating distribution, recipients could call `claim()` to pull their share.

**Rejected because:**
- Requires recipients to know about and interact with the contract (UX burden)
- No atomic guarantee: some recipients might claim, others might not, leaving funds in limbo
- Gas costs shift to recipients, who may not want to pay to receive funds

Push-based distribution (current design) is the right default for payment routing.

---

**Maintainer**: StellarSplit Team  
**Last Updated**: 2026-07-02  
**Version**: 0.1.0
