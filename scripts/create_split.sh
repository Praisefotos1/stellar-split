#!/usr/bin/env bash

# StellarSplit Create Split Script
#
# Usage:
#   ./scripts/create_split.sh OWNER_ADDRESS TOKEN_ADDRESS RECIPIENT1:SHARE1 RECIPIENT2:SHARE2 [...]
#
# Example:
#   ./scripts/create_split.sh \
#     GDXB...QWER \
#     CBGT...ASDF \
#     GABC...1234:5000 \
#     GDEF...5678:3000 \
#     GHIJ...9012:2000
#
# Shares are in basis points (bps): 1 bps = 0.01%, 10000 bps = 100%
# All shares must sum to exactly 10000.

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

if [ $# -lt 4 ]; then
    echo -e "${RED}Error: Insufficient arguments${NC}"
    echo ""
    echo "Usage: $0 OWNER_ADDRESS TOKEN_ADDRESS RECIPIENT1:SHARE1 RECIPIENT2:SHARE2 [...]"
    echo ""
    echo "Example:"
    echo "  $0 \\"
    echo "    GDXB...QWER \\"
    echo "    CBGT...ASDF \\"
    echo "    GABC...1234:5000 \\"
    echo "    GDEF...5678:3000 \\"
    echo "    GHIJ...9012:2000"
    echo ""
    echo "Shares are in basis points (1 bps = 0.01%, 10000 bps = 100%)"
    exit 1
fi

OWNER_ADDRESS=$1
TOKEN_ADDRESS=$2
shift 2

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

echo -e "${GREEN}Creating split payment configuration...${NC}"
echo ""
echo "Owner: $OWNER_ADDRESS"
echo "Token: $TOKEN_ADDRESS"
echo "Recipients:"

# Build recipients array argument
RECIPIENTS_JSON="["
TOTAL_SHARES=0
FIRST=true

for RECIPIENT_SPEC in "$@"; do
    if [[ ! $RECIPIENT_SPEC =~ ^([^:]+):([0-9]+)$ ]]; then
        echo -e "${RED}Error: Invalid recipient format: $RECIPIENT_SPEC${NC}"
        echo "Expected format: ADDRESS:SHARE_BPS"
        exit 1
    fi
    
    RECIPIENT_ADDR="${BASH_REMATCH[1]}"
    SHARE_BPS="${BASH_REMATCH[2]}"
    
    TOTAL_SHARES=$((TOTAL_SHARES + SHARE_BPS))
    
    echo "  - $RECIPIENT_ADDR: $SHARE_BPS bps ($(awk "BEGIN {printf \"%.2f\", $SHARE_BPS/100}")%)"
    
    if [ "$FIRST" = true ]; then
        FIRST=false
    else
        RECIPIENTS_JSON+=","
    fi
    
    RECIPIENTS_JSON+="{\"address\":\"$RECIPIENT_ADDR\",\"share_bps\":$SHARE_BPS}"
done

RECIPIENTS_JSON+="]"

echo ""
echo "Total shares: $TOTAL_SHARES bps"

if [ "$TOTAL_SHARES" -ne 10000 ]; then
    echo -e "${RED}Error: Shares must sum to exactly 10000 bps (100%)${NC}"
    echo "Current total: $TOTAL_SHARES bps"
    exit 1
fi

echo -e "${GREEN}✓ Validation passed${NC}"
echo ""
echo -e "${YELLOW}Invoking contract...${NC}"

# Invoke create function
RESULT=$(stellar contract invoke \
    --id "$CONTRACT_ID" \
    --source "$IDENTITY" \
    --network "$NETWORK" \
    -- \
    create \
    --owner "$OWNER_ADDRESS" \
    --token "$TOKEN_ADDRESS" \
    --recipients "$RECIPIENTS_JSON" \
    2>&1)

if [ $? -eq 0 ]; then
    SPLIT_ID=$(echo "$RESULT" | tail -n 1)
    echo -e "${GREEN}✓ Split created successfully!${NC}"
    echo ""
    echo "Split ID: $SPLIT_ID"
    echo ""
    echo "View configuration:"
    echo "  stellar contract invoke --id $CONTRACT_ID --network $NETWORK -- get_config --split_id $SPLIT_ID"
    echo ""
    echo "Web interface:"
    echo "  http://localhost:3000/split/$SPLIT_ID"
else
    echo -e "${RED}Error creating split:${NC}"
    echo "$RESULT"
    exit 1
fi
