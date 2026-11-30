/**
 * Skiing tuning constants. Units: world pixels and seconds.
 * These are deliberately exposed (see dev tuning panel, backtick key) so the
 * feel can be evaluated and adjusted during prototype review.
 */
export type SteeringScheme = 'point' | 'carve';

export interface SkiParams {
  /**
   * 'point': direction keys name the direction to ski; the skier carves toward it.
   * 'carve': left/right rotate the skier, up pushes, down snowplows.
   */
  steering: SteeringScheme;
  /** Forward acceleration while steering in a direction (px/s²). */
  accel: number;
  /** Top speed (px/s). */
  maxSpeed: number;
  /** Turn rate at standstill (rad/s). */
  turnRateMax: number;
  /** Speed at which turn rate halves (px/s). Higher = tighter turns at speed. */
  turnSpeedRef: number;
  /** Sideways grip (1/s). Lower = more slippery drift. */
  grip: number;
  /** Rolling friction while coasting (1/s exponential decay). */
  friction: number;
  /** Snowplow braking strength (1/s exponential decay). */
  brake: number;
  /** Turn-rate multiplier while snowplowing. */
  brakeTurnBoost: number;
  /** Deceleration while carving a hard (>75°) turn (1/s). */
  carveDrag: number;
  /** Jump airtime (s). */
  jumpTime: number;
  /** Crash recovery time (s). */
  crashTime: number;
  /** Speed retained when bouncing off the arena wall (0–1). */
  wallBounce: number;
}

export const DEFAULT_SKI_PARAMS: Readonly<SkiParams> = Object.freeze<SkiParams>({
  steering: 'point',
  accel: 260,
  maxSpeed: 190,
  turnRateMax: 7,
  turnSpeedRef: 80,
  grip: 5,
  friction: 0.6,
  brake: 4,
  brakeTurnBoost: 1.6,
  carveDrag: 1.2,
  jumpTime: 0.55,
  crashTime: 0.9,
  wallBounce: 0.4,
});

export type NumericSkiParam = Exclude<keyof SkiParams, 'steering'>;
