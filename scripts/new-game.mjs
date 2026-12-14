#!/usr/bin/env node
/**
 * Start a new game on the shared engine (27 November 2026):
 *
 *   pnpm new-game <id> "<Title>" [--for "eight and up"] [--by "Designed by a seven-year-old game maker"]
 *
 * Writes src/game/<id>/ (sim.ts: the rules, cartridge.ts: the picture and sound, SPEC.md: the five answers), a test
 * that must win (tests/games/<id>.test.ts) and the game's entry in src/game/registry.ts. What it writes is a small
 * working game (catch the stars, dodge the rocks) so the page, the menu and `pnpm check` all work at once; then change
 * the rules towards the child's answers. src/game/README.md has the five questions.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name, dflt) => { const i = args.indexOf(name); if (i < 0) return dflt; const v = args[i + 1]; args.splice(i, 2); return v; };
const ages = flag('--for', 'everyone');
const by = flag('--by', 'Designed by a young game maker');
const [id, title] = args;
if (!id || !title || !/^[a-z][a-z0-9-]{1,30}$/.test(id)) {
  console.error('usage: pnpm new-game <id> "<Title>"   (id: lower case letters, digits and dashes, e.g. star-pirate)');
  process.exit(1);
}
const dir = resolve(root, 'src', id);
const regPath = resolve(root, 'src/registry.ts');
const reg = readFileSync(regPath, 'utf8');
if (existsSync(dir) || reg.includes(`id: '${id}'`)) { console.error(`there is already a game called ${id}`); process.exit(1); }
const q = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const today = new Date().toISOString().slice(0, 10);

const SIM = `/**
 * ${title}: the rules (${today}). Started from the engine's scaffold (catch the stars, dodge the rocks); change it
 * towards the answers in SPEC.md. Pure and repeatable: chance only from \`rng\`, time only from fixed steps.
 */
import type { Rng } from '../engine/rng.ts';

export const W = 1280, H = 720, FLOOR = 640;
const HERO_W = 90;

export interface Faller { x: number; y: number; vy: number; kind: 'star' | 'rock'; dead: boolean }
export interface WorldEvent { type: 'star' | 'ouch' | 'win' | 'lose'; x: number; y: number }
export interface Keys { left: boolean; right: boolean; dash: boolean }
export interface World {
  t: number; phase: 'play' | 'won' | 'lost'; endT: number;
  hero: { x: number; face: 1 | -1; hurtT: number };
  lives: number; stars: number; goal: number;
  fallers: Faller[]; spawnT: number; events: WorldEvent[];
}

export function newWorld(): World {
  return {
    t: 0, phase: 'play', endT: 0, hero: { x: W / 2, face: 1, hurtT: 0 },
    lives: 3, stars: 0, goal: 10, fallers: [], spawnT: 1, events: [],
  };
}

export function stepWorld(w: World, rng: Rng, keys: Keys, dt: number) {
  w.events.length = 0;
  if (w.phase !== 'play') return;
  w.t += dt;
  const h = w.hero;
  const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (move) h.face = move > 0 ? 1 : -1;
  h.x = Math.max(HERO_W / 2, Math.min(W - HERO_W / 2, h.x + move * (keys.dash ? 760 : 420) * dt));
  h.hurtT = Math.max(0, h.hurtT - dt);

  w.spawnT -= dt;
  if (w.spawnT <= 0) {
    w.spawnT = 0.7;
    w.fallers.push({ x: rng.range(60, W - 60), y: -30, vy: rng.range(200, 320), kind: rng.next() < 0.7 ? 'star' : 'rock', dead: false });
  }
  for (const f of w.fallers) {
    f.y += f.vy * dt;
    if (f.y > FLOOR - 70 && f.y < FLOOR && Math.abs(f.x - h.x) < HERO_W / 2 + 20) {
      f.dead = true;
      if (f.kind === 'star') { w.stars++; w.events.push({ type: 'star', x: f.x, y: f.y }); }
      else if (h.hurtT <= 0) { w.lives--; h.hurtT = 1; w.events.push({ type: 'ouch', x: f.x, y: f.y }); }
    }
    if (f.y > H + 40) f.dead = true;
  }
  w.fallers = w.fallers.filter((f) => !f.dead);
  if (w.stars >= w.goal) { w.phase = 'won'; w.endT = w.t; w.events.push({ type: 'win', x: h.x, y: FLOOR }); }
  else if (w.lives <= 0) { w.phase = 'lost'; w.endT = w.t; w.events.push({ type: 'lose', x: h.x, y: FLOOR }); }
}
`;

const CART = `/**
 * ${title} as a cartridge for the shared engine (${today}). The rules are sim.ts; this is the picture and the sound.
 */
import { JUMP, MOVE_LEFT, MOVE_RIGHT } from '../engine/input.ts';
import { Particles, bar, clockText, outlined, roundRect, stone } from '../engine/kit.ts';
import { STEP, type Cartridge } from '../engine/types.ts';
import { FLOOR, H, W, newWorld, stepWorld, type World } from './sim.ts';

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}

const cartridge: Cartridge = {
  meta: {
    id: '${q(id)}',
    title: '${q(title)}',
    tagline: 'Catch ten stars and dodge the rocks!',
    designedBy: '${q(by)}',
    width: W,
    height: H,
    shell: 'host',
    best: 'time',
    actions: [MOVE_LEFT, MOVE_RIGHT, { ...JUMP, id: 'dash', label: 'Dash', keys: ['Space', 'ShiftLeft', 'ShiftRight'] }],
    howTo: ['← →  move      Space  dash', 'Catch the stars. Rocks hurt!'],
  },
  sounds: [],
  create(svc) {
    const w: World = newWorld();
    const parts = new Particles(FLOOR);
    let last = -1;
    return {
      step(inp) {
        const k = (a: string) => inp.held.has(a) || inp.pressed.has(a);
        stepWorld(w, svc.rng, { left: k('left'), right: k('right'), dash: k('dash') }, STEP);
        if (svc.headless) return;
        for (const e of w.events) {
          if (e.type === 'star') { svc.audio.tone(880, 0.12, 'triangle', 0.25); parts.burst(10, e.x, e.y, 'spark', '#ffe066', 220, 6, 0.5); parts.words(e.x, e.y - 30, '+1'); }
          if (e.type === 'ouch') { svc.audio.noise(0.3, 0.4, 600); parts.burst(12, e.x, e.y, 'chunk', '#8a8070', 300, 9, 0.8, 150); }
          if (e.type === 'win') svc.audio.jingle([[523, 0.16], [659, 0.16], [784, 0.16], [1047, 0.4]]);
          if (e.type === 'lose') svc.audio.jingle([[392, 0.22], [330, 0.22], [262, 0.5]]);
        }
      },
      draw(ctx, clock) {
        const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, clock - last));
        last = clock;
        parts.update(dt);
        const sky = ctx.createLinearGradient(0, 0, 0, FLOOR);
        sky.addColorStop(0, '#1d2350'); sky.addColorStop(1, '#5b4a8a');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#3a2f2a'; ctx.fillRect(0, FLOOR, W, H - FLOOR);
        for (const f of w.fallers) {
          if (f.kind === 'star') { ctx.fillStyle = '#ffe066'; star(ctx, f.x, f.y, 22); }
          else stone(ctx, f.x, f.y, 50, 44, Math.floor(f.x), '#6e665c', '#a49a8c');
        }
        const hx = w.hero.x;
        ctx.globalAlpha = w.hero.hurtT > 0 && Math.floor(w.hero.hurtT * 10) % 2 ? 0.4 : 1;
        ctx.fillStyle = '#e8913a'; roundRect(ctx, hx - 45, FLOOR - 80, 90, 80, 22); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx - 14 + w.hero.face * 8, FLOOR - 52, 9, 0, 7); ctx.arc(hx + 14 + w.hero.face * 8, FLOOR - 52, 9, 0, 7); ctx.fill();
        ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(hx - 14 + w.hero.face * 11, FLOOR - 52, 4, 0, 7); ctx.arc(hx + 14 + w.hero.face * 11, FLOOR - 52, 4, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        parts.draw(ctx);
        bar(ctx, 20, 18, 240, 'Lives', w.lives, 3, '#e2533a');
        outlined(ctx, \`★ \${w.stars} / \${w.goal}\`, W - 120, 48, '900 32px system-ui, sans-serif', '#ffe066');
      },
      status() {
        if (w.phase === 'won') return { phase: 'won', time: w.endT, lines: [\`All \${w.goal} stars in \${clockText(w.endT)}!\`] };
        if (w.phase === 'lost') return { phase: 'lost', lines: ['The rocks got you. Try again!'] };
        return { phase: 'play', time: w.t };
      },
      peek: () => w,
    };
  },
};
export default cartridge;
`;

const SPEC = `# ${title}: the five answers

Asked on ${today}. Write each answer in the designer's own words; they are the spec (src/game/README.md).

1. **Who are you in the game?**
2. **What can you do?**
3. **Where does it happen?**
4. **Who or what is against you?**
5. **How do you win?**

For a child who does not read yet: **tap, or buttons?** · **should it talk?**

## What is built so far

The engine's scaffold: catch ten stars, dodge the rocks. Change \`sim.ts\` towards the answers above.
`;

const TEST = `/**
 * ${title} must stay winnable (${today}): a scripted player, through the engine, on several seeds; and a recorded
 * play must replay to the same end. Grow the scripted player with the game.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import cart from '../../src/${id}/cartridge.ts';
import { FLOOR, type World } from '../../src/${id}/sim.ts';

const brain: Brain = (inst) => {
  const w = inst.peek!() as World;
  const x = w.hero.x;
  const danger = w.fallers.find((f) => f.kind === 'rock' && f.y > FLOOR - 260 && Math.abs(f.x - x) < 110);
  if (danger) return { hold: [danger.x > x ? 'left' : 'right', 'dash'] };
  const next = w.fallers.filter((f) => f.kind === 'star' && f.y < FLOOR).sort((a, b) => b.y - a.y)[0];
  if (!next || Math.abs(next.x - x) < 20) return {};
  return { hold: [next.x > x ? 'right' : 'left'] };
};

for (const seed of [1, 2, 3]) {
  test(\`${q(title)}: a scripted player wins (seed \${seed})\`, () => {
    const run = playHeadless(cart, { seed, brain, seconds: 180 });
    assert.equal(run.status.phase, 'won', \`ended \${run.status.phase} after \${run.seconds.toFixed(0)} s\`);
    assert.equal(replayed(cart, JSON.parse(JSON.stringify(run.log))).status.phase, 'won');
  });
}

test('${q(title)}: doing nothing loses', () => {
  assert.equal(playHeadless(cart, { seed: 1, brain: () => ({}), seconds: 300 }).status.phase, 'lost');
});
`;

const ENTRY = `  {
    id: '${q(id)}', title: '${q(title)}', note: 'a new game', kind: 'cartridge', trust: 'house', ages: '${q(ages)}',
    blurb: 'A new game, just started: catch the stars and dodge the rocks.',
    href: '/play/${id}', folder: '${id}', load: () => import('./${id}/cartridge.ts'),
  },
`;

const close = reg.indexOf('\n];\n');
if (close < 0) { console.error('could not find the end of GAMES in src/game/registry.ts'); process.exit(1); }
mkdirSync(dir, { recursive: true });
writeFileSync(resolve(dir, 'sim.ts'), SIM);
writeFileSync(resolve(dir, 'cartridge.ts'), CART);
writeFileSync(resolve(dir, 'SPEC.md'), SPEC);
mkdirSync(resolve(root, 'tests/games'), { recursive: true });
writeFileSync(resolve(root, `tests/games/${id}.test.ts`), TEST);
writeFileSync(regPath, reg.slice(0, close + 1) + ENTRY + reg.slice(close + 1));
console.log(`made ${title}:
  src/game/${id}/sim.ts         the rules: change these towards the answers
  src/game/${id}/cartridge.ts   the picture and the sound
  src/game/${id}/SPEC.md        write the five answers here
  tests/games/${id}.test.ts     must win: grow it with the game
  src/game/registry.ts          listed; play it at /play/${id}`);
