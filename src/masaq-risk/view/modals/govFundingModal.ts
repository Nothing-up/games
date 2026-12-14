/**
 * Canberra Government AI Funding Pitch modal (NRF / Industry Growth / FMIA / CRC-P).
 * Extracted from view/client.ts to keep modal rendering modular.
 */
import {
  answerPanelQuestion,
  createGovFundingSession,
  DOSSIER_CARDS,
  evaluateGovPitch,
  GOV_PROGRAM_BY_ID,
  GOV_PROGRAMS,
  toggleDossierCard,
  type DossierCardId,
  type GovFundingSession,
} from '../../sim/govFunding.ts';
import { NRF_CO_INVESTORS } from '../../sim/nrfInvestors.ts';
import { applyOrder } from '../../sim/step.ts';
import type { GovProgramId, WorldState } from '../../sim/types.ts';
import { icon } from '../icons.ts';
import { esc } from './html.ts';

export interface GovFundingModalCtx {
  elModal: HTMLElement;
  state: WorldState;
  getSession: () => GovFundingSession;
  setSession: (next: GovFundingSession) => void;
  getArt: (key: string | null | undefined) => string;
  openNrfNetwork: () => void;
  closeModal: () => void;
  postHost: (msg: Record<string, unknown>) => void;
  spawnYieldFloat: (text: string) => void;
  showToast: (msg: string) => void;
  render: () => void;
  renderModal: () => void;
}

export function renderGovFundingModal(ctx: GovFundingModalCtx): void {
  const { elModal, state } = ctx;
  const sess = ctx.getSession();
  const prog = GOV_PROGRAM_BY_ID[sess.programId];
  const ev = evaluateGovPitch(state, sess);
  const wonList = state.au.govGrantsWon || [];
  const alreadyWon = wonList.includes(prog.id);
  const img =
    prog.portraitKey === 'edith'
      ? ctx.getArt('edith')
      : ctx.getArt(prog.portraitKey) || ctx.getArt('edith');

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
    const cls = ['dossier-card', picked ? 'picked' : '', card.isTrap ? 'trap' : ''].filter(Boolean).join(' ');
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

  const extras: string[] = [];
  if (prog.bonusUsDepDrop > 0) extras.push(`-${prog.bonusUsDepDrop}% US Dep`);
  if (prog.bonusGridStability > 0) extras.push(`+${prog.bonusGridStability}% Stability`);
  if (prog.bonusCorpus > 0) extras.push(`+${prog.bonusCorpus} Corpus`);
  if (prog.bonusTflopsPerW > 0) extras.push(`+${prog.bonusTflopsPerW.toFixed(2)} TF/W`);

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
      ${
        ev.redFlags.length > 0
          ? `<div class="gov-alert bad">${ev.redFlags.map((r) => `<div>⚠ ${esc(r)}</div>`).join('')}</div>`
          : ''
      }
      ${
        ev.overBudget
          ? `<div class="gov-alert bad">Over Evidence Budget (${ev.pointsUsed}/${ev.pointsMax} pts) — unselect a card to stay within 5 pts.</div>`
          : ''
      }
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
          ${
            alreadyWon
              ? 'Tranche Secured ✓'
              : !sess.submitted
                ? 'Answer Panel Q&A to Submit Pitch'
                : ev.overBudget
                  ? 'Trim Dossier to ≤ 5 Pts'
                  : ev.approved
                    ? `Claim +A$${ev.budgetAwardB.toFixed(1)}B Tranche (1 Action)`
                    : `Need ${ev.threshold}% Readiness (${ev.totalReadiness}%)`
          }
        </button>
        ${!alreadyWon ? '<button type="button" class="act-btn" id="btn-reset-gov-pitch">Reset Pitch</button>' : ''}
        <button type="button" class="act-btn" id="btn-open-nrf-network">NRF Co-Investor Network (${NRF_CO_INVESTORS.length}) →</button>
        <button type="button" class="act-btn" id="btn-close-policy-btn">Close</button>
      </div>
    </div>
  </div>`;

  elModal.querySelectorAll<HTMLButtonElement>('[data-gov-prog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.govProg as GovProgramId | undefined;
      if (pid && GOV_PROGRAM_BY_ID[pid]) {
        ctx.setSession(createGovFundingSession(pid));
        ctx.renderModal();
      }
    });
  });
  elModal.querySelectorAll<HTMLButtonElement>('[data-gov-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cid = btn.dataset.govCard as DossierCardId | undefined;
      if (cid) {
        ctx.setSession(toggleDossierCard(ctx.getSession(), cid));
        ctx.renderModal();
      }
    });
  });
  elModal.querySelectorAll<HTMLButtonElement>('[data-gov-qa]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ch = btn.dataset.govQa as 'a' | 'b' | 'c' | undefined;
      if (ch) {
        ctx.setSession(answerPanelQuestion(ctx.getSession(), ch));
        ctx.renderModal();
      }
    });
  });
  document.getElementById('btn-claim-gov-grant')?.addEventListener('click', () => {
    const curSess = ctx.getSession();
    const curEval = evaluateGovPitch(state, curSess);
    const res = applyOrder(state, {
      c: 'gov_grant',
      program: curSess.programId,
      score: curEval.totalReadiness,
      budgetAwardB: curEval.budgetAwardB,
    });
    if (!res.ok) {
      ctx.showToast(res.error || 'Could not claim funding tranche.');
    } else {
      const wonProg = GOV_PROGRAM_BY_ID[curSess.programId];
      ctx.postHost({ type: 'save', state });
      const nextUnclaimed = GOV_PROGRAMS.find((p) => !(state.au.govGrantsWon || []).includes(p.id));
      if (nextUnclaimed) {
        ctx.setSession(createGovFundingSession(nextUnclaimed.id));
      }
      ctx.closeModal();
      ctx.render();
      ctx.spawnYieldFloat(`+A$${curEval.budgetAwardB.toFixed(1)}B · ${wonProg.short}`);
      ctx.showToast(`Approved! ${wonProg.short} unlocked +A$${curEval.budgetAwardB.toFixed(1)}B for sovereign AI.`);
    }
  });
  document.getElementById('btn-reset-gov-pitch')?.addEventListener('click', () => {
    ctx.setSession(createGovFundingSession(ctx.getSession().programId));
    ctx.renderModal();
  });
  document.getElementById('btn-open-nrf-network')?.addEventListener('click', () => {
    ctx.openNrfNetwork();
  });
  const closeGov = () => {
    ctx.closeModal();
    ctx.renderModal();
  };
  document.getElementById('btn-close-policy')?.addEventListener('click', closeGov);
  document.getElementById('btn-close-policy-btn')?.addEventListener('click', closeGov);
}
