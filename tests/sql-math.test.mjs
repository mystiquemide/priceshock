import test from "node:test"
import assert from "node:assert/strict"

// Pure reference mirror of the Postgres SQL CTE in src/lib/simulation.ts
function round2(n) {
  return Math.round(n * 100) / 100
}

function simulateAccountSqlMirror(acc, params) {
  const overageCredits = Math.max(0, acc.monthly_credits - params.includedCredits)
  const rawNewBill = round2(params.baseFee + (overageCredits / 1000) * params.overagePer1k)
  const isLocked = params.grandfatheredAccountIds.includes(acc.id)
  const capCeiling = round2(acc.current_mrr * (1 + params.grandfatherCapPct / 100))
  const isCapTriggered = params.grandfatherCapPct < 100 && rawNewBill > capCeiling
  const isGrandfathered = isLocked || isCapTriggered

  const newBill = isLocked
    ? round2(Math.min(rawNewBill, acc.current_mrr))
    : params.grandfatherCapPct < 100
    ? round2(Math.min(rawNewBill, capCeiling))
    : rawNewBill

  const deltaDollars = round2(newBill - acc.current_mrr)
  const deltaPct = acc.current_mrr > 0 ? round2(((newBill - acc.current_mrr) / acc.current_mrr) * 100) : 0
  const grandfatherDiscount = round2(Math.max(0, rawNewBill - newBill))
  const riskTier = isGrandfathered
    ? "Grandfathered"
    : deltaPct > 35
    ? "Bill Shock"
    : deltaPct > 15
    ? "Watch"
    : "Safe"

  return { rawNewBill, newBill, deltaDollars, deltaPct, grandfatherDiscount, isGrandfathered, riskTier }
}

test("Apex AI Holdings uncapped hybrid math matches exact SQL output", () => {
  const apex = { id: 39, monthly_credits: 860000, current_mrr: 1499, compute_cost: 1810 }
  const r = simulateAccountSqlMirror(apex, {
    baseFee: 99,
    includedCredits: 25000,
    overagePer1k: 3.5,
    grandfatherCapPct: 100,
    grandfatherMonths: 6,
    grandfatheredAccountIds: [],
  })
  assert.equal(r.rawNewBill, 3021.5)
  assert.equal(r.newBill, 3021.5)
  assert.equal(r.deltaPct, 101.57)
  assert.equal(r.grandfatherDiscount, 0)
  assert.equal(r.riskTier, "Bill Shock")
})

test("+20% grandfathering cap keeps steady-state rawNewBill while computing exact window discount", () => {
  const apex = { id: 39, monthly_credits: 860000, current_mrr: 1499, compute_cost: 1810 }
  const r = simulateAccountSqlMirror(apex, {
    baseFee: 99,
    includedCredits: 25000,
    overagePer1k: 3.5,
    grandfatherCapPct: 20,
    grandfatherMonths: 6,
    grandfatheredAccountIds: [],
  })
  assert.equal(r.rawNewBill, 3021.5)
  assert.equal(r.newBill, 1798.8)
  assert.equal(r.grandfatherDiscount, 1222.7)
  assert.equal(r.isGrandfathered, true)
  assert.equal(r.riskTier, "Grandfathered")
})

test("Zero usage account pays exact baseFee with zero overage", () => {
  const idle = { id: 1, monthly_credits: 0, current_mrr: 99, compute_cost: 5 }
  const r = simulateAccountSqlMirror(idle, {
    baseFee: 99,
    includedCredits: 25000,
    overagePer1k: 3.5,
    grandfatherCapPct: 100,
    grandfatherMonths: 6,
    grandfatheredAccountIds: [],
  })
  assert.equal(r.rawNewBill, 99)
  assert.equal(r.newBill, 99)
  assert.equal(r.deltaPct, 0)
  assert.equal(r.riskTier, "Safe")
})

test("Huge overage ($25/1k) on Orion Cloud Core matches exact $27,849", () => {
  const orion = { id: 50, monthly_credits: 1120000, current_mrr: 2299, compute_cost: 2352 }
  const r = simulateAccountSqlMirror(orion, {
    baseFee: 99,
    includedCredits: 10000,
    overagePer1k: 25,
    grandfatherCapPct: 100,
    grandfatherMonths: 6,
    grandfatheredAccountIds: [],
  })
  assert.equal(r.rawNewBill, 27849)
  assert.equal(r.newBill, 27849)
  assert.equal(r.riskTier, "Bill Shock")
})

test("0% grandfathering cap guarantees newBill never exceeds current_mrr", () => {
  const drift = { id: 15, monthly_credits: 79000, current_mrr: 149, compute_cost: 174 }
  const r = simulateAccountSqlMirror(drift, {
    baseFee: 250,
    includedCredits: 10000,
    overagePer1k: 5,
    grandfatherCapPct: 0,
    grandfatherMonths: 12,
    grandfatheredAccountIds: [],
  })
  assert.equal(r.newBill, 149)
  assert.equal(r.deltaDollars, 0)
  assert.equal(r.isGrandfathered, true)
  assert.equal(r.riskTier, "Grandfathered")
})
