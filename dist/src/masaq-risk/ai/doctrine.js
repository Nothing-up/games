/**
 * Edith Cowan's deterministic Teacher Doctrine + scripted Australian strategist brains for headless verification.
 */
import { canBuildDataCentre, canBuildEnergy, canRenegotiateTreaty, canSignDeal, canTrainModel, DATACENTRE_SPECS, ENERGY_PROJECTS, MODEL_RUNGS, } from '../sim/deals.js';
import { applyOrder, buildEdithPressures } from '../sim/step.js';
/** Deterministically pick the highest-leverage pressure from Edith Cowan's 5 legal options. */
export function pickEdithDoctrineMove(state, options = state.pendingPressures.length ? state.pendingPressures : buildEdithPressures(state), source = 'Edith Cowan · Teacher Doctrine') {
    const sorted = [...options].sort((a, b) => b.score - a.score || a.letter.localeCompare(b.letter));
    const best = sorted[0];
    return {
        letter: best.letter,
        option: best,
        dispatch: best.dispatch,
        source,
    };
}
/** Convert an EdithDecision into a deterministic WorldState order. */
export function edithDecisionToOrder(d) {
    return {
        c: 'edith_turn',
        letter: d.letter,
        kind: d.option.kind,
        targetCc: d.option.targetCc,
        dispatch: d.dispatch,
        source: d.source,
    };
}
/**
 * Prudent Australian strategist: declines US poisoned chalices, builds clean firm energy,
 * closes equipment/fab/packaging/subsea/research accords, commissions energy-backed sovereign DCs,
 * enacts the Provenance Act, and trains Rungs 1-3 onshore.
 */
export const prudentAustraliaBrain = (state) => {
    const { au } = state;
    // 1. Always decline US poisoned chalice offers
    if (state.pendingOffer) {
        return { c: 'reject_offer', offerId: state.pendingOffer.id };
    }
    if (state.actionsLeft <= 0) {
        return { c: 'end_round' };
    }
    // 2. Pass Provenance Act early to protect consent integrity
    if (!au.provenanceActPassed && au.budgetB >= 1.0 && au.diplomacy >= 2) {
        return { c: 'governance', policy: 'provenance_act' };
    }
    // 2b. Renegotiate key existing Australian treaties (Quad Tech, CPTPP Ch.14, SADEA, US-AU Minerals)
    for (const tid of ['quad_tech', 'sadea_sg', 'cptpp_ch14', 'rcep_ch12', 'apec_ai_2026']) {
        if (!canRenegotiateTreaty(au, tid)) {
            const useful = (tid === 'quad_tech' && au.supplyLinks.equipment < 1) ||
                (tid === 'sadea_sg' && au.supplyLinks.subsea < 1) ||
                (tid === 'rcep_ch12' && au.supplyLinks.fabs < 1) ||
                (tid === 'cptpp_ch14' && au.usDependency > 20) ||
                (tid === 'apec_ai_2026' && au.corpus < 16);
            if (useful)
                return { c: 'renegotiate', treaty: tid };
        }
    }
    // 3. Train available model rungs as soon as compute & corpus allow
    for (const rung of MODEL_RUNGS) {
        if (rung.id === 'rung4_first_nations')
            continue;
        if (!canTrainModel(au, rung.id)) {
            return { c: 'model', rung: rung.id };
        }
    }
    // 4. Commission sovereign DCs whenever energy-backed & supply-linked
    if (au.sovereignGw < 1.05) {
        for (const dc of DATACENTRE_SPECS) {
            if (!canBuildDataCentre(au, dc.id)) {
                return { c: 'datacentre', dc: dc.id };
            }
        }
    }
    // 5. Close missing silicon & research links abroad
    const desiredDeals = [
        ['minerals_equipment', ['nl', 'jp', 'de']],
        ['minerals_fabs', ['tw', 'kr', 'fr']],
        ['packaging_subsea', ['sg', 'my', 'ca', 'cl']],
        ['open_research', ['fr', 'jp', 'gb', 'in', 'za', 'nz']],
    ];
    for (const [deal, targets] of desiredDeals) {
        const need = (deal === 'minerals_equipment' && au.supplyLinks.equipment < 1) ||
            (deal === 'minerals_fabs' && au.supplyLinks.fabs < 2) ||
            (deal === 'packaging_subsea' && au.supplyLinks.subsea < 2) ||
            (deal === 'open_research' && (au.supplyLinks.research < 2 || au.corpus < 16));
        if (!need)
            continue;
        for (const cc of targets) {
            if (!canSignDeal(au, state.countries[cc], deal)) {
                return { c: 'deal', cc, deal };
            }
        }
    }
    // 6. Build domestic firm clean energy until >= 78% clean grid & >= 1.35 GW clean capacity
    if (au.cleanGridPct < 78 || au.cleanCapacityGw < 1.35) {
        for (const proj of ENERGY_PROJECTS) {
            if (!canBuildEnergy(au, proj.id)) {
                return { c: 'energy', project: proj.id };
            }
        }
    }
    // 7. Run a consented corpus drive if corpus is the bottleneck for Rung 3
    if (au.corpus < 16 && au.budgetB >= 1.0) {
        return { c: 'governance', policy: 'corpus_drive' };
    }
    // 8. Export minerals for treasury if budget is tight
    if (au.budgetB < 4.0) {
        for (const cc of ['jp', 'kr', 'gb', 'in', 'us']) {
            if (!canSignDeal(au, state.countries[cc], 'minerals_export')) {
                return { c: 'deal', cc, deal: 'minerals_export' };
            }
        }
    }
    // 9. Extra open-research deals to push US dependency <= 20%
    if (au.usDependency > 20) {
        for (const cc of ['jp', 'gb', 'in', 'za', 'nz', 'nl', 'de', 'sg', 'ca', 'br']) {
            if (!canSignDeal(au, state.countries[cc], 'open_research')) {
                return { c: 'deal', cc, deal: 'open_research' };
            }
        }
    }
    return { c: 'end_round' };
};
/**
 * Naive "rent everything from US hyperscalers" bot: accepts every US poisoned chalice offer
 * and skips sovereign energy/compute investments. Should lose to Digital Vassalage.
 */
export const naiveUsRentBrain = (state) => {
    if (state.pendingOffer) {
        return { c: 'accept_offer', offerId: state.pendingOffer.id };
    }
    return { c: 'end_round' };
};
/** Run a complete headless campaign between an Australian brain and Edith Cowan's Doctrine. */
export function runHeadlessCampaign(state, brain, maxSteps = 400) {
    let steps = 0;
    while (!state.outcome && steps < maxSteps) {
        steps += 1;
        if (state.awaitingEdith) {
            const decision = pickEdithDoctrineMove(state);
            const res = applyOrder(state, edithDecisionToOrder(decision), 1.5);
            if (!res.ok)
                throw new Error(`Edith doctrine failed: ${res.error}`);
        }
        else {
            const order = brain(state);
            const res = applyOrder(state, order, 1.5);
            if (!res.ok) {
                // Fallback to ending round if brain proposed an illegal action
                const fallback = applyOrder(state, { c: 'end_round' }, 1.0);
                if (!fallback.ok)
                    throw new Error(`Brain stuck: ${res.error}`);
            }
        }
    }
    return state;
}
