/**
 * Drake's World: read the play files testers send back and say, by mission, how people did (look-and-feel plan,
 * phase 5). A file is one play ("Save" in "Your plays") or all of a browser's plays ("Save all my plays").
 *
 *   pnpm run drake:plays -- ~/Downloads/drake-playtest            a folder of files, or the files themselves
 *   pnpm run drake:plays -- --replay ~/Downloads/drake-playtest   also replay each, check it ends as recorded,
 *                                                                 and say where the player's ships went down
 *   pnpm run drake:plays -- --md out.md ~/Downloads/...           write the report as Markdown too
 *
 * Per mission: won, lost or left; the middle time against the scripted play's own; seconds to the first order; the
 * longest spell with no orders; where it was lost; the controls people found; and their three answers. The tuning
 * rule (docs/reports/drake-aaa-plan-2026-11-26.md): a mission that fewer than three in five finish, or that scores under 3
 * for fun, is to be changed.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { missionFromConfig, type DrakeGameConfig } from '../src/drake/config.ts';
import { longestQuiet, mmss, type PlayRecord } from '../src/drake/sim/playtest.ts';
import { Replayer } from '../src/drake/sim/record.ts';
import { ENGINE_VERSION, TILE } from '../src/drake/sim/types.ts';
import { createWorld } from '../src/drake/sim/world.ts';
import { MISSIONS } from '../src/drake/missions/seaDogs.ts';
import { PLAYS, playMission } from '../tests/drake/plays.ts';

const args = process.argv.slice(2).filter((a) => a !== '--');
const check = args.includes('--replay');
const mdAt = args.indexOf('--md');
const mdPath = mdAt >= 0 ? args[mdAt + 1] : '';
const paths = args.filter((a, i) => !a.startsWith('--') && !(mdAt >= 0 && i === mdAt + 1));
if (!paths.length) { console.error('Give a folder of play files, or the files.'); process.exit(1); }

const files: string[] = [];
for (const p of paths) {
  if (statSync(p).isDirectory()) for (const f of readdirSync(p)) { if (f.endsWith('.json')) files.push(join(p, f)); }
  else files.push(p);
}

const isPlay = (r: unknown): r is PlayRecord => Boolean(r) && (r as PlayRecord).v === 1 && Array.isArray((r as PlayRecord).log) && Boolean((r as PlayRecord).tally);
/** Each play, with the file it came from: the file stands for the tester (a file is one browser). */
const plays: { p: PlayRecord; who: string }[] = [];
for (const f of files) {
  try {
    const r = JSON.parse(readFileSync(f, 'utf8')) as unknown;
    const list = isPlay(r) ? [r] : r && (r as { kind?: string }).kind === 'drake-plays' ? ((r as { plays?: unknown[] }).plays || []).filter(isPlay) : [];
    if (!list.length) console.warn('no plays in', f);
    for (const p of list) plays.push({ p, who: basename(f) });
  } catch { console.warn('unreadable:', f); }
}
if (!plays.length) { console.error('No plays found.'); process.exit(1); }

const median = (xs: number[]) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const t = (sec: number) => (Number.isFinite(sec) ? mmss(sec) : '–');
const out: string[] = [];
const say = (line = '') => { console.log(line); out.push(line); };

/** How long the scripted play takes to win a mission on normal, for comparison (missing for skirmish and stages). */
function scriptedTime(id: string): number {
  const m = MISSIONS.find((x) => x.id === id), play = PLAYS[id];
  if (!m || !play) return NaN;
  const sim = playMission(createWorld(JSON.parse(JSON.stringify(m)), 'normal'), play, 3600);
  return sim.s.outcome?.result === 'win' ? sim.s.time : NaN;
}

/** Replay a play to its end, noting where each of the player's ships went down (in tiles). */
function replayLosses(p: PlayRecord): { ok: boolean; losses: { x: number; y: number }[]; time: number; result: string } {
  const sim = createWorld(missionFromConfig(p.config as DrakeGameConfig), p.difficulty);
  const r = new Replayer(sim, p.log);
  const losses: { x: number; y: number }[] = [];
  for (let n = 0; n < p.ticks && !sim.s.outcome; n++) {
    r.advance();
    for (const e of sim.events) if (e.t === 'fx' && e.fx === 'sink' && e.color === 'player') losses.push({ x: Math.floor(e.x / TILE), y: Math.floor(e.y / TILE) });
    sim.events.length = 0;
  }
  return { ok: sim.s.tick === p.ticks && (sim.s.outcome?.result ?? null) === p.result, losses, time: sim.s.time, result: sim.s.outcome?.result ?? 'unfinished' };
}

const testers = new Set(plays.map((x) => x.who));
say('# Drake\'s World playtest report');
say();
say(plays.length + ' plays from ' + testers.size + ' file' + (testers.size === 1 ? '' : 's') + '. Engine ' + ENGINE_VERSION + '.');

const byMission = new Map<string, { p: PlayRecord; who: string }[]>();
for (const x of plays) (byMission.get(x.p.mission) || byMission.set(x.p.mission, []).get(x.p.mission)!).push(x);
const flagged: string[] = [];

for (const [id, xs] of [...byMission].sort()) {
  const ps = xs.map((x) => x.p);
  const won = ps.filter((p) => p.result === 'win'), lost = ps.filter((p) => p.result === 'lose'), left = ps.filter((p) => !p.result);
  // per tester: did they ever win it? (a tester who lost twice and then won, finished it)
  const people = new Map<string, PlayRecord[]>();
  for (const x of xs) (people.get(x.who) || people.set(x.who, []).get(x.who)!).push(x.p);
  const finishedBy = [...people.values()].filter((list) => list.some((p) => p.result === 'win')).length;
  say();
  say('## ' + id + ' · ' + ps[0].title);
  say();
  say('- ' + ps.length + ' plays by ' + people.size + ': ' + won.length + ' won, ' + lost.length + ' lost, ' + left.length + ' left part-way. Finished by ' + finishedBy + ' of ' + people.size + '.');
  const script = scriptedTime(id);
  if (won.length) say('- Winning time, middle: ' + t(median(won.map((p) => p.time))) + (Number.isFinite(script) ? ' (the scripted play: ' + t(script) + ')' : ''));
  const first = ps.filter((p) => p.log.length).map((p) => p.log[0].t / 30);
  say('- First order, middle: ' + t(median(first)) + ' after the start');
  say('- Longest spell with no orders, middle: ' + t(median(ps.map((p) => longestQuiet(p.log, p.ticks)[0]))));
  if (ps.some((p) => 'shipyard' in p.tally.seen)) say('- First shipyard, middle: ' + t(median(ps.map((p) => p.tally.seen.shipyard).filter((x) => x !== undefined))));
  say('- Idle worker time, middle: ' + t(median(ps.map((p) => p.tally.idleWorkerSec))) + '; money lying idle, middle: ' + t(median(ps.map((p) => p.tally.bankedSec))));
  for (const p of [...lost, ...left]) {
    const before = p.tally.marks.filter((m) => m.t <= p.time).slice(-1)[0];
    say('- ' + (p.result ? 'Lost' : 'Left') + ' at ' + t(p.time) + ' on ' + p.difficulty + (p.reason ? ': ' + p.reason : '') + (before ? ' (last: ' + before.what + ' at ' + t(before.t) + ')' : ''));
  }

  // the controls people found, and how they saw the game
  const sc = ps.map((p) => p.screen).filter((x): x is NonNullable<PlayRecord['screen']> => Boolean(x));
  if (sc.length) {
    const used = (f: (s: (typeof sc)[number]) => boolean) => sc.filter(f).length + ' of ' + sc.length;
    say('- Controls: groups ' + used((s) => s.groupsUsed > 0) + ', attack-move ' + used((s) => s.attackMove > 0) + ', card keys ' + used((s) => s.hotkeys > 0) +
      ' (orders by key ' + sc.reduce((a, s) => a + s.hotkeys, 0) + ', by click ' + sc.reduce((a, s) => a + s.buttons, 0) + ')');
    say('- Screens: ' + sc.map((s) => s.w + '×' + s.h + (s.touch ? ' touch' : '') + (s.fullscreen ? ' full screen' : s.fill ? ' filled' : '')).join(', ') +
      '. Frames: middle ' + median(sc.map((s) => s.frameP50)) + ' ms, slow end ' + median(sc.map((s) => s.frameP95)) + ' ms' +
      (sc.some((s) => s.seaFellBack) ? '. The water went plain by itself ' + sc.filter((s) => s.seaFellBack).length + ' times' : ''));
  }

  // their own word
  const ans = ps.map((p) => p.answers).filter((a): a is NonNullable<PlayRecord['answers']> => Boolean(a));
  const fun = ans.map((a) => a.fun).filter((x): x is number => typeof x === 'number');
  const hard = ans.map((a) => a.hard).filter((x): x is number => typeof x === 'number');
  if (fun.length || hard.length) say('- Fun, middle: ' + (fun.length ? median(fun) : '–') + ' of 5 (' + fun.length + ' answers); hard, middle: ' + (hard.length ? median(hard) : '–') + ' of 5');
  for (const a of ans) if (a.note) say('  - "' + a.note.replace(/\s+/g, ' ') + '"');

  if (check) {
    const losses: { x: number; y: number }[] = [];
    for (const p of ps) {
      if (!p.whole || p.engine !== ENGINE_VERSION) { say('- Replay skipped: ' + (p.whole ? 'another engine version' : 'resumed from an old save')); continue; }
      const r = replayLosses(p);
      losses.push(...r.losses);
      if (!r.ok) say('- Replay DIFFERS: ' + t(r.time) + ', ' + r.result + ' (recorded ' + t(p.time) + ', ' + (p.result || 'left') + ')');
    }
    // the four-tile squares where most of their ships went down
    const cells = new Map<string, number>();
    for (const l of losses) { const k = Math.floor(l.x / 4) * 4 + ',' + Math.floor(l.y / 4) * 4; cells.set(k, (cells.get(k) || 0) + 1); }
    const top = [...cells].sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (top.length) say('- Ships lost: ' + losses.length + '; most round tiles ' + top.map(([k, n]) => '(' + k + ') ' + n).join(', '));
  }

  // the tuning rule: fewer than three in five finish it, or fun under 3
  const finishShare = people.size ? finishedBy / people.size : 1;
  const funMid = fun.length ? median(fun) : NaN;
  if (id !== 'stage' && (finishShare < 0.6 || funMid < 3)) {
    const why = [finishShare < 0.6 ? finishedBy + ' of ' + people.size + ' finished it' : '', funMid < 3 ? 'fun ' + funMid + ' of 5' : ''].filter(Boolean).join(', ');
    flagged.push(id + ' (' + why + ')');
    say('- **To change**: ' + why + '.');
  }
}

say();
say('## The tuning rule');
say();
say(flagged.length ? 'To change: ' + flagged.join('; ') + '.' : 'No mission falls under the rule (three in five finish it, and fun is 3 or more).');
if (testers.size < 5) say('Only ' + testers.size + ' of the five testers\' files are in.');
if (mdPath) { writeFileSync(mdPath, out.join('\n') + '\n'); console.log('\nwrote ' + mdPath); }
