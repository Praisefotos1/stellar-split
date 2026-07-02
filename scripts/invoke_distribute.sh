#!/usr/bin/env bash

# StellarSplit Distribute Payment Script
#
# Usage:
#   ./scripts/invoke_distribute.sh SENDER_ADDRESS SPLIT_ID AMOUNT
#
# Example:
#   ./scripts/invoke_distribute.sh GABC...1234 1 1000000
#
# The sender must have authorized the transaction and must have
# sufficient token balance for the distribution.

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

if [ $# -ne 3 ]; then
    echo -e "${RED}Error: Invalid arguments${NC}"
    echo ""
    echo "Usage: $0 SENDER_ADDRESS SPLIT_ID AMOUNT"
    echo ""
    echo "Example:"
    echo "  $0 GABC...1234 1 1000000"
    echo ""
    echo "The sender must authorize the transaction and have sufficient token balance."
    exit 1
fi

SENDER_ADDRESS=$1
SPLIT_ID=$2
AMOUNT=$3

# Validate inputs
if ! [[ "$SPLIT_ID" =~ ^[0-9]+$ ]]; then
    echo -e "${RED}Error: SPLIT_ID must be a positive integer${NC}"
    exit 1
fi

if ! [[ "$AMOUNT" =~ ^[0-9]+$ ]]; then
    echo -e "${RED}Error: AMOUNT must be a positive integer${NC}"
    exit 1
fi

if [ "$AMOUNT" -le 0 ]; then
    echo -e "${RED}Error: AMOUNT must be greater than zero${NC}"
    exit 1
fi

# Load contract ID from env file
if [ -f frontend/.env.local ]; then
    source frontend/.env.local
elif [ -f .env.local ]; then
    source .env.local
else
    echo -e "${RED}Error: .env.local not found${NC}"
    echo "Run ./scripts/deploy_testnet.sh first"
    exit 1
fi

if [ -z "${NEXT_PUBLIC_CONTRACT_ID:-}" ]; then
    echo -e "${RED}Error: NEXT_PUBLIC_CONTRACT_ID not set${NC}"
    echo "Run ./scripts/deploy_testnet.sh first"
    exit 1
fi

CONTRACT_ID=$NEXT_PUBLIC_CONTRACT_ID
NETWORK="${NEXT_PUBLIC_NETWORK:-testnet}"
IDENTITY="${STELLAR_IDENTITY:-stellarsplit-deployer}"

echo -e "${GREEN}Distributing payment via StellarSplit...${NC}"
echo ""
echo "Sender: $SENDER_ADDRESS"
echo "Split ID: $SPLIT_ID"
echo "Amount: $AMOUNT"
echo ""

# Get split configuration
echo -e "${YELLOW}Fetching split configuration...${NC}"
CONFIG=$(stellar contract invoke \
    --id "$CONTRACT_ID" \
    --network "$NETWORK" \
    -- \
    get_config \
    --split_id "$SPLIT_ID" \
    2>&1)

if [ $? -ne 0 ]; then
    echo -e "${RED}Error: Failed to retrieve split configuration${NC}"
    echo "$CONFIG"
    exit 1
fi

echo -e "${GREEN}✓ Split configuration found${NC}"
echo ""

# Display recipients (simplified parsing)
echo "Distribution preview:"
# Note: In production, parse JSON properly. This is a simplified version.
echo "$CONFIG" | grep -o '"address"' | wc -l | awk '{print "  Recipients: " $1}'
echo ""

# Invoke distribute function
echo -e "${YELLOW}Invoking distribute...${NC}"

RESULT=$(stellar contract invoke \
    --id "$CONTRACT_ID" \
    --source "$IDENTITY" \
    --network "$NETWORK" \
    -- \
    distribute \
    --sender "$SENDER_ADDRESS" \
    --split_id "$SPLIT_ID" \
    --amount "$AMOUNT" \
    2>&1)

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Distribution completed successfully!${NC}"
    echo ""
    echo "Transaction details:"
    echo "$RESULT"
    echo ""
    echo "View updated configuration:"
    echo "  stellar contract invoke --id $CONTRACT_ID --network $NETWORK -- get_config --split_id $SPLIT_ID"
    echo ""
else
    echo -e "${RED}Error during distribution:${NC}"
    echo "$RESULT"
    echo ""
    echo "Common issues:"
    echo "  - Sender does not have sufficient token balance"
    echo "  - Split configuration is inactive"
    echo "  - Sender has not approved token transfer"
    echo "  - Amount is zero or negative"
    exit 1
fi
