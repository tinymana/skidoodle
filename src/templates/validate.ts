import { PAINT_COLORS } from '../paint/palette';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../game/constants';
import type { PictureTemplate } from './types';

/** Throws with a helpful message if a template is malformed. */
export function validateTemplate(t: PictureTemplate): PictureTemplate {
  const fail = (msg: string) => {
    throw new Error(`Template "${t.id ?? '?'}": ${msg}`);
  };
  if (!t.id || !t.name) fail('id and name are required');
  if (![1, 2, 3, 4, 5].includes(t.tier)) fail('tier must be 1-5');
  if (!(t.timeLimit > 0)) fail('timeLimit must be > 0');
  if (!(t.brushWidth > 0)) fail('brushWidth must be > 0');
  if (!(t.tolerance >= 0)) fail('tolerance must be >= 0');
  if (!t.colors?.length) fail('at least one colour required');
  const known = new Set<string>(PAINT_COLORS);
  for (const c of t.colors) if (!known.has(c)) fail(`unknown colour "${c}"`);
  for (const s of t.shapes) {
    if (!known.has(s.color)) fail(`shape uses unknown colour "${s.color}"`);
    if (!t.colors.includes(s.color)) fail(`shape colour "${s.color}" not listed in colors`);
  }
  const inArena = (x: number, y: number) => x >= 0 && y >= 0 && x <= ARENA_WIDTH && y <= ARENA_HEIGHT;
  if (!inArena(t.spawn.x, t.spawn.y)) fail('spawn outside arena');
  for (const o of t.obstacles) if (!inArena(o.x, o.y)) fail('obstacle outside arena');
  if (t.finish && !inArena(t.finish.x, t.finish.y)) fail('finish gate outside arena');
  for (const st of t.stations) {
    if (!inArena(st.x, st.y)) fail('station outside arena');
    if (st.color !== 'eraser' && !t.colors.includes(st.color)) fail(`station colour "${st.color}" not listed in colors`);
  }
  // Every colour except the starting one must be reachable via a bucket.
  for (const c of t.colors.slice(1)) {
    if (!t.stations.some((st) => st.color === c)) fail(`no paint bucket for colour "${c}"`);
  }
  if (t.threshold !== undefined && !(t.threshold > 0 && t.threshold <= 1)) fail('threshold must be in (0, 1]');
  return t;
}
