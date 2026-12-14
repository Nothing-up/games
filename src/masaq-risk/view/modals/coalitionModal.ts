/**
 * Coalition of the Willing modal — Australian 1B University AI Startup Coalition.
 * Extracted from view/client.ts to keep modal rendering modular.
 */
import {
  AU_UNIVERSITIES,
  buildCoalitionDcMailto,
  buildCoalitionInvestorMailto,
  buildCoalitionIssueUrl,
  buildCoalitionUniMailto,
  buildNrfCoalitionMailto,
  COALITION_AU_DCS,
  COALITION_DEAL_TERMS,
  NRF_COALITION_CONTACT,
  REACH_COALITION_URL,
  type CoalitionOutreachDraft,
  type CoalitionPillarId,
} from '../../sim/coalition.ts';
import { NRF_CO_INVESTORS } from '../../sim/nrfInvestors.ts';
import { applyOrder } from '../../sim/step.ts';
import type { WorldState } from '../../sim/types.ts';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
}

export interface CoalitionModalState {
  tab: CoalitionPillarId;
  investorId: string;
  dcId: string;
  uniId: string;
  draft: CoalitionOutreachDraft;
  emailsSent: number;
}

export interface CoalitionModalCtx {
  elModal: HTMLElement;
  state: WorldState;
  ui: CoalitionModalState;
  closeModal: () => void;
  copyPolicyText: (text: string, toastMsg: string) => void;
  showToast: (msg: string) => void;
  postHost: (msg: Record<string, unknown>) => void;
  render: () => void;
  renderModal: () => void;
  renderTopbar: () => void;
}

export function renderCoalitionModal(ctx: CoalitionModalCtx): void {
  const { elModal, state, ui } = ctx;
  const co = state.au.coalition || {
    investorsRecruited: [],
    nrfMatched: false,
    datacentresRecruited: [],
    universitiesRecruited: [],
    cohortLaunched: false,
  };
  const inv = NRF_CO_INVESTORS.find((x) => x.id === ui.investorId) || NRF_CO_INVESTORS[0];
  const dc = COALITION_AU_DCS.find((x) => x.id === ui.dcId) || COALITION_AU_DCS[0];
  const uni = AU_UNIVERSITIES.find((x) => x.id === ui.uniId) || AU_UNIVERSITIES[0];

  const invReady = co.investorsRecruited.length >= 2;
  const nrfReady = co.nrfMatched;
  const dcReady = co.datacentresRecruited.length >= 2;
  const uniReady = co.universitiesRecruited.length >= 3;
  const canLaunch = invReady && nrfReady && dcReady && uniReady && !co.cohortLaunched;

  const buildCurrentMail = () =>
    ui.tab === 'nrf'
      ? buildNrfCoalitionMailto(ui.draft)
      : ui.tab === 'investors'
        ? buildCoalitionInvestorMailto(inv, ui.draft)
        : ui.tab === 'datacentres'
          ? buildCoalitionDcMailto(dc, ui.draft)
          : buildCoalitionUniMailto(uni, ui.draft);

  const currentMail = buildCurrentMail();
  const currentTargetLabel =
    ui.tab === 'nrf'
      ? NRF_COALITION_CONTACT.short
      : ui.tab === 'investors'
        ? inv.short
        : ui.tab === 'datacentres'
          ? dc.operator
          : uni.short;
  const currentContactUrl =
    ui.tab === 'nrf'
      ? NRF_COALITION_CONTACT.contactUrl
      : ui.tab === 'investors'
        ? inv.contactUrl
        : ui.tab === 'datacentres'
          ? dc.contactUrl
          : uni.contactUrl;

  const pillarTabs: { id: CoalitionPillarId; label: string; ok: boolean }[] = [
    { id: 'investors', label: `1. NRF Co-Investors (${co.investorsRecruited.length}/2)`, ok: invReady },
    { id: 'nrf', label: `2. NRF 1:1 Match (${nrfReady ? '✓' : '0/1'})`, ok: nrfReady },
    { id: 'datacentres', label: `3. AU Data Centres (${co.datacentresRecruited.length}/2)`, ok: dcReady },
    { id: 'universities', label: `4. AU Universities (${co.universitiesRecruited.length}/3)`, ok: uniReady },
  ];

  let pillarBody = '';
  if (ui.tab === 'investors') {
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
  } else if (ui.tab === 'nrf') {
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
  } else if (ui.tab === 'datacentres') {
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
  } else {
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
        .map(
          (t) =>
            `<button type="button" class="roster-chip${ui.tab === t.id ? ' on' : ''}" data-co-tab="${t.id}">${t.ok ? '✓ ' : ''}${esc(t.label)}</button>`,
        )
        .join('')}
    </div>
    ${pillarBody}
    <div class="civic-box">
      <div class="civic-head">
        <b>Real-World Recruitment — Email ${esc(currentTargetLabel)} While Playing</b>
        <span class="chip">Outreach drafted: ${ui.emailsSent}</span>
      </div>
      <div class="meta">Help turn this level into a real Australian coalition: email the NRF, co-investors, Australian data centres, and universities directly to build awareness and recruit founding partners.</div>
      <div class="startup-form-grid">
        <label class="sf-field">
          <span>Your Name</span>
          <input type="text" id="inp-co-name" class="mp-input sf-inp" placeholder="e.g. Alex Taylor" value="${esc(ui.draft.senderName || '')}" />
        </label>
        <label class="sf-field">
          <span>Role / Uni / Org (optional)</span>
          <input type="text" id="inp-co-role" class="mp-input sf-inp" placeholder="e.g. UNSW Student / Founder" value="${esc(ui.draft.senderRole || '')}" />
        </label>
        <label class="sf-field">
          <span>Target Cohort (# Startups)</span>
          <input type="text" id="inp-co-cohort" class="mp-input sf-inp" placeholder="100" value="${esc(ui.draft.cohortSize || '100')}" />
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
    const m = buildCurrentMail();
    const a = document.getElementById('btn-co-mailto') as HTMLAnchorElement | null;
    if (a) a.href = m.href;
    const pre = document.getElementById('co-preview-text');
    if (pre) pre.textContent = `${m.subject}\n\n${m.body}`;
  };

  (document.getElementById('inp-co-name') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    ui.draft.senderName = (e.target as HTMLInputElement).value;
    syncCoMail();
  });
  (document.getElementById('inp-co-role') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    ui.draft.senderRole = (e.target as HTMLInputElement).value;
    syncCoMail();
  });
  (document.getElementById('inp-co-cohort') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    ui.draft.cohortSize = (e.target as HTMLInputElement).value;
    syncCoMail();
  });

  elModal.querySelectorAll<HTMLButtonElement>('[data-co-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.coTab) {
        ui.tab = btn.dataset.coTab as CoalitionPillarId;
        ctx.renderModal();
      }
    });
  });
  elModal.querySelectorAll<HTMLButtonElement>('[data-co-inv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.coInv) {
        ui.investorId = btn.dataset.coInv;
        ctx.renderModal();
      }
    });
  });
  elModal.querySelectorAll<HTMLButtonElement>('[data-co-dc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.coDc) {
        ui.dcId = btn.dataset.coDc;
        ctx.renderModal();
      }
    });
  });
  elModal.querySelectorAll<HTMLButtonElement>('[data-co-uni]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.coUni) {
        ui.uniId = btn.dataset.coUni;
        ctx.renderModal();
      }
    });
  });

  document.getElementById('btn-co-recruit')?.addEventListener('click', () => {
    const order =
      ui.tab === 'nrf'
        ? { c: 'coalition_recruit' as const, pillar: 'nrf' as const, partnerId: 'nrf', partnerName: NRF_COALITION_CONTACT.short }
        : ui.tab === 'investors'
          ? { c: 'coalition_recruit' as const, pillar: 'investors' as const, partnerId: inv.id, partnerName: inv.short }
          : ui.tab === 'datacentres'
            ? { c: 'coalition_recruit' as const, pillar: 'datacentres' as const, partnerId: dc.id, partnerName: dc.operator }
            : { c: 'coalition_recruit' as const, pillar: 'universities' as const, partnerId: uni.id, partnerName: uni.short };
    const res = applyOrder(state, order);
    if (!res.ok) {
      ctx.showToast(res.error || 'Could not recruit partner.');
    } else {
      ctx.showToast(`${order.partnerName} joined the Coalition of the Willing!`);
      ctx.postHost({ type: 'save', state });
      ctx.render();
    }
  });

  document.getElementById('btn-co-mailto')?.addEventListener('click', () => {
    ui.emailsSent += 1;
    ctx.showToast(`Opened recruitment email draft to ${currentTargetLabel} — thank you for building the real-world coalition!`);
    ctx.renderTopbar();
  });
  document.getElementById('btn-co-copy')?.addEventListener('click', () => {
    ui.emailsSent += 1;
    const m = buildCurrentMail();
    ctx.copyPolicyText(`Subject: ${m.subject}\n\n${m.body}`, `Recruitment email for ${currentTargetLabel} copied to clipboard!`);
    ctx.renderTopbar();
  });

  document.getElementById('btn-co-launch')?.addEventListener('click', () => {
    const res = applyOrder(state, { c: 'coalition_recruit', pillar: 'launch_cohort', partnerName: '1B Cohort' });
    if (!res.ok) {
      ctx.showToast(res.error || 'Complete all 4 Coalition pillars first.');
    } else {
      ctx.closeModal();
      ctx.showToast('Australian 1B University Startup Cohort launched with Nothing Up & Ends of Invention!');
      ctx.postHost({ type: 'save', state });
      ctx.render();
    }
  });

  document.getElementById('btn-close-policy')?.addEventListener('click', () => {
    ctx.closeModal();
    ctx.renderModal();
  });
}
