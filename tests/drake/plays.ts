/**
 * Drake's World: scripted plays, one per mission, that win it through the same commands a player has. They prove
 * each mission can be won on normal; they do not prove it is fun.
 */
import { BUILDINGS, UNITS } from '../../src/drake/sim/defs.ts';
import { runBot } from '../../src/drake/sim/bot.ts';
import { cmdAttack, cmdBoard, cmdHarvest, cmdMove, cmdStance, cmdTrain, cmdUnload } from '../../src/drake/sim/orders.ts';
import type { Sim } from '../../src/drake/sim/sim.ts';
import { step } from '../../src/drake/sim/step.ts';
import type { Unit } from '../../src/drake/sim/types.ts';

const T = (n: number) => n * 32 + 16;
const mine = (sim: Sim) => sim.s.units.filter((u) => u.team === 'player');
const ofType = (sim: Sim, ...types: string[]) => mine(sim).filter((u) => types.includes(u.type));
const armed = (sim: Sim) => mine(sim).filter((u) => UNITS[u.type].damage > 0 && !UNITS[u.type].worker && UNITS[u.type].move !== 'land');
const idle = (us: Unit[]) => us.filter((u) => !u.orders.length || (u.orders[0].k === 'attack' && u.orders[0].auto));
const tagged = (sim: Sim, tag: string) => [...sim.s.units, ...sim.s.buildings].filter((e) => e.tags.includes(tag));

export type Play = (sim: Sim) => void;

/**
 * A home guard, as a person keeps one once the admiral raids (26 Nov): idle warships near home turn on any enemy
 * ship that comes within `r` of a worker or a building of yours.
 */
function guardHome(sim: Sim, r = 420) {
  if (sim.s.tick % 30) return;
  const home = sim.s.buildings.find((b) => b.team === 'player');
  if (!home) return;
  const ours = [...ofType(sim, 'worker'), ...sim.s.buildings.filter((b) => b.team === 'player')];
  const raider = sim.s.units.find((u) => u.team === 'enemy' && UNITS[u.type].move !== 'land' && !UNITS[u.type].worker && ours.some((o) => Math.hypot(o.x - u.x, o.y - u.y) < r));
  if (!raider) return;
  const guard = idle(armed(sim)).filter((u) => u.type !== 'hero' && Math.hypot(u.x - home.x, u.y - home.y) < 900);
  if (guard.length) cmdMove(sim, guard, raider.x, raider.y, false, true);
}
/** Guards do not chase a raider home to his guns: any ship far from home on a chase comes back. */
function leashGuard(sim: Sim, keep: Set<number>, r = 900) {
  if (sim.s.tick % 30) return;
  const home = sim.s.buildings.find((b) => b.team === 'player');
  if (!home) return;
  for (const u of armed(sim)) if (!keep.has(u.id) && u.orders.length && Math.hypot(u.x - home.x, u.y - home.y) > r) cmdMove(sim, [u], home.x + 120, home.y);
}

/** Fleet sweeps a list of points in turn; when idle it goes on to the next. */
function sweep(points: [number, number][], who: (sim: Sim) => Unit[] = armed, every = 3): Play {
  let i = 0;
  return (sim) => {
    if (sim.s.tick % (30 * every)) return;
    const us = who(sim);
    if (!us.length) return;
    if (idle(us).length >= Math.ceil(us.length * 0.7)) {
      const p = points[Math.min(i, points.length - 1)];
      cmdMove(sim, us, T(p[0]), T(p[1]), false, true);
      if (i < points.length - 1) i++;
    }
  };
}

export const PLAYS: Record<string, Play> = {
  'sea-dogs/01': (sim) => runBot(sim),
  'sea-dogs/02': (sim) => runBot(sim, { armyFirst: 4, build: ['caravel'] }),
  'sea-dogs/03': (sim) => runBot(sim, { armyFirst: 5, build: ['galleon', 'caravel'] }),
  'sea-dogs/04': (sim) => runBot(sim, { armyFirst: 99, build: ['galleon', 'caravel'] }), // just survive

  'sea-dogs/05': (() => {
    let home = false;
    const fleet = sweep([[40, 20], [40, 15]]);
    return (sim: Sim) => {
      const barge = tagged(sim, 'barge')[0] as Unit | undefined;
      if (!barge) { fleet(sim); return; }
      if (!home) { home = true; cmdMove(sim, [barge], T(4), T(38)); }
      if (sim.s.tick % 90 === 0) cmdMove(sim, armed(sim), barge.x + 40, barge.y - 40, false, true);
    };
  })(),

  'sea-dogs/06': (sim) => runBot(sim, { armyFirst: 8, build: ['galleon', 'frigate', 'galleon'] }),

  'sea-dogs/07': (() => {
    let goNorth = false;
    return (sim: Sim) => {
      runBot(sim, { armyFirst: 99, build: ['frigate', 'galleon'] });
      const war = ofType(sim, 'galleon', 'frigate');
      if (!goNorth && war.length >= 12 && (ofType(sim, 'frigate').length >= 4 || sim.s.time > 600)) {
        goNorth = true;
        cmdMove(sim, war.slice(0, 10), T(45), T(25), false, true); // fight into the channel, leave a guard
      }
      if (goNorth && sim.s.tick % 300 === 0) {
        const left = idle(war).slice(0, Math.max(0, war.length - 3));
        for (const u of left) u.orders = [{ k: 'attack_move', x: T(45), y: T(20) }, { k: 'move', x: T(45), y: T(4) }];
      }
    };
  })(),

  'sea-dogs/08': (() => {
    // Since fleets sail in formation (25 November) the ships no longer straggle in fast ones first, so the play
    // fights as a player would: form up west of the first harbour, sink her escorts one at a time with every gun
    // on the same ship, then take her. Drake joins in and pulls back when hurt (losing him loses the mission).
    let phase = 0;
    return (sim: Sim) => {
      if (sim.s.tick % 30) return;
      const fleet = armed(sim).filter((u) => u.type !== 'hero');
      const drake = ofType(sim, 'hero')[0];
      const prize = tagged(sim, 'treasure')[0] as Unit | undefined;
      if (phase === 0) {
        phase = 1;
        cmdMove(sim, fleet, T(66), T(37));
        if (drake) { cmdStance(sim, [drake], 'defensive'); cmdMove(sim, [drake], T(63), T(37)); }
        return;
      }
      if (phase === 1 && idle(fleet).length >= fleet.length * 0.7) phase = 2;
      if (phase < 2 || !fleet.length) return;
      const cx = fleet.reduce((a, u) => a + u.x, 0) / fleet.length, cy = fleet.reduce((a, u) => a + u.y, 0) / fleet.length;
      // focus: the escort nearest the fleet, else the prize
      const escort = sim.s.units.filter((u) => u.team === 'enemy' && u !== prize && Math.hypot(u.x - cx, u.y - cy) < 420)
        .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0];
      const target = escort || prize;
      if (!target) return;
      cmdAttack(sim, fleet.filter((u) => !(u.orders[0]?.k === 'attack' && u.orders[0].id === target.id)), target.id);
      if (drake) {
        if (drake.hp < drake.maxHp * 0.5) { if (drake.orders[0]?.k !== 'move') cmdMove(sim, [drake], T(60), T(36)); }
        else if (escort && Math.hypot(escort.x - drake.x, escort.y - drake.y) < 360) cmdAttack(sim, [drake], escort.id);
      }
    };
  })(),

  'sea-dogs/09': (() => {
    let phase = 0;
    return (sim: Sim) => {
      if (sim.s.tick % 30) return;
      const ketches = ofType(sim, 'ketch');
      const guns = sim.s.buildings.filter((b) => b.team === 'enemy').sort((a, b) => a.x - b.x);
      if (phase === 0) {
        cmdMove(sim, ofType(sim, 'galleon', 'hero'), T(36), T(27), false, true);
        phase = 1;
      }
      if (guns.length && idle(ketches).length) cmdAttack(sim, idle(ketches), guns[0].id);
      if (!guns.length || sim.s.time > 120) {
        const fleet = tagged(sim, 'fleet') as Unit[];
        const burners = idle(ofType(sim, 'hellburner'));
        burners.forEach((h, i) => { if (fleet.length) cmdAttack(sim, [h], fleet[i % fleet.length].id); });
        if (sim.s.tick % 150 === 0) cmdMove(sim, idle([...ofType(sim, 'galleon', 'hero'), ...ketches]), T(49), T(27), false, true);
      }
    };
  })(),

  'sea-dogs/10': (() => {
    // ships clear the guard boats; train more troops; land out of the fort's reach; clear the garrison; sappers last
    let phase = 0, at = 0;
    const beach = [55, 40] as [number, number];
    return (sim: Sim) => {
      if (sim.s.tick % 30) return;
      const t = sim.s.time;
      const ships = ofType(sim, 'galleon');
      const troops = mine(sim).filter((u) => UNITS[u.type].move === 'land');
      const hoys = ofType(sim, 'transport');
      const barracks = sim.s.buildings.find((b) => b.team === 'player' && b.type === 'barracks');
      const fort = tagged(sim, 'fort')[0];
      const garrison = sim.s.units.filter((u) => u.team === 'enemy' && UNITS[u.type].move === 'land');
      if (phase === 0) {
        cmdMove(sim, ships, T(47), T(36), false, true);
        if (barracks) for (const u of ['musketeers', 'musketeers', 'musketeers', 'sappers', 'musketeers']) cmdTrain(sim, barracks, u);
        phase = 1; at = t;
      } else if (phase === 1 && t - at > 45) {
        hoys.forEach((h, i) => cmdBoard(sim, troops.slice(i * 6, i * 6 + 6), h));
        phase = 2; at = t;
      } else if (phase === 2 && (hoys.every((h) => h.passengers.length >= 6) || t - at > 60)) {
        for (const h of hoys) cmdUnload(sim, [h], T(beach[0]), T(beach[1]));
        phase = 3; at = t;
      } else if (phase >= 3) {
        const ashore = troops.filter((u) => u.x > T(45));
        const fighters = ashore.filter((u) => u.type !== 'sappers');
        const nearFort = garrison.filter((g) => fort && Math.hypot(g.x - fort.x, g.y - fort.y) < 260);
        if (sim.s.tick % 90 === 0) {
          const foe = garrison.sort((a, b) => Math.hypot(a.x - T(beach[0]), a.y - T(beach[1])) - Math.hypot(b.x - T(beach[0]), b.y - T(beach[1])))[0];
          if (foe) cmdMove(sim, idle(fighters), foe.x, foe.y, false, true);
          // sappers go in only once the musketeers by the fort are down (since troops march in formation, 25 Nov,
          // the fighters no longer screen them on the way in)
          if (fort && !nearFort.length) { cmdAttack(sim, idle(ashore.filter((u) => u.type === 'sappers')), fort.id); if (!garrison.length) cmdAttack(sim, idle(fighters), fort.id); }
          else if (nearFort.length) for (const sp of ashore.filter((u) => u.type === 'sappers' && u.orders[0]?.k === 'attack')) sp.orders = [];
        }
        // keep the barracks busy while the fort stands, and the workers paying for it: more lifts follow the first
        if (barracks && fort && barracks.queue.length < 2) cmdTrain(sim, barracks, sim.s.tick % 180 < 90 ? 'sappers' : 'musketeers');
        for (const w of ofType(sim, 'worker')) if (!w.orders.length) { const tr = sim.nearestTree(w.x, w.y); if (tr) cmdHarvest(sim, [w], tr.id, 'timber'); }
        // the next lift for whoever is at home (a troop still waiting to board counts: the hoy is sent back for it)
        const left = troops.filter((u) => u.x < T(30) && (!u.orders.length || u.orders[0].k === 'board'));
        const h = hoys.find((x) => !x.orders.length);
        if (left.length && h && !h.passengers.length && sim.s.tick % 300 === 0) cmdBoard(sim, left, h);
        for (const x of hoys) if (x.passengers.length >= Math.min(6, left.length + x.passengers.length) && x.passengers.length && !x.orders.length) cmdUnload(sim, [x], T(beach[0]), T(beach[1]));
      }
    };
  })(),

  'sea-dogs/11': (sim) => {
    if (sim.s.tick % 30) return;
    const drake = ofType(sim, 'hero')[0];
    if (drake && sim.s.tick === 30) cmdStance(sim, [drake], 'defensive');
    // fireships in pairs into the dark, at where the great ships lie; the galleons follow once they have gone in
    const ships = tagged(sim, 'armada') as Unit[];
    const burners = idle(ofType(sim, 'hellburner'));
    burners.forEach((h, i) => { const t = ships[Math.floor(i / 2) % Math.max(1, ships.length)]; if (t) cmdMove(sim, [h], t.x, t.y, false, true); });
    if (sim.s.time > 40 && sim.s.tick % 120 === 0) {
      // the galleons hunt what scattered
      const hunters = idle(ofType(sim, 'galleon', 'caravel'));
      const prey = ships.sort((a, b) => a.hp - b.hp)[0];
      if (prey && hunters.length) cmdMove(sim, hunters, prey.x, prey.y, false, true);
    }
  },

  'sea-dogs/12': (() => {
    // build up behind the home guns; strike only with a big fleet, and fight it as one: every gun on the nearest
    // ship, then the nearest harbour building; stragglers rejoin; a fleet worn below half goes home to gather again.
    // Since the admiral raids (26 Nov) the ships left at home guard the woodcutters and do not chase far; since
    // broadsides and the wind (26 Nov) a loose attack-move into his harbour is cut to pieces, so the strike focuses.
    let waves = 0, size = 0;
    const strike = new Set<number>();
    return (sim: Sim) => {
      runBot(sim, { armyFirst: 999, build: ['galleon', 'frigate', 'ketch', 'galleon'] });
      guardHome(sim);
      leashGuard(sim, strike);
      if (sim.s.tick % 60) return;
      const war = armed(sim).filter((u) => u.type !== 'hero');
      const out = war.filter((u) => strike.has(u.id));
      const home = sim.s.buildings.find((b) => b.team === 'player');
      if (!out.length) {
        strike.clear();
        const free = idle(war);
        if (free.length >= 22 + waves * 2) { const go = free.slice(0, free.length - 4); for (const u of go) strike.add(u.id); size = go.length; waves++; }
        return;
      }
      if (out.length < size * 0.45 && home) { cmdMove(sim, out, home.x + 160, home.y); strike.clear(); return; }
      const cx = out.reduce((a, u) => a + u.x, 0) / out.length, cy = out.reduce((a, u) => a + u.y, 0) / out.length;
      const d = (e: { x: number; y: number }) => Math.hypot(e.x - cx, e.y - cy);
      const ship = sim.s.units.filter((u) => u.team === 'enemy' && UNITS[u.type].move !== 'land' && d(u) < 450).sort((a, b) => d(a) - d(b))[0];
      const bld = sim.s.buildings.filter((b) => b.team === 'enemy' && BUILDINGS[b.type].place === 'coast').sort((a, b) => d(a) - d(b))[0];
      const target = ship || bld;
      if (!target) return;
      const far = out.filter((u) => d(u) > 500);
      if (far.length) cmdMove(sim, far, cx, cy);
      const near = out.filter((u) => d(u) <= 500 && !(u.orders[0]?.k === 'attack' && u.orders[0].id === target.id));
      if (near.length && (d(target) < 420 || sim.visible(target.x, target.y))) cmdAttack(sim, near, target.id);
      else if (near.length && near.some((u) => !u.orders.length)) cmdMove(sim, near, target.x - 40, target.y, false, true);
    };
  })(),
};

export function playMission(sim: Sim, play: Play, seconds: number) {
  const n = seconds * 30;
  for (let i = 0; i < n && !sim.s.outcome; i++) { play(sim); step(sim); }
  return sim;
}

/**
 * A skirmish, played as a person would: the bot's economy, then one massed fleet that focuses its fire, the nearest
 * enemy ship first and then the nearest building, and stays together. Reinforcements join it as they are launched.
 */
export function skirmishPlay(strike = 12, breakAt = 1 / 3, defendFirst = false): Play {
  let out = false;
  return (sim: Sim) => {
    runBot(sim, { armyFirst: 9999, build: ['galleon', 'frigate', 'galleon', 'caravel'] });
    if (sim.s.tick % 60) return;
    // the bot stops at nine workers: a skirmish chart wants more
    const ts = sim.s.teams.player;
    const keepB = sim.s.buildings.find((b) => b.team === 'player' && BUILDINGS[b.type].trains.includes('worker') && b.complete);
    if (keepB && !keepB.queue.length && ofType(sim, 'worker').length < 15 && ts.timber >= 75) cmdTrain(sim, keepB, 'worker');
    // the bot only moves idle workers: keep three on the gold shoals whenever bullion runs short
    const onGold = ofType(sim, 'worker').filter((w) => w.orders[0]?.k === 'harvest' && w.orders[0].res === 'bullion' || w.cargoType === 'bullion' && w.cargo > 0);
    if (ts.bullion < 150 && onGold.length < 3) {
      const keep = sim.s.buildings.find((b) => b.team === 'player');
      const shoal = keep && sim.s.shoals.filter((x) => x.bullion > 0).sort((a, b) => Math.hypot(a.x - keep.x, a.y - keep.y) - Math.hypot(b.x - keep.x, b.y - keep.y))[0];
      const spare = ofType(sim, 'worker').filter((w) => !onGold.includes(w) && !w.cargo && w.orders[0]?.k === 'harvest').slice(0, 3 - onGold.length);
      if (shoal && spare.length) cmdHarvest(sim, spare, shoal.id, 'bullion');
    }
    const army = armed(sim).filter((u) => u.type !== 'hero');
    if (!army.length) { out = false; return; }
    if (!out && army.length < strike) return;
    // a careful player meets the admiral's first wave under his own guns, and strikes once it is beaten
    if (!out && defendFirst) {
      const home = sim.s.buildings.find((b) => b.team === 'player');
      const threat = home && sim.s.units.some((u) => u.team === 'enemy' && UNITS[u.type].damage > 0 && !UNITS[u.type].worker && Math.hypot(u.x - home.x, u.y - home.y) < 700);
      if (sim.s.commander.waves < 1 || threat) return;
    }
    if (!out) out = true;
    const cx = army.reduce((a, u) => a + u.x, 0) / army.length, cy = army.reduce((a, u) => a + u.y, 0) / army.length;
    const d = (e: { x: number; y: number }) => Math.hypot(e.x - cx, e.y - cy);
    const ship = sim.s.units.filter((u) => u.team === 'enemy' && UNITS[u.type].move !== 'land' && d(u) < 420).sort((a, b) => d(a) - d(b))[0];
    const bld = sim.s.buildings.filter((b) => b.team === 'enemy').sort((a, b) => d(a) - d(b))[0];
    const target = ship || bld;
    if (!target) return;
    // stragglers more than a screen behind rejoin before they fight
    const far = army.filter((u) => d(u) > 600);
    if (far.length) cmdMove(sim, far, cx, cy);
    // an attack order on something out of sight far off is dropped: sail at it (attack-move) until it is in view
    const near = army.filter((u) => d(u) <= 600 && !(u.orders[0]?.k === 'attack' && u.orders[0].id === target.id));
    if (near.length && (d(target) < 400 || sim.visible(target.x, target.y))) cmdAttack(sim, near, target.id);
    else if (near.length && near.some((u) => !u.orders.length)) cmdMove(sim, near, target.x, target.y, false, true);
    // a fleet worn below `breakAt` of its strike size goes home to gather again
    if (army.length < strike * breakAt) { out = false; const home = sim.s.buildings.find((b) => b.team === 'player'); if (home) cmdMove(sim, army, home.x + 120, home.y); }
  };
}
