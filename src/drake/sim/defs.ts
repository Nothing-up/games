/** Drake's World: the unit, building and upgrade tables, and the damage table. All balance lives here. */
import type { Armour, BuildingDef, DamageKind, UnitDef, UpgradeDef } from './types.ts';

const U = (d: Omit<UnitDef, 'armourVal'> & { armourVal?: number }): UnitDef => ({ armourVal: 0, ...d });

export const UNITS: Record<string, UnitDef> = {
  worker: U({
    id: 'worker', name: ['Pinnace', 'Supply Barge'], key: 'P', r: 13, hp: 85, speed: 96, vision: 195, range: 0, damage: 0, cd: 1,
    kind: 'shot', armour: 'light', costT: 75, costB: 0, time: 4.5, art: ['unit-pinnace', 'unit-barge'], move: 'small',
    requires: [], tier: 1, worker: true, wind: 0.5, blurb: 'Harvests timber and bullion, builds and repairs.',
  }),
  caravel: U({
    id: 'caravel', name: ['Caravel', 'Oar Galley'], key: 'C', r: 15, hp: 115, speed: 132, vision: 290, range: 140, damage: 12, cd: 0.85,
    kind: 'shot', armour: 'light', costT: 90, costB: 20, time: 4.5, art: ['unit-caravel', 'unit-caravel'], move: 'small',
    requires: ['shipyard'], tier: 1, ability: 'spyglass', guns: 'broadside', wind: 1, blurb: 'Fast scout. Spyglass [Q] clears the fog for 10 s.',
  }),
  galleon: U({
    id: 'galleon', name: ['Race-Built Galleon', 'War Galleon'], key: 'G', r: 18, hp: 220, speed: 82, vision: 230, range: 170, damage: 24, cd: 1.2,
    kind: 'shot', armour: 'heavy', armourVal: 1, costT: 140, costB: 45, time: 6, art: ['unit-galleon', 'unit-galleon'], move: 'large',
    requires: ['shipyard'], tier: 1, guns: 'broadside', wind: 1, blurb: 'The line of battle. Needs deep water.',
  }),
  transport: U({
    id: 'transport', name: ['Troop Hoy', 'Urca Transport'], key: 'T', r: 16, hp: 170, speed: 100, vision: 200, range: 0, damage: 0, cd: 1,
    kind: 'shot', armour: 'heavy', costT: 100, costB: 20, time: 5, art: ['unit-barge', 'unit-barge'], move: 'small',
    requires: ['shipyard'], tier: 1, carry: 6, wind: 1, blurb: 'Carries six troops. Right-click sand to land them.',
  }),
  hellburner: U({
    id: 'hellburner', name: ['Hellburner', 'Mortar Brig'], key: 'F', r: 14, hp: 75, speed: 132, vision: 190, range: 36, damage: 95, cd: 0.5,
    kind: 'fire', armour: 'light', costT: 100, costB: 35, time: 5, art: ['unit-pinnace', 'unit-pinnace'], move: 'small',
    requires: ['foundry'], tier: 2, suicide: true, splash: 105, wind: 0.6, blurb: 'Fireship. Rams and burns everything near it.',
  }),
  frigate: U({
    id: 'frigate', name: ['Culverin Frigate', 'Bombardier'], key: 'R', r: 16, hp: 140, speed: 74, vision: 260, range: 265, damage: 30, cd: 2,
    kind: 'shot', armour: 'heavy', costT: 150, costB: 60, time: 6.5, art: ['unit-galleon', 'unit-galleon'], move: 'large',
    requires: ['foundry'], tier: 2, guns: 'broadside', wind: 1, blurb: 'Long culverins. Outranges everything but the ketch.',
  }),
  ketch: U({
    id: 'ketch', name: ['Bomb Ketch', 'Bomb Galliot'], key: 'K', r: 16, hp: 120, speed: 70, vision: 240, range: 310, minRange: 90, damage: 42, cd: 3,
    kind: 'siege', armour: 'light', costT: 160, costB: 70, time: 7, art: ['unit-patache', 'unit-patache'], move: 'large',
    requires: ['foundry'], tier: 2, splash: 44, guns: 'bow', wind: 1, blurb: 'Mortar. Wrecks buildings from afar; helpless up close.',
  }),
  manowar: U({
    id: 'manowar', name: ['Man-of-War', 'Royal Galleon'], key: 'M', r: 21, hp: 440, speed: 64, vision: 260, range: 215, damage: 40, cd: 1.4,
    kind: 'shot', armour: 'heavy', armourVal: 3, costT: 260, costB: 120, time: 9, art: ['unit-galleon', 'unit-galleon'], move: 'large',
    requires: ['drydock'], tier: 3, guns: 'broadside', wind: 1, blurb: 'Three decks of guns. Slow and very hard to sink.',
  }),
  hero: U({
    id: 'hero', name: ['Sir Francis Drake', 'Admiral Santa Cruz'], key: '', r: 20, hp: 380, speed: 102, vision: 290, range: 185, damage: 32, cd: 1,
    kind: 'shot', armour: 'heavy', armourVal: 2, costT: 0, costB: 0, time: 0, art: ['hero-drake', 'hero-armada'], move: 'large',
    requires: [], tier: 9, ability: 'hero', guns: 'broadside', wind: 1, blurb: 'Broadside [Q]: a double volley. Rally [W]: nearby ships sail faster.',
  }),
  patrol: U({
    id: 'patrol', name: ['Armada Patache', 'Armada Patache'], key: '', r: 15, hp: 120, speed: 80, vision: 210, range: 145, damage: 13, cd: 1.25,
    kind: 'shot', armour: 'light', costT: 60, costB: 15, time: 4, art: ['unit-patache', 'unit-patache'], move: 'small',
    requires: [], tier: 1, enemyOnly: true, wind: 0.6, blurb: 'A light patrol boat.',
  }),
  skiff: U({
    id: 'skiff', name: ['Corsair Skiff', 'Corsair Skiff'], key: '', r: 12, hp: 85, speed: 88, vision: 185, range: 125, damage: 9, cd: 1.2,
    kind: 'shot', armour: 'light', costT: 40, costB: 0, time: 3, art: ['unit-patache', 'unit-patache'], move: 'small',
    requires: [], tier: 1, enemyOnly: true, wind: 0.3, blurb: 'Tribal raiders.',
  }),
  pikemen: U({
    id: 'pikemen', name: ['Pikemen', 'Tercio Pikes'], key: 'E', r: 9, hp: 75, speed: 44, vision: 160, range: 14, damage: 10, cd: 1,
    kind: 'shot', armour: 'troop', armourVal: 1, costT: 50, costB: 10, time: 4, art: ['hero-drake', 'hero-armada'], move: 'land',
    requires: ['barracks'], tier: 2, blurb: 'Cheap, close fighters. Hold the line.',
  }),
  musketeers: U({
    id: 'musketeers', name: ['Musketeers', 'Arquebusiers'], key: 'U', r: 9, hp: 55, speed: 40, vision: 190, range: 125, damage: 11, cd: 1.6,
    kind: 'shot', armour: 'troop', costT: 60, costB: 25, time: 5, art: ['hero-drake', 'hero-armada'], move: 'land',
    requires: ['barracks'], tier: 2, blurb: 'Ranged troops. Can fire on ships near the shore.',
  }),
  sappers: U({
    id: 'sappers', name: ['Sappers', 'Zapadores'], key: 'A', r: 9, hp: 60, speed: 38, vision: 150, range: 16, damage: 38, cd: 2,
    kind: 'siege', armour: 'troop', costT: 70, costB: 30, time: 5, art: ['hero-drake', 'hero-armada'], move: 'land',
    requires: ['barracks'], tier: 2, blurb: 'Blow down walls and forts.',
  }),
};

const B = (d: Omit<BuildingDef, 'range' | 'damage' | 'cd' | 'kind' | 'armourVal' | 'trains' | 'researches'> &
  Partial<Pick<BuildingDef, 'range' | 'damage' | 'cd' | 'kind' | 'armourVal' | 'trains' | 'researches'>>): BuildingDef => ({
  range: 0, damage: 0, cd: 1.3, kind: 'shot', armourVal: 2, trains: [], researches: [], ...d,
});

export const BUILDINGS: Record<string, BuildingDef> = {
  keep: B({
    id: 'keep', name: ['Harbour Keep', 'Crown Bastion'], key: 'K', r: 30, hp: 550, costT: 400, costB: 100, time: 60, vision: 280,
    art: 'bldg-keep', place: 'coast', requires: [], tier: 1, trains: ['worker'], researches: ['harbour'], dropoff: true, cap: 8, keepTier: 1,
    blurb: 'Your seat. Trains workers and takes in cargo.',
  }),
  harbour: B({
    id: 'harbour', name: ['Harbour Town', 'Crown Harbour'], key: '', r: 31, hp: 760, costT: 0, costB: 0, time: 0, vision: 300,
    art: 'bldg-keep', place: 'coast', requires: [], tier: 2, trains: ['worker'], researches: ['admiralty'], dropoff: true, cap: 8, keepTier: 2,
    upgradeOf: 'keep', blurb: 'Second tier: foundry, sail loft, chart house, barracks.',
  }),
  admiralty: B({
    id: 'admiralty', name: ['Admiralty', 'Casa de Contratación'], key: '', r: 32, hp: 980, costT: 0, costB: 0, time: 0, vision: 320,
    art: 'bldg-keep', place: 'coast', requires: [], tier: 3, trains: ['worker'], researches: [], dropoff: true, cap: 8, keepTier: 3,
    upgradeOf: 'harbour', blurb: 'Third tier: the drydock and the man-of-war.',
  }),
  storehouse: B({
    id: 'storehouse', name: ['Storehouse', 'Almacén'], key: 'S', r: 20, hp: 300, costT: 100, costB: 0, time: 18, vision: 180,
    art: 'bldg-shipyard', place: 'coast', requires: ['keep'], tier: 1, cap: 6, blurb: 'Feeds six more crews (+6 fleet).',
  }),
  wharf: B({
    id: 'wharf', name: ['Timber Wharf', 'Muelle'], key: 'W', r: 22, hp: 320, costT: 120, costB: 0, time: 20, vision: 200,
    art: 'bldg-shipyard', place: 'coast', requires: ['keep'], tier: 1, researches: ['cargo1'], dropoff: true,
    blurb: 'A second place to unload. Researches Cargo Holds.',
  }),
  shipyard: B({
    id: 'shipyard', name: ['Coastal Shipyard', 'Astillero'], key: 'B', r: 30, hp: 450, costT: 300, costB: 0, time: 26, vision: 240,
    art: 'bldg-shipyard', place: 'coast', requires: ['keep'], tier: 1, trains: ['caravel', 'galleon', 'transport', 'patrol'], cap: 4,
    blurb: 'Launches caravels, galleons and transports (+4 fleet).',
  }),
  foundry: B({
    id: 'foundry', name: ['Gun Foundry', 'Fundición'], key: 'F', r: 24, hp: 380, costT: 200, costB: 60, time: 28, vision: 200,
    art: 'bldg-shipyard', place: 'coast', requires: ['shipyard'], tier: 2, trains: ['frigate', 'hellburner', 'ketch'], researches: ['guns1', 'guns2'],
    blurb: 'Frigates, hellburners and bomb ketches. Researches guns.',
  }),
  sail_loft: B({
    id: 'sail_loft', name: ['Sail Loft', 'Velería'], key: 'L', r: 22, hp: 300, costT: 150, costB: 40, time: 22, vision: 200,
    art: 'bldg-shipyard', place: 'coast', requires: ['shipyard'], tier: 2, researches: ['sails1'], blurb: 'Researches faster sails.',
  }),
  chart_house: B({
    id: 'chart_house', name: ['Chart House', 'Casa de Cartas'], key: 'C', r: 22, hp: 300, costT: 150, costB: 60, time: 22, vision: 260,
    art: 'bldg-keep', place: 'coast', requires: ['keep'], tier: 2, researches: ['sight1'], blurb: 'Researches wider sight and a quicker spyglass.',
  }),
  drydock: B({
    id: 'drydock', name: ['Drydock', 'Dique Seco'], key: 'D', r: 28, hp: 500, costT: 250, costB: 120, time: 32, vision: 220,
    art: 'bldg-shipyard', place: 'coast', requires: ['foundry'], tier: 3, trains: ['manowar'], researches: ['hull1', 'hull2'], heal: 8,
    blurb: 'Men-of-war. Repairs ships alongside. Researches hulls.',
  }),
  battery: B({
    id: 'battery', name: ['Shore Battery', 'Batería'], key: 'T', r: 22, hp: 320, costT: 120, costB: 30, time: 18, vision: 290,
    range: 230, damage: 22, cd: 1.3, art: 'bldg-keep', place: 'coast', requires: ['keep'], tier: 1, researches: ['bastion'],
    blurb: 'Guns on the shore. Upgrades to a Bastion.',
  }),
  bastion: B({
    id: 'bastion', name: ['Bastion', 'Baluarte'], key: '', r: 24, hp: 540, costT: 0, costB: 0, time: 0, vision: 320,
    range: 270, damage: 30, cd: 1.3, splash: 30, armourVal: 3, art: 'bldg-keep', place: 'coast', requires: [], tier: 2, upgradeOf: 'battery',
    blurb: 'Heavy guns with splash.',
  }),
  outpost: B({
    id: 'outpost', name: ['Tribal Outpost', 'Tribal Outpost'], key: '', r: 24, hp: 260, costT: 0, costB: 0, time: 20, vision: 210,
    range: 175, damage: 11, cd: 1.3, art: 'bldg-keep', place: 'coast', requires: [], tier: 1, trains: ['skiff'], blurb: 'A raiders\' camp.',
  }),
  barracks: B({
    id: 'barracks', name: ['Barracks', 'Cuartel'], key: 'R', r: 24, hp: 420, costT: 150, costB: 40, time: 24, vision: 200,
    art: 'bldg-keep', place: 'shore', requires: ['keep'], tier: 2, trains: ['pikemen', 'musketeers', 'sappers'],
    blurb: 'Built on sand by the water. Trains troops.',
  }),
  fort: B({
    id: 'fort', name: ['Fort', 'Fuerte'], key: 'O', r: 28, hp: 950, costT: 250, costB: 100, time: 36, vision: 260,
    range: 200, damage: 20, cd: 1.5, armourVal: 4, art: 'bldg-keep', place: 'shore', requires: ['barracks'], tier: 2, garrison: 4,
    blurb: 'Stone walls on land. Troops inside add their fire.',
  }),
  watchtower: B({
    id: 'watchtower', name: ['Watchtower', 'Atalaya'], key: 'A', r: 16, hp: 250, costT: 80, costB: 20, time: 14, vision: 360,
    range: 160, damage: 10, cd: 1.4, art: 'bldg-keep', place: 'shore', requires: ['keep'], tier: 1, blurb: 'Sees far. A few guns.',
  }),
};

export const UPGRADES: Record<string, UpgradeDef> = {
  harbour: { id: 'harbour', name: 'Raise to Harbour Town', key: 'U', at: ['keep'], costT: 250, costB: 120, time: 40, tier: 1, requires: ['shipyard'], turnsInto: 'harbour', blurb: 'Tier two.' },
  admiralty: { id: 'admiralty', name: 'Raise to Admiralty', key: 'U', at: ['harbour'], costT: 400, costB: 250, time: 50, tier: 2, requires: ['foundry'], turnsInto: 'admiralty', blurb: 'Tier three.' },
  bastion: { id: 'bastion', name: 'Bastion', key: 'U', at: ['battery'], costT: 150, costB: 80, time: 25, tier: 2, requires: ['foundry'], turnsInto: 'bastion', blurb: 'Heavier guns, splash, more stone.' },
  guns1: { id: 'guns1', name: 'Guns I', key: 'G', at: ['foundry'], costT: 150, costB: 100, time: 30, tier: 2, requires: [], blurb: '+15% damage for every gun.' },
  guns2: { id: 'guns2', name: 'Guns II', key: 'G', at: ['foundry'], costT: 250, costB: 200, time: 40, tier: 3, requires: [], after: 'guns1', blurb: 'Another +15% damage.' },
  hull1: { id: 'hull1', name: 'Hull I', key: 'H', at: ['drydock'], costT: 200, costB: 100, time: 30, tier: 3, requires: [], blurb: '+1 armour, +10% hull.' },
  hull2: { id: 'hull2', name: 'Hull II', key: 'H', at: ['drydock'], costT: 300, costB: 200, time: 40, tier: 3, requires: [], after: 'hull1', blurb: 'Another +1 armour, +10% hull.' },
  sails1: { id: 'sails1', name: 'Sails I', key: 'S', at: ['sail_loft'], costT: 150, costB: 80, time: 25, tier: 2, requires: [], blurb: '+15% speed at sea.' },
  cargo1: { id: 'cargo1', name: 'Cargo Holds', key: 'H', at: ['wharf'], costT: 100, costB: 50, time: 20, tier: 1, requires: [], blurb: 'Workers carry 35, not 25.' },
  sight1: { id: 'sight1', name: 'Dutch Lenses', key: 'L', at: ['chart_house'], costT: 120, costB: 60, time: 25, tier: 2, requires: [], blurb: '+25% sight; spyglass recharges twice as fast.' },
};

/** Multiplier of a damage kind against an armour class. */
export const DAMAGE_TABLE: Record<DamageKind, Record<Armour, number>> = {
  shot: { light: 1, heavy: 0.8, stone: 0.45, troop: 1 },
  fire: { light: 1.5, heavy: 1.25, stone: 0.6, troop: 1 },
  siege: { light: 0.6, heavy: 0.8, stone: 2.2, troop: 0.5 },
};

/** Buildings that count as the keep line (for tier and "home"). */
export const KEEP_LINE = ['keep', 'harbour', 'admiralty'];
export const MAX_CAP = 60;
export const WORKER_CARGO = 25;

export function unitName(type: string, factionIdx: number): string {
  const d = UNITS[type];
  return d ? d.name[factionIdx] : type;
}
export function buildingName(type: string, factionIdx: number): string {
  const d = BUILDINGS[type];
  return d ? d.name[factionIdx] : type;
}
/** Does building type `have` satisfy a requirement for `need` (a harbour counts as a keep)? */
export function satisfies(have: string, need: string): boolean {
  if (have === need) return true;
  if (need === 'keep') return have === 'harbour' || have === 'admiralty';
  if (need === 'harbour') return have === 'admiralty';
  if (need === 'battery') return have === 'bastion';
  return false;
}
