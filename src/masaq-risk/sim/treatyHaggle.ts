/**
 * Standardised, data-driven 5×5 Quadratic Haggling Engine for Masaq's Reach — Sovereign Australia.
 *
 * Every bilateral/plurilateral treaty negotiation is defined as a declarative `HaggleScenarioSpec`
 * (exported to `Nothing-up/reach-data/haggling/au.json`):
 *   - 5 Partner Priorities (`theyWant`, ordered 1..5): Concede (+1..+3) or Push Back (-1..-3) at quadratic cost n².
 *   - 5 Australian Priorities (`auWants`, ordered 1..5): Demand (+1..+3) at quadratic cost n².
 *   - Outside-Option Wildcards (BATNA, e.g. "French Nuclear Sub Quote"): massive leverage vs. Partner Patience hit.
 *   - Blow-Up Risk: if Partner Patience reaches 0%, talks collapse and the status quo prevails.
 *
 * Pure TypeScript with zero DOM or Node dependencies.
 */
import { TREATY_BY_ID } from './deals.ts';
import type { AustraliaState, TreatyId } from './types.ts';

export type PartnerAlloc = -3 | -2 | -1 | 0 | 1 | 2 | 3;
export type AuAlloc = 0 | 1 | 2 | 3;

export interface PartnerPriorityItem {
  id: string;
  rank: 1 | 2 | 3 | 4 | 5;
  label: string;
  short: string;
  /** How strongly the partner values conceding on this item (per level). */
  partnerWeight: number;
  /** Patience hit if Australia pushes back (-1..-3) on this item (per level). */
  pushbackAnger: number;
  /** Sovereignty danger level if Australia concedes (+1..+3). */
  danger: 'safe' | 'caution' | 'high';
  dangerNote: string;
  /** Real AU resource/metric impacts per positive concession level (+1..+3). */
  concedeMinerals?: number;
  concedeBudget?: number;
  concedeDiplomacy?: number;
  concedeUsDepSpike?: number;
  concedeConsentDrop?: number;
  /** Bonus AU sovereignty protection per negative pushback level (-1..-3). */
  pushbackUsDepDrop?: number;
  pushbackConsentGain?: number;
}

export interface AuPriorityItem {
  id: string;
  rank: 1 | 2 | 3 | 4 | 5;
  label: string;
  short: string;
  /** How much asking for this item pushes back on partner compromise (per level). */
  partnerResistance: number;
  /** Patience drain per level demanded. */
  askAnger: number;
  note: string;
  /** Real AU rewards per level (+1..+3) when the treaty is signed. */
  rewardUsDepDrop?: number;
  rewardBudgetGain?: number;
  rewardConsentGain?: number;
  rewardCorpusGain?: number;
  rewardTflopsGain?: number;
}

export interface OutsideOptionSpec {
  id: string;
  label: string;
  short: string;
  /** Immediate compromise leverage boost (%). */
  compromiseBoost: number;
  /** Patience hit to counterpart (negative number, e.g. -45). */
  patienceHit: number;
  /** Optional AU ask id whose resistance is halved once this option is flashed. */
  boostsAuAskId?: string;
  auQuote: string;
  counterQuote: string;
  blowUpQuote: string;
}

export interface HaggleScenarioSpec {
  treatyId: TreatyId;
  leaderId: string;
  portraitKey: string;
  name: string;
  role: string;
  eyebrow: string;
  borderTone: 'bad' | 'warn' | 'cyan' | 'ok';
  openingQuote: string;
  startingCompromise: number;
  startingPatience: number;
  theyWant: PartnerPriorityItem[];
  auWants: AuPriorityItem[];
  outsideOptions: OutsideOptionSpec[];
  counterLevers: {
    tough: { label: string; quote: string };
    anger: { label: string; quote: string };
    concede: { label: string; quote: string };
    dealReady: { label: string; quote: string };
    blownUp: { label: string; quote: string };
  };
}

export interface HaggleExchange {
  round: number;
  auMove: string;
  counterLever: string;
  counterQuote: string;
  compDelta: number;
  patDelta: number;
}

export interface HaggleSession {
  treatyId: TreatyId;
  round: number;
  compromise: number; // 0..100 (>= 80 allows signing)
  patience: number; // 0..100 (<= 0 blows up the deal -> status quo prevails)
  blownUp: boolean;
  budgetPoints: number;
  partnerAllocs: Record<string, PartnerAlloc>;
  auAllocs: Record<string, AuAlloc>;
  usedOutsideOptions: string[];
  activeCounterLever: string;
  history: HaggleExchange[];
  lastQuote: string;
}

export interface HaggleTermsPreview {
  pointsUsed: number;
  pointsMax: number;
  overBudget: boolean;
  mineralsDelta: number;
  budgetDelta: number;
  budgetGainDelta: number;
  diplomacyDelta: number;
  bonusUsDepDrop: number;
  consentDelta: number;
  corpusDelta: number;
  tflopsDelta: number;
  totalMinerals: number;
  totalBudget: number;
  totalDiplomacy: number;
  dangerWarnings: string[];
  canAfford: boolean;
  affordError: string | null;
}

export const US_AU_SCENARIO: HaggleScenarioSpec = {
  treatyId: 'us_au_minerals',
  leaderId: 'trump',
  portraitKey: 'leader_trump',
  name: 'Donald Trump',
  role: 'President of the United States · Washington',
  eyebrow: 'QUADRATIC HAGGLING TABLE · US–AUSTRALIA CRITICAL MINERALS & AI COMPACT',
  borderTone: 'bad',
  openingQuote:
    '“You want tariff relief, uncapped Blackwell GPUs, and onshore processing capital? Show me Pilbara lithium, US cloud alignment, and Australian super capital — otherwise I’m keeping the tariff lever pulled.”',
  startingCompromise: 32,
  startingPatience: 80,
  theyWant: [
    {
      id: 'pilbara_minerals',
      rank: 1,
      label: 'Pilbara Lithium & Rare Earths',
      short: 'Pilbara Lithium',
      partnerWeight: 18,
      pushbackAnger: 14,
      danger: 'safe',
      dangerNote: 'Flexible AU surplus — safe to concede in exchange for sovereign gains.',
      concedeMinerals: 1,
    },
    {
      id: 'aukus_basing',
      rank: 2,
      label: 'Indo-Pacific Basing & AUKUS Subs',
      short: 'Basing & AUKUS',
      partnerWeight: 14,
      pushbackAnger: 16,
      danger: 'caution',
      dangerNote: 'High strategic weight in Washington; costs diplomatic headroom if conceded.',
      concedeDiplomacy: 1,
    },
    {
      id: 'tech_stack_align',
      rank: 3,
      label: 'US Tech-Stack Alignment (CLOUD Act)',
      short: 'US Tech Stack',
      partnerWeight: 15,
      pushbackAnger: 12,
      danger: 'high',
      dangerNote: 'DANGER: Caving entrenches US hyperscaler hegemony & erodes citizens’ data rights. Push back!',
      concedeUsDepSpike: 6,
      concedeConsentDrop: 5,
      pushbackUsDepDrop: 2,
      pushbackConsentGain: 2,
    },
    {
      id: 'digital_rules',
      rank: 4,
      label: 'No Digital Tax / No Local Compute Rule',
      short: 'US Digital Rules',
      partnerWeight: 11,
      pushbackAnger: 10,
      danger: 'high',
      dangerNote: 'DANGER: Limits Australia’s right to mandate local sovereign compute & fair tax.',
      concedeUsDepSpike: 4,
      concedeConsentDrop: 3,
      pushbackUsDepDrop: 1,
      pushbackConsentGain: 1,
    },
    {
      id: 'au_super_capital',
      rank: 5,
      label: 'AU Superannuation Capital Flowing North',
      short: 'AU Super Capital',
      partnerWeight: 12,
      pushbackAnger: 9,
      danger: 'high',
      dangerNote: 'DANGER: Drains Australia’s A$4.1T super pool into US hyperscalers instead of local builds. Push back!',
      concedeBudget: 1.5,
      pushbackUsDepDrop: 1,
    },
  ],
  auWants: [
    {
      id: 'tariff_exemptions',
      rank: 1,
      label: 'Tariff Exemptions & Market Stability',
      short: 'Tariff Relief',
      partnerResistance: 6,
      askAnger: 5,
      note: 'Blocks 10–25% unilateral US tariffs on AU minerals & exports.',
      rewardUsDepDrop: 1,
      rewardBudgetGain: 0.5,
    },
    {
      id: 'tier1_gpu_quotas',
      rank: 2,
      label: 'Tier-1 GPU & Non-Exclusive Fab Quotas',
      short: 'Uncapped GPUs',
      partnerResistance: 8,
      askAnger: 7,
      note: 'Guaranteed Blackwell/Rubin allocation outside US hyperscaler queues.',
      rewardUsDepDrop: 2,
      rewardTflopsGain: 0.15,
    },
    {
      id: 'onshore_processing',
      rank: 3,
      label: 'Onshore Processing Capital (IRA / EXIM)',
      short: 'Onshore Capital',
      partnerResistance: 7,
      askAnger: 5,
      note: 'Funds WA/NT lithium & rare-earth refining onshore (+A$B).',
      rewardBudgetGain: 1.0,
    },
    {
      id: 'cloud_act_carveout',
      rank: 4,
      label: 'Sovereign Data & CLOUD Act Carve-Out',
      short: 'CLOUD Carve-Out',
      partnerResistance: 9,
      askAnger: 8,
      note: 'Protects Australian public, health & First Nations data from US subpoenas.',
      rewardUsDepDrop: 2,
      rewardConsentGain: 3,
    },
    {
      id: 'aukus_itar_reform',
      rank: 5,
      label: 'AUKUS Delivery & ITAR Tech Transfer',
      short: 'ITAR Reform',
      partnerResistance: 7,
      askAnger: 6,
      note: 'Cuts ITAR red tape on Australian AI & quantum firms under Pillar II.',
      rewardCorpusGain: 2,
      rewardUsDepDrop: 1,
    },
  ],
  outsideOptions: [
    {
      id: 'french_sub_quote',
      label: 'Request French Nuclear Sub Quote (Paris)',
      short: 'French Sub Quote',
      compromiseBoost: 26,
      patienceHit: -45,
      boostsAuAskId: 'aukus_itar_reform',
      auQuote: 'Canberra quietly solicits a fresh Barracuda nuclear submarine quote from Paris.',
      counterQuote:
        '“Are you kidding me?! Calling Paris behind our back after AUKUS?! That’s a dangerous game, Canberra — you’ve got my attention, but one more stunt and I walk out of this room!”',
      blowUpQuote:
        '“French submarines?! Total disgrace! Talks are OVER. Keep your minerals, keep the tariffs, and good luck getting a single GPU rack out of Washington!”',
    },
    {
      id: 'asml_rapidus_corridor',
      label: 'Float Parallel ASML / Rapidus Corridor (NL/JP)',
      short: 'NL/JP Silicon Corridor',
      compromiseBoost: 16,
      patienceHit: -20,
      boostsAuAskId: 'tier1_gpu_quotas',
      auQuote: 'Australia tables a parallel critical-minerals-for-lithography memorandum with The Hague & Tokyo.',
      counterQuote:
        '“Talking to the Dutch and Japanese about bypassing our cloud stack? Smart, I’ll give you that — makes me take your GPU quota ask seriously, though I don’t love it.”',
      blowUpQuote:
        '“Go buy your chips from Europe then! We’re done here — status quo stands!”',
    },
    {
      id: 'firb_soci_review',
      label: 'Invoke FIRB & SOCI Act Public Review',
      short: 'FIRB / SOCI Review',
      compromiseBoost: 12,
      patienceHit: -14,
      boostsAuAskId: 'cloud_act_carveout',
      auQuote: 'Treasury signals foreign hyperscaler campuses face strict FIRB & SOCI Act sovereignty conditions.',
      counterQuote:
        '“Threatening AWS and Microsoft with national-security reviews? Fine — put real Pilbara lithium on the table and we’ll talk about your carve-out.”',
      blowUpQuote:
        '“Hostile regulation against American tech! This table is closed — no deal!”',
    },
  ],
  counterLevers: {
    tough: {
      label: '25% Tariff Threat & Blackwell Quota Hold',
      quote: '“Not enough Pilbara lithium on the table and you’re pushing back on my cloud stack? I’m keeping the 25% tariff threat and Blackwell quota hold pulled.”',
    },
    anger: {
      label: 'CLOUD Act & AUKUS Review Warning',
      quote: '“You’re testing my patience, Canberra. Push back on tech alignment AND super capital without giving me real minerals and I’ll walk!”',
    },
    concede: {
      label: 'Eases Tariff Threat · Opens IRA Terms',
      quote: '“Now we’re getting somewhere. That Pilbara supply is real — give me one more nudge and we can close a deal.”',
    },
    dealReady: {
      label: 'Sharpie Ready · Signs Upgraded Compact',
      quote: '“Alright, Canberra — tough negotiators, I respect that. Lock in the Pilbara lithium and I’ll sign off on your processing capital and carve-outs.”',
    },
    blownUp: {
      label: 'Walked Out · Status Quo Prevails',
      quote: '“This deal is DEAD! You pushed too far. Status quo prevails — tariffs stay on the table and Canberra gets nothing.”',
    },
  },
};

/** Helper to construct a standardised 5×5 spec for any treaty quickly from compact data. */
function makeStandardSpec(cfg: {
  treatyId: TreatyId;
  leaderId: string;
  portraitKey: string;
  name: string;
  role: string;
  eyebrow: string;
  borderTone: 'bad' | 'warn' | 'cyan' | 'ok';
  openingQuote: string;
  startingCompromise: number;
  startingPatience: number;
  theyWant: [string, string, 'safe' | 'caution' | 'high', string][];
  auWants: [string, string, string][];
  outsideOptions: [string, string, number, number, string][];
  dealReadyQuote: string;
  blownUpQuote: string;
}): HaggleScenarioSpec {
  const weights = [17, 14, 13, 11, 10];
  return {
    treatyId: cfg.treatyId,
    leaderId: cfg.leaderId,
    portraitKey: cfg.portraitKey,
    name: cfg.name,
    role: cfg.role,
    eyebrow: cfg.eyebrow,
    borderTone: cfg.borderTone,
    openingQuote: cfg.openingQuote,
    startingCompromise: cfg.startingCompromise,
    startingPatience: cfg.startingPatience,
    theyWant: cfg.theyWant.map(([id, short, danger, dangerNote], idx) => ({
      id,
      rank: (idx + 1) as 1 | 2 | 3 | 4 | 5,
      label: short,
      short,
      partnerWeight: weights[idx],
      pushbackAnger: 12 - idx,
      danger,
      dangerNote,
      concedeMinerals: idx === 0 ? 1 : 0,
      concedeBudget: idx === 4 && danger === 'high' ? 1.0 : 0,
      concedeDiplomacy: idx === 1 ? 1 : 0,
      concedeUsDepSpike: danger === 'high' ? 4 : 0,
      concedeConsentDrop: danger === 'high' ? 3 : 0,
      pushbackUsDepDrop: danger === 'high' ? 2 : 0,
      pushbackConsentGain: danger === 'high' ? 1 : 0,
    })),
    auWants: cfg.auWants.map(([id, short, note], idx) => ({
      id,
      rank: (idx + 1) as 1 | 2 | 3 | 4 | 5,
      label: short,
      short,
      partnerResistance: 6 + (idx % 3),
      askAnger: 5 + (idx % 2),
      note,
      rewardUsDepDrop: idx < 3 ? 1 : 2,
      rewardBudgetGain: idx === 2 ? 0.8 : 0,
      rewardConsentGain: idx === 3 ? 2 : 0,
      rewardTflopsGain: idx === 1 ? 0.12 : 0,
      rewardCorpusGain: idx === 4 ? 2 : 0,
    })),
    outsideOptions: cfg.outsideOptions.map(([id, short, boost, patHit, counterQuote], idx) => ({
      id,
      label: short,
      short,
      compromiseBoost: boost,
      patienceHit: patHit,
      boostsAuAskId: cfg.auWants[idx]?.[0],
      auQuote: `Canberra tables outside option: ${short}.`,
      counterQuote,
      blowUpQuote: cfg.blownUpQuote,
    })),
    counterLevers: {
      tough: {
        label: 'Holds Back Key Clause',
        quote: '“We need clearer Australian commitments before signing off on sovereign carve-outs.”',
      },
      anger: {
        label: 'Negotiation Friction Rising',
        quote: '“Pushing back across the board without offering mineral or diplomatic flexibility risks collapsing these talks.”',
      },
      concede: {
        label: 'Drafts Compromise Text',
        quote: '“Constructive — that moves the text meaningfully closer to signature.”',
      },
      dealReady: {
        label: 'Ready to Sign',
        quote: cfg.dealReadyQuote,
      },
      blownUp: {
        label: 'Talks Collapsed · Status Quo Prevails',
        quote: cfg.blownUpQuote,
      },
    },
  };
}

export const HAGGLE_SCENARIOS: Record<TreatyId, HaggleScenarioSpec> = {
  us_au_minerals: US_AU_SCENARIO,
  cptpp_ch14: makeStandardSpec({
    treatyId: 'cptpp_ch14',
    leaderId: 'takaichi',
    portraitKey: 'leader_takaichi',
    name: 'Sanae Takaichi',
    role: 'Prime Minister of Japan · CPTPP General Review Co-Chair',
    eyebrow: 'QUADRATIC HAGGLING TABLE · CPTPP CHAPTER 14 (2026 GENERAL REVIEW)',
    borderTone: 'warn',
    openingQuote:
      '“Chapter 14 protects cross-border cloud trade across eleven nations. Show Tokyo how Australia’s Sovereign Compute Carve-Out strengthens allied silicon supply.”',
    startingCompromise: 40,
    startingPatience: 88,
    theyWant: [
      ['jp_minerals', 'Pilbara Lithium & LNG Security', 'safe', 'Reliable AU energy & mineral supply for Japanese industry.'],
      ['jp_data_flow', 'Trusted Cross-Border Data Flow', 'caution', 'Keep commercial data flowing while protecting sovereign workloads.'],
      ['jp_cloud_open', 'Unrestricted Foreign Cloud Entry', 'high', 'DANGER: Undermines local sovereign compute mandates. Push back!'],
      ['jp_rapidus_cap', 'Joint Rapidus Co-Investment', 'caution', 'Co-funding Hokkaido advanced fabs.'],
      ['jp_standards', 'Mutual AI Compliance Rules', 'safe', 'Harmonised safety and audit standards.'],
    ],
    auWants: [
      ['au_local_compute', 'Sovereign Compute Carve-Out', 'Legal right to mandate onshore sovereign AI facilities.'],
      ['au_photoresist', 'Photoresist & Wafer Access', 'Direct Japanese fab tooling & chemical supply.'],
      ['au_osat_subsea', 'CPTPP OSAT & Subsea Corridor', 'Diversified packaging and subsea cable links.'],
      ['au_provenance', 'Copyright & Provenance Clause', 'Protects Australia’s Oct 2025 copyright-consent rule.'],
      ['au_open_evals', 'Open-Weight Safety Exchange', 'Shared open-weight research & benchmarks.'],
    ],
    outsideOptions: [
      ['rcep_pivot', 'Prioritise RCEP Ch.12 Track', 18, -22, '“Moving compute standards through RCEP instead? Tokyo hears you — let’s settle Ch.14 here.”'],
      ['eu_ai_act_align', 'Align with EU AI Act Standards', 14, -15, '“European provenance rules would reshape regional trade — let’s find a CPTPP middle ground.”'],
    ],
    dealReadyQuote: '“Agreed. Japan co-sponsors Australia’s Sovereign Compute & Provenance Carve-Out under CPTPP Chapter 14.”',
    blownUpQuote: '“CPTPP consensus has broken down — the 2018 Chapter 14 text remains unchanged.”',
  }),
  rcep_ch12: makeStandardSpec({
    treatyId: 'rcep_ch12',
    leaderId: 'xi',
    portraitKey: 'leader_xi',
    name: 'Xi Jinping',
    role: 'President of China · RCEP Silicon & Refining Table',
    eyebrow: 'QUADRATIC HAGGLING TABLE · RCEP CHAPTER 12 SILICON CORRIDOR',
    borderTone: 'warn',
    openingQuote:
      '“Ninety percent of Pilbara spodumene still sails to our refineries. Balance your requests for regional HBM and wafer corridors with steady Australian supply.”',
    startingCompromise: 36,
    startingPatience: 82,
    theyWant: [
      ['cn_spodumene', 'Pilbara Spodumene & Iron Ore', 'safe', 'Australia’s core mineral export leverage.'],
      ['cn_no_decouple', 'No Blanket Tech Decoupling', 'caution', 'Keeps open-weight & clean-grid trade open.'],
      ['cn_refining_lock', 'Exclusive Raw-Ore Refining Lock', 'high', 'DANGER: Locks Australia into digging & shipping raw ore forever. Push back!'],
      ['cn_grid_bess', 'LFP Grid Battery Market Access', 'safe', 'Accelerates AU clean grid buildout.'],
      ['cn_ev_access', 'Open Clean-Tech & EV Tariffs', 'caution', 'Trade-off with local manufacturing policy.'],
    ],
    auWants: [
      ['au_hbm_corridor', 'Korea–Japan–ASEAN HBM Corridor', 'Locks in RCEP wafer & HBM memory allocations.'],
      ['au_no_coercion', 'Anti-Coercion Trade Safeguard', 'Protects AU exports from sudden customs freezes.'],
      ['au_lfp_supply', 'Discounted Grid BESS Supply', 'Cuts cost of Australian clean firming projects.'],
      ['au_open_weights', 'Open-Weight Model Interop', 'Auditable open-weight research exchange.'],
      ['au_local_refine', 'Onshore Refining Non-Interference', 'Preserves AU right to refine lithium onshore.'],
    ],
    outsideOptions: [
      ['quad_minerals_bypass', 'Divert Ore to Quad Refineries', 20, -28, '“Routing Pilbara supply through Quad refineries is a bold threat — let’s negotiate seriously.”'],
      ['eu_green_metals', 'Sign EU Green-Metals Pact', 14, -18, '“Europe wants your lithium too — Beijing will adjust terms to keep trade flowing.”'],
    ],
    dealReadyQuote: '“Pragmatic. RCEP Chapter 12 is upgraded — Australia secures Indo-Pacific HBM and wafer corridor access.”',
    blownUpQuote: '“Talks have stalled. RCEP Chapter 12 remains at baseline — refining bottlenecks persist.”',
  }),
  quad_tech: makeStandardSpec({
    treatyId: 'quad_tech',
    leaderId: 'modi',
    portraitKey: 'leader_modi',
    name: 'Narendra Modi',
    role: 'Prime Minister of India · Quad Technology Dialogue',
    eyebrow: 'QUADRATIC HAGGLING TABLE · QUAD TECH & CRITICAL MINERALS PACT',
    borderTone: 'cyan',
    openingQuote:
      '“India and Australia share the same goal: a sovereign third corridor across the Indian Ocean. Let’s balance minerals, open models, and subsea cables.”',
    startingCompromise: 44,
    startingPatience: 90,
    theyWant: [
      ['in_lithium', 'Zero-Tariff Pilbara Lithium', 'safe', 'Strengthens AI-ECTA & Indian battery manufacturing.'],
      ['in_talent', 'AI Engineering Mobility Visas', 'safe', 'Pools Indian and Australian AI engineering talent.'],
      ['in_dpi_align', 'Shared Digital Public Infra', 'safe', 'Open-source civic tech interoperability.'],
      ['in_us_cloud_mirror', 'US-Led Quad Cloud Standard', 'high', 'DANGER: Pulls the Quad back into US hyperscaler lock-in. Push back!'],
      ['in_cofund', 'Joint Subsea Cable Capital', 'caution', 'Co-investing in Perth–Chennai fibre.'],
    ],
    auWants: [
      ['au_jp_equip', 'Japanese EUV & Fab Tooling', 'Unlocks equipment supply link via Quad partner Japan.'],
      ['au_open_commons', 'Open-Weight Model Commons', 'Co-trains practical open models with Indian labs.'],
      ['au_perth_chennai', 'Perth–Chennai Subsea Link', 'Redundant Indian Ocean fibre corridor.'],
      ['au_consent_dpi', 'Consented Civic Corpus Exchange', 'Expands audited public datasets.'],
      ['au_mineral_value', 'Joint Onshore Mineral Refining', 'Shared critical-mineral processing outside monopolies.'],
    ],
    outsideOptions: [
      ['asean_subsea_alt', 'Route via ASEAN SADEA First', 15, -18, '“India wants the Indian Ocean corridor anchored in Perth — let’s move faster on Quad terms.”'],
    ],
    dealReadyQuote: '“Done! The Quad Tech Pact unlocks sovereign equipment and open-weight research across our democracies.”',
    blownUpQuote: '“Quad ministers could not reach consensus — high-level principles remain non-binding.”',
  }),
  aukus_p2: makeStandardSpec({
    treatyId: 'aukus_p2',
    leaderId: 'starmer',
    portraitKey: 'leader_starmer',
    name: 'Keir Starmer',
    role: 'Prime Minister of the United Kingdom · Whitehall',
    eyebrow: 'QUADRATIC HAGGLING TABLE · AUKUS PILLAR II SOVEREIGN RECIPROCITY',
    borderTone: 'cyan',
    openingQuote:
      '“Whitehall backs onshore sovereign compute and UK AISI open-eval reciprocity, provided Canberra brings real diplomatic weight to align all three capitals.”',
    startingCompromise: 44,
    startingPatience: 90,
    theyWant: [
      ['uk_minerals', 'Allied Critical Minerals Supply', 'safe', 'Resilient Commonwealth supply chain.'],
      ['uk_aisi_align', 'UK AISI Safety Eval Alignment', 'safe', 'Joint open safety testing.'],
      ['uk_us_cloud_def', 'Proprietary US Defence Cloud', 'high', 'DANGER: Locks Australian defence AI onto US-controlled weights. Push back!'],
      ['uk_ip_share', 'Joint Quantum & Edge R&D', 'caution', 'Shared defence-tech IP framework.'],
      ['uk_cofund', 'Pillar II Co-Investment', 'caution', 'Joint R&D budget contribution.'],
    ],
    auWants: [
      ['au_sovereign_keys', 'Onshore Sovereign Key Guarantee', 'All AUKUS AI workloads run on Australian-held keys.'],
      ['au_aisi_recip', 'UK AISI Open-Eval Reciprocity', 'Unlocks open research link & safety benchmarks.'],
      ['au_itar_waiver', 'Frictionless Export-Control Waiver', 'Removes ITAR bottlenecks on AU labs.'],
      ['au_provenance_rec', 'Provenance Act Recognition', 'Aligns AUKUS with Australia’s consent law.'],
      ['au_arm_design', 'ARM / Custom Silicon Access', 'Supports domestic edge-AI chip design.'],
    ],
    outsideOptions: [
      ['eu_safety_coop', 'Partner with EU AI Office First', 16, -20, '“London wants Canberra at the heart of AISI — let’s lock in sovereign key guarantees now.”'],
    ],
    dealReadyQuote: '“Agreed. AUKUS Pillar II now enshrines onshore sovereign compute and UK AISI reciprocity.”',
    blownUpQuote: '“Pillar II talks adjourned without reform — defence AI stays tilted toward proprietary US clouds.”',
  }),
  sadea_sg: makeStandardSpec({
    treatyId: 'sadea_sg',
    leaderId: 'wong',
    portraitKey: 'leader_wong',
    name: 'Lawrence Wong',
    role: 'Prime Minister of Singapore · SADEA Table',
    eyebrow: 'QUADRATIC HAGGLING TABLE · SADEA SUBSEA & OSAT HUB',
    borderTone: 'cyan',
    openingQuote:
      '“Singapore has the subsea cables and OSAT packaging; Australia has gigawatts of surplus sun. Let’s agree on the clean-power and packaging split.”',
    startingCompromise: 48,
    startingPatience: 92,
    theyWant: [
      ['sg_suncable', 'SunCable Clean Power Corridor', 'safe', 'Exports surplus northern Australian solar.'],
      ['sg_digital_flow', 'Seamless ASEAN Digital Trade', 'safe', 'Deepens SADEA interoperability.'],
      ['sg_hub_exclusivity', 'Singapore-Only Cloud Routing', 'high', 'DANGER: Keeps compute value offshore instead of onshore in AU. Push back!'],
      ['sg_green_finance', 'Joint Green-Economy Capital', 'caution', 'Co-investment in clean infrastructure.'],
      ['sg_minerals', 'Refined Battery Minerals', 'safe', 'Supports regional clean-tech storage.'],
    ],
    auWants: [
      ['au_osat_slots', 'Dedicated OSAT Packaging Slots', 'Unlocks packaging supply link outside single-country queues.'],
      ['au_subsea_div', 'Perth–Darwin–SG Subsea Redundancy', 'Unlocks resilient subsea cable link.'],
      ['au_clean_hub', 'Onshore AU Clean-Firmed Clusters', 'Routes ASEAN workloads to Australian-owned clean DCs.'],
      ['au_open_corpus', 'ASEAN–AU Consented Corpus', 'Expands regional language & research datasets.'],
      ['au_green_cap', 'Temasek / Super Co-Finance', 'Mobilises joint sovereign infrastructure capital.'],
    ],
    outsideOptions: [
      ['my_penang_direct', 'Direct Penang OSAT Accord (MY)', 16, -18, '“Malaysia is a great partner too, but Singapore offers unmatched subsea reach — let’s close SADEA.”'],
    ],
    dealReadyQuote: '“Signed. SADEA is upgraded into a Perth–Singapore Sovereign Subsea and OSAT Hub.”',
    blownUpQuote: '“SADEA upgrade paused — existing MOU continues without dedicated OSAT or subsea capacity.”',
  }),
  apec_ai_2026: makeStandardSpec({
    treatyId: 'apec_ai_2026',
    leaderId: 'carney',
    portraitKey: 'leader_carney',
    name: 'Mark Carney',
    role: 'Prime Minister of Canada · APEC Open-AI Co-Sponsor',
    eyebrow: 'QUADRATIC HAGGLING TABLE · APEC AI INITIATIVE (2026–2030)',
    borderTone: 'ok',
    openingQuote:
      '“Middle powers win when we pool clean energy, pension capital, and open-weight research. Let’s operationalise the APEC AI Initiative.”',
    startingCompromise: 48,
    startingPatience: 92,
    theyWant: [
      ['ca_minerals', 'Joint Critical-Minerals Standard', 'safe', 'Aligned clean-mining provenance.'],
      ['ca_open_weights', 'Shared Open-Weight Benchmarks', 'safe', 'Mila/Vector + CSIRO Data61 collaboration.'],
      ['ca_super_pool', 'Cross-Border Pension Mandate', 'caution', 'Keep majority of AU super onshore while co-investing selectively.'],
      ['ca_us_compat', 'USMCA-Aligned Cloud Clause', 'high', 'DANGER: Imports US hyperscaler cloud defaults. Push back!'],
      ['ca_clean_grid', 'Hydro + Solar Grid Exchange', 'safe', 'Shared clean-firming engineering.'],
    ],
    auWants: [
      ['au_apec_corpus', 'Asia-Pacific Consented Corpus', 'Adds +6 consented corpus & open research link.'],
      ['au_open_stack', 'Open-Weights Charter', 'Cuts US frontier API dependency across APEC.'],
      ['au_indigenous_ai', 'Indigenous Data Stewardship', 'Protects First Nations & Pacific custodian consent.'],
      ['au_pension_local', 'Onshore Sovereign Co-Invest', 'Keeps super capital anchored in local DCs.'],
      ['au_safety_eval', 'Shared Red-Team Evaluations', 'Raises auditability and consent integrity.'],
    ],
    outsideOptions: [
      ['commonwealth_track', 'Launch via Commonwealth First', 14, -15, '“Canada is in both tables — let’s anchor this across all 21 APEC economies right now.”'],
    ],
    dealReadyQuote: '“Deal struck. The APEC Open-Weights and Consented Corpus Exchange is active.”',
    blownUpQuote: '“APEC consensus slipped — the 2026–2030 AI framework remains un-operationalised.”',
  }),
  five_eyes_ai: makeStandardSpec({
    treatyId: 'five_eyes_ai',
    leaderId: 'starmer',
    portraitKey: 'leader_starmer',
    name: 'Keir Starmer',
    role: 'Prime Minister of the United Kingdom · Five Eyes AI Desk',
    eyebrow: 'QUADRATIC HAGGLING TABLE · FIVE EYES JOINT AI SECURITY GUIDANCE',
    borderTone: 'cyan',
    openingQuote:
      '“Five Eyes guidance currently assumes externally hosted US frontier models. Let’s negotiate an Onshore Sovereign Auditability standard.”',
    startingCompromise: 46,
    startingPatience: 90,
    theyWant: [
      ['fvey_cyber', 'Unified Cyber Audit Logging', 'safe', 'Stronger shared security posture.'],
      ['fvey_intel_share', 'Allied Model Threat Intel', 'safe', 'Shared vulnerability disclosures.'],
      ['fvey_us_api', 'US Frontier API Default', 'high', 'DANGER: Cements foreign closed-model dependence in government. Push back!'],
      ['fvey_cloud_act', 'Cross-Border Data Access', 'high', 'DANGER: Weakens domestic privacy & custodian rights. Push back!'],
      ['fvey_cofund', 'Joint Red-Teaming Budget', 'caution', 'Shared evaluation funding.'],
    ],
    auWants: [
      ['au_onshore_audit', 'Onshore Sovereign Auditability', 'Raises consent integrity & lets ministries run local models.'],
      ['au_provenance_std', 'Mandatory Provenance Standard', 'Locks in copyright & data consent across government.'],
      ['au_open_weights_gov', 'Open-Weight Public Procurement', 'Breaks closed-API vendor lock-in.'],
      ['au_zero_backdoor', 'Zero-Backdoor Sovereign Keys', 'Protects Australian citizens’ data onshore.'],
      ['au_nz_pacific', 'Trans-Tasman Safety Node', 'Joint AU–NZ sovereign evaluation hub.'],
    ],
    outsideOptions: [
      ['au_nz_bilateral', 'Enact AU–NZ Standard Unilaterally', 16, -18, '“Canberra and Wellington setting the pace makes sense — let’s bring all five capitals aboard.”'],
    ],
    dealReadyQuote: '“Ratified. Five Eyes AI Guidance now includes Onshore Sovereign Auditability & Provenance.”',
    blownUpQuote: '“Five Eyes working group deadlocked — legacy externally hosted cloud guidance remains.”',
  }),
};

export function createHaggleSession(treatyId: TreatyId, au?: AustraliaState): HaggleSession {
  const spec = HAGGLE_SCENARIOS[treatyId];
  const partnerAllocs: Record<string, PartnerAlloc> = {};
  for (const p of spec.theyWant) partnerAllocs[p.id] = 0;
  const auAllocs: Record<string, AuAlloc> = {};
  for (const a of spec.auWants) auAllocs[a.id] = 0;
  const budgetPoints = 18 + ((au?.diplomacy ?? 8) >= 8 ? 2 : 0);

  return {
    treatyId,
    round: 0,
    compromise: spec.startingCompromise,
    patience: spec.startingPatience,
    blownUp: false,
    budgetPoints,
    partnerAllocs,
    auAllocs,
    usedOutsideOptions: [],
    activeCounterLever: spec.counterLevers.tough.label,
    history: [],
    lastQuote: spec.openingQuote,
  };
}

/** Quadratic cost of all current allocations: sum(n^2) across the 5 partner items + 5 AU items. */
export function quadraticPointsUsed(session: HaggleSession): number {
  let sum = 0;
  for (const v of Object.values(session.partnerAllocs)) sum += v * v;
  for (const v of Object.values(session.auAllocs)) sum += v * v;
  return sum;
}

/** Compute exact live resource/metric effects & sovereignty warnings for the current quadratic allocation. */
export function computeHaggleTerms(au: AustraliaState, session: HaggleSession): HaggleTermsPreview {
  const spec = HAGGLE_SCENARIOS[session.treatyId];
  const treaty = TREATY_BY_ID[session.treatyId];
  const pointsUsed = quadraticPointsUsed(session);
  const overBudget = pointsUsed > session.budgetPoints;

  let mineralsDelta = 0;
  let budgetDelta = 0;
  let budgetGainDelta = 0;
  let diplomacyDelta = 0;
  let bonusUsDepDrop = 0;
  let consentDelta = 0;
  let corpusDelta = 0;
  let tflopsDelta = 0;
  const dangerWarnings: string[] = [];

  for (const p of spec.theyWant) {
    const v = session.partnerAllocs[p.id] || 0;
    if (v > 0) {
      mineralsDelta += (p.concedeMinerals || 0) * v;
      budgetDelta += (p.concedeBudget || 0) * v;
      diplomacyDelta += (p.concedeDiplomacy || 0) * v;
      bonusUsDepDrop -= (p.concedeUsDepSpike || 0) * v;
      consentDelta -= (p.concedeConsentDrop || 0) * v;
      if (p.danger === 'high') {
        dangerWarnings.push(`Conceding +${v} on ${p.short}: ${p.dangerNote}`);
      }
    } else if (v < 0) {
      const mag = Math.abs(v);
      bonusUsDepDrop += (p.pushbackUsDepDrop || 0) * mag;
      consentDelta += (p.pushbackConsentGain || 0) * mag;
    }
  }

  for (const a of spec.auWants) {
    const v = session.auAllocs[a.id] || 0;
    if (v > 0) {
      bonusUsDepDrop += (a.rewardUsDepDrop || 0) * v;
      budgetGainDelta += (a.rewardBudgetGain || 0) * v;
      consentDelta += (a.rewardConsentGain || 0) * v;
      corpusDelta += (a.rewardCorpusGain || 0) * v;
      tflopsDelta += (a.rewardTflopsGain || 0) * v;
    }
  }

  budgetDelta = Math.round(budgetDelta * 100) / 100;
  budgetGainDelta = Math.round(budgetGainDelta * 100) / 100;
  tflopsDelta = Math.round(tflopsDelta * 100) / 100;

  const totalMinerals = Math.max(0, treaty.mineralsCost + mineralsDelta);
  const totalBudget = Math.max(0, Math.round((treaty.budgetCost + budgetDelta) * 100) / 100);
  const totalDiplomacy = Math.max(0, treaty.diplomacyCost + diplomacyDelta);

  let affordError: string | null = null;
  if (overBudget) affordError = `Over quadratic budget (${pointsUsed}/${session.budgetPoints} pts) — reduce an allocation.`;
  else if (au.minerals < totalMinerals) affordError = `Need ${totalMinerals} minerals (have ${au.minerals}).`;
  else if (au.budgetB < totalBudget) affordError = `Need A$${totalBudget.toFixed(1)}B (have A$${au.budgetB.toFixed(1)}B).`;
  else if (au.diplomacy < totalDiplomacy) affordError = `Need ${totalDiplomacy} diplomacy (have ${au.diplomacy}).`;

  return {
    pointsUsed,
    pointsMax: session.budgetPoints,
    overBudget,
    mineralsDelta,
    budgetDelta,
    budgetGainDelta,
    diplomacyDelta,
    bonusUsDepDrop,
    consentDelta,
    corpusDelta,
    tflopsDelta,
    totalMinerals,
    totalBudget,
    totalDiplomacy,
    dangerWarnings,
    canAfford: affordError === null,
    affordError,
  };
}

/** Pull an Outside-Option Wildcard (BATNA, e.g. French Nuclear Sub Quote). High leverage, high anger risk! */
export function pullOutsideOption(session: HaggleSession, optionId: string): HaggleSession {
  if (session.blownUp || session.usedOutsideOptions.includes(optionId)) return session;
  const spec = HAGGLE_SCENARIOS[session.treatyId];
  const opt = spec.outsideOptions.find((o) => o.id === optionId);
  if (!opt) return session;

  const nextPatience = Math.max(0, session.patience + opt.patienceHit);
  const blownUp = nextPatience <= 0;
  const nextCompromise = blownUp ? Math.max(0, session.compromise - 25) : Math.min(100, session.compromise + opt.compromiseBoost);
  const nextRound = session.round + 1;

  const exchange: HaggleExchange = {
    round: nextRound,
    auMove: `Outside Option: ${opt.short}`,
    counterLever: blownUp ? spec.counterLevers.blownUp.label : `Reacted to ${opt.short}`,
    counterQuote: blownUp ? opt.blowUpQuote : opt.counterQuote,
    compDelta: nextCompromise - session.compromise,
    patDelta: nextPatience - session.patience,
  };

  return {
    ...session,
    round: nextRound,
    compromise: nextCompromise,
    patience: nextPatience,
    blownUp,
    usedOutsideOptions: [...session.usedOutsideOptions, optionId],
    activeCounterLever: blownUp
      ? spec.counterLevers.blownUp.label
      : nextCompromise >= 80
        ? spec.counterLevers.dealReady.label
        : `Shaken by ${opt.short}`,
    history: [exchange, ...session.history].slice(0, 4),
    lastQuote: blownUp ? opt.blowUpQuote : opt.counterQuote,
  };
}

/** Preview the exact Compromise & Patience delta the current 5×5 bid will produce when tabled. */
export function previewHaggleDelta(
  session: HaggleSession,
  au: AustraliaState,
): { compDelta: number; patDelta: number; nextCompromise: number; nextPatience: number; wouldBlowUp: boolean } {
  if (session.blownUp) {
    return { compDelta: 0, patDelta: 0, nextCompromise: session.compromise, nextPatience: 0, wouldBlowUp: true };
  }
  const spec = HAGGLE_SCENARIOS[session.treatyId];
  const terms = computeHaggleTerms(au, session);
  if (terms.overBudget) {
    return {
      compDelta: 0,
      patDelta: 0,
      nextCompromise: session.compromise,
      nextPatience: session.patience,
      wouldBlowUp: false,
    };
  }

  let compDelta = 8;
  let patDelta = -8;
  for (const p of spec.theyWant) {
    const v = session.partnerAllocs[p.id] || 0;
    if (v > 0) {
      compDelta += p.partnerWeight * v;
      patDelta += Math.round(p.partnerWeight * 0.45 * v);
    } else if (v < 0) {
      const mag = Math.abs(v);
      compDelta -= Math.round(p.partnerWeight * 0.45 * mag);
      patDelta -= Math.round(p.pushbackAnger * 0.65 * mag);
    }
  }
  for (const a of spec.auWants) {
    const v = session.auAllocs[a.id] || 0;
    if (v > 0) {
      const boosted = spec.outsideOptions.some(
        (o) => session.usedOutsideOptions.includes(o.id) && o.boostsAuAskId === a.id,
      );
      const resist = boosted ? Math.ceil(a.partnerResistance * 0.5) : a.partnerResistance;
      compDelta -= resist * v;
      patDelta -= Math.max(1, Math.round(a.askAnger * (boosted ? 0.5 : 1))) * v;
    }
  }

  compDelta = Math.max(-20, Math.min(48, compDelta));
  patDelta = Math.max(-40, Math.min(10, patDelta));
  const nextCompromise = Math.max(5, Math.min(100, session.compromise + compDelta));
  const nextPatience = Math.max(0, Math.min(100, session.patience + patDelta));
  return {
    compDelta: nextCompromise - session.compromise,
    patDelta: nextPatience - session.patience,
    nextCompromise,
    nextPatience,
    wouldBlowUp: nextPatience <= 0,
  };
}

/** Advance one deterministic quadratic haggling round: table your 5×5 bid and face the counterpart's response. */
export function stepHaggle(session: HaggleSession, au: AustraliaState): HaggleSession {
  if (session.blownUp) return session;
  const spec = HAGGLE_SCENARIOS[session.treatyId];
  const terms = computeHaggleTerms(au, session);
  if (terms.overBudget) return session;

  // Compute partner utility delta from Australia's 5×5 quadratic allocation
  let compDelta = 8; // Good-faith progress for tabling a bid
  let patDelta = -8; // Base patience decay per round at the table
  let totalConceded = 0;
  let totalPushedBack = 0;

  for (const p of spec.theyWant) {
    const v = session.partnerAllocs[p.id] || 0;
    if (v > 0) {
      compDelta += p.partnerWeight * v;
      patDelta += Math.round(p.partnerWeight * 0.45 * v); // Meaningful concessions calm the counterpart
      totalConceded += v;
    } else if (v < 0) {
      const mag = Math.abs(v);
      compDelta -= Math.round(p.partnerWeight * 0.45 * mag);
      patDelta -= Math.round(p.pushbackAnger * 0.65 * mag);
      totalPushedBack += mag;
    }
  }

  for (const a of spec.auWants) {
    const v = session.auAllocs[a.id] || 0;
    if (v > 0) {
      const boosted = spec.outsideOptions.some(
        (o) => session.usedOutsideOptions.includes(o.id) && o.boostsAuAskId === a.id,
      );
      const resist = boosted ? Math.ceil(a.partnerResistance * 0.5) : a.partnerResistance;
      compDelta -= resist * v;
      patDelta -= Math.max(1, Math.round(a.askAnger * (boosted ? 0.5 : 1))) * v;
    }
  }

  // Clamp per-round swings so haggling feels taut and fair
  compDelta = Math.max(-20, Math.min(48, compDelta));
  patDelta = Math.max(-40, Math.min(10, patDelta));

  const nextCompromise = Math.max(5, Math.min(100, session.compromise + compDelta));
  const nextPatience = Math.max(0, Math.min(100, session.patience + patDelta));
  const blownUp = nextPatience <= 0;
  const nextRound = session.round + 1;

  let chosen = spec.counterLevers.concede;
  if (blownUp) {
    chosen = spec.counterLevers.blownUp;
  } else if (nextCompromise >= 80) {
    chosen = spec.counterLevers.dealReady;
  } else if (nextPatience <= 30 || totalPushedBack > totalConceded + 1) {
    chosen = spec.counterLevers.anger;
  } else if (compDelta <= 6) {
    chosen = spec.counterLevers.tough;
  } else {
    chosen = spec.counterLevers.concede;
  }

  const moveBits: string[] = [];
  for (const p of spec.theyWant) {
    const v = session.partnerAllocs[p.id] || 0;
    if (v !== 0) moveBits.push(`${v > 0 ? `+${v}` : v} ${p.short}`);
  }
  for (const a of spec.auWants) {
    const v = session.auAllocs[a.id] || 0;
    if (v > 0) moveBits.push(`Ask +${v} ${a.short}`);
  }

  const exchange: HaggleExchange = {
    round: nextRound,
    auMove: moveBits.length ? moveBits.slice(0, 4).join(' · ') : 'Status quo opening',
    counterLever: chosen.label,
    counterQuote: chosen.quote,
    compDelta: nextCompromise - session.compromise,
    patDelta: nextPatience - session.patience,
  };

  return {
    ...session,
    round: nextRound,
    compromise: nextCompromise,
    patience: nextPatience,
    blownUp,
    activeCounterLever: chosen.label,
    history: [exchange, ...session.history].slice(0, 4),
    lastQuote: chosen.quote,
  };
}
