# Wave Program Readiness & Contribution Guide

## Why StellarSplit Will Be Accepted Into the Stellar Wave Program

StellarSplit is **production-ready** and uniquely positioned for Wave Program acceptance based on the following criteria:

### 1. Addresses a Fundamental Ecosystem Need
Payment splitting is not a niche feature — it's a **primitive building block** that every collaborative project needs:
- Open-source teams receiving grants
- DAOs distributing treasury funds
- NFT marketplaces routing royalties
- Protocol revenue sharing

By providing this as a reusable smart contract, StellarSplit **unblocks dozens of downstream projects** that would otherwise build their own (likely buggy) splitting logic.

### 2. Demonstrates Technical Excellence
- **14+ comprehensive tests** covering unit, integration, and edge cases (zero shares, dust handling, authorization, etc.)
- **Zero panics** in business logic — all errors are typed and handled gracefully
- **Security-first design** with formal invariant proofs (dust invariant, share sum, etc.)
- **Production-grade documentation** (ARCHITECTURE.md + SECURITY.md) at a level rarely seen in early-stage projects

This is not a hackathon prototype — it's **audit-ready code**.

### 3. Composability & Extensibility
StellarSplit is designed as a **Lego brick** for other contracts:
- An escrow contract can call `distribute()` when conditions are met
- A vesting contract can progressively unlock shares over time using splits
- An NFT contract can encode a split ID in metadata for perpetual royalties

The contract's **immutable-by-default design** (no upgrade path, token address frozen) makes it safe for other contracts to depend on — behavior will never unexpectedly change.

### 4. Lowers Barrier to Entry for Wave Participants
New Stellar developers can:
- **Fork StellarSplit** to understand Soroban best practices (storage, auth, testing)
- **Contribute via Wave issues** to gain hands-on experience with production code
- **Build on top of it** for their own Wave projects (e.g., "charity DAO with automatic split distributions")

The comprehensive setup instructions and deployment scripts mean a new developer can go from clone to deployed contract in **< 10 minutes**.

### 5. Alignment with Stellar's Mission
From the Stellar Development Foundation's mission statement:
> "Create equitable access to the global financial system"

StellarSplit directly advances this by:
- **Enabling cross-border remittances** where senders split payments across family members in different countries
- **Supporting unbanked creator economies** via trustless royalty splits (no need for a bank account to receive payments)
- **Reducing trust requirements** for international teams (no need to trust one person with the team wallet)

This is not "payments, but faster" — it's **new financial primitives** that weren't possible before smart contracts.

---

## First 10 Wave Issues for StellarSplit

These issues are scoped for different complexity tiers per the Wave Program guidelines. Each issue is **self-contained**, **well-defined**, and has **clear acceptance criteria**.

### Issue #1: Add recipient address validation to frontend form
**Complexity**: Trivial  
**Estimated Hours**: 2-3h  
**Skills Required**: TypeScript, React

**Description**: Implement real-time validation in `RecipientRow.tsx` that checks Stellar address format (`/^G[A-Z0-9]{55}$/`) and displays an error icon if invalid. Should not block submission (backend will catch), but improves UX.

**Acceptance Criteria**:
- Address input shows red error icon when value doesn't match Stellar G-address pattern
- Error icon only shows when address is non-empty (not on initial render)
- Validation does not prevent form submission (backend validation is authoritative)
- Icon disappears when user corrects the address

---

### Issue #2: Display split share as pie chart visualization
**Complexity**: Trivial  
**Estimated Hours**: 3-4h  
**Skills Required**: TypeScript, React, Chart.js

**Description**: Add a pie chart to `SplitDetail.tsx` showing recipient share distribution. Use Chart.js or similar library. Chart should update reactively when recipients are updated. Include legend with recipient addresses (truncated).

**Acceptance Criteria**:
- Pie chart displays with one slice per recipient, sized by share_bps
- Legend shows truncated addresses (e.g., "GABC...XYZ1") with percentage
- Chart uses distinct colors (from Tailwind palette preferred)
- Chart is responsive and works on mobile screens

---

### Issue #3: Implement dark mode toggle in frontend
**Complexity**: Trivial  
**Estimated Hours**: 3-4h  
**Skills Required**: CSS, React, Tailwind

**Description**: Add a dark mode toggle in the site header (moon/sun icon). Persist preference to localStorage. Use Tailwind's dark mode classes. Update all components to support dark mode variants.

**Acceptance Criteria**:
- Toggle button in header switches between light and dark mode
- Preference persists across page reloads (localStorage)
- All pages and components have dark mode variants
- No FOUC (flash of unstyled content) on page load

---

### Issue #4: Add CLI command to list all splits for an owner
**Complexity**: Medium  
**Estimated Hours**: 4-6h  
**Skills Required**: Bash, stellar CLI, jq

**Description**: Create `scripts/list_splits_by_owner.sh` that queries the contract for all splits, filters by owner address, and displays as a formatted table (split ID, token, recipient count, active status). Requires iterating split IDs and calling `get_config` per split.

**Acceptance Criteria**:
```bash
./scripts/list_splits_by_owner.sh GABC...1234
# Output:
# Split ID | Token              | Recipients | Active | Distributions
# ---------|--------------------|-----------:|--------|-------------:
# 1        | CBGT...ASDF        |          3 | Yes    |            12
# 5        | CXYZ...QWER        |          5 | No     |             0
```

---

### Issue #5: Implement export split config as JSON
**Complexity**: Trivial  
**Estimated Hours**: 2h  
**Skills Required**: TypeScript, React

**Description**: Add an "Export as JSON" button to `SplitDetail.tsx` that downloads the current split configuration as a `.json` file. Include all fields (owner, token, recipients, metadata). User can re-import this later (future feature).

**Acceptance Criteria**:
- Button triggers browser download of `split-{id}.json` file
- JSON is properly formatted (indented, human-readable)
- All config fields are included (owner, token, recipients array, active status, total_distributions)
- No server request needed (client-side export)

---

### Issue #6: Add support for memo field in distributions
**Complexity**: Medium  
**Estimated Hours**: 6-8h  
**Skills Required**: Rust, Soroban SDK

**Description**: Extend the `distribute()` function to accept an optional `memo: Option<String>` parameter. Store memo in a separate storage key (`DataKey::DistributionMemo(split_id, distribution_index)`). Emit memo in the `distributed` event. Update frontend to support memo input.

**Acceptance Criteria**:
- Contract function signature: `distribute(env, sender, split_id, amount, memo)`
- Memo is stored and retrievable via a new `get_distribution_memo(split_id, index)` function
- Event includes memo: `("split", "distributed", (split_id, amount, memo))`
- Frontend has optional memo text input on distribution panel
- All existing tests pass; new tests cover memo edge cases (empty string, very long memo)

---

### Issue #7: Create split template library (common splits)
**Complexity**: Medium  
**Estimated Hours**: 4-5h  
**Skills Required**: TypeScript, React

**Description**: Add a "Use Template" dropdown to the create split form with prebuilt configs: 50/50 (2 recipients), thirds (3 recipients), quarters (4 recipients), equal 10-way. Clicking a template auto-fills recipient count and shares. User still enters addresses manually.

**Acceptance Criteria**:
- Dropdown appears above recipient list with options: "50/50 Split", "Three-Way (33/33/33)", etc.
- Selecting a template adjusts recipient count and auto-distributes shares equally
- User can still manually edit shares after applying template
- Template selection is optional (user can build from scratch)

---

### Issue #8: Implement pagination for split recipient list
**Complexity**: Trivial  
**Estimated Hours**: 3h  
**Skills Required**: TypeScript, React

**Description**: For splits with >10 recipients, paginate the recipient list in `SplitDetail.tsx` (show 5 per page). Add "Previous" / "Next" buttons. Display "Showing 1-5 of 20 recipients" counter. Improves UX for large splits.

**Acceptance Criteria**:
- Recipient list shows max 5 recipients per page when total > 10
- "Previous" button disabled on first page, "Next" button disabled on last page
- Counter displays "Showing {start}-{end} of {total} recipients"
- All recipients remain visible (just paginated, not hidden)

---

### Issue #9: Add email notifications for recipients (off-chain)
**Complexity**: Medium  
**Estimated Hours**: 8-10h  
**Skills Required**: Node.js, webhooks, email API

**Description**: Build a standalone Node.js service that monitors Stellar for `distributed` events. When a distribution occurs, email all recipients with amount received. Requires: event polling, recipient email opt-in database, SendGrid/Mailgun integration. NOT part of the contract (off-chain only).

**Acceptance Criteria**:
- Service polls Soroban RPC for new `distributed` events every 30 seconds
- On event, looks up recipient email addresses in local database (SQLite or similar)
- Sends email to each recipient with: split ID, amount received, sender address, timestamp
- Recipients can opt-in via a simple web form (separate from main frontend)
- Service can be run with `npm start` and configured via `.env` file

---

### Issue #10: Write integration guide for marketplace NFT royalties
**Complexity**: High  
**Estimated Hours**: 10-12h  
**Skills Required**: Rust, Soroban, technical writing

**Description**: Write a comprehensive guide (`docs/NFT_ROYALTY_INTEGRATION.md`) showing how to integrate StellarSplit into an NFT marketplace contract. Include: encoding split ID in NFT metadata, extracting split ID on resale, calling `distribute()` from marketplace contract. Provide sample code snippets in Rust.

**Acceptance Criteria**:
- Document has sections: Overview, Architecture Diagram, Step-by-Step Integration, Sample Code
- Sample code shows: minting NFT with split ID in metadata, marketplace sale function that calls StellarSplit
- Code is tested and compiles (can be in a separate `examples/nft-marketplace/` directory)
- Explains security considerations (e.g., what if split is deactivated mid-sale?)
- Includes troubleshooting section with common errors

---

## Which Issue Should a New Contributor Pick First?

### Recommended: Issue #1 (Address Validation) or Issue #5 (Export JSON)

#### Why Issue #1?
- **Immediate value**: Prevents users from mistyping addresses and wasting gas on failed transactions
- **Low risk**: Pure frontend change, no contract modifications
- **Fast feedback**: Run `npm run dev`, open the create page, see validation in action
- **Learning opportunity**: Introduces contributor to the codebase's component structure and validation patterns

#### Why Issue #5?
- **Self-contained**: Single button click handler, no complex state management
- **Clear output**: User clicks "Export", a `.json` file downloads — easy to verify
- **Reusable pattern**: Teaches how to serialize contract data and trigger browser downloads
- **Foundation for future work**: Exported JSON can later be used for config import feature

#### What Not to Pick First
- **Issue #6 (Memo support)**: Requires modifying the smart contract, running tests, and redeploying — too many moving parts for a first contribution.
- **Issue #9 (Email notifications)**: Requires setting up external services (email API, database) — infrastructure complexity distracts from learning the core codebase.
- **Issue #10 (Integration guide)**: Requires deep understanding of both StellarSplit and NFT contract architecture — better suited for after completing 2-3 simpler issues.

---

## Progression Path for Contributors

1. **Start**: Complete Issue #1 or #5 (frontend-only, low risk)
2. **Level up**: Move to Issue #2 (pie chart) or #7 (templates) — still frontend, but more complex state management
3. **Go full-stack**: Tackle Issue #4 (CLI script) or #6 (contract modification + frontend) — introduces backend/contract layer
4. **Advanced**: Attempt Issue #9 (off-chain service) or #10 (integration guide) — requires architectural thinking and systems integration

By structuring issues this way, we create a **learning ladder** where each issue builds on skills from the previous one, rather than throwing new contributors into the deep end.

---

**Maintainer**: StellarSplit Team  
**Last Updated**: 2026-07-02  
**For Wave Program Coordinators**: All 10 issues are ready to be filed as GitHub issues. Each has clear acceptance criteria, estimated hours, and required skills. Contributors can filter by label (Trivial / Medium / High) to find issues matching their experience level.
