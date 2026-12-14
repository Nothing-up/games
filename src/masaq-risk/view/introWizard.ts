/**
 * 4-step new-player onboarding wizard modal for Masaq's Reach — Sovereign Australia.
 * Steps:
 *   1. Gigawatts (GW) & Sovereign Compute
 *   2. Clean Energy, PPAs & Energy-Gating
 *   3. US Dependency & Why 85% Foreign Cloud Is Dangerous
 *   4. Game Money (Deployable Capital) & Where It Comes From
 */
import { AUS_TREASURY } from '../sim/step.ts';
import type { ScenarioId } from '../sim/types.ts';
import { icon, type IconName } from './icons.ts';

export interface IntroStatPill {
  icon: IconName;
  text: string;
  tone?: 'ok' | 'bad' | 'cyan' | '';
}

export interface IntroBullet {
  label: string;
  text: string;
}

export interface IntroStepSpec {
  id: 'gw' | 'clean_energy' | 'us_dependency' | 'money';
  shortLabel: string;
  eyebrow: string;
  title: string;
  portraitKind: 'edith' | 'policy_scope2' | 'aws' | 'policy_super';
  portraitCaption: string;
  portraitSub: string;
  accent: 'brass' | 'ok' | 'bad' | 'cyan';
  lead: string;
  bullets: IntroBullet[];
  pills: IntroStatPill[];
  tip: string;
}

export const INTRO_STEPS: IntroStepSpec[] = [
  {
    id: 'gw',
    shortLabel: '1. GW & FLOPs',
    eyebrow: 'STEP 1 OF 4 · POWER & COMPUTE',
    title: 'Gigawatts (GW) & FLOPs per Watt',
    portraitKind: 'edith',
    portraitCaption: 'Edith Cowan',
    portraitSub: 'Briefing · Sovereign Compute',
    accent: 'cyan',
    lead: 'A gigawatt (GW) is 1,000 megawatts — enough electricity for ~750,000 Australian homes. FLOPs measure the actual AI math your chips do, and FLOPs per watt (efficiency) tells you how much AI you get from every gigawatt.',
    bullets: [
      {
        label: 'Why GW is the hard ceiling',
        text: 'Better chips and smaller, sharper models squeeze far more FLOPs out of every watt — but you still cannot run a single GPU without real megawatts and clean substation headroom.',
      },
      {
        label: 'Where Australia starts',
        text: 'We have ~1.60 GW of data centres on Australian soil, but almost all of it is foreign-owned. Truly Australian-owned sovereign compute (like NCI Canberra & Pawsey) starts at just 0.05 GW.',
      },
      {
        label: 'How you win',
        text: 'Build Australian-owned clusters (NCI, Pawsey, NEXTDC, CDC) to reach 0.40 GW in Training 1 (1.00 GW in Full Campaign), then run right-sized onshore models that don’t waste FLOPs.',
      },
    ],
    pills: [
      { icon: 'bolt', text: '1 GW = 1,000 MW (≈ 750k homes)', tone: 'cyan' },
      { icon: 'shield', text: 'GW = Ceiling · FLOPs/W = Efficiency', tone: '' },
      { icon: 'check', text: 'Goal: 0.40 GW (T1) · 1.00 GW (Campaign)', tone: 'ok' },
    ],
    tip: 'Australia doesn’t need to match US hyperscalers GW-for-GW: pairing modest sovereign GW with high FLOPs-per-watt chips and right-sized models gives us real autonomy.',
  },
  {
    id: 'clean_energy',
    shortLabel: '2. Clean Energy',
    eyebrow: 'STEP 2 OF 4 · CLEAN GRID & ADDITIONALITY',
    title: 'Clean Energy: Megawatts Before Racks',
    portraitKind: 'policy_scope2',
    portraitCaption: 'Clean-Grid Mandate',
    portraitSub: 'Solar · Wind · Big Batteries · Hydro',
    accent: 'ok',
    lead: 'Australia’s grid starts at 38% clean electricity (solar, wind, hydro) and 43% coal. Plugging giant AI data centres into a coal-heavy grid congests substations and forces coal plants like Eraring to stay open longer.',
    bullets: [
      {
        label: 'Energy-gated building',
        text: 'Every sovereign data centre requires free, firm clean GW online first. You cannot commission new Australian racks unless you have enough unallocated clean power to back them.',
      },
      {
        label: 'Clean PPAs & firming',
        text: 'Sign Power Purchase Agreements (PPAs) for new solar, wind, batteries, and pumped hydro. They take 1–2 years to build and retire coal as they come online.',
      },
      {
        label: 'Funded pipeline & Scope 2 law',
        text: 'Already-funded projects (Waratah Super Battery, Melbourne REH, Eraring BESS, Snowy 2.0) arrive on schedule. Pass the Scope 2 Mandate so big data centres must bring their own new clean power.',
      },
    ],
    pills: [
      { icon: 'sun', text: 'Starts 38% Clean vs 43% Coal', tone: '' },
      { icon: 'bolt', text: 'Free Clean GW must be ≥ 0', tone: 'cyan' },
      { icon: 'check', text: 'Goal: 70%+ (T1) · 75%+ Clean (Campaign)', tone: 'ok' },
    ],
    tip: 'Order your Clean PPAs early! Because real power projects take 1–2 years to build, starting them on Turn 1 unlocks your data centres on time.',
  },
  {
    id: 'us_dependency',
    shortLabel: '3. US Dependency',
    eyebrow: 'STEP 3 OF 4 · DIGITAL SOVEREIGNTY',
    title: 'US Dependency: Why 85% Foreign Cloud Is Risky',
    portraitKind: 'aws',
    portraitCaption: 'Hyperscaler Envoys',
    portraitSub: 'AWS · Azure · Google Cloud · Frontier APIs',
    accent: 'bad',
    lead: 'Roughly 85% of Australia’s commercial cloud and AI workloads run on US hyperscalers and rented US APIs. Foreign envoys will pitch "free" fast-track data centres — but accepting them is a poisoned chalice.',
    bullets: [
      {
        label: 'Foreign law over local data',
        text: 'Under the US CLOUD Act and export controls, even servers sitting in Western Sydney remain under US legal jurisdiction — meaning pricing, access, and rules are set offshore.',
      },
      {
        label: 'Grid hijacking',
        text: 'Foreign fast-track deals drain Australia’s limited clean substation headroom (like Kemps Creek & Sydenham), crowding out local operators and extending coal plants.',
      },
      {
        label: 'Digital Vassalage (instant loss)',
        text: 'If US Dependency ever hits 100%, Australia loses autonomy and the campaign ends immediately. Decline trap offers, enact the Scope 2 Mandate, and build onshore capacity to drive it down.',
      },
    ],
    pills: [
      { icon: 'cloud', text: 'Starts at 85% US Dependency', tone: 'bad' },
      { icon: 'shield', text: 'Goal: ≤ 50% (T1) · ≤ 20% (Campaign)', tone: 'ok' },
      { icon: 'factory', text: '100% US Dep = Instant Loss', tone: 'bad' },
    ],
    tip: 'When a foreign envoy offers "zero upfront cost" megawatts, read the red pills carefully — declining the trap protects your grid and cuts dependency.',
  },
  {
    id: 'money',
    shortLabel: '4. The Money',
    eyebrow: 'STEP 4 OF 4 · AUSTRALIAN TREASURY & SUPER',
    title: 'Your Budget: Where the Billions Come From',
    portraitKind: 'policy_super',
    portraitCaption: 'Treasury & Super Pool',
    portraitSub: `A$${AUS_TREASURY.superPoolTrillion}T Super · NRF · FMIA · CEFC`,
    accent: 'brass',
    lead: `The Commonwealth collects ~A$${AUS_TREASURY.annualReceiptsB}B/year in tax, but ~95% is already committed to Medicare, NDIS, defence, pensions, and schools. You play with Australia’s real Deployable Sovereign Capital envelope.`,
    bullets: [
      {
        label: 'Opening public seed',
        text: `Training 1 opens with A$5.0B uncommitted public seed (Full Campaign opens with A$${AUS_TREASURY.openingDeployableB.toFixed(1)}B) drawn from the National Reconstruction Fund (A$${AUS_TREASURY.nrfEnvelopeB}B), Rewiring the Nation (A$${AUS_TREASURY.rewiringNationB}B), and CEFC.`,
      },
      {
        label: 'Ongoing roundly inflows',
        text: `Each round brings +A$${AUS_TREASURY.roundlyAppropriationB.toFixed(1)}B from Future Made in Australia (A$${AUS_TREASURY.fmiaTenYearB}B/10yr) appropriations, plus extra returns as onshore models deploy and treaties are renegotiated.`,
      },
      {
        label: 'Superannuation Co-Investment (+A$7.0B)',
        text: `Australia holds A$${AUS_TREASURY.superPoolTrillion}T in superannuation (CSC, AustralianSuper, IFM, HESTA). Spend 1 Diplomacy in the Clean Grid tab to sign the Co-Investment Charter and unlock +A$7.0B — just 0.17% of the super pool.`,
      },
    ],
    pills: [
      { icon: 'coin', text: 'A$5.0B Seed (T1) · A$15.0B (Campaign)', tone: '' },
      { icon: 'coin', text: '+A$2.2B/round FMIA Inflow', tone: 'cyan' },
      { icon: 'shield', text: '+A$7.0B Super Co-Invest Unlock', tone: 'ok' },
    ],
    tip: 'Unlock Superannuation Co-Investment early in the Clean Grid tab — that +A$7.0B gives you the headroom to fund both Clean PPAs and Australian data centres.',
  },
];

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
}

export function renderIntroWizard(
  stepIndex: number,
  portraits: { edith?: string; envoys?: Record<string, string> },
  scenario: ScenarioId,
): string {
  const idx = Math.max(0, Math.min(INTRO_STEPS.length - 1, stepIndex));
  const step = INTRO_STEPS[idx];
  const isFirst = idx === 0;
  const isLast = idx === INTRO_STEPS.length - 1;

  const imgUrl =
    step.portraitKind === 'edith'
      ? portraits.edith || ''
      : portraits.envoys?.[step.portraitKind] || portraits.edith || '';

  const fallbackIcon: IconName =
    step.id === 'gw' ? 'bolt' : step.id === 'clean_energy' ? 'sun' : step.id === 'us_dependency' ? 'cloud' : 'coin';

  const stepperHtml = `<div class="intro-stepper" role="tablist" aria-label="Tutorial steps">
    ${INTRO_STEPS.map((s, i) => {
      const cls = i === idx ? 'on' : i < idx ? 'done' : '';
      return `<button type="button" class="intro-step-pill ${cls}" data-intro-step="${i}" role="tab" aria-selected="${i === idx}">
        <span class="isp-num">${i < idx ? '✓' : i + 1}</span>
        <span class="isp-lbl">${esc(s.shortLabel.replace(/^\d+\.\s*/, ''))}</span>
      </button>`;
    }).join('')}
  </div>`;

  const startLabel = scenario === 'campaign' ? 'Start Campaign →' : 'Start Playing →';

  return `<div class="modal-card envoy-modal intro-modal accent-${step.accent}" role="dialog" aria-modal="true" aria-labelledby="intro-title">
    <div class="envoy-portrait-col">
      ${imgUrl ? `<img class="envoy-img" src="${imgUrl}" alt="${esc(step.portraitCaption)}" />` : `<div class="envoy-placeholder">${icon(fallbackIcon, 42)}</div>`}
      <div class="envoy-plate">
        <b>${esc(step.portraitCaption)}</b>
        <span>${esc(step.portraitSub)}</span>
      </div>
    </div>
    <div class="envoy-body intro-body">
      ${stepperHtml}
      <div class="eyebrow">${esc(step.eyebrow)}</div>
      <h2 id="intro-title">${esc(step.title)}</h2>
      <p class="intro-lead">${esc(step.lead)}</p>
      <ul class="intro-points">
        ${step.bullets
          .map((b) => `<li><b>${esc(b.label)}:</b> ${esc(b.text)}</li>`)
          .join('')}
      </ul>
      <div class="pill-row envoy-pills">
        ${step.pills
          .map((p) => `<span class="stat-pill${p.tone ? ` ${p.tone}` : ''}">${icon(p.icon, 11)} ${esc(p.text)}</span>`)
          .join('')}
      </div>
      <div class="intro-tip">${icon('info', 12)} <span>${esc(step.tip)}</span></div>
      <div class="intro-footer">
        <button type="button" class="mbtn intro-skip" id="btn-intro-skip">Skip Intro</button>
        <div class="intro-nav">
          ${!isFirst ? `<button type="button" class="act-btn" id="btn-intro-prev">← Back</button>` : ''}
          <button type="button" class="go-btn" id="btn-intro-next">${isLast ? startLabel : 'Next →'}</button>
        </div>
      </div>
    </div>
  </div>`;
}
