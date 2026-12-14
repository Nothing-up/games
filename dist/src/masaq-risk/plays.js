import { replay } from './sim/step.js';
import { ENGINE_VERSION } from './sim/types.js';
/** Every kind of order a player can give (excluding Edith's automated turn). */
export const ORDER_KINDS = [
    'deal', 'negotiate', 'renegotiate', 'haggle_collapse', 'energy', 'datacentre', 'model', 'governance', 'gov_grant', 'accept_offer', 'reject_offer', 'end_round',
];
export function masaqSummary(p) {
    return {
        reached: `Round ${p.rounds}: ${p.result === 'win' ? 'Sovereign Sufficiency' : p.result === 'lose' ? (p.reason || 'lost') : 'left'}`,
        rounds: p.rounds,
        ended: p.result ? `${p.result}${p.reason ? ` (${p.reason})` : ''}` : 'left',
        peakSovereignGw: p.tally.peakSovereignGw,
        minUsDependency: p.tally.minUsDependency,
        finalCleanPct: p.tally.finalCleanPct,
        finalConsentPct: p.tally.finalConsentPct,
        dealsSigned: p.tally.dealsSigned,
        modelsTrained: p.tally.modelsTrained,
    };
}
export function toEnginePlay(p, device) {
    return {
        v: 1,
        game: 'masaq-risk',
        at: new Date(p.at).toISOString(),
        saved: new Date().toISOString(),
        outcome: p.result === 'win' ? 'won' : p.result === 'lose' ? 'lost' : 'quit',
        seconds: p.seconds,
        time: p.seconds,
        device,
        summary: masaqSummary(p),
        native: p,
    };
}
export function isMasaqPlay(x) {
    const p = x;
    return Boolean(p &&
        p.v === 1 &&
        typeof p.seed === 'number' &&
        Array.isArray(p.log) &&
        typeof p.rounds === 'number' &&
        p.tally &&
        typeof p.tally.dealsSigned === 'number');
}
/** Replay a Masaq's Reach play deterministically on a fresh world with zero network/model calls. */
export function replaysTheSame(p) {
    if (!p.whole || p.engine !== ENGINE_VERSION)
        return null;
    try {
        const sim = replay(p.seed, p.log, null, p.scenario || 'campaign');
        const result = sim.outcome?.result ?? null;
        const reason = sim.outcome?.reason ?? null;
        return (result === p.result &&
            reason === p.reason &&
            JSON.stringify(sim.tally) === JSON.stringify(p.tally));
    }
    catch {
        return false;
    }
}
const reader = {
    title: 'Sovereign Australia',
    actions: ORDER_KINDS,
    read(rec) {
        const p = rec.native;
        if (!isMasaqPlay(p)) {
            return { replays: null, summary: rec.summary || {}, presses: 0, taps: 0, waits: [], used: [] };
        }
        const playerOrders = p.log.filter((x) => x.order.c !== 'edith_turn');
        const waits = [];
        let prev = 0;
        for (const t of [...playerOrders.map((x) => x.t), p.seconds]) {
            waits.push(Math.max(0, t - prev));
            prev = t;
        }
        return {
            replays: replaysTheSame(p),
            summary: masaqSummary(p),
            presses: playerOrders.length,
            taps: 0,
            waits,
            used: [...new Set(playerOrders.map((x) => x.order.c))].sort(),
        };
    },
};
export default reader;
