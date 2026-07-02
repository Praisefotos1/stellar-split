use soroban_sdk::{contracttype, Env};

use crate::errors::Error;
use crate::types::SplitConfig;

/// Storage TTL bump amount: ~30 days worth of ledgers at 5s/ledger.
/// Active splits are extended by this duration on every read and write.
const LEDGER_BUMP_AMOUNT: u32 = 518_400;

/// Storage TTL threshold: bump when less than ~25 days remain.
/// Provides a 5-day safety buffer before expiration.
const LEDGER_THRESHOLD: u32 = 432_000;

/// Storage keys for the SplitRouter contract.
///
/// Config entries use persistent storage with TTL bumping to ensure
/// active splits never expire. NextId uses instance storage as it
/// is accessed on every create() call and never expires.
#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    /// Maps split ID to its SplitConfig. Stored in persistent storage.
    Config(u64),

    /// Global autoincrement counter for split IDs. Stored in instance storage.
    NextId,
}

/// Load a SplitConfig by ID, extending its TTL to keep active splits alive.
///
/// # Returns
/// - `Ok(SplitConfig)` if the configuration exists
/// - `Err(Error::NotFound)` if the split ID does not exist
pub fn load_config(env: &Env, split_id: u64) -> Result<SplitConfig, Error> {
    let key = DataKey::Config(split_id);
    env.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_THRESHOLD, LEDGER_BUMP_AMOUNT);

    env.storage()
        .persistent()
        .get(&key)
        .ok_or(Error::NotFound)
}

/// Store a SplitConfig, extending its TTL on write.
pub fn store_config(env: &Env, split_id: u64, config: &SplitConfig) {
    let key = DataKey::Config(split_id);
    env.storage().persistent().set(&key, config);
    env.storage()
        .persistent()
        .extend_ttl(&key, LEDGER_THRESHOLD, LEDGER_BUMP_AMOUNT);
}

/// Get the next available split ID and increment the counter.
///
/// Uses instance storage for the counter, which persists for the
/// lifetime of the contract instance.
pub fn get_next_id(env: &Env) -> u64 {
    let key = DataKey::NextId;
    let current: u64 = env.storage().instance().get(&key).unwrap_or(1);
    env.storage().instance().set(&key, &(current + 1));
    current
}
