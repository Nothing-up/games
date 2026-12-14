/**
 * Pure deterministic within-round Undo and Round 1..N Sovereignty Trajectory extractor.
 * Built directly on sim/step.ts `replay()` so PlayRecord.log remains 100% canonical
 * and `replaysTheSame(play)` always passes. Zero DOM dependencies.
 */
import { DC_BY_ID, DEAL_SPECS, ENERGY_BY_ID, RUNG_BY_ID, TREATY_BY_ID } from './deals.ts';
import { GOV_PROGRAM_BY_ID } from './govFunding.ts';
import { applyOrder, createWorld, replay } from './step.ts';
import type { Order, OrderKind, OrderRecord, ReachSnapshot, ScenarioId, WorldState } from './types.ts';

const UNDOABLE_KINDS = new Set<OrderKind>([
  'deal',
  'negotiate',
  'renegotiate',
  'energy',
  'datacentre',
  'model',
  'governance',
  'gov_grant',
]);

/**
 * Returns the trailing OrderRecord if it can be cleanly undone within the current round,
 * or null if there is nothing undoable (e.g. start of round, awaiting Edith, game over,
 * or trailing irreversible event like `end_round`, `edith_turn`, `accept_offer`, `reject_offer`, `haggle_collapse`).
 */
export function canUndoLastOrder(state: WorldState): OrderRecord | null {
  if (state.awaitingEdith || state.outcome || state.log.length === 0) return null;
  const last = state.log[state.log.length - 1];
  if (last.r !== state.round) return null;
  if (!UNDOABLE_KINDS.has(last.order.c)) return null;
  return last;
}

/**
 * Pure within-round Undo: replays `state.log.slice(0, -1)` from `state.seed` so all derived
 * state (`budgetB`, `actionsLeft`, `supplyLinks`, `constructionQueue`, `tally`, `tradeArcs`)
 * is restored with 100% determinism and zero log drift.
 */
export function undoLastOrder(
  state: WorldState,
  snapshot?: ReachSnapshot | null,
): WorldState | null {
  if (!canUndoLastOrder(state)) return null;
  const trimmed = state.log.slice(0, -1);
  return replay(state.seed, trimmed, snapshot, state.scenario);
}

/** Human-readable short label for an undoable order tooltip. */
export function describeOrderShort(order: Order): string {
  switch (order.c) {
    case 'energy':
      return `Sign ${ENERGY_BY_ID[order.project]?.name || order.project}`;
    case 'datacentre':
      return `Commission ${DC_BY_ID[order.dc]?.name || order.dc}`;
    case 'deal':
      return `${DEAL_SPECS[order.deal]?.short || order.deal} (${order.cc.toUpperCase()})`;
    case 'negotiate':
      return `Trade Accord (${order.cc.toUpperCase()})`;
    case 'renegotiate':
      return `Renegotiate ${TREATY_BY_ID[order.treaty]?.short || order.treaty}`;
    case 'model':
      return `Train ${RUNG_BY_ID[order.rung]?.name || order.rung}`;
    case 'gov_grant':
      return `Claim ${GOV_PROGRAM_BY_ID[order.program]?.short || order.program}`;
    case 'governance':
      return `Enact ${order.policy.replace(/_/g, ' ')}`;
    default:
      return order.c;
  }
}

export interface RoundSnapshot {
  round: number;
  date: string;
  sovereignGw: number;
  cleanGridPct: number;
  usDependency: number;
  consentIntegrity: number;
  budgetB: number;
  milestone?: string;
}

/**
 * Replays a play log to extract one snapshot per round (Round 1 through final round)
 * for the Endgame 4-Pillar Sovereignty Trajectory chart and Sovereign Charter.
 */
export function extractRoundHistory(
  seed: number,
  log: OrderRecord[],
  snapshot?: ReachSnapshot | null,
  scenario: ScenarioId = 'campaign',
): RoundSnapshot[] {
  const s = createWorld(seed, snapshot, scenario);
  const byRound = new Map<number, RoundSnapshot>();

  const capture = (milestone?: string) => {
    const r = Math.min(s.round, s.maxRounds);
    const ev = s.calendar[Math.min(r - 1, s.calendar.length - 1)];
    const prev = byRound.get(r);
    byRound.set(r, {
      round: r,
      date: ev?.date || `R${r}`,
      sovereignGw: Number(s.au.sovereignGw.toFixed(2)),
      cleanGridPct: s.au.cleanGridPct,
      usDependency: s.au.usDependency,
      consentIntegrity: s.au.consentIntegrity,
      budgetB: Number(s.au.budgetB.toFixed(1)),
      milestone: milestone || prev?.milestone,
    });
  };

  capture('Opening');
  for (const rec of log) {
    let note: string | undefined;
    if (rec.order.c === 'model') note = RUNG_BY_ID[rec.order.rung]?.name;
    else if (rec.order.c === 'renegotiate') note = TREATY_BY_ID[rec.order.treaty]?.short;
    else if (rec.order.c === 'datacentre') note = DC_BY_ID[rec.order.dc]?.name;
    else if (rec.order.c === 'accept_offer') note = 'US Offer Accepted';
    applyOrder(s, rec.order, 1.0);
    capture(note);
  }

  return [...byRound.values()].sort((a, b) => a.round - b.round);
}
