/**
 * 60fps inertial spring camera for SVG viewBox maps (World & Australia Grid).
 * Pure math — zero DOM dependencies so it can be unit-tested in Node.
 */
export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CameraBounds {
  maxW: number;
  maxH: number;
  minW: number;
  worldW: number;
  worldH: number;
}

export function clampViewBox(vb: ViewBox, bounds: CameraBounds): ViewBox {
  const w = Math.max(bounds.minW, Math.min(bounds.maxW, vb.w));
  const h = (w * bounds.maxH) / bounds.maxW;
  const x = Math.max(0, Math.min(bounds.worldW - w, vb.x));
  const y = Math.max(0, Math.min(bounds.worldH - h, vb.y));
  return { x, y, w, h };
}

export function formatViewBox(vb: ViewBox): string {
  return `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`;
}

export class MapCamera {
  current: ViewBox;
  target: ViewBox;
  bounds: CameraBounds;
  vx = 0;
  vy = 0;
  private flyFrom: ViewBox | null = null;
  private flyToBox: ViewBox | null = null;
  private flyElapsed = 0;
  private flyDuration = 0;

  constructor(initial: ViewBox, bounds: CameraBounds) {
    this.bounds = bounds;
    this.current = clampViewBox(initial, bounds);
    this.target = { ...this.current };
  }

  /** Instantly snap camera to a viewBox (e.g. reset or initial mount). */
  snap(vb: ViewBox) {
    this.flyFrom = null;
    this.flyToBox = null;
    this.vx = 0;
    this.vy = 0;
    this.current = clampViewBox(vb, this.bounds);
    this.target = { ...this.current };
  }

  /** Smoothly fly to a target viewBox over `durationSec` using cubic ease-out. */
  flyTo(vb: ViewBox, durationSec = 0.55) {
    const clamped = clampViewBox(vb, this.bounds);
    this.vx = 0;
    this.vy = 0;
    this.flyFrom = { ...this.current };
    this.flyToBox = clamped;
    this.target = { ...clamped };
    this.flyElapsed = 0;
    this.flyDuration = Math.max(0.08, durationSec);
  }

  /** Fly to center on a map-space point `(cx, cy)` at a given zoom multiplier (1 = full view). */
  flyToPoint(cx: number, cy: number, zoom = 2.1, durationSec = 0.6) {
    const w = Math.max(this.bounds.minW, Math.min(this.bounds.maxW, this.bounds.maxW / Math.max(1, zoom)));
    const h = (w * this.bounds.maxH) / this.bounds.maxW;
    this.flyTo({ x: cx - w / 2, y: cy - h / 2, w, h }, durationSec);
  }

  /** Zoom smoothly around a normalized viewport anchor `(fx, fy)` in `[0, 1]`. */
  zoomAt(factor: number, fx = 0.5, fy = 0.5) {
    this.flyFrom = null;
    this.flyToBox = null;
    this.vx = 0;
    this.vy = 0;
    const anchorX = this.target.x + this.target.w * fx;
    const anchorY = this.target.y + this.target.h * fy;
    const nextW = Math.max(this.bounds.minW, Math.min(this.bounds.maxW, this.target.w * factor));
    const nextH = (nextW * this.bounds.maxH) / this.bounds.maxW;
    this.target = clampViewBox(
      {
        x: anchorX - nextW * fx,
        y: anchorY - nextH * fy,
        w: nextW,
        h: nextH,
      },
      this.bounds,
    );
  }

  /** Direct drag pan in SVG units; records velocity for inertial release throw. */
  dragTo(x: number, y: number, dtSec: number) {
    this.flyFrom = null;
    this.flyToBox = null;
    const next = clampViewBox({ ...this.current, x, y }, this.bounds);
    if (dtSec > 0.001) {
      const ivx = (next.x - this.current.x) / dtSec;
      const ivy = (next.y - this.current.y) / dtSec;
      this.vx = this.vx * 0.4 + ivx * 0.6;
      this.vy = this.vy * 0.4 + ivy * 0.6;
    }
    this.current = next;
    this.target = { ...next };
  }

  /** Advance camera by `dtSec`. Returns true if `current` changed. */
  step(dtSec: number): boolean {
    const dt = Math.min(0.08, Math.max(0.001, dtSec));
    if (this.flyFrom && this.flyToBox) {
      this.flyElapsed += dt;
      const t = Math.min(1, this.flyElapsed / this.flyDuration);
      const e = 1 - Math.pow(1 - t, 3);
      this.current = {
        x: this.flyFrom.x + (this.flyToBox.x - this.flyFrom.x) * e,
        y: this.flyFrom.y + (this.flyToBox.y - this.flyFrom.y) * e,
        w: this.flyFrom.w + (this.flyToBox.w - this.flyFrom.w) * e,
        h: this.flyFrom.h + (this.flyToBox.h - this.flyFrom.h) * e,
      };
      if (t >= 1) {
        this.current = { ...this.flyToBox };
        this.flyFrom = null;
        this.flyToBox = null;
      }
      return true;
    }

    let moved = false;
    // Inertial throw damping
    if (Math.hypot(this.vx, this.vy) > 4) {
      const next = clampViewBox(
        {
          ...this.target,
          x: this.target.x + this.vx * dt,
          y: this.target.y + this.vy * dt,
        },
        this.bounds,
      );
      this.target = next;
      const decay = Math.exp(-7.5 * dt);
      this.vx *= decay;
      this.vy *= decay;
      moved = true;
    } else {
      this.vx = 0;
      this.vy = 0;
    }

    // Exponential spring toward target
    const dx = this.target.x - this.current.x;
    const dy = this.target.y - this.current.y;
    const dw = this.target.w - this.current.w;
    const dh = this.target.h - this.current.h;
    if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15 || Math.abs(dw) > 0.15 || Math.abs(dh) > 0.15) {
      const alpha = 1 - Math.exp(-14 * dt);
      this.current = clampViewBox(
        {
          x: this.current.x + dx * alpha,
          y: this.current.y + dy * alpha,
          w: this.current.w + dw * alpha,
          h: this.current.h + dh * alpha,
        },
        this.bounds,
      );
      moved = true;
    } else if (moved) {
      this.current = { ...this.target };
    }
    return moved;
  }

  isSettled(): boolean {
    if (this.flyFrom) return false;
    if (Math.hypot(this.vx, this.vy) > 4) return false;
    return (
      Math.abs(this.target.x - this.current.x) <= 0.15 &&
      Math.abs(this.target.y - this.current.y) <= 0.15 &&
      Math.abs(this.target.w - this.current.w) <= 0.15
    );
  }
}
