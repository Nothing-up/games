/**
 * Simulation, balance, treaty renegotiation, Treasury grounding, deterministic replay,
 * and Edith Cowan parser tests for Masaq's Reach — Sovereign Australia (masaq-risk).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  aggregateCampaignEvents,
  buildCitableSummary,
  buildEmbedSnippet,
  buildShareLinks,
  makeAnonCampaignEvent,
  parseCampaignParams,
} from '../../src/masaq-risk/sim/campaign.ts';
import {
  buildMpMailto,
  buildPolicyLetter,
  civicPointsTotal,
  lookupMpByPostcode,
  type AuMpDataset,
} from '../../src/masaq-risk/sim/civicMp.ts';
import {
  naiveUsRentBrain,
  prudentAustraliaBrain,
  runHeadlessCampaign,
} from '../../src/masaq-risk/ai/doctrine.ts';
import masaqReader, {
  isMasaqPlay,
  ORDER_KINDS,
  replaysTheSame,
  toEnginePlay,
} from '../../src/masaq-risk/plays.ts';
import { AU_CITY_DC_PINS, AU_MAP_NODES, AU_ZOOM_VIEWBOXES } from '../../src/masaq-risk/sim/auGrid.ts';
import { renderAuGridSvg } from '../../src/masaq-risk/view/auMapSvg.ts';
import {
  AU_DATACENTRES,
  buildDcIssueUrl,
  buildDcOutreachLetter,
  registryWeightedTflopsPerW,
} from '../../src/masaq-risk/sim/auDatacentres.ts';
import {
  AU_TRADE_AGREEMENTS,
  evaluateNegotiation,
  getAgreementsForCountry,
  getCountryTradeProfile,
} from '../../src/masaq-risk/sim/auTradeAgreements.ts';
import {
  computeHaggleTerms,
  createHaggleSession,
  HAGGLE_SCENARIOS,
  pullOutsideOption,
  quadraticPointsUsed,
  stepHaggle,
} from '../../src/masaq-risk/sim/treatyHaggle.ts';
import {
  answerPanelQuestion,
  createGovFundingSession,
  DOSSIER_CARDS,
  evaluateGovPitch,
  GOV_PROGRAMS,
  toggleDossierCard,
} from '../../src/masaq-risk/sim/govFunding.ts';
import {
  buildInvestorMailto,
  buildNrfInvestorIssueUrl,
  buildStartupInvestorPitch,
  NRF_CO_INVESTORS,
  NRF_INVESTOR_BY_ID,
} from '../../src/masaq-risk/sim/nrfInvestors.ts';
import { METRIC_CITATIONS } from '../../src/masaq-risk/sim/citations.ts';
import { EXISTING_TREATIES, sovereignExaflops, unallocatedCleanGw } from '../../src/masaq-risk/sim/deals.ts';
import {
  AU_LANDING_HUBS,
  AU_SUBSEA_CABLES,
  REACH_SUBSEA_CABLES_URL,
  buildSubseaCableIssueUrl,
} from '../../src/masaq-risk/sim/auSubseaCables.ts';
import {
  AU_UNIVERSITIES,
  COALITION_AU_DCS,
  buildCoalitionDcMailto,
  buildCoalitionInvestorMailto,
  buildCoalitionUniMailto,
  buildNrfCoalitionMailto,
} from '../../src/masaq-risk/sim/coalition.ts';
import { TRAINING_SCENARIOS } from '../../src/masaq-risk/sim/scenarios.ts';
import {
  applyOrder,
  AUS_TREASURY,
  buildEdithPressures,
  createWorld,
  makePlayRecord,
  replay,
} from '../../src/masaq-risk/sim/step.ts';
import type { PlayRecord as MasaqPlay } from '../../src/masaq-risk/sim/types.ts';
import { isPlayRecord } from '../../src/engine/plays.ts';
import { reportGames, reportMarkdown, reportPlay } from '../../src/engine/report.ts';
import { gameById } from '../../src/registry.ts';
import { INTRO_STEPS, renderIntroWizard } from '../../src/masaq-risk/view/introWizard.ts';
import {
  artUrlForKey,
  COUNTRY_ART_CCS,
  GROUP_ART_SLUGS,
  LEADER_ART_KEYS,
  TIER1_ART_KEYS,
} from '../../src/masaq-risk/view/artRegistry.ts';
import { renderBoardSvg } from '../../src/masaq-risk/view/boardSvg.ts';
import { renderDebriefChartSvg } from '../../src/masaq-risk/view/debriefChart.ts';
import { MapCamera } from '../../src/masaq-risk/view/mapCamera.ts';
import {
  canUndoLastOrder,
  describeOrderShort,
  extractRoundHistory,
  undoLastOrder,
} from '../../src/masaq-risk/sim/history.ts';
import { formatEdithPrompt, parseEdithResponse } from '../../src/masaq-risk/ai/edithProtocol.ts';

test('masaq-risk is registered as a frame game with a PlayReader', async () => {
  const g = gameById('masaq-risk')!;
  assert.ok(g, 'masaq-risk should be in registry');
  assert.equal(g.kind, 'frame');
  assert.equal(g.trust, 'house');
  assert.equal(g.href, '/play/masaq-risk');
  const reader = (await g.reader!()).default;
  assert.equal(reader.title, g.title);
  assert.ok(reader.actions.includes('renegotiate'));
});

test('starting world is grounded in 70 nations, 8 real treaties, and Australian Treasury figures', () => {
  const s = createWorld(1);
  assert.equal(s.countryOrder.length, 70, 'all 70 charted nations hydrated');
  assert.equal(EXISTING_TREATIES.length, 8, '8 real Australian treaties available to renegotiate');
  assert.equal(s.au.budgetB, AUS_TREASURY.openingDeployableB, 'deployable budget matches NRF opening tranche');
  assert.equal(AUS_TREASURY.annualReceiptsB, 715);
  assert.equal(s.au.sovereignGw, 0.05);
  assert.equal(s.au.usDependency, 85);
  assert.equal(s.au.cleanGridPct, 38);
  assert.equal(s.au.coalGridPct, 43);
  assert.equal(unallocatedCleanGw(s.au), 0, 'starts with zero unallocated clean GW');
});

test('energy-gating and supply-chain gating block unbacked sovereign data centres', () => {
  const s = createWorld(2);
  // Attempt to commission NCI Canberra immediately -> blocked by energy gate
  const r1 = applyOrder(s, { c: 'datacentre', dc: 'nci_canberra' });
  assert.equal(r1.ok, false);
  assert.match(r1.error || '', /Energy-gated/i);

  // Build Pilbara Solar (+0.35 GW clean) -> now blocked by supply-chain gate (equipment & fabs)
  assert.equal(applyOrder(s, { c: 'energy', project: 'pilbara_solar' }).ok, true);
  const r2 = applyOrder(s, { c: 'datacentre', dc: 'nci_canberra' });
  assert.equal(r2.ok, false);
  assert.match(r2.error || '', /Supply-gated/i);

  // Close equipment via Quad Tech treaty renegotiation and fabs via Taiwan deal
  assert.equal(applyOrder(s, { c: 'renegotiate', treaty: 'quad_tech' }).ok, true);
  assert.equal(applyOrder(s, { c: 'deal', cc: 'tw', deal: 'minerals_fabs' }).ok, true);

  // Next round to refresh actions
  assert.equal(applyOrder(s, { c: 'end_round' }).ok, true);
  const p = s.pendingPressures[1]; // export quota
  assert.equal(
    applyOrder(s, { c: 'edith_turn', letter: p.letter, kind: p.kind, targetCc: p.targetCc, dispatch: p.dispatch }).ok,
    true,
  );

  // Now NCI Canberra commissions cleanly!
  const r3 = applyOrder(s, { c: 'datacentre', dc: 'nci_canberra' });
  assert.equal(r3.ok, true, r3.error || '');
  assert.equal(s.au.sovereignGw, 0.3);
  assert.equal(s.au.treatiesRenegotiated.includes('quad_tech'), true);
});

test('US poisoned chalice offer spikes US dependency on accept and preserves sovereignty on decline', () => {
  const s = createWorld(3);
  assert.equal(applyOrder(s, { c: 'end_round' }).ok, true);
  const trap = s.pendingPressures.find((p) => p.kind === 'us_hyperscaler_trap')!;
  assert.equal(
    applyOrder(s, { c: 'edith_turn', letter: trap.letter, kind: trap.kind, targetCc: trap.targetCc, dispatch: trap.dispatch }).ok,
    true,
  );
  assert.ok(s.pendingOffer, 'US hyperscaler trap should present a pending offer');

  // Clone via JSON to test accept vs reject branches
  const sAccept = JSON.parse(JSON.stringify(s));
  const depBefore = sAccept.au.usDependency;
  assert.equal(applyOrder(sAccept, { c: 'accept_offer', offerId: sAccept.pendingOffer.id }).ok, true);
  assert.ok(sAccept.au.usDependency > depBefore, 'accepting spikes US dependency');

  const depBeforeReject = s.au.usDependency;
  assert.equal(applyOrder(s, { c: 'reject_offer', offerId: s.pendingOffer!.id }).ok, true);
  assert.ok(s.au.usDependency < depBeforeReject, 'declining reduces US dependency');
});

test('Rung 4 First Nations model requires AIATSIS/LDaCA Custodian Protocol', () => {
  const s = createWorld(4);
  s.au.sovereignGw = 1.0;
  s.au.corpus = 20;
  s.au.consentIntegrity = 90;
  s.au.modelsTrained = ['rung1_ned_kelly', 'rung2_edith_cowan'];

  const blocked = applyOrder(s, { c: 'model', rung: 'rung4_first_nations' });
  assert.equal(blocked.ok, false);
  assert.match(blocked.error || '', /Custodian Protocol/i);

  assert.equal(applyOrder(s, { c: 'governance', policy: 'custodian_protocol' }).ok, true);
  assert.equal(applyOrder(s, { c: 'model', rung: 'rung4_first_nations' }).ok, true);
});

for (const seed of [1, 2, 3, 4, 5]) {
  test(`headless campaign (seed ${seed}): prudent Australia achieves Sovereign Sufficiency and replays identically`, () => {
    const state = runHeadlessCampaign(createWorld(seed), prudentAustraliaBrain);
    assert.equal(
      state.outcome?.result,
      'win',
      `seed ${seed} ended ${state.outcome?.result} (${state.outcome?.reason}) at R${state.round}: GW=${state.au.sovereignGw}, clean=${state.au.cleanGridPct}%, dep=${state.au.usDependency}%, consent=${state.au.consentIntegrity}%, models=${state.au.modelsTrained.join(',')}`,
    );
    assert.equal(state.outcome?.reason, 'sovereign_sufficiency');
    assert.ok(state.au.sovereignGw >= 1.0);
    assert.ok(state.au.cleanGridPct >= 75);
    assert.ok(state.au.usDependency <= 20);
    assert.ok(state.au.consentIntegrity >= 80);

    const play = makePlayRecord(state, true, 'Edith Cowan · Teacher Doctrine');
    assert.ok(isMasaqPlay(play));
    assert.equal(replaysTheSame(play), true, 'intact log must replay identically');

    // Tampered log must be caught
    const tampered: MasaqPlay = JSON.parse(JSON.stringify(play));
    tampered.log = tampered.log.filter((x) => x.order.c !== 'energy');
    assert.equal(replaysTheSame(tampered), false, 'tampered log must fail replay check');
    assert.equal(replaysTheSame({ ...play, whole: false }), null, 'non-whole play returns null');

    if (seed === 1) {
      const eng = toEnginePlay(play, 'mouse');
      assert.ok(isPlayRecord(eng));
      const rep = reportPlay(eng, masaqReader);
      assert.equal(rep.replays, true);
      const [g] = reportGames([eng], { 'masaq-risk': masaqReader });
      assert.equal(g.won, 1);
      assert.ok(ORDER_KINDS.length >= 8);
      assert.match(reportMarkdown([g]), /Sovereign Australia/);
    }
  });
}

test('headless campaign: naive US-renting bot loses to Digital Vassalage', () => {
  const state = runHeadlessCampaign(createWorld(7), naiveUsRentBrain);
  assert.equal(state.outcome?.result, 'lose');
  assert.equal(state.outcome?.reason, 'digital_vassalage');
  assert.equal(state.au.usDependency, 100);
});

test('masaqRiskEdith prompt formatter and strict MOVE/NOTE parser with deterministic fallback', () => {
  const s = createWorld(9);
  const options = buildEdithPressures(s);
  const prompt = formatEdithPrompt({ round: 1, au: s.au, options });
  assert.match(prompt, /\[A\]/);
  assert.match(prompt, /\[E\]/);
  assert.match(prompt, /MOVE:/);

  const parsed = parseEdithResponse(
    'MOVE: C\nNOTE: Diversifying wafer allocations across Korea and France protects Australia from single-fab outbids.',
    options,
    'Edith Cowan 70m · in this browser',
  );
  assert.equal(parsed.letter, 'C');
  assert.match(parsed.dispatch, /Diversifying wafer allocations/);
  assert.equal(parsed.source, 'Edith Cowan 70m · in this browser');

  // Malformed response falls back deterministically to highest-scored pressure
  const fallback = parseEdithResponse('nonsense output without fields', options, 'Edith Cowan · Teacher Doctrine (+ 7m hull)');
  const top = [...options].sort((a, b) => b.score - a.score || a.letter.localeCompare(b.letter))[0];
  assert.equal(fallback.letter, top.letter);
  assert.equal(fallback.dispatch, top.dispatch);
  assert.equal(fallback.source, 'Edith Cowan · Teacher Doctrine (+ 7m hull)');
});

test('Training 1 (Own the Megawatts 5Y): honest seed, lead times, funded pipeline, Super Co-Invest & Scope 2 Mandate win and replay', () => {
  assert.equal(TRAINING_SCENARIOS.length, 4);
  const s = createWorld(11, null, 'train_megawatts');
  assert.equal(s.au.budgetB, 5.0, 'starts with honest A$5.0B uncommitted public seed');
  assert.equal(s.calendar[0].date, '2027', 'Year 1 starts in 2027');
  assert.ok(s.au.pipelineDelivered.includes('waratah_bess'), 'Waratah Super Battery funded & online in Year 1 (2027)');
  assert.ok(s.pendingOffer, 'Training 1 opens with the US hyperscaler trap');

  // Verify AWS/Azure Western Sydney pin is inland (west of NSW coast at x~854)
  const usSyd = AU_MAP_NODES.find((n) => n.id === 'us_sydney')!;
  assert.ok(usSyd.x < 850, `AWS/Azure Sydney pin must be inland on NSW land, got x=${usSyd.x}`);

  // Verify all metric citations have valid provenance & GitHub issue URLs
  for (const [k, c] of Object.entries(METRIC_CITATIONS)) {
    assert.ok(['official', 'reported', 'estimate'].includes(c.kind), `${k} kind`);
    assert.match(c.url, /^https:\/\//, `${k} url`);
    assert.match(c.issueUrl, /github\.com\/Nothing-up\/reach-data/, `${k} github issue url`);
  }

  // Year 1 (2026): Decline trap, unlock Super Co-Investment (+A$6B), pass Scope 2 Mandate, contract Pilbara Solar (1Y lead)
  assert.equal(applyOrder(s, { c: 'reject_offer', offerId: s.pendingOffer!.id }).ok, true);
  assert.equal(applyOrder(s, { c: 'governance', policy: 'super_co_invest' }).ok, true);
  assert.equal(applyOrder(s, { c: 'governance', policy: 'scope2_mandate' }).ok, true);
  assert.equal(applyOrder(s, { c: 'energy', project: 'pilbara_solar' }).ok, true);
  assert.equal(s.au.energyBuilt.includes('pilbara_solar'), false, 'Pilbara Solar should be in 1Y construction queue');
  assert.equal(s.au.constructionQueue.length, 1);

  const nextYear = () => {
    assert.equal(applyOrder(s, { c: 'end_round' }).ok, true);
    const p = s.pendingPressures[1];
    assert.equal(applyOrder(s, { c: 'edith_turn', letter: p.letter, kind: p.kind, targetCc: p.targetCc, dispatch: p.dispatch }).ok, true);
  };

  // Advance to Year 2 (2027): Pilbara Solar still has 1Y left (2Y real lead time!), while Melbourne REH & Eraring Big Battery come online!
  nextYear();
  assert.equal(s.au.energyBuilt.includes('pilbara_solar'), false, 'Pilbara Solar takes 2Y real build (1Y left in 2027)');
  assert.equal(s.au.constructionQueue.find((q) => q.id === 'pilbara_solar')?.roundsLeft, 1);
  assert.equal(s.au.pipelineDelivered.includes('melbourne_reh'), true, 'Melbourne REH arrives in 2027');
  assert.equal(s.au.pipelineDelivered.includes('eraring_bess'), true, 'Eraring Big Battery arrives in 2027');

  // Year 2 (2027): Sign fast SA BESS Firming (1Y) + break ground on NCI Canberra (1Y) using funded pipeline headroom
  assert.equal(applyOrder(s, { c: 'energy', project: 'sa_solar_battery' }).ok, true);
  assert.equal(applyOrder(s, { c: 'datacentre', dc: 'nci_canberra' }).ok, true);

  // Advance to Year 3 (2028): Pilbara Solar (2Y) + SA BESS (1Y) + Liddell BESS + NCI Canberra all come online!
  nextYear();
  assert.equal(s.au.energyBuilt.includes('pilbara_solar'), true, 'Pilbara Solar completes after 2Y real build');
  assert.equal(s.au.cleanGridPct >= 70, true, `expected >= 70% clean, got ${s.au.cleanGridPct}%`);

  // Year 3 (2028): Break ground on Pawsey WA & Melbourne Sovereign (1Y existing-hall fit-out)
  assert.equal(applyOrder(s, { c: 'datacentre', dc: 'pawsey_wa' }).ok, true);
  assert.equal(applyOrder(s, { c: 'datacentre', dc: 'melbourne_sovereign' }).ok, true);
  nextYear();
  assert.equal(s.au.pipelineDelivered.includes('snowy_2_0'), true, 'Snowy 2.0 arrives in 2029');
  assert.equal(s.au.sovereignGw >= 0.4, true, `expected >= 0.40 GW, got ${s.au.sovereignGw}`);
  assert.equal(s.au.usDependency <= 50, true, `expected <= 50% US dep, got ${s.au.usDependency}%`);
  assert.equal(s.outcome?.result, 'win');
  const play = makePlayRecord(s, true);
  assert.equal(play.scenario, 'train_megawatts');
  assert.equal(replaysTheSame(play), true);
});

test('Training 2 (Stop Digging & Shipping): renegotiate US-AU Minerals + CPTPP Ch.14 and close all 4 silicon links', () => {
  const s = createWorld(12, null, 'train_minerals');
  assert.equal(applyOrder(s, { c: 'renegotiate', treaty: 'us_au_minerals' }).ok, true);
  assert.equal(applyOrder(s, { c: 'renegotiate', treaty: 'cptpp_ch14' }).ok, true);
  assert.equal(applyOrder(s, { c: 'renegotiate', treaty: 'quad_tech' }).ok, true);
  assert.equal(applyOrder(s, { c: 'end_round' }).ok, true);
  const p = s.pendingPressures[1];
  assert.equal(applyOrder(s, { c: 'edith_turn', letter: p.letter, kind: p.kind, targetCc: p.targetCc, dispatch: p.dispatch }).ok, true);
  assert.equal(applyOrder(s, { c: 'renegotiate', treaty: 'rcep_ch12' }).ok, true);
  assert.equal(s.outcome?.result, 'win');
  assert.equal(replaysTheSame(makePlayRecord(s, true)), true);
});


test('Training 3 (Pass the Law & Models): enact Provenance Act, ratify Custodian Protocol, deploy Rungs 1 & 2 onshore', () => {
  const s = createWorld(13, null, 'train_consent');
  assert.equal(applyOrder(s, { c: 'governance', policy: 'provenance_act' }).ok, true);
  assert.equal(applyOrder(s, { c: 'governance', policy: 'custodian_protocol' }).ok, true);
  assert.equal(applyOrder(s, { c: 'governance', policy: 'corpus_drive' }).ok, true);
  assert.equal(applyOrder(s, { c: 'end_round' }).ok, true);
  const p = s.pendingPressures[1];
  assert.equal(applyOrder(s, { c: 'edith_turn', letter: p.letter, kind: p.kind, targetCc: p.targetCc, dispatch: p.dispatch }).ok, true);
  assert.equal(applyOrder(s, { c: 'model', rung: 'rung1_ned_kelly' }).ok, true);
  assert.equal(applyOrder(s, { c: 'model', rung: 'rung2_edith_cowan' }).ok, true);
  assert.equal(s.outcome?.result, 'win');
  assert.ok(s.au.consentIntegrity >= 85);
  assert.equal(replaysTheSame(makePlayRecord(s, true)), true);
});

test('4-step new-player intro wizard covers GW, clean energy, US dependency, and game money', () => {
  assert.equal(INTRO_STEPS.length, 4);
  assert.deepEqual(
    INTRO_STEPS.map((s) => s.id),
    ['gw', 'clean_energy', 'us_dependency', 'money'],
  );

  const html0 = renderIntroWizard(0, {}, 'train_megawatts');
  assert.match(html0, /Gigawatts \(GW\)/);
  assert.match(html0, /FLOPs per watt/i);
  assert.doesNotMatch(html0, /id="btn-intro-prev"/, 'step 1 hides Back button');
  assert.match(html0, /Next →/);

  const html1 = renderIntroWizard(1, {}, 'train_megawatts');
  assert.match(html1, /Clean Energy/);
  assert.match(html1, /id="btn-intro-prev"/);

  const html2 = renderIntroWizard(2, {}, 'train_megawatts');
  assert.match(html2, /US Dependency/);
  assert.match(html2, /CLOUD Act/);

  const html3 = renderIntroWizard(3, {}, 'train_megawatts');
  assert.match(html3, /Deployable Sovereign Capital/);
  assert.match(html3, /Superannuation Co-Investment/);
  assert.match(html3, /Start Playing →/);
});

test('Open AU Data Centre Registry, outreach links, and live TFLOP/s per W efficiency framework work deterministically', () => {
  assert.ok(AU_DATACENTRES.length >= 10, 'tracks at least 10 major AU data centres');
  assert.ok(registryWeightedTflopsPerW() > 1.0, 'capacity-weighted AU sovereign TF/W is positive');

  for (const dc of AU_DATACENTRES) {
    assert.ok(dc.capacityMw.value > 0, `${dc.id} capacity`);
    assert.ok(dc.pue.value >= 1.0 && dc.pue.value <= 2.5, `${dc.id} PUE`);
    assert.ok(dc.tflopsPerW.value > 0, `${dc.id} TFLOP/s per W`);
    assert.ok(dc.deals.length >= 1, `${dc.id} has at least one tracked deal`);
    assert.match(buildDcIssueUrl(dc), /github\.com\/Nothing-up\/reach-data\/issues\/new/);
    assert.match(buildDcOutreachLetter(dc), /TFLOP\/s per watt/i);
  }

  // Test live TFLOP/s per W & Ends of Inventions Efficiency Framework unlocking models with less GW
  const s = createWorld(21);
  assert.equal(s.au.tflopsPerW, 1.0);
  assert.equal(sovereignExaflops(s.au), 50);

  // Enact Ends of Inventions Open Efficiency Framework (+1.40 TF/W, -6% US Dep, +4 corpus)
  const r = applyOrder(s, { c: 'governance', policy: 'efficiency_framework' });
  assert.equal(r.ok, true, r.error || '');
  assert.equal(s.au.efficiencyFrameworkPassed, true);
  assert.equal(s.au.tflopsPerW, 2.4);
  assert.equal(s.au.usDependency, 79);

  // With 0.20 GW (below Rung 1's 0.25 GW nominal requirement) at 2.4 TF/W = 480 EF >= 450 EF threshold, Rung 1 unlocks via efficiency!
  s.au.sovereignGw = 0.2;
  assert.equal(sovereignExaflops(s.au), 480);
  const trainRes = applyOrder(s, { c: 'model', rung: 'rung1_ned_kelly' });
  assert.equal(trainRes.ok, true, trainRes.error || '');
  assert.ok(s.au.modelsTrained.includes('rung1_ned_kelly'));
});

test('AU map supports Data Centres filter and City View zoom presets for all major metro hubs', () => {
  const s = createWorld(22, null, 'train_megawatts');
  for (const city of ['seq', 'sydney', 'melbourne', 'canberra', 'perth', 'adelaide', 'tasmania'] as const) {
    assert.ok(AU_ZOOM_VIEWBOXES[city], `has city viewbox for ${city}`);
    assert.ok(AU_ZOOM_VIEWBOXES[city].w < 200, `${city} zooms into city scale`);
  }
  assert.equal(AU_CITY_DC_PINS.length, AU_DATACENTRES.length, 'every registry DC has a city map pin');

  const dcsSvg = renderAuGridSvg(s, 'sydney', null, AU_ZOOM_VIEWBOXES.sydney, 'dcs', 'nextdc_s3_s4');
  assert.match(dcsSvg, /SYDNEY METRO/, 'renders City View metro ring when zoomed in');
  assert.match(dcsSvg, /data-dc-pin="nextdc_s3_s4"/, 'renders individual Sydney DC pins in Data Centres filter');
  assert.match(dcsSvg, /data-dc-pin="nextdc_b2_b3"/, 'renders South East Queensland DC pins');
  assert.match(dcsSvg, /data-dc-pin="firmus_tas"/, 'renders all AU registry DC pins');
  assert.doesNotMatch(dcsSvg, /data-au-id="coal_eraring"/, 'hides non-DC grid nodes in Data Centres filter');

  const seqSvg = renderAuGridSvg(s, 'seq', null, AU_ZOOM_VIEWBOXES.seq, 'dcs', 'nextdc_b2_b3');
  assert.match(seqSvg, /SOUTH EAST QLD/, 'renders South East QLD City View metro ring');
});

test('AU trade agreements dataset & Trade/Diplomacy bilateral negotiator ("Pilbara Lithium -> X") work and win Training 2', () => {
  assert.ok(AU_TRADE_AGREEMENTS.length >= 25, 'covers Australia’s bilateral & plurilateral trade agreements');
  for (const ag of AU_TRADE_AGREEMENTS) {
    assert.match(ag.url, /^https?:\/\//, `${ag.id} citation url`);
    assert.match(ag.checked, /^\d{4}-\d{2}-\d{2}$/, `${ag.id} checked date`);
  }

  // Verify key bilateral agreements exist for major partners
  assert.ok(getAgreementsForCountry('us').some((a) => a.id === 'ausfta'));
  assert.ok(getAgreementsForCountry('jp').some((a) => a.id === 'jaepa'));
  assert.ok(getAgreementsForCountry('sg').some((a) => a.id === 'safta_sadea'));
  assert.ok(getAgreementsForCountry('nl').some((a) => a.id === 'eu_au_minerals_fta'));
  assert.ok(getAgreementsForCountry('ru').some((a) => a.status === 'sanctioned'));

  const s = createWorld(22, null, 'train_minerals');

  // Russia is sanctioned and cannot be negotiated with
  const ruProfile = getCountryTradeProfile(s.countries.ru);
  assert.equal(ruProfile.sanctioned, true);
  const ruRes = applyOrder(s, { c: 'negotiate', cc: 'ru', give: 'pilbara_lithium', get: 'processed_revenue', tier: 1 });
  assert.equal(ruRes.ok, false);
  assert.match(ruRes.error || '', /Sanctioned/i);

  // Circular cash loop is blocked
  const circ = evaluateNegotiation(s.au, s.countries.jp, 'treasury_cofund', 'processed_revenue', 1);
  assert.equal(circ.ok, false);

  // Trade Pilbara Lithium -> EUV Lithography (NL), 2nm Wafers & HBM (TW), and CoWoS & Subsea (SG) + renegotiate US-AU Minerals & CPTPP Ch.14
  assert.equal(applyOrder(s, { c: 'negotiate', cc: 'nl', give: 'pilbara_lithium', get: 'euv_lithography', tier: 2 }).ok, true);
  assert.equal(s.au.supplyLinks.equipment, 1);
  assert.equal(applyOrder(s, { c: 'negotiate', cc: 'tw', give: 'pilbara_lithium', get: 'wafer_hbm_quota', tier: 2 }).ok, true);
  assert.equal(s.au.supplyLinks.fabs, 1);
  assert.equal(applyOrder(s, { c: 'negotiate', cc: 'sg', give: 'pilbara_lithium', get: 'cowos_subsea', tier: 1 }).ok, true);
  assert.equal(s.au.supplyLinks.packaging, 1);
  assert.equal(s.au.supplyLinks.subsea, 1);

  assert.equal(applyOrder(s, { c: 'end_round' }).ok, true);
  const p = s.pendingPressures[1];
  assert.equal(applyOrder(s, { c: 'edith_turn', letter: p.letter, kind: p.kind, targetCc: p.targetCc, dispatch: p.dispatch }).ok, true);

  assert.equal(applyOrder(s, { c: 'renegotiate', treaty: 'us_au_minerals' }).ok, true);
  assert.equal(applyOrder(s, { c: 'renegotiate', treaty: 'cptpp_ch14' }).ok, true);

  assert.equal(s.outcome?.result, 'win');
  assert.equal(replaysTheSame(makePlayRecord(s, true)), true);
});

test('Treaty Haggling table: 5x5 quadratic voting, French Sub Quote BATNA, blow-up status quo, and haggled Trump deal replay', () => {
  const s = createWorld(23, null, 'train_minerals');
  assert.equal(HAGGLE_SCENARIOS.us_au_minerals.name, 'Donald Trump');
  assert.equal(HAGGLE_SCENARIOS.us_au_minerals.theyWant.length, 5);
  assert.equal(HAGGLE_SCENARIOS.us_au_minerals.auWants.length, 5);

  // Path A: Blow-up test — push back hard & flash French Sub Quote until Trump walks out (status quo prevails)
  let blowSess = createHaggleSession('us_au_minerals', s.au);
  blowSess.partnerAllocs.pilbara_minerals = -2;
  blowSess.partnerAllocs.tech_stack_align = -2;
  blowSess = stepHaggle(blowSess, s.au);
  assert.ok(blowSess.patience < 60, 'pushback drains Trump patience');
  blowSess = pullOutsideOption(blowSess, 'french_sub_quote');
  assert.equal(blowSess.blownUp, true, 'French Sub Quote on low patience blows up the deal');
  assert.equal(blowSess.patience, 0);

  const sCollapse = createWorld(24, null, 'train_minerals');
  const dipBefore = sCollapse.au.diplomacy;
  const colRes = applyOrder(sCollapse, { c: 'haggle_collapse', treaty: 'us_au_minerals', reason: 'Trump walked out.' });
  assert.equal(colRes.ok, true);
  assert.equal(sCollapse.au.diplomacy, dipBefore - 1);
  assert.equal(sCollapse.au.treatiesRenegotiated.includes('us_au_minerals'), false, 'status quo prevails on blow-up');

  // Path B: Sovereign quadratic bargain — flexible on Pilbara (+2), push back on US Tech Stack (-1) & Super (-1), ask for Uncapped GPUs (+2) & Onshore Capital (+1)
  let sess = createHaggleSession('us_au_minerals', s.au);
  sess.partnerAllocs.pilbara_minerals = 2; // 4 pts
  sess.partnerAllocs.tech_stack_align = -1; // 1 pt
  sess.partnerAllocs.au_super_capital = -1; // 1 pt
  sess.auAllocs.tier1_gpu_quotas = 2; // 4 pts
  sess.auAllocs.onshore_processing = 1; // 1 pt
  assert.equal(quadraticPointsUsed(sess), 11, 'quadratic cost 4+1+1+4+1 = 11 pts');

  // Verify sovereignty danger warning triggers if caving on US Tech Stack
  const dangerCheck = computeHaggleTerms(s.au, { ...sess, partnerAllocs: { ...sess.partnerAllocs, tech_stack_align: 2 } });
  assert.ok(dangerCheck.dangerWarnings.length >= 1, 'flags danger when caving on US tech stack');

  // Pull parallel NL/JP Silicon Corridor (+16% lev, -20 pat) and table 2 rounds -> reaches >= 80% without blowing up
  sess = pullOutsideOption(sess, 'asml_rapidus_corridor');
  assert.equal(sess.blownUp, false);
  sess = stepHaggle(sess, s.au);
  sess = stepHaggle(sess, s.au);
  assert.equal(sess.blownUp, false);
  assert.ok(sess.compromise >= 80, `expected >= 80% compromise, got ${sess.compromise}%`);

  const terms = computeHaggleTerms(s.au, sess);
  assert.equal(terms.canAfford, true, terms.affordError || '');

  const minBefore = s.au.minerals;
  const res = applyOrder(s, {
    c: 'renegotiate',
    treaty: 'us_au_minerals',
    mineralsDelta: terms.mineralsDelta,
    budgetDelta: terms.budgetDelta,
    budgetGainDelta: terms.budgetGainDelta,
    diplomacyDelta: terms.diplomacyDelta,
    bonusUsDepDrop: terms.bonusUsDepDrop,
    consentDelta: terms.consentDelta,
    corpusDelta: terms.corpusDelta,
    tflopsDelta: terms.tflopsDelta,
  });
  assert.equal(res.ok, true, res.error || '');
  assert.equal(s.au.minerals, minBefore - (3 + 2), 'deducts exact quadratic Pilbara minerals');
  assert.equal(s.au.treatiesRenegotiated.includes('us_au_minerals'), true);
});

test('Phase 1 civic MP postcode lookup, mailto drafter, and Civic Points work against au-mps.json', () => {
  const dataPath = path.resolve(import.meta.dirname, '../../../site/public/data/au-mps.json');
  if (!fs.existsSync(dataPath)) return;
  const raw = fs.readFileSync(dataPath, 'utf8');
  const data = JSON.parse(raw) as AuMpDataset;

  assert.ok(Object.keys(data.mps).length >= 140, 'contains Federal MPs from APH Handbook API');
  assert.ok(Object.keys(data.postcodes).length >= 2500, 'contains Australian postcodes');

  // Single electorate lookup (2000 -> Sydney)
  const sydney = lookupMpByPostcode(data, '2000');
  assert.equal(sydney.length, 1);
  assert.equal(sydney[0].electorate, 'Sydney');
  assert.match(sydney[0].email, /@aph\.gov\.au$/);

  // Split postcode lookup (at least one postcode in dataset spans 2+ electorates)
  const splitPc = Object.keys(data.postcodes).find((pc) => (data.postcodes[pc] || []).length >= 2);
  assert.ok(splitPc, 'has multi-electorate split postcodes');
  assert.ok(lookupMpByPostcode(data, splitPc).length >= 2);

  // Invalid / partial postcode returns empty
  assert.deepEqual(lookupMpByPostcode(data, '20'), []);
  assert.deepEqual(lookupMpByPostcode(data, '0000'), []);

  // Personalized mailto: drafter
  const superMail = buildMpMailto('super_co_invest', sydney[0], '2000');
  assert.ok(superMail.href.startsWith('mailto:'));
  assert.match(decodeURIComponent(superMail.href), /Sydney \(2000\)/);
  assert.match(superMail.body, /A\$4\.1 trillion/);

  const scope2Mail = buildMpMailto('scope2_mandate', sydney[0], '2000');
  assert.match(scope2Mail.body, /1\. 100% Hourly Clean Additionality/);
  assert.match(scope2Mail.body, /5\. Peak-Stress Curtailment/);

  // Fallback letter without postcode
  const generic = buildPolicyLetter('scope2_mandate', null, '');
  assert.match(generic.body, /^Dear Representative,/);

  // Civic Mandate Points
  assert.equal(civicPointsTotal({ postcode: '2000', drafted: {} }), 0);
  assert.equal(
    civicPointsTotal({
      postcode: '2000',
      drafted: {
        super_co_invest: { electorate: 'Sydney', mpName: sydney[0].name, postcode: '2000', at: 1 },
        scope2_mandate: { electorate: 'Sydney', mpName: sydney[0].name, postcode: '2000', at: 2 },
      },
    }),
    200,
  );
});

test('Phase 2 campaign ?ref=/?focus= parsing, share cards, PII-free events, and journalist summary', () => {
  const params = parseCampaignParams('?ref=RenewEconomy%20Scope2!!&focus=scope2');
  assert.equal(params.ref, 'reneweconomy-scope2');
  assert.equal(params.focus, 'scope2');

  const share = buildShareLinks({
    origin: 'https://nothingup.org',
    ref: 'reneweconomy-scope2',
    policy: 'scope2_mandate',
    electorate: 'Sydney',
  });
  assert.equal(share.url, 'https://nothingup.org/play/masaq-risk?ref=reneweconomy-scope2&focus=scope2');
  assert.match(share.xHref, /^https:\/\/twitter\.com\/intent\/tweet\?/);
  assert.match(share.blueskyHref, /^https:\/\/bsky\.app\/intent\/compose\?/);
  assert.match(share.text, /in Sydney/);

  const embed = buildEmbedSnippet('https://nothingup.org', 'reneweconomy-scope2', 'scope2');
  assert.match(embed, /<iframe src="https:\/\/nothingup\.org\/play\/masaq-risk\?ref=reneweconomy-scope2&focus=scope2"/);

  // Strict PII-free event schema
  const ev1 = makeAnonCampaignEvent({ ref: 'reneweconomy-scope2', event: 'sim_started' });
  const ev2 = makeAnonCampaignEvent({
    ref: 'reneweconomy-scope2',
    event: 'mp_lookup',
    policy: 'scope2_mandate',
    electorate: 'Sydney',
  });
  const ev3 = makeAnonCampaignEvent({
    ref: 'reneweconomy-scope2',
    event: 'email_drafted',
    policy: 'scope2_mandate',
    electorate: 'Warringah',
  });
  const ev4 = makeAnonCampaignEvent({
    ref: 'reneweconomy-scope2',
    event: 'policy_enacted',
    policy: 'scope2_mandate',
  });
  assert.deepEqual(Object.keys(ev1).sort(), ['day', 'event', 'ref']);

  const summary = aggregateCampaignEvents([ev1, ev2, ev3, ev4], 'reneweconomy-scope2');
  assert.equal(summary.simsStarted, 1);
  assert.equal(summary.mpLookups, 1);
  assert.equal(summary.emailsDrafted, 1);
  assert.equal(summary.scope2Enacted, 1);
  assert.deepEqual(summary.uniqueElectorates, ['Sydney', 'Warringah']);

  const citable = buildCitableSummary(summary);
  assert.match(citable, /2 \/ 150 Australian federal electorates/);
  assert.match(citable, /zero PII/i);
});

test('Training 1 Gov AI Funding Pitch mini-game: dossier budget, red-flag traps, panel Q&A, gov_grant order & deterministic replay', () => {
  assert.equal(GOV_PROGRAMS.length, 4, '4 Australian Government AI funding programs');
  assert.ok(DOSSIER_CARDS.length >= 6, 'at least 6 dossier cards including traps');

  const s = createWorld(19, null, 'train_megawatts');
  // Decline the US trap so Sovereign IP synergy triggers
  assert.equal(applyOrder(s, { c: 'reject_offer', offerId: s.pendingOffer!.id }).ok, true);

  // 1. Trap card triggers red flag & drops readiness on NRF
  let sess = createGovFundingSession('nrf_crit_tech');
  sess = toggleDossierCard(sess, 'trap_us_api_resell');
  sess = answerPanelQuestion(sess, 'b');
  const badEval = evaluateGovPitch(s, sess);
  assert.equal(badEval.approved, false);
  assert.ok(badEval.redFlags.length >= 1, 'US API reseller shortcut triggers a red flag');
  assert.ok(badEval.totalReadiness < badEval.threshold);

  // Submitting a sub-threshold pitch to applyOrder is rejected
  const rejRes = applyOrder(s, {
    c: 'gov_grant',
    program: 'nrf_crit_tech',
    score: badEval.totalReadiness,
    budgetAwardB: badEval.budgetAwardB,
  });
  assert.equal(rejRes.ok, false);

  // 2. Build a compliant NRF dossier within 5 Evidence Pts + strong Q&A answer
  let good = createGovFundingSession('nrf_crit_tech');
  good = toggleDossierCard(good, 'matched_super'); // 2 pts
  good = toggleDossierCard(good, 'sovereign_ip_shield'); // 2 pts (+10% synergy for declining trap)
  good = toggleDossierCard(good, 'community_benefit'); // 1 pt -> 5/5 pts
  good = answerPanelQuestion(good, 'a'); // +15% & +A$0.5B co-invest upside
  const okEval = evaluateGovPitch(s, good);
  assert.equal(okEval.overBudget, false);
  assert.equal(okEval.pointsUsed, 5);
  assert.equal(okEval.approved, true);
  assert.ok(okEval.synergiesTriggered.length >= 1);
  assert.equal(okEval.budgetAwardB, 3.0);

  const budgetBefore = s.au.budgetB;
  const depBefore = s.au.usDependency;
  const claimRes = applyOrder(s, {
    c: 'gov_grant',
    program: 'nrf_crit_tech',
    score: okEval.totalReadiness,
    budgetAwardB: okEval.budgetAwardB,
  });
  assert.equal(claimRes.ok, true, claimRes.error || '');
  assert.equal(s.au.budgetB, Number((budgetBefore + 3.0).toFixed(2)));
  assert.equal(s.au.usDependency, depBefore - 3);
  assert.ok(s.au.govGrantsWon.includes('nrf_crit_tech'));

  // Duplicate claim is blocked
  const dupRes = applyOrder(s, {
    c: 'gov_grant',
    program: 'nrf_crit_tech',
    score: okEval.totalReadiness,
    budgetAwardB: okEval.budgetAwardB,
  });
  assert.equal(dupRes.ok, false);

  // 3. Also test R&DTI + NCRIS/CRC grant (adds budget, corpus & TF/W)
  let rdti = createGovFundingSession('rdti_ncris');
  rdti = toggleDossierCard(rdti, 'csiro_uni_crc'); // 2 pts
  rdti = toggleDossierCard(rdti, 'sovereign_ip_shield'); // 2 pts
  rdti = toggleDossierCard(rdti, 'rdti_open_efficiency'); // 1 pt
  rdti = answerPanelQuestion(rdti, 'a');
  const rdtiEval = evaluateGovPitch(s, rdti);
  assert.equal(rdtiEval.approved, true);
  const corpusBefore = s.au.corpus;
  const tfBefore = s.au.tflopsPerW;
  assert.equal(
    applyOrder(s, {
      c: 'gov_grant',
      program: 'rdti_ncris',
      score: rdtiEval.totalReadiness,
      budgetAwardB: rdtiEval.budgetAwardB,
    }).ok,
    true,
  );
  assert.equal(s.au.corpus, corpusBefore + 4);
  assert.equal(s.au.tflopsPerW, Number((tfBefore + 0.25).toFixed(2)));

  // Gov AI Funding is decoupled from Training 1 (moved into Training 4 Coalition & Full Campaign)
  const t1 = TRAINING_SCENARIOS.find((x) => x.id === 'train_megawatts')!;
  assert.equal(t1.steps.some((st) => st.id === 'win_gov_funding'), false);

  // Deterministic replay works with gov_grant orders
  const play = makePlayRecord(s, true);
  assert.equal(replaysTheSame(play), true);
  assert.ok(ORDER_KINDS.includes('gov_grant'));
});

test('NRF Co-Investor Registry & Ends of Inventions AI Startup Outreach drafter', () => {
  assert.ok(NRF_CO_INVESTORS.length >= 12, 'should include verified NRF co-investor network');
  for (const inv of NRF_CO_INVESTORS) {
    assert.ok(inv.nrfCoInvestments.length >= 1, `${inv.id} must cite at least one NRF co-investment`);
    assert.match(inv.website, /^https:\/\//, `${inv.id} website`);
    assert.match(inv.contactUrl, /^https:\/\//, `${inv.id} contactUrl`);
    assert.match(inv.emailHint, /@/, `${inv.id} emailHint`);
    for (const d of inv.nrfCoInvestments) {
      assert.match(d.sourceUrl, /^https:\/\//, `${inv.id}.${d.company} sourceUrl`);
    }
  }

  const mseq = NRF_INVESTOR_BY_ID.main_sequence;
  assert.ok(mseq, 'Main Sequence should be in registry');
  const pitch = buildStartupInvestorPitch(mseq, {
    startupName: 'Southern Cross AI',
    founderName: 'Ada',
    modelFocus: 'low-wattage Australian agricultural & civic models',
    targetRaiseAudM: '6',
  });
  assert.match(pitch.subject, /Southern Cross AI/);
  assert.match(pitch.subject, /Ends of Inventions/);
  assert.match(pitch.body, /Quantum Brilliance/);
  assert.match(pitch.body, /Ends of Inventions Labs/);
  assert.match(pitch.body, /investors\/nrf-au\.json/);

  const mailto = buildInvestorMailto(mseq, {
    startupName: 'Southern Cross AI',
    modelFocus: 'low-wattage Australian AI models',
    targetRaiseAudM: '6',
  });
  assert.match(mailto.href, /^mailto:pitch%40mseq\.vc\?subject=/);

  const issueUrl = buildNrfInvestorIssueUrl(mseq);
  assert.match(issueUrl, /github\.com\/Nothing-up\/reach-data\/issues\/new\?template=nrf-investor\.yml/);

  // Compute Pool pitch mode (NRF + Co-Investors + AU Data Centres + Efficiency Rating)
  const poolPitch = buildStartupInvestorPitch(mseq, {
    mode: 'compute_pool',
    startupName: 'Ends of Inventions Coalition',
    founderName: 'Justin',
    modelFocus: 'Australian 1B models',
    targetRaiseAudM: '2',
  });
  assert.match(poolPitch.subject, /A\$2M Australian Sovereign Compute Pool/);
  assert.match(poolPitch.body, /55 to 200\+ production-grade Australian 1B models/);
  assert.match(poolPitch.body, /Ends of Inventions Efficiency Standard/);
  assert.match(poolPitch.body, /datacentres\/au\.json/);

  // Local AU DC outreach invites Compute Pool partnership & Efficiency Rating
  const localDc = AU_DATACENTRES.find((d) => d.ownership !== 'foreign_us_cloud_act')!;
  const dcLetter = buildDcOutreachLetter(localDc);
  assert.match(dcLetter, /A\$2M Australian Sovereign Compute Pool/);
  assert.match(dcLetter, /Ends of Inventions Efficiency Rating/);
});

test('Australian subsea cables dataset & reach-data GitHub links', () => {
  assert.ok(AU_SUBSEA_CABLES.length >= 20, 'covers active and planned international AU subsea cables');
  assert.ok(AU_LANDING_HUBS.length >= 5, 'includes Sydney, Sunshine Coast, Perth, Darwin & Port Hedland');
  assert.match(REACH_SUBSEA_CABLES_URL, /github\.com\/Nothing-up\/reach-data\/blob\/main\/subsea-cables\/au\.json/);
  assert.match(buildSubseaCableIssueUrl(AU_SUBSEA_CABLES[0]), /template=subsea-cable\.yml/);
});

test('Training 4 (Coalition of the Willing): recruit NRF, co-investors, AU DCs & universities + real outreach emails', () => {
  const s = createWorld(44, null, 'train_coalition');
  assert.equal(s.scenario, 'train_coalition');

  // Cannot unlock NRF 1:1 matching before recruiting >= 2 co-investors
  const earlyNrf = applyOrder(s, { c: 'coalition_recruit', pillar: 'nrf' });
  assert.equal(earlyNrf.ok, false);

  // Recruit 2 proven NRF co-investors -> unlock 1:1 NRF match
  assert.equal(applyOrder(s, { c: 'coalition_recruit', pillar: 'investors', partnerId: 'main_sequence', partnerName: 'Main Sequence' }).ok, true);
  assert.equal(applyOrder(s, { c: 'coalition_recruit', pillar: 'investors', partnerId: 'blackbird', partnerName: 'Blackbird' }).ok, true);
  assert.equal(applyOrder(s, { c: 'coalition_recruit', pillar: 'nrf', partnerId: 'nrf', partnerName: 'NRF Board' }).ok, true);

  // Onboard 2 Australian-owned data centres
  assert.equal(applyOrder(s, { c: 'coalition_recruit', pillar: 'datacentres', partnerId: COALITION_AU_DCS[0].id, partnerName: COALITION_AU_DCS[0].operator }).ok, true);
  assert.equal(applyOrder(s, { c: 'coalition_recruit', pillar: 'datacentres', partnerId: COALITION_AU_DCS[1].id, partnerName: COALITION_AU_DCS[1].operator }).ok, true);

  // Partner with 3 Australian universities
  for (let i = 0; i < 3; i++) {
    assert.equal(applyOrder(s, { c: 'coalition_recruit', pillar: 'universities', partnerId: AU_UNIVERSITIES[i].id, partnerName: AU_UNIVERSITIES[i].short }).ok, true);
  }

  // Launch the 1B University Startup Cohort -> wins Training 4!
  assert.equal(applyOrder(s, { c: 'coalition_recruit', pillar: 'launch_cohort', partnerName: '1B Cohort' }).ok, true);
  assert.equal(s.outcome?.result, 'win');

  // Deterministic replay matches
  const replayed = replay(44, s.log, null, 'train_coalition');
  assert.equal(replayed.outcome?.result, 'win');
  assert.equal(replayed.au.coalition.cohortLaunched, true);

  // Verify real-world recruitment mailto drafters for all 4 Coalition pillars
  const nrfMail = buildNrfCoalitionMailto({ senderName: 'Justin', cohortSize: '100' });
  assert.match(nrfMail.href, /^mailto:enquiries%40nrf\.gov\.au\?subject=/);
  assert.match(nrfMail.body, /A\$25,000/);
  assert.match(nrfMail.body, /10% equity/);

  const invMail = buildCoalitionInvestorMailto(NRF_CO_INVESTORS[0], { senderName: 'Justin' });
  assert.match(invMail.body, /A\$250,000/);
  assert.match(invMail.body, /Ends of Invention/);

  const dcMail = buildCoalitionDcMailto(COALITION_AU_DCS[0], { senderName: 'Justin' });
  assert.match(dcMail.body, /A\$25,000/);

  const uniMail = buildCoalitionUniMailto(AU_UNIVERSITIES[0], { senderName: 'Justin' });
  assert.match(uniMail.body, /Nothing Up/);
  assert.match(uniMail.body, /tool calling, harness, and safety/);
});

test('AAA Phase 1: artRegistry maps every Tier-1, leader, 50 country plates, and 20 group crests to real files', () => {
  const pubDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../site/public');
  if (!fs.existsSync(pubDir)) return;
  const keys = [
    ...TIER1_ART_KEYS,
    ...LEADER_ART_KEYS,
    ...COUNTRY_ART_CCS.map((cc) => `country_${cc}`),
    ...GROUP_ART_SLUGS.map((slug) => `group_${slug}`),
  ];
  assert.ok(keys.length >= 90);
  for (const key of keys) {
    const rel = artUrlForKey(key);
    assert.ok(rel, `artUrlForKey(${key}) should resolve`);
    const abs = path.join(pubDir, rel.replace(/^\//, ''));
    assert.ok(fs.existsSync(abs), `expected art file on disk for ${key}: ${abs}`);
  }
});

test('AAA Phase 2: MapCamera spring zoom/flyTo and retained SVG static/dynamic layers', () => {
  const cam = new MapCamera(
    { x: 0, y: 0, w: 1080, h: 540 },
    { maxW: 1080, maxH: 540, minW: 270, worldW: 1080, worldH: 540 },
  );
  cam.zoomAt(0.5, 0.5, 0.5);
  assert.equal(cam.target.w, 540);
  for (let i = 0; i < 40; i++) cam.step(0.03);
  assert.ok(Math.abs(cam.current.w - 540) < 2, 'spring converges smoothly to target zoom');

  cam.flyToPoint(800, 300, 2.5, 0.5);
  for (let i = 0; i < 20; i++) cam.step(0.03);
  assert.ok(cam.isSettled(), 'flyTo settles cleanly after duration');

  const s = createWorld(7);
  const worldSvg = renderBoardSvg(s, 'nl', cam.current, true, null, 'tw');
  assert.match(worldSvg, /id="board-static"/);
  assert.match(worldSvg, /id="board-dynamic"/);
  assert.match(worldSvg, /class="world-shock"/);
  assert.match(worldSvg, /class="cable-pulse"/);

  const auSvg = renderAuGridSvg(s, 'all', null, null, 'all', null);
  assert.match(auSvg, /id="board-static"/);
  assert.match(auSvg, /id="board-dynamic"/);
});

test('AAA Phase 5: within-round Undo preserves deterministic replay and blocks irreversible boundaries', () => {
  const s = createWorld(19);
  assert.equal(canUndoLastOrder(s), null, 'nothing to undo at start');

  const startBudget = s.au.budgetB;
  const startActions = s.actionsLeft;
  assert.equal(applyOrder(s, { c: 'energy', project: 'pilbara_solar' }).ok, true);
  const undoable = canUndoLastOrder(s);
  assert.ok(undoable);
  assert.match(describeOrderShort(undoable.order), /Pilbara/i);

  const reverted = undoLastOrder(s, null)!;
  assert.ok(reverted);
  assert.equal(reverted.au.budgetB, startBudget);
  assert.equal(reverted.actionsLeft, startActions);
  assert.equal(reverted.au.energyBuilt.length, 0);
  assert.equal(reverted.log.length, 0);

  // Ending the round locks out undo across round boundary
  assert.equal(applyOrder(s, { c: 'end_round' }).ok, true);
  assert.equal(canUndoLastOrder(s), null, 'cannot undo after end_round');
  const p = s.pendingPressures[1];
  assert.equal(
    applyOrder(s, { c: 'edith_turn', letter: p.letter, kind: p.kind, targetCc: p.targetCc, dispatch: p.dispatch }).ok,
    true,
  );
  assert.equal(canUndoLastOrder(s), null, 'cannot undo Edith turn');

  // Re-apply an order in Round 2, undo it, and confirm replay contract still holds
  assert.equal(applyOrder(s, { c: 'deal', cc: 'nl', deal: 'minerals_equipment' }).ok, true);
  const afterUndo = undoLastOrder(s, null)!;
  assert.ok(afterUndo);
  assert.equal(afterUndo.au.supplyLinks.equipment, 0);
  const play = makePlayRecord(afterUndo, true, 'doctrine');
  assert.equal(replaysTheSame(play), true);
});

test('AAA Phase 5: extractRoundHistory & renderDebriefChartSvg produce a 4-pillar trajectory chart', () => {
  const s = createWorld(23);
  assert.equal(applyOrder(s, { c: 'energy', project: 'pilbara_solar' }).ok, true);
  assert.equal(applyOrder(s, { c: 'end_round' }).ok, true);
  const p = s.pendingPressures[1];
  assert.equal(
    applyOrder(s, { c: 'edith_turn', letter: p.letter, kind: p.kind, targetCc: p.targetCc, dispatch: p.dispatch }).ok,
    true,
  );
  const hist = extractRoundHistory(s.seed, s.log, null, s.scenario);
  assert.equal(hist.length, 2);
  assert.equal(hist[0].round, 1);
  assert.equal(hist[1].round, 2);
  assert.equal(hist[1].cleanGridPct, s.au.cleanGridPct);
  const svg = renderDebriefChartSvg(hist, 1.0);
  assert.match(svg, /class="debrief-svg"/);
  assert.match(svg, /Sovereign GW/);
  assert.match(svg, /US Dep %/);
});
