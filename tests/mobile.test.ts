import { describe, expect, it } from 'vitest';
import { Btn, type InputCollector } from '../src/engine/input';
import { computeLayout } from '../src/ui/layout';
import { controlRects, TouchControls } from '../src/ui/touchControls';

describe('responsive layout', () => {
  it('desktop keeps the original 480x360 screen with integer scaling', () => {
    const L = computeLayout(1280, 900, false);
    expect(L).toMatchObject({ mode: 'desktop', vw: 480, vh: 360, scale: 2, gameX: 0, gameY: 0 });
  });

  it('phone portrait: full width arena on top, the rest of the screen below for HUD + controls', () => {
    const L = computeLayout(390, 844, true);
    expect(L.mode).toBe('portrait');
    expect(L.vw).toBe(480);
    expect(L.vh).toBeGreaterThan(800);
    expect(L.vw * L.scale).toBeLessThanOrEqual(390.001);
    expect(L.vh * L.scale).toBeLessThanOrEqual(844.001);
  });

  it('phone landscape: whole game visible with >= 110px thumb panels on both sides', () => {
    for (const [w, h] of [[844, 390], [664, 390], [932, 430], [1024, 768]]) {
      const L = computeLayout(w, h, true);
      expect(L.mode).toBe('landscape');
      expect(L.gameX).toBeGreaterThanOrEqual(110);
      expect(L.gameY).toBeGreaterThanOrEqual(0);
      expect(L.vw * L.scale).toBeLessThanOrEqual(w + 0.001);
      expect(L.vh * L.scale).toBeLessThanOrEqual(h + 0.001);
    }
  });

  it('touch controls never cover the arena and stay on screen', () => {
    for (const [w, h] of [[390, 844], [375, 667], [844, 390], [664, 390]]) {
      const L = computeLayout(w, h, true);
      const c = controlRects(L);
      for (const r of [c.paint, c.jump, c.brake]) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y + r.h).toBeLessThanOrEqual(L.vh);
        const overArena = r.x < L.gameX + 480 && r.x + r.w > L.gameX && r.y < L.gameY + 360 && r.y + r.h > Math.max(0, L.gameY + 24);
        expect(overArena, `${w}x${h}`).toBe(false);
      }
    }
  });
});

describe('touch joystick', () => {
  function setup() {
    let held = 0;
    let pressed = 0;
    const fake = { setTouchHeld: (b: number) => (held = b), pressTouch: (b: number) => (pressed |= b) } as unknown as InputCollector;
    const L = computeLayout(390, 844, true);
    const tc = new TouchControls(fake, () => {});
    return { tc, L, c: controlRects(L), get held() { return held; }, get pressed() { return pressed; } };
  }

  it('maps the knob to the 8 directions, with a dead zone', () => {
    const s = setup();
    const { cx, cy, r } = s.c.stick;
    s.tc.down(1, cx, cy, s.L);
    expect(s.held).toBe(0); // dead zone
    const cases: Array<[number, number, number]> = [
      [1, 0, Btn.Right], [1, 1, Btn.Down | Btn.Right], [0, 1, Btn.Down], [-1, 1, Btn.Down | Btn.Left],
      [-1, 0, Btn.Left], [-1, -1, Btn.Up | Btn.Left], [0, -1, Btn.Up], [1, -1, Btn.Up | Btn.Right],
    ];
    for (const [dx, dy, bits] of cases) {
      s.tc.move(1, cx + dx * r, cy + dy * r, s.L);
      expect(s.held).toBe(bits);
    }
    s.tc.up(1);
    expect(s.held).toBe(0);
  });

  it('PAINT and JUMP are taps; BRAKE is held while touched', () => {
    const s = setup();
    const mid = (r: { x: number; y: number; w: number; h: number }) => [r.x + r.w / 2, r.y + r.h / 2] as const;
    s.tc.down(2, ...mid(s.c.paint), s.L);
    s.tc.down(3, ...mid(s.c.jump), s.L);
    expect(s.pressed & Btn.TogglePaint).toBeTruthy();
    expect(s.pressed & Btn.Jump).toBeTruthy();
    s.tc.down(4, ...mid(s.c.brake), s.L);
    expect(s.held & Btn.Brake).toBeTruthy();
    s.tc.up(4);
    expect(s.held & Btn.Brake).toBeFalsy();
  });
});
