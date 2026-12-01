/** Phone layouts for the play scene: big HUD, side panels, results and pause panels. */
import { TICK_RATE } from '../engine/loop';
import type { PlayScene } from '../game/playScene';
import { brushSwatch } from '../paint/palette';
import { drawText, drawTextAligned } from '../render/font';
import { drawBar, drawPanel, formatTime } from '../render/ui';
import { button } from './buttons';
import type { Layout, Rect } from './layout';
import type { TouchControls } from './touchControls';

export interface PlayActions {
  retry(): void;
  menu(): void;
  togglePause(): void;
}

export function renderPlayTouch(ctx: CanvasRenderingContext2D, L: Layout, scene: PlayScene, controls: TouchControls, act: PlayActions): void {
  const r = scene.round;
  const sw = brushSwatch(r.color);
  const elapsed = r.phase === 'finished' && r.finishTick !== null ? r.finishTick / TICK_RATE : r.elapsedSeconds;
  const sc = r.score();
  const results = scene.showingResults;
  const playing = !scene.ended && !scene.paused;

  if (L.mode === 'portrait') {
    // Big HUD under the arena.
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 336, L.vw, 2);
    drawText(ctx, formatTime(elapsed), 8, 344, '#000', 3);
    const low = r.remainingSeconds <= 10 && r.phase === 'playing';
    drawText(ctx, `left ${formatTime(r.remainingSeconds)}`, 180, 350, low ? '#e8202a' : '#606060', 2);
    drawBar(ctx, 8, 376, 380, 14, sc.accuracy, sw.base, r.config.threshold);
    drawTextAligned(ctx, `${Math.floor(sc.accuracy * 100)}%`, 470, 376, 'right', sc.accuracy >= r.config.threshold ? '#20a838' : '#000', 2);
    ctx.fillStyle = '#000';
    ctx.fillRect(8, 400, 22, 22);
    ctx.fillStyle = r.paintOn ? sw.base : '#fff';
    ctx.fillRect(10, 402, 18, 18);
    drawText(ctx, `${sw.label} · ${r.paintOn ? 'PAINT ON' : 'PAINT OFF'}`, 38, 404, r.paintOn ? '#000' : '#e8202a', 2);
    if (r.gateOpen && r.phase === 'playing') drawTextAligned(ctx, r.paintOn ? 'FINISH! (PAINT OFF?)' : 'GO TO FINISH!', 470, 404, 'right', '#20a838', r.paintOn ? 1 : 2);

    const area: Rect = { x: 0, y: 432, w: L.vw, h: L.vh - 432 };
    if (results) return portraitResults(ctx, area, scene, act);
    if (scene.paused) return pausePanel(ctx, area, act);
    if (!scene.ended) controls.render(ctx, L, r.paintOn, sw.base);
    return;
  }

  // Landscape: info at the top of the side panels.
  const side = L.gameX;
  if (side >= 100) {
    drawTextAligned(ctx, 'TIME', side / 2, 10, 'center', '#606060', 2);
    drawTextAligned(ctx, formatTime(elapsed), side / 2, 30, 'center', '#000', 2);
    drawTextAligned(ctx, `left ${formatTime(r.remainingSeconds)}`, side / 2, 54, 'center', '#808080');
    const rx = L.gameX + 480 + side / 2;
    drawTextAligned(ctx, 'ACCURACY', rx, 10, 'center', '#606060', 2);
    drawTextAligned(ctx, `${Math.floor(sc.accuracy * 100)}%`, rx, 30, 'center', sc.accuracy >= r.config.threshold ? '#20a838' : '#000', 3);
    if (r.gateOpen && r.phase === 'playing') drawTextAligned(ctx, 'GO TO FINISH!', rx, 60, 'center', '#20a838');
  }
  if (playing || r.phase === 'countdown') controls.render(ctx, L, r.paintOn, sw.base);
  else if (results || scene.paused) {
    const x = side >= 100 ? L.gameX + 480 + 8 : L.gameX + 480 - 150;
    const w = side >= 100 ? side - 16 : 140;
    const items: Array<[string, () => void]> = results
      ? [['SKI AGAIN', act.retry], ['MENU', act.menu]]
      : [['RESUME', act.togglePause], ['RESTART', act.retry], ['QUIT', act.menu]];
    items.forEach(([label, fn], i) => button(ctx, { x, y: L.vh - (items.length - i) * 60 - 6, w, h: 50 }, label, fn));
  }
}

function portraitResults(ctx: CanvasRenderingContext2D, a: Rect, scene: PlayScene, act: PlayActions): void {
  const r = scene.round;
  const sc = r.score();
  const finished = r.phase === 'finished';
  drawPanel(ctx, 6, a.y + 4, a.w - 12, a.h - 10);
  const title = r.qualified ? 'Masterpiece!' : finished ? 'Finished!' : "Time's up!";
  drawTextAligned(ctx, title, 240, a.y + 18, 'center', r.qualified ? '#3858e8' : finished ? '#f88010' : '#e8202a', 3);
  if (finished && !r.qualified) drawTextAligned(ctx, 'Under 90%: not ranked', 240, a.y + 44, 'center', '#808080', 1);
  const rows: Array<[string, string]> = [
    ['Time', finished && r.finishTick !== null ? formatTime(r.finishTick / TICK_RATE) : '--'],
    ['Accuracy', `${((r.finishAccuracy ?? sc.accuracy) * 100).toFixed(1)}%`],
    ['Yeti wipeouts', String(r.yetiHits)],
    ['Best time', scene.best?.time !== undefined ? formatTime(scene.best.time) : '--'],
  ];
  rows.forEach(([k, v], i) => {
    drawText(ctx, k, 28, a.y + 56 + i * 24, '#000', 2);
    drawTextAligned(ctx, v, 452, a.y + 56 + i * 24, 'right', '#000', 2);
  });
  let y = a.y + 56 + rows.length * 24 + 6;
  if (scene.newRecord) { drawTextAligned(ctx, 'NEW PERSONAL RECORD!', 240, y, 'center', '#f860c0', 2); y += 22; }
  if (scene.submit.text) drawTextAligned(ctx, scene.submit.text, 240, y, 'center', scene.submit.color, scene.submit.text.length <= 38 ? 2 : 1);
  const by = a.y + a.h - 76;
  button(ctx, { x: 24, y: by, w: 206, h: 56 }, 'SKI AGAIN', act.retry, { scale: 2 });
  button(ctx, { x: 250, y: by, w: 206, h: 56 }, 'MENU', act.menu, { scale: 2 });
}

function pausePanel(ctx: CanvasRenderingContext2D, a: Rect, act: PlayActions): void {
  drawPanel(ctx, 6, a.y + 4, a.w - 12, a.h - 10);
  drawTextAligned(ctx, 'PAUSED', 240, a.y + 20, 'center', '#000', 3);
  const items: Array<[string, () => void]> = [['RESUME', act.togglePause], ['RESTART', act.retry], ['QUIT', act.menu]];
  items.forEach(([label, fn], i) => button(ctx, { x: 90, y: a.y + 64 + i * 70, w: 300, h: 56 }, label, fn, { scale: 2 }));
}
