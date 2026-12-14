/**
 * World Leaders Diplomacy Roster & 70-Nation Bilateral Trade Negotiator modal.
 * Extracted from view/client.ts to keep modal rendering modular.
 */
import {
  availableGetsForCountry,
  evaluateNegotiation,
  getCountryTradeProfile,
  NEGOTIATION_GETS,
  NEGOTIATION_GIVES,
  REACH_TRADE_ISSUE_URL,
  REACH_TRADE_URL,
} from '../../sim/auTradeAgreements.ts';
import { applyOrder } from '../../sim/step.ts';
import type {
  CountryId,
  NegotiationGetId,
  NegotiationGiveId,
  NegotiationTier,
  WorldState,
} from '../../sim/types.ts';
import { countryArtKey } from '../artRegistry.ts';
import { icon } from '../icons.ts';
import { esc } from './html.ts';

export type LeaderId =
  | 'trump'
  | 'xi'
  | 'pocock'
  | 'modi'
  | 'starmer'
  | 'eu'
  | 'putin'
  | 'netanyahu'
  | 'carney'
  | 'wong'
  | 'takaichi'
  | 'lai'
  | 'jetten';

export const LEADER_TO_CC: Record<LeaderId, CountryId> = {
  trump: 'us',
  xi: 'cn',
  pocock: 'au',
  modi: 'in',
  starmer: 'gb',
  eu: 'de',
  putin: 'ru',
  netanyahu: 'il',
  carney: 'ca',
  wong: 'sg',
  takaichi: 'jp',
  lai: 'tw',
  jetten: 'nl',
};

export interface DiplomacyModalState {
  activeLeader: LeaderId;
  activeDipCc: CountryId | null;
  negGive: NegotiationGiveId;
  negGet: NegotiationGetId;
  negTier: NegotiationTier;
}

export interface DiplomacyModalCtx {
  elModal: HTMLElement;
  state: WorldState;
  ui: DiplomacyModalState;
  getArt: (key: string | null | undefined) => string;
  ensureArt: (...keys: (string | null | undefined)[]) => void;
  openDealsDrawer: () => void;
  openPolicyModal: (modal: 'scope2_mandate' | 'super_co_invest') => void;
  closeModal: () => void;
  postHost: (msg: Record<string, unknown>) => void;
  spawnYieldFloat: (text: string) => void;
  showToast: (msg: string) => void;
  render: () => void;
  renderModal: () => void;
}

interface LeaderCardSpec {
  id: LeaderId;
  chip: string;
  portraitKey: string;
  name: string;
  role: string;
  eyebrow: string;
  headline: string;
  quote: string;
  borderTone: 'bad' | 'ok' | 'cyan' | 'warn';
  pills: { cls: string; iconKey: Parameters<typeof icon>[0]; text: string }[];
  ctaLabel?: string;
  ctaAction?: () => void;
}

function buildLeaderRoster(ctx: DiplomacyModalCtx): LeaderCardSpec[] {
  const { au } = ctx.state;
  const mineralsDone = au.treatiesRenegotiated.includes('us_au_minerals');
  const rcepDone = au.treatiesRenegotiated.includes('rcep_ch12');
  const quadDone = au.treatiesRenegotiated.includes('quad_tech');
  const aukusDone = au.treatiesRenegotiated.includes('aukus_p2');
  const fiveEyesDone = au.treatiesRenegotiated.includes('five_eyes_ai');
  const canOpenDeals = ctx.state.scenario !== 'train_megawatts';
  const dealsCtaLabel = canOpenDeals ? 'Open Treaties & Deals' : undefined;

  return [
    {
      id: 'trump',
      chip: 'US · Trump',
      portraitKey: 'leader_trump',
      name: 'Donald Trump',
      role: 'President of the United States · Washington',
      eyebrow: 'WASHINGTON HOTLINE · TARIFFS, CLOUD ACT & CRITICAL MINERALS',
      headline: '“No Raw Lithium, No Priority GPUs.”',
      quote:
        '“Australia’s trying to tax our clouds and hold back Pilbara lithium for its own AI factories? Unacceptable. Keep buying US hyperscalers, keep shipping raw ore, or we’ll slap export controls on every Blackwell rack heading south.”',
      borderTone: 'bad',
      pills: [
        { cls: 'bad', iconKey: 'cloud', text: `AU US Cloud Dep: ${au.usDependency}%` },
        { cls: '', iconKey: 'pillar', text: `AU Diplomacy: ${au.diplomacy}` },
        { cls: mineralsDone ? 'ok' : 'warn', iconKey: 'mineral', text: `US-AU Minerals: ${mineralsDone ? 'Renegotiated ✓' : 'Raw Ore Lock'}` },
      ],
      ctaLabel: dealsCtaLabel,
      ctaAction: ctx.openDealsDrawer,
    },
    {
      id: 'xi',
      chip: 'CN · Xi',
      portraitKey: 'leader_xi',
      name: 'Xi Jinping',
      role: 'President of China · Beijing',
      eyebrow: 'BEIJING CHANNEL · RARE-EARTH REFINING & RCEP CH.12',
      headline: '“You Dig the Ore. We Own the Refineries.”',
      quote:
        '“Ninety percent of your Pilbara lithium and rare earths still sail to our refineries before a single battery or wafer is made. Renegotiate RCEP Chapter 12 carefully, Canberra — supply chains remember who builds capacity.”',
      borderTone: 'warn',
      pills: [
        { cls: 'warn', iconKey: 'mineral', text: `AU Minerals Leverage: ${au.minerals}` },
        { cls: rcepDone ? 'ok' : 'warn', iconKey: 'pillar', text: `RCEP Ch.12: ${rcepDone ? 'Renegotiated ✓' : 'Refining Bottleneck'}` },
        { cls: '', iconKey: 'factory', text: `AU Supply Links: ${au.supplyLinks.equipment + au.supplyLinks.fabs + au.supplyLinks.packaging + au.supplyLinks.subsea}/4` },
      ],
      ctaLabel: dealsCtaLabel,
      ctaAction: ctx.openDealsDrawer,
    },
    {
      id: 'pocock',
      chip: 'AU · Pocock',
      portraitKey: 'leader_pocock',
      name: 'David Pocock',
      role: 'Independent Senator for the ACT · Canberra',
      eyebrow: 'CANBERRA CROSSBENCH · CLEAN-GRID INTEGRITY & SOVEREIGN SUPER',
      headline: '“Households First. Clean Additionality, No Loopholes.”',
      quote:
        '“If foreign AI campuses want gigawatts of Australian power, they fund 100% new clean generation and firming — never extending coal. Unlock our A$4.1T super pool so Australians own the infrastructure and the upside.”',
      borderTone: 'ok',
      pills: [
        { cls: 'ok', iconKey: 'sun', text: `Clean Grid: ${au.cleanGridPct}%` },
        { cls: au.superCoInvestUnlocked ? 'ok' : '', iconKey: 'coin', text: `Super Co-Invest: ${au.superCoInvestUnlocked ? 'Signed ✓' : 'Available'}` },
        { cls: au.scope2MandatePassed ? 'ok' : '', iconKey: 'shield', text: `Scope 2 Mandate: ${au.scope2MandatePassed ? 'Enacted ✓' : 'Draft Bill'}` },
      ],
      ctaLabel: !au.scope2MandatePassed ? 'Open Scope 2 Mandate' : !au.superCoInvestUnlocked ? 'Open Super Co-Invest' : undefined,
      ctaAction: () => ctx.openPolicyModal(!au.scope2MandatePassed ? 'scope2_mandate' : 'super_co_invest'),
    },
    {
      id: 'modi',
      chip: 'IN · Modi',
      portraitKey: 'leader_modi',
      name: 'Narendra Modi',
      role: 'Prime Minister of India · New Delhi',
      eyebrow: 'INDO-PACIFIC QUAD · SUBSEA CABLES & OPEN WEIGHTS',
      headline: '“Build the Third Corridor Across the Indian Ocean.”',
      quote:
        '“Neither India nor Australia wants a bipolar AI world. Link Perth to Chennai with sovereign subsea fibre, co-train open-weight public models under the Quad Tech pact, and pool our engineering talent.”',
      borderTone: 'cyan',
      pills: [
        { cls: quadDone ? 'ok' : 'cyan', iconKey: 'pillar', text: `Quad Tech Pact: ${quadDone ? 'Renegotiated ✓' : 'Open'}` },
        { cls: au.supplyLinks.subsea > 0 ? 'ok' : '', iconKey: 'bolt', text: `Subsea Links: ${au.supplyLinks.subsea}` },
        { cls: '', iconKey: 'book', text: `Open Research: ${au.supplyLinks.research}` },
      ],
      ctaLabel: dealsCtaLabel,
      ctaAction: ctx.openDealsDrawer,
    },
    {
      id: 'starmer',
      chip: 'UK · Starmer',
      portraitKey: 'leader_starmer',
      name: 'Keir Starmer',
      role: 'Prime Minister of the United Kingdom · London',
      eyebrow: 'WHITEHALL DESK · AUKUS PILLAR 2 & AI SAFETY',
      headline: '“Sovereign Safety Testing, Not Rubber Stamps.”',
      quote:
        '“AUKUS Pillar 2 and Five Eyes AI shouldn’t mean surrendering domestic compute sovereignty to Silicon Valley. Align Canberra’s Provenance Act with London’s AI Security Institute and keep sovereign keys onshore.”',
      borderTone: 'cyan',
      pills: [
        { cls: aukusDone ? 'ok' : '', iconKey: 'shield', text: `AUKUS Pillar 2: ${aukusDone ? 'Renegotiated ✓' : 'US-Led'}` },
        { cls: fiveEyesDone ? 'ok' : '', iconKey: 'scale', text: `Five Eyes AI: ${fiveEyesDone ? 'Aligned ✓' : 'Unreformed'}` },
        { cls: au.consentIntegrity >= 80 ? 'ok' : 'bad', iconKey: 'book', text: `AU Consent: ${au.consentIntegrity}%` },
      ],
      ctaLabel: dealsCtaLabel,
      ctaAction: ctx.openDealsDrawer,
    },
    {
      id: 'eu',
      chip: 'EU · von der Leyen',
      portraitKey: 'leader_eu',
      name: 'Ursula von der Leyen',
      role: 'President of the European Commission · Brussels',
      eyebrow: 'BRUSSELS BERLAYMONT · ASML LITHOGRAPHY & AI ACT',
      headline: '“Clean Power, Audited Models, European Lithography.”',
      quote:
        '“Europe holds the EUV lithography choke point in Veldhoven and the world’s strongest AI provenance law. Partner with us on audited datasets and green minerals — we don’t demand CLOUD Act backdoors.”',
      borderTone: 'cyan',
      pills: [
        { cls: au.supplyLinks.equipment > 0 ? 'ok' : '', iconKey: 'factory', text: `EUV Equipment: ${au.supplyLinks.equipment}` },
        { cls: au.provenanceActPassed ? 'ok' : '', iconKey: 'scale', text: `Provenance Act: ${au.provenanceActPassed ? 'Passed ✓' : 'Pending'}` },
        { cls: '', iconKey: 'sun', text: `AU Clean Grid: ${au.cleanGridPct}%` },
      ],
      ctaLabel: dealsCtaLabel,
      ctaAction: ctx.openDealsDrawer,
    },
    {
      id: 'putin',
      chip: 'RU · Putin',
      portraitKey: 'leader_putin',
      name: 'Vladimir Putin',
      role: 'President of Russia · Moscow',
      eyebrow: 'KREMLIN WATCH · ARCTIC ENERGY & CYBER DISRUPTION',
      headline: '“Sanctions Built Parallel Compute. Watch Your Cables.”',
      quote:
        '“When Washington weaponised chips and SWIFT, we built sovereign gas-fired clusters and shadow routes. Subsea cables across the Indo-Pacific are fragile — any nation renting foreign clouds is one cut away from dark.”',
      borderTone: 'bad',
      pills: [
        { cls: au.supplyLinks.subsea > 0 ? 'ok' : 'bad', iconKey: 'bolt', text: `AU Subsea Redundancy: ${au.supplyLinks.subsea}` },
        { cls: 'bad', iconKey: 'shield', text: 'Sanctioned · Non-Partner' },
        { cls: '', iconKey: 'cloud', text: `AU US Cloud Dep: ${au.usDependency}%` },
      ],
    },
    {
      id: 'netanyahu',
      chip: 'IL · Netanyahu',
      portraitKey: 'leader_netanyahu',
      name: 'Benjamin Netanyahu',
      role: 'Prime Minister of Israel · Jerusalem',
      eyebrow: 'JERUSALEM BRIEF · CYBER-SILICON & ACCELERATOR R&D',
      headline: '“Small Nations Survive by Owning the Edge.”',
      quote:
        '“We don’t have a continent of solar or lithium, yet we built chip design labs that every hyperscaler depends on. If Australia wants real sovereignty, stop buying turnkey racks and start owning custom silicon IP.”',
      borderTone: 'warn',
      pills: [
        { cls: '', iconKey: 'factory', text: `AU Silicon Links: ${au.supplyLinks.equipment + au.supplyLinks.fabs + au.supplyLinks.packaging}/3` },
        { cls: '', iconKey: 'shield', text: `Sovereign GW: ${au.sovereignGw.toFixed(2)} GW` },
        { cls: '', iconKey: 'book', text: `Open Research: ${au.supplyLinks.research}` },
      ],
    },
    {
      id: 'carney',
      chip: 'CA · Carney',
      portraitKey: 'leader_carney',
      name: 'Mark Carney',
      role: 'Prime Minister of Canada · Ottawa',
      eyebrow: 'OTTAWA DESK · HYDRO-COMPUTE & PENSION CAPITAL',
      headline: '“Our Pension Funds Back Clean Hydro AI. Pool With Us.”',
      quote:
        '“Canada and Australia face the exact same trap: vast clean energy, deep pension pools, and US hyperscalers trying to monopolise our grids. Co-invest Quebec hydro with Pilbara solar and keep our compute sovereign.”',
      borderTone: 'ok',
      pills: [
        { cls: au.superCoInvestUnlocked ? 'ok' : '', iconKey: 'coin', text: `AU Super Co-Invest: ${au.superCoInvestUnlocked ? 'Signed ✓' : 'Open'}` },
        { cls: 'ok', iconKey: 'sun', text: `AU Clean Grid: ${au.cleanGridPct}%` },
        { cls: '', iconKey: 'pillar', text: 'CPTPP + Five Eyes Partner' },
      ],
      ctaLabel: !au.superCoInvestUnlocked ? 'Open Super Co-Invest' : dealsCtaLabel,
      ctaAction: () => {
        if (!au.superCoInvestUnlocked) ctx.openPolicyModal('super_co_invest');
        else ctx.openDealsDrawer();
      },
    },
    {
      id: 'wong',
      chip: 'SG · Wong',
      portraitKey: 'leader_wong',
      name: 'Lawrence Wong',
      role: 'Prime Minister of Singapore · Singapore',
      eyebrow: 'SINGAPORE SADEA · SUBSEA HUB & GREEN POWER CORRIDOR',
      headline: '“Land-Short Here, Sun-Rich There. Cable Us Together.”',
      quote:
        '“Singapore caps data-centre power because we’re an island; Australia has gigawatts of surplus sun. Pair SunCable and our SADEA digital pact so ASEAN runs on Australian clean-firmed sovereign clusters.”',
      borderTone: 'cyan',
      pills: [
        { cls: au.treatiesRenegotiated.includes('sadea_sg') ? 'ok' : 'cyan', iconKey: 'pillar', text: `SADEA Pact: ${au.treatiesRenegotiated.includes('sadea_sg') ? 'Renegotiated ✓' : 'Active'}` },
        { cls: au.supplyLinks.subsea > 0 ? 'ok' : '', iconKey: 'bolt', text: `Subsea Links: ${au.supplyLinks.subsea}` },
        { cls: 'ok', iconKey: 'sun', text: `AU Clean Grid: ${au.cleanGridPct}%` },
      ],
      ctaLabel: dealsCtaLabel,
      ctaAction: ctx.openDealsDrawer,
    },
    {
      id: 'takaichi',
      chip: 'JP · Takaichi',
      portraitKey: 'leader_takaichi',
      name: 'Sanae Takaichi',
      role: 'Prime Minister of Japan · Tokyo',
      eyebrow: 'TOKYO KANTEI · RAPIDUS FABS & PHOTORESIST CHEMICALS',
      headline: '“Economic Security Means Trusted Silicon Allies.”',
      quote:
        '“Japan controls the photoresists, wafers, and specialty gases every fab needs — and we’re backing Rapidus in Hokkaido. Trade refined Australian critical minerals for co-allocated sovereign AI silicon.”',
      borderTone: 'warn',
      pills: [
        { cls: au.treatiesRenegotiated.includes('cptpp_ch14') ? 'ok' : 'warn', iconKey: 'pillar', text: `CPTPP Ch.14: ${au.treatiesRenegotiated.includes('cptpp_ch14') ? 'Carve-Out ✓' : 'Open'}` },
        { cls: '', iconKey: 'mineral', text: `AU Minerals: ${au.minerals}` },
        { cls: au.supplyLinks.fabs > 0 ? 'ok' : '', iconKey: 'factory', text: `Fabs/HBM Links: ${au.supplyLinks.fabs}` },
      ],
      ctaLabel: dealsCtaLabel,
      ctaAction: ctx.openDealsDrawer,
    },
    {
      id: 'lai',
      chip: 'TW · Lai',
      portraitKey: 'leader_lai',
      name: 'Lai Ching-te',
      role: 'President of Taiwan · Taipei',
      eyebrow: 'TAIPEI SILICON SHIELD · TSMC 2NM & COWOS PACKAGING',
      headline: '“Every Frontier GPU Passes Through Hsinchu.”',
      quote:
        '“TSMC fabricates over 90% of the world’s leading-edge AI accelerators. Give us long-term refined Australian critical minerals and resilient subsea links, and Canberra gets direct foundry allocation outside US hyperscaler queues.”',
      borderTone: 'cyan',
      pills: [
        { cls: au.supplyLinks.fabs > 0 ? 'ok' : 'warn', iconKey: 'factory', text: `Fabs/HBM Links: ${au.supplyLinks.fabs}` },
        { cls: au.supplyLinks.packaging > 0 ? 'ok' : '', iconKey: 'bolt', text: `CoWoS Packaging: ${au.supplyLinks.packaging}` },
        { cls: '', iconKey: 'mineral', text: `AU Minerals: ${au.minerals}` },
      ],
      ctaLabel: dealsCtaLabel,
      ctaAction: ctx.openDealsDrawer,
    },
    {
      id: 'jetten',
      chip: 'NL · Jetten',
      portraitKey: 'leader_jetten',
      name: 'Rob Jetten',
      role: 'Prime Minister of the Netherlands · The Hague',
      eyebrow: 'THE HAGUE · ASML EUV LITHOGRAPHY & GREEN TECH',
      headline: '“One Dutch Machine Prints the Entire AI Age.”',
      quote:
        '“ASML in Veldhoven is the sole maker of Extreme Ultraviolet lithography on Earth. Washington pressures our export licences every week — align with Europe on clean energy and open standards, and we’ll keep democratic supply chains open.”',
      borderTone: 'cyan',
      pills: [
        { cls: au.supplyLinks.equipment > 0 ? 'ok' : 'warn', iconKey: 'factory', text: `EUV Equipment: ${au.supplyLinks.equipment}` },
        { cls: 'ok', iconKey: 'sun', text: `AU Clean Grid: ${au.cleanGridPct}%` },
        { cls: '', iconKey: 'pillar', text: `AU Diplomacy: ${au.diplomacy}` },
      ],
      ctaLabel: dealsCtaLabel,
      ctaAction: ctx.openDealsDrawer,
    },
  ];
}

export function renderDiplomacyModal(ctx: DiplomacyModalCtx): void {
  const { elModal, state, ui } = ctx;
  const { au } = state;
  const canOpenDeals = state.scenario !== 'train_megawatts';
  const roster = buildLeaderRoster(ctx);

  const curLeader = roster.find((l) => l.id === ui.activeLeader) || roster[0];
  const targetCc: CountryId = ui.activeDipCc || LEADER_TO_CC[curLeader.id] || 'us';
  const targetCountry = state.countries[targetCc];
  const isCustomNation = Boolean(ui.activeDipCc && ui.activeDipCc !== LEADER_TO_CC[curLeader.id]);
  const isForeign = targetCc !== 'au' && Boolean(targetCountry);

  const cArtKey = countryArtKey(targetCc);
  if (isCustomNation && cArtKey) ctx.ensureArt(cArtKey);
  const img = !isCustomNation ? ctx.getArt(curLeader.portraitKey) : ctx.getArt(cArtKey);
  const plateName = isCustomNation && targetCountry ? `${targetCountry.name} Trade Desk` : curLeader.name;
  const plateRole =
    isCustomNation && targetCountry
      ? `${targetCountry.blocs.join(' · ') || 'WTO Partner'} · Relation ${targetCountry.relation}`
      : curLeader.role;
  const modalTone = isCustomNation ? (targetCc === 'ru' ? 'bad' : 'cyan') : curLeader.borderTone;

  const allForeignCountries = state.countryOrder
    .filter((cc) => cc !== 'au')
    .map((cc) => state.countries[cc])
    .sort((a, b) => a.name.localeCompare(b.name));

  let tradeAgreementsHtml = '';
  let negotiatorHtml = '';
  let activeGet: NegotiationGetId = ui.negGet;

  if (isForeign && targetCountry) {
    const profile = getCountryTradeProfile(targetCountry);
    const agPills =
      profile.agreements.length > 0
        ? profile.agreements
            .map(
              (a) =>
                `<a class="ag-pill ${a.status === 'sanctioned' ? 'sanctioned' : a.status === 'negotiating' ? 'negotiating' : ''}" href="${esc(a.url)}" target="_blank" rel="noreferrer" title="${esc(`${a.name} (${a.year}) — ${a.sovereigntyNote}`)}">${esc(a.short)} · ${esc(a.year)} ↗</a>`,
            )
            .join('')
        : '<span class="ag-pill">WTO MFN Channel</span>';

    tradeAgreementsHtml = `<div class="trade-box">
      <div class="trade-box-head">
        <b>${icon('scale', 11)} AU–${esc(targetCountry.name)} Trade Agreements · A$${profile.twoWayTradeAudB.value.toFixed(1)}B Two-Way (${profile.twoWayTradeAudB.kind.toUpperCase()})</b>
        <span class="trade-box-links">
          <a href="${esc(REACH_TRADE_URL)}" target="_blank" rel="noreferrer">Nothing-up/reach-data ↗</a>
          <a href="${esc(`${REACH_TRADE_ISSUE_URL}&field=${targetCountry.cc}`)}" target="_blank" rel="noreferrer">Edit on GitHub ↗</a>
        </span>
      </div>
      <div class="ag-strip">${agPills}</div>
      <div class="trade-meta">
        <b>AU Exports:</b> ${esc(profile.topAuExports.join(', '))} · <b>${esc(targetCountry.name)} Leverage:</b> ${esc(profile.topPartnerExports.join(', '))}
      </div>
    </div>`;

    if (profile.sanctioned) {
      negotiatorHtml = `<div class="neg-panel sanctioned">
        <div class="neg-head"><b>${icon('shield', 12)} Trade Prohibited · Australian Autonomous Sanctions</b></div>
        <div class="trade-meta">${esc(profile.negotiationStance)}</div>
      </div>`;
    } else {
      const gets = availableGetsForCountry(targetCountry);
      if (!gets.includes(activeGet)) {
        activeGet = gets[0] || 'processed_revenue';
        ui.negGet = activeGet;
      }
      const ev = evaluateNegotiation(au, targetCountry, ui.negGive, activeGet, ui.negTier);
      const giveIds: NegotiationGiveId[] = [
        'pilbara_lithium',
        'treasury_cofund',
        'clean_energy_quota',
        'consented_corpus',
      ];
      const tierLabels: [NegotiationTier, string][] = [
        [1, '1× Modest'],
        [2, '2× Strategic'],
        [3, '3× Landmark'],
      ];

      const costParts: string[] = [];
      if (ev.mineralsCost > 0) costParts.push(`-${ev.mineralsCost}M Pilbara`);
      if (ev.budgetCost > 0) costParts.push(`-A$${ev.budgetCost.toFixed(1)}B`);
      if (ev.corpusCost > 0) costParts.push(`-${ev.corpusCost} Corpus`);
      if (ev.diplomacyCost > 0) costParts.push(`-${ev.diplomacyCost} Dip`);
      if (costParts.length === 0) costParts.push('0 Dip');

      const gainParts: string[] = [];
      for (const l of ev.grantsLinks) gainParts.push(`+1 ${l}`);
      if (ev.budgetGain > 0) gainParts.push(`+A$${ev.budgetGain.toFixed(1)}B`);
      if (ev.tflopsGain > 0) gainParts.push(`+${ev.tflopsGain.toFixed(2)} TF/W`);
      if (ev.usDepDrop > 0) gainParts.push(`-${ev.usDepDrop}% US Dep`);
      if (ev.corpusGain > 0) gainParts.push(`+${ev.corpusGain} Corpus`);
      if (ev.consentGain > 0) gainParts.push(`+${ev.consentGain}% Consent`);
      if (ev.stabilityGain > 0) gainParts.push(`+${ev.stabilityGain}% Grid`);
      if (ev.diplomacyGain > 0) gainParts.push(`+${ev.diplomacyGain} Dip`);
      gainParts.push(`+${ev.relationGain} Rel`);

      const stanceCls = ev.stance === 'will_sign' ? 'ok' : ev.stance === 'tough_bargain' ? 'warn' : 'bad';
      const canSignNow = ev.ok && state.actionsLeft > 0;

      negotiatorHtml = `<div class="neg-panel">
        <div class="neg-head">
          <b>${icon('mineral', 12)} Trade Negotiator · Diplomacy opens the door, trade secures the stack</b>
          <span class="stat-pill ${stanceCls}">${esc(ev.stanceLabel)}</span>
        </div>
        <div class="neg-row">
          <span class="neg-lbl">AU Offers</span>
          ${giveIds
            .map(
              (gid) =>
                `<button type="button" class="neg-chip give${ui.negGive === gid ? ' on' : ''}" data-neg-give="${gid}" title="${esc(NEGOTIATION_GIVES[gid].note)}">${esc(NEGOTIATION_GIVES[gid].short)}</button>`,
            )
            .join('')}
        </div>
        <div class="neg-row">
          <span class="neg-lbl">Volume</span>
          ${tierLabels
            .map(
              ([t, lbl]) =>
                `<button type="button" class="neg-chip give${ui.negTier === t ? ' on' : ''}" data-neg-tier="${t}">${esc(lbl)}</button>`,
            )
            .join('')}
        </div>
        <div class="neg-row">
          <span class="neg-lbl">In Return</span>
          ${gets
            .map(
              (gid) =>
                `<button type="button" class="neg-chip${activeGet === gid ? ' on' : ''}" data-neg-get="${gid}" title="${esc(NEGOTIATION_GETS[gid].note)}">${esc(NEGOTIATION_GETS[gid].short)}</button>`,
            )
            .join('')}
        </div>
        <div class="neg-preview">
          <div class="neg-deltas">
            <span class="stat-pill warn">Give: ${esc(costParts.join(' · '))}</span>
            <span>→</span>
            <span class="stat-pill ok">Get: ${esc(gainParts.join(' · '))}</span>
          </div>
          <button type="button" class="go-btn" id="btn-sign-negotiation" ${canSignNow ? '' : 'disabled'} title="${esc(ev.error || (state.actionsLeft <= 0 ? 'No actions left this round' : ev.summary))}">
            Sign Trade Accord (1 Act)
          </button>
        </div>
        ${ev.error ? `<div class="neg-err">${esc(ev.error)}</div>` : state.actionsLeft <= 0 ? '<div class="neg-err">No actions remaining this round — end the round to negotiate again.</div>' : ''}
      </div>`;
    }
  }

  elModal.className = 'modal-layer show';
  elModal.innerHTML = `<div class="modal-card envoy-modal diplomacy-modal tone-${modalTone}">
    <div class="envoy-portrait-col">
      ${img ? `<img class="envoy-img" src="${img}" alt="${esc(plateName)}" />` : `<div class="envoy-placeholder">${icon('pillar', 38)}</div>`}
      <div class="envoy-plate">
        <b>${esc(plateName)}</b>
        <span>${esc(plateRole)}</span>
      </div>
    </div>
    <div class="envoy-body">
      <div class="dip-header-row">
        <div class="roster-strip" role="tablist" aria-label="World Leaders Roster">
          ${roster
            .map(
              (l) =>
                `<button type="button" class="roster-chip${!isCustomNation && l.id === curLeader.id ? ' on' : ''}" data-leader="${l.id}" role="tab" aria-selected="${!isCustomNation && l.id === curLeader.id}">${esc(l.chip)}</button>`,
            )
            .join('')}
        </div>
        <select id="dip-nation-select" class="dip-nation-select" aria-label="Inspect any of 70 nations">
          <option value="">All 70 Nations ▾</option>
          ${allForeignCountries
            .map((c) => `<option value="${esc(c.cc)}"${c.cc === targetCc ? ' selected' : ''}>${esc(c.name)} (${esc(c.cc.toUpperCase())})</option>`)
            .join('')}
        </select>
      </div>
      ${
        isCustomNation && targetCountry
          ? `<div class="eyebrow">BILATERAL TRADE DESK · ${esc(targetCountry.chips.toUpperCase())} · ${esc(targetCountry.models.toUpperCase())}</div>
             <h2>${esc(targetCountry.name)} (${esc(targetCountry.cc.toUpperCase())})</h2>
             <div class="pill-row envoy-pills">
               <span class="stat-pill">Relation: ${targetCountry.relation}</span>
               <span class="stat-pill cyan">Compute: ${targetCountry.dcGw.toFixed(1)} GW</span>
               <span class="stat-pill">Pilbara Minerals: ${au.minerals}M</span>
               <span class="stat-pill">Budget: A$${au.budgetB.toFixed(1)}B</span>
             </div>`
          : `<div class="eyebrow">${esc(curLeader.eyebrow)}</div>
             <h2>${esc(curLeader.headline)}</h2>
             <blockquote class="envoy-quote">${esc(curLeader.quote)}</blockquote>
             <div class="pill-row envoy-pills">
               ${curLeader.pills.map((p) => `<span class="stat-pill ${p.cls}">${icon(p.iconKey, 11)} ${esc(p.text)}</span>`).join('')}
             </div>`
      }
      ${tradeAgreementsHtml}
      ${negotiatorHtml}
      <div class="btn-row envoy-actions">
        ${!isCustomNation && curLeader.ctaLabel ? `<button type="button" class="act-btn" id="btn-dip-cta">${esc(curLeader.ctaLabel)}</button>` : canOpenDeals ? '<button type="button" class="act-btn" id="btn-dip-cta">All Treaties &amp; Deals</button>' : ''}
        <button type="button" class="act-btn" id="btn-close-policy">Close</button>
      </div>
    </div>
  </div>`;

  elModal.querySelectorAll<HTMLElement>('[data-leader]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.activeLeader = btn.dataset.leader as LeaderId;
      ui.activeDipCc = null;
      ctx.renderModal();
    });
  });
  const nationSel = document.getElementById('dip-nation-select') as HTMLSelectElement | null;
  nationSel?.addEventListener('change', () => {
    const cc = nationSel.value;
    if (!cc) return;
    const matchLeader = (Object.entries(LEADER_TO_CC) as [LeaderId, CountryId][]).find(([, lcc]) => lcc === cc);
    if (matchLeader) {
      ui.activeLeader = matchLeader[0];
      ui.activeDipCc = null;
    } else {
      ui.activeDipCc = cc;
    }
    ctx.renderModal();
  });
  elModal.querySelectorAll<HTMLElement>('[data-neg-give]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.negGive = btn.dataset.negGive as NegotiationGiveId;
      ctx.renderModal();
    });
  });
  elModal.querySelectorAll<HTMLElement>('[data-neg-tier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.negTier = Number(btn.dataset.negTier) as NegotiationTier;
      ctx.renderModal();
    });
  });
  elModal.querySelectorAll<HTMLElement>('[data-neg-get]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.negGet = btn.dataset.negGet as NegotiationGetId;
      ctx.renderModal();
    });
  });
  document.getElementById('btn-sign-negotiation')?.addEventListener('click', () => {
    if (!targetCountry) return;
    const res = applyOrder(state, {
      c: 'negotiate',
      cc: targetCountry.cc,
      give: ui.negGive,
      get: activeGet,
      tier: ui.negTier,
    });
    if (res.ok) {
      ctx.postHost({ type: 'save', state });
      const giveShort = NEGOTIATION_GIVES[ui.negGive].short;
      const getShort = NEGOTIATION_GETS[activeGet].short;
      ctx.spawnYieldFloat(`${targetCountry.name}: ${giveShort} → ${getShort}`);
      ctx.showToast(`Signed ${giveShort} → ${getShort} trade accord with ${targetCountry.name}!`);
      ctx.render();
    } else {
      ctx.showToast(res.error || 'Could not sign trade accord.');
    }
  });
  document.getElementById('btn-dip-cta')?.addEventListener('click', () => {
    if (!isCustomNation && curLeader.ctaAction) {
      curLeader.ctaAction();
    } else {
      ctx.openDealsDrawer();
    }
  });
  document.getElementById('btn-close-policy')?.addEventListener('click', () => {
    ctx.closeModal();
    ctx.renderModal();
  });
}
