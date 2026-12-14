/**
 * Pure Australian Federal MP postcode lookup, constituent mailto: drafter,
 * and Civic Mandate points helpers for Masaq's Reach — Sovereign Australia.
 * Zero DOM dependencies — fully unit-testable.
 */
export const CIVIC_POINTS_PER_POLICY = 100;
export function normalizePostcode(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 4)
        return digits;
    return '';
}
export function lookupMpByPostcode(data, rawPostcode) {
    if (!data?.postcodes || !data?.mps)
        return [];
    const pc = normalizePostcode(rawPostcode);
    if (!pc)
        return [];
    const electorates = data.postcodes[pc] || [];
    const matches = [];
    for (const electorate of electorates) {
        const mp = data.mps[electorate];
        if (mp) {
            matches.push({ electorate, ...mp });
        }
    }
    return matches;
}
export function buildPolicyLetter(policy, mp, postcode) {
    const greeting = mp ? `Dear ${mp.name},` : 'Dear Representative,';
    const signoff = mp && postcode
        ? `Kind regards,\nA constituent in ${mp.electorate} (${postcode})`
        : postcode
            ? `Kind regards,\nA constituent (${postcode})`
            : 'Kind regards,\nAn Australian constituent';
    if (policy === 'super_co_invest') {
        return {
            subject: 'Mobilising Australian Superannuation for Sovereign Clean-Grid Compute',
            body: [
                greeting,
                '',
                'Australia has A$4.1 trillion in superannuation, yet roughly 85% of our AI cloud infrastructure is foreign-owned. Instead of subsidising overseas hyperscalers that drain our grid and send profits offshore, I urge you to back National Reconstruction Fund (NRF) and CEFC co-investment with federal anchor compute contracts.',
                '',
                'De-risking clean-firmed, Australian-owned data centres (such as NEXTDC, CDC, Firmus, NCI, and Pawsey) lets Australian super funds (CSC, AustralianSuper, IFM, HESTA) invest within their Best Financial Interests Duty — keeping infrastructure ownership, energy firming, and long-term returns in Australia.',
                '',
                signoff,
            ].join('\n'),
        };
    }
    return {
        subject: 'Support a Scope 2 Clean-Grid Data Centre Mandate for Australia',
        body: [
            greeting,
            '',
            'Australia’s Safeguard Mechanism currently covers Scope 1 emissions only, allowing massive grid-connected AI data centres (>50 MW) to escape emissions caps and prolong coal-fired power stations. I urge you to champion a binding Scope 2 Clean-Grid Data Centre Mandate built on five non-negotiables:',
            '',
            '1. 100% Hourly Clean Additionality: New >50 MW data centres must fund new renewable generation PPAs and firming, never extending coal.',
            '2. Close the Safeguard Loophole: Bring large grid-connected AI data centres (>50 MW) inside the NGER Safeguard Mechanism.',
            '3. Mandatory Energy & Water Disclosure: Require public annual PUE, hourly MWh, and water-use reporting beyond voluntary NABERS.',
            '4. Sovereign Clean-Grid Queue Priority: Prioritise constrained substations (such as Kemps Creek and Sydenham) for clean-firmed Australian operators.',
            '5. Peak-Stress Curtailment & BESS Dispatch: Mandate load-shedding during AEMO peak events so Australian households always come first.',
            '',
            signoff,
        ].join('\n'),
    };
}
export function buildMpMailto(policy, mp, postcode) {
    const { subject, body } = buildPolicyLetter(policy, mp, postcode);
    const href = `mailto:${encodeURIComponent(mp.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return { href, subject, body };
}
export function civicPointsTotal(progress) {
    if (!progress?.drafted)
        return 0;
    return Object.keys(progress.drafted).length * CIVIC_POINTS_PER_POLICY;
}
