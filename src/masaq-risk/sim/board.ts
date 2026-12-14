/**
 * Board hydration for Masaq's Reach — Sovereign Australia.
 * Holds the 70 charted nations + 13 harbour beacons + Australia's 8 diplomatic tables + the 18-round Reach Calendar
 * (Nov 2026 -> Dec 2027), with live ReachSnapshot overlay when available from loadReach().
 */
import type { CalendarEvent, CountryId, CountryNode, DealKind, ReachSnapshot } from './types.ts';

export const AUSTRALIA_TABLES = [
  'APEC', 'Commonwealth', 'G20', 'CPTPP', 'RCEP', 'Five Eyes', 'AUKUS', 'The Quad',
] as const;

/** All 70 charted nations from ORBIS TERRARUM (matching DrakeWorldMap.tsx NUM_TO_CC). */
interface SeedCountry {
  cc: CountryId;
  name: string;
  lon: number;
  lat: number;
  chips: string;
  models: string;
  dcGw: number;
  openness: 'open' | 'mixed' | 'closed';
  blocs: string[];
  isBeacon?: boolean;
  deals?: DealKind[];
  relation?: number;
}

const SEED_COUNTRIES: SeedCountry[] = [
  { cc: 'au', name: 'Australia', lon: 134, lat: -25.5, chips: 'Minerals & inputs', models: 'Research', dcGw: 1.6, openness: 'open', blocs: ['APEC', 'Commonwealth', 'G20', 'CPTPP', 'RCEP', 'Five Eyes', 'AUKUS', 'The Quad'], relation: 100 },
  { cc: 'us', name: 'United States', lon: -98, lat: 39, chips: 'Design', models: 'Frontier (closed)', dcGw: 47, openness: 'closed', blocs: ['APEC', 'G20', 'Five Eyes', 'AUKUS', 'The Quad', 'G7'], deals: ['minerals_export'], relation: 55 },
  { cc: 'cn', name: 'China', lon: 104, lat: 35, chips: 'Fabs', models: 'Open weights', dcGw: 32, openness: 'open', blocs: ['APEC', 'G20', 'RCEP', 'BRICS'], deals: ['minerals_export'], relation: 15 },
  { cc: 'nl', name: 'Netherlands', lon: 5.3, lat: 52.3, chips: 'Equipment & materials', models: 'Research', dcGw: 2.2, openness: 'open', blocs: ['EU'], deals: ['minerals_equipment', 'open_research'], relation: 60 },
  { cc: 'de', name: 'Germany', lon: 10.4, lat: 51.1, chips: 'Equipment & materials', models: 'Open weights', dcGw: 3.1, openness: 'open', blocs: ['EU', 'G7', 'G20'], deals: ['minerals_equipment', 'open_research'], relation: 60 },
  { cc: 'jp', name: 'Japan', lon: 138.5, lat: 36.5, chips: 'Equipment & materials', models: 'Open (small & edge)', dcGw: 3.4, openness: 'open', blocs: ['APEC', 'CPTPP', 'RCEP', 'G7', 'G20', 'The Quad'], deals: ['minerals_equipment', 'open_research', 'minerals_export'], relation: 75 },
  { cc: 'tw', name: 'Taiwan', lon: 121, lat: 23.7, chips: 'Fabs', models: 'Research', dcGw: 1.1, openness: 'mixed', blocs: ['APEC'], deals: ['minerals_fabs', 'packaging_subsea'], relation: 60 },
  { cc: 'kr', name: 'South Korea', lon: 127.8, lat: 36.4, chips: 'Fabs', models: 'Open weights', dcGw: 1.8, openness: 'mixed', blocs: ['APEC', 'RCEP', 'G20'], deals: ['minerals_fabs', 'minerals_export'], relation: 70 },
  { cc: 'fr', name: 'France', lon: 2.2, lat: 46.6, chips: 'Fabs', models: 'Open weights', dcGw: 4.0, openness: 'open', blocs: ['EU', 'G7', 'G20'], deals: ['minerals_fabs', 'open_research'], relation: 58 },
  { cc: 'sg', name: 'Singapore', lon: 103.82, lat: 1.35, chips: 'Packaging & test', models: 'Open (small & edge)', dcGw: 1.4, openness: 'open', blocs: ['APEC', 'CPTPP', 'RCEP', 'Commonwealth', 'ASEAN'], isBeacon: true, deals: ['packaging_subsea', 'open_research'], relation: 78 },
  { cc: 'my', name: 'Malaysia', lon: 102, lat: 4, chips: 'Packaging & test', models: 'Research', dcGw: 0.9, openness: 'mixed', blocs: ['APEC', 'CPTPP', 'RCEP', 'Commonwealth', 'ASEAN'], deals: ['packaging_subsea', 'minerals_export'], relation: 65 },
  { cc: 'ca', name: 'Canada', lon: -106, lat: 56, chips: 'Packaging & test', models: 'Enterprise (closed)', dcGw: 1.4, openness: 'mixed', blocs: ['APEC', 'CPTPP', 'Commonwealth', 'Five Eyes', 'G7', 'G20'], deals: ['packaging_subsea', 'open_research'], relation: 76 },
  { cc: 'cl', name: 'Chile', lon: -71, lat: -33, chips: 'Minerals & inputs', models: 'Research', dcGw: 0.3, openness: 'open', blocs: ['APEC', 'CPTPP'], deals: ['packaging_subsea', 'open_research'], relation: 64 },
  { cc: 'gb', name: 'United Kingdom', lon: -2.5, lat: 54.5, chips: 'Design', models: 'Frontier (closed)', dcGw: 7.0, openness: 'mixed', blocs: ['Commonwealth', 'CPTPP', 'Five Eyes', 'AUKUS', 'G7', 'G20'], deals: ['open_research', 'minerals_export'], relation: 74 },
  { cc: 'in', name: 'India', lon: 79, lat: 22, chips: 'Design', models: 'Open (small & edge)', dcGw: 2.4, openness: 'open', blocs: ['Commonwealth', 'G20', 'The Quad', 'BRICS'], deals: ['open_research', 'minerals_export'], relation: 68 },
  { cc: 'za', name: 'South Africa', lon: 24, lat: -29, chips: 'Minerals & inputs', models: 'Open (small & edge)', dcGw: 0.8, openness: 'open', blocs: ['Commonwealth', 'G20', 'BRICS', 'African Union'], deals: ['open_research'], relation: 62 },
  { cc: 'nz', name: 'New Zealand', lon: 172.5, lat: -42, chips: 'Buys in', models: 'Research', dcGw: 0.4, openness: 'open', blocs: ['APEC', 'CPTPP', 'RCEP', 'Commonwealth', 'Five Eyes'], deals: ['open_research', 'packaging_subsea'], relation: 88 },
  { cc: 'br', name: 'Brazil', lon: -52, lat: -10, chips: 'Minerals & inputs', models: 'Open (small & edge)', dcGw: 1.1, openness: 'open', blocs: ['G20', 'BRICS', 'Mercosur'], deals: ['open_research'], relation: 52 },
  { cc: 'id', name: 'Indonesia', lon: 115, lat: -2, chips: 'Minerals & inputs', models: 'Research', dcGw: 0.7, openness: 'mixed', blocs: ['APEC', 'RCEP', 'G20', 'ASEAN'], deals: ['minerals_export'], relation: 56 },
  { cc: 'vn', name: 'Viet Nam', lon: 106.5, lat: 16.5, chips: 'Packaging & test', models: 'Research', dcGw: 0.3, openness: 'mixed', blocs: ['APEC', 'CPTPP', 'RCEP', 'ASEAN'], deals: ['packaging_subsea'], relation: 60 },
  { cc: 'ae', name: 'United Arab Emirates', lon: 54.3, lat: 24, chips: 'Buys in', models: 'Open weights', dcGw: 1.5, openness: 'mixed', blocs: ['GCC', 'BRICS'], deals: ['minerals_export'], relation: 48 },
  { cc: 'sa', name: 'Saudi Arabia', lon: 45, lat: 24, chips: 'Buys in', models: 'Open weights', dcGw: 0.8, openness: 'mixed', blocs: ['GCC', 'G20'], deals: ['minerals_export'], relation: 42 },
  { cc: 'es', name: 'Spain', lon: -3.7, lat: 40.4, chips: 'Buys in', models: 'Open weights', dcGw: 0.7, openness: 'open', blocs: ['EU'], deals: ['open_research'], relation: 54 },
  { cc: 'it', name: 'Italy', lon: 12.5, lat: 42.8, chips: 'Fabs', models: 'Research', dcGw: 0.9, openness: 'mixed', blocs: ['EU', 'G7', 'G20'], deals: ['open_research'], relation: 54 },
  { cc: 'se', name: 'Sweden', lon: 16, lat: 62, chips: 'Design', models: 'Open weights', dcGw: 0.8, openness: 'open', blocs: ['EU'], deals: ['open_research'], relation: 60 },
  { cc: 'fi', name: 'Finland', lon: 26, lat: 64, chips: 'Design', models: 'Open weights', dcGw: 0.6, openness: 'open', blocs: ['EU'], deals: ['open_research'], relation: 60 },
  { cc: 'no', name: 'Norway', lon: 9, lat: 61.5, chips: 'Buys in', models: 'Research', dcGw: 0.5, openness: 'open', blocs: [], deals: ['open_research'], relation: 62 },
  { cc: 'ch', name: 'Switzerland', lon: 8.2, lat: 46.8, chips: 'Design', models: 'Open weights', dcGw: 0.7, openness: 'open', blocs: [], deals: ['open_research'], relation: 62 },
  { cc: 'ie', name: 'Ireland', lon: -8, lat: 53.3, chips: 'Fabs', models: 'Research', dcGw: 1.5, openness: 'mixed', blocs: ['EU'], deals: ['minerals_export'], relation: 55 },
  { cc: 'be', name: 'Belgium', lon: 4.5, lat: 50.7, chips: 'Equipment & materials', models: 'Research', dcGw: 0.4, openness: 'open', blocs: ['EU'], deals: ['minerals_equipment'], relation: 58 },
  { cc: 'il', name: 'Israel', lon: 34.85, lat: 31.05, chips: 'Design', models: 'Enterprise (closed)', dcGw: 0.5, openness: 'closed', blocs: [], isBeacon: true, deals: ['minerals_export'], relation: 45 },
  { cc: 'hk', name: 'Hong Kong', lon: 114.17, lat: 22.32, chips: 'Buys in', models: 'Research', dcGw: 0.7, openness: 'mixed', blocs: ['APEC'], isBeacon: true },
  { cc: 'mx', name: 'Mexico', lon: -102, lat: 23, chips: 'Packaging & test', models: 'Research', dcGw: 0.5, openness: 'mixed', blocs: ['APEC', 'CPTPP', 'G20'], deals: ['packaging_subsea'] },
  { cc: 'pe', name: 'Peru', lon: -76, lat: -10, chips: 'Minerals & inputs', models: 'None', dcGw: 0.1, openness: 'mixed', blocs: ['APEC', 'CPTPP'] },
  { cc: 'ar', name: 'Argentina', lon: -64, lat: -36, chips: 'Minerals & inputs', models: 'Research', dcGw: 0.2, openness: 'mixed', blocs: ['G20', 'Mercosur'] },
  { cc: 'th', name: 'Thailand', lon: 101, lat: 15.5, chips: 'Packaging & test', models: 'Research', dcGw: 0.3, openness: 'mixed', blocs: ['APEC', 'RCEP', 'ASEAN'] },
  { cc: 'ph', name: 'Philippines', lon: 122.5, lat: 12.5, chips: 'Packaging & test', models: 'None', dcGw: 0.2, openness: 'mixed', blocs: ['APEC', 'RCEP', 'ASEAN'] },
  { cc: 'pg', name: 'Papua New Guinea', lon: 144, lat: -6, chips: 'Minerals & inputs', models: 'None', dcGw: 0.05, openness: 'mixed', blocs: ['APEC', 'Commonwealth'] },
  { cc: 'bn', name: 'Brunei', lon: 114.73, lat: 4.54, chips: 'Buys in', models: 'None', dcGw: 0.05, openness: 'mixed', blocs: ['APEC', 'CPTPP', 'RCEP', 'Commonwealth', 'ASEAN'], isBeacon: true },
  { cc: 'kh', name: 'Cambodia', lon: 105, lat: 12.6, chips: 'Buys in', models: 'None', dcGw: 0.05, openness: 'mixed', blocs: ['RCEP', 'ASEAN'] },
  { cc: 'la', name: 'Laos', lon: 103, lat: 18.5, chips: 'Buys in', models: 'None', dcGw: 0.05, openness: 'mixed', blocs: ['RCEP', 'ASEAN'] },
  { cc: 'mm', name: 'Myanmar', lon: 96.5, lat: 21, chips: 'Minerals & inputs', models: 'None', dcGw: 0.05, openness: 'closed', blocs: ['RCEP', 'ASEAN'] },
  { cc: 'ru', name: 'Russia', lon: 90, lat: 62, chips: 'Buys in', models: 'Open weights', dcGw: 1.2, openness: 'closed', blocs: ['APEC', 'G20', 'BRICS'] },
  { cc: 'tr', name: 'Turkey', lon: 35, lat: 39, chips: 'Buys in', models: 'Research', dcGw: 0.4, openness: 'mixed', blocs: ['G20'] },
  { cc: 'eg', name: 'Egypt', lon: 30, lat: 26.8, chips: 'Buys in', models: 'Research', dcGw: 0.2, openness: 'mixed', blocs: ['BRICS', 'African Union'] },
  { cc: 'qa', name: 'Qatar', lon: 51.18, lat: 25.35, chips: 'Buys in', models: 'Research', dcGw: 0.2, openness: 'mixed', blocs: ['GCC'], isBeacon: true },
  { cc: 'kw', name: 'Kuwait', lon: 47.48, lat: 29.31, chips: 'Buys in', models: 'None', dcGw: 0.1, openness: 'mixed', blocs: ['GCC'], isBeacon: true },
  { cc: 'bh', name: 'Bahrain', lon: 50.55, lat: 26.07, chips: 'Buys in', models: 'None', dcGw: 0.1, openness: 'mixed', blocs: ['GCC'], isBeacon: true },
  { cc: 'om', name: 'Oman', lon: 56.5, lat: 21.5, chips: 'Buys in', models: 'None', dcGw: 0.1, openness: 'mixed', blocs: ['GCC'] },
  { cc: 'pl', name: 'Poland', lon: 19.1, lat: 52.1, chips: 'Buys in', models: 'Open weights', dcGw: 0.5, openness: 'open', blocs: ['EU'] },
  { cc: 'at', name: 'Austria', lon: 14.5, lat: 47.6, chips: 'Fabs', models: 'Research', dcGw: 0.3, openness: 'open', blocs: ['EU'] },
  { cc: 'cz', name: 'Czechia', lon: 15.5, lat: 49.8, chips: 'Equipment & materials', models: 'Research', dcGw: 0.2, openness: 'open', blocs: ['EU'] },
  { cc: 'dk', name: 'Denmark', lon: 9.5, lat: 56.1, chips: 'Buys in', models: 'Research', dcGw: 0.5, openness: 'open', blocs: ['EU'] },
  { cc: 'pt', name: 'Portugal', lon: -8.2, lat: 39.6, chips: 'Buys in', models: 'Research', dcGw: 0.3, openness: 'open', blocs: ['EU'] },
  { cc: 'gr', name: 'Greece', lon: 22.4, lat: 39.2, chips: 'Buys in', models: 'Research', dcGw: 0.2, openness: 'mixed', blocs: ['EU'] },
  { cc: 'hu', name: 'Hungary', lon: 19.5, lat: 47.2, chips: 'Buys in', models: 'Research', dcGw: 0.2, openness: 'mixed', blocs: ['EU'] },
  { cc: 'ro', name: 'Romania', lon: 25, lat: 45.9, chips: 'Buys in', models: 'Research', dcGw: 0.2, openness: 'mixed', blocs: ['EU'] },
  { cc: 'bg', name: 'Bulgaria', lon: 25.5, lat: 42.7, chips: 'Buys in', models: 'Research', dcGw: 0.1, openness: 'mixed', blocs: ['EU'] },
  { cc: 'sk', name: 'Slovakia', lon: 19.7, lat: 48.7, chips: 'Buys in', models: 'None', dcGw: 0.1, openness: 'mixed', blocs: ['EU'] },
  { cc: 'hr', name: 'Croatia', lon: 16, lat: 45.2, chips: 'Buys in', models: 'None', dcGw: 0.1, openness: 'mixed', blocs: ['EU'] },
  { cc: 'si', name: 'Slovenia', lon: 14.99, lat: 46.15, chips: 'Buys in', models: 'Research', dcGw: 0.1, openness: 'open', blocs: ['EU'], isBeacon: true },
  { cc: 'ee', name: 'Estonia', lon: 25, lat: 58.6, chips: 'Buys in', models: 'Open (small & edge)', dcGw: 0.1, openness: 'open', blocs: ['EU'] },
  { cc: 'lv', name: 'Latvia', lon: 24.6, lat: 56.9, chips: 'Buys in', models: 'None', dcGw: 0.1, openness: 'open', blocs: ['EU'] },
  { cc: 'lt', name: 'Lithuania', lon: 23.9, lat: 55.2, chips: 'Equipment & materials', models: 'Research', dcGw: 0.1, openness: 'open', blocs: ['EU'] },
  { cc: 'lu', name: 'Luxembourg', lon: 6.13, lat: 49.81, chips: 'Buys in', models: 'Research', dcGw: 0.2, openness: 'open', blocs: ['EU'], isBeacon: true },
  { cc: 'li', name: 'Liechtenstein', lon: 9.55, lat: 47.17, chips: 'Buys in', models: 'None', dcGw: 0.05, openness: 'mixed', blocs: [], isBeacon: true },
  { cc: 'is', name: 'Iceland', lon: -19, lat: 65, chips: 'Buys in', models: 'Research', dcGw: 0.3, openness: 'open', blocs: [] },
  { cc: 'al', name: 'Albania', lon: 20.17, lat: 41.15, chips: 'Buys in', models: 'None', dcGw: 0.05, openness: 'mixed', blocs: [], isBeacon: true },
  { cc: 'me', name: 'Montenegro', lon: 19.37, lat: 42.71, chips: 'Buys in', models: 'None', dcGw: 0.05, openness: 'mixed', blocs: [], isBeacon: true },
  { cc: 'mk', name: 'North Macedonia', lon: 21.75, lat: 41.61, chips: 'Buys in', models: 'None', dcGw: 0.05, openness: 'mixed', blocs: [], isBeacon: true },
];

export const DEFAULT_CALENDAR: CalendarEvent[] = [
  { round: 1, date: 'Nov 2026', title: 'CPTPP Commission · Hà Nội', place: 'Viet Nam', grouping: 'CPTPP', note: 'Digital trade & cross-border data rules on the table.' },
  { round: 2, date: 'Dec 2026', title: 'NeurIPS Sydney', place: 'Sydney, Australia', grouping: 'Research', note: 'Open weights & Australian research labs take the floor.' },
  { round: 3, date: 'Dec 2026', title: 'G20 Leaders’ Summit', place: 'Doral (Miami), US', grouping: 'G20', note: 'US presidency presses hyperscaler cloud standards.' },
  { round: 4, date: 'Jan 2027', title: 'Canberra National Compute Review', place: 'Canberra, Australia', grouping: 'Domestic', note: '120-GPU crunch forces a decision on sovereign racks.' },
  { round: 5, date: 'Feb 2027', title: 'AUKUS Pillar 2 Tech Talks', place: 'Adelaide, Australia', grouping: 'AUKUS', note: 'Export-control alignment vs sovereign compute autonomy.' },
  { round: 6, date: 'Mar 2027', title: 'NVIDIA GTC · San Jose', place: 'California, US', grouping: 'Silicon', note: 'Next-gen rack allocations tighten for Tier-2 buyers.' },
  { round: 7, date: 'Mar 2027', title: 'European Council Tech Summit', place: 'Brussels, Belgium', grouping: 'EU', note: 'ASML / OpenEuroLLM reciprocity talks open.' },
  { round: 8, date: 'Apr 2027', title: 'ASEAN Digital Ministers', place: 'Singapore', grouping: 'ASEAN', note: 'Subsea cable & OSAT packaging resilience pact.' },
  { round: 9, date: 'May 2027', title: 'The Quad Critical Minerals Forum', place: 'Tokyo, Japan', grouping: 'The Quad', note: 'Lithium & rare-earth processing leveraged for equipment.' },
  { round: 10, date: 'Jun 2027', title: 'G7 Leaders’ Summit (US Presidency)', place: 'United States', grouping: 'G7', note: 'Washington pushes frontier cloud alignment.' },
  { round: 11, date: 'Jul 2027', title: 'Geneva AI Governance Summit', place: 'Geneva, Switzerland', grouping: 'Global', note: 'Provenance, copyright consent, and auditability standards.' },
  { round: 12, date: 'Aug 2027', title: 'RCEP Trade & Silicon Ministerial', place: 'Seoul, South Korea', grouping: 'RCEP', note: 'HBM memory & semiconductor supply corridors.' },
  { round: 13, date: 'Sep 2027', title: 'Commonwealth AI Safety Compact', place: 'London, UK', grouping: 'Commonwealth', note: 'Shared open safety evaluations across UK, India, SA, NZ.' },
  { round: 14, date: 'Oct 2027', title: 'AI Summit Melbourne', place: 'Melbourne, Australia', grouping: 'Domestic', note: 'Domestic fleet showcase: can Australia run onshore?' },
  { round: 15, date: 'Nov 2027', title: 'APEC Economic Leaders’ Week', place: 'Phú Quốc, Viet Nam', grouping: 'APEC', note: 'Asia-Pacific self-reliance & open standards charter.' },
  { round: 16, date: 'Nov 2027', title: 'G20 Leaders’ Summit · Manchester', place: 'Manchester, UK', grouping: 'G20', note: 'Global AI safety and sovereign compute reckoning.' },
  { round: 17, date: 'Dec 2027', title: 'US Export Quota Re-Certification', place: 'Washington, D.C.', grouping: 'Silicon', note: 'Final stress test before rented API quotas tighten.' },
  { round: 18, date: 'Dec 2027', title: 'Year-End Sovereign Audit · Canberra', place: 'Canberra, Australia', grouping: 'Domestic', note: 'Final audit: Sovereign Sufficiency or Digital Vassalage.' },
];

export const MAX_ROUNDS = DEFAULT_CALENDAR.length;

function inferDeals(chips: string, models: string): DealKind[] {
  const out: DealKind[] = [];
  if (chips === 'Equipment & materials') out.push('minerals_equipment');
  if (chips === 'Fabs') out.push('minerals_fabs');
  if (chips === 'Packaging & test') out.push('packaging_subsea');
  if (models === 'Open weights' || models === 'Open (small & edge)') out.push('open_research');
  if (out.length === 0 && chips !== 'Buys in') out.push('minerals_export');
  return out;
}

export function hydrateBoard(snapshot?: ReachSnapshot | null): {
  countries: Record<CountryId, CountryNode>;
  countryOrder: CountryId[];
  calendar: CalendarEvent[];
} {
  const countries: Record<CountryId, CountryNode> = {};
  const countryOrder: CountryId[] = [];

  for (const seed of SEED_COUNTRIES) {
    const live = snapshot?.countries?.[seed.cc];
    const chips = live?.chips || seed.chips;
    const models = live?.models || seed.models;
    const dcGw = typeof live?.dc_gw === 'number' ? live.dc_gw : seed.dcGw;
    const availableDeals = seed.deals ? [...seed.deals] : inferDeals(chips, models);

    countries[seed.cc] = {
      cc: seed.cc,
      name: seed.name,
      lon: seed.lon,
      lat: seed.lat,
      chips,
      models,
      dcGw,
      openness: seed.openness,
      blocs: [...seed.blocs],
      isBeacon: seed.isBeacon,
      availableDeals,
      relation: seed.relation ?? 50,
      dealSigned: null,
    };
    countryOrder.push(seed.cc);
  }

  return {
    countries,
    countryOrder,
    calendar: DEFAULT_CALENDAR.map((e) => ({ ...e })),
  };
}
