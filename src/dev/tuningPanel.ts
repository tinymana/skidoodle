/**
 * Developer tuning panel (toggle with the backtick key). Lets the creative
 * director adjust feel parameters live during prototype review. Not part of
 * the shipped UI; competitive modes will lock these values.
 */
import { DEFAULT_SETTINGS, type GameSettings, saveSettings } from '../game/settings';
import type { NumericSkiParam, SteeringScheme } from '../ski/params';

interface Field {
  label: string;
  get: (s: GameSettings) => number;
  set: (s: GameSettings, v: number) => void;
  min: number;
  max: number;
  step: number;
}

const ski = (key: NumericSkiParam, label: string, min: number, max: number, step: number): Field => ({
  label,
  get: (s) => s.ski[key],
  set: (s, v) => (s.ski[key] = v),
  min,
  max,
  step,
});

const FIELDS: Field[] = [
  ski('accel', 'Acceleration', 50, 600, 10),
  ski('maxSpeed', 'Top speed', 60, 400, 5),
  ski('turnRateMax', 'Turn rate (slow)', 1, 15, 0.25),
  ski('turnSpeedRef', 'Turn falloff speed', 20, 300, 5),
  ski('grip', 'Grip (lower = slippery)', 0.5, 20, 0.25),
  ski('friction', 'Glide friction', 0, 3, 0.05),
  ski('brake', 'Snowplow strength', 0.5, 12, 0.25),
  ski('carveDrag', 'Hard-carve drag', 0, 5, 0.1),
  ski('jumpTime', 'Jump airtime (s)', 0.2, 1.5, 0.05),
  ski('crashTime', 'Crash recovery (s)', 0.2, 3, 0.1),
  {
    label: 'Yeti crossings per round',
    get: (s) => s.yeti.crossings,
    set: (s, v) => (s.yeti.crossings = v),
    min: 0,
    max: 6,
    step: 1,
  },
  {
    label: 'Yeti erase (0 none, 1 chunk, 2 all)',
    get: (s) => ['none', 'chunk', 'all'].indexOf(s.yeti.erase),
    set: (s, v) => (s.yeti.erase = (['none', 'chunk', 'all'] as const)[v]),
    min: 0,
    max: 2,
    step: 1,
  },
  {
    label: 'Yeti speed',
    get: (s) => s.yeti.speed,
    set: (s, v) => (s.yeti.speed = v),
    min: 20,
    max: 150,
    step: 5,
  },
  {
    label: 'Brush width (0 = template)',
    get: (s) => s.brushWidth,
    set: (s, v) => (s.brushWidth = v),
    min: 0,
    max: 24,
    step: 1,
  },
  {
    label: 'Stray paint penalty',
    get: (s) => s.score.strayWeight,
    set: (s, v) => (s.score.strayWeight = v),
    min: 0,
    max: 2,
    step: 0.05,
  },
  {
    label: 'Finish threshold',
    get: (s) => s.threshold,
    set: (s, v) => (s.threshold = v),
    min: 0.5,
    max: 1,
    step: 0.01,
  },
  {
    label: 'Time limit (0 = template)',
    get: (s) => s.timeLimit,
    set: (s, v) => (s.timeLimit = v),
    min: 0,
    max: 300,
    step: 5,
  },
];

export function createTuningPanel(settings: GameSettings): { toggle(): void } {
  const el = document.createElement('div');
  el.id = 'tuning';
  el.hidden = true;
  const render = () => {
    el.innerHTML = '<h2>Tuning (prototype)</h2>';
    const steer = document.createElement('label');
    const sel = document.createElement('select');
    for (const [v, t] of [['point', 'Point (keys = direction)'], ['carve', 'Carve (L/R rotate, Up push)']]) {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = t;
      sel.append(o);
    }
    sel.value = settings.ski.steering;
    sel.addEventListener('change', () => {
      settings.ski.steering = sel.value as SteeringScheme;
      saveSettings(settings);
      sel.blur();
    });
    steer.append('Steering ', sel);
    el.append(steer);
    for (const f of FIELDS) {
      const row = document.createElement('label');
      const val = document.createElement('span');
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(f.min);
      input.max = String(f.max);
      input.step = String(f.step);
      input.value = String(f.get(settings));
      val.textContent = String(f.get(settings));
      input.addEventListener('input', () => {
        f.set(settings, Number(input.value));
        val.textContent = input.value;
        saveSettings(settings);
      });
      // Keep game keys from moving sliders.
      input.addEventListener('keydown', (e) => e.preventDefault());
      row.append(`${f.label} `, val, input);
      el.append(row);
    }
    const reset = document.createElement('button');
    reset.textContent = 'Reset to defaults';
    reset.addEventListener('click', () => {
      const d = structuredClone(DEFAULT_SETTINGS);
      Object.assign(settings.ski, d.ski);
      Object.assign(settings.score, d.score);
      Object.assign(settings.yeti, d.yeti);
      settings.threshold = d.threshold;
      settings.brushWidth = d.brushWidth;
      settings.timeLimit = d.timeLimit;
      saveSettings(settings);
      render();
    });
    const copy = document.createElement('button');
    copy.textContent = 'Copy JSON';
    copy.addEventListener('click', () => void navigator.clipboard?.writeText(JSON.stringify(settings, null, 2)));
    const note = document.createElement('p');
    note.textContent = 'Brush/threshold/physics/yeti speed apply live; time limit and yeti count apply next round.';
    el.append(reset, copy, note);
  };
  render();
  document.body.append(el);
  return {
    toggle() {
      el.hidden = !el.hidden;
      if (!el.hidden) render();
    },
  };
}
