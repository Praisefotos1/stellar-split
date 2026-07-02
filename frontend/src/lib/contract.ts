/**
 * StellarSplit contract interaction layer.
 *
 * Abstracts all contract calls using @stellar/stellar-sdk.
 * Never inline contract logic in components — all interactions
 * flow through this module.
 */

import {
  Contract,
  SorobanRpc,
  TransactionBuilder,
  Networks,
  BASE_FEE,
  xdr,
  scValToNative,
  Address,
  nativeToScVal,
} from "@stellar/stellar-sdk";
import { signTransactionXdr, type NetworkType } from "./wallet";

export interface Recipient {
  address: string;
  share_bps: number;
}

export interface SplitConfig {
  owner: string;
  token: string;
  recipients: Recipient[];
  total_distributions: bigint;
  active: boolean;
}

interface ContractConfig {
  contractId: string;
  rpcUrl: string;
  network: NetworkType;
}

/**
 * Get contract configuration from environment variables.
 */
function getContractConfig(): ContractConfig {
  const contractId = process.env.NEXT_PUBLIC_CONTRACT_ID;
  const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL;
  const network = (process.env.NEXT_PUBLIC_NETWORK || "TESTNET") as NetworkType;

  if (!contractId) {
    throw new Error("NEXT_PUBLIC_CONTRACT_ID is not set. Run deployment script first.");
  }

  if (!rpcUrl) {
    throw new Error("NEXT_PUBLIC_RPC_URL is not set.");
  }

  return { contractId, rpcUrl, network };
}

/**
 * Get the appropriate network passphrase for the configured network.
 */
function getNetworkPassphrase(network: NetworkType): string {
  return network === "TESTNET" ? Networks.TESTNET : Networks.PUBLIC;
}

/**
 * Build and submit a contract invocation transaction.
 */
async function invokeContract(
  method: string,
  params: xdr.ScVal[],
  sourcePublicKey: string,
  signerRequired: boolean = true
): Promise<unknown> {
  const config = getContractConfig();
  const server = new SorobanRpc.Server(config.rpcUrl);
  const contract = new Contract(config.contractId);
  const networkPassphrase = getNetworkPassphrase(config.network);

  // Load source account
  const sourceAccount = await server.getAccount(sourcePublicKey);

  // Build transaction
  const transaction = new TransactionBuilder(sourceAccount, {
    fee: BASE_FEE,
    networkPassphrase,
  })
    .addOperation(contract.call(method, ...params))
    .setTimeout(180)
    .build();

  // Simulate to get resource requirements
  const simulated = await server.simulateTransaction(transaction);

  if (SorobanRpc.Api.isSimulationError(simulated)) {
    throw new Error(`Simulation failed: ${simulated.error}`);
  }

  // Prepare transaction with simulation results
  const preparedTransaction = SorobanRpc.assembleTransaction(transaction, simulated).build();

  if (signerRequired) {
    // Sign transaction via Freighter
    const signedXdr = await signTransactionXdr(
      preparedTransaction.toXDR(),
      config.network
    );

    const signedTransaction = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);

    // Submit transaction
    const response = await server.sendTransaction(signedTransaction);

    if (response.status === "ERROR") {
      throw new Error(`Transaction failed: ${response.errorResult?.toXDR("base64")}`);
    }

    // Poll for result
    let getResponse = await server.getTransaction(response.hash);
    while (getResponse.status === SorobanRpc.Api.GetTransactionStatus.NOT_FOUND) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      getResponse = await server.getTransaction(response.hash);
    }

    if (getResponse.status === SorobanRpc.Api.GetTransactionStatus.SUCCESS) {
      const result = getResponse.returnValue;
      return result ? scValToNative(result) : null;
    } else {
      throw new Error(`Transaction failed with status: ${getResponse.status}`);
    }
  } else {
    // Read-only operation (no signature required)
    const result = simulated.result?.retval;
    return result ? scValToNative(result) : null;
  }
}

/**
 * Create a new split payment configuration.
 *
 * @param owner Address authorized to manage the split
 * @param token Token contract address for distributions
 * @param recipients List of recipient addresses and their shares (must sum to 10000 bps)
 * @returns The assigned split ID
 */
export async function createSplit(
  owner: string,
  token: string,
  recipients: Recipient[]
): Promise<bigint> {
  const params = [
    new Address(owner).toScVal(),
    new Address(token).toScVal(),
    nativeToScVal(
      recipients.map((r) => ({
        address: new Address(r.address),
        share_bps: r.share_bps,
      })),
      { type: "Vec" }
    ),
  ];

  const result = await invokeContract("create", params, owner, true);
  return BigInt(result as number);
}

/**
 * Distribute tokens to all recipients in a split configuration.
 *
 * @param sender Address providing the tokens (must authorize)
 * @param splitId ID of the split configuration
 * @param amount Total amount to distribute
 */
export async function distribute(
  sender: string,
  splitId: bigint,
  amount: bigint
): Promise<void> {
  const params = [
    new Address(sender).toScVal(),
    nativeToScVal(splitId, { type: "u64" }),
    nativeToScVal(amount, { type: "i128" }),
  ];

  await invokeContract("distribute", params, sender, true);
}

/**
 * Retrieve a split configuration by ID.
 *
 * @param splitId ID of the split configuration
 * @returns The complete SplitConfig
 */
export async function getConfig(splitId: bigint): Promise<SplitConfig> {
  const config = getContractConfig();
  const server = new SorobanRpc.Server(config.rpcUrl);
  const contract = new Contract(config.contractId);

  // Use a dummy public key for read-only operations
  const dummyPublicKey = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

  try {
    const sourceAccount = await server.getAccount(dummyPublicKey);
    const networkPassphrase = getNetworkPassphrase(config.network);

    const transaction = new TransactionBuilder(sourceAccount, {
      fee: BASE_FEE,
      networkPassphrase,
    })
      .addOperation(contract.call("get_config", nativeToScVal(splitId, { type: "u64" })))
      .setTimeout(180)
      .build();

    const simulated = await server.simulateTransaction(transaction);

    if (SorobanRpc.Api.isSimulationError(simulated)) {
      throw new Error(`Simulation failed: ${simulated.error}`);
    }

    const result = simulated.result?.retval;
    if (!result) {
      throw new Error("No result returned from contract");
    }

    const nativeResult = scValToNative(result);

    return {
      owner: nativeResult.owner,
      token: nativeResult.token,
      recipients: nativeResult.recipients.map((r: { address: string; share_bps: number }) => ({
        address: r.address,
        share_bps: r.share_bps,
      })),
      total_distributions: BigInt(nativeResult.total_distributions),
      active: nativeResult.active,
    };
  } catch (error) {
    throw new Error(`Failed to get config: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Update recipients for an existing split configuration.
 *
 * @param splitId ID of the split to update
 * @param recipients New list of recipients (must sum to 10000 bps)
 * @param ownerPublicKey Owner's public key (must match split owner)
 */
export async function updateRecipients(
  splitId: bigint,
  recipients: Recipient[],
  ownerPublicKey: string
): Promise<void> {
  const params = [
    nativeToScVal(splitId, { type: "u64" }),
    nativeToScVal(
      recipients.map((r) => ({
        address: new Address(r.address),
        share_bps: r.share_bps,
      })),
      { type: "Vec" }
    ),
  ];

  await invokeContract("update_recipients", params, ownerPublicKey, true);
}

/**
 * Deactivate a split configuration (owner only).
 *
 * @param splitId ID of the split to deactivate
 * @param ownerPublicKey Owner's public key
 */
export async function deactivate(splitId: bigint, ownerPublicKey: string): Promise<void> {
  const params = [nativeToScVal(splitId, { type: "u64" })];
  await invokeContract("deactivate", params, ownerPublicKey, true);
}

/**
 * Reactivate a previously deactivated split configuration (owner only).
 *
 * @param splitId ID of the split to reactivate
 * @param ownerPublicKey Owner's public key
 */
export async function reactivate(splitId: bigint, ownerPublicKey: string): Promise<void> {
  const params = [nativeToScVal(splitId, { type: "u64" })];
  await invokeContract("reactivate", params, ownerPublicKey, true);
}
