#!/usr/bin/env bash
# Production smoke checks against the default synthetic cohort.
# Creates no user cohorts or scenarios; backlash-match uses the cached default input.
set -euo pipefail

BASE_URL="${BASE_URL:-https://priceshock.netlify.app}"
PASS=0
FAIL=0

check() {
  local name="$1"
  local cond="$2"
  local detail="$3"
  if [ "$cond" = "1" ]; then
    echo "PASS | $name | $detail"
    PASS=$((PASS + 1))
  else
    echo "FAIL | $name | $detail"
    FAIL=$((FAIL + 1))
  fi
}

# 1. GET /api/health
HEALTH=$(curl -sS "$BASE_URL/api/health")
H_OK=$(echo "$HEALTH" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.ok===true && d.db==="ok" && d.matchingMode==="postgres-fts-and-metric-distance" && d.aiGatewayConfigured && d.counts.cohorts===1 && d.counts.accounts===50 && d.counts.backlashCases===6 ? 1 : 0);')
check "1. GET /api/health" "$H_OK" "$(echo "$HEALTH" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log("counts="+JSON.stringify(d.counts)+" gw="+JSON.stringify(d.aiGatewayConfigured));')"

# 2. GET /api/cohorts (only synthetic cohorts listed publicly)
COH=$(curl -sS "$BASE_URL/api/cohorts")
C_OK=$(echo "$COH" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(Array.isArray(d.cohorts) && d.cohorts.length>=1 && d.cohorts.every(c=>c.isSynthetic===true) ? 1 : 0);')
check "2. GET /api/cohorts (synthetic only)" "$C_OK" "$(echo "$COH" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log("count="+d.cohorts.length);')"

# 3. POST /api/simulate (default uncapped)
SIM1=$(curl -sS -X POST "$BASE_URL/api/simulate" -H "Content-Type: application/json" -d '{}')
S1_OK=$(echo "$SIM1" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.kpis.projectedMrrSteadyState===37349.5 && d.kpis.projectedMrrDuringWindow===37349.5 && d.kpis.grandfatherCostMonthly===0 && d.kpis.billShockCount===9 ? 1 : 0);')
check "3. POST /api/simulate (default uncapped)" "$S1_OK" "$(echo "$SIM1" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log("steady="+d.kpis.projectedMrrSteadyState+" shock="+d.kpis.billShockCount+" "+d.latencyMs+"ms");')"

# 4. POST /api/simulate (+20% grandfathering cap, 6-month window)
SIM2=$(curl -sS -X POST "$BASE_URL/api/simulate" -H "Content-Type: application/json" -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5,"grandfatherCapPct":20,"grandfatherMonths":6}')
S2_OK=$(echo "$SIM2" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.kpis.projectedMrrSteadyState===37349.5 && d.kpis.projectedMrrDuringWindow===32782.9 && d.kpis.grandfatherCostMonthly===4566.6 && d.kpis.grandfatherTotalWindowCost===27399.6 && d.kpis.billShockCount===0 ? 1 : 0);')
check "4. POST /api/simulate (+20% cap steady-state vs window cost)" "$S2_OK" "$(echo "$SIM2" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log("capCost="+d.kpis.grandfatherCostMonthly+"/mo ("+d.kpis.grandfatherTotalWindowCost+" total), during="+d.kpis.projectedMrrDuringWindow+", steady="+d.kpis.projectedMrrSteadyState);')"

# 5. POST /api/simulate (huge overage $25/1k)
SIM3=$(curl -sS -X POST "$BASE_URL/api/simulate" -H "Content-Type: application/json" -d '{"baseFee":99,"includedCredits":10000,"overagePer1k":25,"grandfatherCapPct":100}')
S3_OK=$(echo "$SIM3" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); const o=d.accounts.find(a=>a.accountName==="Orion Cloud Core"); console.log(o && o.newBill===27849 && d.kpis.billShockCount>=40 ? 1 : 0);')
check "5. POST /api/simulate (huge overage \$25/1k)" "$S3_OK" "$(echo "$SIM3" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); const o=d.accounts.find(a=>a.accountName==="Orion Cloud Core"); console.log("Orion="+o.newBill+" shock="+d.kpis.billShockCount);')"

# 6. POST /api/simulate (0% cap - no account exceeds currentMrr)
SIM4=$(curl -sS -X POST "$BASE_URL/api/simulate" -H "Content-Type: application/json" -d '{"baseFee":250,"includedCredits":10000,"overagePer1k":5,"grandfatherCapPct":0,"grandfatherMonths":12}')
S4_OK=$(echo "$SIM4" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.kpis.billShockCount===0 && d.accounts.every(a=>a.newBill<=a.currentMrr) ? 1 : 0);')
check "6. POST /api/simulate (0% cap edge case)" "$S4_OK" "$(echo "$SIM4" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log("shock="+d.kpis.billShockCount+" gf="+d.kpis.grandfatheredCount);')"

# 7. POST /api/cohorts (bad CSV rejected HTTP 400, zero DB writes)
BAD_CODE=$(curl -sS -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/cohorts" -H "Content-Type: application/json" -d '{"name":"Bad","csvText":"account_name,seats\nFoo,3"}')
check "7. POST /api/cohorts (bad CSV -> HTTP 400)" "$([ "$BAD_CODE" = "400" ] && echo 1 || echo 0)" "HTTP $BAD_CODE"

# 8. GET /api/scenarios/ps_nonexistent (HTTP 404)
MISS_CODE=$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/api/scenarios/ps_nonexistent")
check "8. GET /api/scenarios/missing (-> HTTP 404)" "$([ "$MISS_CODE" = "404" ] && echo 1 || echo 0)" "HTTP $MISS_CODE"

# 9. POST /api/backlash-match (patternMatchScore + metricScore + textScore, no similarityPct)
BL=$(curl -sS -X POST "$BASE_URL/api/backlash-match" -H "Content-Type: application/json" -d '{"baseFee":99,"includedCredits":25000,"overagePer1k":3.5}')
BL_OK=$(echo "$BL" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); const m=d.matches?.[0]; console.log(d.matchingMode==="postgres-fts-and-metric-distance" && d.matches?.length===3 && typeof m.patternMatchScore==="number" && typeof m.metricScore==="number" && typeof m.textScore==="number" && m.similarityPct===undefined ? 1 : 0);')
check "9. POST /api/backlash-match (rubric + split scores)" "$BL_OK" "$(echo "$BL" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); const m=d.matches[0]; console.log("top="+m.company+" score="+m.patternMatchScore+" (metric="+m.metricScore+" + text="+m.textScore+")");')"

# 10. POST /api/buyer-panel (precomputed default cache hit, accurate uncapped copy, per-persona metadata)
BP=$(curl -sS -X POST "$BASE_URL/api/buyer-panel" -H "Content-Type: application/json" -d '{}')
BP_OK=$(echo "$BP" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); const ok=d.cached===true && d.mode==="precomputed-cache" && d.personas?.length===3 && d.personas.every(p=>p.model && p.status==="ok" && p.cached===true && typeof p.latencyMs==="number"); console.log(ok ? 1 : 0);')
check "10. POST /api/buyer-panel (precomputed default cache)" "$BP_OK" "$(echo "$BP" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log("mode="+d.mode+" cached="+d.cached+" "+d.latencyMs+"ms");')"

echo ""
echo "READ-ONLY SMOKE SUMMARY: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
