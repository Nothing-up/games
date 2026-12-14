/**
 * Pure art asset key registry for Masaq's Reach — Sovereign Australia.
 * Maps country codes, diplomatic blocs/treaties, model rungs, envoys, and world leaders
 * to verified files in frontend/public/art/ so the host can stream them via postMessage
 * after instant iframe boot (zero 404s, zero blocking data-URL boot delay).
 */
import type { CountryId, ModelRungId, TreatyId } from '../sim/types.ts';

export const COUNTRY_ART_CCS = [
  'ae', 'ar', 'at', 'au', 'be', 'bh', 'bn', 'br', 'ca', 'ch',
  'cn', 'cz', 'de', 'dk', 'eg', 'es', 'fi', 'fr', 'gb', 'id',
  'ie', 'il', 'in', 'it', 'jp', 'kh', 'kr', 'kw', 'la', 'mm',
  'mx', 'my', 'nl', 'no', 'nz', 'om', 'ph', 'pl', 'pt', 'qa',
  'ru', 'sa', 'se', 'sg', 'th', 'tr', 'tw', 'us', 'vn', 'za',
] as const;

export const COUNTRY_ART_SET = new Set<string>(COUNTRY_ART_CCS);

export const GROUP_ART_SLUGS = [
  'african-union', 'apec', 'asean', 'aukus', 'brics', 'commonwealth',
  'cptpp', 'eea', 'efta', 'eu', 'five-eyes', 'g20', 'g7', 'gcc',
  'mercosur', 'nato', 'quad', 'rcep', 'unaligned', 'usmca',
] as const;

export const GROUP_ART_SET = new Set<string>(GROUP_ART_SLUGS);

export const STATIC_ART_URLS: Record<string, string> = {
  edith: '/art/model-edith-cowan.webp',
  model_ned_kelly: '/art/model-ned-kelly.webp',
  masaq_models: '/art/masaq-models.webp',
  masaq_hub: '/art/masaq-hub.webp',
  aws: '/art/masaq-envoy-aws.jpg',
  azure: '/art/masaq-envoy-azure.jpg',
  frontier: '/art/masaq-envoy-frontier.jpg',
  policy_super: '/art/masaq-policy-super.jpg',
  policy_scope2: '/art/masaq-policy-scope2.jpg',
  leader_trump: '/art/masaq-leader-trump.jpg',
  leader_xi: '/art/masaq-leader-xi.jpg',
  leader_pocock: '/art/masaq-leader-pocock.jpg',
  leader_modi: '/art/masaq-leader-modi.jpg',
  leader_starmer: '/art/masaq-leader-starmer.jpg',
  leader_eu: '/art/masaq-leader-eu.jpg',
  leader_putin: '/art/masaq-leader-putin.jpg',
  leader_netanyahu: '/art/masaq-leader-netanyahu.jpg',
  leader_carney: '/art/masaq-leader-carney.jpg',
  leader_wong: '/art/masaq-leader-wong.jpg',
  leader_takaichi: '/art/masaq-leader-takaichi.jpg',
  leader_lai: '/art/masaq-leader-lai.jpg',
  leader_jetten: '/art/masaq-leader-jetten.jpg',
};

export const TREATY_GROUP_KEY: Record<TreatyId, string> = {
  cptpp_ch14: 'group_cptpp',
  rcep_ch12: 'group_rcep',
  aukus_p2: 'group_aukus',
  us_au_minerals: 'group_quad',
  sadea_sg: 'group_asean',
  quad_tech: 'group_quad',
  apec_ai_2026: 'group_apec',
  five_eyes_ai: 'group_five-eyes',
};

export const MODEL_RUNG_ART_KEY: Record<ModelRungId, string> = {
  rung1_ned_kelly: 'model_ned_kelly',
  rung2_edith_cowan: 'edith',
  rung3_working_fleet: 'masaq_models',
  rung4_first_nations: 'masaq_hub',
};

/** Small high-priority pack streamed immediately once the iframe boots. */
export const TIER1_ART_KEYS: readonly string[] = [
  'edith',
  'aws',
  'azure',
  'frontier',
  'policy_super',
  'policy_scope2',
  'model_ned_kelly',
  'masaq_models',
  'masaq_hub',
  'group_cptpp',
  'group_rcep',
  'group_aukus',
  'group_quad',
  'group_asean',
  'group_apec',
  'group_five-eyes',
  'group_commonwealth',
];

export const LEADER_ART_KEYS: readonly string[] = [
  'leader_trump',
  'leader_xi',
  'leader_pocock',
  'leader_modi',
  'leader_starmer',
  'leader_eu',
  'leader_putin',
  'leader_netanyahu',
  'leader_carney',
  'leader_wong',
  'leader_takaichi',
  'leader_lai',
  'leader_jetten',
];

export function countryArtKey(cc: CountryId): string | null {
  const clean = String(cc || '').toLowerCase();
  return COUNTRY_ART_SET.has(clean) ? `country_${clean}` : null;
}

export function groupArtKey(nameOrSlug: string): string | null {
  const slug = String(nameOrSlug || '')
    .toLowerCase()
    .replace(/^the\s+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (GROUP_ART_SET.has(slug)) return `group_${slug}`;
  if (slug.includes('european')) return 'group_eu';
  if (slug.includes('african')) return 'group_african-union';
  return null;
}

export function treatyArtKey(id: TreatyId): string {
  return TREATY_GROUP_KEY[id];
}

export function modelRungArtKey(id: ModelRungId): string {
  return MODEL_RUNG_ART_KEY[id];
}

/** Resolve any Masaq art key to its verified /art/ public path, or null if unknown. */
export function artUrlForKey(key: string): string | null {
  if (key in STATIC_ART_URLS) return STATIC_ART_URLS[key];
  if (key.startsWith('country_')) {
    const cc = key.slice('country_'.length);
    if (COUNTRY_ART_SET.has(cc)) return `/art/masaq-country-${cc}.webp`;
  }
  if (key.startsWith('group_')) {
    const slug = key.slice('group_'.length);
    if (GROUP_ART_SET.has(slug)) return `/art/masaq-group-${slug}.webp`;
  }
  return null;
}
