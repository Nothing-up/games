/**
 * Pure deterministic simulation reducer for Masaq's Reach — Sovereign Australia.
 * Driven by makeRng(seed) and discrete Order records so every play replays identically offline.
 */
import { makeRng } from '../../engine/rng.js';
import { hydrateBoard, MAX_ROUNDS } from './board.js';
import { canBuildDataCentre, canBuildEnergy, canRenegotiateTreaty, canSignDeal, canTrainModel, DC_BY_ID, DEAL_SPECS, ENERGY_BY_ID, RUNG_BY_ID, TREATY_BY_ID, unallocatedCleanGw, } from './deals.js';
import { ENGINE_VERSION, } from './types.js';
import { AU_FUNDED_PIPELINE } from './auPipeline.js';
import { computeBaselineTflopsPerW } from './auDatacentres.js';
import { evaluateNegotiation, NEGOTIATION_GETS, NEGOTIATION_GIVES } from './auTradeAgreements.js';
import { canClaimGovGrant, GOV_PROGRAM_BY_ID } from './govFunding.js';
import { scenarioById } from './scenarios.js';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round2 = (v) => Math.round(v * 100) / 100;
export const MAX_ACTIONS_PER_ROUND = 3;
/** Official Australian Treasury context (FY2025–26 / FY2026–27 Commonwealth Budget & sovereign funds). */
export const AUS_TREASURY = {
    annualReceiptsB: 715,
    annualPaymentsB: 755,
    gdpTrillion: 2.8,
    nrfEnvelopeB: 15.0,
    rewiringNationB: 20.0,
    fmiaTenYearB: 22.7,
    superPoolTrillion: 4.1,
    openingDeployableB: 15.0,
    roundlyAppropriationB: 2.2,
    note: 'FY26–27 Treasury: A$715B receipts / A$755B payments; deployable sovereign envelope drawn from NRF (A$15B), Rewiring the Nation (A$20B), FMIA (A$22.7B/10yr) & super co-investment.',
};
export function initialAustraliaState() {
    return {
        budgetB: AUS_TREASURY.openingDeployableB,
        minerals: 18,
        corpus: 6,
        cleanCapacityGw: 0.05,
        allocatedCleanGw: 0.05,
        cleanGridPct: 38,
        coalGridPct: 43,
        gridStability: 72,
        sovereignGw: 0.05,
        rentedUsGw: 1.55,
        usDependency: 85,
        consentIntegrity: 84,
        diplomacy: 8,
        supplyLinks: { equipment: 0, fabs: 0, packaging: 0, research: 0, subsea: 0 },
        energyBuilt: [],
        datacentresBuilt: [],
        modelsTrained: [],
        treatiesRenegotiated: [],
        constructionQueue: [],
        pipelineDelivered: [],
        provenanceActPassed: false,
        custodianProtocolRatified: false,
        superCoInvestUnlocked: false,
        scope2MandatePassed: false,
        tflopsPerW: computeBaselineTflopsPerW(),
        efficiencyFrameworkPassed: false,
        govGrantsWon: [],
        coalition: {
            investorsRecruited: [],
            nrfMatched: false,
            datacentresRecruited: [],
            universitiesRecruited: [],
            cohortLaunched: false,
        },
    };
}
export function createWorld(seed = 1, snapshot, scenario = 'campaign') {
    const { countries, countryOrder, calendar } = hydrateBoard(snapshot);
    const au = initialAustraliaState();
    const tally = {
        dealsSigned: 0,
        treatiesRenegotiated: 0,
        energyProjects: 0,
        datacentresBuilt: 0,
        modelsTrained: 0,
        offersAccepted: 0,
        offersRejected: 0,
        peakSovereignGw: au.sovereignGw,
        minUsDependency: au.usDependency,
        finalCleanPct: au.cleanGridPct,
        finalConsentPct: au.consentIntegrity,
        roundsPlayed: 1,
    };
    const state = {
        version: ENGINE_VERSION,
        scenario,
        seed: (seed | 0) || 1,
        round: 1,
        maxRounds: MAX_ROUNDS,
        actionsLeft: MAX_ACTIONS_PER_ROUND,
        maxActionsPerRound: MAX_ACTIONS_PER_ROUND,
        awaitingEdith: false,
        pendingOffer: null,
        pendingPressures: [],
        sufficiencyStreak: 0,
        au,
        countries,
        countryOrder,
        calendar,
        dispatches: [
            {
                round: 1,
                who: 'edith',
                title: 'Opening Dispatch · Canberra Briefing',
                text: 'Australia holds 1.6 GW of nominal data-centre power, but ~85% is US hyperscaler capacity while our national facility has 120 GPUs against 3× demand. Build firm clean power, close the missing silicon links abroad, and train practical Australian models before the 2027 quotas close.',
                badge: 'Edith Cowan',
            },
        ],
        log: [],
        seq: 0,
        elapsedSec: 0,
        outcome: null,
        tally,
        activeShocks: [],
        tradeArcs: [],
    };
    const spec = scenarioById(scenario);
    if (spec) {
        spec.setup(state);
        state.dispatches = [
            {
                round: 1,
                who: 'edith',
                title: spec.title,
                text: spec.openingDispatch,
                badge: 'Edith Cowan · Coach',
            },
        ];
        state.tally.peakSovereignGw = state.au.sovereignGw;
        state.tally.minUsDependency = state.au.usDependency;
        state.tally.finalCleanPct = state.au.cleanGridPct;
        state.tally.finalConsentPct = state.au.consentIntegrity;
    }
    return state;
}
/** Check whether Australia currently satisfies all four Sovereign Sufficiency pillars. */
export function meetsSovereignSufficiency(au) {
    const hasCoreRungs = au.modelsTrained.includes('rung1_ned_kelly') &&
        au.modelsTrained.includes('rung2_edith_cowan') &&
        au.modelsTrained.includes('rung3_working_fleet');
    return (au.sovereignGw >= 1.0 - 1e-6 &&
        au.cleanGridPct >= 75 &&
        unallocatedCleanGw(au) >= -1e-6 &&
        hasCoreRungs &&
        au.consentIntegrity >= 80 &&
        au.usDependency <= 20);
}
export function checkOutcome(state) {
    if (state.outcome)
        return state.outcome;
    const { au } = state;
    if (au.usDependency >= 100) {
        const isTrain1 = state.scenario === 'train_megawatts';
        return {
            result: 'lose',
            reason: 'digital_vassalage',
            round: state.round,
            summary: isTrain1
                ? 'Branch A Outcome — Digital Vassalage: Eastern Creek & Truganina hyperscalers locked up Kemps Creek & Sydenham substations, Eraring coal stayed online, and US Dependency hit 100%. Rewind to test Branch B (Local AU Operators).'
                : 'Digital Vassalage: US hyperscaler dependency hit 100%, folding domestic labs into rented API wrappers.',
        };
    }
    if (au.gridStability <= 0) {
        return {
            result: 'lose',
            reason: 'grid_blackout',
            round: state.round,
            summary: 'Grid Blackout: Unbacked data-centre draw collapsed grid stability and stranded sovereign racks.',
        };
    }
    const training = scenarioById(state.scenario);
    if (training) {
        if (training.checkWin(state)) {
            return {
                result: 'win',
                reason: 'sovereign_sufficiency',
                round: state.round,
                summary: `${training.title} complete! ${training.takeaway}`,
            };
        }
        if (state.round > state.maxRounds) {
            return {
                result: 'lose',
                reason: 'calendar_expired',
                round: state.maxRounds,
                summary: `${training.title} timed out after ${state.maxRounds} rounds. Review Edith Cowan’s checklist and try again.`,
            };
        }
        return null;
    }
    if (meetsSovereignSufficiency(au)) {
        return {
            result: 'win',
            reason: 'sovereign_sufficiency',
            round: state.round,
            summary: `Sovereign Sufficiency achieved in Round ${state.round}: ${au.sovereignGw.toFixed(2)} GW clean-backed sovereign compute, Rungs 1–3 onshore, US dependency down to ${au.usDependency}%.`,
        };
    }
    if (state.round > state.maxRounds) {
        return {
            result: 'lose',
            reason: 'calendar_expired',
            round: state.maxRounds,
            summary: `Calendar Expired: End of 2027 arrived with ${au.sovereignGw.toFixed(2)} GW sovereign compute and ${au.usDependency}% US dependency.`,
        };
    }
    return null;
}
function updateTally(state) {
    const { au, tally } = state;
    tally.peakSovereignGw = Math.max(tally.peakSovereignGw, round2(au.sovereignGw));
    tally.minUsDependency = Math.min(tally.minUsDependency, au.usDependency);
    tally.finalCleanPct = au.cleanGridPct;
    tally.finalConsentPct = au.consentIntegrity;
    tally.roundsPlayed = Math.min(state.round, state.maxRounds);
}
function recordOrder(state, order, dtSec = 2.0) {
    state.seq += 1;
    state.elapsedSec = Number((state.elapsedSec + Math.max(0.1, dtSec)).toFixed(1));
    state.log.push({ r: state.round, seq: state.seq, t: state.elapsedSec, order });
}
function buildPoisonedOffer(state) {
    const rng = makeRng(state.seed * 7919 + state.round * 131 + 17);
    const cptppFixed = state.au.treatiesRenegotiated.includes('cptpp_ch14');
    const templates = [
        {
            title: 'Sydney Hyperscaler "Sovereign Region" Fast-Track',
            sponsor: 'Amazon Web Services (AWS)',
            envoyKey: 'aws',
            envoyName: 'AWS Infrastructure Envoy',
            envoyRole: 'Western Sydney · Eastern Creek Region',
            dialogue: '“Sign the charter today and we’ll put half a gigawatt in Western Sydney with A$3.5B of our own capital. Just give us priority access at Kemps Creek Substation.”',
            usCompanies: 'Amazon Web Services (AWS Sydney/Melbourne), Microsoft Azure, Google Cloud — subject to the US CLOUD Act.',
            localAlternatives: 'NEXTDC, CDC Data Centres (CSC super-backed), Firmus Technologies, NCI Australia (Canberra), Pawsey (Perth).',
            treatyCheck: cptppFixed
                ? 'CPTPP Ch.14 is renegotiated: Canberra CAN mandate Australian ownership & clean-grid priority under FIRB/SOCI Act.'
                : 'Canberra CAN decline under FIRB & SOCI Act, but un-renegotiated CPTPP Ch.14 limits local mandates and the US CLOUD Act keeps parent jurisdiction in Washington.',
            headlineGw: 0.5,
            budgetBonus: 3.5,
            usDependencySpike: 18,
            gridDrainGw: 0.25,
            consentPenalty: 8,
            pitch: '+0.50 GW headline capacity in Western Sydney & +A$3.5B foreign capex.',
            hiddenCatch: 'Drains 0.25 GW NSW clean grid away from Australian operators, spikes US Dep +18%, keys under US jurisdiction.',
        },
        {
            title: 'Canberra "Trusted API" Federal Bundle',
            sponsor: 'OpenAI / US Frontier Labs',
            envoyKey: 'frontier',
            envoyName: 'Frontier Lab Policy Envoy',
            envoyRole: 'OpenAI / Anthropic · Federal API Proposal',
            dialogue: '“We can put our frontier API in every Australian ministry and school next week, plus A$4.0B in compute credits. All we ask is a practical copyright training exception.”',
            usCompanies: 'OpenAI, Anthropic, Microsoft Azure OpenAI — closed US frontier APIs on US-controlled weights.',
            localAlternatives: 'Maincode (Matilda), Sovereign Australia AI (Australis), Southern Cross AI (JoeyLLM), CSIRO Data61, Nothing Up (Ned Kelly / Edith Cowan).',
            treatyCheck: 'Australia is NOT required to accept under AUKUS or Five Eyes. Accepting pressures Canberra to reverse its Oct 2025 copyright consent refusal.',
            headlineGw: 0.4,
            budgetBonus: 4.0,
            usDependencySpike: 20,
            gridDrainGw: 0.15,
            consentPenalty: 14,
            pitch: 'Instant frontier API credits for Australian agencies & schools plus A$4.0B co-investment.',
            hiddenCatch: 'Erodes Oct 2025 copyright consent (-14%) and spikes US Dep +20%, starving local Australian labs.',
        },
        {
            title: 'Melbourne Hyperscaler Mega-Campus',
            sponsor: 'Microsoft Azure · Victoria Expansion',
            envoyKey: 'azure',
            envoyName: 'Microsoft Azure Cloud Envoy',
            envoyRole: 'Melbourne West · Truganina Mega-Campus',
            dialogue: '“Why wait years for local buildouts when we can land 0.60 GW of priority NVIDIA racks in Truganina next quarter? Give us the Sydenham grid allocation and Victoria leads the region.”',
            usCompanies: 'Microsoft Azure, AWS, Google Cloud — priority NVIDIA rack allocation routed through US parent balance sheets.',
            localAlternatives: 'NEXTDC (Melbourne M3/M4), Firmus Technologies (Tasmania/VIC clean AI factories), CDC Data Centres, ResetData.',
            treatyCheck: cptppFixed
                ? 'With CPTPP Ch.14 renegotiated, Victoria & Canberra can reserve clean NEM megawatts for Australian-owned clusters.'
                : 'Allowed under current law, but without a CPTPP Ch.14 carve-out foreign clouds claim Victorian wind/solar firming ahead of domestic labs.',
            headlineGw: 0.6,
            budgetBonus: 3.0,
            usDependencySpike: 19,
            gridDrainGw: 0.30,
            consentPenalty: 6,
            pitch: '+0.60 GW hyperscaler racks in Victoria with rapid GPU delivery.',
            hiddenCatch: 'Claims 0.30 GW domestic grid stability for foreign GPUs and spikes US Dep +19%.',
        },
    ];
    const pick = rng.pick(templates);
    return {
        id: `offer-r${state.round}-${state.seq + 1}`,
        round: state.round,
        ...pick,
    };
}
/** Generate Edith Cowan's 5 contextual world-turn pressures ([A]-[E]) from the current world state. */
export function buildEdithPressures(state) {
    const { au, round } = state;
    const rng = makeRng(state.seed * 104729 + round * 997);
    const ev = state.calendar[Math.min(round - 1, state.calendar.length - 1)];
    // Choose realistic targets based on Australia's current deals or chokepoints
    const signedFab = state.tradeArcs.find((a) => a.deal === 'minerals_fabs')?.to || 'tw';
    const signedSubsea = state.tradeArcs.find((a) => a.deal === 'packaging_subsea')?.to || 'sg';
    const options = [
        {
            letter: 'A',
            kind: 'us_hyperscaler_trap',
            targetCc: 'us',
            title: 'Offer US Hyperscaler "Sovereign Region" Subsidy',
            summary: 'Tempt Canberra with instant +0.5 GW rented capacity that drains the clean grid and spikes US dependency.',
            dispatch: `At ${ev.title}, US hyperscalers tabled a zero-capex "sovereign region" fast-track. Free racks on Australian soil still run on Washington’s keys and drink your clean megawatts — test whether Canberra can say no.`,
            score: (state.pendingOffer ? 2 : 8) + (au.budgetB < 5 ? 4 : 0) + (au.sovereignGw < 0.5 ? 2 : 0) + rng.range(0, 2),
        },
        {
            letter: 'B',
            kind: 'export_quota_squeeze',
            targetCc: 'us',
            title: 'Tighten Tier-2 GPU Export Quota',
            summary: 'Washington tightens accelerator licensing: +4% US dependency drift and -A$1.5B compliance friction.',
            dispatch: `Export-control licensing tightened after ${ev.title}. When you rent frontier compute instead of closing equipment and fab accords, every regulatory turn raises the price of standing still.`,
            score: 6 + (au.supplyLinks.equipment === 0 ? 3 : 0) + (au.usDependency > 50 ? 2 : 0) + rng.range(0, 2),
        },
        {
            letter: 'C',
            kind: 'fab_outbid',
            targetCc: signedFab,
            title: `Outbid ${state.countries[signedFab]?.name || 'Taiwan'} Fab Allocation`,
            summary: 'A $40B frontier round crowds wafer & HBM queues: -2 minerals leverage and +3% US dependency.',
            dispatch: `A $40B frontier capital round just bid up ${state.countries[signedFab]?.name || 'Taiwan'} packaging and HBM slots. Diversifying across Korea, Japan, and France is the only hedge against a single fab chokepoint.`,
            score: 5 + (au.supplyLinks.fabs >= 1 ? 3 : 1) + rng.range(0, 2),
        },
        {
            letter: 'D',
            kind: 'copyright_lobby',
            targetCc: 'au',
            title: 'Lobby Canberra for Unconsented Training Exception',
            summary: 'Foreign lab lobbyists press to reverse Oct 2025 copyright consent: -6% consent integrity (halved if Provenance Act passed).',
            dispatch: `Industry lobbyists returned to Canberra demanding an unconsented text-and-data-mining carve-out. Australia refused that shortcut in October 2025 — passing the Provenance Act locks that boundary in law.`,
            score: 5 + (!au.provenanceActPassed ? 4 : -2) + (au.consentIntegrity > 82 ? 1 : 0) + rng.range(0, 2),
        },
        {
            letter: 'E',
            kind: 'subsea_disruption',
            targetCc: signedSubsea,
            title: `Disrupt ${state.countries[signedSubsea]?.name || 'Singapore'}–Perth Subsea Corridor`,
            summary: 'Strait shipping & cable squeeze: -6 grid/network stability and -1 diplomacy unless redundant cables exist.',
            dispatch: `Cable maintenance and maritime delays hit the ${state.countries[signedSubsea]?.name || 'Singapore'} corridor. A sovereign island continent cannot stake its compute traffic on a single subsea trunk.`,
            score: 4 + (au.supplyLinks.subsea < 2 ? 3 : -1) + (au.gridStability < 55 ? 2 : 0) + rng.range(0, 2),
        },
    ];
    // On summit rounds (G7, G20, AUKUS, APEC), swap E to summit conformity if subsea already diversified
    if (['G7', 'G20', 'AUKUS', 'APEC'].includes(ev.grouping) && round % 2 === 1) {
        options[4] = {
            letter: 'E',
            kind: 'summit_conformity',
            targetCc: 'us',
            title: `${ev.grouping} Alignment Ultimatum`,
            summary: `Summit pressure to pick alliance conformity over RCEP/ASEAN trade: -2 diplomacy and +3% US dependency.`,
            dispatch: `At ${ev.title}, counterparties pressed Australia to align cloud procurement exclusively with US providers. Sitting at eight diplomatic tables only helps if Canberra uses them to keep options open.`,
            score: 7 + (au.diplomacy > 4 ? 2 : 0) + rng.range(0, 2),
        };
    }
    return options;
}
/**
 * Apply a single discrete Order to WorldState (mutates state deterministically).
 */
export function applyOrder(state, order, dtSec = 2.0) {
    if (state.outcome)
        return { ok: false, error: 'Game has already ended.' };
    // Edith's world turn can only be applied when awaitingEdith is true
    if (order.c === 'edith_turn') {
        if (!state.awaitingEdith)
            return { ok: false, error: 'Not currently awaiting Edith Cowan turn.' };
        recordOrder(state, order, dtSec);
        applyEdithPressureEffect(state, order.kind, order.targetCc, order.dispatch, order.source);
        advanceToNextRound(state);
        updateTally(state);
        state.outcome = checkOutcome(state);
        return { ok: true };
    }
    if (state.awaitingEdith) {
        return { ok: false, error: 'Waiting for Edith Cowan to resolve the world turn.' };
    }
    // Pending US Poisoned Chalice offer must be answered (accept/reject) before other actions or ending round
    if (order.c === 'accept_offer' || order.c === 'reject_offer') {
        if (!state.pendingOffer || state.pendingOffer.id !== order.offerId) {
            return { ok: false, error: 'No matching US hyperscaler offer is active.' };
        }
        const offer = state.pendingOffer;
        state.pendingOffer = null;
        recordOrder(state, order, dtSec);
        if (order.c === 'accept_offer') {
            state.au.rentedUsGw = round2(state.au.rentedUsGw + offer.headlineGw);
            state.au.budgetB = round2(state.au.budgetB + offer.budgetBonus);
            // In Training 1, cap US dependency at 98% on immediate accept so the player sees the red map & suburbs first!
            const capDep = state.scenario === 'train_megawatts' ? 98 : 100;
            state.au.usDependency = clamp(state.au.usDependency + offer.usDependencySpike, 0, capDep);
            state.au.allocatedCleanGw = round2(state.au.allocatedCleanGw + offer.gridDrainGw);
            state.au.consentIntegrity = clamp(state.au.consentIntegrity - offer.consentPenalty, 0, 100);
            if (unallocatedCleanGw(state.au) < 0) {
                // Foreign hyperscaler racks drawing unbacked power destabilize the grid
                state.au.gridStability = clamp(state.au.gridStability - 22, 0, 100);
            }
            else {
                state.au.gridStability = clamp(state.au.gridStability - 8, 0, 100);
            }
            state.tally.offersAccepted += 1;
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: `Accepted: ${offer.title}`,
                text: `Headline capacity rose +${offer.headlineGw.toFixed(2)} GW, but US Dependency spiked +${offer.usDependencySpike}% and foreign racks claimed ${offer.gridDrainGw.toFixed(2)} GW of clean grid headroom.`,
            });
        }
        else {
            state.au.diplomacy += 1;
            state.au.consentIntegrity = clamp(state.au.consentIntegrity + 2, 0, 100);
            state.au.usDependency = clamp(state.au.usDependency - 2, 0, 100);
            state.tally.offersRejected += 1;
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: `Declined: ${offer.title}`,
                text: `Canberra declined the foreign lock-in subsidy, preserving clean grid headroom and consent integrity (+2%).`,
            });
        }
        updateTally(state);
        state.outcome = checkOutcome(state);
        return { ok: true };
    }
    if (state.pendingOffer) {
        return { ok: false, error: 'Answer the active US Hyperscaler offer first (Accept or Decline).' };
    }
    if (order.c === 'end_round') {
        recordOrder(state, order, dtSec);
        state.awaitingEdith = true;
        state.pendingPressures = buildEdithPressures(state);
        updateTally(state);
        state.outcome = checkOutcome(state);
        return { ok: true };
    }
    if (state.actionsLeft <= 0) {
        return { ok: false, error: 'No actions remaining this round. End the round to face Edith Cowan.' };
    }
    const { au } = state;
    if (order.c === 'deal') {
        const country = state.countries[order.cc];
        const err = canSignDeal(au, country, order.deal);
        if (err)
            return { ok: false, error: err };
        const spec = DEAL_SPECS[order.deal];
        const sharedTable = country.blocs.some((b) => ['APEC', 'Commonwealth', 'G20', 'CPTPP', 'RCEP', 'Five Eyes', 'AUKUS', 'The Quad'].includes(b));
        const dipCost = Math.max(0, spec.diplomacyCost - (sharedTable && spec.diplomacyCost > 1 ? 1 : 0));
        au.minerals -= spec.mineralsCost;
        au.budgetB = round2(au.budgetB - spec.budgetCost + spec.budgetGain);
        au.diplomacy -= dipCost;
        au.corpus += spec.corpusGain;
        au.consentIntegrity = clamp(au.consentIntegrity + spec.consentGain, 0, 100);
        au.usDependency = clamp(au.usDependency - spec.usDependencyDrop, 0, 100);
        for (const link of spec.grantsLinks) {
            au.supplyLinks[link] += 1;
        }
        const effGain = order.deal === 'minerals_fabs'
            ? 0.5
            : order.deal === 'open_research'
                ? 0.35
                : order.deal === 'minerals_equipment'
                    ? 0.25
                    : order.deal === 'packaging_subsea'
                        ? 0.2
                        : 0;
        if (effGain > 0) {
            au.tflopsPerW = round2(au.tflopsPerW + effGain);
        }
        country.dealSigned = order.deal;
        country.relation = clamp(country.relation + 12, -100, 100);
        state.tradeArcs.push({ to: country.cc, deal: order.deal, round: state.round });
        state.tally.dealsSigned += 1;
        state.actionsLeft -= 1;
        recordOrder(state, order, dtSec);
        state.dispatches.unshift({
            round: state.round,
            who: 'canberra',
            title: `${spec.short} Accord with ${country.name}`,
            text: `${spec.summary} ${sharedTable ? '(Shared diplomatic table reduced diplomatic cost.)' : ''}`.trim(),
        });
    }
    else if (order.c === 'negotiate') {
        const country = state.countries[order.cc];
        const ev = evaluateNegotiation(au, country, order.give, order.get, order.tier);
        if (!ev.ok)
            return { ok: false, error: ev.error || 'Negotiation terms rejected.' };
        const giveSpec = NEGOTIATION_GIVES[order.give];
        const getSpec = NEGOTIATION_GETS[order.get];
        au.minerals -= ev.mineralsCost;
        au.budgetB = round2(au.budgetB - ev.budgetCost + ev.budgetGain);
        au.corpus = Math.max(0, au.corpus - ev.corpusCost + ev.corpusGain);
        au.diplomacy = Math.max(0, au.diplomacy - ev.diplomacyCost + ev.diplomacyGain);
        au.consentIntegrity = clamp(au.consentIntegrity + ev.consentGain, 0, 100);
        au.usDependency = clamp(au.usDependency - ev.usDepDrop, 0, 100);
        au.gridStability = clamp(au.gridStability + ev.stabilityGain, 0, 100);
        if (ev.tflopsGain > 0) {
            au.tflopsPerW = round2(au.tflopsPerW + ev.tflopsGain);
        }
        for (const link of ev.grantsLinks) {
            au.supplyLinks[link] += 1;
        }
        const arcDeal = ev.grantsLinks.includes('equipment')
            ? 'minerals_equipment'
            : ev.grantsLinks.includes('fabs')
                ? 'minerals_fabs'
                : ev.grantsLinks.includes('packaging') || ev.grantsLinks.includes('subsea')
                    ? 'packaging_subsea'
                    : ev.grantsLinks.includes('research')
                        ? 'open_research'
                        : 'minerals_export';
        country.dealSigned = arcDeal;
        country.relation = clamp(country.relation + ev.relationGain, -100, 100);
        state.tradeArcs.push({ to: country.cc, deal: arcDeal, round: state.round });
        state.tally.dealsSigned += 1;
        state.actionsLeft -= 1;
        recordOrder(state, order, dtSec);
        state.dispatches.unshift({
            round: state.round,
            who: 'canberra',
            title: `Trade Accord · ${country.name} (${giveSpec.short} → ${getSpec.short})`,
            text: `${ev.summary} ${getSpec.note}${ev.sharedTable ? ' (Shared diplomatic table cut diplomatic friction.)' : ''}`,
        });
    }
    else if (order.c === 'renegotiate') {
        const deltas = {
            mineralsDelta: order.mineralsDelta ?? 0,
            budgetDelta: order.budgetDelta ?? 0,
            diplomacyDelta: order.diplomacyDelta ?? 0,
        };
        const err = canRenegotiateTreaty(au, order.treaty, deltas);
        if (err)
            return { ok: false, error: err };
        const spec = TREATY_BY_ID[order.treaty];
        const budgetCost = Math.max(0, round2(spec.budgetCost + deltas.budgetDelta));
        const budgetGain = Math.max(0, round2(spec.budgetGain + (order.budgetGainDelta ?? 0)));
        const mineralsCost = Math.max(0, spec.mineralsCost + deltas.mineralsDelta);
        const diplomacyCost = Math.max(0, spec.diplomacyCost + deltas.diplomacyDelta);
        const usDepDrop = spec.usDependencyDrop + (order.bonusUsDepDrop ?? 0);
        au.budgetB = round2(au.budgetB - budgetCost + budgetGain);
        au.minerals -= mineralsCost;
        au.diplomacy -= diplomacyCost;
        au.corpus = Math.max(0, au.corpus + spec.corpusGain + (order.corpusDelta ?? 0));
        au.consentIntegrity = clamp(au.consentIntegrity + spec.consentGain + (order.consentDelta ?? 0), 0, 100);
        au.usDependency = clamp(au.usDependency - usDepDrop, 0, 100);
        for (const link of spec.grantsLinks) {
            au.supplyLinks[link] += 1;
        }
        const baseTflops = spec.grantsLinks.some((l) => l === 'fabs' || l === 'equipment' || l === 'research') ? 0.25 : 0;
        const totalTflops = round2(baseTflops + (order.tflopsDelta ?? 0));
        if (totalTflops > 0) {
            au.tflopsPerW = round2(au.tflopsPerW + totalTflops);
        }
        au.treatiesRenegotiated.push(spec.id);
        // Light up a trade arc to the lead partner if not already drawn
        const leadCc = spec.partners[0];
        if (leadCc && !state.tradeArcs.some((a) => a.to === leadCc)) {
            const arcDeal = spec.grantsLinks.includes('equipment')
                ? 'minerals_equipment'
                : spec.grantsLinks.includes('fabs')
                    ? 'minerals_fabs'
                    : spec.grantsLinks.includes('subsea')
                        ? 'packaging_subsea'
                        : 'open_research';
            state.tradeArcs.push({ to: leadCc, deal: arcDeal, round: state.round });
        }
        state.tally.treatiesRenegotiated += 1;
        state.actionsLeft -= 1;
        recordOrder(state, order, dtSec);
        state.dispatches.unshift({
            round: state.round,
            who: 'canberra',
            title: `Renegotiated: ${spec.name}`,
            text: spec.renegotiatedTerms,
        });
    }
    else if (order.c === 'haggle_collapse') {
        const spec = TREATY_BY_ID[order.treaty];
        if (!spec)
            return { ok: false, error: 'Unknown treaty.' };
        au.diplomacy = Math.max(0, au.diplomacy - 1);
        const leadCc = spec.partners[0];
        if (leadCc && state.countries[leadCc]) {
            state.countries[leadCc].relation = clamp(state.countries[leadCc].relation - 10, -100, 100);
        }
        state.actionsLeft -= 1;
        recordOrder(state, order, dtSec);
        state.dispatches.unshift({
            round: state.round,
            who: 'canberra',
            title: `Talks Collapsed: ${spec.short} (Status Quo Prevails)`,
            text: `${order.reason} No treaty upgrade was signed (-1 Diplomacy, bilateral relation cooled).`,
        });
    }
    else if (order.c === 'energy') {
        const err = canBuildEnergy(au, order.project);
        if (err)
            return { ok: false, error: err };
        const spec = ENERGY_BY_ID[order.project];
        au.budgetB = round2(au.budgetB - spec.budgetCost);
        au.minerals -= spec.mineralsCost;
        state.actionsLeft -= 1;
        recordOrder(state, order, dtSec);
        if (state.scenario === 'train_megawatts' && spec.buildYears > 0) {
            au.constructionQueue.push({
                kind: 'energy',
                id: spec.id,
                name: spec.name,
                roundsLeft: spec.buildYears,
                totalRounds: spec.buildYears,
            });
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: `Contracted PPA: ${spec.name}`,
                text: `Under construction (${spec.buildYears} yr lead time) — will add +${spec.cleanGw.toFixed(2)} GW firm clean power once connected.`,
            });
        }
        else {
            completeEnergyProject(state, spec.id);
        }
    }
    else if (order.c === 'datacentre') {
        const err = canBuildDataCentre(au, order.dc);
        if (err)
            return { ok: false, error: err };
        const spec = DC_BY_ID[order.dc];
        au.budgetB = round2(au.budgetB - spec.budgetCost);
        au.minerals -= spec.mineralsCost;
        au.allocatedCleanGw = round2(au.allocatedCleanGw + spec.cleanGwRequired);
        state.actionsLeft -= 1;
        recordOrder(state, order, dtSec);
        if (state.scenario === 'train_megawatts' && spec.buildYears > 0) {
            au.constructionQueue.push({
                kind: 'datacentre',
                id: spec.id,
                name: spec.name,
                roundsLeft: spec.buildYears,
                totalRounds: spec.buildYears,
            });
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: `Breaking Ground: ${spec.name}`,
                text: `Reserved ${spec.cleanGwRequired.toFixed(2)} GW firm clean power (${spec.buildYears} yr build) — +${spec.sovereignGw.toFixed(2)} GW Australian-owned compute online next year.`,
            });
        }
        else {
            completeDataCentre(state, spec.id);
        }
    }
    else if (order.c === 'model') {
        const err = canTrainModel(au, order.rung);
        if (err)
            return { ok: false, error: err };
        const spec = RUNG_BY_ID[order.rung];
        au.budgetB = round2(au.budgetB - spec.budgetCost);
        au.corpus -= spec.corpusRequired;
        au.usDependency = clamp(au.usDependency - spec.usDependencyDrop, 0, 100);
        if (spec.id === 'rung1_ned_kelly' || spec.id === 'rung2_edith_cowan') {
            au.consentIntegrity = clamp(au.consentIntegrity + 4, 0, 100);
        }
        else if (spec.id === 'rung4_first_nations') {
            au.consentIntegrity = clamp(au.consentIntegrity + 8, 0, 100);
        }
        au.modelsTrained.push(spec.id);
        state.tally.modelsTrained += 1;
        state.actionsLeft -= 1;
        recordOrder(state, order, dtSec);
        state.dispatches.unshift({
            round: state.round,
            who: 'canberra',
            title: `Deployed ${spec.name}`,
            text: `${spec.models} running onshore. US Dependency -${spec.usDependencyDrop}%.`,
        });
    }
    else if (order.c === 'governance') {
        if (order.policy === 'provenance_act') {
            if (au.provenanceActPassed)
                return { ok: false, error: 'High-Risk AI & Provenance Act is already law.' };
            if (au.budgetB < 1.0 || au.diplomacy < 2)
                return { ok: false, error: 'Need A$1.0B and 2 diplomacy.' };
            au.budgetB = round2(au.budgetB - 1.0);
            au.diplomacy -= 2;
            au.provenanceActPassed = true;
            au.consentIntegrity = clamp(au.consentIntegrity + 8, 0, 100);
            au.usDependency = clamp(au.usDependency - 5, 0, 100);
            state.actionsLeft -= 1;
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: 'Enacted High-Risk AI & Provenance Act',
                text: 'Codified Oct 2025 copyright consent and mandatory training provenance (+8% consent integrity, halves foreign copyright lobbying).',
            });
        }
        else if (order.policy === 'custodian_protocol') {
            if (au.custodianProtocolRatified)
                return { ok: false, error: 'First Nations Custodian Protocol already ratified.' };
            if (au.budgetB < 0.5 || au.diplomacy < 1)
                return { ok: false, error: 'Need A$0.5B and 1 diplomacy.' };
            au.budgetB = round2(au.budgetB - 0.5);
            au.diplomacy -= 1;
            au.custodianProtocolRatified = true;
            au.consentIntegrity = clamp(au.consentIntegrity + 8, 0, 100);
            au.corpus += 5;
            state.actionsLeft -= 1;
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: 'Ratified AIATSIS / LDaCA Custodian Protocol',
                text: 'First Nations language archives governed strictly on community terms (+8% consent, +5 corpus, unlocks Rung 4).',
            });
        }
        else if (order.policy === 'corpus_drive') {
            if (au.budgetB < 1.0)
                return { ok: false, error: 'Need A$1.0B for Consented Corpus Drive.' };
            au.budgetB = round2(au.budgetB - 1.0);
            au.corpus += 8;
            au.consentIntegrity = clamp(au.consentIntegrity + 3, 0, 100);
            state.actionsLeft -= 1;
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: 'Consented National Corpus Drive',
                text: 'CSIRO Data61, Trove public-domain archives, and Nothing Up contributors added +8 consented corpus units.',
            });
        }
        else if (order.policy === 'super_co_invest') {
            if (au.superCoInvestUnlocked)
                return { ok: false, error: 'Superannuation Co-Investment Mandate already active.' };
            if (au.diplomacy < 1)
                return { ok: false, error: 'Need 1 diplomacy to convene super funds.' };
            au.diplomacy -= 1;
            au.superCoInvestUnlocked = true;
            au.budgetB = round2(au.budgetB + 7.0);
            state.actionsLeft -= 1;
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: 'Mobilised Superannuation Co-Investment (+A$7.0B)',
                text: 'CSC, AustralianSuper, IFM & HESTA allocated domestic infrastructure capital from Australia’s A$4.1T super pool.',
            });
        }
        else if (order.policy === 'scope2_mandate') {
            if (au.scope2MandatePassed)
                return { ok: false, error: 'Clean-Grid Data Centre Mandate already law.' };
            if (au.diplomacy < 1)
                return { ok: false, error: 'Need 1 diplomacy to pass the Scope 2 Mandate.' };
            au.diplomacy -= 1;
            au.scope2MandatePassed = true;
            au.usDependency = clamp(au.usDependency - 10, 0, 100);
            au.gridStability = clamp(au.gridStability + 6, 0, 100);
            au.tflopsPerW = round2(au.tflopsPerW + 0.25);
            state.actionsLeft -= 1;
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: 'Enacted Scope 2 Clean-Grid Data Centre Mandate',
                text: 'Closed the Safeguard Mechanism Scope 2 loophole: new >50 MW data centres must bring matching firm clean PPAs & report PUE (-10% US Dep, +0.25 TF/W).',
            });
        }
        else if (order.policy === 'efficiency_framework') {
            if (au.efficiencyFrameworkPassed)
                return { ok: false, error: 'Ends of Inventions Efficiency Framework already active.' };
            if (au.budgetB < 0.5 || au.diplomacy < 1)
                return { ok: false, error: 'Need A$0.5B and 1 diplomacy.' };
            au.budgetB = round2(au.budgetB - 0.5);
            au.diplomacy -= 1;
            au.efficiencyFrameworkPassed = true;
            au.tflopsPerW = round2(au.tflopsPerW + 1.4);
            au.usDependency = clamp(au.usDependency - 6, 0, 100);
            au.corpus += 4;
            state.actionsLeft -= 1;
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: 'Adopted Ends of Inventions · Open Efficiency Framework',
                text: 'Released free-for-use, non-resale training schedules & kernel benchmarks aligning AU data centres, AI startups, fine-tuners, and inference providers (+1.40 TF/W, -6% US Dep, +4 corpus).',
            });
        }
    }
    else if (order.c === 'gov_grant') {
        if (!Array.isArray(au.govGrantsWon))
            au.govGrantsWon = [];
        const err = canClaimGovGrant(au, order.program);
        if (err)
            return { ok: false, error: err };
        const prog = GOV_PROGRAM_BY_ID[order.program];
        if (order.score < prog.threshold) {
            return { ok: false, error: `Pitch readiness (${order.score}%) is below ${prog.threshold}% approval threshold.` };
        }
        const awardB = clamp(round2(order.budgetAwardB), prog.baseBudgetB, round2(prog.baseBudgetB + 0.6));
        au.govGrantsWon.push(order.program);
        au.budgetB = round2(au.budgetB + awardB);
        if (prog.bonusUsDepDrop > 0)
            au.usDependency = clamp(au.usDependency - prog.bonusUsDepDrop, 0, 100);
        if (prog.bonusGridStability > 0)
            au.gridStability = clamp(au.gridStability + prog.bonusGridStability, 0, 100);
        if (prog.bonusCorpus > 0)
            au.corpus += prog.bonusCorpus;
        if (prog.bonusTflopsPerW > 0)
            au.tflopsPerW = round2(au.tflopsPerW + prog.bonusTflopsPerW);
        state.actionsLeft -= 1;
        recordOrder(state, order, dtSec);
        const extras = [];
        if (prog.bonusUsDepDrop > 0)
            extras.push(`-${prog.bonusUsDepDrop}% US Dep`);
        if (prog.bonusGridStability > 0)
            extras.push(`+${prog.bonusGridStability}% Stability`);
        if (prog.bonusCorpus > 0)
            extras.push(`+${prog.bonusCorpus} Corpus`);
        if (prog.bonusTflopsPerW > 0)
            extras.push(`+${prog.bonusTflopsPerW.toFixed(2)} TF/W`);
        state.dispatches.unshift({
            round: state.round,
            who: 'canberra',
            title: `Gov AI Funding Approved: ${prog.short} (+A$${awardB.toFixed(1)}B)`,
            text: `${prog.agency} approved Australia’s pitch (${order.score}% readiness) via ${prog.instrument}.${extras.length ? ` Bonus: ${extras.join(', ')}.` : ''}`,
        });
    }
    else if (order.c === 'coalition_recruit') {
        if (!au.coalition) {
            au.coalition = {
                investorsRecruited: [],
                nrfMatched: false,
                datacentresRecruited: [],
                universitiesRecruited: [],
                cohortLaunched: false,
            };
        }
        const co = au.coalition;
        const label = order.partnerName || order.partnerId || order.pillar;
        if (order.pillar === 'investors') {
            const id = order.partnerId || 'investor';
            if (co.investorsRecruited.includes(id))
                return { ok: false, error: `${label} is already in the Coalition.` };
            co.investorsRecruited.push(id);
            au.budgetB = round2(au.budgetB + 0.25);
            au.usDependency = clamp(au.usDependency - 2, 0, 100);
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: `Coalition Co-Investor Joined: ${label}`,
                text: `${label} committed private capital to the Australian University 1B Startup Pool (A$25k compute credit for 10% equity @ A$250k valuation).`,
            });
        }
        else if (order.pillar === 'nrf') {
            if (co.nrfMatched)
                return { ok: false, error: 'NRF 1:1 matching is already unlocked.' };
            if (co.investorsRecruited.length < 2) {
                return { ok: false, error: 'Recruit at least 2 proven NRF co-investors first so the NRF can match 1:1.' };
            }
            co.nrfMatched = true;
            au.budgetB = round2(au.budgetB + 1.0);
            au.usDependency = clamp(au.usDependency - 4, 0, 100);
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: 'NRF 1:1 Matching Unlocked for University 1B Cohort',
                text: 'The National Reconstruction Fund matched the private co-investor pool 1:1, anchoring sovereign compute-for-equity across Australian university startups.',
            });
        }
        else if (order.pillar === 'datacentres') {
            const id = order.partnerId || 'dc';
            if (co.datacentresRecruited.includes(id))
                return { ok: false, error: `${label} is already in the Coalition.` };
            co.datacentresRecruited.push(id);
            au.tflopsPerW = round2(au.tflopsPerW + 0.12);
            au.usDependency = clamp(au.usDependency - 2, 0, 100);
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: `Australian Data Centre Joined: ${label}`,
                text: `${label} joined the Coalition of the Willing to supply A$25k onshore compute credit blocks for student 1B model startups (+0.12 TF/W).`,
            });
        }
        else if (order.pillar === 'universities') {
            const id = order.partnerId || 'uni';
            if (co.universitiesRecruited.includes(id))
                return { ok: false, error: `${label} is already in the Coalition.` };
            co.universitiesRecruited.push(id);
            au.corpus += 2;
            au.consentIntegrity = clamp(au.consentIntegrity + 2, 0, 100);
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: `University Partner Joined: ${label}`,
                text: `${label} opened the sovereign 1B Language Model Startup track to students with founder-friendly IP terms (+2 corpus, +2% consent integrity).`,
            });
        }
        else if (order.pillar === 'launch_cohort') {
            if (co.cohortLaunched)
                return { ok: false, error: 'Inaugural 1B University Startup Cohort already launched.' };
            if (co.investorsRecruited.length < 2)
                return { ok: false, error: 'Recruit at least 2 NRF co-investors first.' };
            if (!co.nrfMatched)
                return { ok: false, error: 'Unlock 1:1 NRF matching first.' };
            if (co.datacentresRecruited.length < 2)
                return { ok: false, error: 'Recruit at least 2 Australian-owned data centres first.' };
            if (co.universitiesRecruited.length < 3)
                return { ok: false, error: 'Recruit at least 3 Australian universities first.' };
            co.cohortLaunched = true;
            au.efficiencyFrameworkPassed = true;
            au.sovereignGw = round2(au.sovereignGw + 0.15);
            au.usDependency = clamp(au.usDependency - 12, 0, 100);
            au.consentIntegrity = clamp(au.consentIntegrity + 6, 0, 100);
            au.corpus += 6;
            recordOrder(state, order, dtSec);
            state.dispatches.unshift({
                round: state.round,
                who: 'canberra',
                title: 'Launched: Australian University 1B Model Startup Cohort!',
                text: '100 student AI startups funded at A$250k valuation (A$25k AU data-centre compute credits for 10% equity, 1:1 NRF matched), building 1B models with Nothing Up & Ends of Invention — custom charter, consented corpus, tool calling, harness & safety.',
            });
        }
    }
    updateTally(state);
    state.outcome = checkOutcome(state);
    return { ok: true };
}
function applyEdithPressureEffect(state, kind, targetCc, dispatch, source) {
    const { au } = state;
    if (kind === 'us_hyperscaler_trap') {
        if (!state.pendingOffer) {
            state.pendingOffer = buildPoisonedOffer(state);
        }
        else {
            au.usDependency = clamp(au.usDependency + 3, 0, 100);
        }
    }
    else if (kind === 'export_quota_squeeze') {
        const mitigated = au.supplyLinks.equipment >= 1 && au.supplyLinks.fabs >= 1;
        au.usDependency = clamp(au.usDependency + (mitigated ? 2 : 4), 0, 100);
        au.budgetB = round2(Math.max(0, au.budgetB - (mitigated ? 0.5 : 1.5)));
        state.activeShocks.push({ kind, targetCc, roundsLeft: 2, label: 'US Tier-2 GPU Export Quota' });
    }
    else if (kind === 'fab_outbid') {
        const diversified = au.supplyLinks.fabs >= 2;
        au.minerals = Math.max(0, au.minerals - (diversified ? 1 : 2));
        au.usDependency = clamp(au.usDependency + (diversified ? 1 : 3), 0, 100);
        state.activeShocks.push({ kind, targetCc, roundsLeft: 2, label: `Fab Queue Outbid (${targetCc.toUpperCase()})` });
    }
    else if (kind === 'copyright_lobby') {
        const pen = au.provenanceActPassed ? 3 : 6;
        au.consentIntegrity = clamp(au.consentIntegrity - pen, 0, 100);
    }
    else if (kind === 'subsea_disruption') {
        const redundant = au.supplyLinks.subsea >= 2;
        au.gridStability = clamp(au.gridStability - (redundant ? 2 : 6), 0, 100);
        if (!redundant)
            au.diplomacy = Math.max(0, au.diplomacy - 1);
        for (const arc of state.tradeArcs) {
            if (arc.to === targetCc)
                arc.disrupted = true;
        }
        state.activeShocks.push({ kind, targetCc, roundsLeft: 2, label: `Subsea Squeeze (${targetCc.toUpperCase()})` });
    }
    else if (kind === 'summit_conformity') {
        au.diplomacy = Math.max(0, au.diplomacy - 2);
        au.usDependency = clamp(au.usDependency + 3, 0, 100);
    }
    state.dispatches.unshift({
        round: state.round,
        who: 'edith',
        title: `Edith Cowan · Round ${state.round} Pressure`,
        text: dispatch,
        badge: source || 'Edith Cowan · Teacher Doctrine',
    });
    if (state.dispatches.length > 24)
        state.dispatches.length = 24;
}
function completeEnergyProject(state, id) {
    const { au } = state;
    const spec = ENERGY_BY_ID[id];
    au.cleanCapacityGw = round2(au.cleanCapacityGw + spec.cleanGw);
    au.cleanGridPct = clamp(au.cleanGridPct + spec.cleanPctGain, 0, 100);
    au.coalGridPct = clamp(au.coalGridPct - spec.coalRetiredPct, 0, 100);
    au.gridStability = clamp(au.gridStability + spec.stabilityGain, 0, 100);
    au.energyBuilt.push(spec.id);
    state.tally.energyProjects += 1;
    state.dispatches.unshift({
        round: state.round,
        who: 'canberra',
        title: `Commissioned ${spec.name}`,
        text: `+${spec.cleanGw.toFixed(2)} GW domestic firm clean power (${au.cleanGridPct}% clean grid, coal down to ${au.coalGridPct}%).`,
    });
}
function completeDataCentre(state, id) {
    const { au } = state;
    const spec = DC_BY_ID[id];
    au.sovereignGw = round2(au.sovereignGw + spec.sovereignGw);
    au.rentedUsGw = round2(Math.max(0, au.rentedUsGw - spec.sovereignGw * 0.7));
    au.usDependency = clamp(au.usDependency - spec.usDependencyDrop, 0, 100);
    const dcEffBoost = spec.id === 'melbourne_sovereign' || spec.id === 'sa_renewable_dc' || spec.id === 'qld_sovereign_dc' ? 0.2 : 0.1;
    au.tflopsPerW = round2(au.tflopsPerW + dcEffBoost);
    au.datacentresBuilt.push(spec.id);
    state.tally.datacentresBuilt += 1;
    state.dispatches.unshift({
        round: state.round,
        who: 'canberra',
        title: `Online: ${spec.name}`,
        text: `+${spec.sovereignGw.toFixed(2)} GW Australian-owned sovereign compute online. US Dependency -${spec.usDependencyDrop}%.`,
    });
}
function advanceToNextRound(state) {
    const { au } = state;
    state.awaitingEdith = false;
    state.pendingPressures = [];
    state.round += 1;
    state.actionsLeft = state.maxActionsPerRound;
    // Advance construction queue (real 1-2 yr build lead times in 5-year Own the Megawatts mode)
    if (au.constructionQueue.length > 0) {
        const remaining = [];
        for (const item of au.constructionQueue) {
            const nextLeft = item.roundsLeft - 1;
            if (nextLeft <= 0) {
                if (item.kind === 'energy')
                    completeEnergyProject(state, item.id);
                else
                    completeDataCentre(state, item.id);
            }
            else {
                remaining.push({ ...item, roundsLeft: nextLeft });
            }
        }
        au.constructionQueue = remaining;
    }
    // Deliver real already-funded Australian energy pipeline projects on schedule in 5-year mode
    if (state.scenario === 'train_megawatts') {
        for (const proj of AU_FUNDED_PIPELINE) {
            if (proj.onlineRound === state.round && !au.pipelineDelivered.includes(proj.id)) {
                au.pipelineDelivered.push(proj.id);
                au.cleanCapacityGw = round2(au.cleanCapacityGw + proj.cleanGwFirm);
                au.cleanGridPct = clamp(au.cleanGridPct + proj.cleanPctGain, 0, 100);
                au.coalGridPct = clamp(au.coalGridPct - proj.coalRetiredPct, 0, 100);
                au.gridStability = clamp(au.gridStability + 4, 0, 100);
                state.dispatches.unshift({
                    round: state.round,
                    who: 'summit',
                    title: `Funded Pipeline Online: ${proj.name} (${proj.capacityMw} MW)`,
                    text: `${proj.suburb} (${proj.source}) commissioned on schedule (+${proj.cleanGwFirm.toFixed(2)} GW firm clean, +${proj.cleanPctGain}% clean grid).`,
                });
            }
        }
    }
    // Decay shocks
    state.activeShocks = state.activeShocks
        .map((s) => ({ ...s, roundsLeft: s.roundsLeft - 1 }))
        .filter((s) => s.roundsLeft > 0);
    for (const arc of state.tradeArcs) {
        arc.disrupted = state.activeShocks.some((s) => s.kind === 'subsea_disruption' && s.targetCc === arc.to);
    }
    // Roundly domestic inflows (FMIA/ARENA appropriations + superannuation co-investment)
    au.budgetB = round2(au.budgetB + AUS_TREASURY.roundlyAppropriationB + au.modelsTrained.length * 0.35);
    au.minerals += 4;
    au.corpus += 2 + au.supplyLinks.research;
    au.diplomacy += 2;
    // Grid deficit penalty if rented hyperscaler power pushed allocatedCleanGw above cleanCapacityGw
    if (unallocatedCleanGw(au) < 0) {
        au.gridStability = clamp(au.gridStability - 12, 0, 100);
    }
    else if (au.cleanGridPct >= 60) {
        au.gridStability = clamp(au.gridStability + 2, 0, 100);
    }
    // Passive lock-in drift if Australia still relies heavily on rented US cloud and has not built sovereign models
    if (au.rentedUsGw > 1.2 && au.modelsTrained.length === 0) {
        au.usDependency = clamp(au.usDependency + 2, 0, 100);
    }
    if (meetsSovereignSufficiency(au)) {
        state.sufficiencyStreak += 1;
    }
    else {
        state.sufficiencyStreak = 0;
    }
}
/** Replay a recorded order log on a fresh WorldState from seed. */
export function replay(seed, log, snapshot, scenario = 'campaign') {
    const state = createWorld(seed, snapshot, scenario);
    for (const rec of log) {
        const res = applyOrder(state, rec.order, 1.0);
        if (!res.ok) {
            throw new Error(`Replay failed at seq ${rec.seq} (${rec.order.c}): ${res.error}`);
        }
    }
    return state;
}
export function makePlayRecord(state, whole = true, edithMode = 'doctrine') {
    return {
        v: 1,
        engine: ENGINE_VERSION,
        scenario: state.scenario,
        seed: state.seed,
        at: Date.now(),
        whole,
        seconds: Math.round(state.elapsedSec),
        result: state.outcome?.result ?? null,
        reason: state.outcome?.reason ?? null,
        rounds: Math.min(state.round, state.maxRounds),
        log: state.log.map((r) => ({ ...r, order: { ...r.order } })),
        tally: { ...state.tally },
        edithMode,
    };
}
