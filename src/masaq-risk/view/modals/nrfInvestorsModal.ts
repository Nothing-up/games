/**
 * Open NRF Co-Investor Network & Ends of Inventions Startup Outreach modal.
 * Extracted from view/client.ts to keep modal rendering modular.
 */
import {
  buildInvestorMailto,
  buildNrfInvestorIssueUrl,
  buildStartupInvestorPitch,
  NRF_CO_INVESTORS,
  NRF_INVESTOR_BY_ID,
  REACH_INVESTORS_URL,
  type InvestorKind,
  type StartupPitchInput,
} from '../../sim/nrfInvestors.ts';
import { esc } from './html.ts';

export interface NrfInvestorsModalState {
  activeInvestorId: string;
  filter: 'all' | InvestorKind;
  pitch: StartupPitchInput;
}

export interface NrfInvestorsModalCtx {
  elModal: HTMLElement;
  ui: NrfInvestorsModalState;
  openGovFunding: () => void;
  closeModal: () => void;
  copyPolicyText: (text: string, toastMsg: string) => void;
  renderModal: () => void;
}

const KIND_LABELS: Record<InvestorKind, string> = {
  vc_deep_tech: 'Deep Tech VC',
  super_fund: 'Industry Super Fund',
  sovereign_state: 'Sovereign / State Fund',
  growth_strategic: 'Growth & Strategic',
};

const FILTER_TABS: readonly { id: 'all' | InvestorKind; label: string }[] = [
  { id: 'all', label: `All (${NRF_CO_INVESTORS.length})` },
  { id: 'vc_deep_tech', label: 'Deep Tech VC' },
  { id: 'super_fund', label: 'Super Funds' },
  { id: 'sovereign_state', label: 'State & Sovereign' },
  { id: 'growth_strategic', label: 'Growth & Strategic' },
];

export function renderNrfInvestorsModal(ctx: NrfInvestorsModalCtx): void {
  const { elModal, ui } = ctx;
  const filtered =
    ui.filter === 'all' ? NRF_CO_INVESTORS : NRF_CO_INVESTORS.filter((inv) => inv.kind === ui.filter);
  const inv =
    filtered.find((x) => x.id === ui.activeInvestorId) ||
    NRF_INVESTOR_BY_ID[ui.activeInvestorId] ||
    filtered[0] ||
    NRF_CO_INVESTORS[0];
  const mailto = buildInvestorMailto(inv, ui.pitch);
  const issueUrl = buildNrfInvestorIssueUrl(inv);

  elModal.className = 'modal-layer show';
  elModal.innerHTML = `<div class="modal-card dc-registry-modal nrf-investor-modal" role="dialog" aria-modal="true" aria-label="NRF Co-Investor Network & Ends of Inventions Startup Outreach">
    <div class="dcr-head">
      <div>
        <div class="eyebrow">OPEN NRF CO-INVESTOR REGISTRY · NOTHING-UP/REACH-DATA (INVESTORS/NRF-AU.JSON)</div>
        <h2>${esc(inv.name)}</h2>
        <div class="meta">${esc(KIND_LABELS[inv.kind])} · ${esc(inv.hq)} · ${esc(inv.stageFocus)}</div>
      </div>
      <button type="button" class="np-close" id="btn-close-policy" aria-label="Close">×</button>
    </div>
    <div class="roster-strip" role="tablist" aria-label="Filter investor types">
      ${FILTER_TABS.map(
        (f) => `<button type="button" class="roster-chip${ui.filter === f.id ? ' on' : ''}" data-inv-filter="${f.id}">${esc(f.label)}</button>`,
      ).join('')}
    </div>
    <div class="dc-switcher" role="tablist" aria-label="NRF Co-Investors">
      ${filtered
        .map(
          (item) => `<button type="button" class="dc-chip${item.id === inv.id ? ' on' : ''}" data-select-inv="${item.id}">${esc(item.short)}</button>`,
        )
        .join('')}
    </div>
    <div class="meta"><b>AI &amp; NRF Co-Investment Thesis:</b> ${esc(inv.aiThesis)}</div>
    <div class="section-title">Verified Past Co-Investments Alongside the NRF (${inv.nrfCoInvestments.length})</div>
    <div class="dc-deals-list">
      ${inv.nrfCoInvestments
        .map(
          (d) => `<div class="dc-deal-item">
            <div class="card-head"><b>${esc(d.company)}</b><span class="chip">${esc(d.sector)} · ${esc(d.year)} · NRFC ${esc(d.nrfCommitment)}</span></div>
            <div class="meta">${esc(d.roundSummary)} <a class="civic-link" href="${esc(d.sourceUrl)}" target="_blank" rel="noopener noreferrer">NRF Source ↗</a></div>
          </div>`,
        )
        .join('')}
    </div>
    <div class="civic-box">
      <div class="civic-head">
        <b>Ends of Inventions Outreach — Pitch ${esc(inv.short)}</b>
        <div class="roster-strip">
          <button type="button" class="roster-chip${(ui.pitch.mode || 'single_startup') === 'compute_pool' ? ' on' : ''}" data-pitch-mode="compute_pool">A$2M Sovereign Compute Pool (55–200+ 1B Models)</button>
          <button type="button" class="roster-chip${ui.pitch.mode === 'single_startup' ? ' on' : ''}" data-pitch-mode="single_startup">Single AI Startup Round</button>
        </div>
      </div>
      ${
        (ui.pitch.mode || 'single_startup') === 'compute_pool'
          ? '<div class="meta"><b>Coalition Flywheel:</b> A$1M NRF Co-Investors + A$1M NRF Match + AU Data Centre off-peak GPU hours → <b>55–200+ Australian 1B models</b> via Ends of Inventions, with every participating AU data centre <b>rated on TFLOP/s per W</b> in <code>datacentres/au.json</code>.</div>'
          : ''
      }
      <div class="startup-form-grid">
        <label class="sf-field">
          <span>Startup Name</span>
          <input type="text" id="inp-startup-name" class="mp-input sf-inp" placeholder="e.g. Southern Cross AI" value="${esc(ui.pitch.startupName)}" />
        </label>
        <label class="sf-field">
          <span>Founder / Contact</span>
          <input type="text" id="inp-founder-name" class="mp-input sf-inp" placeholder="Your name" value="${esc(ui.pitch.founderName || '')}" />
        </label>
        <label class="sf-field">
          <span>Target Raise (A$M)</span>
          <input type="text" id="inp-raise-m" class="mp-input sf-inp" placeholder="e.g. 5" value="${esc(ui.pitch.targetRaiseAudM)}" />
        </label>
        <label class="sf-field sf-wide">
          <span>Model / Sovereign AI Focus (built via Ends of Inventions)</span>
          <input type="text" id="inp-model-focus" class="mp-input sf-inp" placeholder="e.g. low-wattage clinical & civic models on AU clean compute" value="${esc(ui.pitch.modelFocus)}" />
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
    const m = buildInvestorMailto(inv, ui.pitch);
    const link = document.getElementById('btn-mailto-investor') as HTMLAnchorElement | null;
    if (link) link.href = m.href;
    const pre = document.getElementById('pitch-preview-text');
    if (pre) pre.textContent = `${m.subject}\n\n${m.body}`;
  };

  document.getElementById('inp-startup-name')?.addEventListener('input', (e) => {
    ui.pitch.startupName = (e.target as HTMLInputElement).value;
    syncLivePitch();
  });
  document.getElementById('inp-founder-name')?.addEventListener('input', (e) => {
    ui.pitch.founderName = (e.target as HTMLInputElement).value;
    syncLivePitch();
  });
  document.getElementById('inp-raise-m')?.addEventListener('input', (e) => {
    ui.pitch.targetRaiseAudM = (e.target as HTMLInputElement).value;
    syncLivePitch();
  });
  document.getElementById('inp-model-focus')?.addEventListener('input', (e) => {
    ui.pitch.modelFocus = (e.target as HTMLInputElement).value;
    syncLivePitch();
  });

  elModal.querySelectorAll<HTMLButtonElement>('[data-pitch-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.pitchMode as 'single_startup' | 'compute_pool' | undefined;
      if (m) {
        ui.pitch.mode = m;
        ctx.renderModal();
      }
    });
  });
  elModal.querySelectorAll<HTMLButtonElement>('[data-inv-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.invFilter as 'all' | InvestorKind | undefined;
      if (f) {
        ui.filter = f;
        const nextList = f === 'all' ? NRF_CO_INVESTORS : NRF_CO_INVESTORS.filter((x) => x.kind === f);
        if (nextList.length > 0 && !nextList.some((x) => x.id === ui.activeInvestorId)) {
          ui.activeInvestorId = nextList[0].id;
        }
        ctx.renderModal();
      }
    });
  });
  elModal.querySelectorAll<HTMLButtonElement>('[data-select-inv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.selectInv) {
        ui.activeInvestorId = btn.dataset.selectInv;
        ctx.renderModal();
      }
    });
  });
  document.getElementById('btn-copy-inv-pitch')?.addEventListener('click', () => {
    const { subject, body } = buildStartupInvestorPitch(inv, ui.pitch);
    ctx.copyPolicyText(`Subject: ${subject}\n\n${body}`, `Tailored pitch email for ${inv.name} copied to clipboard!`);
  });
  document.getElementById('btn-back-gov-funding')?.addEventListener('click', () => {
    ctx.openGovFunding();
  });
  document.getElementById('btn-close-policy')?.addEventListener('click', () => {
    ctx.closeModal();
    ctx.renderModal();
  });
}
