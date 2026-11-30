/** Simple circle-based collision for the skiing engine. */

export type ObstacleKind = 'tree' | 'rock' | 'smalltree';

export interface Obstacle {
  kind: ObstacleKind;
  x: number;
  y: number;
}

/** A moving hazard (e.g. a yeti). Cannot be jumped over. */
export interface Mover {
  x: number;
  y: number;
  radius: number;
}

export interface Arena {
  width: number;
  height: number;
  obstacles: readonly Obstacle[];
  /** Moving hazards, updated by the game each tick. */
  movers?: readonly Mover[];
}

export function hitMover(x: number, y: number, movers: readonly Mover[] | undefined): Mover | null {
  if (!movers) return null;
  for (const m of movers) {
    const r = m.radius + SKIER_RADIUS;
    const dx = x - m.x;
    const dy = y - m.y;
    if (dx * dx + dy * dy < r * r) return m;
  }
  return null;
}

/** Collision radius at the base of each obstacle (world px). */
export const OBSTACLE_RADIUS: Record<ObstacleKind, number> = {
  tree: 6,
  smalltree: 5,
  rock: 6,
};

/** Can a jumping skier clear this obstacle? */
export const JUMPABLE: Record<ObstacleKind, boolean> = {
  tree: false,
  smalltree: true,
  rock: true,
};

export const SKIER_RADIUS = 4;

export function hitObstacle(
  x: number,
  y: number,
  airborne: boolean,
  obstacles: readonly Obstacle[],
): Obstacle | null {
  for (const o of obstacles) {
    if (airborne && JUMPABLE[o.kind]) continue;
    const r = OBSTACLE_RADIUS[o.kind] + SKIER_RADIUS;
    const dx = x - o.x;
    const dy = y - o.y;
    if (dx * dx + dy * dy < r * r) return o;
  }
  return null;
}
