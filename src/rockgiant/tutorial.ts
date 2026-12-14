/**
 * Rock Giant's first minute, taught by doing (27 November 2026). The title used to list six keys; a player now
 * learns each move at the moment it is needed: walk, grab the rock by the road, throw it at the first house, punch,
 * jump and stomp, and go invisible when the first musketeer comes into view; then ground-pound the shield wall and sneak past
 * the alarm bell, each when it comes into view. Each step shows a bubble over the
 * giant with the key (and the touch button's name) and ends as soon as the move is done, in any order.
 *
 * It reads the game and its events and changes nothing in the rules. It runs on a player's first play in this
 * browser; after a win it stays off (with no storage it runs every time, which is harmless).
 */
import type { Game, GameEvent } from './sim.ts';

export type StepId = 'walk' | 'grab' | 'throw' | 'punch' | 'stomp' | 'hide' | 'pound' | 'sneak';

interface Step { id: StepId; say: string; key: string; pad: string; done: (g: Game, ev: GameEvent[]) => boolean; when?: (g: Game) => boolean }

const STEPS: Step[] = [
  { id: 'walk', say: 'Walk into town!', key: '→', pad: '▶', done: (g) => g.giant.x > 320 },
  { id: 'grab', say: 'Grab that rock!', key: 'K', pad: 'Grab', done: (g, ev) => !!g.giant.holding || ev.some((e) => e.type === 'grab') },
  { id: 'throw', say: 'Throw it at the house!', key: 'K', pad: 'Grab', done: (_g, ev) => ev.some((e) => e.type === 'throw'), when: (g) => !!g.giant.holding },
  { id: 'punch', say: 'Punch the house!', key: 'J', pad: 'Punch', done: (_g, ev) => ev.some((e) => e.type === 'swing' || e.type === 'crack' || e.type === 'collapse') },
  { id: 'stomp', say: 'Jump, and land to STOMP!', key: '↑', pad: 'Jump', done: (_g, ev) => ev.some((e) => e.type === 'stomp' || e.type === 'land') },
  {
    id: 'hide', say: 'Soldiers! Go invisible!', key: 'L', pad: 'Hide', done: (_g, ev) => ev.some((e) => e.type === 'hide'),
    when: (g) => g.foes.some((f) => f.kind !== 'pike' && f.state === 'march' && f.x > g.giant.x && f.x - g.giant.x < 650),
  },
  // (28 November, second pass) the shield wall and the alarm bell, taught as they come into view
  {
    id: 'pound', say: 'Shields! Jump, then punch in the air!', key: '↑ then J', pad: 'Jump, Punch', done: (_g, ev) => ev.some((e) => e.type === 'pound' || e.type === 'scatter'),
    when: (g) => g.foes.some((f) => f.shield && f.state === 'march' && f.x > g.giant.x && f.x - g.giant.x < 420),
  },
  {
    id: 'sneak', say: 'The alarm bell! Sneak past invisible!', key: 'L', pad: 'Hide', done: (g) => g.giant.invisible || g.alarms > 0 || !g.buildings.some((b) => b.bell && !b.bell.rung && b.downT < 0 && b.x > g.giant.x),
    when: (g) => g.buildings.some((b) => b.bell && !b.bell.rung && b.downT < 0 && b.x - g.giant.x < 760 && b.x > g.giant.x),
  },
];

const KEY = 'rockgiant.tutorial.v1';

export class Coach {
  private left: Step[];
  private shown: Step | null = null;
  private t = 0;
  /** Seconds the current bubble has been up, for its pop-in. */
  private age = 0;
  readonly on: boolean;

  constructor(force = false) {
    let done = false;
    try { done = window.localStorage.getItem(KEY) === 'done'; } catch { /* no storage */ }
    this.on = force || !done;
    this.left = this.on ? [...STEPS] : [];
  }

  /** Call once per game step with that step's events. Returns the step just finished, for a cheer. */
  step(g: Game, ev: GameEvent[], dt: number): StepId | null {
    this.t += dt; this.age += dt;
    if (!this.left.length || g.phase !== 'town') { this.shown = null; return null; }
    let finished: StepId | null = null;
    for (const s of [...this.left]) {
      if (s.done(g, ev)) { this.left = this.left.filter((x) => x !== s); if (this.shown === s) finished = s.id; }
    }
    // a step with a `when` jumps the queue while its moment lasts; the rest come in order
    const show = this.left.find((s) => s.when && s.when(g)) || this.left.find((s) => !s.when) || null;
    if (show !== this.shown) { this.shown = show; this.age = 0; }
    return finished;
  }

  /** The giant won: the lessons have been learned, so the next play starts straight in. */
  finish() { try { window.localStorage.setItem(KEY, 'done'); } catch { /* no storage */ } }

  /** The bubble over the giant (screen coordinates), with the key and the touch button. */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, touch: boolean) {
    const s = this.shown;
    if (!s) return;
    const pop = Math.min(1, this.age / 0.25), bob = Math.sin(this.t * 4) * 4;
    const scale = pop < 1 ? 0.6 + 0.4 * pop + Math.sin(pop * Math.PI) * 0.15 : 1;
    ctx.save();
    ctx.translate(x, y - 40 + bob); ctx.scale(scale, scale);
    ctx.font = '800 26px system-ui, sans-serif';
    const keyLabel = touch ? s.pad : s.key;
    const tw = ctx.measureText(s.say).width;
    ctx.font = '800 24px system-ui, sans-serif';
    const kw = Math.max(44, ctx.measureText(keyLabel).width + 24);
    const w = tw + kw + 48, h = 64;
    ctx.fillStyle = '#fff8e6'; ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h, w, h, 18); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(0, 22); ctx.lineTo(14, -2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(0, 22); ctx.lineTo(14, 0); ctx.stroke();
    ctx.fillStyle = '#fff8e6'; ctx.fillRect(-12, -6, 24, 8);
    // the key, as a key cap, pressing in and out
    const press = (Math.sin(this.t * 8) + 1) / 2;
    const kx = -w / 2 + 16, ky = -h + 11 + press * 3;
    ctx.fillStyle = '#8a5a2a'; ctx.beginPath(); ctx.roundRect(kx, -h + 14, kw, 42, 9); ctx.fill();
    ctx.fillStyle = '#ffd04a'; ctx.beginPath(); ctx.roundRect(kx, ky, kw, 39, 9); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(keyLabel, kx + kw / 2, ky + 20);
    ctx.font = '800 26px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(s.say, kx + kw + 16, -h / 2);
    ctx.restore();
  }
}
