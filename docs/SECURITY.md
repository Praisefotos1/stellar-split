# StellarSplit Security Model

This document defines the security properties, threat model, and trust assumptions of the StellarSplit payment router contract.

## Table of Contents

1. [Security Properties](#security-properties)
2. [Threat Model](#threat-model)
3. [Authorization Rules](#authorization-rules)
4. [Invariants](#invariants)
5. [Attack Vectors & Mitigations](#attack-vectors--mitigations)
6. [Trust Assumptions](#trust-assumptions)
7. [Responsible Disclosure](#responsible-disclosure)

---

## Security Properties

StellarSplit guarantees the following security properties when used as intended:

### 1. Atomicity
**Property**: Either all recipients receive their share, or the entire distribution transaction reverts with no partial state changes.

**Enforcement**: Soroban's transaction model guarantees atomicity. If any `transfer()` call fails (e.g., insufficient sender balance), the entire transaction rolls back.

### 2. Precision (Dust Invariant)
**Property**: The sum of all distributed amounts equals the input amount exactly, with zero loss to rounding.

**Formal Statement**:
```
∀ distribution D with amount A and recipients {r₁, r₂, ..., rₙ}:
  Σ(amount_sent_to(rᵢ)) = A
```

**Enforcement**: See ARCHITECTURE.md § Distribution Algorithm. Integer division is used for base amounts, and any remainder (dust) is added to the last recipient's share, ensuring the sum is exact.

### 3. Authorization
**Property**: Only authorized parties can perform privileged operations:
- Only the split **owner** can update recipients or toggle activation.
- Only an address that **authorizes the transaction** can be the sender in `distribute()`.

**Enforcement**: Soroban's `require_auth()` mechanism. All state-mutating functions call `address.require_auth()` before modifying storage or transferring funds.

### 4. Immutability of Token Address
**Property**: Once a split is created, its token address cannot be changed by anyone, including the owner.

**Enforcement**: The `token` field in `SplitConfig` is only written during `create()` and never modified by `update_recipients()`. No upgrade mechanism exists.

---

## Threat Model

### In-Scope Threats

We consider the following adversaries and attack scenarios:

1. **Malicious Owner**
   - Attempts to steal funds by modifying recipients mid-distribution
   - Attempts to change the token to a worthless asset
   - Attempts to front-run a distribution with a recipient update

2. **Malicious Sender**
   - Attempts to distribute tokens they don't own (authorization bypass)
   - Attempts to trigger distributions on an inactive split
   - Attempts to send zero-amount distributions to waste gas

3. **External Attacker (no keys)**
   - Attempts to update recipients without being the owner
   - Attempts to deactivate a split they don't control
   - Attempts to exploit rounding errors to siphon funds

4. **Griefing Attacks**
   - Creating splits with invalid configurations to clog storage
   - Creating splits with 20 recipients to maximize gas costs for distributions

### Out-of-Scope Threats

The contract **does not protect against**:

1. **Owner Key Compromise**: If the owner's private key is stolen, the attacker can update recipients or deactivate the split. This is a Stellar account security issue, not a contract vulnerability.

2. **Recipient Phishing**: If a recipient is tricked into signing a malicious transaction that approves token transfers, their funds can be stolen by standard token phishing attacks. StellarSplit does not introduce new phishing vectors beyond baseline Stellar token contracts.

3. **Token Contract Vulnerabilities**: If the configured token contract is malicious (e.g., has a backdoor that allows arbitrary transfers), StellarSplit cannot protect recipients. Users must vet token contracts independently.

4. **Front-Running by Owner**: The owner can monitor the mempool for incoming distributions and update recipients before the transaction is mined. This is mitigated socially (loss of trust) but not technically. If recipients require protection against front-running, they should use a multi-sig owner or a DAO-controlled split.

5. **Denial of Service via Deactivation**: The owner can deactivate the split at any time, blocking distributions. This is an intentional feature (e.g., to pause during disputes) and not a vulnerability.

---

## Authorization Rules

### Public Functions (No Auth Required)
- `get_config(split_id)` — anyone can read configurations

### Sender-Authorized Functions
- `distribute(sender, split_id, amount)` — requires `sender.require_auth()`

### Owner-Authorized Functions
- `create(owner, ...)` — requires `owner.require_auth()`
- `update_recipients(split_id, ...)` — requires `config.owner.require_auth()`
- `deactivate(split_id)` — requires `config.owner.require_auth()`
- `reactivate(split_id)` — requires `config.owner.require_auth()`

### Authorization Bypass Detection

All authorization checks use Soroban's `require_auth()` primitive, which verifies transaction signatures. There are **no custom authorization schemes** and no logic that could be bypassed.

---

## Invariants

These invariants are enforced at all times. Violation indicates a critical bug:

### Invariant 1: Share Sum
```
∀ split S: Σ(recipient.share_bps for recipient in S.recipients) = 10000
```
**Enforcement**: Validated in `create()` and `update_recipients()`. Any attempt to store a config with sum ≠ 10000 returns `Error::InvalidShares`.

### Invariant 2: Recipient Count Bounds
```
∀ split S: 2 ≤ |S.recipients| ≤ 20
```
**Enforcement**: Validated in `create()` and `update_recipients()`. Violations return `Error::TooFewRecipients` or `Error::TooManyRecipients`.

### Invariant 3: No Zero Shares
```
∀ split S, ∀ recipient r ∈ S.recipients: r.share_bps > 0
```
**Enforcement**: Validated in `create()` and `update_recipients()`. Zero shares return `Error::InvalidShares`.

### Invariant 4: Dust Invariant (Distribution)
```
∀ distribution with input amount A: Σ(distributed_amounts) = A
```
**Enforcement**: See ARCHITECTURE.md § Distribution Algorithm. Remainder is added to the last recipient.

### Invariant 5: Token Immutability
```
∀ split S: S.token (at time T) = S.token (at time T+n) for all n
```
**Enforcement**: `token` field is never modified after `create()`. No upgrade path exists.

---

## Attack Vectors & Mitigations

### 1. Rounding Attack (Dust Theft)

**Attack**: An attacker attempts to exploit integer division rounding to siphon dust across many small distributions.

**Example Scenario**:
```
Split: 50% / 50% (5000 bps each)
Attacker sends 1 token (smallest unit).
  Recipient A: 1 * 5000 / 10000 = 0 (floor)
  Recipient B: 1 * 5000 / 10000 = 0 (floor)
  Total distributed: 0
  Dust: 1 → sent to last recipient (B)
```

**Mitigation**: The dust invariant ensures **all funds are distributed**. The attacker cannot extract value by rounding manipulation — the dust always goes to a recipient, never back to the sender or a third party.

**Status**: ✅ Mitigated by design.

---

### 2. Share Manipulation Attack

**Attack**: The owner updates recipients between when a sender signs a transaction and when it's mined, stealing funds intended for the original recipients.

**Example Scenario**:
1. Alice signs a transaction to distribute 1000 tokens via split #42 (recipients: [Bob:50%, Carol:50%]).
2. Before the transaction is mined, the owner calls `update_recipients` to change split #42 to [Eve:100%].
3. Alice's transaction executes, sending 1000 tokens to Eve instead of Bob and Carol.

**Mitigation**: This is a front-running attack enabled by the owner's `update_recipients` privilege. **No technical mitigation exists** within the contract — it's a trust issue. Senders who do not trust the owner should:
- Verify the recipient configuration immediately before distributing.
- Use a split owned by a multi-sig or DAO where updates require consensus.
- Accept this risk as inherent to any mutable configuration system.

**Status**: ⚠️ Trust assumption (see § Trust Assumptions).

---

### 3. Denial of Service via Deactivation

**Attack**: The owner deactivates the split, blocking all distributions.

**Mitigation**: This is an **intended feature**, not a vulnerability. Use cases:
- Owner detects a dispute among recipients and pauses distributions until resolved.
- Owner discovers a compromised recipient address and deactivates to prevent further payments.

If permanent censorship resistance is required, the owner should be set to a null address (`G...` with no private key) or a DAO, making deactivation impossible.

**Status**: ✅ Feature, not a bug.

---

### 4. Gas Griefing via Max Recipients

**Attack**: An attacker creates splits with 20 recipients to maximize gas costs for distributions.

**Example**: A malicious actor creates split #999 with 20 dummy addresses. Naive users attempting to distribute via this split pay high gas fees.

**Mitigation**: The 20-recipient cap is already a mitigation — without it, unbounded iteration would be catastrophic. Beyond this:
- Users should verify split configurations before distributing (public via `get_config`).
- Frontends should warn about high recipient counts.
- The gas cost is still bounded and predictable; this is a nuisance, not a critical vulnerability.

**Status**: ✅ Mitigated by cap + user diligence.

---

### 5. Storage Exhaustion Attack

**Attack**: An attacker creates millions of splits to exhaust contract storage.

**Mitigation**:
1. **TTL expiration**: Unused splits expire after ~25 days and are archived, freeing storage.
2. **Creation cost**: Creating a split requires a transaction fee, making mass creation economically infeasible.
3. **Persistent storage rent**: Storage on Stellar has ongoing rent costs, further disincentivizing spam.

**Status**: ✅ Mitigated by economic costs + TTL.

---

### 6. Re-Entrancy Attack

**Attack**: A malicious recipient contract calls back into StellarSplit's `distribute()` mid-transfer to corrupt state.

**Mitigation**: **Not applicable**. Soroban contracts execute atomically with no re-entrancy. The Soroban host environment does not allow contract-to-contract calls to re-enter the calling contract during execution.

**Status**: ✅ Impossible on Soroban.

---

## Trust Assumptions

Users of StellarSplit must trust:

### 1. The Split Owner
The owner can:
- Update recipients (including changing shares or replacing addresses entirely)
- Deactivate the split

**If you do not trust the owner**, use a split where:
- The owner is a multi-sig requiring m-of-n approval for updates
- The owner is a DAO contract with governance processes
- The owner is a burned address (no private key exists) → split becomes immutable

### 2. The Token Contract
StellarSplit calls `token::Client::transfer()` on the configured token contract. If the token contract is malicious:
- It could refuse transfers, blocking distributions
- It could have a backdoor allowing arbitrary fund theft

**Mitigation**: Only use splits configured with vetted, audited token contracts (e.g., official Stellar asset contracts).

### 3. The Soroban Platform
We assume:
- Soroban's authorization model (`require_auth`) is secure
- Storage is durable and not corrupted by the host environment
- Transaction atomicity guarantees hold

If Soroban itself has a critical vulnerability, StellarSplit's security cannot be guaranteed.

---

## Responsible Disclosure

If you discover a security vulnerability in StellarSplit, please report it responsibly:

### Reporting Process

1. **Do not open a public GitHub issue** — this could put active users at risk.

2. **Use GitHub Security Advisories**:
   - Navigate to the repository → Security tab → "Report a vulnerability"
   - Provide a detailed description, proof-of-concept, and potential impact

3. **Email the maintainers** (if GitHub security advisory is unavailable):
   - security@stellarsplit.example (replace with actual email)
   - Use PGP encryption if sending sensitive details

### What to Include

- Vulnerability description and affected components
- Steps to reproduce (or proof-of-concept code)
- Potential impact (funds at risk, denial of service, etc.)
- Suggested mitigation (if known)

### Response Timeline

- **Initial response**: Within 48 hours
- **Triage and assessment**: Within 7 days
- **Fix development**: Depends on severity (critical = immediate, low = next release cycle)
- **Public disclosure**: 90 days after fix is deployed, or sooner if already exploited in the wild

### Hall of Fame

Researchers who report valid vulnerabilities will be acknowledged in:
- The repository's `SECURITY.md` (if they consent)
- Release notes for the patched version
- A public blog post (optional, researcher's choice)

---

## Security Checklist for Users

Before using a split, verify:

- [ ] The owner address is trusted (or a DAO/multi-sig you recognize)
- [ ] The token contract address is the correct, audited asset (check official docs)
- [ ] Recipient addresses are correct (copy-paste errors can lose funds)
- [ ] Shares sum to 10000 bps (the contract enforces this, but double-check in the UI)
- [ ] The split is active (if inactive, distributions will fail and waste gas)

Before creating a split, ensure:

- [ ] You control the owner address private key (or multi-sig quorum)
- [ ] You've communicated the split ID to all recipients
- [ ] You understand that the token address is **immutable** (cannot be changed later)

---

**Maintainer**: StellarSplit Team  
**Last Updated**: 2026-07-02  
**Version**: 0.1.0
