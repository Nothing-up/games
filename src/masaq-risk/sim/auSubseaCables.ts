// International submarine telecommunications cables linking Australia to the world.
// Exported to `https://github.com/Nothing-up/reach-data` as `subsea-cables/au.json`
// so the community can add new cables, update RFS dates, or correct landing points over time.
// Coordinates are [longitude, latitude] in WGS84 degrees.

export type CableStatus = 'active' | 'planned';

export type CableCorridor =
  | 'Trans-Pacific'
  | 'East Asia'
  | 'Southeast Asia'
  | 'Indian Ocean'
  | 'South Pacific';

export interface SubseaCable {
  id: string;
  name: string;
  status: CableStatus;
  corridor: CableCorridor;
  rfs: string;
  lengthKm: number;
  owners: string;
  auHubs: string[];
  routeSummary: string;
  sourceUrl?: string;
  checked?: string;
  /** One or more polylines of [lon, lat] waypoints */
  segments: [number, number][][];
}

export interface AuLandingHub {
  id: string;
  name: string;
  lon: number;
  lat: number;
}

export const REACH_SUBSEA_CABLES_URL =
  'https://github.com/Nothing-up/reach-data/blob/main/subsea-cables/au.json';
export const REACH_SUBSEA_CABLES_ISSUE_BASE =
  'https://github.com/Nothing-up/reach-data/issues/new';

export function buildSubseaCableIssueUrl(cable?: SubseaCable): string {
  const title = cable
    ? `[Subsea Cable] Update ${cable.name}`
    : '[Subsea Cable] Add or update Australian international submarine cable';
  const params = new URLSearchParams({
    template: 'subsea-cable.yml',
    title,
    labels: 'subsea-cable,data-update',
  });
  if (cable) {
    params.set('cable_name', cable.name);
    params.set('corridor', cable.corridor);
    params.set('status', cable.status);
    params.set('rfs', cable.rfs);
  }
  return `${REACH_SUBSEA_CABLES_ISSUE_BASE}?${params.toString()}`;
}

export const AU_LANDING_HUBS: AuLandingHub[] = [
  { id: 'sydney', name: 'Sydney', lon: 151.28, lat: -33.87 },
  { id: 'sunshine-coast', name: 'Sunshine Coast', lon: 153.1, lat: -26.65 },
  { id: 'perth', name: 'Perth', lon: 115.75, lat: -31.95 },
  { id: 'darwin', name: 'Darwin', lon: 130.84, lat: -12.46 },
  { id: 'port-hedland', name: 'Port Hedland', lon: 118.6, lat: -20.31 },
];

export const AU_SUBSEA_CABLES: SubseaCable[] = [
  // ─── TRANS-PACIFIC ──────────────────────────────────────────────────────────
  {
    id: 'sccn',
    name: 'Southern Cross Cable Network',
    status: 'active',
    corridor: 'Trans-Pacific',
    rfs: '2000',
    lengthKm: 30500,
    owners: 'Spark NZ, Singtel Optus, Telstra, Verizon',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Auckland → Fiji → Hawaii → California & Oregon (US)',
    segments: [
      // Southern leg: Sydney -> Auckland -> Fiji -> Hawaii -> Morro Bay, CA
      [
        [151.28, -33.87],
        [163.0, -35.8],
        [174.76, -36.85],
        [177.2, -26.0],
        [178.44, -18.14],
        [-172.0, -2.0],
        [-157.86, 21.31],
        [-139.0, 29.5],
        [-120.85, 35.37],
      ],
      // Northern leg: Sydney -> Fiji -> Hawaii -> Nedonna Beach, OR
      [
        [151.28, -33.87],
        [162.5, -26.5],
        [178.44, -18.14],
      ],
      [
        [-157.86, 21.31],
        [-142.0, 36.5],
        [-123.94, 45.64],
      ],
    ],
  },
  {
    id: 'sx-next',
    name: 'Southern Cross NEXT',
    status: 'active',
    corridor: 'Trans-Pacific',
    rfs: '2022',
    lengthKm: 15840,
    owners: 'Southern Cross (Spark, Optus, Telstra, Verizon)',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Auckland → Fiji → Tokelau / Kiribati → Los Angeles (US)',
    segments: [
      [
        [151.28, -33.87],
        [164.0, -34.2],
        [174.76, -36.85],
        [178.44, -18.14],
        [-171.8, -9.2],
        [-157.4, 1.9],
        [-138.0, 19.0],
        [-118.4, 33.86],
      ],
    ],
  },
  {
    id: 'hawaiki',
    name: 'Hawaiki',
    status: 'active',
    corridor: 'Trans-Pacific',
    rfs: '2018',
    lengthKm: 15000,
    owners: 'BW Digital',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Auckland → American Samoa → Hawaii → Oregon (US)',
    segments: [
      [
        [151.28, -33.87],
        [164.5, -36.6],
        [174.59, -36.12],
        [-177.0, -24.5],
        [-170.7, -14.28],
        [-164.0, 3.0],
        [-158.08, 21.33],
        [-141.0, 35.0],
        [-123.96, 45.2],
      ],
    ],
  },
  {
    id: 'telstra-endeavour',
    name: 'Telstra Endeavour',
    status: 'active',
    corridor: 'Trans-Pacific',
    rfs: '2008',
    lengthKm: 9125,
    owners: 'Telstra',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Oahu, Hawaii (US)',
    segments: [
      [
        [151.28, -33.87],
        [161.0, -22.0],
        [173.0, -6.0],
        [-171.0, 9.0],
        [-158.23, 21.55],
      ],
    ],
  },
  {
    id: 'tabua',
    name: 'Tabua',
    status: 'planned',
    corridor: 'Trans-Pacific',
    rfs: '2026',
    lengthKm: 14500,
    owners: 'Google (South Pacific Connect)',
    auHubs: ['Sydney', 'Sunshine Coast'],
    routeSummary: 'Sydney & Sunshine Coast → Fiji → Hawaii → California (US)',
    segments: [
      [
        [151.28, -33.87],
        [163.0, -28.0],
        [178.44, -18.14],
        [-169.5, 0.5],
        [-157.86, 21.31],
        [-138.0, 31.5],
        [-121.8, 36.6],
      ],
      [
        [153.1, -26.65],
        [165.0, -23.0],
        [178.44, -18.14],
      ],
    ],
  },

  // ─── EAST ASIA & GUAM ───────────────────────────────────────────────────────
  {
    id: 'ajc',
    name: 'Australia–Japan Cable (AJC)',
    status: 'active',
    corridor: 'East Asia',
    rfs: '2001',
    lengthKm: 12700,
    owners: 'Telstra, AT&T, NTT, SoftBank, Verizon',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Guam → Maruyama & Shima, Japan',
    segments: [
      [
        [151.28, -33.87],
        [157.0, -22.0],
        [154.0, -6.0],
        [149.0, 5.0],
        [144.79, 13.44],
        [142.5, 25.0],
        [139.96, 35.02],
      ],
    ],
  },
  {
    id: 'jga-s',
    name: 'JGA-South (Japan–Guam–Australia)',
    status: 'active',
    corridor: 'East Asia',
    rfs: '2020',
    lengthKm: 7081,
    owners: 'AARNet, Google, RTI',
    auHubs: ['Sydney', 'Sunshine Coast'],
    routeSummary: 'Sydney & Sunshine Coast → Guam (onward to Japan via JGA-North)',
    segments: [
      [
        [151.28, -33.87],
        [155.0, -27.5],
        [153.1, -26.65],
      ],
      [
        [155.0, -27.5],
        [156.5, -16.0],
        [152.0, -2.0],
        [144.69, 13.46],
        [141.5, 25.0],
        [139.96, 35.02],
      ],
    ],
  },
  {
    id: 'ppc-1',
    name: 'PPC-1 (PIPE Pacific Cable-1)',
    status: 'active',
    corridor: 'East Asia',
    rfs: '2009',
    lengthKm: 6900,
    owners: 'TPG Telecom',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Madang (PNG) → Guam',
    segments: [
      [
        [151.28, -33.87],
        [154.0, -21.0],
        [150.5, -11.5],
        [145.8, -5.22],
        [145.2, 4.5],
        [144.69, 13.46],
      ],
    ],
  },

  // ─── SOUTHEAST ASIA ─────────────────────────────────────────────────────────
  {
    id: 'indigo-west',
    name: 'INDIGO-West',
    status: 'active',
    corridor: 'Southeast Asia',
    rfs: '2019',
    lengthKm: 4600,
    owners: 'AARNet, Google, Indosat, Singtel, SubPartners, Telstra',
    auHubs: ['Perth', 'Sydney'],
    routeSummary: 'Sydney ↔ Perth (INDIGO-Central) → Jakarta → Singapore',
    segments: [
      // INDIGO-West trunk
      [
        [115.75, -31.95],
        [111.0, -21.5],
        [107.2, -10.5],
        [106.82, -6.1],
        [104.8, -1.5],
        [103.64, 1.3],
      ],
      // INDIGO-Central east-west subsea link
      [
        [151.28, -33.87],
        [147.0, -39.2],
        [135.0, -37.2],
        [123.0, -35.8],
        [114.5, -34.6],
        [115.75, -31.95],
      ],
    ],
  },
  {
    id: 'asc',
    name: 'Australia–Singapore Cable (ASC)',
    status: 'active',
    corridor: 'Southeast Asia',
    rfs: '2018',
    lengthKm: 4600,
    owners: 'Vocus',
    auHubs: ['Perth'],
    routeSummary: 'Perth → Christmas Island → Jakarta → Singapore',
    segments: [
      [
        [115.75, -31.95],
        [109.5, -21.0],
        [105.68, -10.45],
        [105.88, -6.07],
        [104.5, -1.8],
        [103.95, 1.32],
      ],
    ],
  },
  {
    id: 'djsc',
    name: 'Darwin–Jakarta–Singapore Cable (DJSC)',
    status: 'active',
    corridor: 'Southeast Asia',
    rfs: '2023',
    lengthKm: 7700,
    owners: 'Vocus',
    auHubs: ['Darwin', 'Port Hedland'],
    routeSummary: 'Darwin → Port Hedland → Christmas Island → Jakarta → Singapore',
    segments: [
      [
        [130.84, -12.46],
        [123.5, -15.5],
        [118.6, -20.31],
        [112.0, -16.0],
        [105.68, -10.45],
        [105.88, -6.07],
        [103.95, 1.32],
      ],
    ],
  },
  {
    id: 'jasuraus',
    name: 'JASURAUS',
    status: 'active',
    corridor: 'Southeast Asia',
    rfs: '1997',
    lengthKm: 2800,
    owners: 'Telstra, Indosat, Singtel',
    auHubs: ['Port Hedland'],
    routeSummary: 'Port Hedland → Jakarta, Indonesia',
    segments: [
      [
        [118.6, -20.31],
        [113.5, -13.5],
        [106.82, -6.1],
      ],
    ],
  },
  {
    id: 'seamewe-3',
    name: 'SEA-ME-WE 3',
    status: 'active',
    corridor: 'Southeast Asia',
    rfs: '1999',
    lengthKm: 39000,
    owners: 'International Consortium (90+ carriers)',
    auHubs: ['Perth'],
    routeSummary: 'Perth → Jakarta → Singapore → India → Suez → Europe (Germany)',
    segments: [
      [
        [115.75, -31.95],
        [110.0, -18.5],
        [106.82, -6.1],
        [103.82, 1.28],
        [98.0, 5.5],
        [80.0, 6.0],
        [72.85, 19.07],
        [58.5, 22.5],
        [43.1, 11.6],
        [32.5, 29.9],
        [28.0, 33.5],
        [12.0, 37.5],
        [-5.5, 36.0],
        [-9.2, 38.7],
        [-4.5, 48.4],
        [7.2, 53.6],
      ],
    ],
  },
  {
    id: 'bosun',
    name: 'Bosun (Australia Connect)',
    status: 'planned',
    corridor: 'Southeast Asia',
    rfs: '2026–2027',
    lengthKm: 4200,
    owners: 'Google',
    auHubs: ['Darwin'],
    routeSummary: 'Darwin → Christmas Island → Singapore',
    segments: [
      [
        [130.84, -12.46],
        [118.5, -12.0],
        [105.68, -10.45],
        [104.2, -4.0],
        [103.82, 1.28],
      ],
    ],
  },
  {
    id: 'talaylink',
    name: 'TalayLink',
    status: 'planned',
    corridor: 'Southeast Asia',
    rfs: '2027',
    lengthKm: 5200,
    owners: 'Google',
    auHubs: ['Perth'],
    routeSummary: 'Perth (Mandurah) → West of Sumatra → Southern Thailand',
    segments: [
      [
        [115.72, -32.53],
        [106.5, -20.5],
        [98.5, -6.5],
        [94.5, 4.5],
        [99.8, 7.5],
      ],
    ],
  },

  // ─── INDIAN OCEAN (MIDDLE EAST / AFRICA / GLOBAL) ───────────────────────────
  {
    id: 'oac',
    name: 'Oman Australia Cable (OAC)',
    status: 'active',
    corridor: 'Indian Ocean',
    rfs: '2022',
    lengthKm: 9800,
    owners: 'SUBCO',
    auHubs: ['Perth'],
    routeSummary: 'Perth → Cocos (Keeling) Islands → Muscat, Oman',
    segments: [
      [
        [115.75, -31.95],
        [106.0, -23.0],
        [96.83, -12.19],
        [81.0, -2.0],
        [68.0, 11.5],
        [58.54, 23.61],
      ],
    ],
  },
  {
    id: 'umoja',
    name: 'Umoja (Africa Connect)',
    status: 'planned',
    corridor: 'Indian Ocean',
    rfs: '2026–2027',
    lengthKm: 9500,
    owners: 'Google',
    auHubs: ['Perth'],
    routeSummary: 'Perth (Madora Bay) → Indian Ocean → Durban, South Africa',
    segments: [
      [
        [115.74, -32.45],
        [96.0, -34.5],
        [72.0, -34.0],
        [50.0, -32.5],
        [31.02, -29.86],
      ],
    ],
  },
  {
    id: 'waterworth',
    name: 'Project Waterworth',
    status: 'planned',
    corridor: 'Indian Ocean',
    rfs: '2030',
    lengthKm: 50000,
    owners: 'Meta',
    auHubs: ['Darwin'],
    routeSummary: 'US West ↔ Darwin ↔ India ↔ South Africa ↔ Brazil ↔ US East',
    segments: [
      // Westbound: Darwin -> India -> South Africa -> Brazil -> US East Coast
      [
        [130.84, -12.46],
        [114.0, -13.5],
        [92.0, -4.0],
        [72.85, 19.07],
        [56.0, 2.0],
        [38.0, -22.0],
        [18.42, -33.92],
        [-10.0, -22.0],
        [-38.52, -3.72],
        [-58.0, 18.0],
        [-74.0, 40.5],
      ],
      // Eastbound: Darwin -> Coral Sea -> US West Coast
      [
        [130.84, -12.46],
        [142.5, -10.5],
        [156.0, -14.0],
        [174.0, -4.0],
        [-160.0, 12.0],
        [-138.0, 26.0],
        [-122.4, 37.77],
      ],
    ],
  },

  // ─── SOUTH PACIFIC & TRANS-TASMAN ───────────────────────────────────────────
  {
    id: 'tga',
    name: 'Tasman Global Access (TGA)',
    status: 'active',
    corridor: 'South Pacific',
    rfs: '2017',
    lengthKm: 2288,
    owners: 'Spark NZ, Telstra, One NZ',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Raglan, New Zealand',
    segments: [
      [
        [151.28, -33.87],
        [163.0, -37.2],
        [174.87, -37.8],
      ],
    ],
  },
  {
    id: 'coral-sea',
    name: 'Coral Sea Cable System (CS2)',
    status: 'active',
    corridor: 'South Pacific',
    rfs: '2019',
    lengthKm: 4700,
    owners: 'Australia, Papua New Guinea, Solomon Islands',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Port Moresby (PNG) & Honiara (Solomon Islands)',
    segments: [
      [
        [151.28, -33.87],
        [154.5, -24.0],
        [152.5, -14.5],
        [147.18, -9.44],
      ],
      [
        [152.5, -14.5],
        [156.5, -11.5],
        [159.95, -9.43],
      ],
    ],
  },
  {
    id: 'gondwana-1',
    name: 'Gondwana-1',
    status: 'active',
    corridor: 'South Pacific',
    rfs: '2008',
    lengthKm: 2150,
    owners: 'OPT-NC',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Nouméa, New Caledonia',
    segments: [
      [
        [151.28, -33.87],
        [159.0, -28.0],
        [166.45, -22.27],
      ],
    ],
  },
  {
    id: 'apng-2',
    name: 'APNG-2',
    status: 'active',
    corridor: 'South Pacific',
    rfs: '2006',
    lengthKm: 1800,
    owners: 'Telstra, PNG DataCo',
    auHubs: ['Sydney'],
    routeSummary: 'Sydney → Port Moresby, Papua New Guinea',
    segments: [
      [
        [151.28, -33.87],
        [152.5, -23.5],
        [149.8, -15.5],
        [147.18, -9.44],
      ],
    ],
  },
];
