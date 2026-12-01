/**
 * Picture template data format (see GAME_DESIGN.md §Templates).
 * Templates are plain JSON: adding a picture never requires engine changes.
 * All coordinates are world pixels inside the ARENA (480 x 336).
 */
import type { ObstacleKind } from '../ski/collision';
import type { PaintColorName } from '../paint/palette';

export type Point = [number, number];

export type Shape =
  /** Circle outline. */
  | { type: 'ring'; x: number; y: number; r: number; width: number; color: PaintColorName }
  /** Filled circle. */
  | { type: 'disc'; x: number; y: number; r: number; color: PaintColorName }
  /** Filled ellipse, or outline when `width` is given. */
  | { type: 'ellipse'; x: number; y: number; rx: number; ry: number; width?: number; color: PaintColorName }
  /** Stroked polyline (optionally closed). */
  | { type: 'line'; points: Point[]; width: number; closed?: boolean; color: PaintColorName }
  /** Filled polygon (even-odd rule). */
  | { type: 'polygon'; points: Point[]; color: PaintColorName }
  /** Filled rectangle, or outline when `width` is given. */
  | { type: 'rect'; x: number; y: number; w: number; h: number; width?: number; color: PaintColorName };

/** A paint bucket (switch to that colour) or the eraser station. */
export interface PaintStation {
  color: PaintColorName | 'eraser';
  x: number;
  y: number;
}

export interface PictureTemplate {
  id: string;
  name: string;
  /** Difficulty tier 1 (Beginner) – 5 (Expert). */
  tier: 1 | 2 | 3 | 4 | 5;
  /** Suggested round time limit (seconds). */
  timeLimit: number;
  /** Optional per-template accuracy threshold override (0–1). */
  threshold?: number;
  /** Brush (ski trail) width in world px. */
  brushWidth: number;
  /** Neutral band (world px) around the picture where paint is not penalised. */
  tolerance: number;
  /** Colours the picture needs. The first is the starting colour. */
  colors: PaintColorName[];
  /** Paint buckets and eraser stations: ski through one to switch your skis to it. */
  stations: PaintStation[];
  obstacles: { kind: ObstacleKind; x: number; y: number }[];
  spawn: { x: number; y: number; headingDeg: number };
  /** Finish gate centre (defaults to top-centre of the arena). */
  finish?: { x: number; y: number };
  shapes: Shape[];
}
