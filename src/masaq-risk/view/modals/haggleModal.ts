/**
 * Treaty Haggling modal (quadratic preference table + BATNA outside options).
 * Extracted from view/client.ts to keep modal rendering modular.
 */
import { TREATY_BY_ID } from '../../sim/deals.ts';
import { applyOrder } from '../../sim/step.ts';
import {
  computeHaggleTerms,
  HAGGLE_SCENARIOS,
  previewHaggleDelta,
  pullOutsideOption,
  stepHaggle,
  type AuAlloc,
  type HaggleSession,
  type PartnerAlloc,
} from '../../sim/treatyHaggle.ts';
import type { WorldState } from '../../sim/types.ts';
import { icon } from '../icons.ts';
import type { SoundCue } from '../sound.ts';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
}

export interface HaggleModalCtx {
  elModal: HTMLElement;
  state: WorldState;
  getSession: () => HaggleSession | null;
  setSession: (next: HaggleSession | null) => void;
  getArt: (key: string | null | undefined) => string;
  playSfx: (kind: SoundCue) => void;
  closeModal: () => void;
  postHost: (msg: Record<string, unknown>) => void;
  spawnYieldFloat: (text: string) => void;
  showToast: (msg: string) => void;
  render: () => void;
  renderModal: () => void;
}

export function renderHaggleModal(ctx: HaggleModalCtx): void {
  const { elModal, state } = ctx;
  const sess = ctx.getSession();
  if (!sess) return;

  const spec = TREATY_BY_ID[sess.treatyId];
  const sc = HAGGLE_SCENARIOS[sess.treatyId];
  const terms = computeHaggleTerms(state.au, sess);
  const proj = previewHaggleDelta(sess, state.au);
  const dealReady = !sess.blownUp && sess.compromise >= 80;
  const canSign = dealReady && terms.canAfford && state.actionsLeft > 0;
  const img = ctx.getArt(sc.portraitKey);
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
      const tag =
        p.danger === 'high'
          ? '<span class="qv-danger">⚠ Risk</span>'
          : p.danger === 'safe'
            ? '<span class="qv-safe">Flex</span>'
            : '';
      const giveFx: string[] = [`+${p.partnerWeight}% Comp`];
      if (p.concedeMinerals) giveFx.push(`-${p.concedeMinerals}M Minerals`);
      if (p.concedeBudget) giveFx.push(`-A$${p.concedeBudget}B Budget`);
      if (p.concedeDiplomacy) giveFx.push(`-${p.concedeDiplomacy} Dip`);
      if (p.concedeUsDepSpike) giveFx.push(`+${p.concedeUsDepSpike}% US Dep`);
      if (p.concedeConsentDrop) giveFx.push(`-${p.concedeConsentDrop}% Consent`);

      const pushFx: string[] = [`-${Math.round(p.pushbackAnger * 0.65)} Pat`];
      if (p.pushbackUsDepDrop) pushFx.push(`-${p.pushbackUsDepDrop}% US Dep`);
      if (p.pushbackConsentGain) pushFx.push(`+${p.pushbackConsentGain}% Consent`);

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
      const gainFx: string[] = [];
      if (a.rewardUsDepDrop) gainFx.push(`-${a.rewardUsDepDrop}% US Dep`);
      if (a.rewardBudgetGain) gainFx.push(`+A$${a.rewardBudgetGain}B Budget`);
      if (a.rewardConsentGain) gainFx.push(`+${a.rewardConsentGain}% Consent`);
      if (a.rewardTflopsGain) gainFx.push(`+${a.rewardTflopsGain} TF/W`);
      if (a.rewardCorpusGain) gainFx.push(`+${a.rewardCorpusGain} Corpus`);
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
        ${
          terms.dangerWarnings.length > 0
            ? `<div class="haggle-warn-box">${icon('shield', 11)} ${esc(terms.dangerWarnings[0])}</div>`
            : ''
        }
        <div class="neg-preview">
          <div class="neg-deltas">
            <span class="stat-pill warn">Cost: A$${terms.totalBudget.toFixed(1)}B · ${terms.totalMinerals}M · ${terms.totalDiplomacy} Dip</span>
            <span>→</span>
            <span class="stat-pill ${finalUsDrop >= 0 ? 'ok' : 'bad'}">Net: ${finalUsDrop >= 0 ? `-${finalUsDrop}%` : `+${Math.abs(finalUsDrop)}%`} US Dep${finalBudgetGain > 0 ? ` · +A$${finalBudgetGain.toFixed(1)}B` : ''}${terms.consentDelta !== 0 ? ` · ${terms.consentDelta > 0 ? '+' : ''}${terms.consentDelta}% Consent` : ''}${terms.tflopsDelta > 0 ? ` · +${terms.tflopsDelta.toFixed(2)} TF/W` : ''}${spec.grantsLinks.length ? ` · +${spec.grantsLinks.join('/')}` : ''}</span>
          </div>
        </div>
        ${terms.affordError ? `<div class="neg-err">${esc(terms.affordError)}</div>` : ''}
      </div>
      ${
        sess.history.length > 0
          ? `<div class="haggle-log">
              ${sess.history
                .map(
                  (h) =>
                    `<div class="haggle-log-item"><b>R${h.round}:</b> ${esc(h.auMove)} → <b>${esc(shortLeader)}</b>: <i>${esc(h.counterLever)}</i> <span class="${h.compDelta >= 0 ? 'pos' : 'neg'}">(${h.compDelta >= 0 ? '+' : ''}${h.compDelta}% Comp</span>, <span class="${h.patDelta >= 0 ? 'pos' : 'neg'}">${h.patDelta >= 0 ? '+' : ''}${h.patDelta} Pat)</span></div>`,
                )
                .join('')}
            </div>`
          : ''
      }
      <div class="btn-row envoy-actions">
        ${
          sess.blownUp
            ? '<button type="button" class="act-btn" id="btn-haggle-collapse">Accept Collapse — Status Quo Prevails (1 Act, -1 Dip)</button>'
            : `<button type="button" class="${dealReady ? 'act-btn' : 'go-btn'}" id="btn-haggle-step" ${terms.overBudget ? 'disabled' : ''}>Table Bid (${proj.compDelta >= 0 ? '+' : ''}${proj.compDelta}% Comp) →</button>
               <button type="button" class="go-btn" id="btn-haggle-sign" ${canSign ? '' : 'disabled'} title="${esc(dealReady ? terms.affordError || 'Sign the haggled treaty' : 'Reach 80% compromise first by tabling bids or using an outside option')}">
                 ${dealReady ? 'Shake Hands & Sign Treaty ✓' : `Sign Treaty (Need ${Math.max(0, 80 - sess.compromise)}% more)`}
               </button>
               <button type="button" class="act-btn" id="btn-haggle-walk">Walk Away</button>`
        }
      </div>
    </div>
  </div>`;

  elModal.querySelectorAll<HTMLButtonElement>('[data-qv-p]').forEach((b) =>
    b.addEventListener('click', () => {
      const curSess = ctx.getSession();
      if (!curSess || curSess.blownUp) return;
      const id = b.dataset.qvP!;
      const d = Number(b.dataset.qvD || 0);
      const cur = curSess.partnerAllocs[id] || 0;
      const next = Math.max(-3, Math.min(3, cur + d)) as PartnerAlloc;
      ctx.setSession({ ...curSess, partnerAllocs: { ...curSess.partnerAllocs, [id]: next } });
      ctx.renderModal();
    }),
  );
  elModal.querySelectorAll<HTMLButtonElement>('[data-qv-a]').forEach((b) =>
    b.addEventListener('click', () => {
      const curSess = ctx.getSession();
      if (!curSess || curSess.blownUp) return;
      const id = b.dataset.qvA!;
      const d = Number(b.dataset.qvD || 0);
      const cur = curSess.auAllocs[id] || 0;
      const next = Math.max(0, Math.min(3, cur + d)) as AuAlloc;
      ctx.setSession({ ...curSess, auAllocs: { ...curSess.auAllocs, [id]: next } });
      ctx.renderModal();
    }),
  );
  elModal.querySelectorAll<HTMLButtonElement>('[data-batna]').forEach((b) =>
    b.addEventListener('click', () => {
      const curSess = ctx.getSession();
      if (!curSess || curSess.blownUp) return;
      ctx.setSession(pullOutsideOption(curSess, b.dataset.batna!));
      ctx.renderModal();
    }),
  );
  document.getElementById('btn-haggle-step')?.addEventListener('click', () => {
    const curSess = ctx.getSession();
    if (!curSess || curSess.blownUp) return;
    const next = stepHaggle(curSess, state.au);
    ctx.setSession(next);
    if (next.blownUp) ctx.playSfx('collapse');
    else if (next.patience <= 30) ctx.playSfx('patience_low');
    else ctx.playSfx('haggle_tick');
    ctx.renderModal();
  });
  document.getElementById('btn-haggle-sign')?.addEventListener('click', () => {
    const curSess = ctx.getSession();
    if (!curSess || curSess.blownUp) return;
    const t = computeHaggleTerms(state.au, curSess);
    const res = applyOrder(state, {
      c: 'renegotiate',
      treaty: curSess.treatyId,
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
      const signedShort = TREATY_BY_ID[curSess.treatyId].short;
      ctx.setSession(null);
      ctx.closeModal();
      ctx.playSfx('treaty');
      ctx.postHost({ type: 'save', state });
      ctx.spawnYieldFloat(`Signed: ${signedShort}`);
      ctx.showToast(`Deal struck! ${signedShort} renegotiated onto sovereign terms.`);
      ctx.render();
    } else {
      ctx.showToast(res.error || 'Could not sign treaty.');
    }
  });
  document.getElementById('btn-haggle-collapse')?.addEventListener('click', () => {
    const curSess = ctx.getSession();
    if (!curSess) return;
    const res = applyOrder(state, {
      c: 'haggle_collapse',
      treaty: curSess.treatyId,
      reason: `${sc.name} walked out after patience hit 0%.`,
    });
    ctx.setSession(null);
    ctx.closeModal();
    ctx.playSfx('collapse');
    if (res.ok) {
      ctx.postHost({ type: 'save', state });
      ctx.showToast(`Talks collapsed with ${sc.name} — status quo prevails.`);
      ctx.render();
    } else {
      ctx.renderModal();
    }
  });
  document.getElementById('btn-haggle-walk')?.addEventListener('click', () => {
    ctx.setSession(null);
    ctx.closeModal();
    ctx.renderModal();
  });
}
