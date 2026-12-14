/**
 * Maritime, subsea cable, and critical-mineral supply corridors radiating from Australia (au).
 * Used both for supply-chain disruption targeting and for rendering glowing Portolan arcs on ORBIS TERRARUM.
 */
import type { CountryId, DealKind } from './types.ts';

export interface CorridorEdge {
  from: CountryId;
  to: CountryId;
  corridor: 'indo_pacific_subsea' | 'north_asia_silicon' | 'europe_lithography' | 'trans_pacific' | 'southern_commons';
  label: string;
  via: [number, number][];
}

export const AUSTRALIA_CORRIDORS: CorridorEdge[] = [
  { from: 'au', to: 'sg', corridor: 'indo_pacific_subsea', label: 'Perth–Singapore Subsea', via: [[115.8, -31.9], [108, -14], [103.8, 1.35]] },
  { from: 'au', to: 'my', corridor: 'indo_pacific_subsea', label: 'Pilbara–Penang OSAT', via: [[118, -20.7], [110, -8], [102, 4]] },
  { from: 'au', to: 'tw', corridor: 'north_asia_silicon', label: 'Pilbara–Hsinchu Fab Corridor', via: [[126, -18], [125, 2], [121, 23.7]] },
  { from: 'au', to: 'kr', corridor: 'north_asia_silicon', label: 'WA–Busan HBM & Minerals', via: [[134, -18], [132, 10], [127.8, 36.4]] },
  { from: 'au', to: 'jp', corridor: 'north_asia_silicon', label: 'Sydney–Tokyo Equipment & Research', via: [[151, -33.8], [148, 2], [138.5, 36.5]] },
  { from: 'au', to: 'nl', corridor: 'europe_lithography', label: 'Australia–Veldhoven EUV Supply', via: [[115, -32], [65, -8], [32, 29], [5.3, 52.3]] },
  { from: 'au', to: 'de', corridor: 'europe_lithography', label: 'Australia–Zeiss Optics Corridor', via: [[115, -32], [65, -8], [32, 29], [10.4, 51.1]] },
  { from: 'au', to: 'fr', corridor: 'europe_lithography', label: 'Canberra–Paris Open Weights & Fabs', via: [[115, -32], [65, -8], [32, 29], [2.2, 46.6]] },
  { from: 'au', to: 'gb', corridor: 'europe_lithography', label: 'Commonwealth AISI Safety Link', via: [[115, -32], [65, -8], [20, 35], [-2.5, 54.5]] },
  { from: 'au', to: 'in', corridor: 'southern_commons', label: 'Indian Ocean Quad Commons', via: [[115, -32], [94, -6], [79, 22]] },
  { from: 'au', to: 'za', corridor: 'southern_commons', label: 'Southern Ocean Language Co-op', via: [[115, -32], [68, -36], [24, -29]] },
  { from: 'au', to: 'ca', corridor: 'trans_pacific', label: 'Trans-Pacific Redundant Cable', via: [[151, -33.8], [176, -12], [-152, 28], [-106, 56]] },
  { from: 'au', to: 'cl', corridor: 'trans_pacific', label: 'Humboldt South Pacific Cable', via: [[151, -33.8], [-160, -44], [-115, -42], [-71, -33]] },
  { from: 'au', to: 'nz', corridor: 'trans_pacific', label: 'Tasman Sovereign Link', via: [[151, -33.8], [162, -38], [172.5, -42]] },
  { from: 'au', to: 'us', corridor: 'trans_pacific', label: 'US Hyperscaler Trunk', via: [[151, -33.8], [-165, -8], [-132, 22], [-98, 39]] },
];

export function corridorFor(cc: CountryId): CorridorEdge | null {
  return AUSTRALIA_CORRIDORS.find((e) => e.to === cc) ?? null;
}

export function dealArcColor(deal: DealKind): string {
  switch (deal) {
    case 'minerals_equipment': return '#e5b96c';
    case 'minerals_fabs': return '#6fd38a';
    case 'packaging_subsea': return '#5ec2e6';
    case 'open_research': return '#c69df2';
    case 'minerals_export': return '#e59a5c';
  }
}
