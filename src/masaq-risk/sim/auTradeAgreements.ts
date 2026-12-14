/**
 * Open, citation-enforced registry of Australia's bilateral & plurilateral trade agreements
 * with all 70 charted nations, plus the Diplomacy Screen trade-off negotiation engine
 * ("offer more Pilbara lithium for more X").
 *
 * Exported to `Nothing-up/reach-data/trade-agreements/au.json` so contributors can submit
 * DFAT / treaty updates via Pull Request or GitHub Issue.
 *
 * Pure TypeScript with zero DOM or Node dependencies.
 */
import type {
  AustraliaState,
  CountryId,
  CountryNode,
  NegotiationGetId,
  NegotiationGiveId,
  NegotiationTier,
  SupplyLink,
} from './types.ts';

export type MetricKind = 'official' | 'reported' | 'estimate';

export interface ProvenanceMetric {
  value: number;
  unit: string;
  kind: MetricKind;
  label: string;
  source: string;
  url: string;
  checked: string;
}

export type AgreementStatus = 'in_force' | 'signed' | 'negotiating' | 'framework' | 'sanctioned';

export interface TradeAgreementRecord {
  id: string;
  name: string;
  short: string;
  kind: 'bilateral_fta' | 'plurilateral_fta' | 'digital_pact' | 'minerals_compact' | 'security_tech' | 'sanctions';
  status: AgreementStatus;
  year: string;
  /** ISO-2 lowercase country codes covered (excluding 'au'). */
  partners: CountryId[];
  /** Key Australian exports leveraged under this agreement. */
  auExports: string[];
  /** Key partner exports / AI supply-chain leverage. */
  partnerLeverage: string[];
  /** Clauses most relevant to sovereign AI, critical minerals, or digital trade. */
  sovereigntyNote: string;
  source: string;
  url: string;
  checked: string;
}

export interface BilateralTradeSummary {
  cc: CountryId;
  twoWayTradeAudB: ProvenanceMetric;
  topAuExports: string[];
  topPartnerExports: string[];
  negotiationStance: string;
}

const CHECKED = '2026-11-30';
export const REACH_DATA_REPO = 'https://github.com/Nothing-up/reach-data';
export const REACH_TRADE_URL = `${REACH_DATA_REPO}/blob/main/trade-agreements/au.json`;
export const REACH_TRADE_ISSUE_URL = `${REACH_DATA_REPO}/issues/new?template=data-correction.yml&country=trade-agreements/au.json`;

const DFAT_FTA = 'https://www.dfat.gov.au/trade/agreements/in-force';
const DFAT_NEG = 'https://www.dfat.gov.au/trade/agreements/negotiations';
const DFAT_STATS = 'https://www.dfat.gov.au/trade/resources/trade-and-investment-glance';

function m(
  value: number,
  unit: string,
  kind: MetricKind,
  label: string,
  source: string,
  url: string,
): ProvenanceMetric {
  return { value, unit, kind, label, source, url, checked: CHECKED };
}

export const EU_MEMBERS: CountryId[] = [
  'nl', 'de', 'fr', 'es', 'it', 'se', 'fi', 'ie', 'be', 'pl', 'at', 'cz', 'dk', 'pt',
  'gr', 'hu', 'ro', 'bg', 'sk', 'hr', 'si', 'ee', 'lv', 'lt', 'lu',
];

export const AU_TRADE_AGREEMENTS: TradeAgreementRecord[] = [
  // ── Bilateral FTAs & Strategic Compacts ────────────────────────────────────
  {
    id: 'ausfta',
    name: 'Australia–United States Free Trade Agreement (AUSFTA)',
    short: 'AUSFTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2005',
    partners: ['us'],
    auExports: ['Pilbara lithium', 'Rare earths', 'Critical minerals', 'Beef & wine', 'Services'],
    partnerLeverage: ['AI accelerators (NVIDIA/AMD)', 'Hyperscaler cloud', 'EDA tools', 'Capital'],
    sovereigntyNote: 'Eliminates tariffs on most goods while IP/digital chapters align closely with US tech firms; paired with US CLOUD Act (2021).',
    source: 'DFAT AUSFTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/ausfta',
    checked: CHECKED,
  },
  {
    id: 'us_au_minerals_compact',
    name: 'US–Australia Climate, Critical Minerals & Clean Energy Compact',
    short: 'US–AU Minerals Compact',
    kind: 'minerals_compact',
    status: 'in_force',
    year: '2023',
    partners: ['us'],
    auExports: ['Spodumene lithium', 'Rare-earth oxides', 'Cobalt & nickel', 'High-purity silica'],
    partnerLeverage: ['IRA domestic-source eligibility', 'Export-control carve-outs', 'Co-investment'],
    sovereigntyNote: 'Grants Australian minerals US IRA eligibility — Canberra can bargain refined Pilbara supply for non-exclusive GPU & fab rights.',
    source: 'DFAT / White House Joint Statement',
    url: 'https://www.pm.gov.au/media/australia-united-states-climate-critical-minerals-and-clean-energy-transformation-compact',
    checked: CHECKED,
  },
  {
    id: 'chafta',
    name: 'China–Australia Free Trade Agreement (ChAFTA)',
    short: 'ChAFTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2015',
    partners: ['cn'],
    auExports: ['Iron ore', 'Pilbara lithium spodumene', 'LNG', 'Education & agriculture'],
    partnerLeverage: ['Lithium & rare-earth refining (>85% global share)', 'Solar PV & LFP grid batteries', 'Open-weight models'],
    sovereigntyNote: 'Australia’s largest two-way goods trade channel; refining concentration makes domestic value-add and partner diversification essential.',
    source: 'DFAT ChAFTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/chafta',
    checked: CHECKED,
  },
  {
    id: 'jaepa',
    name: 'Japan–Australia Economic Partnership Agreement (JAEPA)',
    short: 'JAEPA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2015',
    partners: ['jp'],
    auExports: ['LNG', 'Iron ore', 'Lithium & rare earths (Lynas/Sojitz)', 'Clean hydrogen'],
    partnerLeverage: ['Photoresists & specialty fab gases', 'Silicon wafers (Shin-Etsu/SUMCO)', 'Rapidus fabs', 'Precision tooling'],
    sovereigntyNote: 'Backed by the 2022 Australia–Japan Critical Minerals Partnership — natural exchange of Pilbara minerals for semiconductor equipment & materials.',
    source: 'DFAT JAEPA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/jaepa',
    checked: CHECKED,
  },
  {
    id: 'kafta',
    name: 'Korea–Australia Free Trade Agreement (KAFTA)',
    short: 'KAFTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2014',
    partners: ['kr'],
    auExports: ['Lithium hydroxide', 'Iron ore', 'LNG', 'Rare earths & copper'],
    partnerLeverage: ['HBM3E/HBM4 memory (SK hynix / Samsung)', 'Foundry capacity', 'Grid-scale BESS'],
    sovereigntyNote: 'Paired with the 2021 Australia–ROK Critical Minerals & Clean Tech MOU; direct lever for HBM memory outside US hyperscaler queues.',
    source: 'DFAT KAFTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/kafta',
    checked: CHECKED,
  },
  {
    id: 'safta_sadea',
    name: 'Singapore–Australia FTA (SAFTA), Digital Economy (SADEA) & Green Economy (GEA)',
    short: 'SAFTA · SADEA · GEA',
    kind: 'digital_pact',
    status: 'in_force',
    year: '2003 / 2020 / 2022',
    partners: ['sg'],
    auExports: ['Clean energy (SunCable)', 'Digital services', 'Critical minerals', 'Research'],
    partnerLeverage: ['Indo-Pacific subsea cable hub', 'OSAT chip packaging & test', 'ASEAN cloud gateway'],
    sovereigntyNote: 'World-first Digital Economy & Green Economy agreements — ideal foundation for a Perth–Darwin–Singapore clean-firmed sovereign compute corridor.',
    source: 'DFAT SAFTA / SADEA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/safta',
    checked: CHECKED,
  },
  {
    id: 'ai_ecta',
    name: 'Australia–India Economic Cooperation and Trade Agreement (AI-ECTA)',
    short: 'AI-ECTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2022',
    partners: ['in'],
    auExports: ['Pilbara lithium', 'Critical minerals', 'Education', 'LNG & coal'],
    partnerLeverage: ['Chip design & AI engineering', 'Open-weight public DPI models', 'Perth–Chennai subsea corridor'],
    sovereigntyNote: 'Eliminates tariffs on Australian critical minerals entering India while CECA negotiations expand digital & open-AI cooperation.',
    source: 'DFAT AI-ECTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/australia-india-ecta',
    checked: CHECKED,
  },
  {
    id: 'a_ukfta',
    name: 'Australia–United Kingdom Free Trade Agreement (A-UKFTA)',
    short: 'A-UKFTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2023',
    partners: ['gb'],
    auExports: ['Critical minerals', 'Clean tech', 'Services', 'Agriculture'],
    partnerLeverage: ['UK AISI open safety evals', 'ARM / chip design IP', 'Financial & pension co-investment'],
    sovereigntyNote: 'Modern digital trade chapter paired with UK AI Security Institute reciprocity — strengthens sovereign provenance & safety testing.',
    source: 'DFAT A-UKFTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/aukfta',
    checked: CHECKED,
  },
  {
    id: 'eu_au_minerals_fta',
    name: 'EU–Australia Critical Minerals Strategic Partnership MOU & FTA Talks',
    short: 'EU–AU Minerals MOU',
    kind: 'minerals_compact',
    status: 'in_force',
    year: '2024 (FTA negotiating)',
    partners: EU_MEMBERS,
    auExports: ['Pilbara lithium', 'Rare earths', 'High-purity silica', 'Green hydrogen'],
    partnerLeverage: ['ASML EUV lithography (NL)', 'ZEISS optics & chemicals (DE)', 'OpenEuroLLM & AI Act provenance (FR/EU)'],
    sovereigntyNote: 'May 2024 Strategic Partnership links Australian critical minerals to European industrial & EUV supply chains without US CLOUD Act backdoors.',
    source: 'DFAT / European Commission Critical Raw Materials MOU',
    url: 'https://www.dfat.gov.au/trade/agreements/negotiations/aeufta',
    checked: CHECKED,
  },
  {
    id: 'au_tw_jemtc',
    name: 'Australia–Taiwan Joint Energy, Minerals & Trade Consultations (JEMTC)',
    short: 'AU–TW JEMTC',
    kind: 'minerals_compact',
    status: 'framework',
    year: 'Annual Bilateral',
    partners: ['tw'],
    auExports: ['LNG', 'Iron ore', 'Critical minerals & silica', 'Clean energy'],
    partnerLeverage: ['TSMC 2nm/3nm leading-edge fabs (>90% AI GPUs)', 'CoWoS advanced packaging', 'Server ODMs'],
    sovereigntyNote: 'Bilateral economic & minerals framework under APEC — direct channel to negotiate dedicated foundry & CoWoS allocations.',
    source: 'DFAT Taiwan Economy Fact Sheet',
    url: 'https://www.dfat.gov.au/geo/taiwan',
    checked: CHECKED,
  },
  {
    id: 'au_il_rd',
    name: 'Australia–Israel Bilateral Technological Innovation & R&D Agreement',
    short: 'AU–IL R&D Accord',
    kind: 'security_tech',
    status: 'in_force',
    year: '2017',
    partners: ['il'],
    auExports: ['Critical minerals', 'Agri-tech', 'Research partnerships'],
    partnerLeverage: ['Custom silicon & AI accelerator IP', 'Cybersecurity & edge inference R&D'],
    sovereigntyNote: 'Supports joint industrial R&D and custom silicon design collaboration outside hyperscaler turnkey stacks.',
    source: 'DFAT / Austrade Israel Bilateral Framework',
    url: 'https://www.dfat.gov.au/geo/israel',
    checked: CHECKED,
  },
  {
    id: 'anzcerta',
    name: 'Australia–New Zealand Closer Economic Relations (ANZCERTA / CER)',
    short: 'ANZCERTA (CER)',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '1983',
    partners: ['nz'],
    auExports: ['Clean tech', 'Digital services', 'Minerals'],
    partnerLeverage: ['Trans-Tasman subsea resilience', '100% renewable hydro/geothermal compute', 'Indigenous data stewardship'],
    sovereigntyNote: 'Deepest single-market integration in the region, enabling joint trans-Tasman sovereign AI & Pacific language stewardship.',
    source: 'DFAT ANZCERTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/anzcerta',
    checked: CHECKED,
  },
  {
    id: 'ia_cepa',
    name: 'Indonesia–Australia Comprehensive Economic Partnership Agreement (IA-CEPA)',
    short: 'IA-CEPA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2020',
    partners: ['id'],
    auExports: ['Pilbara lithium', 'Education', 'Agriculture'],
    partnerLeverage: ['Nickel & EV battery supply chain', 'Archipelagic subsea cable corridors'],
    sovereigntyNote: 'Pairs Australian lithium with Indonesian nickel for regional clean-energy storage and Indo-Pacific subsea resilience.',
    source: 'DFAT IA-CEPA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/iacepa',
    checked: CHECKED,
  },
  {
    id: 'mafta',
    name: 'Malaysia–Australia Free Trade Agreement (MAFTA)',
    short: 'MAFTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2013',
    partners: ['my'],
    auExports: ['Rare earths (Lynas Kuantan)', 'Lithium', 'Education'],
    partnerLeverage: ['OSAT chip packaging & test (Penang ~13% global share)', 'Subsea transit'],
    sovereigntyNote: 'Anchors Australia’s rare-earth processing and Penang OSAT chip packaging corridor.',
    source: 'DFAT MAFTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/mafta',
    checked: CHECKED,
  },
  {
    id: 'tafta',
    name: 'Thailand–Australia Free Trade Agreement (TAFTA)',
    short: 'TAFTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2005',
    partners: ['th'],
    auExports: ['Minerals & metals', 'Education', 'Clean energy'],
    partnerLeverage: ['Electronics assembly & OSAT packaging', 'ASEAN digital corridor'],
    sovereigntyNote: 'Tariff-free industrial inputs supporting diversified ASEAN hardware assembly.',
    source: 'DFAT TAFTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/tafta',
    checked: CHECKED,
  },
  {
    id: 'aci_fta',
    name: 'Australia–Chile Free Trade Agreement (ACl-FTA)',
    short: 'ACl-FTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2009',
    partners: ['cl'],
    auExports: ['Mining tech (METS)', 'Clean energy engineering'],
    partnerLeverage: ['Humboldt trans-Pacific subsea cable (Sydney–Valparaíso)', 'Lithium brine partnership'],
    sovereigntyNote: 'Links the world’s top two lithium producers with the first direct South Pacific subsea fibre corridor.',
    source: 'DFAT ACl-FTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/aclfta',
    checked: CHECKED,
  },
  {
    id: 'pafta',
    name: 'Peru–Australia Free Trade Agreement (PAFTA)',
    short: 'PAFTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2020',
    partners: ['pe'],
    auExports: ['Mining tech', 'Services'],
    partnerLeverage: ['Copper & critical minerals co-supply', 'Pacific Alliance gateway'],
    sovereigntyNote: 'Complements CPTPP with South American copper & grid-materials cooperation.',
    source: 'DFAT PAFTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/pafta',
    checked: CHECKED,
  },
  {
    id: 'a_hkfta',
    name: 'Australia–Hong Kong Free Trade Agreement (A-HKFTA)',
    short: 'A-HKFTA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2020',
    partners: ['hk'],
    auExports: ['Services', 'Minerals', 'Agriculture'],
    partnerLeverage: ['Regional capital & trade finance', 'Subsea interconnection'],
    sovereigntyNote: 'Includes modern digital trade & financial services provisions.',
    source: 'DFAT A-HKFTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/a-hkfta',
    checked: CHECKED,
  },
  {
    id: 'au_uae_cepa',
    name: 'Australia–UAE Comprehensive Economic Partnership Agreement (CEPA)',
    short: 'AU–UAE CEPA',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '2025',
    partners: ['ae'],
    auExports: ['Critical minerals', 'Alumina', 'Clean energy tech'],
    partnerLeverage: ['Sovereign wealth co-investment', 'Open-weight AI models (Falcon/Jais)', 'Clean energy capital'],
    sovereigntyNote: 'Australia’s first Middle East trade agreement with dedicated critical minerals & green-investment chapters.',
    source: 'DFAT Australia–UAE CEPA',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/australia-uae-cepa',
    checked: CHECKED,
  },
  {
    id: 'canata_minerals',
    name: 'Canada–Australia Trade Agreement (CANATA) & Critical Minerals Cooperation',
    short: 'CANATA · Minerals',
    kind: 'minerals_compact',
    status: 'in_force',
    year: '1960 / 2024',
    partners: ['ca'],
    auExports: ['Pilbara lithium', 'Superannuation co-investment', 'Clean solar tech'],
    partnerLeverage: ['Hydro-powered sovereign AI', 'Pension fund co-investment (Maple 8)', 'Open AI research (Mila/Vector)'],
    sovereigntyNote: 'Aligned pension-backed sovereign compute & CPTPP / Five Eyes democratic supply chains.',
    source: 'DFAT Canada Country Brief',
    url: 'https://www.dfat.gov.au/geo/canada',
    checked: CHECKED,
  },
  {
    id: 'patcra_ii',
    name: 'Papua New Guinea–Australia Trade and Commercial Relations Agreement (PATCRA II)',
    short: 'PATCRA II',
    kind: 'bilateral_fta',
    status: 'in_force',
    year: '1991',
    partners: ['pg'],
    auExports: ['Engineering & digital infrastructure', 'Clean energy'],
    partnerLeverage: ['Coral Sea subsea cable & Pacific resilience', 'Copper & minerals'],
    sovereigntyNote: 'Anchors Coral Sea subsea resilience and Pacific digital sovereignty.',
    source: 'DFAT PATCRA II',
    url: DFAT_FTA,
    checked: CHECKED,
  },
  // ── Plurilateral Agreements ────────────────────────────────────────────────
  {
    id: 'cptpp',
    name: 'Comprehensive and Progressive Agreement for Trans-Pacific Partnership (CPTPP)',
    short: 'CPTPP',
    kind: 'plurilateral_fta',
    status: 'in_force',
    year: '2018 (UK 2024)',
    partners: ['jp', 'sg', 'ca', 'cl', 'nz', 'gb', 'my', 'vn', 'mx', 'pe', 'bn'],
    auExports: ['Pilbara lithium', 'Critical minerals', 'Digital services'],
    partnerLeverage: ['Equipment (JP)', 'OSAT & subsea (SG/MY/VN/CL)', 'Open evals & capital (UK/CA/NZ)'],
    sovereigntyNote: 'Chapter 14 restricts local computing-facility mandates unless renegotiated in the 2026 General Review.',
    source: 'DFAT CPTPP Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/cptpp',
    checked: CHECKED,
  },
  {
    id: 'rcep',
    name: 'Regional Comprehensive Economic Partnership (RCEP)',
    short: 'RCEP',
    kind: 'plurilateral_fta',
    status: 'in_force',
    year: '2022',
    partners: ['cn', 'jp', 'kr', 'nz', 'sg', 'my', 'id', 'vn', 'th', 'ph', 'bn', 'kh', 'la', 'mm'],
    auExports: ['Critical minerals', 'Iron ore', 'LNG', 'Clean tech'],
    partnerLeverage: ['HBM & fabs (KR/JP)', 'OSAT packaging (MY/SG/VN/TH/PH)', 'Refining & batteries (CN/ID)'],
    sovereigntyNote: 'Chapter 12 preserves public-policy localisation room, giving Canberra leverage to build an Indo-Pacific silicon corridor.',
    source: 'DFAT RCEP Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/rcep',
    checked: CHECKED,
  },
  {
    id: 'aanzfta',
    name: 'ASEAN–Australia–New Zealand Free Trade Area (AANZFTA Second Protocol)',
    short: 'AANZFTA',
    kind: 'plurilateral_fta',
    status: 'in_force',
    year: '2010 (Upgraded 2025)',
    partners: ['nz', 'sg', 'my', 'id', 'vn', 'th', 'ph', 'bn', 'kh', 'la', 'mm'],
    auExports: ['Clean energy', 'Minerals', 'Education'],
    partnerLeverage: ['ASEAN OSAT packaging', 'Subsea cable diversity'],
    sovereigntyNote: 'Upgraded e-commerce & sustainable trade chapters deepen ASEAN–Australia supply-chain resilience.',
    source: 'DFAT AANZFTA Portal',
    url: 'https://www.dfat.gov.au/trade/agreements/in-force/aanzfta',
    checked: CHECKED,
  },
  {
    id: 'aukus_five_eyes',
    name: 'AUKUS Pillar II & Five Eyes Joint AI Security Framework',
    short: 'AUKUS P2 · Five Eyes',
    kind: 'security_tech',
    status: 'in_force',
    year: '2021 / 2024',
    partners: ['us', 'gb', 'ca', 'nz'],
    auExports: ['Critical minerals', 'Quantum & defence R&D'],
    partnerLeverage: ['Export-control exemptions', 'Allied AI security & evaluation'],
    sovereigntyNote: 'Does not require Australia to use US hyperscalers; can be upgraded with onshore sovereign auditability clauses.',
    source: 'DFAT / Defence AUKUS Portal',
    url: 'https://www.asa.gov.au/',
    checked: CHECKED,
  },
  {
    id: 'quad_tech_minerals',
    name: 'Quad Critical Minerals & Technology Principles',
    short: 'Quad Tech Pact',
    kind: 'minerals_compact',
    status: 'framework',
    year: '2021',
    partners: ['us', 'jp', 'in'],
    auExports: ['Pilbara lithium', 'Rare earths', 'Clean firming tech'],
    partnerLeverage: ['Japanese fab tooling', 'Indian open-weight models & subsea corridor', 'US design'],
    sovereigntyNote: 'Supports resilient non-monopoly critical mineral refining and Indo-Pacific subsea cables.',
    source: 'DFAT The Quad',
    url: 'https://www.dfat.gov.au/international-relations/regional-architecture/quad',
    checked: CHECKED,
  },
  {
    id: 'gcc_fta_talks',
    name: 'Australia–Gulf Cooperation Council (GCC) FTA Negotiations',
    short: 'GCC FTA (Talks)',
    kind: 'plurilateral_fta',
    status: 'negotiating',
    year: 'Negotiating',
    partners: ['sa', 'qa', 'kw', 'bh', 'om'],
    auExports: ['Critical minerals', 'Clean energy engineering', 'Agriculture'],
    partnerLeverage: ['Sovereign wealth co-investment', 'Open-weight AI partnerships'],
    sovereigntyNote: 'Active regional trade framework complementing the Australia–UAE CEPA.',
    source: 'DFAT Trade Negotiations',
    url: DFAT_NEG,
    checked: CHECKED,
  },
  {
    id: 'efta_dialogue',
    name: 'EFTA–Australia Trade & Open-Research Dialogue',
    short: 'EFTA Dialogue',
    kind: 'digital_pact',
    status: 'framework',
    year: 'Ongoing',
    partners: ['ch', 'no', 'is', 'li'],
    auExports: ['Critical minerals', 'Clean tech', 'Research'],
    partnerLeverage: ['Open-weight AI (ETH/EPFL)', 'Hydro/geothermal compute models', 'Green finance'],
    sovereigntyNote: 'Shared commitment to open research, renewable compute, and transparent AI governance.',
    source: 'DFAT Europe Relations',
    url: DFAT_NEG,
    checked: CHECKED,
  },
  {
    id: 'g20_mercosur_commonwealth',
    name: 'G20, Commonwealth & Mercosur Critical Minerals Dialogue',
    short: 'G20 / Commonwealth',
    kind: 'minerals_compact',
    status: 'framework',
    year: 'Ongoing',
    partners: ['br', 'ar', 'za', 'tr', 'eg'],
    auExports: ['Mining tech (METS)', 'Clean-grid engineering', 'Consented corpora'],
    partnerLeverage: ['Open-weight regional models', 'Critical minerals alignment (lithium/platinum)'],
    sovereigntyNote: 'Multilateral dialogue for open AI standards and diversified clean-energy mineral supply.',
    source: 'DFAT Multilateral Trade',
    url: DFAT_STATS,
    checked: CHECKED,
  },
  {
    id: 'ru_sanctions',
    name: 'Australian Autonomous Sanctions Framework (Russia)',
    short: 'Sanctioned (2022)',
    kind: 'sanctions',
    status: 'sanctioned',
    year: '2022–present',
    partners: ['ru'],
    auExports: ['MFN tariff treatment suspended; alumina & tech exports banned'],
    partnerLeverage: ['Non-partner under Australian law'],
    sovereigntyNote: 'Bilateral trade and technology deals are prohibited under the Autonomous Sanctions Regulations 2011.',
    source: 'DFAT Russia Sanctions Regime',
    url: 'https://www.dfat.gov.au/international-relations/security/sanctions/sanctions-regimes/russia-sanctions-regime',
    checked: CHECKED,
  },
];

/** Bilateral two-way trade & leverage baselines for major Diplomacy partners (DFAT Trade & Investment at a Glance). */
export const BILATERAL_PROFILES: Record<CountryId, BilateralTradeSummary> = {
  us: {
    cc: 'us',
    twoWayTradeAudB: m(125.0, 'A$B', 'official', 'Australia–US two-way goods & services trade', 'DFAT Trade & Investment at a Glance', DFAT_STATS),
    topAuExports: ['Pilbara lithium & rare earths', 'Beef & gold', 'Business & financial services'],
    topPartnerExports: ['AI accelerators & GPUs', 'Hyperscaler cloud services', 'Machinery & defence tech'],
    negotiationStance: 'Demands raw critical minerals and hyperscaler access; yields on GPU quotas & tariffs when Canberra pairs Pilbara supply with firm reciprocity.',
  },
  cn: {
    cc: 'cn',
    twoWayTradeAudB: m(312.0, 'A$B', 'official', 'Australia–China two-way goods & services trade', 'DFAT Trade & Investment at a Glance', DFAT_STATS),
    topAuExports: ['Iron ore', 'Pilbara lithium spodumene', 'LNG', 'Education'],
    topPartnerExports: ['Refined battery minerals', 'Solar PV & LFP grid batteries', 'Open-weight AI models'],
    negotiationStance: 'Values long-term Pilbara ore & spodumene contracts; strong counterparty for treasury revenue and clean-grid hardware.',
  },
  jp: {
    cc: 'jp',
    twoWayTradeAudB: m(108.0, 'A$B', 'official', 'Australia–Japan two-way goods & services trade', 'DFAT Trade & Investment at a Glance', DFAT_STATS),
    topAuExports: ['LNG', 'Iron ore', 'Lithium & rare earths', 'Clean hydrogen'],
    topPartnerExports: ['Photoresists & specialty fab gases', 'Silicon wafers', 'Rapidus fab tooling'],
    negotiationStance: 'Trusted Quad & CPTPP ally eager to swap semiconductor equipment, chemicals, and Rapidus wafer slots for refined Australian minerals.',
  },
  kr: {
    cc: 'kr',
    twoWayTradeAudB: m(64.0, 'A$B', 'official', 'Australia–South Korea two-way goods & services trade', 'DFAT Trade & Investment at a Glance', DFAT_STATS),
    topAuExports: ['Lithium hydroxide', 'Iron ore', 'LNG', 'Rare earths'],
    topPartnerExports: ['HBM3E/HBM4 AI memory', 'Semiconductor fabs', 'Grid-scale BESS'],
    negotiationStance: 'High appetite for Pilbara battery & critical minerals in exchange for dedicated HBM memory and foundry allocations.',
  },
  tw: {
    cc: 'tw',
    twoWayTradeAudB: m(36.0, 'A$B', 'official', 'Australia–Taiwan two-way goods & services trade', 'DFAT Taiwan Economy Fact Sheet', 'https://www.dfat.gov.au/geo/taiwan'),
    topAuExports: ['LNG', 'Iron ore', 'High-purity silica & critical minerals'],
    topPartnerExports: ['TSMC 2nm/3nm AI wafers', 'CoWoS advanced packaging', 'Server hardware'],
    negotiationStance: 'Prioritises resilient energy, refined minerals, and subsea diversity in exchange for sovereign wafer & CoWoS allocations.',
  },
  sg: {
    cc: 'sg',
    twoWayTradeAudB: m(51.0, 'A$B', 'official', 'Australia–Singapore two-way goods & services trade', 'DFAT Trade & Investment at a Glance', DFAT_STATS),
    topAuExports: ['Clean energy (SunCable)', 'Digital services', 'Minerals'],
    topPartnerExports: ['Subsea cable hub', 'OSAT packaging & test', 'ASEAN digital gateway'],
    negotiationStance: 'Land-constrained island eager for Australian clean-energy corridors and joint SADEA subsea / OSAT capacity.',
  },
  in: {
    cc: 'in',
    twoWayTradeAudB: m(49.0, 'A$B', 'official', 'Australia–India two-way goods & services trade', 'DFAT Trade & Investment at a Glance', DFAT_STATS),
    topAuExports: ['Pilbara lithium', 'Critical minerals', 'Education'],
    topPartnerExports: ['AI engineering & open-weight DPI', 'Perth–Chennai subsea corridor', 'Chip design'],
    negotiationStance: 'Quad partner keen to exchange open-weight research, talent, and Indian Ocean subsea links for Australian critical minerals.',
  },
  gb: {
    cc: 'gb',
    twoWayTradeAudB: m(40.0, 'A$B', 'official', 'Australia–UK two-way goods & services trade', 'DFAT Trade & Investment at a Glance', DFAT_STATS),
    topAuExports: ['Critical minerals', 'Clean tech', 'Services'],
    topPartnerExports: ['UK AISI safety evaluations', 'ARM / chip design IP', 'Capital & co-investment'],
    negotiationStance: 'Close A-UKFTA & Commonwealth ally ready to co-build open safety evals, sovereign auditability, and custom silicon R&D.',
  },
  nl: {
    cc: 'nl',
    twoWayTradeAudB: m(12.5, 'A$B', 'reported', 'Australia–Netherlands two-way goods & services trade', 'DFAT Netherlands Country Brief', 'https://www.dfat.gov.au/geo/netherlands'),
    topAuExports: ['Critical minerals', 'Green hydrogen', 'Clean tech'],
    topPartnerExports: ['ASML EUV lithography systems', 'Semiconductor tooling', 'Open European research'],
    negotiationStance: 'Balances export-control pressure with EU strategic autonomy; responds strongly to clean-grid minerals + consented open-AI alignment.',
  },
  de: {
    cc: 'de',
    twoWayTradeAudB: m(26.5, 'A$B', 'official', 'Australia–Germany two-way goods & services trade', 'DFAT Germany Country Brief', 'https://www.dfat.gov.au/geo/germany'),
    topAuExports: ['Pilbara lithium', 'Green hydrogen', 'Rare earths'],
    topPartnerExports: ['ZEISS EUV optics', 'Fab chemicals & precision tooling', 'Open-weight AI'],
    negotiationStance: 'Strong industrial appetite for Pilbara lithium and green metals in exchange for precision lithography optics and open research.',
  },
  fr: {
    cc: 'fr',
    twoWayTradeAudB: m(15.0, 'A$B', 'reported', 'Australia–France two-way goods & services trade', 'DFAT France Country Brief', 'https://www.dfat.gov.au/geo/france'),
    topAuExports: ['Critical minerals', 'Clean tech', 'Research'],
    topPartnerExports: ['Open-weight AI (Mistral/OpenEuroLLM)', 'Specialty semiconductor wafers (Soitec)', 'Clean nuclear/grid tech'],
    negotiationStance: 'Champions European open-weight AI and silicon sovereignty; pairs well with consented corpora and minerals.',
  },
  ca: {
    cc: 'ca',
    twoWayTradeAudB: m(12.8, 'A$B', 'reported', 'Australia–Canada two-way goods & services trade', 'DFAT Canada Country Brief', 'https://www.dfat.gov.au/geo/canada'),
    topAuExports: ['Pilbara lithium', 'Super co-investment', 'Clean solar tech'],
    topPartnerExports: ['Hydro-backed sovereign compute', 'Pension co-capital', 'Open AI research (Mila/Vector)'],
    negotiationStance: 'Natural middle-power ally for pension-backed sovereign compute, subsea resilience, and open research.',
  },
  il: {
    cc: 'il',
    twoWayTradeAudB: m(1.6, 'A$B', 'reported', 'Australia–Israel two-way goods & services trade', 'DFAT Israel Country Brief', 'https://www.dfat.gov.au/geo/israel'),
    topAuExports: ['Critical minerals', 'Agri-tech', 'Services'],
    topPartnerExports: ['Custom silicon & AI accelerator IP', 'Cybersecurity & edge inference R&D'],
    negotiationStance: 'High-leverage R&D partner for custom silicon IP and edge-efficiency design under the 2017 R&D Accord.',
  },
  ru: {
    cc: 'ru',
    twoWayTradeAudB: m(0.2, 'A$B', 'reported', 'Australia–Russia residual trade under Autonomous Sanctions', 'DFAT Russia Sanctions Regime', 'https://www.dfat.gov.au/international-relations/security/sanctions/sanctions-regimes/russia-sanctions-regime'),
    topAuExports: ['Sanctioned — MFN suspended'],
    topPartnerExports: ['Sanctioned — non-partner'],
    negotiationStance: 'Under Australian Autonomous Sanctions (2022–present). Trade & technology deals are prohibited.',
  },
};

/** Return all active/negotiating/sanctioned Australian trade agreements covering a country code. */
export function getAgreementsForCountry(cc: CountryId): TradeAgreementRecord[] {
  if (cc === 'eu') {
    return AU_TRADE_AGREEMENTS.filter((a) => a.id === 'eu_au_minerals_fta');
  }
  return AU_TRADE_AGREEMENTS.filter((a) => a.partners.includes(cc));
}

/** Return bilateral trade profile for any country (with a clean fallback for smaller charted nations). */
export function getCountryTradeProfile(country: CountryNode): {
  agreements: TradeAgreementRecord[];
  twoWayTradeAudB: ProvenanceMetric;
  topAuExports: string[];
  topPartnerExports: string[];
  negotiationStance: string;
  sanctioned: boolean;
} {
  const agreements = getAgreementsForCountry(country.cc);
  const sanctioned = agreements.some((a) => a.status === 'sanctioned');
  const existing = BILATERAL_PROFILES[country.cc];
  if (existing) {
    return {
      agreements,
      twoWayTradeAudB: existing.twoWayTradeAudB,
      topAuExports: existing.topAuExports,
      topPartnerExports: existing.topPartnerExports,
      negotiationStance: existing.negotiationStance,
      sanctioned,
    };
  }
  const hasFta = agreements.some((a) => a.status === 'in_force');
  return {
    agreements,
    twoWayTradeAudB: m(
      Number(Math.max(0.5, country.dcGw * 3.5).toFixed(1)),
      'A$B',
      'estimate',
      `Estimated bilateral trade channel with ${country.name}`,
      'DFAT Trade & Investment at a Glance / Reach Estimate',
      DFAT_STATS,
    ),
    topAuExports: ['Pilbara lithium & critical minerals', 'Clean-grid engineering', 'Education & services'],
    topPartnerExports: [country.chips, country.models !== 'None' ? `${country.models} AI` : 'Regional trade'],
    negotiationStance: hasFta
      ? `Active trade framework (${agreements.map((a) => a.short).join(', ')}) lowers diplomatic friction for bilateral accords.`
      : 'WTO / multilateral trade channel — pair Pilbara minerals or co-investment to secure sovereign AI terms.',
    sanctioned,
  };
}

// ── Interactive Diplomacy Trade-Off Negotiator ("More Pilbara Lithium for More X") ──

export interface NegotiationGiveSpec {
  id: NegotiationGiveId;
  label: string;
  short: string;
  unitLabel: string;
  /** Base resource cost at Tier 1 (multiplied by tier 1 / 2 / 3). */
  mineralsPerTier: number;
  budgetPerTier: number;
  corpusPerTier: number;
  diplomacyBase: number;
  /** Strategic leverage weight offered to counterparty per tier. */
  leveragePerTier: number;
  note: string;
}

export interface NegotiationGetSpec {
  id: NegotiationGetId;
  label: string;
  short: string;
  /** Supply link(s) unlocked when deal is signed (Tier 1 = 1 link, Tier 3 = +1 bonus). */
  grantsLinks: SupplyLink[];
  /** Base gains at Tier 1 (scaled cleanly by tier). */
  budgetGainPerTier: number;
  corpusGainPerTier: number;
  consentGainPerTier: number;
  usDepDropPerTier: number;
  tflopsGainPerTier: number;
  stabilityGainPerTier: number;
  diplomacyGainPerTier: number;
  /** Minimum leverage required per tier from Australia's offer. */
  askLeveragePerTier: number;
  note: string;
}

export const NEGOTIATION_GIVES: Record<NegotiationGiveId, NegotiationGiveSpec> = {
  pilbara_lithium: {
    id: 'pilbara_lithium',
    label: 'Pilbara Lithium & Rare Earths',
    short: 'Pilbara Lithium',
    unitLabel: 'M',
    mineralsPerTier: 2,
    budgetPerTier: 0,
    corpusPerTier: 0,
    diplomacyBase: 1,
    leveragePerTier: 3,
    note: 'Commit refined Pilbara spodumene, lithium hydroxide, and rare-earth supply.',
  },
  treasury_cofund: {
    id: 'treasury_cofund',
    label: 'Treasury / Super Co-Investment',
    short: 'Co-Capital (A$B)',
    unitLabel: 'A$B',
    mineralsPerTier: 0,
    budgetPerTier: 1.5,
    corpusPerTier: 0,
    diplomacyBase: 1,
    leveragePerTier: 3,
    note: 'Deploy NRF / superannuation capital into joint sovereign silicon or subsea projects.',
  },
  clean_energy_quota: {
    id: 'clean_energy_quota',
    label: 'Clean Energy & Green Metals Quota',
    short: 'Clean Energy Quota',
    unitLabel: 'M+Dip',
    mineralsPerTier: 1,
    budgetPerTier: 0.5,
    corpusPerTier: 0,
    diplomacyBase: 1,
    leveragePerTier: 3,
    note: 'Pair Australian solar/green-hydrogen exports (SunCable / green iron) with tech access.',
  },
  consented_corpus: {
    id: 'consented_corpus',
    label: 'Consented AU Research Corpus',
    short: 'Consented Corpus',
    unitLabel: 'Corpus',
    mineralsPerTier: 0,
    budgetPerTier: 0,
    corpusPerTier: 2,
    diplomacyBase: 1,
    leveragePerTier: 2,
    note: 'Share audited, custodian-consented Australian scientific & civic datasets.',
  },
};

export const NEGOTIATION_GETS: Record<NegotiationGetId, NegotiationGetSpec> = {
  euv_lithography: {
    id: 'euv_lithography',
    label: 'EUV Lithography & Fab Tooling',
    short: 'EUV & Tooling',
    grantsLinks: ['equipment'],
    budgetGainPerTier: 0,
    corpusGainPerTier: 0,
    consentGainPerTier: 0,
    usDepDropPerTier: 3,
    tflopsGainPerTier: 0.18,
    stabilityGainPerTier: 0,
    diplomacyGainPerTier: 0,
    askLeveragePerTier: 3,
    note: 'Secures lithography, optics, photoresists & precision tooling outside US hyperscaler queues.',
  },
  wafer_hbm_quota: {
    id: 'wafer_hbm_quota',
    label: '2nm Wafer & HBM Memory Quota',
    short: 'Wafers & HBM',
    grantsLinks: ['fabs'],
    budgetGainPerTier: 0,
    corpusGainPerTier: 0,
    consentGainPerTier: 0,
    usDepDropPerTier: 3,
    tflopsGainPerTier: 0.25,
    stabilityGainPerTier: 0,
    diplomacyGainPerTier: 0,
    askLeveragePerTier: 3,
    note: 'Locks in direct foundry wafer & HBM3E/HBM4 memory allocations for Australian clusters.',
  },
  cowos_subsea: {
    id: 'cowos_subsea',
    label: 'CoWoS Packaging & Subsea Cables',
    short: 'OSAT & Subsea',
    grantsLinks: ['packaging', 'subsea'],
    budgetGainPerTier: 0,
    corpusGainPerTier: 0,
    consentGainPerTier: 0,
    usDepDropPerTier: 2,
    tflopsGainPerTier: 0.12,
    stabilityGainPerTier: 3,
    diplomacyGainPerTier: 0,
    askLeveragePerTier: 2,
    note: 'Secures OSAT chip packaging and redundant trans-Pacific / Indian Ocean subsea fibre.',
  },
  open_weights_coop: {
    id: 'open_weights_coop',
    label: 'Open-Weight & Safety Eval Co-op',
    short: 'Open Weights',
    grantsLinks: ['research'],
    budgetGainPerTier: 0,
    corpusGainPerTier: 3,
    consentGainPerTier: 2,
    usDepDropPerTier: 2,
    tflopsGainPerTier: 0.15,
    stabilityGainPerTier: 0,
    diplomacyGainPerTier: 0,
    askLeveragePerTier: 2,
    note: 'Co-develop auditable open-weight models, AISI safety evals, and consented corpora.',
  },
  custom_silicon_ip: {
    id: 'custom_silicon_ip',
    label: 'Custom Silicon & Edge AI R&D',
    short: 'Silicon IP',
    grantsLinks: [],
    budgetGainPerTier: 0,
    corpusGainPerTier: 2,
    consentGainPerTier: 0,
    usDepDropPerTier: 3,
    tflopsGainPerTier: 0.30,
    stabilityGainPerTier: 0,
    diplomacyGainPerTier: 0,
    askLeveragePerTier: 3,
    note: 'Boosts Australian fleet efficiency (TFLOP/s per W) with custom accelerator & edge IP.',
  },
  processed_revenue: {
    id: 'processed_revenue',
    label: 'Processed Minerals Revenue / Co-Capital',
    short: 'Treasury +A$B',
    grantsLinks: [],
    budgetGainPerTier: 2.5,
    corpusGainPerTier: 0,
    consentGainPerTier: 0,
    usDepDropPerTier: 1,
    tflopsGainPerTier: 0,
    stabilityGainPerTier: 0,
    diplomacyGainPerTier: 0,
    askLeveragePerTier: 2,
    note: 'Converts Pilbara critical minerals & clean energy into deployable A$B for domestic builds.',
  },
  tariff_quota_relief: {
    id: 'tariff_quota_relief',
    label: 'Tariff & Export-Control Relief',
    short: 'Quota Relief',
    grantsLinks: [],
    budgetGainPerTier: 0,
    corpusGainPerTier: 0,
    consentGainPerTier: 1,
    usDepDropPerTier: 4,
    tflopsGainPerTier: 0.10,
    stabilityGainPerTier: 2,
    diplomacyGainPerTier: 1,
    askLeveragePerTier: 3,
    note: 'Eases export-control friction, cuts US cloud dependency, and raises diplomatic headroom.',
  },
};

const EQUIPMENT_CCS = new Set(['nl', 'de', 'jp', 'be', 'cz', 'lt']);
const FABS_CCS = new Set(['tw', 'kr', 'jp', 'fr', 'it', 'at', 'ie', 'us']);
const SUBSEA_CCS = new Set(['tw', 'sg', 'my', 'ca', 'cl', 'nz', 'vn', 'in', 'mx', 'th', 'ph']);
const SILICON_IP_CCS = new Set(['il', 'gb', 'us', 'jp', 'tw', 'kr', 'de', 'se', 'fi', 'ch', 'in']);
const QUOTA_CCS = new Set(['us', 'cn', 'gb', 'jp', 'kr', 'nl', 'de', 'fr']);

/** Return the list of things Australia can realistically negotiate for from a given country. */
export function availableGetsForCountry(country: CountryNode): NegotiationGetId[] {
  if (country.cc === 'au' || country.cc === 'ru') return [];
  const gets: NegotiationGetId[] = [];
  if (EQUIPMENT_CCS.has(country.cc) || country.chips === 'Equipment & materials') gets.push('euv_lithography');
  if (FABS_CCS.has(country.cc) || country.chips === 'Fabs') gets.push('wafer_hbm_quota');
  if (SUBSEA_CCS.has(country.cc) || country.chips === 'Packaging & test') gets.push('cowos_subsea');
  if (country.openness === 'open' || country.models.startsWith('Open') || country.cc === 'gb' || country.cc === 'ca') {
    gets.push('open_weights_coop');
  }
  if (SILICON_IP_CCS.has(country.cc) || country.chips === 'Design') gets.push('custom_silicon_ip');
  if (QUOTA_CCS.has(country.cc)) gets.push('tariff_quota_relief');
  gets.push('processed_revenue');
  return gets;
}

export interface NegotiationEvaluation {
  ok: boolean;
  error: string | null;
  stance: 'will_sign' | 'tough_bargain' | 'blocked';
  stanceLabel: string;
  sharedTable: boolean;
  mineralsCost: number;
  budgetCost: number;
  corpusCost: number;
  diplomacyCost: number;
  grantsLinks: SupplyLink[];
  budgetGain: number;
  corpusGain: number;
  consentGain: number;
  usDepDrop: number;
  tflopsGain: number;
  stabilityGain: number;
  diplomacyGain: number;
  relationGain: number;
  summary: string;
}

const SHARED_TABLES = new Set(['APEC', 'Commonwealth', 'G20', 'CPTPP', 'RCEP', 'Five Eyes', 'AUKUS', 'The Quad']);

/** Deterministically evaluate a bilateral negotiation offer ("Offer X at Tier T -> Get Y"). */
export function evaluateNegotiation(
  au: AustraliaState,
  country: CountryNode | undefined,
  giveId: NegotiationGiveId,
  getId: NegotiationGetId,
  tier: NegotiationTier,
): NegotiationEvaluation {
  const give = NEGOTIATION_GIVES[giveId];
  const get = NEGOTIATION_GETS[getId];
  const safeTier: NegotiationTier = tier === 1 || tier === 2 || tier === 3 ? tier : 1;

  const baseBlocked = (err: string): NegotiationEvaluation => ({
    ok: false,
    error: err,
    stance: 'blocked',
    stanceLabel: 'Blocked',
    sharedTable: false,
    mineralsCost: 0,
    budgetCost: 0,
    corpusCost: 0,
    diplomacyCost: 0,
    grantsLinks: [],
    budgetGain: 0,
    corpusGain: 0,
    consentGain: 0,
    usDepDrop: 0,
    tflopsGain: 0,
    stabilityGain: 0,
    diplomacyGain: 0,
    relationGain: 0,
    summary: err,
  });

  if (!country || country.cc === 'au') return baseBlocked('Select a foreign partner nation to negotiate with.');
  if (country.cc === 'ru') return baseBlocked('Sanctioned under Australian Autonomous Sanctions Regulations 2011.');
  if (!give || !get) return baseBlocked('Unknown negotiation terms.');

  const allowedGets = availableGetsForCountry(country);
  if (!allowedGets.includes(getId)) {
    return baseBlocked(`${country.name} cannot supply ${get.short}.`);
  }

  // Prevent circular resource loops
  if (giveId === 'treasury_cofund' && getId === 'processed_revenue') {
    return baseBlocked('Offer Pilbara Lithium or Clean Energy Quota to earn Treasury revenue.');
  }
  if (giveId === 'consented_corpus' && getId === 'open_weights_coop') {
    return baseBlocked('Pair Pilbara Lithium, Co-Capital, or Clean Energy to expand Open-Weight Co-op.');
  }

  const sharedTable = country.blocs.some((b) => SHARED_TABLES.has(b));
  const hasFta = getAgreementsForCountry(country.cc).some((a) => a.status === 'in_force');
  const discountDip = sharedTable || hasFta ? 1 : 0;

  const mineralsCost = give.mineralsPerTier * safeTier;
  const budgetCost = Math.round(give.budgetPerTier * safeTier * 100) / 100;
  const corpusCost = give.corpusPerTier * safeTier;
  const rawDip = give.diplomacyBase + (safeTier === 3 ? 1 : 0);
  const diplomacyCost = Math.max(0, rawDip - discountDip);

  // Leverage check: consented_corpus has lower raw leverage (2/tier), so high-ask silicon requires shared table or higher relation
  const offerLeverage = give.leveragePerTier * safeTier + (sharedTable ? 1 : 0) + (country.relation >= 65 ? 1 : 0);
  const requiredLeverage = get.askLeveragePerTier * safeTier + (country.openness === 'closed' ? 1 : 0);
  const tough = offerLeverage < requiredLeverage;

  const grantsLinks = [...get.grantsLinks];
  const budgetGain = Math.round(get.budgetGainPerTier * safeTier * 100) / 100;
  const corpusGain = get.corpusGainPerTier * safeTier;
  const consentGain = get.consentGainPerTier * safeTier;
  const usDepDrop = get.usDepDropPerTier * safeTier;
  const tflopsGain = Math.round(get.tflopsGainPerTier * safeTier * 100) / 100;
  const stabilityGain = get.stabilityGainPerTier * safeTier;
  const diplomacyGain = get.diplomacyGainPerTier * (safeTier >= 2 ? 1 : 0);
  const relationGain = 6 + safeTier * 3;

  let error: string | null = null;
  if (tough) {
    error = `${country.name} wants stronger leverage (try Pilbara Lithium or Co-Capital instead of ${give.short}).`;
  } else if (au.minerals < mineralsCost) {
    error = `Need ${mineralsCost} Pilbara minerals (have ${au.minerals}).`;
  } else if (au.budgetB < budgetCost) {
    error = `Need A$${budgetCost.toFixed(1)}B (have A$${au.budgetB.toFixed(1)}B).`;
  } else if (au.corpus < corpusCost) {
    error = `Need ${corpusCost} corpus (have ${au.corpus}).`;
  } else if (au.diplomacy < diplomacyCost) {
    error = `Need ${diplomacyCost} diplomacy (have ${au.diplomacy}).`;
  }

  const tierWord = safeTier === 1 ? 'Modest' : safeTier === 2 ? 'Strategic' : 'Landmark';
  const summary = `${tierWord} ${give.short} → ${get.short} accord with ${country.name}.`;

  return {
    ok: error === null,
    error,
    stance: tough ? 'tough_bargain' : 'will_sign',
    stanceLabel: tough ? 'Needs More Leverage' : hasFta || sharedTable ? 'Will Sign (FTA / Shared Table)' : 'Will Sign',
    sharedTable,
    mineralsCost,
    budgetCost,
    corpusCost,
    diplomacyCost,
    grantsLinks,
    budgetGain,
    corpusGain,
    consentGain,
    usDepDrop,
    tflopsGain,
    stabilityGain,
    diplomacyGain,
    relationGain,
    summary,
  };
}
