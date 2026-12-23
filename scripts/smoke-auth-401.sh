#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:3000}"
failures=0

check_route() {
  local method="$1"
  local path="$2"
  local body="${3:-}"
  local status

  if [[ "$method" == "GET" ]]; then
    status=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}${path}")
  else
    status=$(curl -s -o /dev/null -w "%{http_code}" \
      -X "$method" \
      -H "Content-Type: application/json" \
      -d "$body" \
      "${BASE_URL}${path}")
  fi

  if [[ "$status" == "401" ]]; then
    echo "PASS ${method} ${path} -> 401"
  else
    echo "FAIL ${method} ${path} -> ${status} (expected 401)"
    failures=$((failures + 1))
  fi
}

check_route "GET"  "/api/wallet/ledger?limit=10"
check_route "POST" "/api/games/slot-777/spin" '{"betCoins":10}'
check_route "POST" "/api/rewards/daily-bonus" '{}'
check_route "POST" "/api/store/razorpay/create-order" '{"sku":"COINS_1000"}'

if (( failures > 0 )); then
  echo "Auth guard check failed: ${failures} route(s) did not return 401."
  exit 1
fi

echo "All protected routes returned 401 without a session cookie."
