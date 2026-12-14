/**
 * Sandboxed iframe client for Masaq's Reach — Sovereign Australia (bundled to public/masaq-risk/engine.js).
 * Communicates with the Astro/React host (MasaqRiskFrame.tsx) strictly via postMessage.
 */
import { pickEdithDoctrineMove } from '../ai/doctrine.js';
import { AU_DATACENTRES, AU_DC_BY_ID, buildDcIssueUrl, buildDcOutreachLetter, } from '../sim/auDatacentres.js';
import { availableGetsForCountry, evaluateNegotiation, getCountryTradeProfile, NEGOTIATION_GETS, NEGOTIATION_GIVES, REACH_TRADE_ISSUE_URL, REACH_TRADE_URL, } from '../sim/auTradeAgreements.js';
import { AU_MAP_NODES, AU_ZOOM_VIEWBOXES, } from '../sim/auGrid.js';
import { METRIC_CITATIONS } from '../sim/citations.js';
import { buildShareLinks } from '../sim/campaign.js';
import { buildMpMailto, buildPolicyLetter, CIVIC_POINTS_PER_POLICY, civicPointsTotal, lookupMpByPostcode, normalizePostcode, } from '../sim/civicMp.js';
import { canBuildDataCentre, canBuildEnergy, DC_BY_ID, ENERGY_BY_ID, sovereignExaflops, TREATY_BY_ID } from '../sim/deals.js';
import { answerPanelQuestion, createGovFundingSession, DOSSIER_CARDS, evaluateGovPitch, GOV_PROGRAM_BY_ID, GOV_PROGRAMS, toggleDossierCard, } from '../sim/govFunding.js';
import { buildInvestorMailto, buildNrfInvestorIssueUrl, buildStartupInvestorPitch, NRF_CO_INVESTORS, NRF_INVESTOR_BY_ID, REACH_INVESTORS_URL, } from '../sim/nrfInvestors.js';
import { scenarioById } from '../sim/scenarios.js';
import { applyOrder, createWorld, makePlayRecord, replay } from '../sim/step.js';
import { computeHaggleTerms, createHaggleSession, HAGGLE_SCENARIOS, previewHaggleDelta, pullOutsideOption, stepHaggle, } from '../sim/treatyHaggle.js';
import { renderCanberraHud } from './australiaHud.js';
import { renderAuDynamicInner, renderAuGridSvg } from './auMapSvg.js';
import { countryArtKey, modelRungArtKey } from './artRegistry.js';
import { renderSovereignCharterPng } from './charter.js';
import { renderDebriefChartSvg } from './debriefChart.js';
import { formatViewBox, MapCamera } from './mapCamera.js';
import { MasaqSound } from './sound.js';
import { canUndoLastOrder, describeOrderShort, extractRoundHistory, undoLastOrder, } from '../sim/history.js';
import { RUNG_BY_ID } from '../sim/deals.js';
import { AU_UNIVERSITIES, COALITION_AU_DCS, COALITION_DEAL_TERMS, NRF_COALITION_CONTACT, REACH_COALITION_URL, buildCoalitionDcMailto, buildCoalitionInvestorMailto, buildCoalitionIssueUrl, buildCoalitionUniMailto, buildNrfCoalitionMailto, } from '../sim/coalition.js';
import { AU_SUBSEA_CABLES, REACH_SUBSEA_CABLES_URL, buildSubseaCableIssueUrl, } from '../sim/auSubseaCables.js';
import { MAP_H, MAP_W, project, renderBoardDynamicInner, renderBoardSvg } from './boardSvg.js';
import { icon } from './icons.js';
import { INTRO_STEPS, renderIntroWizard } from './introWizard.js';
import { MasaqPad } from './pad.js';
const boot = window.__MASAQ_RISK__ || { seed: 1 };
const bootScenario = boot.scenario || 'campaign';
let state = boot.replay
    ? replay(boot.replay.seed, boot.replay.log, boot.snapshot, boot.replay.scenario || bootScenario)
    : boot.savedState
        ? boot.savedState
        : createWorld(boot.seed, boot.snapshot, bootScenario);
let selectedCc = 'nl';
let selectedAuId = null;
let selectedDcPinId = null;
let auMapFilter = 'all';
let showWorldCables = true;
let selectedCableId = null;
let introOpen = Boolean(boot.showIntro);
let introStep = 0;
let civicProgress = {
    postcode: boot.civicProgress?.postcode || '',
    drafted: { ...(boot.civicProgress?.drafted || {}) },
};
let selectedElectorateIdx = 0;
let activePolicyModal = boot.campaignFocus === 'scope2'
    ? 'scope2_mandate'
    : boot.campaignFocus === 'super'
        ? 'super_co_invest'
        : null;
let coalitionTab = 'investors';
let activeCoalitionInvestorId = NRF_CO_INVESTORS[0].id;
let activeCoalitionDcId = COALITION_AU_DCS[0]?.id || '';
let activeCoalitionUniId = AU_UNIVERSITIES[0].id;
let coalitionDraft = {
    senderName: '',
    senderRole: '',
    cohortSize: '100',
};
let coalitionEmailsSent = 0;
let haggleSession = null;
let govFundingSession = createGovFundingSession('nrf_crit_tech');
let activeNrfInvestorId = NRF_CO_INVESTORS[0].id;
let nrfInvestorFilter = 'all';
let startupPitch = {
    mode: 'compute_pool',
    startupName: '',
    founderName: '',
    modelFocus: 'efficient, auditable Australian domain AI models',
    targetRaiseAudM: '5',
};
let activeRegistryDcId = AU_DATACENTRES[0].id;
let activeLeader = 'trump';
let activeDipCc = null;
let negGive = 'pilbara_lithium';
let negGet = 'euv_lithography';
let negTier = 2;
const LEADER_TO_CC = {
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
let auZoom = 'all';
const worldCam = new MapCamera({ x: 0, y: 0, w: MAP_W, h: MAP_H }, { maxW: MAP_W, maxH: MAP_H, minW: MAP_W / 4, worldW: MAP_W, worldH: MAP_H });
const auCam = new MapCamera({ ...AU_ZOOM_VIEWBOXES.all }, { maxW: AU_ZOOM_VIEWBOXES.all.w, maxH: AU_ZOOM_VIEWBOXES.all.h, minW: 90, worldW: 1080, worldH: 540 });
let mapMode = state.scenario === 'train_megawatts' || state.scenario === 'train_consent' || state.scenario === 'train_coalition' ? 'au' : 'world';
// Full-bleed map first in Training 1 & 4; open drawer automatically in Training 2/3 & Full Campaign
let drawerOpen = state.scenario !== 'train_megawatts' && state.scenario !== 'train_coalition';
let activeTab = state.scenario === 'train_megawatts'
    ? 'energy'
    : state.scenario === 'train_consent'
        ? 'models'
        : 'deals';
let edithBadge = boot.edithBadge || 'Edith Cowan · Teacher Doctrine';
let toastTimer = 0;
let reportedEnd = false;
let lastAnnouncedRound = state.round;
let lastSpokenOfferId = null;
// Phase 1: Live streamed art bank (instant boot + lazy country/bloc plates)
const artBank = { ...(boot.envoyPortraits || {}) };
if (boot.edithPortrait)
    artBank.edith = boot.edithPortrait;
const requestedArtKeys = new Set(Object.keys(artBank));
function getArt(key) {
    if (!key)
        return '';
    return artBank[key] || boot.envoyPortraits?.[key] || (key === 'edith' ? boot.edithPortrait || '' : '');
}
function ensureArt(...keys) {
    const missing = [];
    for (const k of keys) {
        if (!k || artBank[k] || requestedArtKeys.has(k))
            continue;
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
    const tense = state.au.usDependency >= 80 ||
        state.au.gridStability < 55 ||
        Boolean(state.pendingOffer) ||
        activePolicyModal === 'haggle_treaty' ||
        Boolean(worldTurnBeat);
    sfx.setMood(state.outcome ? 'off' : tense ? 'tense' : 'calm');
}
let worldTurnBeat = null;
let shockCc = null;
let worldTurnTimer = 0;
// Phase 1: Model Rung Milestone Reveal modal
let milestoneRung = null;
// Telemetry change tracker for topbar flash pulses
let lastTelemetry = {
    sovereignGw: state.au.sovereignGw,
    cleanGridPct: state.au.cleanGridPct,
    usDependency: state.au.usDependency,
    consentIntegrity: state.au.consentIntegrity,
    budgetB: state.au.budgetB,
};
let metricFlashes = {};
function computeTelemetryFlashes() {
    const { au } = state;
    const next = {};
    if (au.sovereignGw > lastTelemetry.sovereignGw + 1e-6)
        next.sovereignGw = 'flash-ok';
    if (au.cleanGridPct > lastTelemetry.cleanGridPct)
        next.cleanGridPct = 'flash-ok';
    else if (au.cleanGridPct < lastTelemetry.cleanGridPct)
        next.cleanGridPct = 'flash-bad';
    if (au.usDependency < lastTelemetry.usDependency)
        next.usDependency = 'flash-ok';
    else if (au.usDependency > lastTelemetry.usDependency)
        next.usDependency = 'flash-bad';
    if (au.consentIntegrity > lastTelemetry.consentIntegrity)
        next.consentIntegrity = 'flash-ok';
    else if (au.consentIntegrity < lastTelemetry.consentIntegrity)
        next.consentIntegrity = 'flash-bad';
    if (au.budgetB > lastTelemetry.budgetB + 0.05)
        next.budgetB = 'flash-ok';
    else if (au.budgetB < lastTelemetry.budgetB - 0.05)
        next.budgetB = 'flash-bad';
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
    if (!undoable)
        return;
    const label = describeOrderShort(undoable.order);
    const prev = undoLastOrder(state, boot.snapshot);
    if (!prev)
        return;
    state = prev;
    sfx.play('undo');
    postHost({ type: 'save', state });
    showToast(`Undid: ${label}`);
    render();
}
function spawnYieldFloat(text) {
    const el = document.createElement('div');
    el.className = 'yield-float';
    el.textContent = text;
    elMap.appendChild(el);
    window.setTimeout(() => el.remove(), 1550);
}
function showYearBanner(title, sub) {
    const el = document.createElement('div');
    el.className = 'year-banner';
    el.innerHTML = `<b>${esc(title)}</b><span>${esc(sub)}</span>`;
    elMap.appendChild(el);
    window.setTimeout(() => el.remove(), 2500);
}
function animateAuZoom(targetPreset) {
    auZoom = targetPreset;
    auCam.flyTo(AU_ZOOM_VIEWBOXES[targetPreset], 0.42);
}
const elTop = document.getElementById('topbar');
const elMap = document.getElementById('map-pane');
const elHud = document.getElementById('hud-pane');
const elModal = document.getElementById('modal-layer');
const elToast = document.getElementById('toast');
function esc(s) {
    return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
}
function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => elToast.classList.remove('show'), 2800);
}
function zoomAuBy(factor, focusFracX = 0.5, focusFracY = 0.5) {
    auCam.zoomAt(factor, focusFracX, focusFracY);
    if (auCam.target.w >= AU_ZOOM_VIEWBOXES.all.w - 10)
        auZoom = 'all';
}
function postHost(msg) {
    try {
        window.parent.postMessage({ masaqRisk: true, ...msg }, '*');
    }
    catch {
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
function citedMetric(citeKey, cls, labelHtml) {
    const c = METRIC_CITATIONS[citeKey];
    if (!c)
        return `<span class="metric ${cls}">${labelHtml}</span>`;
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
    const coDonePillars = (co && co.investorsRecruited.length >= 2 ? 1 : 0) +
        (co?.nrfMatched ? 1 : 0) +
        (co && co.datacentresRecruited.length >= 2 ? 1 : 0) +
        (co && co.universitiesRecruited.length >= 3 ? 1 : 0);
    const coalitionBtn = `<button type="button" class="metric gov-fund-btn${co?.cohortLaunched ? ' ok' : ''}" id="btn-open-coalition" title="Coalition of the Willing — Recruit NRF, Co-Investors, AU Data Centres & AU Universities for 1B Student Startups (and send real recruitment emails)">${icon('shield')} Coalition Room <b>${coDonePillars}/4</b></button>`;
    // Progressive disclosure with cited hover popovers & bespoke vector glyphs (zero emojis)
    const metricsHtml = scenario === 'train_megawatts'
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
              <span class="metric${coalitionEmailsSent > 0 ? ' ok' : ''}" title="Real-world outreach emails drafted while playing">Outreach <b>${coalitionEmailsSent}</b></span>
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
        if (!sfx.muted)
            sfx.play('select');
        renderTopbar();
    });
    document.getElementById('btn-toggle-voice')?.addEventListener('click', () => {
        sfx.wake();
        sfx.setVoiceEnabled(!sfx.voiceEnabled);
        if (sfx.voiceEnabled && sfx.muted)
            sfx.setMuted(false);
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
function copyPolicyText(text, toastMsg) {
    postHost({ type: 'copy_text', text });
    if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).catch(() => {
            /* host fallback already triggered */
        });
    }
    else {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }
        catch {
            /* host fallback already triggered */
        }
    }
    showToast(toastMsg);
}
const APH_CONTACT_URL = 'https://www.aph.gov.au/Senators_and_Members/Contacting_Senators_and_Members';
function renderMpLookupResult(policy) {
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
    const elecPills = matches.length > 1
        ? `<div class="mp-electorate-pills" role="group" aria-label="Select your electorate">
          ${matches
            .map((m, i) => `<button type="button" class="mp-elec-pill${i === idx ? ' on' : ''}" data-mp-idx="${i}">${esc(m.electorate)}</button>`)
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
function renderCivicActionBox(policy, heading, copyLabel) {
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
function bindCivicActionBox(policy, copyToast) {
    const resultEl = document.getElementById('mp-lookup-result');
    const ptsBadgeEl = document.getElementById('civic-pts-badge');
    const wireResultEvents = () => {
        resultEl?.querySelectorAll('[data-mp-idx]').forEach((btn) => {
            btn.addEventListener('click', () => {
                selectedElectorateIdx = Number(btn.dataset.mpIdx) || 0;
                refreshLookup();
            });
        });
        document.getElementById('btn-mp-mailto')?.addEventListener('click', () => {
            const pc = normalizePostcode(civicProgress.postcode);
            const matches = lookupMpByPostcode(boot.auMps, pc);
            const mp = matches[Math.min(selectedElectorateIdx, Math.max(0, matches.length - 1))];
            if (!mp)
                return;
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
            showToast(isNew
                ? `+${CIVIC_POINTS_PER_POLICY} Civic Pts · Drafted email to ${mp.name} (${mp.electorate})!`
                : `Opened draft email to ${mp.name} (${mp.electorate}).`);
        });
    };
    const refreshLookup = () => {
        if (!resultEl)
            return;
        const { html } = renderMpLookupResult(policy);
        resultEl.innerHTML = html;
        wireResultEvents();
    };
    wireResultEvents();
    const inputEl = document.getElementById('mp-postcode-input');
    inputEl?.addEventListener('input', () => {
        const cleaned = inputEl.value.replace(/\D/g, '').slice(0, 4);
        if (inputEl.value !== cleaned)
            inputEl.value = cleaned;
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
    if (!introOpen)
        return;
    introOpen = false;
    postHost({ type: 'intro_done' });
    renderModal();
}
function renderModal() {
    if (state.outcome) {
        const win = state.outcome.result === 'win';
        const training = scenarioById(state.scenario);
        const nextLabel = training && win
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
            if (training)
                postHost({ type: 'next_scenario', next: training.next });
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
        elModal.innerHTML = renderIntroWizard(introStep, { edith: getArt('edith'), envoys: artBank }, state.scenario);
        elModal.querySelectorAll('[data-intro-step]').forEach((btn) => {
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
            }
            else {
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
        const sess = govFundingSession;
        const prog = GOV_PROGRAM_BY_ID[sess.programId];
        const ev = evaluateGovPitch(state, sess);
        const wonList = state.au.govGrantsWon || [];
        const alreadyWon = wonList.includes(prog.id);
        const img = prog.portraitKey === 'edith'
            ? getArt('edith')
            : getArt(prog.portraitKey) || getArt('edith');
        const progTabsHtml = GOV_PROGRAMS.map((p) => {
            const won = wonList.includes(p.id);
            const on = p.id === prog.id;
            return `<button type="button" class="dc-chip${on ? ' on' : ''}${won ? ' won' : ''}" data-gov-prog="${p.id}">
        ${won ? '✓ ' : ''}${esc(p.short)}
      </button>`;
        }).join('');
        const cardsHtml = DOSSIER_CARDS.map((card) => {
            const picked = sess.selectedCards.includes(card.id);
            const pts = card.scores[prog.id] || 0;
            const syn = card.synergyBonus ? card.synergyBonus(state) : 0;
            const ptsBadge = pts >= 0 ? `+${pts}%` : `${pts}%`;
            const cls = [
                'dossier-card',
                picked ? 'picked' : '',
                card.isTrap ? 'trap' : '',
            ]
                .filter(Boolean)
                .join(' ');
            return `<button type="button" class="${cls}" data-gov-card="${card.id}" ${alreadyWon ? 'disabled' : ''}>
        <div class="dc-top">
          <b>${picked ? '✓ ' : ''}${esc(card.short)}</b>
          <span class="dc-cost">${card.costPts}pt · <i class="${pts < 0 ? 'bad-txt' : 'ok-txt'}">${ptsBadge}</i></span>
        </div>
        <div class="dc-desc">${esc(card.summary)}</div>
        ${syn > 0 && card.synergyLabel ? `<div class="dc-syn">★ ${esc(card.synergyLabel)}</div>` : ''}
      </button>`;
        }).join('');
        const choicesHtml = prog.question.choices
            .map((ch) => {
            const picked = sess.answeredChoice === ch.id;
            return `<button type="button" class="qa-choice${picked ? ' picked' : ''}" data-gov-qa="${ch.id}" ${alreadyWon ? 'disabled' : ''}>
          <span class="qa-letter">${ch.id.toUpperCase()}</span>
          <span>${esc(ch.label)}</span>
        </button>`;
        })
            .join('');
        const extras = [];
        if (prog.bonusUsDepDrop > 0)
            extras.push(`-${prog.bonusUsDepDrop}% US Dep`);
        if (prog.bonusGridStability > 0)
            extras.push(`+${prog.bonusGridStability}% Stability`);
        if (prog.bonusCorpus > 0)
            extras.push(`+${prog.bonusCorpus} Corpus`);
        if (prog.bonusTflopsPerW > 0)
            extras.push(`+${prog.bonusTflopsPerW.toFixed(2)} TF/W`);
        const canClaim = !alreadyWon && ev.approved && state.actionsLeft > 0;
        const readinessCls = ev.totalReadiness >= ev.threshold && !ev.overBudget ? 'ready' : '';
        elModal.className = 'modal-layer show';
        elModal.innerHTML = `<div class="modal-card envoy-modal policy-modal gov-funding-modal" role="dialog" aria-modal="true" aria-label="Canberra AI Funding Pitch">
      <div class="envoy-portrait-col">
        ${img ? `<img class="envoy-img" src="${img}" alt="${esc(prog.panelChair)}" />` : `<div class="envoy-placeholder">${icon('coin', 38)}</div>`}
        <div class="envoy-plate">
          <b>${esc(prog.panelChair)}</b>
          <span>${esc(prog.panelRole)}</span>
        </div>
        <div class="gov-side-card">
          <div class="gov-side-lbl">Instrument</div>
          <div class="gov-side-val">${esc(prog.instrument)}</div>
          <div class="gov-side-lbl">Envelope</div>
          <div class="gov-side-val">${esc(prog.envelope)}</div>
          <div class="gov-side-lbl">Unlock Reward</div>
          <div class="gov-side-val ok-txt">+A$${ev.budgetAwardB.toFixed(1)}B${extras.length ? ` · ${esc(extras.join(' · '))}` : ''}</div>
        </div>
      </div>
      <div class="envoy-body">
        <div class="dcr-head">
          <div>
            <div class="eyebrow">${esc(prog.eyebrow)}</div>
            <h2>${esc(prog.name)}</h2>
          </div>
          <button type="button" class="np-close" id="btn-close-policy" aria-label="Close">×</button>
        </div>
        <div class="dc-switcher" role="tablist" aria-label="Australian Government AI Funding Programs">
          ${progTabsHtml}
        </div>
        <blockquote class="envoy-quote">${esc(prog.openingQuote)}</blockquote>
        <div class="gov-meter-box">
          <div class="haggle-meter-head">
            <b>Panel Approval Readiness · ${ev.totalReadiness}% ${alreadyWon ? '· TRANCHE SECURED ✓' : ev.approved ? '· APPROVED ✓' : `(Need ${ev.threshold}% + Answer Q&A)`}</b>
            <span class="stat-pill ${ev.overBudget ? 'bad' : 'cyan'}">Evidence: ${ev.pointsUsed} / ${ev.pointsMax} pts</span>
          </div>
          <div class="haggle-track" role="progressbar" aria-valuenow="${ev.totalReadiness}" aria-valuemin="0" aria-valuemax="100">
            <div class="haggle-fill ${readinessCls}" style="width:${ev.totalReadiness}%"></div>
            <div class="haggle-thresh" style="left:${ev.threshold}%" title="${ev.threshold}% Panel Approval Threshold"></div>
          </div>
        </div>
        ${ev.redFlags.length > 0
            ? `<div class="gov-alert bad">${ev.redFlags.map((r) => `<div>⚠ ${esc(r)}</div>`).join('')}</div>`
            : ''}
        ${ev.overBudget
            ? `<div class="gov-alert bad">Over Evidence Budget (${ev.pointsUsed}/${ev.pointsMax} pts) — unselect a card to stay within 5 pts.</div>`
            : ''}
        <div class="section-title">1. Assemble Your Funding Dossier (Pick up to ${ev.pointsMax} Evidence Pts — Watch for Trap Shortcuts!)</div>
        <div class="dossier-grid">
          ${cardsHtml}
        </div>
        <div class="section-title">2. Answer the Panel’s Due-Diligence Question</div>
        <div class="qa-box">
          <div class="qa-prompt">${esc(prog.question.prompt)}</div>
          <div class="qa-choices">${choicesHtml}</div>
          ${ev.questionFeedback ? `<div class="qa-feedback ${ev.questionDelta > 0 ? 'ok' : ev.questionDelta < 0 ? 'bad' : ''}">${esc(ev.questionFeedback)}</div>` : ''}
        </div>
        <details class="envoy-audit">
          <summary>Real-World Guide: How to Apply for ${esc(prog.short)} in Australia</summary>
          <div class="ea-inner">
            <ol class="mandate-list">
              ${prog.howToApply.map((step) => `<li>${esc(step)}</li>`).join('')}
            </ol>
            <div style="margin-top:6px;">
              <a class="civic-link" href="${esc(prog.officialUrl)}" target="_blank" rel="noopener noreferrer">${esc(prog.officialLabel)}</a>
            </div>
          </div>
        </details>
        <div class="btn-row envoy-actions">
          <button type="button" class="go-btn" id="btn-claim-gov-grant" ${canClaim ? '' : 'disabled'}>
            ${alreadyWon
            ? 'Tranche Secured ✓'
            : !sess.submitted
                ? 'Answer Panel Q&A to Submit Pitch'
                : ev.overBudget
                    ? 'Trim Dossier to ≤ 5 Pts'
                    : ev.approved
                        ? `Claim +A$${ev.budgetAwardB.toFixed(1)}B Tranche (1 Action)`
                        : `Need ${ev.threshold}% Readiness (${ev.totalReadiness}%)`}
          </button>
          ${!alreadyWon ? `<button type="button" class="act-btn" id="btn-reset-gov-pitch">Reset Pitch</button>` : ''}
          <button type="button" class="act-btn" id="btn-open-nrf-network">NRF Co-Investor Network (${NRF_CO_INVESTORS.length}) →</button>
          <button type="button" class="act-btn" id="btn-close-policy-btn">Close</button>
        </div>
      </div>
    </div>`;
        elModal.querySelectorAll('[data-gov-prog]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const pid = btn.dataset.govProg;
                if (pid && GOV_PROGRAM_BY_ID[pid]) {
                    govFundingSession = createGovFundingSession(pid);
                    renderModal();
                }
            });
        });
        elModal.querySelectorAll('[data-gov-card]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const cid = btn.dataset.govCard;
                if (cid) {
                    govFundingSession = toggleDossierCard(govFundingSession, cid);
                    renderModal();
                }
            });
        });
        elModal.querySelectorAll('[data-gov-qa]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const ch = btn.dataset.govQa;
                if (ch) {
                    govFundingSession = answerPanelQuestion(govFundingSession, ch);
                    renderModal();
                }
            });
        });
        document.getElementById('btn-claim-gov-grant')?.addEventListener('click', () => {
            const curEval = evaluateGovPitch(state, govFundingSession);
            const res = applyOrder(state, {
                c: 'gov_grant',
                program: govFundingSession.programId,
                score: curEval.totalReadiness,
                budgetAwardB: curEval.budgetAwardB,
            });
            if (!res.ok) {
                showToast(res.error || 'Could not claim funding tranche.');
            }
            else {
                const wonProg = GOV_PROGRAM_BY_ID[govFundingSession.programId];
                postHost({ type: 'save', state });
                // Switch to next unclaimed program if any, otherwise close
                const nextUnclaimed = GOV_PROGRAMS.find((p) => !(state.au.govGrantsWon || []).includes(p.id));
                if (nextUnclaimed) {
                    govFundingSession = createGovFundingSession(nextUnclaimed.id);
                }
                activePolicyModal = null;
                render();
                spawnYieldFloat(`+A$${curEval.budgetAwardB.toFixed(1)}B · ${wonProg.short}`);
                showToast(`Approved! ${wonProg.short} unlocked +A$${curEval.budgetAwardB.toFixed(1)}B for sovereign AI.`);
            }
        });
        document.getElementById('btn-reset-gov-pitch')?.addEventListener('click', () => {
            govFundingSession = createGovFundingSession(govFundingSession.programId);
            renderModal();
        });
        document.getElementById('btn-open-nrf-network')?.addEventListener('click', () => {
            activePolicyModal = 'nrf_investors';
            renderModal();
        });
        const closeGov = () => {
            activePolicyModal = null;
            renderModal();
        };
        document.getElementById('btn-close-policy')?.addEventListener('click', closeGov);
        document.getElementById('btn-close-policy-btn')?.addEventListener('click', closeGov);
        return;
    }
    if (activePolicyModal === 'nrf_investors') {
        const filtered = nrfInvestorFilter === 'all'
            ? NRF_CO_INVESTORS
            : NRF_CO_INVESTORS.filter((inv) => inv.kind === nrfInvestorFilter);
        const inv = filtered.find((x) => x.id === activeNrfInvestorId) ||
            NRF_INVESTOR_BY_ID[activeNrfInvestorId] ||
            filtered[0] ||
            NRF_CO_INVESTORS[0];
        const kindLabels = {
            vc_deep_tech: 'Deep Tech VC',
            super_fund: 'Industry Super Fund',
            sovereign_state: 'Sovereign / State Fund',
            growth_strategic: 'Growth & Strategic',
        };
        const mailto = buildInvestorMailto(inv, startupPitch);
        const issueUrl = buildNrfInvestorIssueUrl(inv);
        const filterTabs = [
            { id: 'all', label: `All (${NRF_CO_INVESTORS.length})` },
            { id: 'vc_deep_tech', label: 'Deep Tech VC' },
            { id: 'super_fund', label: 'Super Funds' },
            { id: 'sovereign_state', label: 'State & Sovereign' },
            { id: 'growth_strategic', label: 'Growth & Strategic' },
        ];
        elModal.className = 'modal-layer show';
        elModal.innerHTML = `<div class="modal-card dc-registry-modal nrf-investor-modal" role="dialog" aria-modal="true" aria-label="NRF Co-Investor Network & Ends of Inventions Startup Outreach">
      <div class="dcr-head">
        <div>
          <div class="eyebrow">OPEN NRF CO-INVESTOR REGISTRY · NOTHING-UP/REACH-DATA (INVESTORS/NRF-AU.JSON)</div>
          <h2>${esc(inv.name)}</h2>
          <div class="meta">${esc(kindLabels[inv.kind])} · ${esc(inv.hq)} · ${esc(inv.stageFocus)}</div>
        </div>
        <button type="button" class="np-close" id="btn-close-policy" aria-label="Close">×</button>
      </div>
      <div class="roster-strip" role="tablist" aria-label="Filter investor types">
        ${filterTabs
            .map((f) => `<button type="button" class="roster-chip${nrfInvestorFilter === f.id ? ' on' : ''}" data-inv-filter="${f.id}">${esc(f.label)}</button>`)
            .join('')}
      </div>
      <div class="dc-switcher" role="tablist" aria-label="NRF Co-Investors">
        ${filtered
            .map((item) => `<button type="button" class="dc-chip${item.id === inv.id ? ' on' : ''}" data-select-inv="${item.id}">${esc(item.short)}</button>`)
            .join('')}
      </div>
      <div class="meta"><b>AI &amp; NRF Co-Investment Thesis:</b> ${esc(inv.aiThesis)}</div>
      <div class="section-title">Verified Past Co-Investments Alongside the NRF (${inv.nrfCoInvestments.length})</div>
      <div class="dc-deals-list">
        ${inv.nrfCoInvestments
            .map((d) => `<div class="dc-deal-item">
              <div class="card-head"><b>${esc(d.company)}</b><span class="chip">${esc(d.sector)} · ${esc(d.year)} · NRFC ${esc(d.nrfCommitment)}</span></div>
              <div class="meta">${esc(d.roundSummary)} <a class="civic-link" href="${esc(d.sourceUrl)}" target="_blank" rel="noopener noreferrer">NRF Source ↗</a></div>
            </div>`)
            .join('')}
      </div>
      <div class="civic-box">
        <div class="civic-head">
          <b>Ends of Inventions Outreach — Pitch ${esc(inv.short)}</b>
          <div class="roster-strip">
            <button type="button" class="roster-chip${(startupPitch.mode || 'single_startup') === 'compute_pool' ? ' on' : ''}" data-pitch-mode="compute_pool">A$2M Sovereign Compute Pool (55–200+ 1B Models)</button>
            <button type="button" class="roster-chip${startupPitch.mode === 'single_startup' ? ' on' : ''}" data-pitch-mode="single_startup">Single AI Startup Round</button>
          </div>
        </div>
        ${(startupPitch.mode || 'single_startup') === 'compute_pool'
            ? `<div class="meta"><b>Coalition Flywheel:</b> A$1M NRF Co-Investors + A$1M NRF Match + AU Data Centre off-peak GPU hours → <b>55–200+ Australian 1B models</b> via Ends of Inventions, with every participating AU data centre <b>rated on TFLOP/s per W</b> in <code>datacentres/au.json</code>.</div>`
            : ''}
        <div class="startup-form-grid">
          <label class="sf-field">
            <span>Startup Name</span>
            <input type="text" id="inp-startup-name" class="mp-input sf-inp" placeholder="e.g. Southern Cross AI" value="${esc(startupPitch.startupName)}" />
          </label>
          <label class="sf-field">
            <span>Founder / Contact</span>
            <input type="text" id="inp-founder-name" class="mp-input sf-inp" placeholder="Your name" value="${esc(startupPitch.founderName || '')}" />
          </label>
          <label class="sf-field">
            <span>Target Raise (A$M)</span>
            <input type="text" id="inp-raise-m" class="mp-input sf-inp" placeholder="e.g. 5" value="${esc(startupPitch.targetRaiseAudM)}" />
          </label>
          <label class="sf-field sf-wide">
            <span>Model / Sovereign AI Focus (built via Ends of Inventions)</span>
            <input type="text" id="inp-model-focus" class="mp-input sf-inp" placeholder="e.g. low-wattage clinical & civic models on AU clean compute" value="${esc(startupPitch.modelFocus)}" />
          </label>
        </div>
        <details class="envoy-audit">
          <summary>Preview Tailored Outreach Email to ${esc(inv.name)}</summary>
          <pre class="pitch-preview" id="pitch-preview-text">${esc(mailto.subject)}\n\n${esc(mailto.body)}</pre>
        </details>
        <div class="civic-links">
          <a class="go-btn" id="btn-mailto-investor" href="${esc(mailto.href)}">Open Email Draft to ${esc(inv.short)} ↗</a>
          <button type="button" class="act-btn" id="btn-copy-inv-pitch">Copy Pitch Email</button>
          <a class="civic-link" href="${esc(inv.contactUrl)}" target="_blank" rel="noopener noreferrer">Investor Portal ↗</a>
          <a class="civic-link" href="${esc(REACH_INVESTORS_URL)}" target="_blank" rel="noopener noreferrer">GitHub JSON ↗</a>
          <a class="civic-link" href="${esc(issueUrl)}" target="_blank" rel="noopener noreferrer">Add / Update on GitHub ↗</a>
        </div>
        <div class="meta">Suggested contact: <code>${esc(inv.emailHint)}</code> · <button type="button" class="mbtn" id="btn-back-gov-funding">← Back to Gov AI Funding Pitch</button></div>
      </div>
    </div>`;
        const syncLivePitch = () => {
            const m = buildInvestorMailto(inv, startupPitch);
            const link = document.getElementById('btn-mailto-investor');
            if (link)
                link.href = m.href;
            const pre = document.getElementById('pitch-preview-text');
            if (pre)
                pre.textContent = `${m.subject}\n\n${m.body}`;
        };
        document.getElementById('inp-startup-name')?.addEventListener('input', (e) => {
            startupPitch.startupName = e.target.value;
            syncLivePitch();
        });
        document.getElementById('inp-founder-name')?.addEventListener('input', (e) => {
            startupPitch.founderName = e.target.value;
            syncLivePitch();
        });
        document.getElementById('inp-raise-m')?.addEventListener('input', (e) => {
            startupPitch.targetRaiseAudM = e.target.value;
            syncLivePitch();
        });
        document.getElementById('inp-model-focus')?.addEventListener('input', (e) => {
            startupPitch.modelFocus = e.target.value;
            syncLivePitch();
        });
        elModal.querySelectorAll('[data-pitch-mode]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const m = btn.dataset.pitchMode;
                if (m) {
                    startupPitch.mode = m;
                    renderModal();
                }
            });
        });
        elModal.querySelectorAll('[data-inv-filter]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const f = btn.dataset.invFilter;
                if (f) {
                    nrfInvestorFilter = f;
                    const nextList = f === 'all' ? NRF_CO_INVESTORS : NRF_CO_INVESTORS.filter((x) => x.kind === f);
                    if (nextList.length > 0 && !nextList.some((x) => x.id === activeNrfInvestorId)) {
                        activeNrfInvestorId = nextList[0].id;
                    }
                    renderModal();
                }
            });
        });
        elModal.querySelectorAll('[data-select-inv]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn.dataset.selectInv) {
                    activeNrfInvestorId = btn.dataset.selectInv;
                    renderModal();
                }
            });
        });
        document.getElementById('btn-copy-inv-pitch')?.addEventListener('click', () => {
            const { subject, body } = buildStartupInvestorPitch(inv, startupPitch);
            copyPolicyText(`Subject: ${subject}\n\n${body}`, `Tailored pitch email for ${inv.name} copied to clipboard!`);
        });
        document.getElementById('btn-back-gov-funding')?.addEventListener('click', () => {
            activePolicyModal = 'gov_funding';
            renderModal();
        });
        document.getElementById('btn-close-policy')?.addEventListener('click', () => {
            activePolicyModal = null;
            renderModal();
        });
        return;
    }
    if (activePolicyModal === 'coalition') {
        const co = state.au.coalition || {
            investorsRecruited: [],
            nrfMatched: false,
            datacentresRecruited: [],
            universitiesRecruited: [],
            cohortLaunched: false,
        };
        const inv = NRF_CO_INVESTORS.find((x) => x.id === activeCoalitionInvestorId) || NRF_CO_INVESTORS[0];
        const dc = COALITION_AU_DCS.find((x) => x.id === activeCoalitionDcId) || COALITION_AU_DCS[0];
        const uni = AU_UNIVERSITIES.find((x) => x.id === activeCoalitionUniId) || AU_UNIVERSITIES[0];
        const invReady = co.investorsRecruited.length >= 2;
        const nrfReady = co.nrfMatched;
        const dcReady = co.datacentresRecruited.length >= 2;
        const uniReady = co.universitiesRecruited.length >= 3;
        const canLaunch = invReady && nrfReady && dcReady && uniReady && !co.cohortLaunched;
        const currentMail = coalitionTab === 'nrf'
            ? buildNrfCoalitionMailto(coalitionDraft)
            : coalitionTab === 'investors'
                ? buildCoalitionInvestorMailto(inv, coalitionDraft)
                : coalitionTab === 'datacentres'
                    ? buildCoalitionDcMailto(dc, coalitionDraft)
                    : buildCoalitionUniMailto(uni, coalitionDraft);
        const currentTargetLabel = coalitionTab === 'nrf'
            ? NRF_COALITION_CONTACT.short
            : coalitionTab === 'investors'
                ? inv.short
                : coalitionTab === 'datacentres'
                    ? dc.operator
                    : uni.short;
        const currentContactUrl = coalitionTab === 'nrf'
            ? NRF_COALITION_CONTACT.contactUrl
            : coalitionTab === 'investors'
                ? inv.contactUrl
                : coalitionTab === 'datacentres'
                    ? dc.contactUrl
                    : uni.contactUrl;
        const pillarTabs = [
            { id: 'investors', label: `1. NRF Co-Investors (${co.investorsRecruited.length}/2)`, ok: invReady },
            { id: 'nrf', label: `2. NRF 1:1 Match (${nrfReady ? '✓' : '0/1'})`, ok: nrfReady },
            { id: 'datacentres', label: `3. AU Data Centres (${co.datacentresRecruited.length}/2)`, ok: dcReady },
            { id: 'universities', label: `4. AU Universities (${co.universitiesRecruited.length}/3)`, ok: uniReady },
        ];
        let pillarBody = '';
        if (coalitionTab === 'investors') {
            const joined = co.investorsRecruited.includes(inv.id);
            pillarBody = `
        <div class="dc-switcher" role="tablist" aria-label="NRF Co-Investors">
          ${NRF_CO_INVESTORS.map((item) => {
                const isIn = co.investorsRecruited.includes(item.id);
                return `<button type="button" class="dc-chip${item.id === inv.id ? ' on' : ''}" data-co-inv="${item.id}">${isIn ? '✓ ' : ''}${esc(item.short)}</button>`;
            }).join('')}
        </div>
        <div class="dc-deal-item">
          <div class="card-head"><b>${esc(inv.name)}</b><span class="chip">${esc(inv.hq)} · ${inv.nrfCoInvestments.length} past NRF deals</span></div>
          <div class="meta">${esc(inv.aiThesis)}</div>
          <div style="margin-top:8px;">
            <button type="button" class="act-btn" id="btn-co-recruit" ${joined ? 'disabled' : ''}>
              ${joined ? `✓ ${esc(inv.short)} Recruited to Coalition` : `Recruit ${esc(inv.short)} to Coalition (+A$0.25B pool)`}
            </button>
          </div>
        </div>
      `;
        }
        else if (coalitionTab === 'nrf') {
            pillarBody = `
        <div class="dc-deal-item">
          <div class="card-head"><b>${esc(NRF_COALITION_CONTACT.name)}</b><span class="chip">${COALITION_DEAL_TERMS.nrfMatchRatio} Co-Investment Matching</span></div>
          <div class="meta">The NRF matches private capital 1:1 alongside proven co-investors. Instead of grants, the pooled vehicle invests A$25k in onshore AU data-centre compute credits for a 10% equity stake (@ A$250k valuation) across each university 1B language model startup.</div>
          <div style="margin-top:8px;">
            <button type="button" class="act-btn" id="btn-co-recruit" ${nrfReady || !invReady ? 'disabled' : ''}>
              ${nrfReady ? '✓ 1:1 NRF Matching Unlocked' : !invReady ? 'Recruit ≥ 2 NRF Co-Investors First' : 'Unlock 1:1 NRF Matching (+A$1.0B pool)'}
            </button>
          </div>
        </div>
      `;
        }
        else if (coalitionTab === 'datacentres') {
            const joined = co.datacentresRecruited.includes(dc.id);
            pillarBody = `
        <div class="dc-switcher" role="tablist" aria-label="Australian-Owned Data Centres">
          ${COALITION_AU_DCS.map((item) => {
                const isIn = co.datacentresRecruited.includes(item.id);
                return `<button type="button" class="dc-chip${item.id === dc.id ? ' on' : ''}" data-co-dc="${item.id}">${isIn ? '✓ ' : ''}${esc(item.operator)}</button>`;
            }).join('')}
        </div>
        <div class="dc-deal-item">
          <div class="card-head"><b>${esc(dc.operator)} · ${esc(dc.name)}</b><span class="chip">${esc(dc.state)} · ${dc.tflopsPerW.toFixed(2)} TF/W</span></div>
          <div class="meta">Australian-owned infrastructure keeping 100% of student A$25k compute credits onshore — zero capital leakage to US hyperscalers.</div>
          <div style="margin-top:8px;">
            <button type="button" class="act-btn" id="btn-co-recruit" ${joined ? 'disabled' : ''}>
              ${joined ? `✓ ${esc(dc.operator)} Onboarded for A$25k Credits` : `Onboard ${esc(dc.operator)} for A$25k Credit Blocks (+0.12 TF/W)`}
            </button>
          </div>
        </div>
      `;
        }
        else {
            const joined = co.universitiesRecruited.includes(uni.id);
            pillarBody = `
        <div class="dc-switcher" role="tablist" aria-label="Australian Universities">
          ${AU_UNIVERSITIES.map((item) => {
                const isIn = co.universitiesRecruited.includes(item.id);
                return `<button type="button" class="dc-chip${item.id === uni.id ? ' on' : ''}" data-co-uni="${item.id}">${isIn ? '✓ ' : ''}${esc(item.short)} (${esc(item.state)})</button>`;
            }).join('')}
        </div>
        <div class="dc-deal-item">
          <div class="card-head"><b>${esc(uni.name)}</b><span class="chip">${esc(uni.state)} · ${esc(uni.hubName)}</span></div>
          <div class="meta">${esc(uni.strengths)}</div>
          <div style="margin-top:8px;">
            <button type="button" class="act-btn" id="btn-co-recruit" ${joined ? 'disabled' : ''}>
              ${joined ? `✓ ${esc(uni.short)} Signed Student 1B Startup Program` : `Partner with ${esc(uni.short)} (+2 Corpus, +2% Consent)`}
            </button>
          </div>
        </div>
      `;
        }
        elModal.className = 'modal-layer show';
        elModal.innerHTML = `<div class="modal-card dc-registry-modal nrf-investor-modal" role="dialog" aria-modal="true" aria-label="Coalition of the Willing — Sovereign 1B University Startup Campaign">
      <div class="dcr-head">
        <div>
          <div class="eyebrow">COALITION OF THE WILLING · NOTHING UP &amp; ENDS OF INVENTION</div>
          <h2>Australian 1B University AI Startup Coalition</h2>
          <div class="meta">A$25,000 AU data-centre compute credits · 10% equity @ A$250,000 valuation · 1:1 NRF match · Custom 1B model, charter, corpus, tool calling, harness &amp; safety.</div>
        </div>
        <button type="button" class="np-close" id="btn-close-policy" aria-label="Close">×</button>
      </div>
      <div class="roster-strip" role="tablist" aria-label="Coalition pillars">
        ${pillarTabs
            .map((t) => `<button type="button" class="roster-chip${coalitionTab === t.id ? ' on' : ''}" data-co-tab="${t.id}">${t.ok ? '✓ ' : ''}${esc(t.label)}</button>`)
            .join('')}
      </div>
      ${pillarBody}
      <div class="civic-box">
        <div class="civic-head">
          <b>Real-World Recruitment — Email ${esc(currentTargetLabel)} While Playing</b>
          <span class="chip">Outreach drafted: ${coalitionEmailsSent}</span>
        </div>
        <div class="meta">Help turn this level into a real Australian coalition: email the NRF, co-investors, Australian data centres, and universities directly to build awareness and recruit founding partners.</div>
        <div class="startup-form-grid">
          <label class="sf-field">
            <span>Your Name</span>
            <input type="text" id="inp-co-name" class="mp-input sf-inp" placeholder="e.g. Alex Taylor" value="${esc(coalitionDraft.senderName || '')}" />
          </label>
          <label class="sf-field">
            <span>Role / Uni / Org (optional)</span>
            <input type="text" id="inp-co-role" class="mp-input sf-inp" placeholder="e.g. UNSW Student / Founder" value="${esc(coalitionDraft.senderRole || '')}" />
          </label>
          <label class="sf-field">
            <span>Target Cohort (# Startups)</span>
            <input type="text" id="inp-co-cohort" class="mp-input sf-inp" placeholder="100" value="${esc(coalitionDraft.cohortSize || '100')}" />
          </label>
        </div>
        <details class="envoy-audit">
          <summary>Preview Recruitment Email to ${esc(currentTargetLabel)}</summary>
          <pre class="pitch-preview" id="co-preview-text">${esc(currentMail.subject)}\n\n${esc(currentMail.body)}</pre>
        </details>
        <div class="civic-links">
          <a class="go-btn" id="btn-co-mailto" href="${esc(currentMail.href)}">Email ${esc(currentTargetLabel)} to Join Coalition ↗</a>
          <button type="button" class="act-btn" id="btn-co-copy">Copy Recruitment Email</button>
          <a class="civic-link" href="${esc(currentContactUrl)}" target="_blank" rel="noopener noreferrer">Official Portal ↗</a>
          <a class="civic-link" href="${esc(REACH_COALITION_URL)}" target="_blank" rel="noopener noreferrer">GitHub Registry ↗</a>
          <a class="civic-link" href="${esc(buildCoalitionIssueUrl(currentTargetLabel))}" target="_blank" rel="noopener noreferrer">Add / Update Partner on GitHub ↗</a>
        </div>
      </div>
      <div class="modal-acts" style="margin-top:8px;">
        <button type="button" class="go-btn" id="btn-co-launch" ${canLaunch ? '' : 'disabled'}>
          ${co.cohortLaunched ? '✓ 1B University Startup Cohort Launched!' : canLaunch ? 'Launch 1B University Startup Cohort (Nothing Up + Ends of Invention) →' : 'Recruit All 4 Pillars to Launch 1B Cohort'}
        </button>
      </div>
    </div>`;
        const syncCoMail = () => {
            const m = coalitionTab === 'nrf'
                ? buildNrfCoalitionMailto(coalitionDraft)
                : coalitionTab === 'investors'
                    ? buildCoalitionInvestorMailto(inv, coalitionDraft)
                    : coalitionTab === 'datacentres'
                        ? buildCoalitionDcMailto(dc, coalitionDraft)
                        : buildCoalitionUniMailto(uni, coalitionDraft);
            const a = document.getElementById('btn-co-mailto');
            if (a)
                a.href = m.href;
            const pre = document.getElementById('co-preview-text');
            if (pre)
                pre.textContent = `${m.subject}\n\n${m.body}`;
        };
        document.getElementById('inp-co-name')?.addEventListener('input', (e) => {
            coalitionDraft.senderName = e.target.value;
            syncCoMail();
        });
        document.getElementById('inp-co-role')?.addEventListener('input', (e) => {
            coalitionDraft.senderRole = e.target.value;
            syncCoMail();
        });
        document.getElementById('inp-co-cohort')?.addEventListener('input', (e) => {
            coalitionDraft.cohortSize = e.target.value;
            syncCoMail();
        });
        elModal.querySelectorAll('[data-co-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn.dataset.coTab) {
                    coalitionTab = btn.dataset.coTab;
                    renderModal();
                }
            });
        });
        elModal.querySelectorAll('[data-co-inv]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn.dataset.coInv) {
                    activeCoalitionInvestorId = btn.dataset.coInv;
                    renderModal();
                }
            });
        });
        elModal.querySelectorAll('[data-co-dc]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn.dataset.coDc) {
                    activeCoalitionDcId = btn.dataset.coDc;
                    renderModal();
                }
            });
        });
        elModal.querySelectorAll('[data-co-uni]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn.dataset.coUni) {
                    activeCoalitionUniId = btn.dataset.coUni;
                    renderModal();
                }
            });
        });
        document.getElementById('btn-co-recruit')?.addEventListener('click', () => {
            const order = coalitionTab === 'nrf'
                ? { c: 'coalition_recruit', pillar: 'nrf', partnerId: 'nrf', partnerName: NRF_COALITION_CONTACT.short }
                : coalitionTab === 'investors'
                    ? { c: 'coalition_recruit', pillar: 'investors', partnerId: inv.id, partnerName: inv.short }
                    : coalitionTab === 'datacentres'
                        ? { c: 'coalition_recruit', pillar: 'datacentres', partnerId: dc.id, partnerName: dc.operator }
                        : { c: 'coalition_recruit', pillar: 'universities', partnerId: uni.id, partnerName: uni.short };
            const res = applyOrder(state, order);
            if (!res.ok) {
                showToast(res.error || 'Could not recruit partner.');
            }
            else {
                showToast(`${order.partnerName} joined the Coalition of the Willing!`);
                postHost({ type: 'save', state });
                render();
            }
        });
        document.getElementById('btn-co-mailto')?.addEventListener('click', () => {
            coalitionEmailsSent += 1;
            showToast(`Opened recruitment email draft to ${currentTargetLabel} — thank you for building the real-world coalition!`);
            renderTopbar();
        });
        document.getElementById('btn-co-copy')?.addEventListener('click', () => {
            coalitionEmailsSent += 1;
            const m = coalitionTab === 'nrf'
                ? buildNrfCoalitionMailto(coalitionDraft)
                : coalitionTab === 'investors'
                    ? buildCoalitionInvestorMailto(inv, coalitionDraft)
                    : coalitionTab === 'datacentres'
                        ? buildCoalitionDcMailto(dc, coalitionDraft)
                        : buildCoalitionUniMailto(uni, coalitionDraft);
            copyPolicyText(`Subject: ${m.subject}\n\n${m.body}`, `Recruitment email for ${currentTargetLabel} copied to clipboard!`);
            renderTopbar();
        });
        document.getElementById('btn-co-launch')?.addEventListener('click', () => {
            const res = applyOrder(state, { c: 'coalition_recruit', pillar: 'launch_cohort', partnerName: '1B Cohort' });
            if (!res.ok) {
                showToast(res.error || 'Complete all 4 Coalition pillars first.');
            }
            else {
                activePolicyModal = null;
                showToast('Australian 1B University Startup Cohort launched with Nothing Up & Ends of Invention!');
                postHost({ type: 'save', state });
                render();
            }
        });
        document.getElementById('btn-close-policy')?.addEventListener('click', () => {
            activePolicyModal = null;
            renderModal();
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
            if (!res.ok)
                showToast(res.error || 'Cannot sign yet.');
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
            if (!res.ok)
                showToast(res.error || 'Cannot enact yet.');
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
        const policyBrief = 'Dear Representative,\n\nAustralia does not need to out-burn US hyperscalers in raw gigawatts to achieve sovereign AI. By backing a national AI Compute Efficiency Standard measured in TFLOP/s per watt — paired with open, free-for-Australian-use (non-resale) training schedules and kernels from initiatives like Nothing Up’s Ends of Inventions Labs — Australia can coordinate local data centres (NEXTDC, CDC, Firmus, NCI, Pawsey) with startups, fine-tuners, and inference providers to achieve up to 10× higher useful compute per watt, requiring far fewer gigawatts and protecting our clean grid.\n\nRegards,\nA constituent';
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
            if (!res.ok)
                showToast(res.error || 'Cannot adopt yet.');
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
        const ownLabel = dc.ownership === 'au_sovereign'
            ? 'Australian Sovereign'
            : dc.ownership === 'au_super_backed'
                ? 'AU Super-Backed'
                : 'Foreign / US CLOUD Act';
        const ownCls = dc.ownership === 'foreign_us_cloud_act' ? 'bad' : 'ok';
        const coolLabel = dc.cooling === 'immersion'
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
        ${AU_DATACENTRES.map((item) => `<button type="button" class="dc-chip${item.id === dc.id ? ' on' : ''}${item.ownership === 'foreign_us_cloud_act' ? ' foreign' : ''}" data-select-dc="${item.id}">${esc(item.name.split(' (')[0])}</button>`).join('')}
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
            .map((deal) => `<div class="dc-deal-item">
              <div class="card-head"><b>${esc(deal.title)}</b><span class="chip">${esc(deal.year)}</span></div>
              <div class="meta"><b>Partners:</b> ${esc(deal.partner)}</div>
              <div class="meta">${esc(deal.summary)} <a class="civic-link" href="${esc(deal.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a></div>
            </div>`)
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
        elModal.querySelectorAll('[data-select-dc]').forEach((btn) => {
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
        const { au } = state;
        const mineralsDone = au.treatiesRenegotiated.includes('us_au_minerals');
        const rcepDone = au.treatiesRenegotiated.includes('rcep_ch12');
        const quadDone = au.treatiesRenegotiated.includes('quad_tech');
        const aukusDone = au.treatiesRenegotiated.includes('aukus_p2');
        const fiveEyesDone = au.treatiesRenegotiated.includes('five_eyes_ai');
        const canOpenDeals = state.scenario !== 'train_megawatts';
        const roster = [
            {
                id: 'trump',
                chip: 'US · Trump',
                portraitKey: 'leader_trump',
                name: 'Donald Trump',
                role: 'President of the United States · Washington',
                eyebrow: 'WASHINGTON HOTLINE · TARIFFS, CLOUD ACT & CRITICAL MINERALS',
                headline: '“No Raw Lithium, No Priority GPUs.”',
                quote: '“Australia’s trying to tax our clouds and hold back Pilbara lithium for its own AI factories? Unacceptable. Keep buying US hyperscalers, keep shipping raw ore, or we’ll slap export controls on every Blackwell rack heading south.”',
                borderTone: 'bad',
                pills: [
                    { cls: 'bad', iconKey: 'cloud', text: `AU US Cloud Dep: ${au.usDependency}%` },
                    { cls: '', iconKey: 'pillar', text: `AU Diplomacy: ${au.diplomacy}` },
                    { cls: mineralsDone ? 'ok' : 'warn', iconKey: 'mineral', text: `US-AU Minerals: ${mineralsDone ? 'Renegotiated ✓' : 'Raw Ore Lock'}` },
                ],
                ctaLabel: canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    activePolicyModal = null;
                    activeTab = 'deals';
                    drawerOpen = true;
                    render();
                },
            },
            {
                id: 'xi',
                chip: 'CN · Xi',
                portraitKey: 'leader_xi',
                name: 'Xi Jinping',
                role: 'President of China · Beijing',
                eyebrow: 'BEIJING CHANNEL · RARE-EARTH REFINING & RCEP CH.12',
                headline: '“You Dig the Ore. We Own the Refineries.”',
                quote: '“Ninety percent of your Pilbara lithium and rare earths still sail to our refineries before a single battery or wafer is made. Renegotiate RCEP Chapter 12 carefully, Canberra — supply chains remember who builds capacity.”',
                borderTone: 'warn',
                pills: [
                    { cls: 'warn', iconKey: 'mineral', text: `AU Minerals Leverage: ${au.minerals}` },
                    { cls: rcepDone ? 'ok' : 'warn', iconKey: 'pillar', text: `RCEP Ch.12: ${rcepDone ? 'Renegotiated ✓' : 'Refining Bottleneck'}` },
                    { cls: '', iconKey: 'factory', text: `AU Supply Links: ${au.supplyLinks.equipment + au.supplyLinks.fabs + au.supplyLinks.packaging + au.supplyLinks.subsea}/4` },
                ],
                ctaLabel: canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    activePolicyModal = null;
                    activeTab = 'deals';
                    drawerOpen = true;
                    render();
                },
            },
            {
                id: 'pocock',
                chip: 'AU · Pocock',
                portraitKey: 'leader_pocock',
                name: 'David Pocock',
                role: 'Independent Senator for the ACT · Canberra',
                eyebrow: 'CANBERRA CROSSBENCH · CLEAN-GRID INTEGRITY & SOVEREIGN SUPER',
                headline: '“Households First. Clean Additionality, No Loopholes.”',
                quote: '“If foreign AI campuses want gigawatts of Australian power, they fund 100% new clean generation and firming — never extending coal. Unlock our A$4.1T super pool so Australians own the infrastructure and the upside.”',
                borderTone: 'ok',
                pills: [
                    { cls: 'ok', iconKey: 'sun', text: `Clean Grid: ${au.cleanGridPct}%` },
                    { cls: au.superCoInvestUnlocked ? 'ok' : '', iconKey: 'coin', text: `Super Co-Invest: ${au.superCoInvestUnlocked ? 'Signed ✓' : 'Available'}` },
                    { cls: au.scope2MandatePassed ? 'ok' : '', iconKey: 'shield', text: `Scope 2 Mandate: ${au.scope2MandatePassed ? 'Enacted ✓' : 'Draft Bill'}` },
                ],
                ctaLabel: !au.scope2MandatePassed ? 'Open Scope 2 Mandate' : !au.superCoInvestUnlocked ? 'Open Super Co-Invest' : undefined,
                ctaAction: () => {
                    activePolicyModal = !au.scope2MandatePassed ? 'scope2_mandate' : 'super_co_invest';
                    renderModal();
                },
            },
            {
                id: 'modi',
                chip: 'IN · Modi',
                portraitKey: 'leader_modi',
                name: 'Narendra Modi',
                role: 'Prime Minister of India · New Delhi',
                eyebrow: 'INDO-PACIFIC QUAD · SUBSEA CABLES & OPEN WEIGHTS',
                headline: '“Build the Third Corridor Across the Indian Ocean.”',
                quote: '“Neither India nor Australia wants a bipolar AI world. Link Perth to Chennai with sovereign subsea fibre, co-train open-weight public models under the Quad Tech pact, and pool our engineering talent.”',
                borderTone: 'cyan',
                pills: [
                    { cls: quadDone ? 'ok' : 'cyan', iconKey: 'pillar', text: `Quad Tech Pact: ${quadDone ? 'Renegotiated ✓' : 'Open'}` },
                    { cls: au.supplyLinks.subsea > 0 ? 'ok' : '', iconKey: 'bolt', text: `Subsea Links: ${au.supplyLinks.subsea}` },
                    { cls: '', iconKey: 'book', text: `Open Research: ${au.supplyLinks.research}` },
                ],
                ctaLabel: canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    activePolicyModal = null;
                    activeTab = 'deals';
                    drawerOpen = true;
                    render();
                },
            },
            {
                id: 'starmer',
                chip: 'UK · Starmer',
                portraitKey: 'leader_starmer',
                name: 'Keir Starmer',
                role: 'Prime Minister of the United Kingdom · London',
                eyebrow: 'WHITEHALL DESK · AUKUS PILLAR 2 & AI SAFETY',
                headline: '“Sovereign Safety Testing, Not Rubber Stamps.”',
                quote: '“AUKUS Pillar 2 and Five Eyes AI shouldn’t mean surrendering domestic compute sovereignty to Silicon Valley. Align Canberra’s Provenance Act with London’s AI Security Institute and keep sovereign keys onshore.”',
                borderTone: 'cyan',
                pills: [
                    { cls: aukusDone ? 'ok' : '', iconKey: 'shield', text: `AUKUS Pillar 2: ${aukusDone ? 'Renegotiated ✓' : 'US-Led'}` },
                    { cls: fiveEyesDone ? 'ok' : '', iconKey: 'scale', text: `Five Eyes AI: ${fiveEyesDone ? 'Aligned ✓' : 'Unreformed'}` },
                    { cls: au.consentIntegrity >= 80 ? 'ok' : 'bad', iconKey: 'book', text: `AU Consent: ${au.consentIntegrity}%` },
                ],
                ctaLabel: canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    activePolicyModal = null;
                    activeTab = 'deals';
                    drawerOpen = true;
                    render();
                },
            },
            {
                id: 'eu',
                chip: 'EU · von der Leyen',
                portraitKey: 'leader_eu',
                name: 'Ursula von der Leyen',
                role: 'President of the European Commission · Brussels',
                eyebrow: 'BRUSSELS BERLAYMONT · ASML LITHOGRAPHY & AI ACT',
                headline: '“Clean Power, Audited Models, European Lithography.”',
                quote: '“Europe holds the EUV lithography choke point in Veldhoven and the world’s strongest AI provenance law. Partner with us on audited datasets and green minerals — we don’t demand CLOUD Act backdoors.”',
                borderTone: 'cyan',
                pills: [
                    { cls: au.supplyLinks.equipment > 0 ? 'ok' : '', iconKey: 'factory', text: `EUV Equipment: ${au.supplyLinks.equipment}` },
                    { cls: au.provenanceActPassed ? 'ok' : '', iconKey: 'scale', text: `Provenance Act: ${au.provenanceActPassed ? 'Passed ✓' : 'Pending'}` },
                    { cls: '', iconKey: 'sun', text: `AU Clean Grid: ${au.cleanGridPct}%` },
                ],
                ctaLabel: canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    activePolicyModal = null;
                    activeTab = 'deals';
                    drawerOpen = true;
                    render();
                },
            },
            {
                id: 'putin',
                chip: 'RU · Putin',
                portraitKey: 'leader_putin',
                name: 'Vladimir Putin',
                role: 'President of Russia · Moscow',
                eyebrow: 'KREMLIN WATCH · ARCTIC ENERGY & CYBER DISRUPTION',
                headline: '“Sanctions Built Parallel Compute. Watch Your Cables.”',
                quote: '“When Washington weaponised chips and SWIFT, we built sovereign gas-fired clusters and shadow routes. Subsea cables across the Indo-Pacific are fragile — any nation renting foreign clouds is one cut away from dark.”',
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
                quote: '“We don’t have a continent of solar or lithium, yet we built chip design labs that every hyperscaler depends on. If Australia wants real sovereignty, stop buying turnkey racks and start owning custom silicon IP.”',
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
                quote: '“Canada and Australia face the exact same trap: vast clean energy, deep pension pools, and US hyperscalers trying to monopolise our grids. Co-invest Quebec hydro with Pilbara solar and keep our compute sovereign.”',
                borderTone: 'ok',
                pills: [
                    { cls: au.superCoInvestUnlocked ? 'ok' : '', iconKey: 'coin', text: `AU Super Co-Invest: ${au.superCoInvestUnlocked ? 'Signed ✓' : 'Open'}` },
                    { cls: 'ok', iconKey: 'sun', text: `AU Clean Grid: ${au.cleanGridPct}%` },
                    { cls: '', iconKey: 'pillar', text: 'CPTPP + Five Eyes Partner' },
                ],
                ctaLabel: !au.superCoInvestUnlocked ? 'Open Super Co-Invest' : canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    if (!au.superCoInvestUnlocked) {
                        activePolicyModal = 'super_co_invest';
                        renderModal();
                    }
                    else {
                        activePolicyModal = null;
                        activeTab = 'deals';
                        drawerOpen = true;
                        render();
                    }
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
                quote: '“Singapore caps data-centre power because we’re an island; Australia has gigawatts of surplus sun. Pair SunCable and our SADEA digital pact so ASEAN runs on Australian clean-firmed sovereign clusters.”',
                borderTone: 'cyan',
                pills: [
                    { cls: au.treatiesRenegotiated.includes('sadea_sg') ? 'ok' : 'cyan', iconKey: 'pillar', text: `SADEA Pact: ${au.treatiesRenegotiated.includes('sadea_sg') ? 'Renegotiated ✓' : 'Active'}` },
                    { cls: au.supplyLinks.subsea > 0 ? 'ok' : '', iconKey: 'bolt', text: `Subsea Links: ${au.supplyLinks.subsea}` },
                    { cls: 'ok', iconKey: 'sun', text: `AU Clean Grid: ${au.cleanGridPct}%` },
                ],
                ctaLabel: canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    activePolicyModal = null;
                    activeTab = 'deals';
                    drawerOpen = true;
                    render();
                },
            },
            {
                id: 'takaichi',
                chip: 'JP · Takaichi',
                portraitKey: 'leader_takaichi',
                name: 'Sanae Takaichi',
                role: 'Prime Minister of Japan · Tokyo',
                eyebrow: 'TOKYO KANTEI · RAPIDUS FABS & PHOTORESIST CHEMICALS',
                headline: '“Economic Security Means Trusted Silicon Allies.”',
                quote: '“Japan controls the photoresists, wafers, and specialty gases every fab needs — and we’re backing Rapidus in Hokkaido. Trade refined Australian critical minerals for co-allocated sovereign AI silicon.”',
                borderTone: 'warn',
                pills: [
                    { cls: au.treatiesRenegotiated.includes('cptpp_ch14') ? 'ok' : 'warn', iconKey: 'pillar', text: `CPTPP Ch.14: ${au.treatiesRenegotiated.includes('cptpp_ch14') ? 'Carve-Out ✓' : 'Open'}` },
                    { cls: '', iconKey: 'mineral', text: `AU Minerals: ${au.minerals}` },
                    { cls: au.supplyLinks.fabs > 0 ? 'ok' : '', iconKey: 'factory', text: `Fabs/HBM Links: ${au.supplyLinks.fabs}` },
                ],
                ctaLabel: canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    activePolicyModal = null;
                    activeTab = 'deals';
                    drawerOpen = true;
                    render();
                },
            },
            {
                id: 'lai',
                chip: 'TW · Lai',
                portraitKey: 'leader_lai',
                name: 'Lai Ching-te',
                role: 'President of Taiwan · Taipei',
                eyebrow: 'TAIPEI SILICON SHIELD · TSMC 2NM & COWOS PACKAGING',
                headline: '“Every Frontier GPU Passes Through Hsinchu.”',
                quote: '“TSMC fabricates over 90% of the world’s leading-edge AI accelerators. Give us long-term refined Australian critical minerals and resilient subsea links, and Canberra gets direct foundry allocation outside US hyperscaler queues.”',
                borderTone: 'cyan',
                pills: [
                    { cls: au.supplyLinks.fabs > 0 ? 'ok' : 'warn', iconKey: 'factory', text: `Fabs/HBM Links: ${au.supplyLinks.fabs}` },
                    { cls: au.supplyLinks.packaging > 0 ? 'ok' : '', iconKey: 'bolt', text: `CoWoS Packaging: ${au.supplyLinks.packaging}` },
                    { cls: '', iconKey: 'mineral', text: `AU Minerals: ${au.minerals}` },
                ],
                ctaLabel: canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    activePolicyModal = null;
                    activeTab = 'deals';
                    drawerOpen = true;
                    render();
                },
            },
            {
                id: 'jetten',
                chip: 'NL · Jetten',
                portraitKey: 'leader_jetten',
                name: 'Rob Jetten',
                role: 'Prime Minister of the Netherlands · The Hague',
                eyebrow: 'THE HAGUE · ASML EUV LITHOGRAPHY & GREEN TECH',
                headline: '“One Dutch Machine Prints the Entire AI Age.”',
                quote: '“ASML in Veldhoven is the sole maker of Extreme Ultraviolet lithography on Earth. Washington pressures our export licences every week — align with Europe on clean energy and open standards, and we’ll keep democratic supply chains open.”',
                borderTone: 'cyan',
                pills: [
                    { cls: au.supplyLinks.equipment > 0 ? 'ok' : 'warn', iconKey: 'factory', text: `EUV Equipment: ${au.supplyLinks.equipment}` },
                    { cls: 'ok', iconKey: 'sun', text: `AU Clean Grid: ${au.cleanGridPct}%` },
                    { cls: '', iconKey: 'pillar', text: `AU Diplomacy: ${au.diplomacy}` },
                ],
                ctaLabel: canOpenDeals ? 'Open Treaties & Deals' : undefined,
                ctaAction: () => {
                    activePolicyModal = null;
                    activeTab = 'deals';
                    drawerOpen = true;
                    render();
                },
            },
        ];
        const curLeader = roster.find((l) => l.id === activeLeader) || roster[0];
        const targetCc = activeDipCc || LEADER_TO_CC[curLeader.id] || 'us';
        const targetCountry = state.countries[targetCc];
        const isCustomNation = Boolean(activeDipCc && activeDipCc !== LEADER_TO_CC[curLeader.id]);
        const isForeign = targetCc !== 'au' && Boolean(targetCountry);
        const cArtKey = countryArtKey(targetCc);
        if (isCustomNation && cArtKey)
            ensureArt(cArtKey);
        const img = !isCustomNation ? getArt(curLeader.portraitKey) : getArt(cArtKey);
        const plateName = isCustomNation && targetCountry ? `${targetCountry.name} Trade Desk` : curLeader.name;
        const plateRole = isCustomNation && targetCountry
            ? `${targetCountry.blocs.join(' · ') || 'WTO Partner'} · Relation ${targetCountry.relation}`
            : curLeader.role;
        const modalTone = isCustomNation
            ? targetCc === 'ru'
                ? 'bad'
                : 'cyan'
            : curLeader.borderTone;
        const allForeignCountries = state.countryOrder
            .filter((cc) => cc !== 'au')
            .map((cc) => state.countries[cc])
            .sort((a, b) => a.name.localeCompare(b.name));
        let tradeAgreementsHtml = '';
        let negotiatorHtml = '';
        let activeGet = negGet;
        if (isForeign && targetCountry) {
            const profile = getCountryTradeProfile(targetCountry);
            const agPills = profile.agreements.length > 0
                ? profile.agreements
                    .map((a) => `<a class="ag-pill ${a.status === 'sanctioned' ? 'sanctioned' : a.status === 'negotiating' ? 'negotiating' : ''}" href="${esc(a.url)}" target="_blank" rel="noreferrer" title="${esc(`${a.name} (${a.year}) — ${a.sovereigntyNote}`)}">${esc(a.short)} · ${esc(a.year)} ↗</a>`)
                    .join('')
                : `<span class="ag-pill">WTO MFN Channel</span>`;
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
            }
            else {
                const gets = availableGetsForCountry(targetCountry);
                if (!gets.includes(activeGet)) {
                    activeGet = gets[0] || 'processed_revenue';
                    negGet = activeGet;
                }
                const ev = evaluateNegotiation(au, targetCountry, negGive, activeGet, negTier);
                const giveIds = [
                    'pilbara_lithium',
                    'treasury_cofund',
                    'clean_energy_quota',
                    'consented_corpus',
                ];
                const tierLabels = [
                    [1, '1× Modest'],
                    [2, '2× Strategic'],
                    [3, '3× Landmark'],
                ];
                const costParts = [];
                if (ev.mineralsCost > 0)
                    costParts.push(`-${ev.mineralsCost}M Pilbara`);
                if (ev.budgetCost > 0)
                    costParts.push(`-A$${ev.budgetCost.toFixed(1)}B`);
                if (ev.corpusCost > 0)
                    costParts.push(`-${ev.corpusCost} Corpus`);
                if (ev.diplomacyCost > 0)
                    costParts.push(`-${ev.diplomacyCost} Dip`);
                if (costParts.length === 0)
                    costParts.push('0 Dip');
                const gainParts = [];
                for (const l of ev.grantsLinks)
                    gainParts.push(`+1 ${l}`);
                if (ev.budgetGain > 0)
                    gainParts.push(`+A$${ev.budgetGain.toFixed(1)}B`);
                if (ev.tflopsGain > 0)
                    gainParts.push(`+${ev.tflopsGain.toFixed(2)} TF/W`);
                if (ev.usDepDrop > 0)
                    gainParts.push(`-${ev.usDepDrop}% US Dep`);
                if (ev.corpusGain > 0)
                    gainParts.push(`+${ev.corpusGain} Corpus`);
                if (ev.consentGain > 0)
                    gainParts.push(`+${ev.consentGain}% Consent`);
                if (ev.stabilityGain > 0)
                    gainParts.push(`+${ev.stabilityGain}% Grid`);
                if (ev.diplomacyGain > 0)
                    gainParts.push(`+${ev.diplomacyGain} Dip`);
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
                    .map((gid) => `<button type="button" class="neg-chip give${negGive === gid ? ' on' : ''}" data-neg-give="${gid}" title="${esc(NEGOTIATION_GIVES[gid].note)}">${esc(NEGOTIATION_GIVES[gid].short)}</button>`)
                    .join('')}
          </div>
          <div class="neg-row">
            <span class="neg-lbl">Volume</span>
            ${tierLabels
                    .map(([t, lbl]) => `<button type="button" class="neg-chip give${negTier === t ? ' on' : ''}" data-neg-tier="${t}">${esc(lbl)}</button>`)
                    .join('')}
          </div>
          <div class="neg-row">
            <span class="neg-lbl">In Return</span>
            ${gets
                    .map((gid) => `<button type="button" class="neg-chip${activeGet === gid ? ' on' : ''}" data-neg-get="${gid}" title="${esc(NEGOTIATION_GETS[gid].note)}">${esc(NEGOTIATION_GETS[gid].short)}</button>`)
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
            .map((l) => `<button type="button" class="roster-chip${!isCustomNation && l.id === curLeader.id ? ' on' : ''}" data-leader="${l.id}" role="tab" aria-selected="${!isCustomNation && l.id === curLeader.id}">${esc(l.chip)}</button>`)
            .join('')}
          </div>
          <select id="dip-nation-select" class="dip-nation-select" aria-label="Inspect any of 70 nations">
            <option value="">All 70 Nations ▾</option>
            ${allForeignCountries
            .map((c) => `<option value="${esc(c.cc)}"${c.cc === targetCc ? ' selected' : ''}>${esc(c.name)} (${esc(c.cc.toUpperCase())})</option>`)
            .join('')}
          </select>
        </div>
        ${isCustomNation && targetCountry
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
               </div>`}
        ${tradeAgreementsHtml}
        ${negotiatorHtml}
        <div class="btn-row envoy-actions">
          ${!isCustomNation && curLeader.ctaLabel ? `<button type="button" class="act-btn" id="btn-dip-cta">${esc(curLeader.ctaLabel)}</button>` : canOpenDeals ? `<button type="button" class="act-btn" id="btn-dip-cta">All Treaties &amp; Deals</button>` : ''}
          <button type="button" class="act-btn" id="btn-close-policy">Close</button>
        </div>
      </div>
    </div>`;
        elModal.querySelectorAll('[data-leader]').forEach((btn) => {
            btn.addEventListener('click', () => {
                activeLeader = btn.dataset.leader;
                activeDipCc = null;
                renderModal();
            });
        });
        const nationSel = document.getElementById('dip-nation-select');
        nationSel?.addEventListener('change', () => {
            const cc = nationSel.value;
            if (!cc)
                return;
            const matchLeader = Object.entries(LEADER_TO_CC).find(([, lcc]) => lcc === cc);
            if (matchLeader) {
                activeLeader = matchLeader[0];
                activeDipCc = null;
            }
            else {
                activeDipCc = cc;
            }
            renderModal();
        });
        elModal.querySelectorAll('[data-neg-give]').forEach((btn) => {
            btn.addEventListener('click', () => {
                negGive = btn.dataset.negGive;
                renderModal();
            });
        });
        elModal.querySelectorAll('[data-neg-tier]').forEach((btn) => {
            btn.addEventListener('click', () => {
                negTier = Number(btn.dataset.negTier);
                renderModal();
            });
        });
        elModal.querySelectorAll('[data-neg-get]').forEach((btn) => {
            btn.addEventListener('click', () => {
                negGet = btn.dataset.negGet;
                renderModal();
            });
        });
        document.getElementById('btn-sign-negotiation')?.addEventListener('click', () => {
            if (!targetCountry)
                return;
            const res = applyOrder(state, {
                c: 'negotiate',
                cc: targetCountry.cc,
                give: negGive,
                get: activeGet,
                tier: negTier,
            });
            if (res.ok) {
                postHost({ type: 'save', state });
                const giveShort = NEGOTIATION_GIVES[negGive].short;
                const getShort = NEGOTIATION_GETS[activeGet].short;
                spawnYieldFloat(`${targetCountry.name}: ${giveShort} → ${getShort}`);
                showToast(`Signed ${giveShort} → ${getShort} trade accord with ${targetCountry.name}!`);
                render();
            }
            else {
                showToast(res.error || 'Could not sign trade accord.');
            }
        });
        document.getElementById('btn-dip-cta')?.addEventListener('click', () => {
            if (!isCustomNation && curLeader.ctaAction) {
                curLeader.ctaAction();
            }
            else {
                activePolicyModal = null;
                activeTab = 'deals';
                drawerOpen = true;
                render();
            }
        });
        document.getElementById('btn-close-policy')?.addEventListener('click', () => {
            activePolicyModal = null;
            renderModal();
        });
        return;
    }
    if (activePolicyModal === 'haggle_treaty' && haggleSession) {
        const sess = haggleSession;
        const spec = TREATY_BY_ID[sess.treatyId];
        const sc = HAGGLE_SCENARIOS[sess.treatyId];
        const terms = computeHaggleTerms(state.au, sess);
        const proj = previewHaggleDelta(sess, state.au);
        const dealReady = !sess.blownUp && sess.compromise >= 80;
        const canSign = dealReady && terms.canAfford && state.actionsLeft > 0;
        const img = getArt(sc.portraitKey);
        const finalUsDrop = spec.usDependencyDrop + terms.bonusUsDepDrop;
        const finalBudgetGain = Math.max(0, Math.round((spec.budgetGain + terms.budgetGainDelta) * 100) / 100);
        const patCls = sess.patience >= 50 ? 'pat-ok' : sess.patience >= 25 ? 'pat-warn' : 'pat-bad';
        const shortLeader = sc.name.split(' ')[1] || sc.name;
        const partnerRows = sc.theyWant
            .map((p) => {
            const v = sess.partnerAllocs[p.id] || 0;
            const pts = v * v;
            const valCls = v < 0 ? 'neg' : v > 0 ? (p.danger === 'high' ? 'pos-danger' : 'pos') : '';
            const valTxt = v > 0 ? `+${v}` : String(v);
            const tag = p.danger === 'high'
                ? `<span class="qv-danger">⚠ Risk</span>`
                : p.danger === 'safe'
                    ? `<span class="qv-safe">Flex</span>`
                    : '';
            const giveFx = [`+${p.partnerWeight}% Comp`];
            if (p.concedeMinerals)
                giveFx.push(`-${p.concedeMinerals}M Minerals`);
            if (p.concedeBudget)
                giveFx.push(`-A$${p.concedeBudget}B Budget`);
            if (p.concedeDiplomacy)
                giveFx.push(`-${p.concedeDiplomacy} Dip`);
            if (p.concedeUsDepSpike)
                giveFx.push(`+${p.concedeUsDepSpike}% US Dep`);
            if (p.concedeConsentDrop)
                giveFx.push(`-${p.concedeConsentDrop}% Consent`);
            const pushFx = [`-${Math.round(p.pushbackAnger * 0.65)} Pat`];
            if (p.pushbackUsDepDrop)
                pushFx.push(`-${p.pushbackUsDepDrop}% US Dep`);
            if (p.pushbackConsentGain)
                pushFx.push(`+${p.pushbackConsentGain}% Consent`);
            const popPos = p.rank <= 2 ? ' below' : '';
            return `<div class="qv-row" tabindex="0">
          <div class="qv-label"><span class="qv-rank">#${p.rank}</span><span>${esc(p.short)}</span>${tag}</div>
          <div class="qv-stepper">
            <button type="button" class="qv-btn" data-qv-p="${esc(p.id)}" data-qv-d="-1" ${sess.blownUp || v <= -3 ? 'disabled' : ''} aria-label="Push back on ${esc(p.label)}">−</button>
            <span class="qv-val ${valCls}">${valTxt}</span>
            <button type="button" class="qv-btn" data-qv-p="${esc(p.id)}" data-qv-d="1" ${sess.blownUp || v >= 3 ? 'disabled' : ''} aria-label="Concede on ${esc(p.label)}">+</button>
            <span class="qv-pts">${pts}pt</span>
          </div>
          <div class="qv-pop${popPos}" role="tooltip">
            <div class="qv-pop-head"><span>#${p.rank} · ${esc(p.label)}</span>${tag}</div>
            <div class="qv-pop-body">${esc(p.dangerNote)}</div>
            <div class="qv-pop-fx">
              <span class="${p.danger === 'high' ? 'fx-risk' : 'fx-give'}"><b>+ Give (per lvl):</b> ${esc(giveFx.join(' · '))}</span>
              <span class="fx-push"><b>− Push Back (per lvl):</b> ${esc(pushFx.join(' · '))}</span>
            </div>
          </div>
        </div>`;
        })
            .join('');
        const auRows = sc.auWants
            .map((a) => {
            const v = sess.auAllocs[a.id] || 0;
            const pts = v * v;
            const boosted = sc.outsideOptions.some((o) => sess.usedOutsideOptions.includes(o.id) && o.boostsAuAskId === a.id);
            const gainFx = [];
            if (a.rewardUsDepDrop)
                gainFx.push(`-${a.rewardUsDepDrop}% US Dep`);
            if (a.rewardBudgetGain)
                gainFx.push(`+A$${a.rewardBudgetGain}B Budget`);
            if (a.rewardConsentGain)
                gainFx.push(`+${a.rewardConsentGain}% Consent`);
            if (a.rewardTflopsGain)
                gainFx.push(`+${a.rewardTflopsGain} TF/W`);
            if (a.rewardCorpusGain)
                gainFx.push(`+${a.rewardCorpusGain} Corpus`);
            const effResist = boosted ? Math.ceil(a.partnerResistance * 0.5) : a.partnerResistance;
            const popPos = a.rank <= 2 ? ' below right' : ' right';
            return `<div class="qv-row" tabindex="0">
          <div class="qv-label"><span class="qv-rank">#${a.rank}</span><span>${esc(a.short)}</span>${boosted ? '<span class="qv-safe">Lev ✓</span>' : ''}</div>
          <div class="qv-stepper">
            <button type="button" class="qv-btn" data-qv-a="${esc(a.id)}" data-qv-d="-1" ${sess.blownUp || v <= 0 ? 'disabled' : ''} aria-label="Decrease ask for ${esc(a.label)}">−</button>
            <span class="qv-val${v > 0 ? ' ask' : ''}">${v > 0 ? `+${v}` : '0'}</span>
            <button type="button" class="qv-btn" data-qv-a="${esc(a.id)}" data-qv-d="1" ${sess.blownUp || v >= 3 ? 'disabled' : ''} aria-label="Increase ask for ${esc(a.label)}">+</button>
            <span class="qv-pts">${pts}pt</span>
          </div>
          <div class="qv-pop${popPos}" role="tooltip">
            <div class="qv-pop-head"><span>#${a.rank} · ${esc(a.label)}</span>${boosted ? '<span class="qv-safe">Leverage Active</span>' : ''}</div>
            <div class="qv-pop-body">${esc(a.note)}</div>
            <div class="qv-pop-fx">
              <span class="fx-gain"><b>AU Gain (per lvl):</b> ${esc(gainFx.join(' · '))}</span>
              <span class="fx-give"><b>${esc(shortLeader)} Resistance:</b> -${effResist}% Comp · -${a.askAnger} Pat${boosted ? ' (halved!)' : ''}</span>
            </div>
          </div>
        </div>`;
        })
            .join('');
        const batnaHtml = sc.outsideOptions
            .map((o, idx) => {
            const used = sess.usedOutsideOptions.includes(o.id);
            const risky = o.patienceHit <= -30;
            const wouldBlowUp = !used && !sess.blownUp && sess.patience + o.patienceHit <= 0;
            const boostedAsk = sc.auWants.find((a) => a.id === o.boostsAuAskId);
            const rightCls = idx === sc.outsideOptions.length - 1 && sc.outsideOptions.length > 1 ? ' right' : '';
            return `<span class="batna-wrap">
          <button type="button" class="batna-btn${risky ? ' risky' : ''}" data-batna="${esc(o.id)}" ${sess.blownUp || used ? 'disabled' : ''}>
            ${used ? '✓ ' : ''}${esc(o.short)} (+${o.compromiseBoost}% Lev · ${o.patienceHit} Pat)
          </button>
          <div class="qv-pop${rightCls}" role="tooltip">
            <div class="qv-pop-head">
              <span>${esc(o.label)}</span>
              ${used ? '<span class="qv-safe">Played ✓</span>' : risky ? '<span class="qv-danger">⚠ High Risk</span>' : '<span class="qv-safe">BATNA</span>'}
            </div>
            <div class="qv-pop-body">${esc(o.auQuote)}</div>
            <div class="qv-pop-fx">
              <span class="fx-gain"><b>Upside:</b> +${o.compromiseBoost}% Compromise${boostedAsk ? ` · Halves resistance on ${esc(boostedAsk.short)}` : ''}</span>
              <span class="${wouldBlowUp || risky ? 'fx-risk' : 'fx-give'}"><b>Risk:</b> ${o.patienceHit} ${esc(shortLeader)} Patience${wouldBlowUp ? ' — ⚠ WILL BLOW UP TALKS NOW (Status Quo Prevails!)' : ' (0% = talks collapse)'}</span>
            </div>
          </div>
        </span>`;
        })
            .join('');
        elModal.className = 'modal-layer show';
        elModal.innerHTML = `<div class="modal-card envoy-modal diplomacy-modal haggle-modal tone-${sess.blownUp ? 'bad' : dealReady ? 'ok' : sc.borderTone}">
      <div class="envoy-portrait-col">
        ${img ? `<img class="envoy-img" src="${img}" alt="${esc(sc.name)}" />` : `<div class="envoy-placeholder">${icon('pillar', 38)}</div>`}
        <div class="envoy-plate">
          <b>${esc(sc.name)}</b>
          <span>${esc(sc.role)}</span>
        </div>
      </div>
      <div class="envoy-body">
        <div class="dip-header-row">
          <div class="eyebrow">${esc(sc.eyebrow)}</div>
          <span class="counter-lever-badge${dealReady ? ' ready' : ''}">${icon(dealReady ? 'shield' : 'bolt', 11)} ${esc(shortLeader)}: ${esc(sess.activeCounterLever)}</span>
        </div>
        <h2>${esc(spec.name)}</h2>
        <div class="haggle-meters">
          <div class="haggle-meter-wrap">
            <div class="haggle-meter-head">
              <b>Compromise · ${sess.compromise}% ${dealReady ? '· DEAL READY ✓' : '(Need 80%)'}</b>
              ${!sess.blownUp && !terms.overBudget ? `<span class="haggle-proj ${proj.compDelta >= 0 ? 'pos' : 'neg'}">Next bid: ${proj.nextCompromise}% (${proj.compDelta >= 0 ? '+' : ''}${proj.compDelta}%)</span>` : ''}
            </div>
            <div class="haggle-track" role="progressbar" aria-valuenow="${sess.compromise}" aria-valuemin="0" aria-valuemax="100">
              ${!sess.blownUp && proj.nextCompromise > sess.compromise ? `<div class="haggle-ghost" style="width:${proj.nextCompromise}%"></div>` : ''}
              <div class="haggle-fill${dealReady ? ' ready' : ''}" style="width:${sess.compromise}%"></div>
              <div class="haggle-thresh" title="80% Compromise Threshold"></div>
            </div>
          </div>
          <div class="haggle-meter-wrap">
            <div class="haggle-meter-head">
              <b>${esc(shortLeader)} Patience · ${sess.patience}% ${sess.blownUp ? '· BLOWN UP!' : sess.patience <= 30 ? '· VOLATILE!' : ''}</b>
              ${!sess.blownUp && !terms.overBudget ? `<span class="haggle-proj ${proj.patDelta >= 0 ? 'pos' : 'neg'}">Next bid: ${proj.nextPatience}% (${proj.patDelta >= 0 ? '+' : ''}${proj.patDelta})</span>` : ''}
            </div>
            <div class="haggle-track" role="progressbar" aria-valuenow="${sess.patience}" aria-valuemin="0" aria-valuemax="100">
              <div class="haggle-fill ${patCls}" style="width:${sess.patience}%"></div>
            </div>
          </div>
        </div>
        <blockquote class="envoy-quote">${esc(sess.lastQuote)}</blockquote>
        <div class="neg-panel${sess.blownUp ? ' sanctioned' : ''}">
          <div class="neg-head">
            <b>${icon('scale', 12)} Quadratic Preference Table (Round ${sess.round + 1}) · Cost = n² (1 / 4 / 9 pts)</b>
            <span class="stat-pill ${terms.overBudget ? 'bad' : 'ok'}">Budget: ${terms.pointsUsed} / ${terms.pointsMax} pts</span>
          </div>
          <div class="qv-grid">
            <div class="qv-col">
              <div class="qv-col-head"><span>What ${esc(shortLeader)} Wants (1→5)</span><span>− Push · + Give</span></div>
              ${partnerRows}
            </div>
            <div class="qv-col">
              <div class="qv-col-head"><span>What Australia Wants (1→5)</span><span>Ask +1..+3</span></div>
              ${auRows}
            </div>
          </div>
          <div class="batna-row">
            <span class="neg-lbl">Outside Options</span>
            ${batnaHtml}
          </div>
          ${terms.dangerWarnings.length > 0
            ? `<div class="haggle-warn-box">${icon('shield', 11)} ${esc(terms.dangerWarnings[0])}</div>`
            : ''}
          <div class="neg-preview">
            <div class="neg-deltas">
              <span class="stat-pill warn">Cost: A$${terms.totalBudget.toFixed(1)}B · ${terms.totalMinerals}M · ${terms.totalDiplomacy} Dip</span>
              <span>→</span>
              <span class="stat-pill ${finalUsDrop >= 0 ? 'ok' : 'bad'}">Net: ${finalUsDrop >= 0 ? `-${finalUsDrop}%` : `+${Math.abs(finalUsDrop)}%`} US Dep${finalBudgetGain > 0 ? ` · +A$${finalBudgetGain.toFixed(1)}B` : ''}${terms.consentDelta !== 0 ? ` · ${terms.consentDelta > 0 ? '+' : ''}${terms.consentDelta}% Consent` : ''}${terms.tflopsDelta > 0 ? ` · +${terms.tflopsDelta.toFixed(2)} TF/W` : ''}${spec.grantsLinks.length ? ` · +${spec.grantsLinks.join('/')}` : ''}</span>
            </div>
          </div>
          ${terms.affordError ? `<div class="neg-err">${esc(terms.affordError)}</div>` : ''}
        </div>
        ${sess.history.length > 0
            ? `<div class="haggle-log">
                ${sess.history
                .map((h) => `<div class="haggle-log-item"><b>R${h.round}:</b> ${esc(h.auMove)} → <b>${esc(shortLeader)}</b>: <i>${esc(h.counterLever)}</i> <span class="${h.compDelta >= 0 ? 'pos' : 'neg'}">(${h.compDelta >= 0 ? '+' : ''}${h.compDelta}% Comp</span>, <span class="${h.patDelta >= 0 ? 'pos' : 'neg'}">${h.patDelta >= 0 ? '+' : ''}${h.patDelta} Pat)</span></div>`)
                .join('')}
              </div>`
            : ''}
        <div class="btn-row envoy-actions">
          ${sess.blownUp
            ? `<button type="button" class="act-btn" id="btn-haggle-collapse">Accept Collapse — Status Quo Prevails (1 Act, -1 Dip)</button>`
            : `<button type="button" class="${dealReady ? 'act-btn' : 'go-btn'}" id="btn-haggle-step" ${terms.overBudget ? 'disabled' : ''}>Table Bid (${proj.compDelta >= 0 ? '+' : ''}${proj.compDelta}% Comp) →</button>
                 <button type="button" class="go-btn" id="btn-haggle-sign" ${canSign ? '' : 'disabled'} title="${esc(dealReady ? terms.affordError || 'Sign the haggled treaty' : 'Reach 80% compromise first by tabling bids or using an outside option')}">
                   ${dealReady ? 'Shake Hands & Sign Treaty ✓' : `Sign Treaty (Need ${Math.max(0, 80 - sess.compromise)}% more)`}
                 </button>
                 <button type="button" class="act-btn" id="btn-haggle-walk">Walk Away</button>`}
        </div>
      </div>
    </div>`;
        elModal.querySelectorAll('[data-qv-p]').forEach((b) => b.addEventListener('click', () => {
            if (!haggleSession || haggleSession.blownUp)
                return;
            const id = b.dataset.qvP;
            const d = Number(b.dataset.qvD || 0);
            const cur = haggleSession.partnerAllocs[id] || 0;
            const next = Math.max(-3, Math.min(3, cur + d));
            haggleSession = {
                ...haggleSession,
                partnerAllocs: { ...haggleSession.partnerAllocs, [id]: next },
            };
            renderModal();
        }));
        elModal.querySelectorAll('[data-qv-a]').forEach((b) => b.addEventListener('click', () => {
            if (!haggleSession || haggleSession.blownUp)
                return;
            const id = b.dataset.qvA;
            const d = Number(b.dataset.qvD || 0);
            const cur = haggleSession.auAllocs[id] || 0;
            const next = Math.max(0, Math.min(3, cur + d));
            haggleSession = {
                ...haggleSession,
                auAllocs: { ...haggleSession.auAllocs, [id]: next },
            };
            renderModal();
        }));
        elModal.querySelectorAll('[data-batna]').forEach((b) => b.addEventListener('click', () => {
            if (!haggleSession || haggleSession.blownUp)
                return;
            const optId = b.dataset.batna;
            haggleSession = pullOutsideOption(haggleSession, optId);
            renderModal();
        }));
        document.getElementById('btn-haggle-step')?.addEventListener('click', () => {
            if (!haggleSession || haggleSession.blownUp)
                return;
            haggleSession = stepHaggle(haggleSession, state.au);
            if (haggleSession.blownUp)
                sfx.play('collapse');
            else if (haggleSession.patience <= 30)
                sfx.play('patience_low');
            else
                sfx.play('haggle_tick');
            renderModal();
        });
        document.getElementById('btn-haggle-sign')?.addEventListener('click', () => {
            if (!haggleSession || haggleSession.blownUp)
                return;
            const t = computeHaggleTerms(state.au, haggleSession);
            const res = applyOrder(state, {
                c: 'renegotiate',
                treaty: haggleSession.treatyId,
                mineralsDelta: t.mineralsDelta,
                budgetDelta: t.budgetDelta,
                budgetGainDelta: t.budgetGainDelta,
                diplomacyDelta: t.diplomacyDelta,
                bonusUsDepDrop: t.bonusUsDepDrop,
                consentDelta: t.consentDelta,
                corpusDelta: t.corpusDelta,
                tflopsDelta: t.tflopsDelta,
            });
            if (res.ok) {
                const signedShort = TREATY_BY_ID[haggleSession.treatyId].short;
                haggleSession = null;
                activePolicyModal = null;
                sfx.play('treaty');
                postHost({ type: 'save', state });
                spawnYieldFloat(`Signed: ${signedShort}`);
                showToast(`Deal struck! ${signedShort} renegotiated onto sovereign terms.`);
                render();
            }
            else {
                showToast(res.error || 'Could not sign treaty.');
            }
        });
        document.getElementById('btn-haggle-collapse')?.addEventListener('click', () => {
            if (!haggleSession)
                return;
            const res = applyOrder(state, {
                c: 'haggle_collapse',
                treaty: haggleSession.treatyId,
                reason: `${sc.name} walked out after patience hit 0%.`,
            });
            haggleSession = null;
            activePolicyModal = null;
            sfx.play('collapse');
            if (res.ok) {
                postHost({ type: 'save', state });
                showToast(`Talks collapsed with ${sc.name} — status quo prevails.`);
                render();
            }
            else {
                renderModal();
            }
        });
        document.getElementById('btn-haggle-walk')?.addEventListener('click', () => {
            haggleSession = null;
            activePolicyModal = null;
            renderModal();
        });
        return;
    }
    elModal.className = 'modal-layer';
    elModal.innerHTML = '';
}
function renderAuNodePopover() {
    if (mapMode !== 'au')
        return '';
    const { au } = state;
    if (auMapFilter === 'dcs' && selectedDcPinId) {
        const dc = AU_DC_BY_ID[selectedDcPinId];
        if (!dc)
            return '';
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
      ${spec && dc.gameDcId
            ? `<button type="button" class="act-btn full" data-pop-act="datacentre" data-id="${dc.gameDcId}" ${done || building || err ? 'disabled' : ''}>
              ${done ? 'Australian Sovereign DC Online ✓' : building ? `Under Construction (${building.roundsLeft} yr left)` : err ? esc(err) : `Commission AU Cluster · A$${spec.budgetCost}B`}
            </button>`
            : ''}
      <button type="button" class="mbtn" data-open-dc-reg="${dc.id}" style="width:100%;text-align:center;border-color:rgba(56,189,248,.4);color:#bae6fd;">
        Inspect ${dc.deals.length} Deal(s) &amp; Request Official Figures →
      </button>
    </div>`;
    }
    if (!selectedAuId)
        return '';
    const n = AU_MAP_NODES.find((x) => x.id === selectedAuId);
    if (!n)
        return '';
    const usAccepted = state.tally.offersAccepted > 0;
    if (n.energyId) {
        const spec = ENERGY_BY_ID[n.energyId];
        const done = au.energyBuilt.includes(n.energyId);
        const building = au.constructionQueue.find((q) => q.kind === 'energy' && q.id === n.energyId);
        const err = canBuildEnergy(au, n.energyId);
        const kindLabel = spec.contractKind === 'firming'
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
    const isBad = (n.kind === 'hyperscaler' && usAccepted) ||
        (n.kind === 'substation' && usAccepted) ||
        (n.kind === 'coal' && usAccepted);
    const statusPill = n.kind === 'substation'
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
function renderCablePopover() {
    if (mapMode !== 'world' || !showWorldCables || !selectedCableId)
        return '';
    const cable = AU_SUBSEA_CABLES.find((c) => c.id === selectedCableId);
    if (!cable)
        return '';
    const statusPill = cable.status === 'active'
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
function renderMissionHud() {
    const training = scenarioById(state.scenario);
    if (!training)
        return '';
    const nextStep = training.steps.find((st) => !st.done(state));
    const branchAAccepted = state.scenario === 'train_megawatts' && state.tally.offersAccepted > 0;
    return `<div class="mission-hud${branchAAccepted ? ' branch-a' : ''}">
    <div class="mh-head">
      <b>${esc(training.title)}</b>
      <span class="chip">${training.steps.filter((st) => st.done(state)).length}/${training.steps.length}</span>
    </div>
    ${branchAAccepted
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
          ${state.scenario === 'train_coalition' ? `<button type="button" class="act-btn full" id="btn-hud-open-coalition" style="margin-top:8px;">Open Coalition Room &amp; Email Partners →</button>` : ''}`}
  </div>`;
}
let mountedMapKind = null;
let mapStageReady = false;
let elSvgHost = null;
let elOverlayHost = null;
let dragState = { active: false, dragged: false, startX: 0, startY: 0, origX: 0, origY: 0, lastTs: 0 };
function ensureMapStage() {
    if (mapStageReady)
        return;
    mapStageReady = true;
    elMap.innerHTML = `
    <div id="map-svg-host"></div>
    <div class="map-vignette" aria-hidden="true"></div>
    <div id="map-overlay-host"></div>
  `;
    elSvgHost = document.getElementById('map-svg-host');
    elOverlayHost = document.getElementById('map-overlay-host');
    // Delegated click handler on the retained SVG host (never re-bound per render!)
    elSvgHost.addEventListener('click', (e) => {
        if (dragState.dragged) {
            dragState.dragged = false;
            return;
        }
        const target = e.target;
        if (!target)
            return;
        const cableEl = target.closest('.subsea-cable[data-cable-id]');
        if (cableEl?.dataset.cableId) {
            e.stopPropagation();
            sfx.play('select');
            selectedCableId = selectedCableId === cableEl.dataset.cableId ? null : cableEl.dataset.cableId;
            renderMap();
            return;
        }
        const dcPin = target.closest('.au-node[data-dc-pin]');
        if (dcPin?.dataset.dcPin) {
            sfx.play('select');
            selectedDcPinId = dcPin.dataset.dcPin;
            renderMap();
            return;
        }
        const auNode = target.closest('.au-node[data-au-id]');
        if (auNode?.dataset.auId) {
            sfx.play('select');
            selectedAuId = auNode.dataset.auId;
            renderMap();
            return;
        }
        const mapNode = target.closest('.map-node, .map-poly');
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
    elSvgHost.addEventListener('wheel', (e) => {
        const svgEl = document.getElementById('board-svg');
        if (!svgEl)
            return;
        e.preventDefault();
        const rect = svgEl.getBoundingClientRect();
        const fx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        const fy = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
        const factor = e.deltaY < 0 ? 1 / 1.2 : 1.2;
        if (mapMode === 'au') {
            zoomAuBy(factor, fx, fy);
        }
        else {
            worldCam.zoomAt(factor, fx, fy);
        }
    }, { passive: false });
    // Inertial drag pan with release throw
    elSvgHost.addEventListener('pointerdown', (e) => {
        if (e.target?.closest?.('.au-node, .map-node, .subsea-cable'))
            return;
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
        if (!dragState.active)
            return;
        const svgEl = document.getElementById('board-svg');
        if (!svgEl)
            return;
        const dxPx = e.clientX - dragState.startX;
        const dyPx = e.clientY - dragState.startY;
        if (!dragState.dragged && Math.hypot(dxPx, dyPx) < 4)
            return;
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
function renderWorldTurnCard() {
    if (!worldTurnBeat)
        return '';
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
        }
        else {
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
    if (!elOverlayHost)
        return;
    elOverlayHost.innerHTML = `
    ${renderMissionHud()}
    <div class="top-right-cluster">
      <div class="map-tools">
        <button type="button" class="mbtn${mapMode === 'au' ? ' on' : ''}" id="mode-au">AU Grid</button>
        <button type="button" class="mbtn${mapMode === 'world' ? ' on' : ''}" id="mode-world">World</button>
        <span class="msep"></span>
        ${mapMode === 'au'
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
        : `<button type="button" class="mbtn${showWorldCables ? ' on' : ''}" id="toggle-world-cables" title="Show international submarine cables linking Australia to the world">AU Cables (${AU_SUBSEA_CABLES.length})</button>`}
        <button type="button" class="mbtn" id="z-in" title="Zoom in">+</button>
        <button type="button" class="mbtn" id="z-out" title="Zoom out">−</button>
        <button type="button" class="mbtn" id="z-rst" title="Reset view">↺</button>
        <span class="msep"></span>
        <button type="button" class="mbtn" id="open-leaders-bar" title="World Leaders Diplomacy Roster">${icon('pillar', 12)} Leaders</button>
        <button type="button" class="mbtn deck-btn${drawerOpen ? ' on' : ''}" id="toggle-deck">${icon('deck', 12)} ${drawerOpen ? 'Hide' : 'Deck'}</button>
      </div>
      ${edithUrl
        ? `<button type="button" class="edith-medallion" id="btn-edith-leader" title="Edith Cowan · Open Dispatches & Treasury"><img src="${edithUrl}" alt="Edith Cowan" /></button>`
        : ''}
    </div>
    ${mapMode === 'au' ? renderAuNodePopover() : renderCablePopover()}
    ${renderWorldTurnCard()}
    <div class="civ-turn-wrap">
      ${undoable
        ? `<button type="button" class="undo-btn" id="btn-undo-order" title="Undo last order this round (Cmd/Ctrl+Z): ${esc(describeOrderShort(undoable.order))}">↶ Undo</button>`
        : ''}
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
    ${mapMode === 'au'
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
            : ''}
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
        const val = e.target.value || 'all';
        animateAuZoom(val);
    });
    elOverlayHost.querySelectorAll('[data-rewind]').forEach((btn) => {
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
        if (!showWorldCables)
            selectedCableId = null;
        renderMap();
    });
    elOverlayHost.querySelectorAll('[data-open-dc-reg]').forEach((btn) => {
        btn.addEventListener('click', () => {
            if (btn.dataset.openDcReg) {
                sfx.play('select');
                activeRegistryDcId = btn.dataset.openDcReg;
                activePolicyModal = 'dc_registry';
                renderModal();
            }
        });
    });
    elOverlayHost.querySelectorAll('[data-pop-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const act = btn.dataset.popAct;
            const id = btn.dataset.id;
            if (!act || !id)
                return;
            const res = act === 'energy'
                ? applyOrder(state, { c: 'energy', project: id })
                : applyOrder(state, { c: 'datacentre', dc: id });
            if (!res.ok) {
                showToast(res.error || 'Cannot build yet.');
            }
            else {
                sfx.play(act === 'energy' ? 'energy' : 'datacentre');
                const label = act === 'energy'
                    ? `+${ENERGY_BY_ID[id].cleanGw.toFixed(2)} GW Clean PPA`
                    : `+${DC_BY_ID[id].sovereignGw.toFixed(2)} GW AU Compute`;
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
        if (mapMode === 'au')
            zoomAuBy(1 / 1.4);
        else
            worldCam.zoomAt(1 / 1.35);
    });
    document.getElementById('z-out')?.addEventListener('click', () => {
        sfx.play('select');
        if (mapMode === 'au')
            zoomAuBy(1.4);
        else
            worldCam.zoomAt(1.35);
    });
    document.getElementById('z-rst')?.addEventListener('click', () => {
        sfx.play('select');
        if (mapMode === 'au')
            animateAuZoom('all');
        else
            worldCam.flyTo({ x: 0, y: 0, w: MAP_W, h: MAP_H }, 0.42);
    });
}
function renderHud() {
    if (selectedCc)
        ensureArt(countryArtKey(selectedCc));
    elHud.classList.toggle('closed', !drawerOpen);
    elMap.classList.toggle('with-drawer', drawerOpen);
    elHud.innerHTML = renderCanberraHud(state, activeTab, selectedCc, getArt('edith'), edithBadge, artBank);
    elHud.querySelectorAll('.hud-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
            sfx.play('tab');
            activeTab = btn.dataset.tab || 'deals';
            renderHud();
        });
    });
    elHud.querySelectorAll('[data-policy-modal]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.policyModal;
            if (id) {
                sfx.play('select');
                activePolicyModal = id;
                renderModal();
            }
        });
    });
    elHud.querySelectorAll('[data-dc-registry]').forEach((btn) => {
        btn.addEventListener('click', () => {
            if (btn.dataset.dcRegistry) {
                sfx.play('select');
                activeRegistryDcId = btn.dataset.dcRegistry;
                activePolicyModal = 'dc_registry';
                renderModal();
            }
        });
    });
    elHud.querySelectorAll('[data-open-trade]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const cc = btn.dataset.openTrade;
            if (cc) {
                sfx.play('select');
                ensureArt(countryArtKey(cc));
                const matchLeader = Object.entries(LEADER_TO_CC).find(([, lcc]) => lcc === cc);
                if (matchLeader) {
                    activeLeader = matchLeader[0];
                    activeDipCc = null;
                }
                else {
                    activeDipCc = cc;
                }
                activePolicyModal = 'diplomacy_roster';
                renderModal();
            }
        });
    });
    elHud.querySelectorAll('[data-rewind]').forEach((btn) => {
        btn.addEventListener('click', () => {
            postHost({ type: 'restart' });
        });
    });
    elHud.querySelectorAll('[data-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const act = btn.dataset.act;
            let res = { ok: false, error: 'Unknown action.' };
            if (act === 'deal' && btn.dataset.cc && btn.dataset.deal) {
                res = applyOrder(state, { c: 'deal', cc: btn.dataset.cc, deal: btn.dataset.deal });
                if (res.ok)
                    sfx.play('deal');
            }
            else if (act === 'renegotiate' && btn.dataset.id) {
                sfx.play('select');
                haggleSession = createHaggleSession(btn.dataset.id, state.au);
                activePolicyModal = 'haggle_treaty';
                syncMusicMood();
                renderModal();
                return;
            }
            else if (act === 'energy' && btn.dataset.id) {
                res = applyOrder(state, { c: 'energy', project: btn.dataset.id });
                if (res.ok)
                    sfx.play('energy');
            }
            else if (act === 'datacentre' && btn.dataset.id) {
                res = applyOrder(state, { c: 'datacentre', dc: btn.dataset.id });
                if (res.ok)
                    sfx.play('datacentre');
            }
            else if (act === 'model' && btn.dataset.id) {
                const rungId = btn.dataset.id;
                res = applyOrder(state, { c: 'model', rung: rungId });
                if (res.ok) {
                    sfx.play('model');
                    milestoneRung = rungId;
                }
            }
            else if (act === 'governance' && btn.dataset.id) {
                res = applyOrder(state, {
                    c: 'governance',
                    policy: btn.dataset.id,
                });
                if (res.ok)
                    sfx.play('policy');
            }
            if (!res.ok) {
                showToast(res.error || 'Action not available.');
            }
            else {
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
        if (ev && !worldTurnBeat)
            showYearBanner(`${ev.date} · ${ev.title}`, ev.note);
    }
    if (state.outcome && !reportedEnd) {
        sfx.play(state.outcome.result === 'win' ? 'victory' : 'defeat');
    }
    checkAndReportOutcome();
}
let edithTimeout = 0;
function applyEdithWithTheatre(chosen) {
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
    const deltas = [];
    const dDep = state.au.usDependency - before.usDependency;
    const dStab = state.au.gridStability - before.gridStability;
    const dCons = state.au.consentIntegrity - before.consentIntegrity;
    const dBud = Number((state.au.budgetB - before.budgetB).toFixed(1));
    const dGw = Number((state.au.sovereignGw - before.sovereignGw).toFixed(2));
    if (dBud > 0)
        deltas.push({ label: `+A$${dBud.toFixed(1)}B Treasury`, cls: 'ok' });
    if (dGw > 0)
        deltas.push({ label: `+${dGw.toFixed(2)} GW Online`, cls: 'cyan' });
    if (dDep !== 0)
        deltas.push({ label: `${dDep > 0 ? '+' : ''}${dDep}% US Dep`, cls: dDep > 0 ? 'bad' : 'ok' });
    if (dStab !== 0)
        deltas.push({ label: `${dStab > 0 ? '+' : ''}${dStab}% Grid`, cls: dStab < 0 ? 'bad' : 'ok' });
    if (dCons !== 0)
        deltas.push({ label: `${dCons > 0 ? '+' : ''}${dCons}% Consent`, cls: dCons < 0 ? 'bad' : 'ok' });
    const counterTab = chosen.kind === 'copyright_lobby'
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
        if (!state.awaitingEdith)
            return;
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
    const d = e.data;
    if (!d || !d.masaqRiskHost)
        return;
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
    }
    else if (d.type === 'sound_pack' && d.sounds) {
        sfx.ingestSoundPack(d.sounds);
    }
    else if (d.type === 'edith_move' && state.awaitingEdith) {
        window.clearTimeout(edithTimeout);
        const chosen = state.pendingPressures.find((o) => o.letter === d.letter) || pickEdithDoctrineMove(state).option;
        if (d.source)
            edithBadge = d.source;
        applyEdithWithTheatre({
            letter: chosen.letter,
            kind: chosen.kind,
            targetCc: chosen.targetCc,
            title: chosen.title,
            dispatch: d.dispatch || chosen.dispatch,
        });
    }
    else if (d.type === 'open_intro') {
        introStep = 0;
        introOpen = true;
        renderModal();
    }
    else if (d.type === 'quit') {
        if (!reportedEnd) {
            reportedEnd = true;
            postHost({ type: 'quit_play', play: makePlayRecord(state, !boot.savedState, edithBadge) });
        }
    }
});
window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (introOpen) {
        if (e.key === 'Escape') {
            e.preventDefault();
            closeIntro();
        }
        else if (e.key === 'ArrowRight') {
            e.preventDefault();
            if (introStep < INTRO_STEPS.length - 1) {
                introStep += 1;
                renderModal();
            }
            else {
                closeIntro();
            }
        }
        else if (e.key === 'ArrowLeft') {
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
function tickFrame(now) {
    const dt = Math.min(0.1, (now - lastTs) / 1000);
    lastTs = now;
    const cam = mapMode === 'au' ? auCam : worldCam;
    if (cam.step(dt)) {
        const svgEl = document.getElementById('board-svg');
        if (svgEl)
            svgEl.setAttribute('viewBox', formatViewBox(cam.current));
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
            if (f.zoom)
                cam.zoomAt(1 - f.zoom * dt * 0.9);
            if (f.panX || f.panY) {
                cam.dragTo(cam.current.x + f.panX * (cam.current.w / MAP_W), cam.current.y + f.panY * (cam.current.h / MAP_H), dt);
            }
        }
        if (f.resetView) {
            if (mapMode === 'au')
                animateAuZoom('all');
            else
                worldCam.flyTo({ x: 0, y: 0, w: MAP_W, h: MAP_H }, 0.42);
        }
        if (f.endRound && !state.awaitingEdith && !state.outcome && !state.pendingOffer && !introOpen) {
            const res = applyOrder(state, { c: 'end_round' });
            if (res.ok) {
                sfx.play('end_turn');
                render();
                if (state.awaitingEdith && !state.outcome)
                    requestEdithTurn();
            }
        }
    }
    window.requestAnimationFrame(tickFrame);
}
render();
postHost({ type: 'ready' });
window.requestAnimationFrame(tickFrame);
