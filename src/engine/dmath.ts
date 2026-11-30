/**
 * Deterministic math helpers.
 *
 * Math.sin / Math.cos / Math.atan2 are NOT guaranteed to return bit-identical
 * results across JS engines. Anything that feeds the simulation (and therefore
 * future server-side replay validation) must use these helpers instead.
 * Only +, -, *, / and Math.sqrt (IEEE-754 correctly rounded) are used.
 */

export const TAU = 6.283185307179586;
export const PI = 3.141592653589793;

const TABLE_BITS = 12;
const TABLE_SIZE = 1 << TABLE_BITS; // 4096 entries per full turn
const TABLE_MASK = TABLE_SIZE - 1;
const SIN_TABLE = new Float64Array(TABLE_SIZE);

/** Taylor series for sin on [-PI/2, PI/2]; error < 1e-9. Pure arithmetic. */
function polySin(x: number): number {
  const x2 = x * x;
  let term = x;
  let sum = x;
  for (let n = 1; n <= 8; n++) {
    term = (-term * x2) / ((2 * n) * (2 * n + 1));
    sum += term;
  }
  return sum;
}

for (let i = 0; i < TABLE_SIZE; i++) {
  // Reduce to [-PI/2, PI/2] using symmetry, by quarter index (exact integer math).
  const q = TABLE_SIZE / 4;
  let v: number;
  if (i <= q) v = polySin((i / TABLE_SIZE) * TAU);
  else if (i <= 3 * q) v = polySin(((2 * q - i) / TABLE_SIZE) * TAU);
  else v = polySin(((i - TABLE_SIZE) / TABLE_SIZE) * TAU);
  SIN_TABLE[i] = v;
}

function index(angle: number): number {
  // Round to nearest table index; works for negative angles too.
  return Math.floor((angle / TAU) * TABLE_SIZE + 0.5) & TABLE_MASK;
}

export function dsin(angle: number): number {
  return SIN_TABLE[index(angle)];
}

export function dcos(angle: number): number {
  return SIN_TABLE[(index(angle) + TABLE_SIZE / 4) & TABLE_MASK];
}

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a: number): number {
  while (a > PI) a -= TAU;
  while (a <= -PI) a += TAU;
  return a;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
