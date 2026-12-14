/**
 * Pure types for Masaq's Reach — Sovereign Australia (masaq-risk).
 * Zero DOM or Node dependencies so the simulation runs identically in browser iframe, Astro host, and Node tests.
 */

export const ENGINE_VERSION = 'masaq-risk-1';

export type CountryId = string;

export type ScenarioId = 'campaign' | 'train_megawatts' | 'train_minerals' | 'train_consent' | 'train_coalition';

export interface CoalitionState {
  investorsRecruited: string[];
  nrfMatched: boolean;
  datacentresRecruited: string[];
  universitiesRecruited: string[];
  cohortLaunched: boolean;
}

export type SupplyLink = 'equipment' | 'fabs' | 'packaging' | 'research' | 'subsea';

export type DealKind =
  | 'minerals_equipment'
  | 'minerals_fabs'
  | 'packaging_subsea'
  | 'open_research'
  | 'minerals_export';

export type NegotiationGiveId =
  | 'pilbara_lithium'
  | 'treasury_cofund'
  | 'clean_energy_quota'
  | 'consented_corpus';

export type NegotiationGetId =
  | 'euv_lithography'
  | 'wafer_hbm_quota'
  | 'cowos_subsea'
  | 'open_weights_coop'
  | 'custom_silicon_ip'
  | 'processed_revenue'
  | 'tariff_quota_relief';

export type NegotiationTier = 1 | 2 | 3;

export type EnergyProjectId =
  | 'pilbara_solar'
  | 'sa_solar_battery'
  | 'bass_wind'
  | 'snowy_hydro'
  | 'tas_hydro'
  | 'qld_renewables'
  | 'hvdc_interconnect';

export type DataCentreId =
  | 'nci_canberra'
  | 'pawsey_wa'
  | 'melbourne_sovereign'
  | 'sa_renewable_dc'
  | 'qld_sovereign_dc';

export type ModelRungId =
  | 'rung1_ned_kelly'
  | 'rung2_edith_cowan'
  | 'rung3_working_fleet'
  | 'rung4_first_nations';

export type GovProgramId =
  | 'nrf_crit_tech'
  | 'cefc_arena'
  | 'fmia_nif'
  | 'rdti_ncris';

export type PressureKind =
  | 'us_hyperscaler_trap'
  | 'export_quota_squeeze'
  | 'fab_outbid'
  | 'copyright_lobby'
  | 'subsea_disruption'
  | 'summit_conformity';

export type PressureLetter = 'A' | 'B' | 'C' | 'D' | 'E';

export interface CountryNode {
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
  /** Which deal kinds this country can sign with Australia. */
  availableDeals: DealKind[];
  /** Current bilateral relation (-100..100). */
  relation: number;
  /** Whether a deal has been struck with this country. */
  dealSigned: DealKind | null;
}

export interface CalendarEvent {
  round: number;
  date: string;
  title: string;
  place: string;
  grouping: string;
  note: string;
}

export interface EnergyProjectSpec {
  id: EnergyProjectId;
  name: string;
  region: string;
  contractKind: 'ppa' | 'firming' | 'transmission';
  cleanGw: number;
  cleanPctGain: number;
  coalRetiredPct: number;
  stabilityGain: number;
  budgetCost: number;
  mineralsCost: number;
  /** Real Australian construction / contracting lead time in years. */
  buildYears: number;
  note: string;
}

export interface DataCentreSpec {
  id: DataCentreId;
  name: string;
  region: string;
  sovereignGw: number;
  cleanGwRequired: number;
  budgetCost: number;
  mineralsCost: number;
  /** Construction lead time in years (applied in 5-year Own the Megawatts mode). */
  buildYears: number;
  requiredLinks: SupplyLink[];
  usDependencyDrop: number;
  note: string;
}

export interface ConstructionItem {
  kind: 'energy' | 'datacentre';
  id: EnergyProjectId | DataCentreId;
  name: string;
  roundsLeft: number;
  totalRounds: number;
}

export interface ModelRungSpec {
  id: ModelRungId;
  rung: 1 | 2 | 3 | 4;
  name: string;
  models: string;
  sovereignGwRequired: number;
  budgetCost: number;
  corpusRequired: number;
  consentRequired: number;
  requiresPrior?: ModelRungId;
  usDependencyDrop: number;
  note: string;
}

export type EnvoyKey = 'aws' | 'azure' | 'frontier';

export interface PoisonedOffer {
  id: string;
  round: number;
  title: string;
  sponsor: string;
  envoyKey: EnvoyKey;
  envoyName: string;
  envoyRole: string;
  /** Short, in-character spoken pitch from the hyperscaler envoy. */
  dialogue: string;
  /** Real-world US hyperscaler(s) behind this class of proposal. */
  usCompanies: string;
  /** Real-world Australian local companies/facilities that lose out or offer the sovereign alternative. */
  localAlternatives: string;
  /** Whether/how Australia's existing agreements (CPTPP Ch.14, US CLOUD Act, SOCI/FIRB) affect accepting or declining. */
  treatyCheck: string;
  headlineGw: number;
  budgetBonus: number;
  usDependencySpike: number;
  gridDrainGw: number;
  consentPenalty: number;
  pitch: string;
  hiddenCatch: string;
}

export interface WorldPressureOption {
  letter: PressureLetter;
  kind: PressureKind;
  targetCc: CountryId;
  title: string;
  summary: string;
  dispatch: string;
  /** Deterministic priority weight for Doctrine scoring. */
  score: number;
}

export interface DispatchEntry {
  round: number;
  who: 'edith' | 'canberra' | 'summit';
  title: string;
  text: string;
  badge?: string;
}

export interface AustraliaState {
  /** Public + superannuation capital available (A$B). */
  budgetB: number;
  /** Critical mineral export leverage (lithium, rare earths, silica, copper units). */
  minerals: number;
  /** Consented sovereign corpus units (Nothing Up, CSIRO Data61, AIATSIS/LDaCA). */
  corpus: number;
  /** Dedicated domestic firm clean power available for sovereign compute (GW). */
  cleanCapacityGw: number;
  /** Domestic firm clean power already committed to sovereign & hyperscaler DCs (GW). */
  allocatedCleanGw: number;
  /** Clean share of Australia's electricity grid (%). Starts at 38% (20 solar + 14 wind + 4 hydro). */
  cleanGridPct: number;
  /** Coal share of grid (%). Starts at 43%. */
  coalGridPct: number;
  /** National grid stability (0..100). <= 0 triggers Grid Blackout defeat. */
  gridStability: number;
  /** Truly sovereign Australian data-centre compute online (GW). Starts at 0.05 GW (~120 GPUs). */
  sovereignGw: number;
  /** Foreign/US hyperscaler rented capacity on Australian soil (GW). Starts at 1.55 GW. */
  rentedUsGw: number;
  /** Strategic dependency on US frontier labs & hyperscalers (0..100%). Starts at 85%. */
  usDependency: number;
  /** Consent, copyright & First Nations provenance integrity (0..100%). Starts at 84%. */
  consentIntegrity: number;
  /** Diplomatic capital across Australia's 8 tables. */
  diplomacy: number;
  /** Secured supply-chain links (count of active partnerships per link). */
  supplyLinks: Record<SupplyLink, number>;
  /** Completed domestic clean energy projects. */
  energyBuilt: EnergyProjectId[];
  /** Commissioned sovereign data centres. */
  datacentresBuilt: DataCentreId[];
  /** Trained & deployed Australian model rungs. */
  modelsTrained: ModelRungId[];
  /** Existing Australian treaties that have been renegotiated onto sovereign terms. */
  treatiesRenegotiated: TreatyId[];
  /** Active energy/DC projects under construction (with real lead times in 5-year mode). */
  constructionQueue: ConstructionItem[];
  /** Already-funded real Australian pipeline projects that have come online. */
  pipelineDelivered: string[];
  /** Whether Australia has passed the High-Risk AI & Provenance Act. */
  provenanceActPassed: boolean;
  /** Whether First Nations custodian protocol (AIATSIS/LDaCA) is ratified. */
  custodianProtocolRatified: boolean;
  /** Whether Superannuation Co-Investment Mandate (A$4.1T pool) has been mobilised. */
  superCoInvestUnlocked: boolean;
  /** Whether the Clean-Grid Data Centre Mandate (Scope 2 firming rule) is law. */
  scope2MandatePassed: boolean;
  /** Effective Australian sovereign fleet compute efficiency (TFLOP/s per Watt). */
  tflopsPerW: number;
  /** Whether Ends of Inventions Labs Open Efficiency Framework (free-use, non-resale training standard) is adopted. */
  efficiencyFrameworkPassed: boolean;
  /** Australian Government AI funding programs unlocked via the Canberra Funding Pitch mini-game. */
  govGrantsWon: GovProgramId[];
  /** Coalition of the Willing state (NRF + co-investors + AU DCs + AU universities -> 1B student startups). */
  coalition: CoalitionState;
}

export type TreatyId =
  | 'cptpp_ch14'
  | 'rcep_ch12'
  | 'aukus_p2'
  | 'us_au_minerals'
  | 'sadea_sg'
  | 'quad_tech'
  | 'apec_ai_2026'
  | 'five_eyes_ai';

export interface ExistingTreatySpec {
  id: TreatyId;
  name: string;
  short: string;
  forum: string;
  partners: CountryId[];
  year: string;
  currentTerms: string;
  renegotiatedTerms: string;
  budgetCost: number;
  mineralsCost: number;
  diplomacyCost: number;
  grantsLinks: SupplyLink[];
  usDependencyDrop: number;
  consentGain: number;
  corpusGain: number;
  budgetGain: number;
}

export type OrderKind =
  | 'deal'
  | 'negotiate'
  | 'renegotiate'
  | 'haggle_collapse'
  | 'energy'
  | 'datacentre'
  | 'model'
  | 'governance'
  | 'gov_grant'
  | 'coalition_recruit'
  | 'accept_offer'
  | 'reject_offer'
  | 'end_round'
  | 'edith_turn';

export type Order =
  | { c: 'deal'; cc: CountryId; deal: DealKind }
  | { c: 'negotiate'; cc: CountryId; give: NegotiationGiveId; get: NegotiationGetId; tier: NegotiationTier }
  | {
      c: 'renegotiate';
      treaty: TreatyId;
      mineralsDelta?: number;
      budgetDelta?: number;
      budgetGainDelta?: number;
      diplomacyDelta?: number;
      bonusUsDepDrop?: number;
      consentDelta?: number;
      corpusDelta?: number;
      tflopsDelta?: number;
    }
  | { c: 'haggle_collapse'; treaty: TreatyId; reason: string }
  | { c: 'energy'; project: EnergyProjectId }
  | { c: 'datacentre'; dc: DataCentreId }
  | { c: 'model'; rung: ModelRungId }
  | {
      c: 'governance';
      policy:
        | 'provenance_act'
        | 'custodian_protocol'
        | 'corpus_drive'
        | 'super_co_invest'
        | 'scope2_mandate'
        | 'efficiency_framework';
    }
  | {
      c: 'coalition_recruit';
      pillar: 'investors' | 'nrf' | 'datacentres' | 'universities' | 'launch_cohort';
      partnerId?: string;
      partnerName?: string;
    }
  | {
      c: 'gov_grant';
      program: GovProgramId;
      score: number;
      budgetAwardB: number;
    }
  | { c: 'accept_offer'; offerId: string }
  | { c: 'reject_offer'; offerId: string }
  | { c: 'end_round' }
  | { c: 'edith_turn'; letter: PressureLetter; kind: PressureKind; targetCc: CountryId; dispatch: string; source?: string };

export interface OrderRecord {
  /** Round in which the order was issued. */
  r: number;
  /** Monotonic sequence index. */
  seq: number;
  /** Seconds since game start (rounded to 0.1s) for playtest wait metrics. */
  t: number;
  order: Order;
}

export type OutcomeReason =
  | 'sovereign_sufficiency'
  | 'digital_vassalage'
  | 'grid_blackout'
  | 'calendar_expired';

export interface GameOutcome {
  result: 'win' | 'lose';
  reason: OutcomeReason;
  round: number;
  summary: string;
}

export interface ReachSnapshot {
  countries?: Record<string, { chips?: string; models?: string; dc_gw?: number; energy?: Record<string, number> }>;
  groupings?: { key: string; name: string; members: string[] }[];
  calendar?: { grouping?: string; title?: string; start?: string; place?: string; note?: string }[];
}

export interface PlayTally {
  dealsSigned: number;
  treatiesRenegotiated: number;
  energyProjects: number;
  datacentresBuilt: number;
  modelsTrained: number;
  offersAccepted: number;
  offersRejected: number;
  peakSovereignGw: number;
  minUsDependency: number;
  finalCleanPct: number;
  finalConsentPct: number;
  roundsPlayed: number;
}

export interface WorldState {
  version: string;
  scenario: ScenarioId;
  seed: number;
  round: number;
  maxRounds: number;
  actionsLeft: number;
  maxActionsPerRound: number;
  awaitingEdith: boolean;
  /** Active US "Poisoned Chalice" offer waiting for Canberra's answer. */
  pendingOffer: PoisonedOffer | null;
  /** Current 5 pressure options prepared for Edith Cowan when awaitingEdith is true. */
  pendingPressures: WorldPressureOption[];
  /** Number of consecutive summits where all 4 Sovereign Sufficiency pillars held. */
  sufficiencyStreak: number;
  au: AustraliaState;
  countries: Record<CountryId, CountryNode>;
  countryOrder: CountryId[];
  calendar: CalendarEvent[];
  dispatches: DispatchEntry[];
  log: OrderRecord[];
  seq: number;
  /** Simulated elapsed seconds for playtest timing. */
  elapsedSec: number;
  outcome: GameOutcome | null;
  tally: PlayTally;
  /** Active shipping / export shocks decaying each round. */
  activeShocks: { kind: PressureKind; targetCc: CountryId; roundsLeft: number; label: string }[];
  /** Active glowing trade arcs from Australia to deal partners. */
  tradeArcs: { to: CountryId; deal: DealKind; round: number; disrupted?: boolean }[];
}

export interface PlayRecord {
  v: 1;
  engine: string;
  scenario?: ScenarioId;
  seed: number;
  at: number;
  whole: boolean;
  seconds: number;
  result: 'win' | 'lose' | null;
  reason: OutcomeReason | null;
  rounds: number;
  log: OrderRecord[];
  tally: PlayTally;
  edithMode?: string;
}
