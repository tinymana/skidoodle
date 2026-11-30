/** Ski Doodle — entry point. Wires input, loop, scenes and rendering. */
import { Sfx } from './audio/sfx';
import { createTuningPanel } from './dev/tuningPanel';
import { InputCollector } from './engine/input';
import { startLoop } from './engine/loop';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './game/constants';
import { PlayScene } from './game/playScene';
import { loadSettings } from './game/settings';
import { TitleScene } from './game/titleScene';
import { getTemplate } from './templates/registry';
import './style.css';

const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.width = SCREEN_WIDTH;
canvas.height = SCREEN_HEIGHT;
const ctx = canvas.getContext('2d', { alpha: false })!;
ctx.imageSmoothingEnabled = false;

/** Integer-scale the canvas to fit the window (pixel-perfect). */
function fit(): void {
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / SCREEN_WIDTH, window.innerHeight / SCREEN_HEIGHT)));
  const fractional = Math.min(window.innerWidth / SCREEN_WIDTH, window.innerHeight / SCREEN_HEIGHT);
  const s = scale >= 1 && fractional >= 1 ? scale : fractional;
  canvas.style.width = `${SCREEN_WIDTH * s}px`;
  canvas.style.height = `${SCREEN_HEIGHT * s}px`;
}
window.addEventListener('resize', fit);
fit();

const settings = loadSettings();
const input = new InputCollector(window);
const sfx = new Sfx();
const tuning = createTuningPanel(settings);

let scene: TitleScene | PlayScene = new TitleScene();

function startPractice(): void {
  sfx.unlock();
  input.clearLatched();
  scene = new PlayScene(getTemplate('smiley'), settings, sfx);
}

function handleMenuKeys(): void {
  for (const code of input.takePressed()) {
    if (code === 'Backquote') tuning.toggle();
    else if (code === 'KeyM') sfx.toggleMute();
    else if (scene instanceof TitleScene) {
      if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') startPractice();
    } else {
      if (scene.showingResults && (code === 'Enter' || code === 'KeyR' || code === 'NumpadEnter')) startPractice();
      else if (code === 'Escape') {
        if (scene.paused || scene.ended) {
          sfx.setScrape(0, false);
          scene = new TitleScene();
        } else scene.paused = true;
      } else if (code === 'KeyP' && !scene.ended) {
        scene.paused = !scene.paused;
        if (scene.paused) sfx.setScrape(0, false);
      } else if (code === 'KeyR' && scene.paused) startPractice();
    }
  }
}

// Gamepad Start button → start / retry.
let prevStart = false;
function pollPadStart(): void {
  const pads = navigator.getGamepads?.() ?? [];
  const pressed = pads.some((p) => p?.buttons[9]?.pressed);
  if (pressed && !prevStart) {
    if (scene instanceof TitleScene || scene.showingResults) startPractice();
    else scene.paused = !scene.paused;
  }
  prevStart = pressed;
}

startLoop({
  tick() {
    handleMenuKeys();
    pollPadStart();
    const frame = input.poll();
    if (scene instanceof TitleScene) scene.tick();
    else scene.tick(frame);
  },
  render() {
    scene.render(ctx);
  },
});

// Expose a tiny debug hook for automated smoke tests.
(window as unknown as { __skidoodle: unknown }).__skidoodle = {
  get scene() {
    return scene;
  },
};
