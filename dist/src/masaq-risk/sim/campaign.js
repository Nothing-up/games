export const TOTAL_AU_FEDERAL_SEATS = 150;
export function sanitizeRefSlug(raw) {
    return String(raw || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40);
}
export function parseCampaignParams(search) {
    const sp = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const ref = sanitizeRefSlug(sp.get('ref'));
    const rawFocus = String(sp.get('focus') || '').trim().toLowerCase();
    const focus = rawFocus === 'scope2' || rawFocus === 'super' || rawFocus === 'megawatts' ? rawFocus : null;
    return { ref, focus };
}
export function makeAnonCampaignEvent(input) {
    const day = (input.now || new Date()).toISOString().slice(0, 10);
    const out = {
        ref: sanitizeRefSlug(input.ref) || 'direct',
        event: input.event,
        day,
    };
    if (input.policy)
        out.policy = input.policy;
    if (input.electorate) {
        // Only allow clean electorate name characters — never emails or street addresses
        const cleanElec = String(input.electorate)
            .replace(/[^A-Za-z0-9'\-\s]/g, '')
            .trim()
            .slice(0, 48);
        if (cleanElec)
            out.electorate = cleanElec;
    }
    return out;
}
export function buildCampaignUrl(origin, ref, focus) {
    const base = `${origin.replace(/\/+$/, '')}/play/masaq-risk`;
    const sp = new URLSearchParams();
    const cleanRef = sanitizeRefSlug(ref);
    if (cleanRef)
        sp.set('ref', cleanRef);
    if (focus)
        sp.set('focus', focus);
    const qs = sp.toString();
    return qs ? `${base}?${qs}` : base;
}
export function buildShareLinks(input) {
    const focus = input.policy === 'scope2_mandate' ? 'scope2' : 'super';
    const url = buildCampaignUrl(input.origin, input.ref, focus);
    const seat = input.electorate ? ` in ${input.electorate}` : '';
    const text = input.policy === 'scope2_mandate'
        ? `I just drafted a constituent email to my Federal MP${seat} backing Australia’s 5-point Scope 2 Clean-Grid Data Centre Mandate. Run the 2026–2031 sovereign grid sim for your electorate:`
        : `I just drafted a constituent email to my Federal MP${seat} to mobilise Australian superannuation for sovereign clean-grid compute. Test your electorate in the 2026–2031 sim:`;
    const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    const blueskyHref = `https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`;
    return { url, text, xHref, blueskyHref };
}
export function buildEmbedSnippet(origin, ref, focus) {
    const url = buildCampaignUrl(origin, ref, focus);
    return `<iframe src="${url}" title="Masaq’s Reach — Sovereign Australia AI Grid Simulator" width="100%" height="680" style="border:1px solid #334155;border-radius:10px;" loading="lazy"></iframe>`;
}
export function aggregateCampaignEvents(events, refFilter) {
    const cleanFilter = sanitizeRefSlug(refFilter);
    const filtered = cleanFilter ? events.filter((e) => e.ref === cleanFilter) : events;
    let simsStarted = 0;
    let mpLookups = 0;
    let emailsDrafted = 0;
    let scope2Enacted = 0;
    let superEnacted = 0;
    const elecMap = new Map();
    for (const e of filtered) {
        if (e.event === 'sim_started')
            simsStarted++;
        else if (e.event === 'mp_lookup')
            mpLookups++;
        else if (e.event === 'email_drafted')
            emailsDrafted++;
        else if (e.event === 'policy_enacted') {
            if (e.policy === 'scope2_mandate')
                scope2Enacted++;
            if (e.policy === 'super_co_invest')
                superEnacted++;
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
export function buildCitableSummary(summary) {
    const scopeLabel = summary.ref === 'all' ? 'Masaq’s Reach — Sovereign Australia' : `campaign "${summary.ref}"`;
    return [
        `Reader Simulation Snapshot (${scopeLabel}):`,
        `• ${summary.simsStarted} simulations started · ${summary.mpLookups} Federal MP postcode lookups · ${summary.emailsDrafted} constituent emails drafted`,
        `• Policy levers enacted in-sim: ${summary.scope2Enacted} Scope 2 Clean-Grid Mandate · ${summary.superEnacted} Superannuation Co-Investment`,
        `• Electorate reach: ${summary.uniqueElectorates.length} / ${summary.totalFederalSeats} Australian federal electorates`,
        `Source: Anonymised electorate-only aggregates (zero PII) via Masaq’s Reach.`,
    ].join('\n');
}
