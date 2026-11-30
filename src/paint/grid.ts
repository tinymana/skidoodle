/**
 * Logical paint grid — the authoritative record of what has been painted.
 * One byte per cell (0 = unpainted, 1..8 = colour index). Independent of screen
 * resolution: a cell is always CELL world pixels square.
 */
export const CELL = 2;

export type CellChangeListener = (cell: number, oldColor: number, newColor: number) => void;

export class PaintGrid {
  readonly cols: number;
  readonly rows: number;
  readonly cells: Uint8Array;
  private listeners: CellChangeListener[] = [];

  constructor(worldWidth: number, worldHeight: number) {
    this.cols = Math.ceil(worldWidth / CELL);
    this.rows = Math.ceil(worldHeight / CELL);
    this.cells = new Uint8Array(this.cols * this.rows);
  }

  onChange(fn: CellChangeListener): void {
    this.listeners.push(fn);
  }

  set(cell: number, color: number): void {
    const old = this.cells[cell];
    if (old === color) return;
    this.cells[cell] = color;
    for (const fn of this.listeners) fn(cell, old, color);
  }

  /** Paint a disc of `radius` world px centred at (x, y). color 0 erases. */
  stampDisc(x: number, y: number, radius: number, color: number): void {
    const cr = radius / CELL;
    const cx = x / CELL;
    const cy = y / CELL;
    const r2 = cr * cr;
    const c0 = Math.max(0, Math.floor(cx - cr));
    const c1 = Math.min(this.cols - 1, Math.floor(cx + cr));
    const r0 = Math.max(0, Math.floor(cy - cr));
    const r1 = Math.min(this.rows - 1, Math.floor(cy + cr));
    for (let r = r0; r <= r1; r++) {
      const dy = r + 0.5 - cy;
      for (let c = c0; c <= c1; c++) {
        const dx = c + 0.5 - cx;
        if (dx * dx + dy * dy <= r2) this.set(r * this.cols + c, color);
      }
    }
  }

  /** Paint a continuous stroke between two points (no gaps at any speed). */
  stampSegment(x0: number, y0: number, x1: number, y1: number, radius: number, color: number): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.max(1, Math.ceil(len / (CELL * 0.5)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.stampDisc(x0 + dx * t, y0 + dy * t, radius, color);
    }
  }

  clear(): void {
    for (let i = 0; i < this.cells.length; i++) if (this.cells[i]) this.set(i, 0);
  }
}
