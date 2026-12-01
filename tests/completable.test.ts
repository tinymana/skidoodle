import { describe, expect, it } from 'vitest';
import { Round } from '../src/game/round';
import { goToFinish } from './autopilot';
import { circlePoints, runBot, type Stroke } from './bot';
import { config, SMILEY } from './helpers';
import { dumpRound } from './dump';

/** A plausible human route around the smiley face. */
function smileyRoute(): Stroke[] {
  const ring = SMILEY.shapes[0] as { x: number; y: number; r: number };
  const mouth = SMILEY.shapes[3] as { points: Array<[number, number]> };
  const eyeL = SMILEY.shapes[1] as { x: number; y: number; rx: number; ry: number };
  const eyeR = SMILEY.shapes[2] as { x: number; y: number; rx: number; ry: number };
  const mouthPts = mouth.points.slice().reverse(); // left → right
  return [
    // Face outline: start at the bottom, go all the way round (+ a little overlap).
    { points: [[ring.x - 40, ring.y + ring.r + 10], [ring.x - 20, ring.y + ring.r]], paint: false, speed: 60 },
    { points: circlePoints(ring.x, ring.y, ring.r, Math.PI / 2 + 0.17, Math.PI / 2 + Math.PI * 2.08), paint: true, speed: 60 },
    // Over to the mouth (paint off).
    { points: [[ring.x - 30, ring.y + 40], [mouthPts[0][0] - 10, mouthPts[0][1] - 25], mouthPts[0]], paint: false, speed: 60 },
    { points: mouthPts, paint: true, speed: 60 },
    // Up and over to the right eye, one downward swipe each.
    { points: [[mouthPts.at(-1)![0] + 6, 160], [eyeR.x + 10, 95], [eyeR.x, eyeR.y - eyeR.ry - 4]], paint: false, speed: 60 },
    { points: [[eyeR.x, eyeR.y - eyeR.ry], [eyeR.x, eyeR.y + eyeR.ry]], paint: true, speed: 50 },
    { points: [[eyeR.x, eyeR.y + eyeR.ry + 14], [(eyeR.x + eyeL.x) / 2, 95], [eyeL.x, eyeL.y - eyeL.ry - 4]], paint: false, speed: 60 },
    { points: [[eyeL.x, eyeL.y - eyeL.ry], [eyeL.x, eyeL.y + eyeL.ry]], paint: true, speed: 50 },
  ];
}

describe('smiley template is completable', () => {
  it('an autopilot using only normal inputs reaches 90% within the time limit', () => {
    const r = new Round(config());
    runBot(r, smileyRoute(), 60, 8);
    goToFinish(r);
    const s = r.score();
    // Report numbers for tuning.
    console.log(
      `bot: phase=${r.phase} acc=${(s.accuracy * 100).toFixed(1)}% coverage=${(s.coverage * 100).toFixed(1)}% stray=${s.stray} t=${r.elapsedSeconds.toFixed(1)}s`,
    );
    if (process.env.BOT_DUMP) dumpRound(r, process.env.BOT_DUMP);
    expect(r.phase).toBe('finished');
    expect(r.qualified).toBe(true);
    expect(r.elapsedSeconds).toBeLessThan(SMILEY.timeLimit);
  });

  it('rushing the same route at high speed is much less accurate (speed vs. accuracy)', () => {
    const r = new Round(config({ threshold: 2 }));
    runBot(r, smileyRoute().map((s) => ({ ...s, speed: s.paint ? 130 : s.speed })), 130, 8);
    expect(r.score().accuracy).toBeLessThan(0.8);
  });
});
