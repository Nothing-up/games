/**
 * Sandboxed iframe client for Masaq's Reach — Sovereign Australia (bundled to public/masaq-risk/engine.js).
 * Communicates with the Astro/React host (MasaqRiskFrame.tsx) strictly via postMessage.
 */
import { edithDecisionToOrder, pickEdithDoctrineMove } from '../ai/doctrine.ts';
import {
  AU_DATACENTRES,
  AU_DC_BY_ID,
  buildDcIssueUrl,
  buildDcOutreachLetter,
} from '../sim/auDatacentres.ts';
import {
  AU_MAP_NODES,
  AU_ZOOM_VIEWBOXES,
  type AuMapFilter,
  type AuZoomPreset,
} from '../sim/auGrid.ts';
import { METRIC_CITATIONS } from '../sim/citations.ts';
import { buildShareLinks, type CampaignFocus } from '../sim/campaign.ts';
import {
  buildMpMailto,
  buildPolicyLetter,
  CIVIC_POINTS_PER_POLICY,
  civicPointsTotal,
  lookupMpByPostcode,
  normalizePostcode,
  type AuMpDataset,
  type AuMpMatch,
  type CivicPolicyKey,
  type CivicProgress,
} from '../sim/civicMp.ts';
import { canBuildDataCentre, canBuildEnergy, DC_BY_ID, ENERGY_BY_ID, sovereignExaflops, TREATY_BY_ID } from '../sim/deals.ts';
import { createGovFundingSession, type GovFundingSession } from '../sim/govFunding.ts';
import { NRF_CO_INVESTORS } from '../sim/nrfInvestors.ts';
import { scenarioById } from '../sim/scenarios.ts';
import { applyOrder, createWorld, makePlayRecord, replay, type StepResult } from '../sim/step.ts';
import { createHaggleSession, type HaggleSession } from '../sim/treatyHaggle.ts';
import type {
  CountryId,
  DataCentreId,
  DealKind,
  EnergyProjectId,
  ModelRungId,
  PlayRecord,
  PressureLetter,
  ReachSnapshot,
  ScenarioId,
  TreatyId,
  WorldState,
} from '../sim/types.ts';
import { renderCanberraHud, type HudTab } from './australiaHud.ts';
import { renderAuDynamicInner, renderAuGridSvg } from './auMapSvg.ts';
import { countryArtKey, modelRungArtKey } from './artRegistry.ts';
import { renderSovereignCharterPng } from './charter.ts';
import { renderDebriefChartSvg } from './debriefChart.ts';
import { formatViewBox, MapCamera } from './mapCamera.ts';
import { MasaqSound } from './sound.ts';
import {
  canUndoLastOrder,
  describeOrderShort,
  extractRoundHistory,
  undoLastOrder,
} from '../sim/history.ts';
import { RUNG_BY_ID } from '../sim/deals.ts';
import { AU_UNIVERSITIES, COALITION_AU_DCS } from '../sim/coalition.ts';
import { renderCoalitionModal, type CoalitionModalState } from './modals/coalitionModal.ts';
import {
  LEADER_TO_CC,
  renderDiplomacyModal,
  type DiplomacyModalState,
  type LeaderId,
} from './modals/diplomacyModal.ts';
import { renderGovFundingModal } from './modals/govFundingModal.ts';
import { renderHaggleModal } from './modals/haggleModal.ts';
import { renderNrfInvestorsModal, type NrfInvestorsModalState } from './modals/nrfInvestorsModal.ts';
import {
  AU_SUBSEA_CABLES,
  REACH_SUBSEA_CABLES_URL,
  buildSubseaCableIssueUrl,
} from '../sim/auSubseaCables.ts';
import { MAP_H, MAP_W, project, renderBoardDynamicInner, renderBoardSvg } from './boardSvg.ts';
import { icon } from './icons.ts';
import { INTRO_STEPS, renderIntroWizard } from './introWizard.ts';
import { MasaqPad } from './pad.ts';

interface BootPayload {
  seed: number;
  scenario?: ScenarioId;
  snapshot?: ReachSnapshot | null;
  edithPortrait?: string;
  envoyPortraits?: Record<string, string>;
  edithBadge?: string;
  replay?: PlayRecord | null;
  savedState?: WorldState | null;
  showIntro?: boolean;
  auMps?: AuMpDataset | null;
  civicProgress?: CivicProgress | null;
  audioPrefs?: { muted: boolean; voice: boolean } | null;
  campaignRef?: string;
  campaignFocus?: CampaignFocus | null;
  siteOrigin?: string;
}

declare global {
  interface Window {
    __MASAQ_RISK__?: BootPayload;
  }
}

const boot: BootPayload = window.__MASAQ_RISK__ || { seed: 1 };
const bootScenario: ScenarioId = boot.scenario || 'campaign';

let state: WorldState = boot.replay
  ? replay(boot.replay.seed, boot.replay.log, boot.snapshot, boot.replay.scenario || bootScenario)
  : boot.savedState
    ? boot.savedState
    : createWorld(boot.seed, boot.snapshot, bootScenario);

let selectedCc: CountryId | null = 'nl';
let selectedAuId: string | null = null;
let selectedDcPinId: string | null = null;
let auMapFilter: AuMapFilter = 'all';
let showWorldCables = true;
let selectedCableId: string | null = null;
let introOpen = Boolean(boot.showIntro);
let introStep = 0;
let civicProgress: CivicProgress = {
  postcode: boot.civicProgress?.postcode || '',
  drafted: { ...(boot.civicProgress?.drafted || {}) },
};
let selectedElectorateIdx = 0;
let activePolicyModal:
  | 'super_co_invest'
  | 'scope2_mandate'
  | 'efficiency_framework'
  | 'gov_funding'
  | 'nrf_investors'
  | 'coalition'
  | 'dc_registry'
  | 'diplomacy_roster'
  | 'haggle_treaty'
  | null =
  boot.campaignFocus === 'scope2'
    ? 'scope2_mandate'
    : boot.campaignFocus === 'super'
      ? 'super_co_invest'
      : null;
const coalitionUi: CoalitionModalState = {
  tab: 'investors',
  investorId: NRF_CO_INVESTORS[0].id,
  dcId: COALITION_AU_DCS[0]?.id || '',
  uniId: AU_UNIVERSITIES[0].id,
  draft: {
    senderName: '',
    senderRole: '',
    cohortSize: '100',
  },
  emailsSent: 0,
};
let haggleSession: HaggleSession | null = null;
let govFundingSession: GovFundingSession = createGovFundingSession('nrf_crit_tech');
const nrfInvestorsUi: NrfInvestorsModalState = {
  activeInvestorId: NRF_CO_INVESTORS[0].id,
  filter: 'all',
  pitch: {
    mode: 'compute_pool',
    startupName: '',
    founderName: '',
    modelFocus: 'efficient, auditable Australian domain AI models',
    targetRaiseAudM: '5',
  },
};
let activeRegistryDcId: string = AU_DATACENTRES[0].id;
const diplomacyUi: DiplomacyModalState = {
  activeLeader: 'trump',
  activeDipCc: null,
  negGive: 'pilbara_lithium',
  negGet: 'euv_lithography',
  negTier: 2,
};
let auZoom: AuZoomPreset = 'all';
const worldCam = new MapCamera(
  { x: 0, y: 0, w: MAP_W, h: MAP_H },
  { maxW: MAP_W, maxH: MAP_H, minW: MAP_W / 4, worldW: MAP_W, worldH: MAP_H },
);
const auCam = new MapCamera(
  { ...AU_ZOOM_VIEWBOXES.all },
  { maxW: AU_ZOOM_VIEWBOXES.all.w, maxH: AU_ZOOM_VIEWBOXES.all.h, minW: 90, worldW: 1080, worldH: 540 },
);
let mapMode: 'au' | 'world' =
  state.scenario === 'train_megawatts' || state.scenario === 'train_consent' || state.scenario === 'train_coalition' ? 'au' : 'world';
// Full-bleed map first in Training 1 & 4; open drawer automatically in Training 2/3 & Full Campaign
let drawerOpen = state.scenario !== 'train_megawatts' && state.scenario !== 'train_coalition';
let activeTab: HudTab =
  state.scenario === 'train_megawatts'
    ? 'energy'
    : state.scenario === 'train_consent'
      ? 'models'
      : 'deals';
let edithBadge = boot.edithBadge || 'Edith Cowan · Teacher Doctrine';
let toastTimer = 0;
let reportedEnd = false;
let lastAnnouncedRound = state.round;
let lastSpokenOfferId: string | null = null;

// Phase 1: Live streamed art bank (instant boot + lazy country/bloc plates)
const artBank: Record<string, string> = { ...(boot.envoyPortraits || {}) };
if (boot.edithPortrait) artBank.edith = boot.edithPortrait;
const requestedArtKeys = new Set<string>(Object.keys(artBank));

function getArt(key: string | null | undefined): string {
  if (!key) return '';
  return artBank[key] || boot.envoyPortraits?.[key] || (key === 'edith' ? boot.edithPortrait || '' : '');
}

function ensureArt(...keys: (string | null | undefined)[]) {
  const missing: string[] = [];
  for (const k of keys) {
    if (!k || artBank[k] || requestedArtKeys.has(k)) continue;
    requestedArtKeys.add(k);
    missing.push(k);
  }
  if (missing.length > 0) {
    postHost({ type: 'request_art', keys: missing });
  }
}

// Phase 3: Web Audio soundscape, foley & opt-in voice
const sfx = new MasaqSound({
  muted: Boolean(boot.audioPrefs?.muted),
  voice: Boolean(boot.audioPrefs?.voice),
});
const wakeAudioOnce = () => sfx.wake();
window.addEventListener('pointerdown', wakeAudioOnce, { passive: true });
window.addEventListener('keydown', wakeAudioOnce, { passive: true });

function syncMusicMood() {
  const tense =
    state.au.usDependency >= 80 ||
    state.au.gridStability < 55 ||
    Boolean(state.pendingOffer) ||
    activePolicyModal === 'haggle_treaty' ||
    Boolean(worldTurnBeat);
  sfx.setMood(state.outcome ? 'off' : tense ? 'tense' : 'calm');
}

// Phase 4: Theatrical Edith World Turn beat & rolling topbar flash state
interface WorldTurnBeat {
  title: string;
  dispatch: string;
  targetCc: CountryId;
  deltas: { label: string; cls: 'ok' | 'bad' | 'cyan' }[];
  counterTab: HudTab;
  prevMode: 'au' | 'world';
}
let worldTurnBeat: WorldTurnBeat | null = null;
let shockCc: CountryId | null = null;
let worldTurnTimer = 0;

// Phase 1: Model Rung Milestone Reveal modal
let milestoneRung: ModelRungId | null = null;

// Telemetry change tracker for topbar flash pulses
let lastTelemetry = {
  sovereignGw: state.au.sovereignGw,
  cleanGridPct: state.au.cleanGridPct,
  usDependency: state.au.usDependency,
  consentIntegrity: state.au.consentIntegrity,
  budgetB: state.au.budgetB,
};
let metricFlashes: Record<string, 'flash-ok' | 'flash-bad' | ''> = {};

function computeTelemetryFlashes() {
  const { au } = state;
  const next: Record<string, 'flash-ok' | 'flash-bad' | ''> = {};
  if (au.sovereignGw > lastTelemetry.sovereignGw + 1e-6) next.sovereignGw = 'flash-ok';
  if (au.cleanGridPct > lastTelemetry.cleanGridPct) next.cleanGridPct = 'flash-ok';
  else if (au.cleanGridPct < lastTelemetry.cleanGridPct) next.cleanGridPct = 'flash-bad';
  if (au.usDependency < lastTelemetry.usDependency) next.usDependency = 'flash-ok';
  else if (au.usDependency > lastTelemetry.usDependency) next.usDependency = 'flash-bad';
  if (au.consentIntegrity > lastTelemetry.consentIntegrity) next.consentIntegrity = 'flash-ok';
  else if (au.consentIntegrity < lastTelemetry.consentIntegrity) next.consentIntegrity = 'flash-bad';
  if (au.budgetB > lastTelemetry.budgetB + 0.05) next.budgetB = 'flash-ok';
  else if (au.budgetB < lastTelemetry.budgetB - 0.05) next.budgetB = 'flash-bad';
  metricFlashes = next;
  lastTelemetry = {
    sovereignGw: au.sovereignGw,
    cleanGridPct: au.cleanGridPct,
    usDependency: au.usDependency,
    consentIntegrity: au.consentIntegrity,
    budgetB: au.budgetB,
  };
}

function dismissWorldTurn(restoreMode = true) {
  window.clearTimeout(worldTurnTimer);
  const beat = worldTurnBeat;
  worldTurnBeat = null;
  shockCc = null;
  if (restoreMode && beat && beat.prevMode !== mapMode) {
    mapMode = beat.prevMode;
  }
  syncMusicMood();
  renderMap();
}

function triggerUndo() {
  const undoable = canUndoLastOrder(state);
  if (!undoable) return;
  const label = describeOrderShort(undoable.order);
  const prev = undoLastOrder(state, boot.snapshot);
  if (!prev) return;
  state = prev;
  sfx.play('undo');
  postHost({ type: 'save', state });
  showToast(`Undid: ${label}`);
  render();
}

function spawnYieldFloat(text: string) {
  const el = document.createElement('div');
  el.className = 'yield-float';
  el.textContent = text;
  elMap.appendChild(el);
  window.setTimeout(() => el.remove(), 1550);
}

function showYearBanner(title: string, sub: string) {
  const el = document.createElement('div');
  el.className = 'year-banner';
  el.innerHTML = `<b>${esc(title)}</b><span>${esc(sub)}</span>`;
  elMap.appendChild(el);
  window.setTimeout(() => el.remove(), 2500);
}

function animateAuZoom(targetPreset: AuZoomPreset) {
  auZoom = targetPreset;
  auCam.flyTo(AU_ZOOM_VIEWBOXES[targetPreset], 0.42);
}

const elTop = document.getElementById('topbar')!;
const elMap = document.getElementById('map-pane')!;
const elHud = document.getElementById('hud-pane')!;
const elModal = document.getElementById('modal-layer')!;
const elToast = document.getElementById('toast')!;

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
}

function showToast(msg: string) {
  elToast.textContent = msg;
  elToast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => elToast.classList.remove('show'), 2800);
}

function zoomAuBy(factor: number, focusFracX = 0.5, focusFracY = 0.5) {
  auCam.zoomAt(factor, focusFracX, focusFracY);
  if (auCam.target.w >= AU_ZOOM_VIEWBOXES.all.w - 10) auZoom = 'all';
}

function postHost(msg: Record<string, unknown>) {
  try {
    window.parent.postMessage({ masaqRisk: true, ...msg }, '*');
  } catch {
    /* standalone */
  }
}

function checkAndReportOutcome() {
  if (state.outcome && !reportedEnd) {
    reportedEnd = true;
    postHost({
      type: 'result',
      result: state.outcome.result,
      reason: state.outcome.reason,
      play: makePlayRecord(state, !boot.savedState, edithBadge),
    });
  }
}

function citedMetric(citeKey: string, cls: string, labelHtml: string): string {
  const c = METRIC_CITATIONS[citeKey];
  if (!c) return `<span class="metric ${cls}">${labelHtml}</span>`;
  const kindCls = c.kind === 'official' ? 'ok' : c.kind === 'reported' ? 'cyan' : 'warn';
  return `<span class="metric-wrap" tabindex="0">
    <span class="metric ${cls}">${labelHtml}</span>
    <div class="cite-pop" role="tooltip">
      <div class="cp-head"><b>${esc(c.title)}</b><span class="cp-kind ${kindCls}">${c.kind.toUpperCase()}</span></div>
      <div class="cp-body">${esc(c.explanation)}</div>
      <div class="cp-src">Source: ${esc(c.source)} · Checked ${esc(c.checked)}</div>
      <a class="cp-link" href="${esc(c.issueUrl)}" target="_blank" rel="noreferrer">Suggest correction on GitHub ↗</a>
    </div>
  </span>`;
}

function renderTopbar() {
  computeTelemetryFlashes();
  const { au, scenario } = state;
  const ev = state.calendar[Math.min(state.round - 1, state.calendar.length - 1)];
  const depGoal = scenario === 'train_megawatts' ? 50 : 20;
  const depClass = `${au.usDependency <= depGoal ? 'ok' : au.usDependency >= 80 ? 'bad' : ''} ${metricFlashes.usDependency || ''}`.trim();
  const gwGoal = scenario === 'train_megawatts' ? 0.4 : 1.0;
  const gwClass = `${au.sovereignGw >= gwGoal ? 'ok' : ''} ${metricFlashes.sovereignGw || ''}`.trim();
  const cleanClass = `${au.cleanGridPct >= (scenario === 'train_megawatts' ? 70 : 75) ? 'ok' : ''} ${metricFlashes.cleanGridPct || ''}`.trim();
  const consentClass = `${au.consentIntegrity >= 80 ? 'ok' : 'bad'} ${metricFlashes.consentIntegrity || ''}`.trim();
  const budgetClass = metricFlashes.budgetB || '';
  const ef = sovereignExaflops(au);
  const effClass = au.tflopsPerW >= 2.2 ? 'ok' : '';

  const dipBtn = `<button type="button" class="metric dip-btn" id="btn-open-diplomacy" title="Trade & Diplomacy — Diplomacy opens the door, Trade builds sovereignty">${icon('pillar')} Trade &amp; Diplomacy <b>${au.diplomacy}</b></button>`;
  const govWonCount = au.govGrantsWon?.length ?? 0;
  const govFundBtn = `<button type="button" class="metric gov-fund-btn${govWonCount > 0 ? ' ok' : ''}" id="btn-open-gov-funding" title="Canberra AI Funding Pitch — Learn how to unlock NRF, CEFC/ARENA, Future Made in Australia & R&DTI/NCRIS funding">${icon('coin')} Gov AI Funding <b>${govWonCount}/4</b></button>`;
  const co = au.coalition;
  const coDonePillars =
    (co && co.investorsRecruited.length >= 2 ? 1 : 0) +
    (co?.nrfMatched ? 1 : 0) +
    (co && co.datacentresRecruited.length >= 2 ? 1 : 0) +
    (co && co.universitiesRecruited.length >= 3 ? 1 : 0);
  const coalitionBtn = `<button type="button" class="metric gov-fund-btn${co?.cohortLaunched ? ' ok' : ''}" id="btn-open-coalition" title="Coalition of the Willing — Recruit NRF, Co-Investors, AU Data Centres & AU Universities for 1B Student Startups (and send real recruitment emails)">${icon('shield')} Coalition Room <b>${coDonePillars}/4</b></button>`;

  // Progressive disclosure with cited hover popovers & bespoke vector glyphs (zero emojis)
  const metricsHtml =
    scenario === 'train_megawatts'
      ? `
        ${citedMetric('sovereignGw', gwClass, `${icon('bolt')} <b>${au.sovereignGw.toFixed(2)}</b>/0.40 GW`)}
        ${citedMetric('tflopsPerW', effClass, `<b>${ef} EF</b> (${au.tflopsPerW.toFixed(1)} TF/W)`)}
        ${citedMetric('cleanGrid', cleanClass, `${icon('sun')} Clean <b>${au.cleanGridPct}%</b>`)}
        ${citedMetric('usDependency', depClass, `${icon('cloud')} US Dep <b>${au.usDependency}%</b>`)}
        ${citedMetric('treasury', '', `${icon('coin')} A$<b>${au.budgetB.toFixed(1)}B</b>`)}
        ${dipBtn}
      `
      : scenario === 'train_minerals'
        ? `
          ${citedMetric('usDependency', depClass, `${icon('cloud')} US Dep <b>${au.usDependency}%</b>`)}
          ${citedMetric('tflopsPerW', effClass, `<b>${au.tflopsPerW.toFixed(1)} TF/W</b>`)}
          ${citedMetric('treasury', '', `${icon('coin')} A$<b>${au.budgetB.toFixed(1)}B</b>`)}
          <span class="metric" title="Critical Minerals Leverage">${icon('mineral')} Minerals <b>${au.minerals}</b></span>
          ${dipBtn}
        `
        : scenario === 'train_consent'
          ? `
            ${citedMetric('sovereignGw', gwClass, `${icon('bolt')} <b>${au.sovereignGw.toFixed(2)}</b> GW`)}
            ${citedMetric('tflopsPerW', effClass, `<b>${ef} EF</b> (${au.tflopsPerW.toFixed(1)} TF/W)`)}
            <span class="metric ${consentClass}" title="Consent & Provenance Integrity (Goal ≥ 85%)">${icon('scale')} Consent <b>${au.consentIntegrity}%</b></span>
            <span class="metric" title="Consented Sovereign Corpus">${icon('book')} Corpus <b>${au.corpus}</b></span>
            ${citedMetric('treasury', '', `${icon('coin')} A$<b>${au.budgetB.toFixed(1)}B</b>`)}
            ${dipBtn}
          `
          : scenario === 'train_coalition'
            ? `
              ${coalitionBtn}
              ${govFundBtn}
              <span class="metric" title="Recruited NRF Co-Investors">${icon('coin')} Investors <b>${co?.investorsRecruited.length ?? 0}/2</b></span>
              <span class="metric" title="Onboarded Australian-Owned Data Centres">${icon('bolt')} AU DCs <b>${co?.datacentresRecruited.length ?? 0}/2</b></span>
              <span class="metric" title="Partnered Australian Universities">${icon('book')} AU Unis <b>${co?.universitiesRecruited.length ?? 0}/3</b></span>
              <span class="metric${coalitionUi.emailsSent > 0 ? ' ok' : ''}" title="Real-world outreach emails drafted while playing">Outreach <b>${coalitionUi.emailsSent}</b></span>
            `
            : `
              ${citedMetric('sovereignGw', gwClass, `${icon('bolt')} <b>${au.sovereignGw.toFixed(2)}</b>/1.0 GW`)}
              ${citedMetric('tflopsPerW', effClass, `<b>${ef} EF</b> (${au.tflopsPerW.toFixed(1)} TF/W)`)}
              ${citedMetric('cleanGrid', cleanClass, `${icon('sun')} <b>${au.cleanGridPct}%</b>`)}
              ${citedMetric('usDependency', depClass, `${icon('cloud')} Dep <b>${au.usDependency}%</b>`)}
              <span class="metric ${consentClass}" title="Consent & Provenance Integrity (Goal ≥ 80%)">${icon('scale')} <b>${au.consentIntegrity}%</b></span>
              ${citedMetric('treasury', budgetClass, `${icon('coin')} A$<b>${au.budgetB.toFixed(1)}B</b>`)}
              ${govFundBtn}
              ${coalitionBtn}
              ${dipBtn}
            `;

  elTop.innerHTML = `
    <span class="brand">MASAQ’S REACH · AU</span>
    ${metricsHtml}
    <span class="spacer"></span>
    <button type="button" class="metric audio-btn${!sfx.muted ? ' on' : ''}" id="btn-toggle-sfx" title="Toggle Web Audio sound effects and chamber score">${sfx.muted ? 'Audio Off' : 'Audio On'}</button>
    <button type="button" class="metric audio-btn${sfx.voiceEnabled && !sfx.muted ? ' on' : ''}" id="btn-toggle-voice" title="Toggle spoken Edith Cowan dispatches & envoy voiceover">Voice ${sfx.voiceEnabled ? 'On' : 'Off'}</button>
    <span class="cal-pill" title="${esc(ev.note)}">${scenario === 'train_megawatts' ? `Year ${Math.min(state.round, state.maxRounds)}/5 · ${esc(ev.date)}` : `R${Math.min(state.round, state.maxRounds)}/${state.maxRounds} · ${esc(ev.date)}`}</span>
  `;
  document.getElementById('btn-toggle-sfx')?.addEventListener('click', () => {
    sfx.wake();
    sfx.setMuted(!sfx.muted);
    postHost({ type: 'save_audio_prefs', prefs: { muted: sfx.muted, voice: sfx.voiceEnabled } });
    if (!sfx.muted) sfx.play('select');
    renderTopbar();
  });
  document.getElementById('btn-toggle-voice')?.addEventListener('click', () => {
    sfx.wake();
    sfx.setVoiceEnabled(!sfx.voiceEnabled);
    if (sfx.voiceEnabled && sfx.muted) sfx.setMuted(false);
    postHost({ type: 'save_audio_prefs', prefs: { muted: sfx.muted, voice: sfx.voiceEnabled } });
    sfx.play('select');
    renderTopbar();
  });
  document.getElementById('btn-open-diplomacy')?.addEventListener('click', () => {
    activePolicyModal = 'diplomacy_roster';
    renderModal();
  });
  document.getElementById('btn-open-gov-funding')?.addEventListener('click', () => {
    activePolicyModal = 'gov_funding';
    renderModal();
  });
  document.getElementById('btn-open-coalition')?.addEventListener('click', () => {
    activePolicyModal = 'coalition';
    renderModal();
  });
}

function copyPolicyText(text: string, toastMsg: string) {
  postHost({ type: 'copy_text', text });
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(text).catch(() => {
      /* host fallback already triggered */
    });
  } else {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch {
      /* host fallback already triggered */
    }
  }
  showToast(toastMsg);
}

const APH_CONTACT_URL = 'https://www.aph.gov.au/Senators_and_Members/Contacting_Senators_and_Members';

function renderMpLookupResult(policy: CivicPolicyKey): { html: string; activeMp: AuMpMatch | null } {
  const pc = normalizePostcode(civicProgress.postcode);
  if (!pc) {
    return {
      html: `<div class="mp-hint">Enter your 4-digit AU postcode to find your Federal MP &amp; auto-draft a constituent email (+${CIVIC_POINTS_PER_POLICY} Civic Pts).</div>`,
      activeMp: null,
    };
  }
  const matches = lookupMpByPostcode(boot.auMps, pc);
  if (matches.length === 0) {
    return {
      html: `<div class="mp-hint">No federal electorate matched <b>${esc(pc)}</b> — use the APH Directory link below.</div>`,
      activeMp: null,
    };
  }
  const idx = Math.min(selectedElectorateIdx, matches.length - 1);
  const mp = matches[idx];
  const { href } = buildMpMailto(policy, mp, pc);
  const elecPills =
    matches.length > 1
      ? `<div class="mp-electorate-pills" role="group" aria-label="Select your electorate">
          ${matches
            .map(
              (m, i) =>
                `<button type="button" class="mp-elec-pill${i === idx ? ' on' : ''}" data-mp-idx="${i}">${esc(m.electorate)}</button>`,
            )
            .join('')}
        </div>`
      : '';
  const drafted = Boolean(civicProgress.drafted[policy]);
  const share = buildShareLinks({
    origin: boot.siteOrigin || 'https://nothingup.org',
    ref: boot.campaignRef,
    policy,
    electorate: mp.electorate,
    mpName: mp.name,
  });
  return {
    activeMp: mp,
    html: `${elecPills}
      <div class="mp-card">
        <div class="mp-meta">
          <strong>${esc(mp.name)} · ${esc(mp.electorate)} (${esc(mp.party)})</strong>
          <span>${esc(mp.email)}</span>
        </div>
        <a class="mp-mailto-btn" id="btn-mp-mailto" href="${esc(href)}" target="_blank" rel="noopener noreferrer">
          ${drafted ? 'Email Again ↗' : `Draft Email (+${CIVIC_POINTS_PER_POLICY} Pts) ↗`}
        </a>
      </div>
      <div class="civic-links">
        <a class="civic-link" href="${esc(share.xHref)}" target="_blank" rel="noopener noreferrer">Share on X ↗</a>
        <a class="civic-link" href="${esc(share.blueskyHref)}" target="_blank" rel="noopener noreferrer">Bluesky ↗</a>
        <a class="civic-link" href="${esc(`${(boot.siteOrigin || '').replace(/\/+$/, '')}/orbitals/masaq/press${boot.campaignRef ? `?ref=${encodeURIComponent(boot.campaignRef)}` : ''}`)}" target="_blank" rel="noopener noreferrer">Press Insights ↗</a>
      </div>`,
  };
}

function renderCivicActionBox(policy: CivicPolicyKey, heading: string, copyLabel: string): string {
  const pts = civicPointsTotal(civicProgress);
  const drafted = Boolean(civicProgress.drafted[policy]);
  const { html } = renderMpLookupResult(policy);
  return `<div class="civic-box" id="civic-action-box">
    <div class="civic-head">
      <b>${esc(heading)}</b>
      <span class="civic-pts-badge" id="civic-pts-badge">${pts} Civic Pts${drafted ? ' · Drafted ✓' : ''}</span>
    </div>
    <div class="mp-lookup-row">
      <input type="text" class="mp-input" id="mp-postcode-input" inputmode="numeric" maxlength="4" placeholder="Postcode (e.g. 2000)" value="${esc(civicProgress.postcode)}" aria-label="Australian 4-digit postcode" />
      <div class="civic-links">
        <button type="button" class="mbtn" id="btn-copy-civic">${esc(copyLabel)}</button>
        <a class="civic-link" href="${APH_CONTACT_URL}" target="_blank" rel="noopener noreferrer">APH Directory ↗</a>
      </div>
    </div>
    <div id="mp-lookup-result">${html}</div>
  </div>`;
}

function bindCivicActionBox(policy: CivicPolicyKey, copyToast: string) {
  const resultEl = document.getElementById('mp-lookup-result');
  const ptsBadgeEl = document.getElementById('civic-pts-badge');

  const wireResultEvents = () => {
    resultEl?.querySelectorAll<HTMLButtonElement>('[data-mp-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedElectorateIdx = Number(btn.dataset.mpIdx) || 0;
        refreshLookup();
      });
    });
    document.getElementById('btn-mp-mailto')?.addEventListener('click', () => {
      const pc = normalizePostcode(civicProgress.postcode);
      const matches = lookupMpByPostcode(boot.auMps, pc);
      const mp = matches[Math.min(selectedElectorateIdx, Math.max(0, matches.length - 1))];
      if (!mp) return;
      const isNew = !civicProgress.drafted[policy];
      civicProgress = {
        postcode: pc,
        drafted: {
          ...civicProgress.drafted,
          [policy]: { electorate: mp.electorate, mpName: mp.name, postcode: pc, at: Date.now() },
        },
      };
      postHost({ type: 'save_civic', civic: civicProgress });
      postHost({ type: 'campaign_event', event: 'email_drafted', policy, electorate: mp.electorate });
      if (ptsBadgeEl) {
        ptsBadgeEl.textContent = `${civicPointsTotal(civicProgress)} Civic Pts · Drafted ✓`;
      }
      refreshLookup();
      showToast(
        isNew
          ? `+${CIVIC_POINTS_PER_POLICY} Civic Pts · Drafted email to ${mp.name} (${mp.electorate})!`
          : `Opened draft email to ${mp.name} (${mp.electorate}).`,
      );
    });
  };

  const refreshLookup = () => {
    if (!resultEl) return;
    const { html } = renderMpLookupResult(policy);
    resultEl.innerHTML = html;
    wireResultEvents();
  };

  wireResultEvents();

  const inputEl = document.getElementById('mp-postcode-input') as HTMLInputElement | null;
  inputEl?.addEventListener('input', () => {
    const cleaned = inputEl.value.replace(/\D/g, '').slice(0, 4);
    if (inputEl.value !== cleaned) inputEl.value = cleaned;
    civicProgress = { ...civicProgress, postcode: cleaned };
    selectedElectorateIdx = 0;
    postHost({ type: 'save_civic', civic: civicProgress });
    const matches = lookupMpByPostcode(boot.auMps, cleaned);
    if (matches.length > 0) {
      postHost({ type: 'campaign_event', event: 'mp_lookup', policy, electorate: matches[0].electorate });
    }
    refreshLookup();
  });

  document.getElementById('btn-copy-civic')?.addEventListener('click', () => {
    const pc = normalizePostcode(civicProgress.postcode);
    const matches = lookupMpByPostcode(boot.auMps, pc);
    const mp = matches[Math.min(selectedElectorateIdx, Math.max(0, matches.length - 1))] || null;
    const { body } = buildPolicyLetter(policy, mp, pc);
    copyPolicyText(body, mp ? `${copyToast} (addressed to ${mp.name})` : copyToast);
  });
}

function closeIntro() {
  if (!introOpen) return;
  introOpen = false;
  postHost({ type: 'intro_done' });
  renderModal();
}

function renderModal() {
  if (state.outcome) {
    const win = state.outcome.result === 'win';
    const training = scenarioById(state.scenario);
    const nextLabel =
      training && win
        ? training.next === 'campaign'
          ? 'Start Full 18-Round Campaign →'
          : `Next: ${scenarioById(training.next)?.short || 'Next Training'} →`
        : '';
    const gwGoal = state.scenario === 'train_megawatts' ? 0.4 : 1.0;
    const history = extractRoundHistory(state.seed, state.log, boot.snapshot, state.scenario);
    const chartHtml = renderDebriefChartSvg(history, gwGoal);
    const share = buildShareLinks({
      origin: boot.siteOrigin || 'https://nothingup.org',
      ref: boot.campaignRef,
      policy: 'scope2_mandate',
    });
    elModal.className = 'modal-layer show';
    elModal.innerHTML = `<div class="modal-card ${win ? 'win' : 'lose'}">
      <div class="eyebrow">${win ? (training ? `TRAINING ${training.index}/4 COMPLETE` : 'SOVEREIGN SUFFICIENCY ACHIEVED') : 'CAMPAIGN CONCLUDED'}</div>
      <h2>${win ? (training ? training.short : 'Australia Stands On Its Own Compute') : state.outcome.reason === 'digital_vassalage' ? 'Digital Vassalage' : state.outcome.reason === 'grid_blackout' ? 'Grid Blackout' : 'Calendar Expired'}</h2>
      <p>${esc(state.outcome.summary)}</p>
      ${chartHtml}
      <div class="score-row">
        <span>Sovereign Compute: <b>${state.au.sovereignGw.toFixed(2)} GW</b></span>
        <span>Clean Grid: <b>${state.au.cleanGridPct}%</b></span>
        <span>US Dependency: <b>${state.au.usDependency}%</b></span>
        <span>Consent: <b>${state.au.consentIntegrity}%</b></span>
        <span>Deals: <b>${state.tally.dealsSigned}</b></span>
        <span>Treaties Renegotiated: <b>${state.tally.treatiesRenegotiated}</b></span>
      </div>
      <div class="btn-row center">
        ${nextLabel ? `<button type="button" class="go-btn" id="btn-next-scenario">${esc(nextLabel)}</button>` : ''}
        <button type="button" class="act-btn" id="btn-download-charter">Download Sovereign Charter (PNG)</button>
        <a class="act-btn" href="${esc(share.xHref)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Share on X ↗</a>
        <a class="act-btn" href="${esc(share.blueskyHref)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Bluesky ↗</a>
        <button type="button" class="${nextLabel ? 'act-btn' : 'go-btn'}" id="btn-restart">${training ? 'Replay Scenario' : 'New Campaign'}</button>
      </div>
    </div>`;
    document.getElementById('btn-download-charter')?.addEventListener('click', () => {
      const png = renderSovereignCharterPng(state, history);
      if (png) {
        sfx.play('treaty');
        postHost({
          type: 'download_png',
          dataUrl: png,
          filename: `masaq-sovereign-charter-seed-${state.seed}.png`,
        });
        showToast('Sovereign Charter PNG generated!');
      }
    });
    document.getElementById('btn-next-scenario')?.addEventListener('click', () => {
      if (training) postHost({ type: 'next_scenario', next: training.next });
    });
    document.getElementById('btn-restart')?.addEventListener('click', () => {
      postHost({ type: 'restart' });
    });
    return;
  }

  if (milestoneRung) {
    const spec = RUNG_BY_ID[milestoneRung];
    const artKey = modelRungArtKey(milestoneRung);
    ensureArt(artKey);
    const img = getArt(artKey);
    elModal.className = 'modal-layer show';
    elModal.innerHTML = `<div class="modal-card envoy-modal policy-modal">
      <div class="envoy-portrait-col">
        ${img ? `<img class="envoy-img" src="${img}" alt="${esc(spec.name)}" />` : `<div class="envoy-placeholder">${icon('book', 38)}</div>`}
        <div class="envoy-plate">
          <b>${esc(spec.name)}</b>
          <span>Rung ${spec.rung} · Onshore Australian Weights</span>
        </div>
      </div>
      <div class="envoy-body">
        <div class="eyebrow">SOVEREIGN MODEL MILESTONE · DEPLOYED ONSHORE</div>
        <h2>${esc(spec.models)}</h2>
        <blockquote class="envoy-quote">“${esc(spec.note)}”</blockquote>
        <div class="pill-row envoy-pills">
          <span class="stat-pill ok">${icon('cloud', 11)} -${spec.usDependencyDrop}% US Dependency</span>
          <span class="stat-pill cyan">${icon('bolt', 11)} ${state.au.sovereignGw.toFixed(2)} GW Sovereign Fleet</span>
          <span class="stat-pill ok">${icon('scale', 11)} ${state.au.consentIntegrity}% Consent Integrity</span>
        </div>
        <div class="btn-row envoy-actions">
          <button type="button" class="go-btn" id="btn-close-milestone">Continue Campaign →</button>
        </div>
      </div>
    </div>`;
    document.getElementById('btn-close-milestone')?.addEventListener('click', () => {
      milestoneRung = null;
      sfx.play('select');
      renderModal();
    });
    return;
  }

  if (introOpen) {
    elModal.className = 'modal-layer show';
    elModal.innerHTML = renderIntroWizard(
      introStep,
      { edith: getArt('edith'), envoys: artBank },
      state.scenario,
    );
    elModal.querySelectorAll<HTMLButtonElement>('[data-intro-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.introStep);
        if (Number.isFinite(idx) && idx >= 0 && idx < INTRO_STEPS.length) {
          introStep = idx;
          renderModal();
        }
      });
    });
    document.getElementById('btn-intro-prev')?.addEventListener('click', () => {
      if (introStep > 0) {
        introStep -= 1;
        renderModal();
      }
    });
    document.getElementById('btn-intro-next')?.addEventListener('click', () => {
      if (introStep < INTRO_STEPS.length - 1) {
        introStep += 1;
        renderModal();
      } else {
        closeIntro();
      }
    });
    document.getElementById('btn-intro-skip')?.addEventListener('click', () => {
      closeIntro();
    });
    return;
  }

  if (state.pendingOffer && !activePolicyModal) {
    const o = state.pendingOffer;
    const portrait = getArt(o.envoyKey);
    if (lastSpokenOfferId !== o.id) {
      lastSpokenOfferId = o.id;
      sfx.play('offer_alert');
      sfx.speak(o.dialogue, 'us');
    }
    elModal.className = 'modal-layer show';
    elModal.innerHTML = `<div class="modal-card offer envoy-modal">
      <div class="envoy-portrait-col">
        ${portrait ? `<img class="envoy-img" src="${portrait}" alt="${esc(o.envoyName)}" />` : `<div class="envoy-placeholder">${icon('cloud', 38)}</div>`}
        <div class="envoy-plate">
          <b>${esc(o.envoyName)}</b>
          <span>${esc(o.envoyRole)}</span>
        </div>
      </div>
      <div class="envoy-body">
        <div class="eyebrow">${esc(o.sponsor)}</div>
        <h2>${esc(o.title)}</h2>
        <blockquote class="envoy-quote">${esc(o.dialogue)}</blockquote>
        <div class="pill-row envoy-pills">
          <span class="stat-pill cyan">${icon('bolt', 11)} +${o.headlineGw.toFixed(2)} GW Foreign</span>
          <span class="stat-pill ok">${icon('coin', 11)} +A$${o.budgetBonus.toFixed(1)}B Capex</span>
          <span class="stat-pill bad">${icon('factory', 11)} -${o.gridDrainGw.toFixed(2)} GW AU Grid</span>
          <span class="stat-pill bad">${icon('cloud', 11)} +${o.usDependencySpike}% US Dep</span>
        </div>
        <details class="envoy-audit">
          <summary>Canberra Legal &amp; Local Audit (FIRB · CPTPP · CLOUD Act · AU Operators)</summary>
          <div class="ea-inner">
            <div><b>US Hyperscaler:</b> ${esc(o.usCompanies)}</div>
            <div><b>Australian Alternative:</b> ${esc(o.localAlternatives)}</div>
            <div><b>Existing Law:</b> ${esc(o.treatyCheck)}</div>
          </div>
        </details>
        <div class="btn-row envoy-actions">
          <button type="button" class="go-btn" id="btn-decline-offer">Decline · Back AU Operators</button>
          <button type="button" class="danger-btn" id="btn-accept-offer">Sign Charter (+${o.usDependencySpike}% US Dep)</button>
        </div>
      </div>
    </div>`;
    document.getElementById('btn-decline-offer')?.addEventListener('click', () => {
      applyOrder(state, { c: 'reject_offer', offerId: o.id });
      showToast('Declined hyperscaler lock-in (+2% consent integrity).');
      postHost({ type: 'save', state });
      render();
    });
    document.getElementById('btn-accept-offer')?.addEventListener('click', () => {
      applyOrder(state, { c: 'accept_offer', offerId: o.id });
      showToast(`Accepted US subsidy — US Dependency spiked +${o.usDependencySpike}%!`);
      postHost({ type: 'save', state });
      render();
    });
    return;
  }

  if (activePolicyModal === 'gov_funding') {
    renderGovFundingModal({
      elModal,
      state,
      getSession: () => govFundingSession,
      setSession: (next) => {
        govFundingSession = next;
      },
      getArt,
      openNrfNetwork: () => {
        activePolicyModal = 'nrf_investors';
        renderModal();
      },
      closeModal: () => {
        activePolicyModal = null;
      },
      postHost,
      spawnYieldFloat,
      showToast,
      render,
      renderModal,
    });
    return;
  }

  if (activePolicyModal === 'nrf_investors') {
    renderNrfInvestorsModal({
      elModal,
      ui: nrfInvestorsUi,
      openGovFunding: () => {
        activePolicyModal = 'gov_funding';
        renderModal();
      },
      closeModal: () => {
        activePolicyModal = null;
      },
      copyPolicyText,
      renderModal,
    });
    return;
  }

  if (activePolicyModal === 'coalition') {
    renderCoalitionModal({
      elModal,
      state,
      ui: coalitionUi,
      closeModal: () => {
        activePolicyModal = null;
      },
      copyPolicyText,
      showToast,
      postHost,
      render,
      renderModal,
      renderTopbar,
    });
    return;
  }

  if (activePolicyModal === 'super_co_invest') {
    const done = state.au.superCoInvestUnlocked;
    const img = getArt('policy_super');
    elModal.className = 'modal-layer show';
    elModal.innerHTML = `<div class="modal-card envoy-modal policy-modal">
      <div class="envoy-portrait-col">
        ${img ? `<img class="envoy-img" src="${img}" alt="Superannuation Co-Investment Charter" />` : `<div class="envoy-placeholder">${icon('coin', 38)}</div>`}
        <div class="envoy-plate">
          <b>Superannuation Co-Investment</b>
          <span>CSC · AustralianSuper · IFM · HESTA</span>
        </div>
      </div>
      <div class="envoy-body">
        <div class="eyebrow">DOMESTIC CAPITAL MOBILISATION · A$4.1T POOL</div>
        <h2>Mobilise Australian Super for Sovereign Compute</h2>
        <blockquote class="envoy-quote">“De-risk clean-firmed Australian clusters with NRF &amp; federal anchor contracts so our super funds earn steady infrastructure returns under BFID — keeping ownership, dividends, and keys in Australia.”</blockquote>
        <div class="pill-row envoy-pills">
          <span class="stat-pill ok">${icon('coin', 11)} +A$7.0B Capex</span>
          <span class="stat-pill cyan">${icon('shield', 11)} 0.17% of A$4.1T Super</span>
          <span class="stat-pill">${icon('pillar', 11)} Cost: 1 Diplomacy</span>
        </div>
        ${renderCivicActionBox('super_co_invest', 'Write to Your Federal MP', 'Copy MP Letter')}
        <div class="btn-row envoy-actions">
          <button type="button" class="go-btn" id="btn-enact-super" ${done || state.au.diplomacy < 1 || state.actionsLeft <= 0 ? 'disabled' : ''}>
            ${done ? 'Charter Signed ✓' : 'Sign Co-Investment Charter (+A$7.0B)'}
          </button>
          <button type="button" class="act-btn" id="btn-close-policy">Close</button>
        </div>
      </div>
    </div>`;
    bindCivicActionBox('super_co_invest', 'MP constituent letter copied to clipboard!');
    document.getElementById('btn-enact-super')?.addEventListener('click', () => {
      const res = applyOrder(state, { c: 'governance', policy: 'super_co_invest' });
      if (!res.ok) showToast(res.error || 'Cannot sign yet.');
      else {
        activePolicyModal = null;
        postHost({ type: 'save', state });
        postHost({ type: 'campaign_event', event: 'policy_enacted', policy: 'super_co_invest' });
        render();
        spawnYieldFloat('+A$7.0B Super Co-Investment');
      }
    });
    document.getElementById('btn-close-policy')?.addEventListener('click', () => {
      activePolicyModal = null;
      renderModal();
    });
    return;
  }


  if (activePolicyModal === 'scope2_mandate') {
    const done = state.au.scope2MandatePassed;
    const img = getArt('policy_scope2');
    elModal.className = 'modal-layer show';
    elModal.innerHTML = `<div class="modal-card envoy-modal policy-modal">
      <div class="envoy-portrait-col">
        ${img ? `<img class="envoy-img" src="${img}" alt="Canberra Clean-Grid Bill" />` : `<div class="envoy-placeholder">${icon('pillar', 38)}</div>`}
        <div class="envoy-plate">
          <b>Canberra Clean-Grid Bill</b>
          <span>Parliament House · Scope 2 Reform</span>
        </div>
      </div>
      <div class="envoy-body">
        <div class="eyebrow">PARLIAMENTARY MANDATE · 5 NON-NEGOTIABLES</div>
        <h2>Scope 2 Clean-Grid Data Centre Mandate</h2>
        <ol class="mandate-list">
          <li><b>100% Hourly Clean Additionality:</b> New &gt;50 MW DCs must fund <i>new</i> Generation PPAs + Firming, never extending coal.</li>
          <li><b>Close the Safeguard Loophole:</b> Bring grid-connected AI DCs (&gt;50 MW) inside the NGER Safeguard Mechanism.</li>
          <li><b>Mandatory Energy &amp; Water Disclosure:</b> Public annual PUE, hourly MWh &amp; water reporting (beyond voluntary NABERS).</li>
          <li><b>Sovereign Clean-Grid Queue Priority:</b> Prioritise Kemps Creek &amp; Sydenham substations for clean-firmed AU operators.</li>
          <li><b>Peak-Stress Curtailment &amp; BESS Dispatch:</b> Mandatory load-shedding in AEMO peak events so households come first.</li>
        </ol>
        ${renderCivicActionBox('scope2_mandate', 'Champion This Bill With Your MP', 'Copy 5-Point Brief')}
        <div class="btn-row envoy-actions">
          <button type="button" class="go-btn" id="btn-enact-scope2" ${done || state.au.diplomacy < 1 || state.actionsLeft <= 0 ? 'disabled' : ''}>
            ${done ? 'Mandate Enacted ✓' : 'Enact Scope 2 Mandate (-10% US Dep)'}
          </button>
          <button type="button" class="act-btn" id="btn-close-policy">Close</button>
        </div>
      </div>
    </div>`;
    bindCivicActionBox('scope2_mandate', '5-point Scope 2 MP brief copied to clipboard!');
    document.getElementById('btn-enact-scope2')?.addEventListener('click', () => {
      const res = applyOrder(state, { c: 'governance', policy: 'scope2_mandate' });
      if (!res.ok) showToast(res.error || 'Cannot enact yet.');
      else {
        activePolicyModal = null;
        postHost({ type: 'save', state });
        postHost({ type: 'campaign_event', event: 'policy_enacted', policy: 'scope2_mandate' });
        render();
        spawnYieldFloat('-10% US Dep · Scope 2 Law');
      }
    });
    document.getElementById('btn-close-policy')?.addEventListener('click', () => {
      activePolicyModal = null;
      renderModal();
    });
    return;
  }


  if (activePolicyModal === 'efficiency_framework') {
    const done = state.au.efficiencyFrameworkPassed;
    const img = getArt('edith');
    const policyBrief =
      'Dear Representative,\n\nAustralia does not need to out-burn US hyperscalers in raw gigawatts to achieve sovereign AI. By backing a national AI Compute Efficiency Standard measured in TFLOP/s per watt — paired with open, free-for-Australian-use (non-resale) training schedules and kernels from initiatives like Nothing Up’s Ends of Inventions Labs — Australia can coordinate local data centres (NEXTDC, CDC, Firmus, NCI, Pawsey) with startups, fine-tuners, and inference providers to achieve up to 10× higher useful compute per watt, requiring far fewer gigawatts and protecting our clean grid.\n\nRegards,\nA constituent';
    elModal.className = 'modal-layer show';
    elModal.innerHTML = `<div class="modal-card envoy-modal policy-modal">
      <div class="envoy-portrait-col">
        ${img ? `<img class="envoy-img" src="${img}" alt="Ends of Inventions Labs" />` : `<div class="envoy-placeholder">${icon('bolt', 38)}</div>`}
        <div class="envoy-plate">
          <b>Ends of Inventions Labs</b>
          <span>Nothing Up · TFLOP/s per W Standard</span>
        </div>
      </div>
      <div class="envoy-body">
        <div class="eyebrow">NATIONAL EFFICIENCY MOVEMENT · 10× COMPUTE PER WATT</div>
        <h2>Open Efficiency Framework (TFLOP/s per W)</h2>
        <ol class="mandate-list">
          <li><b>Free-to-Use, Non-Resale Training Stack:</b> Release Nothing Up’s training schedules &amp; kernel recipes free for Australian startups, universities, fine-tuners, and inference builders (not for proprietary cloud resale).</li>
          <li><b>Tighter DC ↔ Builder Coordination:</b> Align Australian data centres (NEXTDC, CDC, Firmus, NCI, Pawsey) directly with model trainers &amp; inference providers to maximise rack utilisation.</li>
          <li><b>Fewer Gigawatts Needed:</b> Every multiplication in useful TFLOP/s per watt cuts the gigawatts, substations, and capital Australia needs for sovereign AI.</li>
          <li><b>Public TFLOP/s per W Transparency:</b> Benchmark every Australian facility in open GitHub JSON (<code>datacentres/au.json</code>) so operators compete on real efficiency.</li>
        </ol>
        <div class="pill-row envoy-pills">
          <span class="stat-pill cyan">${icon('bolt', 11)} +1.40 TFLOP/s per W</span>
          <span class="stat-pill ok">${icon('cloud', 11)} -6% US Dep · +4 Corpus</span>
          <span class="stat-pill">${icon('coin', 11)} Cost: A$0.5B · 1 Dip</span>
        </div>
        <div class="civic-box">
          <b>Back the Efficiency Standard in Canberra &amp; GitHub:</b>
          <div class="civic-links">
            <a class="civic-link" href="${APH_CONTACT_URL}" target="_blank" rel="noopener noreferrer">Write to Your Federal MP ↗</a>
            <button type="button" class="mbtn" id="btn-copy-eff">Copy Efficiency Brief</button>
            <button type="button" class="mbtn" id="btn-eff-open-reg">Open AU DC Registry</button>
            <button type="button" class="mbtn" id="btn-eff-open-nrf">Pitch Startup to NRF Co-Investors (${NRF_CO_INVESTORS.length}) →</button>
          </div>
        </div>
        <div class="btn-row envoy-actions">
          <button type="button" class="go-btn" id="btn-enact-eff" ${done || state.au.budgetB < 0.5 || state.au.diplomacy < 1 || state.actionsLeft <= 0 ? 'disabled' : ''}>
            ${done ? 'Efficiency Framework Active ✓' : 'Adopt Efficiency Framework (+1.40 TF/W)'}
          </button>
          <button type="button" class="act-btn" id="btn-close-policy">Close</button>
        </div>
      </div>
    </div>`;
    document.getElementById('btn-copy-eff')?.addEventListener('click', () => {
      copyPolicyText(policyBrief, 'Efficiency Framework brief copied to clipboard!');
    });
    document.getElementById('btn-eff-open-reg')?.addEventListener('click', () => {
      activePolicyModal = 'dc_registry';
      renderModal();
    });
    document.getElementById('btn-eff-open-nrf')?.addEventListener('click', () => {
      activePolicyModal = 'nrf_investors';
      renderModal();
    });
    document.getElementById('btn-enact-eff')?.addEventListener('click', () => {
      const res = applyOrder(state, { c: 'governance', policy: 'efficiency_framework' });
      if (!res.ok) showToast(res.error || 'Cannot adopt yet.');
      else {
        activePolicyModal = null;
        postHost({ type: 'save', state });
        render();
        spawnYieldFloat('+1.40 TF/W · Ends of Inventions');
      }
    });
    document.getElementById('btn-close-policy')?.addEventListener('click', () => {
      activePolicyModal = null;
      renderModal();
    });
    return;
  }


  if (activePolicyModal === 'dc_registry') {
    const dc = AU_DC_BY_ID[activeRegistryDcId] || AU_DATACENTRES[0];
    const ownLabel =
      dc.ownership === 'au_sovereign'
        ? 'Australian Sovereign'
        : dc.ownership === 'au_super_backed'
          ? 'AU Super-Backed'
          : 'Foreign / US CLOUD Act';
    const ownCls = dc.ownership === 'foreign_us_cloud_act' ? 'bad' : 'ok';
    const coolLabel =
      dc.cooling === 'immersion'
        ? 'Immersion Cooling'
        : dc.cooling === 'direct_liquid'
          ? 'Direct Liquid Ready'
          : 'Air Cooled';
    const issueUrl = buildDcIssueUrl(dc);
    const outreachLetter = buildDcOutreachLetter(dc);
    elModal.className = 'modal-layer show';
    elModal.innerHTML = `<div class="modal-card dc-registry-modal" role="dialog" aria-modal="true" aria-label="Open Australian Data Centre Registry">
      <div class="dcr-head">
        <div>
          <div class="eyebrow">OPEN AU DATA CENTRE REGISTRY · NOTHING-UP/REACH-DATA</div>
          <h2>${esc(dc.name)}</h2>
          <div class="meta">${esc(dc.operator)} · ${esc(dc.suburb)}${dc.suburb.includes(dc.state) ? '' : ` (${esc(dc.state)})`}</div>
        </div>
        <button type="button" class="np-close" id="btn-close-policy" aria-label="Close">×</button>
      </div>
      <div class="dc-switcher" role="tablist" aria-label="Australian Data Centres">
        ${AU_DATACENTRES.map(
          (item) =>
            `<button type="button" class="dc-chip${item.id === dc.id ? ' on' : ''}${item.ownership === 'foreign_us_cloud_act' ? ' foreign' : ''}" data-select-dc="${item.id}">${esc(item.name.split(' (')[0])}</button>`,
        ).join('')}
      </div>
      <div class="pill-row envoy-pills">
        <span class="stat-pill ${ownCls}">${esc(ownLabel)}</span>
        <span class="stat-pill cyan">${icon('bolt', 11)} ${dc.capacityMw.value} ${esc(dc.capacityMw.unit)} (${dc.capacityMw.kind.toUpperCase()})</span>
        <span class="stat-pill">${icon('sun', 11)} PUE ${dc.pue.value} (${dc.pue.kind.toUpperCase()})</span>
        <span class="stat-pill">${esc(coolLabel)}</span>
        <span class="stat-pill ${dc.tflopsPerW.value >= 1.8 ? 'ok' : 'cyan'}">${icon('bolt', 11)} ${dc.tflopsPerW.value.toFixed(2)} TFLOP/s per W (${dc.tflopsPerW.kind.toUpperCase()})</span>
      </div>
      <div class="meta"><b>Clean Power &amp; Grid:</b> ${esc(dc.cleanPpaNote)}</div>
      <div class="meta"><b>Efficiency Basis:</b> ${esc(dc.tflopsPerW.label)} · Source: <a class="civic-link" href="${esc(dc.tflopsPerW.url)}" target="_blank" rel="noopener noreferrer">${esc(dc.tflopsPerW.source)} ↗</a></div>
      <div class="section-title">Known Major Deals &amp; Contracts</div>
      <div class="dc-deals-list">
        ${dc.deals
          .map(
            (deal) => `<div class="dc-deal-item">
              <div class="card-head"><b>${esc(deal.title)}</b><span class="chip">${esc(deal.year)}</span></div>
              <div class="meta"><b>Partners:</b> ${esc(deal.partner)}</div>
              <div class="meta">${esc(deal.summary)} <a class="civic-link" href="${esc(deal.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a></div>
            </div>`,
          )
          .join('')}
      </div>
      <div class="civic-box">
        <b>Request Official Figures or Suggest a Correction (Open GitHub JSON):</b>
        <div class="civic-links">
          <button type="button" class="go-btn" id="btn-copy-dc-outreach">Copy Outreach Email to Operator</button>
          <a class="civic-link" href="${esc(issueUrl)}" target="_blank" rel="noopener noreferrer">Submit Official Data on GitHub ↗</a>
          <a class="civic-link" href="${esc(dc.outreach.contactUrl)}" target="_blank" rel="noopener noreferrer">${esc(dc.outreach.contactLabel)} ↗</a>
        </div>
        <div class="meta">Suggested operator contact: <code>${esc(dc.outreach.emailHint)}</code></div>
      </div>
    </div>`;
    elModal.querySelectorAll<HTMLButtonElement>('[data-select-dc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.selectDc) {
          activeRegistryDcId = btn.dataset.selectDc;
          renderModal();
        }
      });
    });
    document.getElementById('btn-copy-dc-outreach')?.addEventListener('click', () => {
      copyPolicyText(outreachLetter, `Outreach email for ${dc.name} copied to clipboard!`);
    });
    document.getElementById('btn-close-policy')?.addEventListener('click', () => {
      activePolicyModal = null;
      renderModal();
    });
    return;
  }


  if (activePolicyModal === 'diplomacy_roster') {
    renderDiplomacyModal({
      elModal,
      state,
      ui: diplomacyUi,
      getArt,
      ensureArt,
      openDealsDrawer: () => {
        activePolicyModal = null;
        activeTab = 'deals';
        drawerOpen = true;
        render();
      },
      openPolicyModal: (modal) => {
        activePolicyModal = modal;
        renderModal();
      },
      closeModal: () => {
        activePolicyModal = null;
      },
      postHost,
      spawnYieldFloat,
      showToast,
      render,
      renderModal,
    });
    return;
  }

  if (activePolicyModal === 'haggle_treaty' && haggleSession) {
    renderHaggleModal({
      elModal,
      state,
      getSession: () => haggleSession,
      setSession: (next) => {
        haggleSession = next;
      },
      getArt,
      playSfx: (kind) => sfx.play(kind),
      closeModal: () => {
        activePolicyModal = null;
      },
      postHost,
      spawnYieldFloat,
      showToast,
      render,
      renderModal,
    });
    return;
  }

  elModal.className = 'modal-layer';
  elModal.innerHTML = '';
}

function renderAuNodePopover(): string {
  if (mapMode !== 'au') return '';
  const { au } = state;

  if (auMapFilter === 'dcs' && selectedDcPinId) {
    const dc = AU_DC_BY_ID[selectedDcPinId];
    if (!dc) return '';
    const isForeign = dc.ownership === 'foreign_us_cloud_act';
    const spec = dc.gameDcId ? DC_BY_ID[dc.gameDcId] : null;
    const done = Boolean(dc.gameDcId && au.datacentresBuilt.includes(dc.gameDcId));
    const building = dc.gameDcId
      ? au.constructionQueue.find((q) => q.kind === 'datacentre' && q.id === dc.gameDcId)
      : undefined;
    const err = dc.gameDcId ? canBuildDataCentre(au, dc.gameDcId) : null;
    return `<div class="node-pop${isForeign ? ' bad' : done ? ' ok' : ''}">
      <div class="np-head"><b>${icon(isForeign ? 'cloud' : 'shield', 14)} ${esc(dc.name)}</b><button type="button" class="np-close" id="np-close" aria-label="Close">×</button></div>
      <div class="np-sub">${esc(dc.operator)} · ${esc(dc.suburb)}</div>
      <div class="pill-row">
        <span class="stat-pill ${isForeign ? 'bad' : 'ok'}">${isForeign ? 'US CLOUD Act' : dc.ownership === 'au_super_backed' ? 'AU Super-Backed' : 'AU Sovereign'}</span>
        <span class="stat-pill cyan">${icon('bolt', 11)} ${dc.capacityMw.value} MW</span>
        <span class="stat-pill">PUE ${dc.pue.value}</span>
        <span class="stat-pill cyan">${dc.tflopsPerW.value.toFixed(2)} TF/W (${dc.tflopsPerW.kind})</span>
      </div>
      ${
        spec && dc.gameDcId
          ? `<button type="button" class="act-btn full" data-pop-act="datacentre" data-id="${dc.gameDcId}" ${done || building || err ? 'disabled' : ''}>
              ${done ? 'Australian Sovereign DC Online ✓' : building ? `Under Construction (${building.roundsLeft} yr left)` : err ? esc(err) : `Commission AU Cluster · A$${spec.budgetCost}B`}
            </button>`
          : ''
      }
      <button type="button" class="mbtn" data-open-dc-reg="${dc.id}" style="width:100%;text-align:center;border-color:rgba(56,189,248,.4);color:#bae6fd;">
        Inspect ${dc.deals.length} Deal(s) &amp; Request Official Figures →
      </button>
    </div>`;
  }

  if (!selectedAuId) return '';
  const n = AU_MAP_NODES.find((x) => x.id === selectedAuId);
  if (!n) return '';
  const usAccepted = state.tally.offersAccepted > 0;

  if (n.energyId) {
    const spec = ENERGY_BY_ID[n.energyId];
    const done = au.energyBuilt.includes(n.energyId);
    const building = au.constructionQueue.find((q) => q.kind === 'energy' && q.id === n.energyId);
    const err = canBuildEnergy(au, n.energyId);
    const kindLabel =
      spec.contractKind === 'firming'
        ? 'Firming Contract'
        : spec.contractKind === 'transmission'
          ? 'Grid Transmission'
          : 'Generation PPA';
    return `<div class="node-pop${done ? ' ok' : ''}">
      <div class="np-head"><b>${icon('sun', 14)} ${esc(spec.name)}</b><button type="button" class="np-close" id="np-close" aria-label="Close">×</button></div>
      <div class="np-sub">${esc(n.suburb)} · ${kindLabel} · ${spec.buildYears}Y real lead time</div>
      <div class="pill-row">
        <span class="stat-pill ok">${icon('bolt', 11)} +${spec.cleanGw.toFixed(2)} GW</span>
        <span class="stat-pill ok">${icon('sun', 11)} +${spec.cleanPctGain}% Clean</span>
        <span class="stat-pill">${icon('factory', 11)} -${spec.coalRetiredPct}% Coal</span>
      </div>
      <button type="button" class="act-btn full" data-pop-act="energy" data-id="${n.energyId}" ${done || building || err ? 'disabled' : ''}>
        ${done ? 'Online ✓' : building ? `Under Construction (${building.roundsLeft} yr left)` : err ? esc(err) : `Sign ${kindLabel} · A$${spec.budgetCost}B · ${spec.mineralsCost}M`}
      </button>
    </div>`;
  }

  if (n.dcId) {
    const spec = DC_BY_ID[n.dcId];
    const done = au.datacentresBuilt.includes(n.dcId);
    const building = au.constructionQueue.find((q) => q.kind === 'datacentre' && q.id === n.dcId);
    const err = canBuildDataCentre(au, n.dcId);
    const regMatches = AU_DATACENTRES.filter((d) => d.mapNodeId === n.id);
    const primaryReg = regMatches[0];
    return `<div class="node-pop${done ? ' ok' : ''}">
      <div class="np-head"><b>${icon('shield', 14)} ${esc(n.label)}</b><button type="button" class="np-close" id="np-close" aria-label="Close">×</button></div>
      <div class="np-sub">${esc(n.suburb)} · ${esc(n.operator)} · ${spec.buildYears}Y build</div>
      <div class="pill-row">
        <span class="stat-pill cyan">${icon('bolt', 11)} +${spec.sovereignGw.toFixed(2)} GW AU</span>
        <span class="stat-pill ok">${icon('cloud', 11)} -${spec.usDependencyDrop}% US Dep</span>
        ${primaryReg ? `<span class="stat-pill">${primaryReg.tflopsPerW.value.toFixed(2)} TF/W (${primaryReg.tflopsPerW.kind})</span>` : ''}
      </div>
      <button type="button" class="act-btn full" data-pop-act="datacentre" data-id="${n.dcId}" ${done || building || err ? 'disabled' : ''}>
        ${done ? 'Australian Sovereign DC Online ✓' : building ? `Under Construction (${building.roundsLeft} yr left)` : err ? esc(err) : `Commission AU Cluster · A$${spec.budgetCost}B`}
      </button>
      ${primaryReg ? `<button type="button" class="mbtn" data-open-dc-reg="${primaryReg.id}" style="width:100%;text-align:center;border-color:rgba(56,189,248,.35);color:#bae6fd;">Inspect Deals, PUE &amp; Request Official Data →</button>` : ''}
    </div>`;
  }

  const isBad =
    (n.kind === 'hyperscaler' && usAccepted) ||
    (n.kind === 'substation' && usAccepted) ||
    (n.kind === 'coal' && usAccepted);
  const statusPill =
    n.kind === 'substation'
      ? usAccepted
        ? '<span class="stat-pill bad">CONGESTED · -0.25 GW Foreign Drain</span>'
        : '<span class="stat-pill ok">Clean Headroom Available</span>'
      : n.kind === 'coal'
        ? usAccepted
          ? '<span class="stat-pill bad">COAL EXTENDED · Baseload Needed</span>'
          : au.energyBuilt.length > 0
            ? '<span class="stat-pill ok">RETIRING · Clean PPAs Replacing</span>'
            : '<span class="stat-pill">43% Coal Grid</span>'
        : usAccepted
          ? '<span class="stat-pill bad">ACTIVE · US CLOUD Act Jurisdiction</span>'
          : '<span class="stat-pill">Foreign Hyperscaler Contained</span>';

  const hyperReg = n.kind === 'hyperscaler' ? AU_DATACENTRES.find((d) => d.mapNodeId === n.id) : undefined;
  return `<div class="node-pop${isBad ? ' bad' : ''}">
    <div class="np-head"><b>${esc(n.label)}</b><button type="button" class="np-close" id="np-close" aria-label="Close">×</button></div>
    <div class="np-sub">${esc(n.suburb)} · ${esc(n.operator)}</div>
    <div class="pill-row">${statusPill}${hyperReg ? `<span class="stat-pill">${hyperReg.tflopsPerW.value.toFixed(2)} TF/W (${hyperReg.tflopsPerW.kind})</span>` : ''}</div>
    ${hyperReg ? `<button type="button" class="mbtn" data-open-dc-reg="${hyperReg.id}" style="width:100%;text-align:center;border-color:rgba(248,113,113,.38);color:#fecaca;">Inspect Deals &amp; Request Official Data →</button>` : ''}
  </div>`;
}

function renderCablePopover(): string {
  if (mapMode !== 'world' || !showWorldCables || !selectedCableId) return '';
  const cable = AU_SUBSEA_CABLES.find((c) => c.id === selectedCableId);
  if (!cable) return '';
  const statusPill =
    cable.status === 'active'
      ? '<span class="stat-pill ok">ACTIVE SUBSEA CABLE</span>'
      : '<span class="stat-pill" style="border-color:rgba(180,142,255,.55);color:#d6c2ff;">PLANNED / IN BUILD</span>';
  return `<div class="node-pop">
    <div class="np-head"><b>${esc(cable.name)}</b><button type="button" class="np-close" id="np-close" aria-label="Close">×</button></div>
    <div class="np-sub">${esc(cable.corridor)} · RFS ${esc(cable.rfs)} · ${cable.lengthKm.toLocaleString()} km</div>
    <div class="pill-row">${statusPill}<span class="stat-pill">AU: ${esc(cable.auHubs.join(', '))}</span></div>
    <div style="font-size:11.5px;color:#7df2df;line-height:1.4;margin:4px 0 6px;">${esc(cable.routeSummary)}</div>
    <div style="font-size:11px;color:#b9c4d0;line-height:1.35;"><b>Owners:</b> ${esc(cable.owners)}</div>
    <div class="civic-links" style="margin-top:8px;">
      <a class="civic-link" href="${esc(REACH_SUBSEA_CABLES_URL)}" target="_blank" rel="noopener noreferrer">GitHub JSON ↗</a>
      <a class="civic-link" href="${esc(buildSubseaCableIssueUrl(cable))}" target="_blank" rel="noopener noreferrer">Update / Add Cable on GitHub ↗</a>
    </div>
  </div>`;
}

function renderMissionHud(): string {
  const training = scenarioById(state.scenario);
  if (!training) return '';
  const nextStep = training.steps.find((st) => !st.done(state));
  const branchAAccepted = state.scenario === 'train_megawatts' && state.tally.offersAccepted > 0;
  return `<div class="mission-hud${branchAAccepted ? ' branch-a' : ''}">
    <div class="mh-head">
      <b>${esc(training.title)}</b>
      <span class="chip">${training.steps.filter((st) => st.done(state)).length}/${training.steps.length}</span>
    </div>
    ${
      branchAAccepted
        ? `<div class="mh-warn">
            <span><b>Branch A:</b> AWS/Azure drained Kemps Creek &amp; Sydenham (-0.25 GW) → Eraring Coal extended, US Dep ${state.au.usDependency}%.</span>
            <button type="button" class="rewind-btn" data-rewind="1">↺ Rewind &amp; Try Local AU Operators</button>
          </div>`
        : `<ul class="mh-list">
            ${training.steps
              .map((st) => {
                const ok = st.done(state);
                return `<li class="${ok ? 'done' : ''}"><span>${ok ? '✓' : '○'}</span> ${esc(st.label)}</li>`;
              })
              .join('')}
          </ul>
          ${nextStep ? `<div class="mh-hint"><b>Next:</b> ${esc(nextStep.hint)}</div>` : ''}
          ${state.scenario === 'train_coalition' ? `<button type="button" class="act-btn full" id="btn-hud-open-coalition" style="margin-top:8px;">Open Coalition Room &amp; Email Partners →</button>` : ''}`
    }
  </div>`;
}

let mountedMapKind: 'au' | 'world' | null = null;
let mapStageReady = false;
let elSvgHost: HTMLDivElement | null = null;
let elOverlayHost: HTMLDivElement | null = null;
let dragState = { active: false, dragged: false, startX: 0, startY: 0, origX: 0, origY: 0, lastTs: 0 };

function ensureMapStage() {
  if (mapStageReady) return;
  mapStageReady = true;
  elMap.innerHTML = `
    <div id="map-svg-host"></div>
    <div class="map-vignette" aria-hidden="true"></div>
    <div id="map-overlay-host"></div>
  `;
  elSvgHost = document.getElementById('map-svg-host') as HTMLDivElement;
  elOverlayHost = document.getElementById('map-overlay-host') as HTMLDivElement;

  // Delegated click handler on the retained SVG host (never re-bound per render!)
  elSvgHost.addEventListener('click', (e) => {
    if (dragState.dragged) {
      dragState.dragged = false;
      return;
    }
    const target = e.target as Element | null;
    if (!target) return;
    const cableEl = target.closest<SVGGElement>('.subsea-cable[data-cable-id]');
    if (cableEl?.dataset.cableId) {
      e.stopPropagation();
      sfx.play('select');
      selectedCableId = selectedCableId === cableEl.dataset.cableId ? null : cableEl.dataset.cableId;
      renderMap();
      return;
    }
    const dcPin = target.closest<SVGGElement>('.au-node[data-dc-pin]');
    if (dcPin?.dataset.dcPin) {
      sfx.play('select');
      selectedDcPinId = dcPin.dataset.dcPin;
      renderMap();
      return;
    }
    const auNode = target.closest<SVGGElement>('.au-node[data-au-id]');
    if (auNode?.dataset.auId) {
      sfx.play('select');
      selectedAuId = auNode.dataset.auId;
      renderMap();
      return;
    }
    const mapNode = target.closest<SVGElement>('.map-node, .map-poly');
    if (mapNode?.dataset.cc) {
      const cc = mapNode.dataset.cc;
      sfx.play('select');
      selectedCc = cc;
      ensureArt(countryArtKey(cc));
      if (cc !== 'au') {
        activeTab = 'deals';
        drawerOpen = true;
      }
      render();
    }
  });

  // Smooth inertial wheel zoom-to-cursor (mutates MapCamera only; zero innerHTML rebuilds!)
  elSvgHost.addEventListener(
    'wheel',
    (e) => {
      const svgEl = document.getElementById('board-svg') as SVGSVGElement | null;
      if (!svgEl) return;
      e.preventDefault();
      const rect = svgEl.getBoundingClientRect();
      const fx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const fy = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
      const factor = e.deltaY < 0 ? 1 / 1.2 : 1.2;
      if (mapMode === 'au') {
        zoomAuBy(factor, fx, fy);
      } else {
        worldCam.zoomAt(factor, fx, fy);
      }
    },
    { passive: false },
  );

  // Inertial drag pan with release throw
  elSvgHost.addEventListener('pointerdown', (e) => {
    if ((e.target as Element)?.closest?.('.au-node, .map-node, .subsea-cable')) return;
    const cam = mapMode === 'au' ? auCam : worldCam;
    dragState = {
      active: true,
      dragged: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: cam.current.x,
      origY: cam.current.y,
      lastTs: performance.now(),
    };
    elSvgHost?.setPointerCapture?.(e.pointerId);
  });
  elSvgHost.addEventListener('pointermove', (e) => {
    if (!dragState.active) return;
    const svgEl = document.getElementById('board-svg') as SVGSVGElement | null;
    if (!svgEl) return;
    const dxPx = e.clientX - dragState.startX;
    const dyPx = e.clientY - dragState.startY;
    if (!dragState.dragged && Math.hypot(dxPx, dyPx) < 4) return;
    dragState.dragged = true;
    const now = performance.now();
    const dt = Math.max(0.004, (now - dragState.lastTs) / 1000);
    dragState.lastTs = now;
    const rect = svgEl.getBoundingClientRect();
    const cam = mapMode === 'au' ? auCam : worldCam;
    const nextX = dragState.origX - (dxPx / Math.max(1, rect.width)) * cam.current.w;
    const nextY = dragState.origY - (dyPx / Math.max(1, rect.height)) * cam.current.h;
    cam.dragTo(nextX, nextY, dt);
    svgEl.setAttribute('viewBox', formatViewBox(cam.current));
  });
  const endDrag = () => {
    dragState.active = false;
  };
  elSvgHost.addEventListener('pointerup', endDrag);
  elSvgHost.addEventListener('pointercancel', endDrag);
}

function renderWorldTurnCard(): string {
  if (!worldTurnBeat) return '';
  const edithImg = getArt('edith');
  const targetName = state.countries[worldTurnBeat.targetCc]?.name || worldTurnBeat.targetCc.toUpperCase();
  return `<div class="world-turn-card" role="status" aria-live="polite">
    ${edithImg ? `<img class="wt-portrait" src="${edithImg}" alt="Edith Cowan" />` : `<div class="wt-portrait"></div>`}
    <div class="wt-body">
      <div class="wt-head">
        <b>Edith Cowan · ${esc(worldTurnBeat.title)} (${esc(targetName)})</b>
        <span class="chip">Round ${state.round}</span>
      </div>
      <p class="wt-text">${esc(worldTurnBeat.dispatch)}</p>
      <div class="pill-row">
        ${worldTurnBeat.deltas.map((d) => `<span class="stat-pill ${d.cls}">${esc(d.label)}</span>`).join('')}
      </div>
      <div class="wt-actions">
        <button type="button" class="go-btn" id="btn-wt-counter" style="padding:4px 11px;font-size:11px;">Respond in Deck →</button>
        <button type="button" class="mbtn" id="btn-wt-dismiss">Dismiss (Space)</button>
      </div>
    </div>
  </div>`;
}

function renderMap() {
  ensureMapStage();
  const readyEnd = state.actionsLeft === 0 && !state.awaitingEdith && !state.outcome && !state.pendingOffer;
  const ringCircumference = 2 * Math.PI * 36;
  const usedFrac = (state.maxActionsPerRound - state.actionsLeft) / state.maxActionsPerRound;
  const dashOffset = ringCircumference * (1 - usedFrac);
  const undoable = canUndoLastOrder(state);
  const edithUrl = getArt('edith');

  // Mount #board-svg once per mapMode; thereafter patch only #board-dynamic so animations & GPU state persist
  if (elSvgHost) {
    if (mountedMapKind !== mapMode || !document.getElementById('board-svg')) {
      mountedMapKind = mapMode;
      elSvgHost.innerHTML =
        mapMode === 'au'
          ? renderAuGridSvg(state, auZoom, selectedAuId, auCam.current, auMapFilter, selectedDcPinId)
          : renderBoardSvg(state, selectedCc, worldCam.current, showWorldCables, selectedCableId, shockCc);
    } else {
      const dyn = document.getElementById('board-dynamic');
      if (dyn) {
        dyn.innerHTML =
          mapMode === 'au'
            ? renderAuDynamicInner(state, auZoom, selectedAuId, auCam.current, auMapFilter, selectedDcPinId)
            : renderBoardDynamicInner(state, selectedCc, worldCam.current, showWorldCables, selectedCableId, shockCc);
      }
      const svgEl = document.getElementById('board-svg');
      if (svgEl) {
        svgEl.setAttribute('viewBox', formatViewBox(mapMode === 'au' ? auCam.current : worldCam.current));
      }
    }
  }

  if (!elOverlayHost) return;
  elOverlayHost.innerHTML = `
    ${renderMissionHud()}
    <div class="top-right-cluster">
      <div class="map-tools">
        <button type="button" class="mbtn${mapMode === 'au' ? ' on' : ''}" id="mode-au">AU Grid</button>
        <button type="button" class="mbtn${mapMode === 'world' ? ' on' : ''}" id="mode-world">World</button>
        <span class="msep"></span>
        ${
          mapMode === 'au'
            ? `<button type="button" class="mbtn${auMapFilter === 'all' ? ' on' : ''}" id="filter-all" title="Show full grid (PPAs, substations, coal & DCs)">Grid</button>
               <button type="button" class="mbtn${auMapFilter === 'dcs' ? ' on' : ''}" id="filter-dcs" title="Filter map to Australian Data Centres (with MW & TF/W)">Data Centres</button>
               <select class="mselect" id="au-city-select" aria-label="City View Zoom">
                 <option value="all"${auZoom === 'all' ? ' selected' : ''}>Australia</option>
                 <option value="seq"${auZoom === 'seq' ? ' selected' : ''}>South East QLD</option>
                 <option value="sydney"${auZoom === 'sydney' ? ' selected' : ''}>Sydney City</option>
                 <option value="melbourne"${auZoom === 'melbourne' ? ' selected' : ''}>Melbourne City</option>
                 <option value="canberra"${auZoom === 'canberra' ? ' selected' : ''}>Canberra City</option>
                 <option value="perth"${auZoom === 'perth' ? ' selected' : ''}>Perth City</option>
                 <option value="adelaide"${auZoom === 'adelaide' ? ' selected' : ''}>Adelaide City</option>
                 <option value="tasmania"${auZoom === 'tasmania' ? ' selected' : ''}>Tasmania</option>
               </select>`
            : `<button type="button" class="mbtn${showWorldCables ? ' on' : ''}" id="toggle-world-cables" title="Show international submarine cables linking Australia to the world">AU Cables (${AU_SUBSEA_CABLES.length})</button>`
        }
        <button type="button" class="mbtn" id="z-in" title="Zoom in">+</button>
        <button type="button" class="mbtn" id="z-out" title="Zoom out">−</button>
        <button type="button" class="mbtn" id="z-rst" title="Reset view">↺</button>
        <span class="msep"></span>
        <button type="button" class="mbtn" id="open-leaders-bar" title="World Leaders Diplomacy Roster">${icon('pillar', 12)} Leaders</button>
        <button type="button" class="mbtn deck-btn${drawerOpen ? ' on' : ''}" id="toggle-deck">${icon('deck', 12)} ${drawerOpen ? 'Hide' : 'Deck'}</button>
      </div>
      ${
        edithUrl
          ? `<button type="button" class="edith-medallion" id="btn-edith-leader" title="Edith Cowan · Open Dispatches & Treasury"><img src="${edithUrl}" alt="Edith Cowan" /></button>`
          : ''
      }
    </div>
    ${mapMode === 'au' ? renderAuNodePopover() : renderCablePopover()}
    ${renderWorldTurnCard()}
    <div class="civ-turn-wrap">
      ${
        undoable
          ? `<button type="button" class="undo-btn" id="btn-undo-order" title="Undo last order this round (Cmd/Ctrl+Z): ${esc(describeOrderShort(undoable.order))}">↶ Undo</button>`
          : ''
      }
      <button type="button" class="civ-turn-btn${readyEnd ? ' ready' : ''}" id="btn-end-round" ${state.awaitingEdith || Boolean(state.outcome) || Boolean(state.pendingOffer) ? 'disabled' : ''} title="${state.scenario === 'train_megawatts' ? 'Advance to Next Year' : 'End Round'}">
        <svg class="civ-turn-ring" viewBox="0 0 82 82">
          <circle cx="41" cy="41" r="36" fill="none" stroke="rgba(229,193,120,0.22)" stroke-width="3.2" />
          <circle cx="41" cy="41" r="36" fill="none" stroke="${readyEnd ? '#fef3c7' : '#f5c469'}" stroke-width="3.2" stroke-dasharray="${ringCircumference.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" stroke-linecap="round" />
        </svg>
        ${icon('arrow', 18)}
        <span class="civ-turn-main">${state.awaitingEdith ? 'EDITH…' : state.scenario === 'train_megawatts' ? 'NEXT YEAR' : 'END TURN'}</span>
        <span class="civ-turn-sub">${state.actionsLeft}/${state.maxActionsPerRound} left</span>
      </button>
    </div>
    ${
      mapMode === 'au'
        ? `<div class="map-legend">
            <span><i style="color:#4ade80">${icon('sun', 11)}</i> Clean PPA</span>
            <span><i style="color:#38bdf8">${icon('shield', 11)}</i> AU Operator</span>
            <span><i style="color:#f87171">${icon('cloud', 11)}</i> US Cloud</span>
            <span><i style="color:#f5c469">${icon('bolt', 11)}</i> Substation</span>
            <span><i style="color:#fb923c">${icon('factory', 11)}</i> Eraring Coal</span>
          </div>`
        : showWorldCables
          ? `<div class="map-legend">
              <span><i style="color:#38d9c0">━</i> AU Subsea Cable (Active)</span>
              <span><i style="color:#b48eff">┅</i> AU Subsea Cable (Planned)</span>
              <span><i style="color:#7df2df">●</i> AU Landing Hub</span>
            </div>`
          : ''
    }
  `;

  document.getElementById('btn-undo-order')?.addEventListener('click', () => triggerUndo());
  document.getElementById('btn-wt-dismiss')?.addEventListener('click', () => dismissWorldTurn(true));
  document.getElementById('btn-wt-counter')?.addEventListener('click', () => {
    const tab = worldTurnBeat?.counterTab || 'deals';
    dismissWorldTurn(false);
    activeTab = tab;
    drawerOpen = true;
    sfx.play('tab');
    renderHud();
    renderMap();
  });
  document.getElementById('btn-end-round')?.addEventListener('click', () => {
    dismissWorldTurn(false);
    const res = applyOrder(state, { c: 'end_round' });
    if (!res.ok) {
      showToast(res.error || 'Cannot end turn.');
      return;
    }
    sfx.play('end_turn');
    render();
    if (state.awaitingEdith && !state.outcome) {
      requestEdithTurn();
    }
  });
  document.getElementById('btn-edith-leader')?.addEventListener('click', () => {
    sfx.play('tab');
    activeTab = 'dispatches';
    drawerOpen = true;
    renderHud();
    renderMap();
  });
  document.getElementById('mode-au')?.addEventListener('click', () => {
    sfx.play('tab');
    mapMode = 'au';
    renderMap();
  });
  document.getElementById('mode-world')?.addEventListener('click', () => {
    sfx.play('tab');
    mapMode = 'world';
    selectedAuId = null;
    renderMap();
  });
  document.getElementById('open-leaders-bar')?.addEventListener('click', () => {
    sfx.play('select');
    activePolicyModal = 'diplomacy_roster';
    renderModal();
  });
  document.getElementById('toggle-deck')?.addEventListener('click', () => {
    sfx.play('tab');
    drawerOpen = !drawerOpen;
    elHud.classList.toggle('closed', !drawerOpen);
    elMap.classList.toggle('with-drawer', drawerOpen);
    renderMap();
  });
  document.getElementById('filter-all')?.addEventListener('click', () => {
    sfx.play('tab');
    auMapFilter = 'all';
    selectedDcPinId = null;
    renderMap();
  });
  document.getElementById('filter-dcs')?.addEventListener('click', () => {
    sfx.play('tab');
    auMapFilter = 'dcs';
    selectedAuId = null;
    renderMap();
  });
  document.getElementById('au-city-select')?.addEventListener('change', (e) => {
    sfx.play('select');
    const val = ((e.target as HTMLSelectElement).value as AuZoomPreset) || 'all';
    animateAuZoom(val);
  });
  elOverlayHost.querySelectorAll<HTMLButtonElement>('[data-rewind]').forEach((btn) => {
    btn.addEventListener('click', () => postHost({ type: 'restart' }));
  });
  document.getElementById('btn-hud-open-coalition')?.addEventListener('click', () => {
    sfx.play('select');
    activePolicyModal = 'coalition';
    renderModal();
  });
  document.getElementById('np-close')?.addEventListener('click', () => {
    sfx.play('tab');
    selectedAuId = null;
    selectedDcPinId = null;
    selectedCableId = null;
    renderMap();
  });
  document.getElementById('toggle-world-cables')?.addEventListener('click', () => {
    sfx.play('tab');
    showWorldCables = !showWorldCables;
    if (!showWorldCables) selectedCableId = null;
    renderMap();
  });
  elOverlayHost.querySelectorAll<HTMLButtonElement>('[data-open-dc-reg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.openDcReg) {
        sfx.play('select');
        activeRegistryDcId = btn.dataset.openDcReg;
        activePolicyModal = 'dc_registry';
        renderModal();
      }
    });
  });
  elOverlayHost.querySelectorAll<HTMLButtonElement>('[data-pop-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.popAct;
      const id = btn.dataset.id;
      if (!act || !id) return;
      const res =
        act === 'energy'
          ? applyOrder(state, { c: 'energy', project: id as EnergyProjectId })
          : applyOrder(state, { c: 'datacentre', dc: id as DataCentreId });
      if (!res.ok) {
        showToast(res.error || 'Cannot build yet.');
      } else {
        sfx.play(act === 'energy' ? 'energy' : 'datacentre');
        const label =
          act === 'energy'
            ? `+${ENERGY_BY_ID[id as EnergyProjectId].cleanGw.toFixed(2)} GW Clean PPA`
            : `+${DC_BY_ID[id as DataCentreId].sovereignGw.toFixed(2)} GW AU Compute`;
        render();
        spawnYieldFloat(label);
        postHost({ type: 'save', state });
        return;
      }
      render();
    });
  });

  document.getElementById('z-in')?.addEventListener('click', () => {
    sfx.play('select');
    if (mapMode === 'au') zoomAuBy(1 / 1.4);
    else worldCam.zoomAt(1 / 1.35);
  });
  document.getElementById('z-out')?.addEventListener('click', () => {
    sfx.play('select');
    if (mapMode === 'au') zoomAuBy(1.4);
    else worldCam.zoomAt(1.35);
  });
  document.getElementById('z-rst')?.addEventListener('click', () => {
    sfx.play('select');
    if (mapMode === 'au') animateAuZoom('all');
    else worldCam.flyTo({ x: 0, y: 0, w: MAP_W, h: MAP_H }, 0.42);
  });
}

function renderHud() {
  if (selectedCc) ensureArt(countryArtKey(selectedCc));
  elHud.classList.toggle('closed', !drawerOpen);
  elMap.classList.toggle('with-drawer', drawerOpen);
  elHud.innerHTML = renderCanberraHud(state, activeTab, selectedCc, getArt('edith'), edithBadge, artBank);

  elHud.querySelectorAll<HTMLButtonElement>('.hud-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.play('tab');
      activeTab = (btn.dataset.tab as HudTab) || 'deals';
      renderHud();
    });
  });

  elHud.querySelectorAll<HTMLButtonElement>('[data-policy-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.policyModal as
        | 'super_co_invest'
        | 'scope2_mandate'
        | 'efficiency_framework'
        | 'gov_funding'
        | 'nrf_investors'
        | undefined;
      if (id) {
        sfx.play('select');
        activePolicyModal = id;
        renderModal();
      }
    });
  });

  elHud.querySelectorAll<HTMLButtonElement>('[data-dc-registry]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.dcRegistry) {
        sfx.play('select');
        activeRegistryDcId = btn.dataset.dcRegistry;
        activePolicyModal = 'dc_registry';
        renderModal();
      }
    });
  });

  elHud.querySelectorAll<HTMLButtonElement>('[data-open-trade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cc = btn.dataset.openTrade;
      if (cc) {
        sfx.play('select');
        ensureArt(countryArtKey(cc));
        const matchLeader = (Object.entries(LEADER_TO_CC) as [LeaderId, CountryId][]).find(([, lcc]) => lcc === cc);
        if (matchLeader) {
          diplomacyUi.activeLeader = matchLeader[0];
          diplomacyUi.activeDipCc = null;
        } else {
          diplomacyUi.activeDipCc = cc;
        }
        activePolicyModal = 'diplomacy_roster';
        renderModal();
      }
    });
  });

  elHud.querySelectorAll<HTMLButtonElement>('[data-rewind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      postHost({ type: 'restart' });
    });
  });

  elHud.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.act;
      let res: StepResult = { ok: false, error: 'Unknown action.' };
      if (act === 'deal' && btn.dataset.cc && btn.dataset.deal) {
        res = applyOrder(state, { c: 'deal', cc: btn.dataset.cc, deal: btn.dataset.deal as DealKind });
        if (res.ok) sfx.play('deal');
      } else if (act === 'renegotiate' && btn.dataset.id) {
        sfx.play('select');
        haggleSession = createHaggleSession(btn.dataset.id as TreatyId, state.au);
        activePolicyModal = 'haggle_treaty';
        syncMusicMood();
        renderModal();
        return;
      } else if (act === 'energy' && btn.dataset.id) {
        res = applyOrder(state, { c: 'energy', project: btn.dataset.id as EnergyProjectId });
        if (res.ok) sfx.play('energy');
      } else if (act === 'datacentre' && btn.dataset.id) {
        res = applyOrder(state, { c: 'datacentre', dc: btn.dataset.id as DataCentreId });
        if (res.ok) sfx.play('datacentre');
      } else if (act === 'model' && btn.dataset.id) {
        const rungId = btn.dataset.id as ModelRungId;
        res = applyOrder(state, { c: 'model', rung: rungId });
        if (res.ok) {
          sfx.play('model');
          milestoneRung = rungId;
        }
      } else if (act === 'governance' && btn.dataset.id) {
        res = applyOrder(state, {
          c: 'governance',
          policy: btn.dataset.id as
            | 'provenance_act'
            | 'custodian_protocol'
            | 'corpus_drive'
            | 'super_co_invest'
            | 'scope2_mandate'
            | 'efficiency_framework',
        });
        if (res.ok) sfx.play('policy');
      }
      if (!res.ok) {
        showToast(res.error || 'Action not available.');
      } else {
        postHost({ type: 'save', state });
      }
      render();
    });
  });
}

function render() {
  renderTopbar();
  renderMap();
  renderHud();
  renderModal();
  syncMusicMood();
  if (state.round > lastAnnouncedRound && !state.outcome) {
    lastAnnouncedRound = state.round;
    const ev = state.calendar[Math.min(state.round - 1, state.calendar.length - 1)];
    if (ev && !worldTurnBeat) showYearBanner(`${ev.date} · ${ev.title}`, ev.note);
  }
  if (state.outcome && !reportedEnd) {
    sfx.play(state.outcome.result === 'win' ? 'victory' : 'defeat');
  }
  checkAndReportOutcome();
}

let edithTimeout = 0;

function applyEdithWithTheatre(chosen: {
  letter: PressureLetter;
  kind: WorldState['pendingPressures'][number]['kind'];
  targetCc: CountryId;
  title: string;
  dispatch: string;
}) {
  const before = {
    usDependency: state.au.usDependency,
    gridStability: state.au.gridStability,
    consentIntegrity: state.au.consentIntegrity,
    budgetB: state.au.budgetB,
    sovereignGw: state.au.sovereignGw,
  };
  const prevMode = mapMode;
  applyOrder(state, {
    c: 'edith_turn',
    letter: chosen.letter,
    kind: chosen.kind,
    targetCc: chosen.targetCc,
    dispatch: chosen.dispatch,
    source: edithBadge,
  });

  const deltas: { label: string; cls: 'ok' | 'bad' | 'cyan' }[] = [];
  const dDep = state.au.usDependency - before.usDependency;
  const dStab = state.au.gridStability - before.gridStability;
  const dCons = state.au.consentIntegrity - before.consentIntegrity;
  const dBud = Number((state.au.budgetB - before.budgetB).toFixed(1));
  const dGw = Number((state.au.sovereignGw - before.sovereignGw).toFixed(2));
  if (dBud > 0) deltas.push({ label: `+A$${dBud.toFixed(1)}B Treasury`, cls: 'ok' });
  if (dGw > 0) deltas.push({ label: `+${dGw.toFixed(2)} GW Online`, cls: 'cyan' });
  if (dDep !== 0) deltas.push({ label: `${dDep > 0 ? '+' : ''}${dDep}% US Dep`, cls: dDep > 0 ? 'bad' : 'ok' });
  if (dStab !== 0) deltas.push({ label: `${dStab > 0 ? '+' : ''}${dStab}% Grid`, cls: dStab < 0 ? 'bad' : 'ok' });
  if (dCons !== 0) deltas.push({ label: `${dCons > 0 ? '+' : ''}${dCons}% Consent`, cls: dCons < 0 ? 'bad' : 'ok' });

  const counterTab: HudTab =
    chosen.kind === 'copyright_lobby'
      ? 'models'
      : chosen.kind === 'us_hyperscaler_trap'
        ? 'energy'
        : 'deals';

  if (!state.outcome && !state.pendingOffer) {
    worldTurnBeat = {
      title: chosen.title,
      dispatch: chosen.dispatch,
      targetCc: chosen.targetCc,
      deltas,
      counterTab,
      prevMode,
    };
    shockCc = chosen.targetCc;
    sfx.play('shock');
    sfx.speak(chosen.dispatch, 'au');

    // Fly camera to Edith's geopolitical target nation
    const targetNode = state.countries[chosen.targetCc];
    if (targetNode && chosen.targetCc !== 'au') {
      mapMode = 'world';
      const [tx, ty] = project(targetNode.lon, targetNode.lat);
      worldCam.flyToPoint(tx, ty, 2.05, 0.65);
    }
    window.clearTimeout(worldTurnTimer);
    worldTurnTimer = window.setTimeout(() => dismissWorldTurn(true), 6800);
  }
  postHost({ type: 'save', state });
  render();
}

function requestEdithTurn() {
  const options = state.pendingPressures;
  postHost({
    type: 'ask_edith',
    round: state.round,
    au: state.au,
    options,
  });

  // Safety fallback if host doesn't answer within 12s (e.g. standalone)
  window.clearTimeout(edithTimeout);
  edithTimeout = window.setTimeout(() => {
    if (!state.awaitingEdith) return;
    const dec = pickEdithDoctrineMove(state);
    applyEdithWithTheatre({
      letter: dec.option.letter,
      kind: dec.option.kind,
      targetCc: dec.option.targetCc,
      title: dec.option.title,
      dispatch: dec.dispatch,
    });
  }, 12000);
}

window.addEventListener('message', (e) => {
  const d = e.data as {
    masaqRiskHost?: boolean;
    type?: string;
    letter?: PressureLetter;
    dispatch?: string;
    source?: string;
    assets?: Record<string, string>;
    sounds?: Record<string, ArrayBuffer>;
  };
  if (!d || !d.masaqRiskHost) return;
  if (d.type === 'art_pack' && d.assets) {
    let changed = false;
    for (const [k, v] of Object.entries(d.assets)) {
      if (v && artBank[k] !== v) {
        artBank[k] = v;
        changed = true;
      }
    }
    if (changed) {
      renderMap();
      renderHud();
      if (introOpen || activePolicyModal || state.pendingOffer || milestoneRung) {
        renderModal();
      }
    }
  } else if (d.type === 'sound_pack' && d.sounds) {
    sfx.ingestSoundPack(d.sounds);
  } else if (d.type === 'edith_move' && state.awaitingEdith) {
    window.clearTimeout(edithTimeout);
    const chosen = state.pendingPressures.find((o) => o.letter === d.letter) || pickEdithDoctrineMove(state).option;
    if (d.source) edithBadge = d.source;
    applyEdithWithTheatre({
      letter: chosen.letter,
      kind: chosen.kind,
      targetCc: chosen.targetCc,
      title: chosen.title,
      dispatch: d.dispatch || chosen.dispatch,
    });
  } else if (d.type === 'open_intro') {
    introStep = 0;
    introOpen = true;
    renderModal();
  } else if (d.type === 'quit') {
    if (!reportedEnd) {
      reportedEnd = true;
      postHost({ type: 'quit_play', play: makePlayRecord(state, !boot.savedState, edithBadge) });
    }
  }
});

window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement | null)?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

  if (introOpen) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeIntro();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (introStep < INTRO_STEPS.length - 1) {
        introStep += 1;
        renderModal();
      } else {
        closeIntro();
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (introStep > 0) {
        introStep -= 1;
        renderModal();
      }
    }
    return;
  }

  if (!typing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    if (canUndoLastOrder(state)) {
      e.preventDefault();
      triggerUndo();
    }
    return;
  }

  if (!typing && worldTurnBeat && (e.key === ' ' || e.key === 'Escape')) {
    e.preventDefault();
    dismissWorldTurn(true);
  }
});

// Unified 60fps camera spring + gamepad loop
const pad = new MasaqPad();
let lastTs = performance.now();
let lastAuCityView = auCam.current.w < 340;
function tickFrame(now: number) {
  const dt = Math.min(0.1, (now - lastTs) / 1000);
  lastTs = now;

  const cam = mapMode === 'au' ? auCam : worldCam;
  if (cam.step(dt)) {
    const svgEl = document.getElementById('board-svg');
    if (svgEl) svgEl.setAttribute('viewBox', formatViewBox(cam.current));
    if (mapMode === 'au') {
      const isCity = auCam.current.w < 340;
      if (isCity !== lastAuCityView) {
        lastAuCityView = isCity;
        const dyn = document.getElementById('board-dynamic');
        if (dyn) {
          dyn.innerHTML = renderAuDynamicInner(state, auZoom, selectedAuId, auCam.current, auMapFilter, selectedDcPinId);
        }
      }
    }
  }

  const f = pad.poll(dt);
  if (f) {
    if (f.panX || f.panY || f.zoom) {
      if (f.zoom) cam.zoomAt(1 - f.zoom * dt * 0.9);
      if (f.panX || f.panY) {
        cam.dragTo(
          cam.current.x + f.panX * (cam.current.w / MAP_W),
          cam.current.y + f.panY * (cam.current.h / MAP_H),
          dt,
        );
      }
    }
    if (f.resetView) {
      if (mapMode === 'au') animateAuZoom('all');
      else worldCam.flyTo({ x: 0, y: 0, w: MAP_W, h: MAP_H }, 0.42);
    }
    if (f.endRound && !state.awaitingEdith && !state.outcome && !state.pendingOffer && !introOpen) {
      const res = applyOrder(state, { c: 'end_round' });
      if (res.ok) {
        sfx.play('end_turn');
        render();
        if (state.awaitingEdith && !state.outcome) requestEdithTurn();
      }
    }
  }
  window.requestAnimationFrame(tickFrame);
}

render();
postHost({ type: 'ready' });
window.requestAnimationFrame(tickFrame);
