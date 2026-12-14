/**
 * Cited provenance metadata for every topbar metric and policy concept in Masaq's Reach — Sovereign Australia.
 * Mirrors the schema exported to https://github.com/Nothing-up/reach-data.
 */

export interface MetricCitation {
  id: string;
  title: string;
  kind: 'official' | 'reported' | 'estimate';
  source: string;
  url: string;
  checked: string;
  explanation: string;
  issueUrl: string;
}

const ISSUE_BASE = 'https://github.com/Nothing-up/reach-data/issues/new?template=data-correction.yml';

export const METRIC_CITATIONS: Record<string, MetricCitation> = {
  sovereignGw: {
    id: 'sovereignGw',
    title: 'Australian Sovereign Compute (GW)',
    kind: 'reported',
    source: 'country-ai.json (1.6 GW total AU DC) & ACS Information Age (Oct 2026)',
    url: 'https://ia.acs.org.au/article/2026/australia-s-top-supercomputer-may-see--closure--if-not-replaced.html',
    checked: '2026-11-17',
    explanation:
      'Australia holds ~1.6 GW nominal DC power, mostly US hyperscalers. NCI Canberra reported 120 next-gen GPUs against 3× demand (<5 MW); 0.05 GW is a rounded baseline covering NCI, Pawsey & local sovereign racks.',
    issueUrl: `${ISSUE_BASE}&field=dc_gw`,
  },
  cleanGrid: {
    id: 'cleanGrid',
    title: 'Australian Clean Electricity Share (%)',
    kind: 'official',
    source: 'DCCEEW Australian Energy Update / Ember (country-ai.json)',
    url: 'https://www.energy.gov.au/publications/australian-energy-update',
    checked: '2026-11-17',
    explanation:
      'Starting grid mix: 20% solar + 14% wind + 4% hydro = 38% clean (vs. 43% coal, 16% gas, 2% oil, 1% biomass). Federal target is 82% renewables by 2030.',
    issueUrl: `${ISSUE_BASE}&field=clean_grid_pct`,
  },
  usDependency: {
    id: 'usDependency',
    title: 'US Cloud & Frontier API Dependency (%)',
    kind: 'estimate',
    source: 'Masaq’ Reach Sovereignty Model (Modeled Estimate)',
    url: 'https://github.com/Nothing-up/reach-data',
    checked: '2026-11-30',
    explanation:
      'Modeled estimate (not an official ABS statistic): reflects ~80–85% of Australian commercial cloud/AI workloads running on US-headquartered hyperscalers (AWS, Microsoft Azure, Google Cloud, OpenAI/Anthropic).',
    issueUrl: `${ISSUE_BASE}&field=us_dependency_pct`,
  },
  treasury: {
    id: 'treasury',
    title: 'Deployable Sovereign Capital (A$B)',
    kind: 'official',
    source: 'Australian Budget Papers, NRF Act 2023 & APRA Superannuation Stats',
    url: 'https://www.nrf.gov.au/',
    checked: '2026-11-30',
    explanation:
      'Commonwealth receipts ~A$715B/yr (mostly committed). Training 1 starts with A$5.0B uncommitted public seed (NRF Critical Tech A$1B + Renewables A$3B + FMIA/CEFC); unlock Superannuation Co-Investment to mobilise Australia’s A$4.1T super pool.',
    issueUrl: `${ISSUE_BASE}&field=public_seed_uncommitted_b`,
  },
  ppa: {
    id: 'ppa',
    title: 'What is a Clean PPA?',
    kind: 'official',
    source: 'Clean Energy Council / AEMO ISP',
    url: 'https://aemo.com.au/energy-systems/major-publications/integrated-system-plan-isp',
    checked: '2026-11-30',
    explanation:
      'A Power Purchase Agreement (PPA) is a 7–15 year contract financing NEW solar/wind + battery firming ("additionality") so data centres don’t extend coal plants. Real projects take 1–4 years to build.',
    issueUrl: `${ISSUE_BASE}&field=energy_pipeline`,
  },
  scope2: {
    id: 'scope2',
    title: 'Scope 2 Clean-Grid Data Centre Mandate',
    kind: 'official',
    source: 'NGER Safeguard Mechanism (Scope 1 only) & NABERS for Data Centres',
    url: 'https://www.dcceew.gov.au/climate-change/emissions-reporting/national-greenhouse-energy-reporting-scheme/safeguard-mechanism',
    checked: '2026-11-30',
    explanation:
      'Australia’s Safeguard Mechanism only caps Scope 1 (on-site) emissions, so large grid-connected data centres (Scope 2) currently escape it. Enacting a Scope 2 Mandate requires new >50 MW DCs to bring matching firm clean PPAs.',
    issueUrl: `${ISSUE_BASE}&field=scope2_mandate`,
  },
  tflopsPerW: {
    id: 'tflopsPerW',
    title: 'Australian Fleet Efficiency (TFLOP/s per W → ExaFLOPs)',
    kind: 'estimate',
    source: 'Nothing Up Open AU Data Centre Registry (datacentres/au.json)',
    url: 'https://github.com/Nothing-up/reach-data',
    checked: '2026-11-30',
    explanation:
      'Effective AI compute = Sovereign GW × TFLOP/s per W × 1,000 (ExaFLOPs). Starts at 1.00 TF/W across legacy racks; boost it by adopting the Ends of Inventions Open Efficiency Framework, liquid-cooled AU DCs, and Scope 2 PUE standards so Australia needs far fewer gigawatts.',
    issueUrl: 'https://github.com/Nothing-up/reach-data/issues/new?template=dc-efficiency.yml',
  },
};
