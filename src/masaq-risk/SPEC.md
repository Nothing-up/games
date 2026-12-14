# Masaq’s Reach — Sovereign Australia (`masaq-risk`)

Single-faction geopolitical strategy game on `@thorp/games` (`kind: 'frame'`, `trust: 'house'`).
You play exclusively as **Australia (`au`)** against **Edith Cowan**, who plays the world’s hegemonic pressures, hyperscaler lock-in offers, and summit counterparties across the 2026–2027 Reach Calendar.

## Grounding in Australia’s Real Reach Readings (Nov 2026)

- **Compute Bottleneck:** `1.6 GW` nominal data-centre footprint, `~85%` US hyperscaler / rented API dependency; `0.05 GW` truly sovereign national compute ("120 next-gen GPUs against 3× demand").
- **Silicon Role:** `Minerals & inputs` (lithium, rare earths, high-purity silica, copper) — zero domestic EUV tools or leading-edge fabs.
- **Energy Mix:** `43%` coal, `20%` solar, `16%` gas, `14%` wind, `4%` hydro, `2%` oil, `1%` biomass (`38%` clean starting grid).
- **Governance:** Legal Tier 3 ("Asks Who Gets To Say Yes"), Oct 2025 refusal of unconsented copyright training exception, strong First Nations archive stewardship (*AIATSIS*, *PARADISEC*, *Living Archive*, *LDaCA*).
- **Australian Treasury Grounding (FY2025–26 / FY2026–27 Budget):**
  - Commonwealth receipts `~A$715B/yr`, payments `~A$755B/yr` (GDP `~A$2.8T`); ~95% is committed to health, NDIS, defence, pensions, and state transfers.
  - **Deployable Sovereign Capital Envelope:** Opens at **`A$15.0B`** (National Reconstruction Fund `A$15B` + Rewiring the Nation `A$20B` / CEFC initial tranche) with **`+A$2.2B/round`** from Future Made in Australia (`A$22.7B/10yr`) appropriations and domestic superannuation co-investment (`A$4.1T` pool).
- **8 Diplomatic Tables:** `APEC`, `Commonwealth`, `G20`, `CPTPP`, `RCEP`, `Five Eyes`, `AUKUS`, `the Quad`.

## Sovereign Balance Targets

- **Campaign Horizon:** 18 rounds (`Nov 2026 → Dec 2027`).
- **Actions per Round:** 3 Australian strategic orders per round before ending the round and facing Edith Cowan’s world turn.
- **Victory (Sovereign Sufficiency):**
  1. `sovereignGw >= 1.0` GW Australian-owned sovereign data centres online.
  2. `cleanGridPct >= 75`% and `unallocatedCleanGw >= 0` (every sovereign DC backed by domestic firm clean megawatts).
  3. Model Rungs 1–3 trained and deployed onshore (`rung1_ned_kelly`, `rung2_edith_cowan`, `rung3_working_fleet`) with `consentIntegrity >= 80`%.
  4. `usDependency <= 20`% (reduced from `85`%).
- **Defeat Conditions:**
  - `usDependency >= 100`% → **Digital Vassalage**.
  - `gridStability <= 0`% → **Grid Blackout / Stranded Racks**.
  - Round 18 ends without achieving Sovereign Sufficiency → **Calendar Expired**.

## Determinism & Replay Contract

All simulation logic under `sim/` uses `makeRng(seed)` from `engine/rng.ts` and pure reducers over discrete `Order` records. Edith Cowan’s async model choice is validated and recorded as an explicit `edith_turn` order in `PlayRecord.log`, so `replaysTheSame(play)` and `pnpm games:plays` replay every match deterministically offline.
