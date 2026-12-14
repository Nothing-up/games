/**
 * Real already-funded Australian clean energy & battery pipeline projects (2027-2030).
 * These have existing federal/state/private FID and arrive on schedule during the 5-year timeline.
 */

export interface FundedPipelineProject {
  id: string;
  name: string;
  suburb: string;
  state: 'NSW' | 'VIC';
  capacityMw: number;
  onlineYear: number;
  /** Round number in the 5-year (2027-2031) Training 1 timeline when it commissions. */
  onlineRound: number;
  cleanGwFirm: number;
  cleanPctGain: number;
  coalRetiredPct: number;
  source: string;
  url: string;
}

export const AU_FUNDED_PIPELINE: FundedPipelineProject[] = [
  {
    id: 'waratah_bess',
    name: 'Waratah Super Battery',
    suburb: 'Munmorah · NSW',
    state: 'NSW',
    capacityMw: 850,
    onlineYear: 2027,
    onlineRound: 1,
    cleanGwFirm: 0.12,
    cleanPctGain: 4,
    coalRetiredPct: 3,
    source: 'EnergyCo NSW',
    url: 'https://www.energyco.nsw.gov.au/our-projects/waratah-super-battery',
  },
  {
    id: 'melbourne_reh',
    name: 'Melbourne Renewable Energy Hub',
    suburb: 'Plumpton · Melb West',
    state: 'VIC',
    capacityMw: 600,
    onlineYear: 2028,
    onlineRound: 2,
    cleanGwFirm: 0.14,
    cleanPctGain: 5,
    coalRetiredPct: 4,
    source: 'SEC Victoria',
    url: 'https://www.secvictoria.com.au/projects/melbourne-renewable-energy-hub',
  },
  {
    id: 'eraring_bess',
    name: 'Eraring Big Battery',
    suburb: 'Lake Macquarie · NSW',
    state: 'NSW',
    capacityMw: 700,
    onlineYear: 2028,
    onlineRound: 2,
    cleanGwFirm: 0.14,
    cleanPctGain: 5,
    coalRetiredPct: 4,
    source: 'Origin Energy',
    url: 'https://www.originenergy.com.au/about/who-we-are/what-we-do/generation/eraring-projects/',
  },
  {
    id: 'liddell_bess',
    name: 'Liddell Battery',
    suburb: 'Hunter Valley · NSW',
    state: 'NSW',
    capacityMw: 500,
    onlineYear: 2029,
    onlineRound: 3,
    cleanGwFirm: 0.12,
    cleanPctGain: 4,
    coalRetiredPct: 4,
    source: 'AGL Energy',
    url: 'https://www.agl.com.au/about-agl/operations/energy-hubs/hunter-energy-hub',
  },
  {
    id: 'snowy_2_0',
    name: 'Snowy 2.0 Pumped Hydro',
    suburb: 'Snowy Mtns · NSW',
    state: 'NSW',
    capacityMw: 2200,
    onlineYear: 2030,
    onlineRound: 4,
    cleanGwFirm: 0.25,
    cleanPctGain: 8,
    coalRetiredPct: 7,
    source: 'Snowy Hydro',
    url: 'https://www.snowyhydro.com.au/snowy-20/about/',
  },
];
