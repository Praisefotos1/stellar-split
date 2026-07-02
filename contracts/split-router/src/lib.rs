#![no_std]

//! # StellarSplit: Trustless On-Chain Split Payment Router
//!
//! A Soroban smart contract that enables automatic payment splitting across
//! multiple recipients in a single transaction. Perfect for team payouts,
//! royalty distributions, and grant co-recipient arrangements.
//!
//! ## Core Concept
//! A split owner defines a named configuration with recipient addresses and
//! their percentage shares (in basis points). Anyone can then trigger a
//! distribution by sending tokens to the contract, which instantly and
//! trustlessly splits the payment to all recipients proportionally.

mod errors;
mod storage;
mod types;

#[cfg(test)]
mod test;

use soroban_sdk::{contract, contractimpl, token, Address, Env, Vec};

use crate::errors::Error;
use crate::storage::{get_next_id, load_config, store_config};
use crate::types::{Recipient, SplitConfig};

/// Minimum number of recipients per split configuration.
const MIN_RECIPIENTS: usize = 2;

/// Maximum number of recipients per split configuration.
/// This cap ensures predictable gas costs and prevents unbounded
/// iteration in the distribute() function.
const MAX_RECIPIENTS: usize = 20;

/// Total basis points representing 100%.
/// All recipient shares must sum to exactly this value.
const TOTAL_BPS: u32 = 10_000;

#[contract]
pub struct SplitRouter;

#[contractimpl]
impl SplitRouter {
    /// Create a new split payment configuration.
    ///
    /// # Parameters
    /// - `owner`: Address authorized to update recipients and control activation state
    /// - `token`: Token contract address for all distributions (immutable after creation)
    /// - `recipients`: List of recipient addresses and their shares in basis points
    ///
    /// # Authorization
    /// Requires authorization from the `owner` address.
    ///
    /// # Returns
    /// The assigned split ID (sequential, starting from 1).
    ///
    /// # Errors
    /// - `Error::TooFewRecipients`: Less than 2 recipients provided
    /// - `Error::TooManyRecipients`: More than 20 recipients provided
    /// - `Error::InvalidShares`: Shares do not sum to exactly 10000 bps, or any share is zero
    pub fn create(
        env: Env,
        owner: Address,
        token: Address,
        recipients: Vec<Recipient>,
    ) -> Result<u64, Error> {
        owner.require_auth();

        // Validate recipient count constraints
        let recipient_count = recipients.len() as usize;
        if recipient_count < MIN_RECIPIENTS {
            return Err(Error::TooFewRecipients);
        }
        if recipient_count > MAX_RECIPIENTS {
            return Err(Error::TooManyRecipients);
        }

        // Validate shares sum to exactly 100% and no zero shares
        let mut total_shares: u32 = 0;
        for recipient in recipients.iter() {
            if recipient.share_bps == 0 {
                return Err(Error::InvalidShares);
            }
            total_shares = total_shares.checked_add(recipient.share_bps)
                .ok_or(Error::InvalidShares)?;
        }
        if total_shares != TOTAL_BPS {
            return Err(Error::InvalidShares);
        }

        // Assign next sequential ID and store configuration
        let split_id = get_next_id(&env);
        let config = SplitConfig {
            owner: owner.clone(),
            token: token.clone(),
            recipients,
            total_distributions: 0,
            active: true,
        };
        store_config(&env, split_id, &config);

        // Emit creation event
        env.events()
            .publish(("split", "created"), split_id);

        Ok(split_id)
    }

    /// Distribute tokens from sender to all recipients according to their shares.
    ///
    /// # Parameters
    /// - `sender`: Address providing the tokens (must authorize the transaction)
    /// - `split_id`: ID of the split configuration to use
    /// - `amount`: Total amount of tokens to distribute
    ///
    /// # Authorization
    /// Requires authorization from the `sender` address.
    ///
    /// # Distribution Algorithm
    /// For each recipient:
    ///   `recipient_amount = (amount * recipient.share_bps) / 10000`
    ///
    /// Any rounding dust (remainder after integer division) is added to the
    /// first recipient's share, ensuring the invariant:
    ///   `sum(distributed_amounts) == amount` (always exact, never loses funds)
    ///
    /// # Errors
    /// - `Error::NotFound`: Split ID does not exist
    /// - `Error::Inactive`: Split has been deactivated by owner
    /// - `Error::ZeroAmount`: Amount must be greater than zero
    pub fn distribute(
        env: Env,
        sender: Address,
        split_id: u64,
        amount: i128,
    ) -> Result<(), Error> {
        sender.require_auth();

        if amount <= 0 {
            return Err(Error::ZeroAmount);
        }

        let mut config = load_config(&env, split_id)?;

        if !config.active {
            return Err(Error::Inactive);
        }

        let token_client = token::Client::new(&env, &config.token);

        // INVARIANT: The sum of all distributed amounts MUST equal the input amount exactly.
        // We achieve this by:
        // 1. Distributing floor(amount * share_bps / 10000) to each recipient
        // 2. Tracking the total distributed
        // 3. Sending any remainder (dust) to the first recipient
        //
        // This guarantees no funds are lost to rounding errors.

        let mut total_distributed: i128 = 0;
        let recipient_count = config.recipients.len();

        for (idx, recipient) in config.recipients.iter().enumerate() {
            let mut recipient_amount = (amount * recipient.share_bps as i128) / TOTAL_BPS as i128;

            // Add any remaining dust to the first recipient
            if idx == (recipient_count as usize - 1) {
                let dust = amount - total_distributed - recipient_amount;
                recipient_amount += dust;
            }

            token_client.transfer(&sender, &recipient.address, &recipient_amount);
            total_distributed += recipient_amount;
        }

        // Increment distribution counter and update storage
        config.total_distributions += 1;
        store_config(&env, split_id, &config);

        // Emit distribution event
        env.events()
            .publish(("split", "distributed"), (split_id, amount));

        Ok(())
    }

    /// Update the recipients list for an existing split configuration.
    ///
    /// # Parameters
    /// - `split_id`: ID of the split configuration to update
    /// - `recipients`: New list of recipients and shares
    ///
    /// # Authorization
    /// Requires authorization from the split owner.
    ///
    /// # Errors
    /// - `Error::NotFound`: Split ID does not exist
    /// - `Error::Unauthorized`: Caller is not the split owner
    /// - `Error::TooFewRecipients`: Less than 2 recipients provided
    /// - `Error::TooManyRecipients`: More than 20 recipients provided
    /// - `Error::InvalidShares`: Shares do not sum to exactly 10000 bps, or any share is zero
    pub fn update_recipients(
        env: Env,
        split_id: u64,
        recipients: Vec<Recipient>,
    ) -> Result<(), Error> {
        let mut config = load_config(&env, split_id)?;
        config.owner.require_auth();

        // Apply same validation as create()
        let recipient_count = recipients.len() as usize;
        if recipient_count < MIN_RECIPIENTS {
            return Err(Error::TooFewRecipients);
        }
        if recipient_count > MAX_RECIPIENTS {
            return Err(Error::TooManyRecipients);
        }

        let mut total_shares: u32 = 0;
        for recipient in recipients.iter() {
            if recipient.share_bps == 0 {
                return Err(Error::InvalidShares);
            }
            total_shares = total_shares.checked_add(recipient.share_bps)
                .ok_or(Error::InvalidShares)?;
        }
        if total_shares != TOTAL_BPS {
            return Err(Error::InvalidShares);
        }

        config.recipients = recipients;
        store_config(&env, split_id, &config);

        env.events()
            .publish(("split", "updated"), split_id);

        Ok(())
    }

    /// Deactivate a split configuration, preventing new distributions.
    ///
    /// # Parameters
    /// - `split_id`: ID of the split configuration to deactivate
    ///
    /// # Authorization
    /// Requires authorization from the split owner.
    ///
    /// # Use Cases
    /// - Temporarily pause payments during a dispute
    /// - Permanently retire a split that is no longer needed
    ///
    /// # Errors
    /// - `Error::NotFound`: Split ID does not exist
    /// - `Error::Unauthorized`: Caller is not the split owner
    pub fn deactivate(env: Env, split_id: u64) -> Result<(), Error> {
        let mut config = load_config(&env, split_id)?;
        config.owner.require_auth();

        config.active = false;
        store_config(&env, split_id, &config);

        env.events()
            .publish(("split", "deactivated"), split_id);

        Ok(())
    }

    /// Reactivate a previously deactivated split configuration.
    ///
    /// # Parameters
    /// - `split_id`: ID of the split configuration to reactivate
    ///
    /// # Authorization
    /// Requires authorization from the split owner.
    ///
    /// # Errors
    /// - `Error::NotFound`: Split ID does not exist
    /// - `Error::Unauthorized`: Caller is not the split owner
    pub fn reactivate(env: Env, split_id: u64) -> Result<(), Error> {
        let mut config = load_config(&env, split_id)?;
        config.owner.require_auth();

        config.active = true;
        store_config(&env, split_id, &config);

        env.events()
            .publish(("split", "reactivated"), split_id);

        Ok(())
    }

    /// Retrieve a split configuration by ID.
    ///
    /// # Parameters
    /// - `split_id`: ID of the split configuration to retrieve
    ///
    /// # Authorization
    /// None required — this is a public read operation.
    ///
    /// # Returns
    /// The complete `SplitConfig` struct including owner, token, recipients,
    /// distribution counter, and active state.
    ///
    /// # Errors
    /// - `Error::NotFound`: Split ID does not exist
    pub fn get_config(env: Env, split_id: u64) -> Result<SplitConfig, Error> {
        load_config(&env, split_id)
    }
}
