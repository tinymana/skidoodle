/** Ski Doodle — entry point. Wires input, loop, scenes and rendering. */
import { Sfx } from './audio/sfx';
import { createTuningPanel } from './dev/tuningPanel';
import { InputCollector } from './engine/input';
import { startLoop } from './engine/loop';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './game/constants';
import { PlayScene } from './game/playScene';
import { loadSettings } from './game/settings';
import { TitleScene } from './game/titleScene';
import { MenuScene } from './game/menuScene';
import { ProfileScene } from './game/profileScene';
import { ShameScene } from './game/shameScene';
import { loadProfile, type Profile, saveProfile } from './net/leaderboard';
import type { PictureTemplate } from './templates/types';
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

type Scene = TitleScene | MenuScene | PlayScene | ProfileScene | ShameScene;
let scene: Scene = new TitleScene();
/** Signed-in player (initials + PIN), or null for a guest. */
let profile: Profile | null = loadProfile();
/** Chose "play as guest" this session: don't nag with the sign-in screen again. */
let guest = false;

function startPractice(t: PictureTemplate): void {
  sfx.unlock();
  input.clearLatched();
  scene = new PlayScene(t, settings, sfx, profile);
}

function toMenu(): void {
  sfx.unlock();
  sfx.setScrape(0, false);
  scene = profile || guest ? new MenuScene(profile) : new ProfileScene();
}

const isEnter = (c: string) => c === 'Enter' || c === 'NumpadEnter';

function handleMenuKeys(): void {
  for (const { code, key } of input.takePressed()) {
    if (code === 'Backquote') tuning.toggle();
    else if (scene instanceof ProfileScene) {
      if (code === 'Escape') {
        guest = true;
        scene = new MenuScene(profile);
      } else scene.key(code, key);
    } else if (code === 'KeyM') sfx.toggleMute();
    else if (scene instanceof TitleScene) {
      if (isEnter(code) || code === 'Space') toMenu();
    } else if (scene instanceof ShameScene) {
      if (code === 'Escape' || isEnter(code) || code === 'KeyH') scene = new MenuScene(profile);
    } else if (scene instanceof MenuScene) {
      if (code === 'ArrowUp' || code === 'KeyW') { scene.move(-1); sfx.select(); }
      else if (code === 'ArrowDown' || code === 'KeyS') { scene.move(1); sfx.select(); }
      else if (isEnter(code) || code === 'Space') startPractice(scene.current);
      else if (code === 'KeyH') scene = new ShameScene();
      else if (code === 'KeyL') {
        profile = null;
        saveProfile(null);
        scene = new ProfileScene();
      } else if (code === 'Escape') scene = new TitleScene();
    } else {
      if (scene.showingResults && (isEnter(code) || code === 'KeyR')) startPractice(scene.template);
      else if (code === 'Escape') {
        if (scene.paused || scene.ended) toMenu();
        else scene.paused = true;
      } else if (code === 'KeyP' && !scene.ended) {
        scene.paused = !scene.paused;
        if (scene.paused) sfx.setScrape(0, false);
      } else if (code === 'KeyR' && scene.paused) startPractice(scene.template);
    }
  }
}

// Gamepad: Start = confirm / pause, d-pad in the menu.
let prevPad = 0;
function pollPad(): void {
  const pads = navigator.getGamepads?.() ?? [];
  let bits = 0;
  for (const p of pads) {
    if (!p) continue;
    if (p.buttons[9]?.pressed || p.buttons[0]?.pressed) bits |= 1;
    if (p.buttons[12]?.pressed || (p.axes[1] ?? 0) < -0.5) bits |= 2;
    if (p.buttons[13]?.pressed || (p.axes[1] ?? 0) > 0.5) bits |= 4;
    if (p.buttons[9]?.pressed) bits |= 8;
  }
  const down = bits & ~prevPad;
  prevPad = bits;
  if (scene instanceof TitleScene) { if (down & 1) toMenu(); }
  else if (scene instanceof MenuScene) {
    if (down & 2) scene.move(-1);
    if (down & 4) scene.move(1);
    if (down & 1) startPractice(scene.current);
  } else if (scene instanceof PlayScene && down & 8) {
    if (scene.showingResults) startPractice(scene.template);
    else if (!scene.ended) scene.paused = !scene.paused;
  }
}

startLoop({
  tick() {
    handleMenuKeys();
    pollPad();
    const frame = input.poll();
    if (scene instanceof PlayScene) scene.tick(frame);
    else scene.tick();
    if (scene instanceof ProfileScene && scene.done) {
      profile = scene.done;
      scene = new MenuScene(profile);
    }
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
