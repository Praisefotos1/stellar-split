use soroban_sdk::{contracttype, Address, Vec};

/// A single recipient in a split payment configuration.
///
/// Uses basis points (bps) for share representation to enable fractional
/// percentages without floating-point arithmetic. 1 bps = 0.01%, so
/// 10000 bps = 100%.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Recipient {
    /// The Stellar address to receive payments.
    pub address: Address,

    /// Share of each distribution in basis points (0-10000).
    /// Example: 3333 bps = 33.33%.
    pub share_bps: u32,
}

/// Complete configuration for a split payment router.
///
/// Once created, the token address is immutable — only the owner
/// can update recipients or deactivate the split. This immutability
/// is a deliberate trust-minimization design choice.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SplitConfig {
    /// Address authorized to update recipients and control activation state.
    pub owner: Address,

    /// Token contract address for all distributions through this split.
    /// Immutable after creation.
    pub token: Address,

    /// List of payment recipients and their shares.
    /// Shares must sum to exactly 10000 bps.
    pub recipients: Vec<Recipient>,

    /// Running counter of successful distribute() calls.
    /// Useful for off-chain analytics and activity tracking.
    pub total_distributions: u64,

    /// Whether this split accepts new distributions.
    /// Owner can deactivate to pause payments (e.g., during disputes)
    /// and reactivate when resolved.
    pub active: bool,
}
