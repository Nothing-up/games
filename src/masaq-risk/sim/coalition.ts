/**
 * Coalition of the Willing — Sovereign Australian 1B Student Startup Program.
 *
 * Pure TypeScript module (zero DOM or Node dependencies) powering:
 *   1. The dedicated "Coalition of the Willing" training campaign in Masaq's Reach
 *   2. Real-world partner recruitment emails (mailto + copy + GitHub reach-data links)
 *      for the NRF, NRF Co-Investors, Australian-owned Data Centres, and Australian Universities.
 *
 * Deal structure:
 *   - Student teams across Australian universities build sovereign 1B language model startups
 *   - Each startup receives A$25,000 in compute credits at an Australian-owned data centre
 *   - Valuation: A$250,000 -> Investors receive a 10% equity stake for A$25,000
 *   - Capital: Existing NRF co-investors provide private capital matched 1:1 by the NRF
 *   - Technical stack: Nothing Up + Ends of Invention (1B training, charter, consented corpus,
 *     tool calling, harness, and safety)
 *
 * Exported to `https://github.com/Nothing-up/reach-data` as `coalition/au-universities.json`.
 */

import { AU_DATACENTRES, type AuDataCentreRecord as AuDatacentreSpec } from './auDatacentres.ts';
import { NRF_CO_INVESTORS, type NrfInvestorSpec } from './nrfInvestors.ts';

export type CoalitionPillarId = 'nrf' | 'investors' | 'datacentres' | 'universities';

export interface AuUniversitySpec {
  id: string;
  name: string;
  short: string;
  state: 'NSW' | 'VIC' | 'ACT' | 'QLD' | 'WA' | 'SA' | 'TAS' | 'NT';
  hubName: string;
  strengths: string;
  website: string;
  contactUrl: string;
  emailHint: string;
  checked: string;
}

export interface CoalitionDcContact {
  id: string;
  name: string;
  operator: string;
  state: string;
  cooling: string;
  tflopsPerW: number;
  emailHint: string;
  contactUrl: string;
}

export interface CoalitionOutreachDraft {
  senderName?: string;
  senderRole?: string;
  cohortSize?: string;
}

export const COALITION_DEAL_TERMS = {
  creditAud: 25_000,
  valuationAud: 250_000,
  equityPct: 10,
  modelSize: '1B',
  nrfMatchRatio: '1:1',
  stackName: 'Nothing Up · Ends of Invention',
} as const;

export const REACH_COALITION_URL =
  'https://github.com/Nothing-up/reach-data/blob/main/coalition/au-universities.json';
export const REACH_COALITION_ISSUE_BASE =
  'https://github.com/Nothing-up/reach-data/issues/new';

const CHECKED = '2026-11-30';

export const NRF_COALITION_CONTACT = {
  name: 'National Reconstruction Fund Corporation (NRFC)',
  short: 'NRF Board',
  emailHint: 'enquiries@nrf.gov.au',
  contactUrl: 'https://www.nrf.gov.au/contact-us',
  website: 'https://www.nrf.gov.au/',
};

export const AU_UNIVERSITIES: AuUniversitySpec[] = [
  {
    id: 'uts',
    name: 'University of Technology Sydney (UTS)',
    short: 'UTS',
    state: 'NSW',
    hubName: 'UTS Startups & Australian AI Institute',
    strengths: 'Australia’s largest student startup community (500+ active student ventures) with strong applied AI labs.',
    website: 'https://www.uts.edu.au/',
    contactUrl: 'https://startups.uts.edu.au/',
    emailHint: 'startups@uts.edu.au',
    checked: CHECKED,
  },
  {
    id: 'unsw',
    name: 'UNSW Sydney',
    short: 'UNSW',
    state: 'NSW',
    hubName: 'UNSW Founders & UNSW AI Institute',
    strengths: 'Deep engineering & computer science pipeline with established student pre-accelerator and seed pathways.',
    website: 'https://www.unsw.edu.au/',
    contactUrl: 'https://www.unswfounders.com/',
    emailHint: 'founders@unsw.edu.au',
    checked: CHECKED,
  },
  {
    id: 'usyd',
    name: 'University of Sydney',
    short: 'USYD',
    state: 'NSW',
    hubName: 'INCUBATE & Sydney AI Centre',
    strengths: 'Australia’s flagship university startup accelerator (INCUBATE) and strong biomedical/legal AI research.',
    website: 'https://www.sydney.edu.au/',
    contactUrl: 'https://incubate.org.au/',
    emailHint: 'hello@incubate.org.au',
    checked: CHECKED,
  },
  {
    id: 'unimelb',
    name: 'University of Melbourne',
    short: 'UniMelb',
    state: 'VIC',
    hubName: 'Melbourne Accelerator Program (MAP) & Melbourne Connect',
    strengths: 'Top-ranked university accelerator in Australia with deep links to Victorian super funds and health/science corpora.',
    website: 'https://www.unimelb.edu.au/',
    contactUrl: 'https://www.themap.co/',
    emailHint: 'map-info@unimelb.edu.au',
    checked: CHECKED,
  },
  {
    id: 'monash',
    name: 'Monash University',
    short: 'Monash',
    state: 'VIC',
    hubName: 'Monash Generator & Monash Data Futures Institute',
    strengths: 'Large engineering & data science cohort with strong industry commercialisation programs in Melbourne.',
    website: 'https://www.monash.edu/',
    contactUrl: 'https://www.monash.edu/entrepreneurship',
    emailHint: 'generator@monash.edu',
    checked: CHECKED,
  },
  {
    id: 'rmit',
    name: 'RMIT University',
    short: 'RMIT',
    state: 'VIC',
    hubName: 'RMIT Activator & Centre for Industrial AI',
    strengths: 'Hands-on builder culture connecting design, software engineering, and applied industry AI startups.',
    website: 'https://www.rmit.edu.au/',
    contactUrl: 'https://www.rmit.edu.au/partner/hubs/activator',
    emailHint: 'activator@rmit.edu.au',
    checked: CHECKED,
  },
  {
    id: 'anu',
    name: 'Australian National University (ANU)',
    short: 'ANU',
    state: 'ACT',
    hubName: 'ANU School of Computing & NCI Canberra Partner',
    strengths: 'Co-located with NCI Australia in Canberra; deep expertise in AI safety, cybernetics, and public-interest models.',
    website: 'https://www.anu.edu.au/',
    contactUrl: 'https://comp.anu.edu.au/',
    emailHint: 'innovation@anu.edu.au',
    checked: CHECKED,
  },
  {
    id: 'uq',
    name: 'University of Queensland (UQ)',
    short: 'UQ',
    state: 'QLD',
    hubName: 'UQ Ventures (ilab Accelerator)',
    strengths: 'Long-running deep-tech student accelerator in Brisbane with agriculture, climate, and biotech AI strengths.',
    website: 'https://www.uq.edu.au/',
    contactUrl: 'https://ventures.uq.edu.au/',
    emailHint: 'ventures@uq.edu.au',
    checked: CHECKED,
  },
  {
    id: 'qut',
    name: 'Queensland University of Technology (QUT)',
    short: 'QUT',
    state: 'QLD',
    hubName: 'QUT Foundry & Centre for Robotics / Data Science',
    strengths: 'Practical robotics, computer vision, and student venture studio right in Brisbane.',
    website: 'https://www.qut.edu.au/',
    contactUrl: 'https://www.qut.edu.au/about/qut-foundry',
    emailHint: 'foundry@qut.edu.au',
    checked: CHECKED,
  },
  {
    id: 'adelaide',
    name: 'Adelaide University (AIML)',
    short: 'Adelaide / AIML',
    state: 'SA',
    hubName: 'Australian Institute for Machine Learning (AIML) & ThincLab',
    strengths: 'Home to Australia’s premier machine learning institute at Lot Fourteen on a 75%+ renewable SA grid.',
    website: 'https://www.adelaide.edu.au/aiml/',
    contactUrl: 'https://www.adelaide.edu.au/thinclab/',
    emailHint: 'aiml@adelaide.edu.au',
    checked: CHECKED,
  },
  {
    id: 'uwa_curtin',
    name: 'UWA & Curtin University (WA Innovation)',
    short: 'UWA / Curtin',
    state: 'WA',
    hubName: 'Pawsey Supercomputing Partners & WA Data Science Innovation Hub',
    strengths: 'Anchored alongside Pawsey in Perth with strong mining-tech, radio-astronomy, and ocean-tech AI talent.',
    website: 'https://wadsih.org.au/',
    contactUrl: 'https://wadsih.org.au/about/contact/',
    emailHint: 'wadsih@curtin.edu.au',
    checked: CHECKED,
  },
  {
    id: 'utas',
    name: 'University of Tasmania (UTAS)',
    short: 'UTAS',
    state: 'TAS',
    hubName: 'Enterprize Tasmania & Hydro-Backed AI Research',
    strengths: 'Direct access to Tasmania’s ~100% hydro/wind clean compute (Firmus) and marine/climate science datasets.',
    website: 'https://www.utas.edu.au/',
    contactUrl: 'https://www.utas.edu.au/research/industry-and-innovation',
    emailHint: 'research.partnerships@utas.edu.au',
    checked: CHECKED,
  },
  {
    id: 'cdu',
    name: 'Charles Darwin University (CDU)',
    short: 'CDU',
    state: 'NT',
    hubName: 'CDU Northern Australia AI & Subsea Gateway',
    strengths: 'Northern Australia hub connected to Darwin’s international subsea cables and First Nations language stewardship.',
    website: 'https://www.cdu.edu.au/',
    contactUrl: 'https://www.cdu.edu.au/research-and-innovation',
    emailHint: 'research@cdu.edu.au',
    checked: CHECKED,
  },
];

const DC_EMAIL_HINTS: Record<string, { email: string; url: string }> = {
  'NEXTDC': { email: 'sales@nextdc.com', url: 'https://www.nextdc.com/contact-us' },
  'CDC Data Centres': { email: 'enquiries@cdcdc.com.au', url: 'https://cdcdc.com.au/contact/' },
  'Firmus Technologies': { email: 'hello@firmus.co', url: 'https://www.firmus.co/contact' },
  'NCI Australia': { email: 'help@nci.org.au', url: 'https://nci.org.au/about-us/contact-us' },
  'Pawsey': { email: 'help@pawsey.org.au', url: 'https://pawsey.org.au/contact/' },
  'ResetData': { email: 'hello@resetdata.com.au', url: 'https://www.resetdata.com.au/contact' },
  'Macquarie Data Centres': { email: 'enquiries@macquariedatacentres.com', url: 'https://macquariedatacentres.com/contact/' },
  'Sharon AI': { email: 'contact@sharonai.com', url: 'https://www.sharonai.com/' },
  'Vault Cloud': { email: 'enquiries@vaultcloud.com.au', url: 'https://vaultcloud.com.au/contact/' },
  'DUG Technology': { email: 'info@dug.com', url: 'https://dug.com/contact/' },
};

/** Deduplicated Australian-owned / super-backed data centre operators eligible for the Coalition. */
export const COALITION_AU_DCS: CoalitionDcContact[] = (() => {
  const seen = new Set<string>();
  const out: CoalitionDcContact[] = [];
  for (const dc of AU_DATACENTRES) {
    if (dc.ownership === 'foreign_us_cloud_act') continue;
    const key = dc.operator.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const hint = Object.entries(DC_EMAIL_HINTS).find(([k]) =>
      dc.operator.toLowerCase().includes(k.toLowerCase()) || dc.name.toLowerCase().includes(k.toLowerCase()),
    )?.[1];
    out.push({
      id: dc.id,
      name: dc.name,
      operator: dc.operator,
      state: dc.state,
      cooling: dc.cooling,
      tflopsPerW: dc.tflopsPerW.value,
      emailHint: hint?.email || dc.outreach.emailHint || 'enquiries@nothingup.org',
      contactUrl: hint?.url || dc.outreach.contactUrl || dc.tflopsPerW.url,
    });
  }
  return out;
})();

function signOff(draft: CoalitionOutreachDraft): string[] {
  const sender = (draft.senderName || 'A Masaq’s Reach Player & Australian AI Supporter').trim();
  const role = (draft.senderRole || '').trim();
  return [
    'Kind regards,',
    role ? `${sender} · ${role}` : sender,
    `Sent via Masaq’s Reach — Coalition of the Willing (${REACH_COALITION_URL})`,
  ];
}

export function buildNrfCoalitionMailto(draft: CoalitionOutreachDraft = {}): {
  subject: string;
  body: string;
  href: string;
} {
  const cohort = (draft.cohortSize || '100').trim();
  const subject = `Coalition of the Willing: 1:1 NRF Matching for ${cohort} Australian University 1B AI Startups`;
  const body = [
    'Dear National Reconstruction Fund Corporation (NRFC) Investment Team,',
    '',
    'We are building an Australian Coalition of the Willing — uniting existing NRF co-investors, Australian universities, Australian-owned data centres, and Nothing Up (Ends of Invention) — to launch a national cohort of sovereign 1B language model startups built by university students.',
    '',
    'How the Coalition structure fits the NRFC mandate:',
    `• Commercial Equity Return (Not a Grant): Each student AI startup is valued at A$250,000 and receives A$25,000 in onshore Australian data-centre compute credits in exchange for a 10% equity stake.`,
    `• 1:1 NRF Matching Alongside Proven Co-Investors: Existing NRF co-investors anchor the private capital tranche for a pooled cohort (e.g. ${cohort} startups = A$${((Number(cohort) || 100) * 0.025).toFixed(2)}M total), matched 1:1 by the NRF.`,
    '• 100% Onshore Capital Loop: Credits are spent exclusively inside Australian-owned data centres (NEXTDC, CDC, Firmus, NCI, Pawsey, ResetData), keeping sovereign compute utilisation and IP in Australia.',
    '• Ends of Invention 1B Stack: Every team works with Nothing Up and Ends of Invention to train a right-sized 1B model and configure its charter, consented corpus, tool calling, harness, and safety.',
    '',
    'Could we arrange a brief conversation with the Critical Technologies team on co-anchoring the 1:1 NRF matching pool alongside your existing co-investment partners?',
    '',
    ...signOff(draft),
  ].join('\n');
  const href = `mailto:${encodeURIComponent(NRF_COALITION_CONTACT.emailHint)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, href };
}

export function buildCoalitionInvestorMailto(
  inv: NrfInvestorSpec,
  draft: CoalitionOutreachDraft = {},
): { subject: string; body: string; href: string } {
  const cohort = (draft.cohortSize || '100').trim();
  const deals = inv.nrfCoInvestments.map((d) => d.company).join(', ');
  const subject = `Coalition of the Willing: 10% Equity in Australian University 1B AI Startups (1:1 NRF Match) — ${inv.short}`;
  const body = [
    `Dear ${inv.name} Team,`,
    '',
    `Because ${inv.short} has already co-invested alongside the National Reconstruction Fund (${deals}), we are inviting you to join Australia’s Coalition of the Willing for University Language Model Startups.`,
    '',
    'The Coalition Model:',
    `• Standardised Seed Terms: Student founders across Australian universities build sovereign 1B language model startups valued at A$250,000. Investors provide A$25,000 (matched 1:1 with the NRF across a ${cohort}-startup cohort) for a 10% equity stake per startup.`,
    '• Zero Offshore Cloud Leakage: The A$25,000 is deployed as onshore compute credits at participating Australian-owned data centres (NEXTDC, CDC, Firmus, NCI, Pawsey).',
    '• Built with Nothing Up & Ends of Invention: Student teams train their 1B models using Ends of Invention — configuring domain charter, consented corpus, tool calling, agent harness, and safety from day one.',
    '',
    'Instead of betting on one expensive frontier lab, your syndicate gains diversified 10% stakes across an entire generation of Australian-owned 1B AI startups — with 1:1 NRF leverage.',
    '',
    'Would you be open to a 20-minute briefing on joining the Coalition of the Willing investor syndicate?',
    '',
    ...signOff(draft),
  ].join('\n');
  const href = `mailto:${encodeURIComponent(inv.emailHint)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, href };
}

export function buildCoalitionDcMailto(
  dc: CoalitionDcContact,
  draft: CoalitionOutreachDraft = {},
): { subject: string; body: string; href: string } {
  const cohort = (draft.cohortSize || '100').trim();
  const subject = `Coalition of the Willing: A$25k Onshore Compute Credit Partner for AU University 1B AI Startups — ${dc.operator}`;
  const body = [
    `Dear ${dc.operator} Partnerships Team,`,
    '',
    `We are assembling an Australian Coalition of the Willing — pairing NRF co-investors (1:1 NRF matched), Australian universities, and Nothing Up (Ends of Invention) — to fund ${cohort} student-founded 1B language model startups across Australia.`,
    '',
    `Why we’d love ${dc.operator} (${dc.name}) on board as an Australian-owned compute partner:`,
    '• Guaranteed Onshore Utilisation: Every startup receives A$25,000 in sovereign compute credits redeemable strictly at participating Australian-owned data centres — no capital leaks to US hyperscalers.',
    '• Early Pipeline of Homegrown AI Customers: Student teams train their 1B models, tool-calling harnesses, and safety layers on your infrastructure from day one via Ends of Invention.',
    '• Public Efficiency Recognition: Participating Australian operators are showcased in our open registry (datacentres/au.json) with verified TFLOP/s per Watt and clean energy metrics.',
    '',
    `Would ${dc.operator} be open to partnering on wholesale / off-peak A$25k compute credit blocks for the inaugural Australian University 1B AI cohort?`,
    '',
    ...signOff(draft),
  ].join('\n');
  const href = `mailto:${encodeURIComponent(dc.emailHint)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, href };
}

export function buildCoalitionUniMailto(
  uni: AuUniversitySpec,
  draft: CoalitionOutreachDraft = {},
): { subject: string; body: string; href: string } {
  const subject = `Coalition of the Willing: A$25k Sovereign AI Compute & 1B Model Startup Program for ${uni.short} Students`;
  const body = [
    `Dear ${uni.hubName} Team (${uni.name}),`,
    '',
    `We are inviting ${uni.name} to join an Australia-wide Coalition of the Willing giving university students a direct, sovereign launchpad to build their own 1B language model startups.`,
    '',
    `What ${uni.short} student founders receive:`,
    '• A$25,000 in Australian Data-Centre Compute Credits: Funded by existing NRF co-investors matched 1:1 by the National Reconstruction Fund, redeemable at Australian-owned data centres.',
    '• Clean, Standardised Terms: A$250,000 valuation (10% equity stake for the A$25,000 compute investment) with founder-friendly university IP terms so students can ship quickly.',
    '• Hands-On 1B Model Training with Nothing Up & Ends of Invention: Students work directly with the Nothing Up team using Ends of Invention to train a 1B model and configure its charter, consented corpus, functionality, tool calling, harness, and safety.',
    '',
    `With ${uni.short}’s strengths (${uni.strengths}), your students would be ideal founding teams for the inaugural Australian cohort.`,
    '',
    'Would you be open to a quick call to bring this program to your student founders?',
    '',
    ...signOff(draft),
  ].join('\n');
  const href = `mailto:${encodeURIComponent(uni.emailHint)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, href };
}

export function buildCoalitionIssueUrl(partnerName?: string): string {
  const title = partnerName
    ? `[Coalition] Join / Update ${partnerName}`
    : '[Coalition] Add Australian university, investor, or data centre partner';
  const params = new URLSearchParams({
    template: 'coalition-partner.yml',
    title,
    labels: 'coalition,data-update',
  });
  if (partnerName) params.set('partner_name', partnerName);
  return `${REACH_COALITION_ISSUE_BASE}?${params.toString()}`;
}

export { AU_DATACENTRES, NRF_CO_INVESTORS };
export type { AuDatacentreSpec, NrfInvestorSpec };
