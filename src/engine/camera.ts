/**
 * Camera direction (28 November 2026): what makes a hit feel big. Screen shake from "trauma" (squared, so small bumps
 * stay small and big ones jolt), a zoom punch toward the action, a look-ahead that leads the player, slow motion for
 * the last blow, and a boss entrance: black bars slide in and a name card swings up. Rumble goes to a phone's buzzer
 * and a gamepad's motors.
 *
 * Drawing only: a game's rules never read the camera, so plays still replay exactly. (Slow motion here slows the
 * picture's own decorations; a game that wants the world to slow keeps that in its rules, as a hit-stop.)
 */
import { easeOutBack, progress } from './tween.ts';
import { outlined } from './kit.ts';

export class Camera {
  /** Where the camera looks (game units), and how far in it is zoomed (1 = the whole picture). */
  x: number;
  y: number;
  zoom = 1;
  /** 0..1: how shaken the camera is. Decays by itself. */
  trauma = 0;
  /** 0..1 on the picture's decorations (particles, idle motion): below 1 is slow motion. */
  timeScale = 1;
  private punch = 0;
  private punchAt = { x: 0, y: 0 };
  private slowUntil = 0;
  private slowScale = 1;
  private bars = 0;
  private barsWanted = 0;
  private card: { title: string; sub: string; at: number; dur: number } | null = null;
  private clock = 0;
  readonly width: number;
  readonly height: number;

  constructor(width: number, height: number) {
    this.width = width; this.height = height;
    this.x = width / 2; this.y = height / 2;
  }

  /** Add shake: 0.2 a bump, 0.5 a big hit, 1 an earthquake. */
  shake(amount: number) { this.trauma = Math.min(1, this.trauma + amount); }
  /** A quick zoom toward a point, for a hit worth seeing. */
  zoomPunch(amount: number, x: number, y: number) { this.punch = Math.max(this.punch, amount); this.punchAt = { x, y }; }
  /** Slow the picture to `scale` for `seconds` of real time. */
  slowMo(scale: number, seconds: number) { this.slowScale = scale; this.slowUntil = this.clock + seconds; }
  /** The boss walks on: bars in, the name card up, for `seconds`. */
  intro(title: string, sub: string, seconds = 2.8) { this.card = { title, sub, at: this.clock, dur: seconds }; this.barsWanted = 1; }
  /** Buzz a phone and rumble a gamepad. */
  rumble(strength: number, ms: number) {
    if (typeof navigator === 'undefined') return;
    try { navigator.vibrate?.(Math.round(ms * Math.min(1, strength))); } catch { /* not allowed */ }
    try {
      const pad = [...(navigator.getGamepads?.() || [])].find((p) => p && p.connected) as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } }) | undefined;
      void pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * 0.6) });
    } catch { /* no rumble */ }
  }

  /** Follow a target, leading it in the direction it moves. */
  follow(tx: number, ty: number, vx = 0, dt = 1 / 60, lead = 0.25, ease = 4) {
    const k = Math.min(1, dt * ease);
    this.x += (tx + vx * lead - this.x) * k;
    this.y += (ty - this.y) * k;
  }

  update(dt: number) {
    this.clock += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    this.punch = Math.max(0, this.punch - dt * 2.5);
    this.timeScale = this.clock < this.slowUntil ? this.slowScale : 1;
    if (this.card && this.clock - this.card.at > this.card.dur) { this.card = null; this.barsWanted = 0; }
    this.bars += (this.barsWanted - this.bars) * Math.min(1, dt * 6);
  }

  /** Put the camera on the context: call before drawing the world, and ctx.restore() after. */
  apply(ctx: CanvasRenderingContext2D) {
    const s = this.trauma * this.trauma;
    const t = this.clock * 37;
    const ox = s * 18 * Math.sin(t * 1.3) * Math.cos(t * 0.7);
    const oy = s * 14 * Math.sin(t * 1.7 + 1);
    const rot = s * 0.02 * Math.sin(t * 0.9 + 2);
    const z = this.zoom * (1 + this.punch * 0.12);
    // zoom toward the punch point while it lasts, else toward the camera's centre
    const fx = this.punch > 0 ? this.punchAt.x : this.x;
    const fy = this.punch > 0 ? this.punchAt.y : this.y;
    ctx.save();
    ctx.translate(this.width / 2 + ox, this.height / 2 + oy);
    ctx.rotate(rot);
    ctx.scale(z, z);
    ctx.translate(-this.width / 2 - (fx - this.width / 2) * (1 - 1 / z), -this.height / 2 - (fy - this.height / 2) * (1 - 1 / z));
  }

  /** The black bars and the boss's name card, over everything. */
  drawOverlay(ctx: CanvasRenderingContext2D) {
    const h = this.height * 0.11 * this.bars;
    if (h > 0.5) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, this.width, h);
      ctx.fillRect(0, this.height - h, this.width, h);
    }
    if (this.card) {
      const c = this.card;
      const inP = easeOutBack(progress(this.clock, c.at + 0.25, 0.5));
      const out = progress(this.clock, c.at + c.dur - 0.4, 0.4);
      const a = Math.min(1, inP) * (1 - out);
      if (a > 0.01) {
        ctx.save();
        ctx.globalAlpha = a;
        const y = this.height * 0.5 + (1 - inP) * 60;
        const s = this.height / 720;
        outlined(ctx, c.title, this.width / 2, y, `900 ${Math.round(64 * s)}px system-ui, sans-serif`, '#ffd04a');
        outlined(ctx, c.sub, this.width / 2, y + 44 * s, `700 ${Math.round(24 * s)}px system-ui, sans-serif`, '#ffffff');
        ctx.restore();
      }
    }
  }
}
