/**
 * Immediate-mode tappable buttons drawn in the retro style. Scenes call
 * `button()` while rendering; a tap (touch or mouse click) is matched against
 * the buttons drawn in the most recent frame.
 */
import { drawTextAligned, textWidth } from '../render/font';
import { drawPanel } from '../render/ui';
import { inside, type Rect } from './layout';

interface Registered {
  rect: Rect;
  onTap: () => void;
  label?: string;
}

let current: Registered[] = [];
let previous: Registered[] = [];
/** Rect of the button currently held down (for pressed feedback). */
let pressedRect: Rect | null = null;

/** Call once at the start of each rendered frame. */
export function beginButtonFrame(): void {
  previous = current;
  current = [];
}

export interface ButtonStyle {
  scale?: number;
  fill?: string;
  color?: string;
  /** Highlighted (selected) look. */
  selected?: boolean;
  align?: 'center' | 'left';
}

export function button(ctx: CanvasRenderingContext2D, r: Rect, label: string, onTap: () => void, style: ButtonStyle = {}): void {
  const pressed = pressedRect !== null && pressedRect.x === r.x && pressedRect.y === r.y;
  const fill = pressed ? '#8088e8' : style.selected ? '#c0c4f8' : (style.fill ?? '#fff');
  drawPanel(ctx, Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h), fill);
  let scale = style.scale ?? 2;
  while (scale > 1 && textWidth(label, scale) > r.w - 8) scale--;
  const ty = Math.round(r.y + (r.h - 7 * scale) / 2);
  if (style.align === 'left') drawTextAligned(ctx, label, Math.round(r.x + 8), ty, 'left', style.color ?? '#000', scale);
  else drawTextAligned(ctx, label, Math.round(r.x + r.w / 2), ty, 'center', style.color ?? '#000', scale);
  current.push({ rect: r, onTap, label });
}

/** An invisible tap area (e.g. a list row drawn some other way). */
export function tapArea(r: Rect, onTap: () => void): void {
  current.push({ rect: r, onTap });
}

/** Find the button under (x, y) from the last frame. */
function hit(x: number, y: number): Registered | undefined {
  const list = current.length ? current : previous;
  for (let i = list.length - 1; i >= 0; i--) if (inside(list[i].rect, x, y)) return list[i];
  return undefined;
}

export function pressAt(x: number, y: number): boolean {
  const b = hit(x, y);
  pressedRect = b ? b.rect : null;
  return !!b;
}

export function releaseAt(x: number, y: number): void {
  const b = hit(x, y);
  const was = pressedRect;
  pressedRect = null;
  if (b && was && b.rect.x === was.x && b.rect.y === was.y) b.onTap();
}

export function cancelPress(): void {
  pressedRect = null;
}

/** Test hook: buttons drawn in the last frame (label + logical rect). */
export function debugButtons(): Array<{ label?: string; rect: Rect }> {
  return (current.length ? current : previous).map((b) => ({ label: b.label, rect: b.rect }));
}
