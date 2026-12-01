/**
 * Logical input. The simulation only ever sees an `InputFrame` bitmask per tick,
 * which makes rounds recordable/replayable (and later server-verifiable).
 */
export const enum Btn {
  Up = 1 << 0,
  Down = 1 << 1,
  Left = 1 << 2,
  Right = 1 << 3,
  Brake = 1 << 4,
  /** Edge-triggered (true only on the tick the button went down). */
  Jump = 1 << 5,
  TogglePaint = 1 << 6,
  CycleColor = 1 << 7,
}

export type InputFrame = number;

export type Action = 'up' | 'down' | 'left' | 'right' | 'brake' | 'jump' | 'togglePaint' | 'cycleColor';

export type KeyBindings = Record<Action, string[]>;

/** Default (provisional) keyboard bindings — `KeyboardEvent.code` values. */
export const DEFAULT_BINDINGS: KeyBindings = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  brake: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  togglePaint: ['KeyE'],
  cycleColor: ['KeyQ'],
};

const HELD: Record<Action, number> = {
  up: Btn.Up,
  down: Btn.Down,
  left: Btn.Left,
  right: Btn.Right,
  brake: Btn.Brake,
  jump: Btn.Jump,
  togglePaint: Btn.TogglePaint,
  cycleColor: Btn.CycleColor,
};
const EDGE_MASK = Btn.Jump | Btn.TogglePaint | Btn.CycleColor;

/**
 * Collects keyboard + gamepad state and produces one InputFrame per tick.
 * Edge-triggered buttons are latched so a quick tap between ticks is never lost.
 */
export class InputCollector {
  bindings: KeyBindings;
  private keys = new Set<string>();
  private latched = 0;
  private prevPad = 0;
  /** Held buttons from on-screen touch controls. */
  private touchHeld = 0;
  /** Raw key presses since last poll, for menus and text entry. */
  private pressedKeys: Array<{ code: string; key: string }> = [];

  constructor(target: Window, bindings: KeyBindings = DEFAULT_BINDINGS) {
    this.bindings = bindings;
    target.addEventListener('keydown', (e) => {
      if (isGameKey(e.code, this.bindings)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressedKeys.push({ code: e.code, key: e.key });
      for (const a of Object.keys(this.bindings) as Action[]) {
        if (this.bindings[a].includes(e.code) && HELD[a] & EDGE_MASK) this.latched |= HELD[a];
      }
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => this.keys.clear());
  }

  /** Menu helper: returns and clears raw key presses since last call. */
  takePressed(): Array<{ code: string; key: string }> {
    const p = this.pressedKeys;
    this.pressedKeys = [];
    return p;
  }

  clearLatched(): void {
    this.latched = 0;
  }

  /** On-screen controls: buttons currently held (directions, brake). */
  setTouchHeld(bits: number): void {
    this.touchHeld = bits & ~EDGE_MASK;
  }

  /** On-screen controls: a tap of an edge-triggered button (jump, paint, colour). */
  pressTouch(bit: number): void {
    this.latched |= bit & EDGE_MASK;
  }

  poll(): InputFrame {
    let frame = 0;
    for (const a of Object.keys(this.bindings) as Action[]) {
      const bit = HELD[a];
      if (bit & EDGE_MASK) continue;
      if (this.bindings[a].some((k) => this.keys.has(k))) frame |= bit;
    }
    const pad = readGamepad();
    frame |= pad & ~EDGE_MASK;
    frame |= pad & EDGE_MASK & ~this.prevPad; // gamepad edges
    this.prevPad = pad;
    frame |= this.touchHeld;
    frame |= this.latched;
    this.latched = 0;
    return frame;
  }
}

function isGameKey(code: string, b: KeyBindings): boolean {
  return Object.values(b).some((list) => list.includes(code));
}

/**
 * Standard-mapping gamepad: left stick / d-pad steer (quantised to 8 directions),
 * A = jump, B or right trigger = brake, X = toggle paint, Y = cycle colour.
 */
function readGamepad(): number {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return 0;
  let f = 0;
  for (const gp of navigator.getGamepads()) {
    if (!gp || gp.mapping !== 'standard') continue;
    const pressed = (i: number) => !!gp.buttons[i]?.pressed;
    const ax = gp.axes[0] ?? 0;
    const ay = gp.axes[1] ?? 0;
    const DZ = 0.4;
    if (ay < -DZ || pressed(12)) f |= Btn.Up;
    if (ay > DZ || pressed(13)) f |= Btn.Down;
    if (ax < -DZ || pressed(14)) f |= Btn.Left;
    if (ax > DZ || pressed(15)) f |= Btn.Right;
    if (pressed(1) || pressed(7)) f |= Btn.Brake;
    if (pressed(0)) f |= Btn.Jump;
    if (pressed(2)) f |= Btn.TogglePaint;
    if (pressed(3)) f |= Btn.CycleColor;
  }
  return f;
}
