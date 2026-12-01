/** Ski Doodle — entry point. Wires input, loop, scenes and rendering. */
import { Sfx } from './audio/sfx';
import { createTuningPanel } from './dev/tuningPanel';
import { InputCollector } from './engine/input';
import { startLoop } from './engine/loop';
import { PlayScene } from './game/playScene';
import { loadSettings } from './game/settings';
import { TitleScene } from './game/titleScene';
import { MenuScene } from './game/menuScene';
import { ProfileScene } from './game/profileScene';
import { ShameScene } from './game/shameScene';
import { loadProfile, type Profile, saveProfile } from './net/leaderboard';
import type { PictureTemplate } from './templates/types';
import { beginButtonFrame, cancelPress, debugButtons, pressAt, releaseAt } from './ui/buttons';
import { computeLayout, detectTouch, type Layout } from './ui/layout';
import { renderPlayTouch } from './ui/playTouch';
import { controlRects, TouchControls } from './ui/touchControls';
import './style.css';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false })!;
const homeLink = document.getElementById('home-link');

/** Current responsive layout (desktop / touch landscape / touch portrait). */
let touch = detectTouch();
let layout: Layout = computeLayout(window.innerWidth, window.innerHeight, touch);

/** Window size minus any notch / home-bar safe areas (touch layouts pad for them). */
function available(): [number, number] {
  document.body.classList.toggle('touch', touch);
  const cs = getComputedStyle(document.body);
  const px = (v: string) => parseFloat(v) || 0;
  return [
    window.innerWidth - px(cs.paddingLeft) - px(cs.paddingRight),
    window.innerHeight - px(cs.paddingTop) - px(cs.paddingBottom),
  ];
}

function fit(): void {
  const [w, h] = available();
  layout = computeLayout(w, h, touch);
  if (canvas.width !== layout.vw || canvas.height !== layout.vh) {
    canvas.width = layout.vw;
    canvas.height = layout.vh;
  }
  ctx.imageSmoothingEnabled = false;
  canvas.style.width = `${Math.floor(layout.vw * layout.scale)}px`;
  canvas.style.height = `${Math.floor(layout.vh * layout.scale)}px`;
  document.body.classList.toggle('touch', touch);
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 100));
fit();

const settings = loadSettings();
const input = new InputCollector(window);
const sfx = new Sfx();
const tuning = createTuningPanel(settings);
const controls = new TouchControls(input, () => togglePause());

type Scene = TitleScene | MenuScene | PlayScene | ProfileScene | ShameScene;
let scene: Scene = new TitleScene();
/** Signed-in player (initials + PIN), or null for a guest. */
let profile: Profile | null = loadProfile();
/** Chose "play as guest" this session: don't nag with the sign-in screen again. */
let guest = false;

function startPractice(t: PictureTemplate): void {
  sfx.unlock();
  input.clearLatched();
  controls.reset();
  scene = new PlayScene(t, settings, sfx, profile);
}

function togglePause(): void {
  if (!(scene instanceof PlayScene) || scene.ended) return;
  scene.paused = !scene.paused;
  if (scene.paused) sfx.setScrape(0, false);
  controls.reset();
}

function switchPlayer(): void {
  profile = null;
  saveProfile(null);
  scene = new ProfileScene();
}

function playAsGuest(): void {
  guest = true;
  scene = new MenuScene(profile);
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
      if (code === 'Escape') playAsGuest();
      else scene.key(code, key);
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
      else if (code === 'KeyL') switchPlayer();
      else if (code === 'Escape') scene = new TitleScene();
    } else {
      if (scene.showingResults && (isEnter(code) || code === 'KeyR')) startPractice(scene.template);
      else if (code === 'Escape') {
        if (scene.paused || scene.ended) toMenu();
        else scene.paused = true;
      } else if (code === 'KeyP' && !scene.ended) togglePause();
      else if (code === 'KeyR' && scene.paused) startPractice(scene.template);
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

// --- Pointer input (touch and mouse): on-screen controls and tappable buttons ---
function toLogical(e: PointerEvent): [number, number] {
  const r = canvas.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * layout.vw, ((e.clientY - r.top) / r.height) * layout.vh];
}
const controlPointers = new Set<number>();

function controlsActive(): boolean {
  return layout.touch && scene instanceof PlayScene && !scene.ended && !scene.paused;
}

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  if (e.pointerType === 'touch' && !touch) {
    touch = true; // a touch screen we didn't detect up front
    fit();
  }
  canvas.setPointerCapture?.(e.pointerId);
  const [x, y] = toLogical(e);
  if (controlsActive() && controls.down(e.pointerId, x, y, layout)) {
    controlPointers.add(e.pointerId);
    e.preventDefault();
    return;
  }
  // The title screen starts on a tap or click anywhere (even before touch mode kicks in).
  if (scene instanceof TitleScene) {
    e.preventDefault();
    toMenu();
    return;
  }
  if (pressAt(x, y)) e.preventDefault();
});
canvas.addEventListener('pointermove', (e) => {
  if (controlPointers.has(e.pointerId)) {
    const [x, y] = toLogical(e);
    controls.move(e.pointerId, x, y, layout);
  }
});
const endPointer = (e: PointerEvent, cancelled: boolean) => {
  if (controlPointers.delete(e.pointerId)) {
    controls.up(e.pointerId);
    return;
  }
  if (cancelled) cancelPress();
  else {
    const [x, y] = toLogical(e);
    releaseAt(x, y);
  }
};
canvas.addEventListener('pointerup', (e) => endPointer(e, false));
canvas.addEventListener('pointercancel', (e) => endPointer(e, true));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function render(): void {
  beginButtonFrame();
  if (homeLink) homeLink.hidden = !(scene instanceof TitleScene);
  const L = layout;
  if (!L.touch) {
    scene.render(ctx);
    return;
  }
  if (scene instanceof PlayScene) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, L.vw, L.vh);
    scene.touchHints = true;
    scene.panelsElsewhere = L.mode === 'portrait';
    ctx.save();
    ctx.translate(L.gameX, L.gameY);
    ctx.beginPath();
    // Portrait hides the small HUD row above the arena (a big HUD is drawn below).
    if (L.mode === 'portrait') ctx.rect(0, 24, 480, 336);
    else ctx.rect(0, 0, 480, 360);
    ctx.clip();
    scene.render(ctx);
    ctx.restore();
    const play = scene;
    renderPlayTouch(ctx, L, play, controls, {
      retry: () => startPractice(play.template),
      menu: () => toMenu(),
      togglePause,
    });
  } else if (scene instanceof TitleScene) scene.renderTouch(ctx, L, { start: toMenu });
  else if (scene instanceof MenuScene) {
    scene.renderTouch(ctx, L, {
      start: (t) => startPractice(t),
      shame: () => (scene = new ShameScene()),
      switchPlayer,
      back: () => (scene = new TitleScene()),
    });
  } else if (scene instanceof ProfileScene) scene.renderTouch(ctx, L, playAsGuest);
  else if (scene instanceof ShameScene) scene.renderTouch(ctx, L, () => (scene = new MenuScene(profile)));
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
    if (!controlsActive() && controlPointers.size) {
      controlPointers.clear();
      controls.reset();
    }
  },
  render,
});

// Expose a tiny debug hook for automated smoke tests.
(window as unknown as { __skidoodle: unknown }).__skidoodle = {
  get scene() {
    return scene;
  },
  get layout() {
    return layout;
  },
  buttons: debugButtons,
  controls: () => controlRects(layout),
};
