/** Simple circle-based collision for the skiing engine. */

export type ObstacleKind = 'tree' | 'rock' | 'smalltree';

export interface Obstacle {
  kind: ObstacleKind;
  x: number;
  y: number;
}

export interface Arena {
  width: number;
  height: number;
  obstacles: readonly Obstacle[];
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
