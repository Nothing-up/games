/**
 * Real Australian suburbs, substations, coal plants, clean-energy PPAs, and local vs. US data-centre operators
 * positioned on the real world-atlas Australia coastline (1080x540 projection) with zero label collisions.
 */
import type { DataCentreId, EnergyProjectId } from './types.ts';

export type AuZoomPreset = 'all' | 'sydney' | 'melbourne' | 'seq' | 'canberra' | 'perth' | 'adelaide' | 'tasmania';
export type AuMapFilter = 'all' | 'dcs';

export interface AuCityDcPin {
  dcRegistryId: string;
  city: Exclude<AuZoomPreset, 'all'>;
  short: string;
  x: number;
  y: number;
  labelPos: 'top' | 'bottom' | 'left' | 'right';
}

export interface AuMapNode {
  id: string;
  /** Short 1-2 word map pin label (no overlap). */
  short: string;
  /** Full display title for hover tooltip & floating inspector. */
  label: string;
  suburb: string;
  state: 'NSW' | 'VIC' | 'ACT' | 'WA' | 'SA' | 'QLD' | 'TAS';
  x: number;
  y: number;
  labelPos: 'top' | 'bottom' | 'left' | 'right';
  kind: 'substation' | 'local_dc' | 'hyperscaler' | 'clean_gen' | 'coal';
  operator: string;
  energyId?: EnergyProjectId;
  dcId?: DataCentreId;
}

export interface AuPpaLine {
  from: string;
  to: string;
  label: string;
  kind: 'clean' | 'hyperscaler_drain' | 'coal_backup';
}

export const AU_ZOOM_VIEWBOXES: Record<AuZoomPreset, { x: number; y: number; w: number; h: number }> = {
  all: { x: 60, y: 8, w: 960, h: 526 },
  sydney: { x: 755, y: 298, w: 170, h: 106 },
  melbourne: { x: 650, y: 368, w: 165, h: 104 },
  seq: { x: 778, y: 218, w: 165, h: 104 },
  canberra: { x: 745, y: 345, w: 155, h: 98 },
  perth: { x: 145, y: 282, w: 165, h: 104 },
  adelaide: { x: 548, y: 326, w: 165, h: 104 },
  tasmania: { x: 695, y: 424, w: 160, h: 100 },
};

/** Individual Australian Data Centre coordinates for Data Centres filter & City View zoom. */
export const AU_CITY_DC_PINS: AuCityDcPin[] = [
  // South East Queensland (Brisbane & Sunshine Coast)
  { dcRegistryId: 'nextdc_b2_b3', city: 'seq', short: 'NEXTDC B2/SC1', x: 874, y: 258, labelPos: 'left' },
  { dcRegistryId: 'airtrunk_bne1', city: 'seq', short: 'SEQ Cloud Hub', x: 866, y: 276, labelPos: 'left' },
  // Sydney Metro Corridor
  { dcRegistryId: 'nextdc_s3_s4', city: 'sydney', short: 'NEXTDC S3/S4', x: 851, y: 336, labelPos: 'top' },
  { dcRegistryId: 'macquarie_ic3', city: 'sydney', short: 'Macquarie IC3', x: 846, y: 326, labelPos: 'left' },
  { dcRegistryId: 'airtrunk_syd_mel', city: 'sydney', short: 'AirTrunk SYD', x: 834, y: 342, labelPos: 'left' },
  { dcRegistryId: 'aws_azure_au', city: 'sydney', short: 'AWS / Azure', x: 842, y: 356, labelPos: 'right' },
  // Canberra / ACT
  { dcRegistryId: 'nci_gadi', city: 'canberra', short: 'NCI (Gadi)', x: 806, y: 388, labelPos: 'left' },
  { dcRegistryId: 'vault_cloud_act', city: 'canberra', short: 'Vault Cloud', x: 814, y: 378, labelPos: 'top' },
  { dcRegistryId: 'cdc_hume_ec', city: 'canberra', short: 'CDC Hume', x: 822, y: 398, labelPos: 'right' },
  // Melbourne West & CBD Metro
  { dcRegistryId: 'nextdc_m3', city: 'melbourne', short: 'NEXTDC M3', x: 734, y: 424, labelPos: 'top' },
  { dcRegistryId: 'resetdata_mel_syd', city: 'melbourne', short: 'ResetData AI-F1', x: 750, y: 416, labelPos: 'right' },
  { dcRegistryId: 'sharon_ai_au', city: 'melbourne', short: 'Sharon AI', x: 722, y: 440, labelPos: 'left' },
  { dcRegistryId: 'micron21_mel', city: 'melbourne', short: 'Micron21', x: 766, y: 428, labelPos: 'right' },
  // Perth Metro
  { dcRegistryId: 'pawsey_setonix', city: 'perth', short: 'Pawsey', x: 206, y: 330, labelPos: 'top' },
  { dcRegistryId: 'dug_perth', city: 'perth', short: 'DUG Perth', x: 196, y: 342, labelPos: 'left' },
  { dcRegistryId: 'nextdc_p2', city: 'perth', short: 'NEXTDC P2', x: 222, y: 346, labelPos: 'bottom' },
  // Adelaide Metro
  { dcRegistryId: 'adelaide_clean_dc', city: 'adelaide', short: 'Adelaide A1/CDC', x: 622, y: 378, labelPos: 'bottom' },
  // Tasmania (Bell Bay / Launceston)
  { dcRegistryId: 'firmus_tas', city: 'tasmania', short: 'Firmus TAS', x: 770, y: 468, labelPos: 'right' },
];

export const AU_MAP_NODES: AuMapNode[] = [
  // Clean generation & firming (Emerald #4ade80)
  { id: 'gen_pilbara', short: 'Pilbara', label: 'Pilbara Solar + BESS', suburb: 'Karratha · WA', state: 'WA', x: 227, y: 186, labelPos: 'top', kind: 'clean_gen', operator: 'WA Clean PPA', energyId: 'pilbara_solar' },
  { id: 'gen_sa', short: 'SA BESS', label: 'SA Grid-Forming BESS', suburb: 'Hornsdale · SA', state: 'SA', x: 598, y: 332, labelPos: 'top', kind: 'clean_gen', operator: 'SA Firming PPA', energyId: 'sa_solar_battery' },
  { id: 'gen_snowy', short: 'Snowy', label: 'Snowy Pumped Hydro', suburb: 'Snowy Mtns · NSW', state: 'NSW', x: 784, y: 376, labelPos: 'top', kind: 'clean_gen', operator: 'Snowy Hydro', energyId: 'snowy_hydro' },
  { id: 'gen_bass', short: 'Bass Wind', label: 'Bass Strait Wind', suburb: 'Gippsland · VIC', state: 'VIC', x: 786, y: 428, labelPos: 'right', kind: 'clean_gen', operator: 'Offshore Wind PPA', energyId: 'bass_wind' },
  { id: 'gen_tas', short: 'TAS Hydro', label: 'TAS Hydro + Firmus', suburb: 'Bell Bay · TAS', state: 'TAS', x: 770, y: 470, labelPos: 'right', kind: 'clean_gen', operator: 'Firmus / Hydro TAS', energyId: 'tas_hydro' },
  { id: 'gen_qld', short: 'QLD Solar', label: 'QLD Solar & Pumped Hydro', suburb: 'Darling Downs · QLD', state: 'QLD', x: 822, y: 234, labelPos: 'left', kind: 'clean_gen', operator: 'QLD Clean PPA', energyId: 'qld_renewables' },

  // Coal plant (Hunter / Lake Macquarie — inland NSW)
  { id: 'coal_eraring', short: 'Eraring', label: 'Eraring Coal Plant', suburb: 'Lake Macquarie · NSW', state: 'NSW', x: 850, y: 318, labelPos: 'top', kind: 'coal', operator: '43% Coal Grid' },

  // 500kV Substations (inland Western Sydney & Melbourne West)
  { id: 'sub_kemps', short: 'Kemps Ck', label: 'Kemps Creek 500kV Sub', suburb: 'Western Sydney · NSW', state: 'NSW', x: 822, y: 358, labelPos: 'left', kind: 'substation', operator: 'Transgrid 500kV' },
  { id: 'sub_sydenham', short: 'Sydenham', label: 'Sydenham 500kV Sub', suburb: 'Melbourne West · VIC', state: 'VIC', x: 718, y: 396, labelPos: 'top', kind: 'substation', operator: 'AusNet 500kV' },

  // US Hyperscalers (Crimson #f87171 — inland Eastern Creek & Truganina!)
  { id: 'us_sydney', short: 'AWS / Azure', label: 'AWS & Azure Sydney', suburb: 'Eastern Creek · W. Sydney', state: 'NSW', x: 842, y: 344, labelPos: 'right', kind: 'hyperscaler', operator: 'AWS / Azure (US CLOUD Act)' },
  { id: 'us_melbourne', short: 'Azure Melb', label: 'Azure & AWS Melbourne', suburb: 'Truganina · Melb West', state: 'VIC', x: 682, y: 416, labelPos: 'left', kind: 'hyperscaler', operator: 'Azure / AWS (US CLOUD Act)' },

  // Australian Local Operators (Cyan/Gold #38bdf8)
  { id: 'dc_nci', short: 'NCI / CDC', label: 'NCI & CDC Canberra', suburb: 'ANU & Hume · ACT', state: 'ACT', x: 814, y: 394, labelPos: 'right', kind: 'local_dc', operator: 'NCI / CDC (AU Owned)', dcId: 'nci_canberra' },
  { id: 'dc_pawsey', short: 'Pawsey', label: 'Pawsey & NEXTDC P2', suburb: 'Kensington · Perth', state: 'WA', x: 210, y: 336, labelPos: 'bottom', kind: 'local_dc', operator: 'Pawsey / NEXTDC (AU)', dcId: 'pawsey_wa' },
  { id: 'dc_melb', short: 'NEXTDC M3', label: 'NEXTDC M3 & Firmus', suburb: 'West Footscray · VIC', state: 'VIC', x: 734, y: 432, labelPos: 'bottom', kind: 'local_dc', operator: 'NEXTDC / Firmus (AU)', dcId: 'melbourne_sovereign' },
  { id: 'dc_sa', short: 'Adelaide DC', label: 'Adelaide Clean DC', suburb: 'Mawson Lakes · SA', state: 'SA', x: 622, y: 378, labelPos: 'bottom', kind: 'local_dc', operator: 'NEXTDC / CDC (AU)', dcId: 'sa_renewable_dc' },
  { id: 'dc_seq', short: 'SEQ / B2', label: 'South East QLD Sovereign DC', suburb: 'Brisbane & Sunshine Coast · QLD', state: 'QLD', x: 872, y: 268, labelPos: 'left', kind: 'local_dc', operator: 'NEXTDC B2 / SC1 (AU)', dcId: 'qld_sovereign_dc' },
];

export const AU_PPA_LINES: AuPpaLine[] = [
  { from: 'gen_qld', to: 'dc_seq', label: 'QLD Clean PPA', kind: 'clean' },
  { from: 'gen_pilbara', to: 'dc_pawsey', label: 'WA Clean PPA', kind: 'clean' },
  { from: 'gen_sa', to: 'dc_sa', label: 'SA Clean PPA', kind: 'clean' },
  { from: 'gen_snowy', to: 'sub_kemps', label: 'Snowy Firming', kind: 'clean' },
  { from: 'gen_snowy', to: 'dc_nci', label: 'ACT Clean PPA', kind: 'clean' },
  { from: 'gen_bass', to: 'sub_sydenham', label: 'VIC Wind PPA', kind: 'clean' },
  { from: 'gen_tas', to: 'dc_melb', label: 'Marinus Clean Link', kind: 'clean' },
  { from: 'sub_kemps', to: 'dc_nci', label: 'NSW–ACT Sovereign Feed', kind: 'clean' },
  { from: 'sub_sydenham', to: 'dc_melb', label: 'VIC Local Feed', kind: 'clean' },
  { from: 'sub_kemps', to: 'us_sydney', label: 'Foreign PPA Drain', kind: 'hyperscaler_drain' },
  { from: 'sub_sydenham', to: 'us_melbourne', label: 'Foreign PPA Drain', kind: 'hyperscaler_drain' },
  { from: 'coal_eraring', to: 'sub_kemps', label: 'Coal Baseload Extension', kind: 'coal_backup' },
];
