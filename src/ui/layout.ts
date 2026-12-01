/**
 * Responsive layout (mobile-first, D-018). One game, three layouts:
 *  - desktop:   480×360 logical screen, integer-scaled (unchanged look)
 *  - landscape: touch device held sideways; height 360 logical, extra width
 *               becomes side panels for thumb controls
 *  - portrait:  touch device held upright; width 480 logical, extra height
 *               below the arena holds a big HUD and thumb controls
 * Everything renders in logical pixels; CSS scales the canvas to the window.
 */
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../game/constants';

export type LayoutMode = 'desktop' | 'landscape' | 'portrait';

export interface Layout {
  mode: LayoutMode;
  touch: boolean;
  /** Logical canvas size. */
  vw: number;
  vh: number;
  /** CSS pixels per logical pixel. */
  scale: number;
  /** Where the 480×360 game screen's origin sits on the canvas (play scene). */
  gameX: number;
  gameY: number;
}

export function computeLayout(winW: number, winH: number, touch: boolean): Layout {
  if (!touch) {
    const fit = Math.min(winW / SCREEN_WIDTH, winH / SCREEN_HEIGHT);
    const scale = fit >= 1 ? Math.floor(fit) : fit;
    return { mode: 'desktop', touch, vw: SCREEN_WIDTH, vh: SCREEN_HEIGHT, scale, gameX: 0, gameY: 0 };
  }
  if (winW > winH) {
    // Keep thumb-sized side panels (>= 110 logical px each): on less-wide screens
    // the logical canvas grows taller, so the game draws a little smaller.
    const minW = SCREEN_WIDTH + 2 * 110;
    const vh = Math.max(SCREEN_HEIGHT, Math.ceil((minW * winH) / winW));
    const vw = Math.max(minW, Math.round((vh * winW) / winH));
    const scale = Math.min(winH / vh, winW / vw);
    return {
      mode: 'landscape', touch, vw, vh, scale,
      gameX: Math.floor((vw - SCREEN_WIDTH) / 2),
      gameY: Math.floor((vh - SCREEN_HEIGHT) / 2),
    };
  }
  const vw = SCREEN_WIDTH;
  const vh = Math.max(780, Math.round((vw * winH) / winW));
  const scale = Math.min(winW / vw, winH / vh);
  // The arena sits at the very top; its small HUD row is pushed off-canvas
  // (a bigger HUD is drawn below the arena instead).
  return { mode: 'portrait', touch, vw, vh, scale, gameX: 0, gameY: -24 };
}

/** Touch mode: coarse pointer, or forced with ?touch=1 / ?touch=0 (for testing). */
export function detectTouch(): boolean {
  const q = new URLSearchParams(location.search).get('touch');
  if (q === '1') return true;
  if (q === '0') return false;
  return typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const inside = (r: Rect, x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
