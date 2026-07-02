use soroban_sdk::contracterror;

/// Contract error codes for SplitRouter operations.
///
/// All business logic failures return one of these typed errors
/// rather than panicking, enabling graceful error handling and
/// clear diagnostics for contract callers.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// Split configuration not found for the given ID.
    NotFound = 1,

    /// Operation requires authorization from the split owner.
    Unauthorized = 2,

    /// Recipient shares do not sum to exactly 10000 basis points (100%).
    /// A misconfigured split would cause silent loss of funds on every distribution.
    InvalidShares = 3,

    /// Split configuration must have at least 2 recipients.
    /// A single-recipient split defeats the purpose of the router.
    TooFewRecipients = 4,

    /// Split configuration cannot exceed 20 recipients.
    /// This cap prevents unbounded gas costs and ensures predictable
    /// ledger resource consumption.
    TooManyRecipients = 5,

    /// Split configuration has been deactivated by the owner.
    /// No distributions can occur until reactivated.
    Inactive = 6,

    /// Distribution amount must be greater than zero.
    ZeroAmount = 7,
}
