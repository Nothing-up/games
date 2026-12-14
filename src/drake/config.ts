/**
 * Drake's World: the stage settings the `browser.game` tool sends (pixel coordinates, the v2 format), and the
 * converter that turns them into a mission. A setting of `mission` launches a campaign mission instead.
 */
import type { Difficulty, MissionSpec, ObjectiveSpec, TriggerSpec, UnitPlacement, BuildingPlacement } from './sim/types.ts';
import type { SaveFile } from './sim/save.ts';
import { MISSIONS } from './missions/seaDogs.ts';
import { isSkirmishSize, makeSkirmish, type SkirmishSize } from './missions/skirmish.ts';

export interface DrakeObjective {
  type: 'build' | 'train' | 'harvest_timber' | 'harvest_bullion' | 'destroy_enemies';
  target?: string;
  count?: number;
  amount?: number;
  label?: string;
}
export interface DrakeIslandSpec { name?: string; x: number; y: number; rx?: number; ry?: number; trees?: number }
export interface DrakeShoalSpec { x: number; y: number; bullion?: number }
export interface DrakeUnitSpec { type: string; team?: 'player' | 'enemy'; x?: number; y?: number; count?: number }
export interface DrakeBuildingSpec { type: string; team?: 'player' | 'enemy'; x?: number; y?: number }
export interface DrakeWaveSpec { at_seconds: number; units: { type: string; count?: number }[]; message?: string }

export interface DrakeGameConfig {
  engine?: string;
  title?: string;
  briefing?: string;
  stage_type?: 'training_shipyard' | 'skirmish' | 'raid_defense' | 'treasure_hunt' | 'custom';
  faction?: 'sea_dogs' | 'golden_armada';
  timber_goal?: number;
  starting_timber?: number;
  starting_bullion?: number;
  starting_workers?: number;
  enemy_patrol?: boolean;
  seed?: number;
  objectives?: DrakeObjective[];
  islands?: DrakeIslandSpec[];
  shoals?: DrakeShoalSpec[];
  starting_units?: DrakeUnitSpec[];
  starting_buildings?: DrakeBuildingSpec[];
  waves?: DrakeWaveSpec[];
  custom_js?: string;
  /** A campaign mission id such as `sea-dogs/03`; when set, the settings above are ignored. */
  mission?: string;
  /** A random-chart skirmish against the Spanish admiral (missions/skirmish.ts); when set, the settings above are ignored. */
  skirmish?: { seed?: number; size?: SkirmishSize };
  difficulty?: Difficulty;
}

/** What the host page hands the frame on top of the stage settings. */
export interface DrakeLaunch {
  config: DrakeGameConfig;
  save?: SaveFile | null;
  campaign?: boolean; // show "Next mission" / "Campaign" buttons and post results
  next?: string | null;
  /** The player's three volumes, 0 to 1, kept by the host between games (the frame has no storage). */
  audio?: { music?: number; sfx?: number; voice?: number } | null;
}

const num = (v: unknown, d: number, lo: number, hi: number) => {
  const n = Number(v);
  return Math.max(lo, Math.min(hi, Number.isFinite(n) && v !== null && v !== '' ? n : d));
};
const T = (px: number) => (px - 16) / 32; // pixels to tiles

export function missionById(id: string | undefined): MissionSpec | null {
  if (!id) return null;
  const m = MISSIONS.find((x) => x.id === id);
  return m ? (JSON.parse(JSON.stringify(m)) as MissionSpec) : null;
}

/** Turn the v2 pixel stage settings (or a mission id) into a mission. */
export function missionFromConfig(raw: DrakeGameConfig): MissionSpec {
  const byId = missionById(raw.mission);
  if (byId) return byId;
  if (raw.skirmish) return makeSkirmish(num(raw.skirmish.seed, 1588, 1, 999999), isSkirmishSize(raw.skirmish.size) ? raw.skirmish.size : 'medium');
  const stage = raw.stage_type || 'training_shipyard';
  const goal = num(raw.timber_goal, 300, 100, 1500);
  const faction = raw.faction === 'golden_armada' ? 'golden_armada' : 'sea_dogs';
  const islands = (raw.islands || []).slice(0, 10);
  const mapIslands = islands.length
    ? islands.map((i) => ({ x: num(i.x, 400, 90, 1190) / 32, y: num(i.y, 400, 90, 730) / 32, rx: num(i.rx, 95, 40, 160) / 32, ry: num(i.ry, 80, 40, 150) / 32, trees: num(i.trees, 16, 0, 30), bare: num(i.trees, 16, 0, 30) === 0 }))
    : [
      { x: 175 / 32, y: 420 / 32, rx: 92 / 32, ry: 118 / 32, trees: 10 },
      { x: 520 / 32, y: 210 / 32, rx: 110 / 32, ry: 74 / 32, trees: 22 },
      { x: 560 / 32, y: 625 / 32, rx: 118 / 32, ry: 76 / 32, trees: 22 },
      { x: 1020 / 32, y: 400 / 32, rx: 120 / 32, ry: 130 / 32, trees: 16 },
      { x: 760 / 32, y: 415 / 32, rx: 48 / 32, ry: 42 / 32, bare: true },
    ];
  const shoals = (raw.shoals || []).length
    ? (raw.shoals || []).slice(0, 8).map((s) => ({ x: T(num(s.x, 500, 60, 1220)), y: T(num(s.y, 500, 60, 760)), bullion: num(s.bullion, 600, 100, 5000) }))
    : [{ x: T(380), y: T(540), bullion: 600 }, { x: T(760), y: T(270), bullion: 800 }, { x: T(850), y: T(580), bullion: 800 }];

  const buildings: BuildingPlacement[] = [];
  const sb = (raw.starting_buildings || []).slice(0, 10);
  if (!sb.some((b) => b.type === 'keep' && (b.team || 'player') === 'player')) buildings.push({ type: 'keep', x: T(288), y: T(420) });
  for (const b of sb) buildings.push({ type: b.type || 'keep', team: b.team === 'enemy' ? 'enemy' : 'player', x: T(num(b.x, 300, 0, 1280)), y: T(num(b.y, 420, 0, 820)) });

  const units: UnitPlacement[] = [];
  const workers = num(raw.starting_workers, 2, 1, 6);
  for (let i = 0; i < workers; i++) units.push({ type: 'worker', x: T(345 + (i % 2) * 28), y: T(365 + i * 36) });
  for (const u of (raw.starting_units || []).slice(0, 24)) {
    const team = u.team === 'enemy' ? 'enemy' : 'player';
    units.push({ type: u.type || 'caravel', team, x: T(num(u.x, team === 'enemy' ? 920 : 385, 0, 1280)), y: T(num(u.y, team === 'enemy' ? 360 : 440, 0, 820)), count: num(u.count, 1, 1, 8) });
  }
  const enemyPatrol = Boolean(raw.enemy_patrol) || stage === 'skirmish' || stage === 'raid_defense';
  if (enemyPatrol && !units.some((u) => u.team === 'enemy')) units.push({ type: 'patrol', team: 'enemy', x: T(890), y: T(260), order: 'patrol', patrol: [T(880), T(600)] });
  if (!sb.some((b) => b.team === 'enemy')) {
    const tribes = [
      { name: 'Red Reef Tribe', bx: 642, by: 225, skiffs: 1 },
      { name: 'Saltfang Corsairs', bx: 690, by: 620, skiffs: 2 },
      { name: 'Iron Cape Outpost', bx: 890, by: 410, skiffs: 1 },
    ];
    for (const tr of tribes) {
      buildings.push({ type: 'outpost', team: 'enemy', x: T(tr.bx), y: T(tr.by), name: tr.name });
      for (let i = 0; i < tr.skiffs; i++) units.push({ type: 'skiff', team: 'enemy', x: T(tr.bx + 26), y: T(tr.by - 18 + i * 36), order: 'guard' });
    }
  }

  const triggers: TriggerSpec[] = [];
  const waves = (raw.waves || []).slice(0, 8);
  const ws = waves.length ? waves : stage === 'raid_defense' ? [{ at_seconds: 35, units: [{ type: 'patrol', count: 2 }], message: 'Armada raiders approaching from the east!' }] : [];
  ws.forEach((w, i) => triggers.push({
    id: 'wave' + i,
    when: { time: num(w.at_seconds, 30, 1, 3600) },
    do: [
      { say: w.message || 'Enemy fleet sighted on the horizon!', who: 'Lookout' },
      { spawn: (w.units || []).map((u) => ({ type: u.type || 'patrol', count: num(u.count, 1, 1, 6) })), at: [38, 6 + (i * 2) % 14], team: 'enemy', order: 'raid' },
    ],
  }));

  let objectives: ObjectiveSpec[] = (raw.objectives || []).slice(0, 6).map((o) => {
    if (o.type === 'build' || o.type === 'train') return { type: o.type, target: o.target || (o.type === 'build' ? 'shipyard' : 'galleon'), count: o.count, label: o.label };
    if (o.type === 'harvest_timber' || o.type === 'harvest_bullion') return { type: o.type, amount: num(o.amount, o.type === 'harvest_timber' ? goal : 200, 1, 100000), label: o.label };
    return { type: 'destroy_enemies', label: o.label };
  });
  if (!objectives.length) {
    if (stage === 'treasure_hunt') objectives = [{ type: 'harvest_bullion', amount: 250, label: 'Plunder 250 Bullion from Shoals' }, { type: 'build', target: 'shipyard', label: 'Construct a Coastal Shipyard' }];
    else if (stage === 'raid_defense') objectives = [{ type: 'build', target: 'battery', label: 'Build a Shore Battery' }, { type: 'destroy_enemies', label: 'Repel the Armada Raiders' }];
    else if (stage === 'skirmish') objectives = [{ type: 'build', target: 'shipyard', label: 'Construct a Coastal Shipyard' }, { type: 'destroy_enemies', label: 'Sink all Enemy Vessels' }];
    else objectives = [{ type: 'build', target: 'shipyard', label: 'Harvest Timber & Build a Shipyard' }];
  }

  return {
    id: 'stage',
    title: String(raw.title || 'Mission I · The First Shipyard').slice(0, 80),
    briefing: [String(raw.briefing || 'Command your Pinnaces to harvest Timber from the wooded islands and construct a coastal Shipyard.').slice(0, 320)],
    faction,
    map: { w: 40, h: 26, islands: mapIslands, seed: num(raw.seed, 1588, 1, 999999) },
    shoals,
    start: { timber: num(raw.starting_timber, 60, 0, 2000), bullion: num(raw.starting_bullion, 50, 0, 2000) },
    units,
    buildings,
    objectives,
    lose: [{ type: 'no_buildings' }],
    triggers,
    shipyardCost: goal,
    custom_js: String(raw.custom_js || '').slice(0, 4000),
    camera: [0, 13],
  };
}
