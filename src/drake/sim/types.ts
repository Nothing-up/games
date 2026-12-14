/**
 * Drake's World: the simulation's data. Everything in `State` except `map` and the caches is plain data, so a
 * save is that data plus the engine version. Positions are world pixels; mission files use tiles (32 px).
 */

// 4 (26 Nov): wind and broadsides, and the thinking admiral. Saves and replays of 3 play differently, so are refused.
export const ENGINE_VERSION = 4;
export const TILE = 32;
export const STEP_HZ = 30;
export const STEP_DT = 1 / STEP_HZ;

export type Team = 'player' | 'enemy';
export type Faction = 'sea_dogs' | 'golden_armada';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type Domain = 'sea' | 'land';
export type MoveClass = 'small' | 'large' | 'land';
export type Armour = 'light' | 'heavy' | 'stone' | 'troop';
export type DamageKind = 'shot' | 'fire' | 'siege';
export type Stance = 'aggressive' | 'defensive' | 'hold';
export type Resource = 'timber' | 'bullion';
export type Placement = 'coast' | 'shore';

// ---- data tables --------------------------------------------------------------------------------------------

export interface UnitDef {
  id: string;
  name: [string, string]; // [sea_dogs name, golden_armada name]
  key: string; // hotkey letter on the building card
  r: number;
  hp: number;
  speed: number;
  vision: number;
  range: number;
  minRange?: number;
  damage: number;
  cd: number;
  kind: DamageKind;
  armour: Armour;
  armourVal: number;
  costT: number;
  costB: number;
  time: number;
  art: [string, string];
  move: MoveClass;
  requires: string[];
  tier: number;
  worker?: boolean;
  suicide?: boolean;
  splash?: number;
  /**
   * Where the guns bear (RTS review item 10): 'broadside' fires full weight from either side and 40% from the bow and
   * stern chasers; 'bow' only ahead (a bomb ketch aims with its hull); 'all' any way (boats with swivels, troops).
   */
  guns?: 'broadside' | 'bow' | 'all';
  /** How much the wind matters to it: 1 a ship under sail, less for one that can row, 0 for troops. */
  wind?: number;
  carry?: number; // transport capacity
  ability?: 'spyglass' | 'hero';
  enemyOnly?: boolean;
  blurb: string;
}

export interface BuildingDef {
  id: string;
  name: [string, string];
  key: string;
  r: number;
  hp: number;
  costT: number;
  costB: number;
  time: number;
  vision: number;
  range: number;
  damage: number;
  cd: number;
  kind: DamageKind;
  splash?: number;
  armourVal: number;
  art: string;
  place: Placement;
  requires: string[];
  tier: number;
  trains: string[];
  researches: string[];
  dropoff?: boolean;
  cap?: number;
  heal?: number;
  garrison?: number;
  keepTier?: number; // keep line: 1, 2, 3
  upgradeOf?: string; // reached by an upgrade, never placed
  blurb: string;
}

export interface UpgradeDef {
  id: string;
  name: string;
  key: string;
  at: string[]; // building types that research it
  costT: number;
  costB: number;
  time: number;
  tier: number;
  requires: string[]; // buildings
  after?: string; // earlier upgrade needed
  turnsInto?: string; // building type change (keep -> harbour, battery -> bastion)
  blurb: string;
}

// ---- mission files (tile coordinates) -----------------------------------------------------------------------

export type Pt = [number, number];

export interface IslandSpec {
  x: number;
  y: number;
  rx: number;
  ry: number;
  trees?: number;
  rock?: boolean;
  bare?: boolean; // sand only, no forest
}

export interface RectSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  tile: 'deep' | 'shallow' | 'reef' | 'sand' | 'forest' | 'rock';
  trees?: number;
}

export interface MapSpec {
  w: number;
  h: number;
  islands?: IslandSpec[];
  rects?: RectSpec[];
  reefs?: { x: number; y: number; rx: number; ry: number }[];
  shallows?: { x: number; y: number; rx: number; ry: number }[];
  rows?: string[]; // ~ deep, - shallow, # reef, . sand, T forest, ^ rock
  ring?: number; // shallow ring width round land, default 1
  seed?: number;
}

export interface UnitPlacement {
  type: string;
  team?: Team;
  x: number;
  y: number;
  count?: number;
  tag?: string;
  order?: 'guard' | 'hold' | 'patrol' | 'raid' | 'idle';
  patrol?: Pt;
  stance?: Stance;
  hull?: number; // hull multiplier for a named ship (a treasure galleon, a flagship)
}

export interface BuildingPlacement {
  type: string;
  team?: Team;
  x: number;
  y: number;
  tag?: string;
  complete?: boolean;
  name?: string;
}

export type ObjectiveSpec =
  | { id?: string; type: 'build'; target: string; count?: number; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'train'; target: string; count?: number; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'harvest_timber' | 'harvest_bullion'; amount: number; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'destroy_enemies'; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'destroy'; tag: string; count?: number; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'destroy_buildings'; target?: string; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'survive'; seconds: number; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'reach'; area: string; tag?: string; units?: string[]; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'escort'; tag: string; area: string; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'protect'; tag: string; label?: string; hidden?: boolean; bonus?: boolean }
  | { id?: string; type: 'hold'; area: string; seconds: number; label?: string; hidden?: boolean; bonus?: boolean };

export type LoseSpec =
  | { type: 'no_buildings' }
  | { type: 'no_units' }
  | { type: 'no_forces' } // no buildings and no armed ships
  | { type: 'lose_tag'; tag: string; reason?: string }
  | { type: 'timeout'; seconds: number; reason?: string };

export type TriggerWhen =
  | { start: true }
  | { time: number }
  | { every: number; from?: number; until?: number }
  | { destroyed: string } // every unit/building with the tag is gone
  | { built: string; team?: Team }
  | { trained: string; count?: number }
  | { enter: string; team?: Team; tag?: string }
  | { resource: Resource; atLeast: number }
  | { objective: string; state: 'done' | 'failed' }
  | { countdown: string }
  | { hp_below: string; pct: number }
  | { enemies_left: number };

export type TriggerDo =
  | { say: string; who?: string }
  | { spawn: { type: string; count?: number }[]; at: string | Pt; team?: Team; tag?: string; order?: 'attack_move' | 'move' | 'guard' | 'raid' | 'patrol'; to?: string | Pt }
  | { order: string; move?: string | Pt; attack_move?: string | Pt; patrol?: [string | Pt, string | Pt] }
  | { reveal: string | Pt; radius?: number; seconds?: number }
  | { objective_add: ObjectiveSpec }
  | { objective_reveal: string }
  | { objective_done: string }
  | { objective_fail: string }
  | { win: true }
  | { lose: string }
  | { give: { timber?: number; bullion?: number }; team?: Team }
  | { unlock: string[] }
  | { camera: string | Pt }
  | { countdown: string; seconds: number; label: string }
  | { countdown_stop: string }
  | { commander: 'attack_now' | 'pause' | 'resume' };

export interface TriggerSpec {
  id?: string;
  when: TriggerWhen;
  do: TriggerDo[];
  repeat?: boolean;
}

export interface CommanderSpec {
  income?: { timber: number; bullion: number; every: number };
  build?: string[];
  rebuild?: boolean;
  attack?: { first: number; every: number; size: number; grow?: number; max?: number; rally?: string | Pt; target?: string | Pt };
  defend?: number;
  harvesters?: number; // how many enemy workers to keep, raidable (0 = trickle only)
  maxArmy?: number; // ships it keeps at most (normal difficulty), default 12
  /**
   * The thinking admiral (RTS review item 8, 26 Nov), on unless false: he knows only the buildings his ships have
   * seen (and your harbour from the start), sends a scout, raids your workers between waves, pulls hurt ships home
   * to mend, calls a beaten wave off, picks the weakest place he knows to strike, and builds to answer your fleet.
   */
  smart?: boolean;
  /** Raids on your workers: when the first sails, how often, how many. Default from the attack rule; false for none. */
  raid?: { first: number; every: number; size?: number } | false;
  /** Ships he may build in answer to yours, beyond the build list (they still need the building that makes them). */
  answers?: string[];
}

export interface MissionSpec {
  id: string;
  title: string;
  year?: string;
  place?: string;
  briefing: string[];
  debrief?: string[];
  plate?: string;
  /** A wide picture for the briefing and the end of the mission (`mission-01` is art/drake-rts/mission-01.webp). */
  picture?: string;
  speaker?: string;
  faction: Faction;
  map: MapSpec;
  shoals?: { x: number; y: number; bullion?: number }[];
  start: { timber: number; bullion: number };
  enemyStart?: { timber: number; bullion: number };
  units: UnitPlacement[];
  buildings: BuildingPlacement[];
  allowed?: string[];
  objectives: ObjectiveSpec[];
  lose?: LoseSpec[];
  triggers?: TriggerSpec[];
  points?: Record<string, Pt>;
  areas?: Record<string, { x: number; y: number; w: number; h: number }>;
  commander?: CommanderSpec;
  camera?: Pt;
  night?: boolean;
  shipyardCost?: number;
  par?: number;
  custom_js?: string;
  /**
   * The wind (RTS review item 10): `from` is the compass bearing it blows from in degrees (0 north, 90 east),
   * `strength` 0 to 1, `shifts` whether it veers and backs as the game goes on. Left out, it comes from the chart's seed
   * and shifts; false for a flat calm.
   */
  wind?: { from?: number; strength?: number; shifts?: boolean } | false;
  tips?: string[];
}

// ---- live state ---------------------------------------------------------------------------------------------

export type Order =
  // pace: a group's sailing speed (its slowest ship's), so a fleet ordered together arrives together
  | { k: 'move'; x: number; y: number; pace?: number }
  | { k: 'attack_move'; x: number; y: number; pace?: number }
  | { k: 'attack'; id: number; auto?: boolean; lx?: number; ly?: number }
  | { k: 'harvest'; id: number; res: Resource }
  | { k: 'return'; res: Resource }
  | { k: 'build'; id: number }
  | { k: 'repair'; id: number }
  | { k: 'patrol'; ax: number; ay: number; bx: number; by: number; leg: number }
  | { k: 'hold' }
  | { k: 'guard'; x: number; y: number; r: number }
  | { k: 'raid' }
  | { k: 'board'; id: number }
  | { k: 'unload'; x: number; y: number }
  | { k: 'garrison'; id: number };

export interface Crewman {
  phase: 'to_tree' | 'chop' | 'to_ship';
  x: number;
  y: number;
  carrying: number;
  chops: number;
  swing: number;
}

export interface Unit {
  id: number;
  type: string;
  team: Team;
  x: number;
  y: number;
  px: number;
  py: number;
  r: number;
  angle: number;
  hp: number;
  maxHp: number;
  cooldown: number;
  abilityCd: number;
  ability2Cd: number;
  stance: Stance;
  orders: Order[];
  cargo: number;
  cargoType: Resource;
  crew: Crewman | null;
  tags: string[];
  lastHitBy: number;
  lastHitAt: number;
  homeX: number;
  homeY: number;
  workTimer: number;
  buffUntil: number;
  broadside: number;
  passengers: Unit[];
  fleeAt: number;
}

export type QueueItem =
  | { kind: 'unit'; type: string; time: number; costT: number; costB: number }
  | { kind: 'research'; id: string; time: number; costT: number; costB: number };

export interface Building {
  id: number;
  type: string;
  team: Team;
  name: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  progress: number; // 0..1
  complete: boolean;
  selfBuild: boolean;
  queue: QueueItem[];
  timer: number;
  rally: { x: number; y: number; mode: 'move' | 'timber' | 'bullion'; targetId: number } | null;
  cooldown: number;
  tags: string[];
  garrison: Unit[];
  lastHitAt: number;
  lastHitBy: number;
}

export interface Tree {
  id: number;
  x: number;
  y: number;
  timber: number;
  max: number;
  r: number;
  hue: number;
}

export interface Shoal {
  id: number;
  x: number;
  y: number;
  bullion: number;
  max: number;
  r: number;
}

export interface Projectile {
  x: number;
  y: number;
  tx: number;
  ty: number;
  targetId: number;
  dmg: number;
  kind: DamageKind;
  splash: number;
  speed: number;
  team: Team;
  from: number;
  arc: number;
}

export interface TeamState {
  timber: number;
  bullion: number;
  upgrades: Record<string, number>;
  unlocked: string[];
  totalTimber: number;
  totalBullion: number;
  trained: Record<string, number>;
  built: Record<string, number>;
  lost: number;
  sunk: number;
}

export interface ObjectiveState {
  id: string;
  spec: ObjectiveSpec;
  state: 'active' | 'done' | 'failed';
  hidden: boolean;
  progress: number; // survive / hold timers
}

export interface Countdown {
  id: string;
  label: string;
  endsAt: number;
}

export interface CommanderState {
  nextIncome: number;
  nextAttack: number;
  waveSize: number;
  buildIdx: number;
  paused: boolean;
  lost: { type: string; x: number; y: number; at: number }[];
  waves: number;
  // the thinking admiral (sim/commander.ts); optional so older saves still load
  /** Your buildings he knows of: id and where. */
  known?: { id: number; x: number; y: number }[];
  /** Your warships his lookouts have counted lately, by type (fading as the sighting ages). */
  seen?: Record<string, number>;
  /** What he is building to answer your fleet, if anything, and the answers already reported to you. */
  answer?: string;
  told?: string[];
  nextRaid?: number;
  nextScout?: number;
  /** The wave at sea: its ships and how many it set out with. */
  wave?: number[];
  waveFrom?: number;
  raids?: number;
  retreats?: number;
}

export interface Flare {
  x: number;
  y: number;
  r: number;
  until: number;
}

export type SimEvent =
  | { t: 'sfx'; s: string; x?: number; y?: number; size?: number }
  | { t: 'toast'; text: string }
  | { t: 'say'; who: string; text: string }
  /**
   * Something to draw. `fire`: a ship or fort fires from (x, y) at (tx, ty); `a` the ship's heading (a fort: the way
   * its gun points), `k` 'side' (a broadside), 'bow' (chase guns) or 'fort', `text` the unit type, `r` its size,
   * `color` its team. `hit`: a shot lands at (x, y); `k` what it struck: 'hull', 'stone', 'troop' or 'water'. Events
   * are only read by the screen; emitting one never touches the world's dice.
   */
  | { t: 'fx'; fx: string; x: number; y: number; tx?: number; ty?: number; text?: string; color?: string; r?: number; art?: string; a?: number; k?: string }
  | { t: 'alert'; x: number; y: number }
  | { t: 'objectives' }
  | { t: 'outcome'; result: 'win' | 'lose'; reason: string }
  | { t: 'hook'; name: string; data: unknown }
  | { t: 'camera'; x: number; y: number };

export interface Stats {
  shipsLost: number;
  shipsSunk: number;
  buildingsLost: number;
  buildingsRazed: number;
}

export interface State {
  v: number;
  tick: number;
  time: number;
  rng: number;
  nextId: number;
  mission: MissionSpec;
  difficulty: Difficulty;
  units: Unit[];
  buildings: Building[];
  trees: Tree[];
  shoals: Shoal[];
  projectiles: Projectile[];
  flares: Flare[];
  teams: Record<Team, TeamState>;
  objectives: ObjectiveState[];
  fired: Record<string, boolean>;
  lastEvery: Record<string, number>;
  countdowns: Countdown[];
  commander: CommanderState;
  explored: string; // run-length fog memory for saves; live copy in caches
  outcome: { result: 'win' | 'lose'; reason: string } | null;
  stats: Stats;
  lastAlert: number;
  shipyardCost: number;
  /** The wind: the way it blows toward (radians), its strength 0 to 1, and when it next shifts. */
  wind?: { a: number; k: number; next: number };
}
