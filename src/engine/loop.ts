/**
 * Fixed-timestep game loop. The simulation always advances in whole ticks of
 * exactly 1/TICK_RATE seconds, independent of display refresh rate. Rendering
 * happens once per animation frame.
 */
export const TICK_RATE = 60;
export const TICK_DT = 1 / TICK_RATE;
const MAX_TICKS_PER_FRAME = 10; // avoid spiral-of-death after tab switches

export interface LoopHooks {
  tick(): void;
  render(): void;
}

export class FixedStepAccumulator {
  private acc = 0;
  /** Returns the number of simulation ticks to run for `elapsedMs` of wall time. */
  advance(elapsedMs: number): number {
    this.acc += Math.max(0, elapsedMs) / 1000;
    let n = Math.floor(this.acc * TICK_RATE + 1e-9);
    this.acc -= n / TICK_RATE;
    if (n > MAX_TICKS_PER_FRAME) {
      n = MAX_TICKS_PER_FRAME;
      this.acc = 0;
    }
    return n;
  }
}

export function startLoop(hooks: LoopHooks): () => void {
  const acc = new FixedStepAccumulator();
  let last = performance.now();
  let running = true;
  const frame = (now: number) => {
    if (!running) return;
    const n = acc.advance(now - last);
    last = now;
    for (let i = 0; i < n; i++) hooks.tick();
    hooks.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => {
    running = false;
  };
}
