/**
 * On-screen thumb controls for phones: an 8-way joystick plus PAINT, JUMP,
 * BRAKE and PAUSE buttons, drawn in the game's pixel style. They feed the same
 * InputFrame bits as the keyboard, so the simulation can't tell the difference.
 */
import { Btn, type InputCollector } from '../engine/input';
import { drawTextAligned, textWidth } from '../render/font';
import { drawPanel } from '../render/ui';
import { inside, type Layout, type Rect } from './layout';

interface Stick {
  cx: number;
  cy: number;
  r: number;
  zone: Rect;
}

export interface ControlRects {
  stick: Stick;
  paint: Rect;
  jump: Rect;
  brake: Rect;
  pause: Rect;
  /** Semi-transparent when drawn over the arena (narrow landscape screens). */
  overlay: boolean;
}

export function controlRects(L: Layout): ControlRects {
  if (L.mode === 'portrait') {
    const top = 336 + 96;
    const h = L.vh - top;
    const r = 72;
    const cy = top + Math.min(h - r - 16, Math.max(r + 16, h * 0.5));
    const bx = 292;
    const bw = 172;
    const gap = 12;
    const bh = Math.min(76, (h - 4 * gap) / 3);
    return {
      stick: { cx: 128, cy, r, zone: { x: 0, y: top, w: 270, h } },
      paint: { x: bx, y: top + gap, w: bw, h: bh },
      jump: { x: bx, y: top + gap * 2 + bh, w: bw, h: bh },
      brake: { x: bx, y: top + gap * 3 + bh * 2, w: bw, h: bh },
      pause: { x: 404, y: 340, w: 70, h: 30 },
      overlay: false,
    };
  }
  // Landscape: side panels, or overlay on the arena if the screen is narrow.
  const side = L.gameX;
  if (side >= 100) {
    const r = Math.min(Math.floor(side * 0.42), 64);
    const rx = L.gameX + 480 + 8;
    const rw = side - 16;
    const bh = 52;
    return {
      stick: { cx: Math.floor(side / 2), cy: L.vh - r - 40, r, zone: { x: 0, y: 90, w: side, h: L.vh - 90 } },
      paint: { x: rx, y: L.vh - 3 * bh - 3 * 10 - 12, w: rw, h: bh },
      jump: { x: rx, y: L.vh - 2 * bh - 2 * 10 - 12, w: rw, h: bh },
      brake: { x: rx, y: L.vh - bh - 10 - 12, w: rw, h: bh },
      pause: { x: rx, y: 92, w: rw, h: 30 },
      overlay: false,
    };
  }
  const gx = L.gameX;
  return {
    stick: { cx: gx + 66, cy: L.vh - 66, r: 48, zone: { x: gx, y: 160, w: 200, h: L.vh - 160 } },
    paint: { x: gx + 480 - 96, y: L.vh - 168, w: 88, h: 44 },
    jump: { x: gx + 480 - 96, y: L.vh - 116, w: 88, h: 44 },
    brake: { x: gx + 480 - 196, y: L.vh - 64, w: 88, h: 44 },
    pause: { x: gx + 480 - 64, y: 28, w: 58, h: 24 },
    overlay: true,
  };
}

const DEADZONE = 0.28;

export class TouchControls {
  private stickId: number | null = null;
  private knobX = 0;
  private knobY = 0;
  private brakeIds = new Set<number>();
  private pressed = new Map<number, 'paint' | 'jump' | 'pause'>();

  constructor(
    private readonly input: InputCollector,
    private readonly onPause: () => void,
  ) {}

  /** Returns true if the pointer landed on a control. */
  down(id: number, x: number, y: number, L: Layout): boolean {
    const c = controlRects(L);
    if (inside(c.pause, x, y)) { this.pressed.set(id, 'pause'); return true; }
    if (inside(c.paint, x, y)) { this.input.pressTouch(Btn.TogglePaint); this.pressed.set(id, 'paint'); return true; }
    if (inside(c.jump, x, y)) { this.input.pressTouch(Btn.Jump); this.pressed.set(id, 'jump'); return true; }
    if (inside(c.brake, x, y)) { this.brakeIds.add(id); this.sync(); return true; }
    if (this.stickId === null && inside(c.stick.zone, x, y)) {
      this.stickId = id;
      this.move(id, x, y, L);
      return true;
    }
    return false;
  }

  move(id: number, x: number, y: number, L: Layout): void {
    if (id !== this.stickId) return;
    const s = controlRects(L).stick;
    let dx = (x - s.cx) / s.r;
    let dy = (y - s.cy) / s.r;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 1) { dx /= d; dy /= d; }
    this.knobX = dx;
    this.knobY = dy;
    this.sync();
  }

  up(id: number): void {
    if (id === this.stickId) { this.stickId = null; this.knobX = this.knobY = 0; }
    this.brakeIds.delete(id);
    if (this.pressed.get(id) === 'pause') this.onPause();
    this.pressed.delete(id);
    this.sync();
  }

  reset(): void {
    this.stickId = null;
    this.knobX = this.knobY = 0;
    this.brakeIds.clear();
    this.pressed.clear();
    this.sync();
  }

  /** 8-way direction bits from the knob position. */
  private dirBits(): number {
    const d = Math.sqrt(this.knobX * this.knobX + this.knobY * this.knobY);
    if (d < DEADZONE) return 0;
    const sector = Math.round((Math.atan2(this.knobY, this.knobX) / (Math.PI / 4) + 8)) % 8; // 0=E,1=SE..
    return [Btn.Right, Btn.Down | Btn.Right, Btn.Down, Btn.Down | Btn.Left, Btn.Left, Btn.Up | Btn.Left, Btn.Up, Btn.Up | Btn.Right][sector];
  }

  private sync(): void {
    this.input.setTouchHeld(this.dirBits() | (this.brakeIds.size ? Btn.Brake : 0));
  }

  render(ctx: CanvasRenderingContext2D, L: Layout, paintOn: boolean, paintColor: string): void {
    const c = controlRects(L);
    const isPressed = (k: string) => [...this.pressed.values()].includes(k as never);
    if (c.overlay) ctx.globalAlpha = 0.75;

    // Joystick base + knob (pixel circles).
    const s = c.stick;
    pixelDisc(ctx, s.cx, s.cy, s.r, '#000');
    pixelDisc(ctx, s.cx, s.cy, s.r - 2, '#f0f0f0');
    for (const [ax, ay] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      ctx.fillStyle = '#a0a0a0';
      const tx = s.cx + ax * (s.r - 12);
      const ty = s.cy + ay * (s.r - 12);
      ctx.fillRect(Math.round(tx) - 3, Math.round(ty) - 3, 6, 6);
    }
    const kr = Math.round(s.r * 0.42);
    const kx = s.cx + this.knobX * (s.r - kr);
    const ky = s.cy + this.knobY * (s.r - kr);
    pixelDisc(ctx, kx, ky, kr, '#000');
    pixelDisc(ctx, kx, ky, kr - 2, this.stickId !== null ? '#8088e8' : '#c0c4f8');

    const paintLabel = c.paint.w >= 120 ? (paintOn ? 'PAINT ON' : 'PAINT OFF') : 'PAINT';
    this.btn(ctx, c.paint, paintLabel, isPressed('paint'), paintOn ? paintColor : '#fff', paintOn ? onFill(paintColor) : '#e8202a');
    this.btn(ctx, c.jump, 'JUMP', isPressed('jump'));
    this.btn(ctx, c.brake, 'BRAKE', this.brakeIds.size > 0);
    this.btn(ctx, c.pause, 'II', isPressed('pause'), '#fff', '#000', 2);
    ctx.globalAlpha = 1;
  }

  private btn(ctx: CanvasRenderingContext2D, r: Rect, label: string, pressed: boolean, fill = '#fff', color = '#000', scale = 2): void {
    drawPanel(ctx, Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h), pressed ? '#8088e8' : fill);
    while (scale > 1 && textWidth(label, scale) > r.w - 8) scale--;
    drawTextAligned(ctx, label, Math.round(r.x + r.w / 2), Math.round(r.y + (r.h - 7 * scale) / 2), 'center', color, scale);
  }
}

/** Filled circle made of whole pixels (no anti-aliasing). */
export function pixelDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  const rr = r * r;
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(rr - dy * dy));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2 + 1, 1);
  }
}

/** Text colour that reads on a given fill. */
export function onFill(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const l = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 150 ? '#000' : '#fff';
}
