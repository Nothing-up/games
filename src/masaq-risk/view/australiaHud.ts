/**
 * Canberra & Pilbara Sovereign Stack HUD renderer for the sandboxed iframe.
 * Tabs: Treaties & Deals | Clean Energy | Sovereign DCs | Models & Law | Dispatches
 */
import {
  canBuildDataCentre,
  canBuildEnergy,
  canRenegotiateTreaty,
  canSignDeal,
  canTrainModel,
  DATACENTRE_SPECS,
  DEAL_SPECS,
  ENERGY_PROJECTS,
  EXISTING_TREATIES,
  MODEL_RUNGS,
  sovereignExaflops,
  unallocatedCleanGw,
} from '../sim/deals.ts';
import { AU_DATACENTRES } from '../sim/auDatacentres.ts';
import { AU_FUNDED_PIPELINE } from '../sim/auPipeline.ts';
import { METRIC_CITATIONS } from '../sim/citations.ts';
import { AUS_TREASURY } from '../sim/step.ts';
import type { CountryId, WorldState } from '../sim/types.ts';
import { countryArtKey, modelRungArtKey, treatyArtKey } from './artRegistry.ts';
import { icon } from './icons.ts';

export type HudTab = 'deals' | 'energy' | 'dcs' | 'models' | 'dispatches';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
}

export function renderCanberraHud(
  state: WorldState,
  tab: HudTab,
  selectedCc: CountryId | null,
  edithPortrait: string,
  edithBadge: string,
  artBank: Record<string, string> = {},
): string {
  const { au } = state;
  const freeClean = unallocatedCleanGw(au);
  const resolvedEdith = artBank.edith || edithPortrait;

  const allTabs: { id: HudTab; label: string }[] = [
    { id: 'deals', label: 'Treaties & Deals' },
    { id: 'energy', label: `Clean Grid (${au.cleanGridPct}%)` },
    { id: 'dcs', label: `Sovereign DCs (${au.sovereignGw.toFixed(2)} GW)` },
    { id: 'models', label: `Models (${au.modelsTrained.length}/4)` },
    { id: 'dispatches', label: 'Edith & Treasury' },
  ];

  // Progressive disclosure: expose only the tabs needed for each training scenario
  const allowedTabs: HudTab[] =
    state.scenario === 'train_megawatts'
      ? ['energy', 'dcs']
      : state.scenario === 'train_minerals'
        ? ['deals', 'dispatches']
        : state.scenario === 'train_consent'
          ? ['models', 'deals']
          : ['deals', 'energy', 'dcs', 'models', 'dispatches'];

  const tabs = allTabs.filter((t) => allowedTabs.includes(t.id));
  const effectiveTab: HudTab = allowedTabs.includes(tab) ? tab : allowedTabs[0];

  const tabBar = `<div class="hud-tabs" role="tablist">
    ${tabs
      .map(
        (t) =>
          `<button type="button" class="hud-tab${effectiveTab === t.id ? ' on' : ''}" data-tab="${t.id}" role="tab" aria-selected="${effectiveTab === t.id}">${esc(t.label)}</button>`,
      )
      .join('')}
  </div>`;

  let body = '';

  if (effectiveTab === 'deals') {
    const sel = selectedCc && selectedCc !== 'au' ? state.countries[selectedCc] : null;
    const selArtKey = sel ? countryArtKey(sel.cc) : null;
    const selArtUrl = selArtKey ? artBank[selArtKey] || '' : '';
    const countryBox = sel
      ? `<div class="card highlight">
          ${selArtUrl ? `<div class="card-banner"><img src="${selArtUrl}" alt="${esc(sel.name)}" /></div>` : ''}
          <div class="card-head">
            <b>${esc(sel.name)} (${esc(sel.cc.toUpperCase())})</b>
            <span class="chip">${esc(sel.chips)} · ${esc(sel.openness)}</span>
          </div>
          <div class="meta">Blocs: ${esc(sel.blocs.join(', ') || 'Unaligned')} · Compute: ${sel.dcGw.toFixed(1)} GW</div>
          <div class="btn-row">
            ${sel.availableDeals
              .map((dk) => {
                const spec = DEAL_SPECS[dk];
                const err = canSignDeal(au, sel, dk);
                const signed = sel.dealSigned === dk;
                return `<button type="button" class="act-btn${signed ? ' done' : ''}" data-act="deal" data-cc="${esc(sel.cc)}" data-deal="${dk}" ${signed || err ? 'disabled' : ''} title="${esc(err || spec.summary)}">
                  <b>${signed ? '✓ ' : ''}${esc(spec.short)}</b>
                  <span>${spec.mineralsCost}M · A$${spec.budgetCost}B${spec.budgetGain ? ` → +A$${spec.budgetGain}B` : ''}</span>
                </button>`;
              })
              .join('')}
            <button type="button" class="act-btn" data-open-trade="${esc(sel.cc)}" title="Open Trade & Diplomacy Negotiator for ${esc(sel.name)}">
              <b>Negotiate Trade…</b>
              <span>Pilbara → X</span>
            </button>
          </div>
          ${sel.availableDeals.length === 0 ? '<div class="meta">No direct silicon or research deals available with this nation.</div>' : ''}
        </div>`
      : `<div class="card muted">Click any partner nation on the <b>ORBIS TERRARUM</b> chart (e.g. Netherlands, Taiwan, South Korea, Japan, Singapore, France) to negotiate a new bilateral deal — or renegotiate Australia’s existing treaties below.</div>`;

    const linksRow = `<div class="links-bar">
      <span class="link-pill${au.supplyLinks.equipment ? ' ok' : ''}">Equipment: ${au.supplyLinks.equipment}</span>
      <span class="link-pill${au.supplyLinks.fabs ? ' ok' : ''}">Fabs/HBM: ${au.supplyLinks.fabs}</span>
      <span class="link-pill${au.supplyLinks.packaging ? ' ok' : ''}">Packaging: ${au.supplyLinks.packaging}</span>
      <span class="link-pill${au.supplyLinks.subsea ? ' ok' : ''}">Subsea: ${au.supplyLinks.subsea}</span>
      <span class="link-pill${au.supplyLinks.research ? ' ok' : ''}">Open Research: ${au.supplyLinks.research}</span>
    </div>`;

    const shownTreaties =
      state.scenario === 'train_minerals'
        ? EXISTING_TREATIES.filter((t) => ['us_au_minerals', 'cptpp_ch14', 'quad_tech', 'rcep_ch12', 'sadea_sg'].includes(t.id))
        : state.scenario === 'train_consent'
          ? EXISTING_TREATIES.filter((t) => ['apec_ai_2026', 'five_eyes_ai', 'aukus_p2'].includes(t.id))
          : EXISTING_TREATIES;

    const treatiesList = `<div class="section-title">Australia’s Existing Treaties (Renegotiate for Sovereign Terms)</div>
      <div class="card-grid">
        ${shownTreaties.map((t) => {
          const done = au.treatiesRenegotiated.includes(t.id);
          const err = canRenegotiateTreaty(au, t.id);
          const crestUrl = artBank[treatyArtKey(t.id)] || '';
          return `<div class="card${done ? ' done' : ''}">
            <div class="card-head">
              <span class="card-title-with-crest">${crestUrl ? `<img class="bloc-crest" src="${crestUrl}" alt="${esc(t.forum)}" />` : ''}<b>${done ? '✓ ' : ''}${esc(t.short)}</b></span>
              <span class="chip">${esc(t.forum)} · ${esc(t.year)}</span>
            </div>
            <div class="meta"><b>Now:</b> ${esc(t.currentTerms)}</div>
            <div class="meta ok-text"><b>Renegotiated:</b> ${esc(t.renegotiatedTerms)}</div>
            <button type="button" class="act-btn full" data-act="renegotiate" data-id="${t.id}" ${done ? 'disabled' : ''} title="${esc(err || t.renegotiatedTerms)}">
              ${done ? 'Renegotiated ✓' : `Haggle & Renegotiate · A$${t.budgetCost}B · ${t.mineralsCost}M · ${t.diplomacyCost} Dip`}
            </button>
          </div>`;
        }).join('')}
      </div>`;

    body = linksRow + countryBox + treatiesList;
  } else if (effectiveTab === 'energy') {
    const shownEnergy =
      state.scenario === 'train_megawatts'
        ? ENERGY_PROJECTS.filter((p) => ['pilbara_solar', 'sa_solar_battery', 'snowy_hydro'].includes(p.id))
        : ENERGY_PROJECTS;
    const policyLevers = `<div class="card highlight">
      <div class="card-head">
        <b>Capital &amp; Scope 2 Policy Levers</b>
        <span class="chip">Free: ${freeClean.toFixed(2)} GW</span>
      </div>
      <div class="pill-row">
        <span class="stat-pill ok">${icon('sun', 11)} Clean ${au.cleanGridPct}%</span>
        <span class="stat-pill">${icon('factory', 11)} Coal ${au.coalGridPct}%</span>
        <span class="stat-pill cyan">${icon('bolt', 11)} Stability ${au.gridStability}%</span>
      </div>
      <div class="btn-row">
        ${
          state.scenario !== 'train_megawatts'
            ? `<button type="button" class="act-btn${(au.govGrantsWon?.length ?? 0) >= 4 ? ' done' : ''}" data-policy-modal="gov_funding" title="Play the Canberra AI Funding Pitch: unlock NRF, CEFC/ARENA, Future Made in Australia & R&DTI/NCRIS grants">
          <b>${(au.govGrantsWon?.length ?? 0) > 0 ? `✓ ` : ''}Gov AI Funding (${au.govGrantsWon?.length ?? 0}/4)</b>
          <span>Pitch → +A$1.8–3.0B</span>
        </button>`
            : ''
        }
        <button type="button" class="act-btn${au.superCoInvestUnlocked ? ' done' : ''}" data-policy-modal="super_co_invest" title="Inspect Co-Investment Charter & Civic Action">
          <b>${au.superCoInvestUnlocked ? '✓ ' : ''}Super Co-Investment</b>
          <span>1 Dip → +A$7.0B</span>
        </button>
        <button type="button" class="act-btn${au.scope2MandatePassed ? ' done' : ''}" data-policy-modal="scope2_mandate" title="${esc(METRIC_CITATIONS.scope2.explanation)}">
          <b>${au.scope2MandatePassed ? '✓ ' : ''}Scope 2 DC Mandate</b>
          <span>1 Dip → -10% US Dep</span>
        </button>
        <button type="button" class="act-btn${au.efficiencyFrameworkPassed ? ' done' : ''}" data-policy-modal="efficiency_framework" title="Ends of Inventions Labs: Free-for-use, non-resale training schedules maximising TFLOP/s per W">
          <b>${au.efficiencyFrameworkPassed ? '✓ ' : ''}Ends of Inventions (TF/W)</b>
          <span>A$0.5B · 1 Dip → +1.4 TF/W</span>
        </button>
        <button type="button" class="act-btn" data-policy-modal="nrf_investors" title="Browse all verified NRF co-investors (investors/nrf-au.json) and pitch your Ends of Inventions AI startup">
          <b>NRF Co-Investor Network</b>
          <span>14 Funds · Startup Outreach</span>
        </button>
      </div>
    </div>`;

    const pipelineBox =
      state.scenario === 'train_megawatts'
        ? `<div class="card">
            <div class="card-head"><b>Already-Funded AU Pipeline (2027–30)</b><span class="chip">${au.pipelineDelivered.length}/${AU_FUNDED_PIPELINE.length} online</span></div>
            <div class="pill-row">
              ${AU_FUNDED_PIPELINE.map((p) => {
                const online = au.pipelineDelivered.includes(p.id);
                return `<span class="stat-pill${online ? ' ok' : ''}" title="${esc(p.suburb)} · ${esc(p.source)}">${online ? '✓ ' : `${p.onlineYear} `}${esc(p.name)} (${p.capacityMw}MW)</span>`;
              }).join('')}
            </div>
          </div>`
        : '';

    body = `
      ${policyLevers}
      ${pipelineBox}
      <div class="card-grid">
        ${shownEnergy.map((p) => {
          const done = au.energyBuilt.includes(p.id);
          const building = au.constructionQueue.find((q) => q.kind === 'energy' && q.id === p.id);
          const err = canBuildEnergy(au, p.id);
          const ctaLabel =
            p.contractKind === 'firming'
              ? 'Sign Firming Contract'
              : p.contractKind === 'transmission'
                ? 'Fund Transmission'
                : 'Sign Generation PPA';
          return `<div class="card${done ? ' done' : ''}">
            <div class="card-head"><b>${done ? '✓ ' : ''}${esc(p.name)}</b><span class="chip">${building ? `Building (${building.roundsLeft}Y)` : `${p.buildYears}Y · ${p.contractKind === 'firming' ? 'Firming' : p.contractKind === 'transmission' ? 'Grid' : 'PPA'}`}</span></div>
            <div class="pill-row">
              <span class="stat-pill ok">${icon('bolt', 11)} +${p.cleanGw.toFixed(2)} GW</span>
              <span class="stat-pill ok">${icon('sun', 11)} +${p.cleanPctGain}%</span>
              <span class="stat-pill">${icon('factory', 11)} -${p.coalRetiredPct}% Coal</span>
            </div>
            <button type="button" class="act-btn full" data-act="energy" data-id="${p.id}" ${done || building || err ? 'disabled' : ''} title="${esc(err || p.note)}">
              ${done ? 'Online ✓' : building ? `Under Construction (${building.roundsLeft} yr left)` : `${ctaLabel} · A$${p.budgetCost}B · ${p.mineralsCost}M`}
            </button>
          </div>`;
        }).join('')}
      </div>`;
  } else if (effectiveTab === 'dcs') {
    const shownDcs =
      state.scenario === 'train_megawatts'
        ? DATACENTRE_SPECS.filter((d) => ['nci_canberra', 'pawsey_wa', 'melbourne_sovereign'].includes(d.id))
        : DATACENTRE_SPECS;
    const ef = sovereignExaflops(au);
    const registryList = `<div class="section-title">Open AU Data Centre Registry (datacentres/au.json)</div>
      <div class="card">
        <div class="card-head">
          <b>Track Deals, PUE &amp; TFLOP/s per W</b>
          <span class="chip">${AU_DATACENTRES.length} Facilities</span>
        </div>
        <div class="meta">Click any facility to inspect known deals, request official operator figures, or suggest GitHub corrections.</div>
        <div class="dc-reg-list">
          ${AU_DATACENTRES.map((dc) => {
            const ownCls = dc.ownership === 'foreign_us_cloud_act' ? 'bad' : 'ok';
            return `<button type="button" class="dc-reg-row" data-dc-registry="${dc.id}">
              <span class="dcr-name"><b>${esc(dc.name)}</b> <i>${esc(dc.state)} · ${dc.capacityMw.value} MW</i></span>
              <span class="dcr-stats">
                <span class="stat-pill ${ownCls}">${dc.tflopsPerW.value.toFixed(2)} TF/W</span>
                <span class="chip">${dc.tflopsPerW.kind.toUpperCase()}</span>
              </span>
            </button>`;
          }).join('')}
        </div>
      </div>`;
    body = `
      <div class="card highlight">
        <div class="card-head">
          <b>Sovereign Data Centres &amp; Efficiency</b>
          <span class="chip">${au.sovereignGw.toFixed(2)} / ${state.scenario === 'train_megawatts' ? '0.40' : '1.00'} GW</span>
        </div>
        <div class="pill-row">
          <span class="stat-pill cyan">${icon('bolt', 11)} ${ef} EF (${au.tflopsPerW.toFixed(2)} TF/W)</span>
          <span class="stat-pill bad">US Cloud ${au.rentedUsGw.toFixed(2)} GW</span>
          <span class="stat-pill ok">Free Clean ${freeClean.toFixed(2)} GW</span>
        </div>
        <div class="btn-row">
          <button type="button" class="act-btn${au.efficiencyFrameworkPassed ? ' done' : ''}" data-policy-modal="efficiency_framework">
            <b>${au.efficiencyFrameworkPassed ? '✓ ' : ''}Ends of Inventions (TF/W)</b>
            <span>A$0.5B · 1 Dip → +1.40 TF/W</span>
          </button>
          <button type="button" class="act-btn" data-dc-registry="${AU_DATACENTRES[0].id}">
            <b>Open AU DC Registry</b>
            <span>Deals &amp; Request Official Data</span>
          </button>
        </div>
      </div>
      <div class="card-grid">
        ${shownDcs.map((d) => {
          const done = au.datacentresBuilt.includes(d.id);
          const building = au.constructionQueue.find((q) => q.kind === 'datacentre' && q.id === d.id);
          const err = canBuildDataCentre(au, d.id);
          return `<div class="card${done ? ' done' : ''}">
            <div class="card-head"><b>${done ? '✓ ' : ''}${esc(d.name)}</b><span class="chip">${building ? `Building (${building.roundsLeft}Y)` : `${d.buildYears}Y build`}</span></div>
            <div class="pill-row">
              <span class="stat-pill cyan">${icon('bolt', 11)} +${d.sovereignGw.toFixed(2)} GW AU</span>
              <span class="stat-pill ok">${icon('cloud', 11)} -${d.usDependencyDrop}% US Dep</span>
            </div>
            ${!done && !building && err ? `<div class="meta warn-text">${esc(err)}</div>` : ''}
            <button type="button" class="act-btn full" data-act="datacentre" data-id="${d.id}" ${done || building || err ? 'disabled' : ''}>
              ${done ? 'Online ✓' : building ? `Under Construction (${building.roundsLeft} yr left)` : `Commission · A$${d.budgetCost}B · ${d.mineralsCost}M`}
            </button>
          </div>`;
        }).join('')}
      </div>
      ${registryList}`;
  } else if (effectiveTab === 'models') {
    const shownRungs =
      state.scenario === 'train_consent'
        ? MODEL_RUNGS.filter((r) => r.id !== 'rung3_working_fleet')
        : MODEL_RUNGS;
    body = `
      <div class="card highlight">
        <div class="card-head">
          <b>Governance, Consent & Consented Corpus</b>
          <span class="chip">Consent: ${au.consentIntegrity}% · Corpus: ${au.corpus}</span>
        </div>
        <div class="btn-row">
          <button type="button" class="act-btn${au.provenanceActPassed ? ' done' : ''}" data-act="governance" data-id="provenance_act" ${au.provenanceActPassed || au.budgetB < 1 || au.diplomacy < 2 ? 'disabled' : ''}>
            <b>${au.provenanceActPassed ? '✓ ' : ''}Provenance Act</b>
            <span>A$1B · 2 Dip · +8% Consent</span>
          </button>
          <button type="button" class="act-btn${au.custodianProtocolRatified ? ' done' : ''}" data-act="governance" data-id="custodian_protocol" ${au.custodianProtocolRatified || au.budgetB < 0.5 || au.diplomacy < 1 ? 'disabled' : ''}>
            <b>${au.custodianProtocolRatified ? '✓ ' : ''}AIATSIS Custodian Protocol</b>
            <span>A$0.5B · 1 Dip · Unlocks Rung 4</span>
          </button>
          <button type="button" class="act-btn" data-act="governance" data-id="corpus_drive" ${au.budgetB < 1 ? 'disabled' : ''}>
            <b>Consented Corpus Drive</b>
            <span>A$1B · +8 Corpus · +3% Consent</span>
          </button>
        </div>
      </div>
      <div class="card-grid">
        ${shownRungs.map((r) => {
          const done = au.modelsTrained.includes(r.id);
          const err = canTrainModel(au, r.id);
          const artUrl = artBank[modelRungArtKey(r.id)] || '';
          return `<div class="card${done ? ' done' : ''}">
            <div class="card-head">
              <span class="card-title-with-crest">${artUrl ? `<img class="model-thumb" src="${artUrl}" alt="${esc(r.name)}" />` : ''}<b>${done ? '✓ ' : ''}${esc(r.name)}</b></span>
              <span class="chip">${esc(r.models)}</span>
            </div>
            <div class="meta">Needs ${r.sovereignGwRequired.toFixed(2)} GW (or ${Math.round(r.sovereignGwRequired * 1800)} EF) · ${r.corpusRequired} corpus · ≥${r.consentRequired}% consent · -${r.usDependencyDrop}% US dep</div>
            <div class="meta">${esc(r.note)}</div>
            ${!done && err ? `<div class="meta warn-text">${esc(err)}</div>` : ''}
            <button type="button" class="act-btn full" data-act="model" data-id="${r.id}" ${done || err ? 'disabled' : ''}>
              ${done ? 'Deployed Onshore ✓' : `Train Onshore · A$${r.budgetCost}B`}
            </button>
          </div>`;
        }).join('')}
      </div>`;
  } else {
    body = `
      <div class="card highlight edith-card">
        ${resolvedEdith ? `<img class="edith-img" src="${resolvedEdith}" alt="Edith Cowan" />` : ''}
        <div>
          <div class="card-head"><b>Edith Cowan · World Counterparty</b><span class="chip">${esc(edithBadge)}</span></div>
          <div class="meta">Every round, Edith evaluates Australia’s weakest sovereignty pillar and plays one of 5 geopolitical pressures — then explains the lesson in her Teacher’s Dispatch.</div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><b>Australian Treasury Grounding (FY26–27)</b><span class="chip">Deployable: A$${au.budgetB.toFixed(1)}B</span></div>
        <div class="meta">Commonwealth Receipts: <b>A$${AUS_TREASURY.annualReceiptsB}B/yr</b> · Payments: <b>A$${AUS_TREASURY.annualPaymentsB}B/yr</b> · GDP: <b>A$${AUS_TREASURY.gdpTrillion}T</b></div>
        <div class="meta">Sovereign Funds: NRF (<b>A$${AUS_TREASURY.nrfEnvelopeB}B</b>) · Rewiring the Nation (<b>A$${AUS_TREASURY.rewiringNationB}B</b>) · FMIA (<b>A$${AUS_TREASURY.fmiaTenYearB}B/10yr</b>) · Super Pool (<b>A$${AUS_TREASURY.superPoolTrillion}T</b>)</div>
      </div>
      <div class="dispatch-list">
        ${state.dispatches
          .slice(0, 12)
          .map(
            (d) => `<div class="dispatch ${d.who}">
              <div class="d-head"><b>R${d.round} · ${esc(d.title)}</b>${d.badge ? `<span>${esc(d.badge)}</span>` : ''}</div>
              <p>${esc(d.text)}</p>
            </div>`,
          )
          .join('')}
      </div>`;
  }

  // Coach card is now a floating top-left pill on the map, so the drawer stays pure & uncluttered
  return `${tabBar}<div class="hud-body">${body}</div>`;
}
