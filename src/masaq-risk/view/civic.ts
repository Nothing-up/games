/**
 * Civic action / Australian Federal MP lookup & policy-letter outreach widget for Masaq's Reach.
 * Extracted from masaq-risk/view/client.ts to keep modal/DOM outreach logic self-contained.
 */
import { buildShareLinks } from '../sim/campaign.ts';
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

export const APH_CONTACT_URL = 'https://www.aph.gov.au/Senators_and_Members/Contacting_Senators_and_Members';

export interface CivicWidgetContext {
  auMps: AuMpDataset | null | undefined;
  siteOrigin: string;
  campaignRef: string;
  getProgress(): CivicProgress;
  setProgress(next: CivicProgress): void;
  getElectorateIdx(): number;
  setElectorateIdx(idx: number): void;
  esc(s: string): string;
  postHost(msg: Record<string, unknown>): void;
  showToast(msg: string): void;
}

export function copyPolicyText(
  text: string,
  toastMsg: string,
  postHost: (msg: Record<string, unknown>) => void,
  showToast: (msg: string) => void,
) {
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

export function renderMpLookupResult(
  ctx: CivicWidgetContext,
  policy: CivicPolicyKey,
): { html: string; activeMp: AuMpMatch | null } {
  const { esc } = ctx;
  const civicProgress = ctx.getProgress();
  const pc = normalizePostcode(civicProgress.postcode);
  if (!pc) {
    return {
      html: `<div class="mp-hint">Enter your 4-digit AU postcode to find your Federal MP &amp; auto-draft a constituent email (+${CIVIC_POINTS_PER_POLICY} Civic Pts).</div>`,
      activeMp: null,
    };
  }
  const matches = lookupMpByPostcode(ctx.auMps, pc);
  if (matches.length === 0) {
    return {
      html: `<div class="mp-hint">No federal electorate matched <b>${esc(pc)}</b> — use the APH Directory link below.</div>`,
      activeMp: null,
    };
  }
  const idx = Math.min(ctx.getElectorateIdx(), matches.length - 1);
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
    origin: ctx.siteOrigin || 'https://nothingup.org',
    ref: ctx.campaignRef,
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
        <a class="civic-link" href="${esc(`${(ctx.siteOrigin || '').replace(/\/+$/, '')}/orbitals/masaq/press${ctx.campaignRef ? `?ref=${encodeURIComponent(ctx.campaignRef)}` : ''}`)}" target="_blank" rel="noopener noreferrer">Press Insights ↗</a>
      </div>`,
  };
}

export function renderCivicActionBox(
  ctx: CivicWidgetContext,
  policy: CivicPolicyKey,
  heading: string,
  copyLabel: string,
): string {
  const { esc } = ctx;
  const civicProgress = ctx.getProgress();
  const pts = civicPointsTotal(civicProgress);
  const drafted = Boolean(civicProgress.drafted[policy]);
  const { html } = renderMpLookupResult(ctx, policy);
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

export function bindCivicActionBox(ctx: CivicWidgetContext, policy: CivicPolicyKey, copyToast: string) {
  const resultEl = document.getElementById('mp-lookup-result');
  const ptsBadgeEl = document.getElementById('civic-pts-badge');

  const wireResultEvents = () => {
    resultEl?.querySelectorAll<HTMLButtonElement>('[data-mp-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.setElectorateIdx(Number(btn.dataset.mpIdx) || 0);
        refreshLookup();
      });
    });
    document.getElementById('btn-mp-mailto')?.addEventListener('click', () => {
      const civicProgress = ctx.getProgress();
      const pc = normalizePostcode(civicProgress.postcode);
      const matches = lookupMpByPostcode(ctx.auMps, pc);
      const mp = matches[Math.min(ctx.getElectorateIdx(), Math.max(0, matches.length - 1))];
      if (!mp) return;
      const isNew = !civicProgress.drafted[policy];
      const next: CivicProgress = {
        postcode: pc,
        drafted: {
          ...civicProgress.drafted,
          [policy]: { electorate: mp.electorate, mpName: mp.name, postcode: pc, at: Date.now() },
        },
      };
      ctx.setProgress(next);
      ctx.postHost({ type: 'save_civic', civic: next });
      ctx.postHost({ type: 'campaign_event', event: 'email_drafted', policy, electorate: mp.electorate });
      if (ptsBadgeEl) {
        ptsBadgeEl.textContent = `${civicPointsTotal(next)} Civic Pts · Drafted ✓`;
      }
      refreshLookup();
      ctx.showToast(
        isNew
          ? `+${CIVIC_POINTS_PER_POLICY} Civic Pts · Drafted email to ${mp.name} (${mp.electorate})!`
          : `Opened draft email to ${mp.name} (${mp.electorate}).`,
      );
    });
  };

  const refreshLookup = () => {
    if (!resultEl) return;
    const { html } = renderMpLookupResult(ctx, policy);
    resultEl.innerHTML = html;
    wireResultEvents();
  };

  wireResultEvents();

  const inputEl = document.getElementById('mp-postcode-input') as HTMLInputElement | null;
  inputEl?.addEventListener('input', () => {
    const cleaned = inputEl.value.replace(/\D/g, '').slice(0, 4);
    if (inputEl.value !== cleaned) inputEl.value = cleaned;
    const next: CivicProgress = { ...ctx.getProgress(), postcode: cleaned };
    ctx.setProgress(next);
    ctx.setElectorateIdx(0);
    ctx.postHost({ type: 'save_civic', civic: next });
    const matches = lookupMpByPostcode(ctx.auMps, cleaned);
    if (matches.length > 0) {
      ctx.postHost({ type: 'campaign_event', event: 'mp_lookup', policy, electorate: matches[0].electorate });
    }
    refreshLookup();
  });

  document.getElementById('btn-copy-civic')?.addEventListener('click', () => {
    const pc = normalizePostcode(ctx.getProgress().postcode);
    const matches = lookupMpByPostcode(ctx.auMps, pc);
    const mp = matches[Math.min(ctx.getElectorateIdx(), Math.max(0, matches.length - 1))] || null;
    const { body } = buildPolicyLetter(policy, mp, pc);
    copyPolicyText(
      body,
      mp ? `${copyToast} (addressed to ${mp.name})` : copyToast,
      ctx.postHost,
      ctx.showToast,
    );
  });
}
