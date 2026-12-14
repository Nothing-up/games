/**
 * Phase 2: Pure campaign referral (?ref= & ?focus=), X/Bluesky share cards,
 * PII-free anonymised event schema, and Journalist Reader-Insights aggregator.
 * Zero DOM dependencies — fully unit-testable.
 */
import type { CivicPolicyKey } from './civicMp.ts';

export type CampaignFocus = 'scope2' | 'super' | 'megawatts';
export type CampaignEventKind = 'sim_started' | 'policy_enacted' | 'mp_lookup' | 'email_drafted';

export interface CampaignParams {
  ref: string;
  focus: CampaignFocus | null;
}

export interface AnonCampaignEvent {
  ref: string;
  event: CampaignEventKind;
  policy?: CivicPolicyKey | 'clean_ppa';
  electorate?: string;
  day: string; // YYYY-MM-DD (no exact timestamp for privacy)
}

export interface CampaignSummary {
  ref: string;
  totalEvents: number;
  simsStarted: number;
  mpLookups: number;
  emailsDrafted: number;
  scope2Enacted: number;
  superEnacted: number;
  uniqueElectorates: string[];
  electorateCounts: { electorate: string; count: number }[];
  totalFederalSeats: number;
}

export const TOTAL_AU_FEDERAL_SEATS = 150;

export function sanitizeRefSlug(raw: string | null | undefined): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

export function parseCampaignParams(search: string): CampaignParams {
  const sp = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const ref = sanitizeRefSlug(sp.get('ref'));
  const rawFocus = String(sp.get('focus') || '').trim().toLowerCase();
  const focus: CampaignFocus | null =
    rawFocus === 'scope2' || rawFocus === 'super' || rawFocus === 'megawatts' ? rawFocus : null;
  return { ref, focus };
}

export function makeAnonCampaignEvent(input: {
  ref?: string;
  event: CampaignEventKind;
  policy?: CivicPolicyKey | 'clean_ppa';
  electorate?: string;
  now?: Date;
}): AnonCampaignEvent {
  const day = (input.now || new Date()).toISOString().slice(0, 10);
  const out: AnonCampaignEvent = {
    ref: sanitizeRefSlug(input.ref) || 'direct',
    event: input.event,
    day,
  };
  if (input.policy) out.policy = input.policy;
  if (input.electorate) {
    // Only allow clean electorate name characters — never emails or street addresses
    const cleanElec = String(input.electorate)
      .replace(/[^A-Za-z0-9'\-\s]/g, '')
      .trim()
      .slice(0, 48);
    if (cleanElec) out.electorate = cleanElec;
  }
  return out;
}

export function buildCampaignUrl(origin: string, ref?: string, focus?: CampaignFocus | null): string {
  const base = `${origin.replace(/\/+$/, '')}/play/masaq-risk`;
  const sp = new URLSearchParams();
  const cleanRef = sanitizeRefSlug(ref);
  if (cleanRef) sp.set('ref', cleanRef);
  if (focus) sp.set('focus', focus);
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

export function buildShareLinks(input: {
  origin: string;
  ref?: string;
  policy: CivicPolicyKey;
  electorate?: string;
  mpName?: string;
}): {
  url: string;
  text: string;
  xHref: string;
  blueskyHref: string;
} {
  const focus: CampaignFocus = input.policy === 'scope2_mandate' ? 'scope2' : 'super';
  const url = buildCampaignUrl(input.origin, input.ref, focus);
  const seat = input.electorate ? ` in ${input.electorate}` : '';
  const text =
    input.policy === 'scope2_mandate'
      ? `I just drafted a constituent email to my Federal MP${seat} backing Australia’s 5-point Scope 2 Clean-Grid Data Centre Mandate. Run the 2026–2031 sovereign grid sim for your electorate:`
      : `I just drafted a constituent email to my Federal MP${seat} to mobilise Australian superannuation for sovereign clean-grid compute. Test your electorate in the 2026–2031 sim:`;

  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  const blueskyHref = `https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`;
  return { url, text, xHref, blueskyHref };
}

export function buildEmbedSnippet(origin: string, ref?: string, focus?: CampaignFocus | null): string {
  const url = buildCampaignUrl(origin, ref, focus);
  return `<iframe src="${url}" title="Masaq’s Reach — Sovereign Australia AI Grid Simulator" width="100%" height="680" style="border:1px solid #334155;border-radius:10px;" loading="lazy"></iframe>`;
}

export function aggregateCampaignEvents(
  events: AnonCampaignEvent[],
  refFilter?: string,
): CampaignSummary {
  const cleanFilter = sanitizeRefSlug(refFilter);
  const filtered = cleanFilter ? events.filter((e) => e.ref === cleanFilter) : events;

  let simsStarted = 0;
  let mpLookups = 0;
  let emailsDrafted = 0;
  let scope2Enacted = 0;
  let superEnacted = 0;
  const elecMap = new Map<string, number>();

  for (const e of filtered) {
    if (e.event === 'sim_started') simsStarted++;
    else if (e.event === 'mp_lookup') mpLookups++;
    else if (e.event === 'email_drafted') emailsDrafted++;
    else if (e.event === 'policy_enacted') {
      if (e.policy === 'scope2_mandate') scope2Enacted++;
      if (e.policy === 'super_co_invest') superEnacted++;
    }
    if (e.electorate) {
      elecMap.set(e.electorate, (elecMap.get(e.electorate) || 0) + 1);
    }
  }

  const electorateCounts = [...elecMap.entries()]
    .map(([electorate, count]) => ({ electorate, count }))
    .sort((a, b) => b.count - a.count || a.electorate.localeCompare(b.electorate));

  return {
    ref: cleanFilter || 'all',
    totalEvents: filtered.length,
    simsStarted,
    mpLookups,
    emailsDrafted,
    scope2Enacted,
    superEnacted,
    uniqueElectorates: electorateCounts.map((x) => x.electorate),
    electorateCounts,
    totalFederalSeats: TOTAL_AU_FEDERAL_SEATS,
  };
}

export function buildCitableSummary(summary: CampaignSummary): string {
  const scopeLabel = summary.ref === 'all' ? 'Masaq’s Reach — Sovereign Australia' : `campaign "${summary.ref}"`;
  return [
    `Reader Simulation Snapshot (${scopeLabel}):`,
    `• ${summary.simsStarted} simulations started · ${summary.mpLookups} Federal MP postcode lookups · ${summary.emailsDrafted} constituent emails drafted`,
    `• Policy levers enacted in-sim: ${summary.scope2Enacted} Scope 2 Clean-Grid Mandate · ${summary.superEnacted} Superannuation Co-Investment`,
    `• Electorate reach: ${summary.uniqueElectorates.length} / ${summary.totalFederalSeats} Australian federal electorates`,
    `Source: Anonymised electorate-only aggregates (zero PII) via Masaq’s Reach.`,
  ].join('\n');
}
