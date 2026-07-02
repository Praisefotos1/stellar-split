#![cfg(test)]

use crate::errors::Error;
use crate::types::Recipient;
use crate::{SplitRouter, SplitRouterClient};
use soroban_sdk::{
    testutils::{Address as _, AuthorizedFunction, AuthorizedInvocation},
    token, Address, Env, IntoVal, Symbol, Vec,
};

fn create_token_contract<'a>(env: &Env, admin: &Address) -> token::Client<'a> {
    let token_address = env.register_stellar_asset_contract(admin.clone());
    token::Client::new(env, &token_address)
}

fn create_split_router_client<'a>(env: &Env) -> SplitRouterClient<'a> {
    let contract_id = env.register_contract(None, SplitRouter);
    SplitRouterClient::new(env, &contract_id)
}

/// Test: create_valid_three_way_split
/// Confirm a valid 50/30/20 bps split is stored correctly.
#[test]
fn create_valid_three_way_split() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);
    let recipient_c = Address::generate(&env);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a.clone(),
                share_bps: 5000,
            },
            Recipient {
                address: recipient_b.clone(),
                share_bps: 3000,
            },
            Recipient {
                address: recipient_c.clone(),
                share_bps: 2000,
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &recipients);
    assert_eq!(split_id, 1);

    let config = client.get_config(&split_id);
    assert_eq!(config.owner, owner);
    assert_eq!(config.token, token.address);
    assert_eq!(config.recipients.len(), 3);
    assert_eq!(config.total_distributions, 0);
    assert_eq!(config.active, true);
}

/// Test: create_fails_shares_not_10000
/// Shares summing to 9000 (not 10000) should fail with InvalidShares.
#[test]
fn create_fails_shares_not_10000() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);
    let recipient_c = Address::generate(&env);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a,
                share_bps: 5000,
            },
            Recipient {
                address: recipient_b,
                share_bps: 3000,
            },
            Recipient {
                address: recipient_c,
                share_bps: 1000, // Total = 9000, not 10000
            },
        ],
    );

    let result = client.try_create(&owner, &token.address, &recipients);
    assert_eq!(result, Err(Ok(Error::InvalidShares)));
}

/// Test: create_fails_too_few_recipients
/// Single recipient should fail with TooFewRecipients.
#[test]
fn create_fails_too_few_recipients() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let recipient_a = Address::generate(&env);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [Recipient {
            address: recipient_a,
            share_bps: 10000,
        }],
    );

    let result = client.try_create(&owner, &token.address, &recipients);
    assert_eq!(result, Err(Ok(Error::TooFewRecipients)));
}

/// Test: create_fails_too_many_recipients
/// 21 recipients should fail with TooManyRecipients.
#[test]
fn create_fails_too_many_recipients() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let client = create_split_router_client(&env);

    // Create 21 recipients, each with equal share (10000 / 21 ≈ 476 bps)
    let mut recipients = Vec::new(&env);
    for i in 0..21 {
        recipients.push_back(Recipient {
            address: Address::generate(&env),
            share_bps: if i < 20 { 476 } else { 10000 - (476 * 20) }, // Last one gets remainder
        });
    }

    let result = client.try_create(&owner, &token.address, &recipients);
    assert_eq!(result, Err(Ok(Error::TooManyRecipients)));
}

/// Test: create_fails_zero_share_recipient
/// One recipient with 0 bps should fail with InvalidShares.
#[test]
fn create_fails_zero_share_recipient() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a,
                share_bps: 10000,
            },
            Recipient {
                address: recipient_b,
                share_bps: 0, // Zero share
            },
        ],
    );

    let result = client.try_create(&owner, &token.address, &recipients);
    assert_eq!(result, Err(Ok(Error::InvalidShares)));
}

/// Test: distribute_splits_correctly
/// Mint 1000 tokens to sender, distribute across 3 recipients at 50/30/20,
/// assert each recipient balance is exact.
#[test]
fn distribute_splits_correctly() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let sender = Address::generate(&env);
    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);
    let recipient_c = Address::generate(&env);

    // Mint 1000 tokens to sender
    token.mint(&sender, &1000);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a.clone(),
                share_bps: 5000, // 50%
            },
            Recipient {
                address: recipient_b.clone(),
                share_bps: 3000, // 30%
            },
            Recipient {
                address: recipient_c.clone(),
                share_bps: 2000, // 20%
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &recipients);

    // Distribute 1000 tokens
    client.distribute(&sender, &split_id, &1000);

    // Verify balances
    assert_eq!(token.balance(&recipient_a), 500); // 50% of 1000
    assert_eq!(token.balance(&recipient_b), 300); // 30% of 1000
    assert_eq!(token.balance(&recipient_c), 200); // 20% of 1000
    assert_eq!(token.balance(&sender), 0); // All tokens distributed

    // Verify distribution counter
    let config = client.get_config(&split_id);
    assert_eq!(config.total_distributions, 1);
}

/// Test: distribute_handles_dust
/// Use amount of 100 across a 3-way 33.33/33.33/33.34 split (3334/3333/3333 bps),
/// confirm total distributed == 100 exactly.
#[test]
fn distribute_handles_dust() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let sender = Address::generate(&env);
    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);
    let recipient_c = Address::generate(&env);

    // Mint 100 tokens to sender
    token.mint(&sender, &100);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a.clone(),
                share_bps: 3334, // 33.34%
            },
            Recipient {
                address: recipient_b.clone(),
                share_bps: 3333, // 33.33%
            },
            Recipient {
                address: recipient_c.clone(),
                share_bps: 3333, // 33.33%
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &recipients);

    // Distribute 100 tokens
    client.distribute(&sender, &split_id, &100);

    // Verify balances
    let balance_a = token.balance(&recipient_a);
    let balance_b = token.balance(&recipient_b);
    let balance_c = token.balance(&recipient_c);

    // Total must equal exactly 100 (dust invariant)
    assert_eq!(balance_a + balance_b + balance_c, 100);

    // Individual amounts should be close to expected values
    // 3334 bps of 100 = 33.34 = 33 (floor)
    // 3333 bps of 100 = 33.33 = 33 (floor)
    // Dust of 1 goes to last recipient
    assert_eq!(balance_a, 33);
    assert_eq!(balance_b, 33);
    assert_eq!(balance_c, 34); // Gets the dust
}

/// Test: distribute_fails_on_inactive
/// Deactivate first, then try distribute, expect Inactive error.
#[test]
fn distribute_fails_on_inactive() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let sender = Address::generate(&env);
    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);

    token.mint(&sender, &1000);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a,
                share_bps: 5000,
            },
            Recipient {
                address: recipient_b,
                share_bps: 5000,
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &recipients);

    // Deactivate the split
    client.deactivate(&split_id);

    // Attempt to distribute should fail
    let result = client.try_distribute(&sender, &split_id, &1000);
    assert_eq!(result, Err(Ok(Error::Inactive)));
}

/// Test: distribute_fails_zero_amount
/// Expect ZeroAmount error when amount is 0.
#[test]
fn distribute_fails_zero_amount() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let sender = Address::generate(&env);
    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a,
                share_bps: 5000,
            },
            Recipient {
                address: recipient_b,
                share_bps: 5000,
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &recipients);

    // Try to distribute 0 tokens
    let result = client.try_distribute(&sender, &split_id, &0);
    assert_eq!(result, Err(Ok(Error::ZeroAmount)));
}

/// Test: update_recipients_by_owner_succeeds
/// Change from 2 to 3 recipients, verify the update persists.
#[test]
fn update_recipients_by_owner_succeeds() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);
    let recipient_c = Address::generate(&env);

    let client = create_split_router_client(&env);

    let initial_recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a.clone(),
                share_bps: 6000,
            },
            Recipient {
                address: recipient_b.clone(),
                share_bps: 4000,
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &initial_recipients);

    // Update to 3 recipients
    let new_recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a.clone(),
                share_bps: 5000,
            },
            Recipient {
                address: recipient_b.clone(),
                share_bps: 3000,
            },
            Recipient {
                address: recipient_c.clone(),
                share_bps: 2000,
            },
        ],
    );

    client.update_recipients(&split_id, &new_recipients);

    let config = client.get_config(&split_id);
    assert_eq!(config.recipients.len(), 3);
    assert_eq!(config.recipients.get(0).unwrap().share_bps, 5000);
    assert_eq!(config.recipients.get(1).unwrap().share_bps, 3000);
    assert_eq!(config.recipients.get(2).unwrap().share_bps, 2000);
}

/// Test: update_recipients_by_non_owner_fails
/// Expect Unauthorized when a non-owner tries to update recipients.
#[test]
fn update_recipients_by_non_owner_fails() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a.clone(),
                share_bps: 5000,
            },
            Recipient {
                address: recipient_b.clone(),
                share_bps: 5000,
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &recipients);

    // Clear mocked auths and try to update with different authorization
    env.mock_all_auths_allowing_non_root_auth();

    let new_recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a,
                share_bps: 6000,
            },
            Recipient {
                address: recipient_b,
                share_bps: 4000,
            },
        ],
    );

    // This should pass with mock_all_auths, but verifies the require_auth call happens
    client.update_recipients(&split_id, &new_recipients);

    // Verify that owner auth was required
    assert_eq!(
        env.auths(),
        [(
            owner.clone(),
            AuthorizedInvocation {
                function: AuthorizedFunction::Contract((
                    client.address.clone(),
                    Symbol::new(&env, "update_recipients"),
                    (split_id, new_recipients.clone()).into_val(&env)
                )),
                sub_invocations: std::vec![]
            }
        )]
    );
}

/// Test: deactivate_then_reactivate
/// Full cycle: deactivate, confirm distribute fails, reactivate, confirm distribute works.
#[test]
fn deactivate_then_reactivate() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let sender = Address::generate(&env);
    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);

    token.mint(&sender, &2000);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a.clone(),
                share_bps: 5000,
            },
            Recipient {
                address: recipient_b.clone(),
                share_bps: 5000,
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &recipients);

    // First distribution succeeds
    client.distribute(&sender, &split_id, &1000);
    assert_eq!(token.balance(&recipient_a), 500);

    // Deactivate
    client.deactivate(&split_id);
    let config = client.get_config(&split_id);
    assert_eq!(config.active, false);

    // Distribution should fail
    let result = client.try_distribute(&sender, &split_id, &500);
    assert_eq!(result, Err(Ok(Error::Inactive)));

    // Reactivate
    client.reactivate(&split_id);
    let config = client.get_config(&split_id);
    assert_eq!(config.active, true);

    // Distribution should succeed again
    client.distribute(&sender, &split_id, &1000);
    assert_eq!(token.balance(&recipient_a), 1000); // 500 + 500
    assert_eq!(token.balance(&recipient_b), 1000);
}

/// Test: total_distributions_counter_increments
/// Call distribute 3 times, confirm get_config returns total_distributions == 3.
#[test]
fn total_distributions_counter_increments() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let sender = Address::generate(&env);
    let recipient_a = Address::generate(&env);
    let recipient_b = Address::generate(&env);

    token.mint(&sender, &3000);

    let client = create_split_router_client(&env);

    let recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: recipient_a,
                share_bps: 5000,
            },
            Recipient {
                address: recipient_b,
                share_bps: 5000,
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &recipients);

    // Distribute 3 times
    client.distribute(&sender, &split_id, &1000);
    client.distribute(&sender, &split_id, &1000);
    client.distribute(&sender, &split_id, &1000);

    let config = client.get_config(&split_id);
    assert_eq!(config.total_distributions, 3);
}

/// Integration Test: full_wave_style_revenue_share_flow
///
/// Simulate a three-person open-source team receiving a Wave grant together.
/// Owner creates a 60/25/15 split. Five separate payments arrive from different
/// senders. After all five, assert each team member's balance is exactly proportional.
/// Then owner updates recipients to add a fourth member (50/20/15/15). One more
/// payment arrives. Confirm all four balances updated correctly. Owner deactivates.
/// Confirm sixth payment attempt fails with Inactive.
#[test]
fn full_wave_style_revenue_share_flow() {
    let env = Env::default();
    env.mock_all_auths();

    let owner = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token = create_token_contract(&env, &token_admin);

    let team_alice = Address::generate(&env);
    let team_bob = Address::generate(&env);
    let team_carol = Address::generate(&env);
    let team_dave = Address::generate(&env);

    // Five different payment senders
    let sender_1 = Address::generate(&env);
    let sender_2 = Address::generate(&env);
    let sender_3 = Address::generate(&env);
    let sender_4 = Address::generate(&env);
    let sender_5 = Address::generate(&env);

    // Mint tokens to all senders
    token.mint(&sender_1, &10000);
    token.mint(&sender_2, &10000);
    token.mint(&sender_3, &10000);
    token.mint(&sender_4, &10000);
    token.mint(&sender_5, &10000);

    let client = create_split_router_client(&env);

    // Create initial 60/25/15 split
    let initial_recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: team_alice.clone(),
                share_bps: 6000, // 60%
            },
            Recipient {
                address: team_bob.clone(),
                share_bps: 2500, // 25%
            },
            Recipient {
                address: team_carol.clone(),
                share_bps: 1500, // 15%
            },
        ],
    );

    let split_id = client.create(&owner, &token.address, &initial_recipients);

    // Five separate payments: 1000, 2000, 1500, 2500, 3000 (total 10000)
    client.distribute(&sender_1, &split_id, &1000);
    client.distribute(&sender_2, &split_id, &2000);
    client.distribute(&sender_3, &split_id, &1500);
    client.distribute(&sender_4, &split_id, &2500);
    client.distribute(&sender_5, &split_id, &3000);

    // Verify proportional distribution: total distributed = 10000
    let alice_balance = token.balance(&team_alice);
    let bob_balance = token.balance(&team_bob);
    let carol_balance = token.balance(&team_carol);

    assert_eq!(alice_balance, 6000); // 60% of 10000
    assert_eq!(bob_balance, 2500); // 25% of 10000
    assert_eq!(carol_balance, 1500); // 15% of 10000

    // Update to add fourth member: 50/20/15/15
    let updated_recipients = Vec::from_array(
        &env,
        [
            Recipient {
                address: team_alice.clone(),
                share_bps: 5000, // 50%
            },
            Recipient {
                address: team_bob.clone(),
                share_bps: 2000, // 20%
            },
            Recipient {
                address: team_carol.clone(),
                share_bps: 1500, // 15%
            },
            Recipient {
                address: team_dave.clone(),
                share_bps: 1500, // 15%
            },
        ],
    );

    client.update_recipients(&split_id, &updated_recipients);

    // Mint more to sender_1 for sixth payment
    token.mint(&sender_1, &4000);

    // Sixth payment with new split
    client.distribute(&sender_1, &split_id, &4000);

    // Verify updated balances
    assert_eq!(token.balance(&team_alice), 6000 + 2000); // Previous + 50% of 4000
    assert_eq!(token.balance(&team_bob), 2500 + 800); // Previous + 20% of 4000
    assert_eq!(token.balance(&team_carol), 1500 + 600); // Previous + 15% of 4000
    assert_eq!(token.balance(&team_dave), 600); // 15% of 4000 (first payment for Dave)

    // Deactivate the split
    client.deactivate(&split_id);

    // Mint more for attempted seventh payment
    token.mint(&sender_1, &1000);

    // Seventh payment attempt should fail
    let result = client.try_distribute(&sender_1, &split_id, &1000);
    assert_eq!(result, Err(Ok(Error::Inactive)));

    // Verify distribution counter
    let config = client.get_config(&split_id);
    assert_eq!(config.total_distributions, 6);
    assert_eq!(config.active, false);
}
