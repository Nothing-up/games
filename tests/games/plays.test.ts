/**
 * The playtest kit (27 November 2026): plays are kept in the browser and handed over as a file; the report replays
 * them through the game and finds the wins, the losses, the waits and the controls nobody used.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless } from '../../src/engine/harness.ts';
import { MAX_PLAYS, allPlays, clearPlays, playsInFile, readPlays, savePlay, type PlayRecord } from '../../src/engine/plays.ts';
import { LONG_WAIT, reportGames, reportMarkdown, reportPlay } from '../../src/engine/report.ts';
import type { Cartridge } from '../../src/engine/types.ts';
import kraken from '../../src/kraken/cartridge.ts';
import rockGiant from '../../src/rockgiant/cartridge.ts';
import { GATE_X, gate, type Game } from '../../src/rockgiant/sim.ts';

// a browser's localStorage, for node
class MemoryStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
(globalThis as unknown as { localStorage: MemoryStorage }).localStorage = new MemoryStorage();

function record(cart: Cartridge, run: ReturnType<typeof playHeadless>, at: string, outcome?: PlayRecord['outcome']): PlayRecord {
  return {
    v: 1, game: cart.meta.id, at, saved: at, seconds: run.seconds, device: 'touch',
    outcome: outcome ?? (run.status.phase === 'play' ? 'quit' : run.status.phase), summary: run.inst.summary?.(), log: run.log,
  };
}

/** Walks right punching whatever is in front, never hides or grabs: reaches the Colossus, then stands there. */
const plodder = (inst: { peek?(): unknown }, i: number) => {
  const g = inst.peek!() as Game;
  const front = g.foes.some((f) => f.state === 'march' && f.x > g.giant.x - 30 && f.x - g.giant.x < 140);
  if (g.phase === 'town' && !front && !(gate(g).downT < 0 && g.giant.x > GATE_X - 120)) return { hold: ['right'] };
  return i % 12 === 0 ? { press: ['punch'] } : {};
};

test('plays are kept per game, newest first, a play saved twice is kept once, and the oldest go past the limit', () => {
  clearPlays();
  const run = playHeadless(rockGiant, { seed: 1, brain: plodder, seconds: 20 });
  const a = record(rockGiant, run, '2026-11-28T09:00:00.000Z', 'quit');
  savePlay(a);
  savePlay({ ...a, outcome: 'lost' });
  assert.equal(readPlays('rock-giant').length, 1);
  assert.equal(readPlays('rock-giant')[0].outcome, 'lost');
  for (let i = 0; i < MAX_PLAYS + 5; i++) savePlay({ ...a, at: `2026-11-28T10:${String(i).padStart(2, '0')}:00.000Z` });
  assert.equal(readPlays('rock-giant').length, MAX_PLAYS);
  assert.ok(readPlays('rock-giant')[0].at > readPlays('rock-giant')[1].at);
  assert.equal(allPlays().length, MAX_PLAYS);
  clearPlays('rock-giant');
  assert.equal(readPlays('rock-giant').length, 0);
});

test('a plays file is read whether it is the saved file, a list or one play', () => {
  const run = playHeadless(rockGiant, { seed: 2, brain: plodder, seconds: 10 });
  const p = record(rockGiant, run, '2026-11-28T09:00:00.000Z');
  assert.equal(playsInFile({ kind: 'nothing-up-plays', v: 1, plays: [p, p] }).length, 2);
  assert.equal(playsInFile([p, { nonsense: true }]).length, 1);
  assert.equal(playsInFile(p).length, 1);
  assert.equal(playsInFile({ hello: 'world' }).length, 0);
});

test('the report replays a Rock Giant play, gets its summary, and finds the powers never used', () => {
  const run = playHeadless(rockGiant, { seed: 3, brain: plodder, seconds: 120 });
  const rec = record(rockGiant, run, '2026-11-28T09:00:00.000Z');
  const r = reportPlay(JSON.parse(JSON.stringify(rec)), rockGiant);
  assert.equal(r.replays, true);
  assert.equal(r.outcome, run.status.phase === 'play' ? 'quit' : run.status.phase);
  assert.ok(r.summary.reached, 'the game says how far the play got');
  assert.deepEqual(r.actionsUsed, ['punch', 'right']);
  const [g] = reportGames([rec, rec], { 'rock-giant': rockGiant });
  assert.equal(g.plays, 1, 'the same play in two files counts once');
  for (const never of ['hide', 'grab', 'jump']) assert.ok(g.neverUsed.includes(never), `${never} was never used`);
  const md = reportMarkdown([g]);
  assert.match(md, /## Rock Giant/);
  assert.match(md, /Never used:\*\* .*hide/);
});

test('the report finds a little one waiting: Inky started, then no taps', () => {
  const run = playHeadless(kraken, { seed: 4, brain: (_, i) => (i === 30 ? { taps: [{ x: 800, y: 450 }] } : {}), seconds: 60 });
  const rec = record(kraken, run, '2026-11-28T09:00:00.000Z', 'quit');
  const r = reportPlay(rec, kraken);
  assert.equal(r.replays, true);
  assert.ok(r.longestWait > 50, `longest wait ${r.longestWait} s`);
  assert.ok(r.longWaits >= 1);
  assert.ok(Number(r.summary.narratorHints) >= 1, 'the narrator stepped in');
  assert.ok(Number(r.summary.longestWaitSeconds) > LONG_WAIT);
});

test('a play whose game has changed is flagged, not trusted', () => {
  const run = playHeadless(rockGiant, { seed: 5, brain: plodder, seconds: 30 });
  const rec = record(rockGiant, run, '2026-11-28T09:00:00.000Z', 'won');
  assert.equal(reportPlay(rec, rockGiant).replays, false);
  assert.match(reportMarkdown(reportGames([rec], { 'rock-giant': rockGiant })), /no longer replay/);
});

test('a variant chosen at the start goes into the play and back into the replay', () => {
  let seen: (string | undefined)[] = [];
  const cart: Cartridge = {
    ...rockGiant,
    create(svc, o) { seen.push(o.variant); return rockGiant.create(svc, o); },
  };
  const run = playHeadless(cart, { seed: 6, brain: plodder, seconds: 5, variant: 'lava' });
  assert.equal(run.log.variant, 'lava');
  seen = [];
  reportPlay(record(cart, run, '2026-11-28T09:00:00.000Z', 'quit'), cart);
  assert.deepEqual(seen, ['lava']);
});
