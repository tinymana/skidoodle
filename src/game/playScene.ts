/** Practice / Speed Sketch round scene: simulation + rendering + results. */
import type { Sfx } from '../audio/sfx';
import { TICK_RATE } from '../engine/loop';
import type { InputFrame } from '../engine/input';
import { brushSwatch } from '../paint/palette';
import { drawText, drawTextAligned, drawTextOutlined } from '../render/font';
import { PaintLayer, renderGuide, renderTargetThumb } from '../render/paintLayer';
import { buildPropSprites } from '../render/sprites/props';
import { buildSkierSprites, type SkierSprites } from '../render/sprites/skier';
import { buildYetiSprites, type YetiSprites } from '../render/sprites/yeti';
import { buildStationSprites, type StationSprites } from '../render/sprites/stations';
import { drawSprite } from '../render/sprites/sprite';
import { drawBar, drawPanel, formatTime } from '../render/ui';
import { facing8, speedOf } from '../ski/physics';
import type { PictureTemplate } from '../templates/types';
import type { Yeti } from './yeti';
import { leaderboard } from '../net';
import { LeaderboardError, type Profile } from '../net/leaderboard';
import { ARENA_HEIGHT, ARENA_WIDTH, HUD_HEIGHT, SCREEN_WIDTH } from './constants';
import { MIN_FINISH_ACCURACY, Round } from './round';
import { type GameSettings, loadBest, type PersonalBest, saveBest } from './settings';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

/** Total 3-2-1 countdown time (0.6 s per beat). */
const COUNTDOWN_SECONDS = 1.8;

let skierSprites: SkierSprites | null = null;
let propSprites: ReturnType<typeof buildPropSprites> | null = null;
let yetiSprites: YetiSprites | null = null;
let stationSprites: StationSprites | null = null;

export class PlayScene {
  readonly round: Round;
  private readonly paint: PaintLayer;
  private readonly guide: HTMLCanvasElement;
  private readonly targetThumb: HTMLCanvasElement;
  private particles: Particle[] = [];
  private frame = 0;
  private endFrame = 0;
  paused = false;
  best: PersonalBest | null;
  newRecord = false;
  /** Portrait phones draw results/pause panels below the arena instead. */
  panelsElsewhere = false;
  /** Touch layouts: show tap hints instead of keyboard hints. */
  touchHints = false;
  private shake = 0;
  /** Render-only: frames left of the yeti's roar pose / ROAR! bubble. */
  private roarFrames = 0;
  /** Render-only: frames left of the "Paint more first!" bubble. */
  private tooEarlyFrames = 0;
  /** Leaderboard submission status shown on the results panel. */
  submit: { color: string; text: string } = { color: '#808080', text: '' };

  constructor(
    readonly template: PictureTemplate,
    private readonly settings: GameSettings,
    private readonly sfx: Sfx,
    private readonly profile: Profile | null = null,
  ) {
    this.round = new Round({
      template,
      ski: settings.ski, // shared reference: tuning panel changes apply live
      score: settings.score,
      threshold: template.threshold ?? settings.threshold,
      timeLimit: settings.timeLimit || template.timeLimit,
      countdown: COUNTDOWN_SECONDS,
      freeColorCycle: true,
      brushWidth: settings.brushWidth || undefined,
      // A fresh seed each practice round; multiplayer/daily rounds will share a seed.
      seed: (Math.random() * 0x7fffffff) | 0,
      yeti: settings.yeti, // shared reference: speed tunes live
    });
    this.paint = new PaintLayer(this.round.grid);
    this.guide = renderGuide(this.round.masks);
    this.targetThumb = renderTargetThumb(this.round.masks, 0.25);
    skierSprites ??= buildSkierSprites();
    propSprites ??= buildPropSprites();
    yetiSprites ??= buildYetiSprites();
    stationSprites ??= buildStationSprites();
    this.best = loadBest(template.id);
  }

  get ended(): boolean {
    return this.round.phase === 'finished' || this.round.phase === 'timeup';
  }

  /** Results panel is visible (after a short beat so the finish lands). */
  get showingResults(): boolean {
    return this.ended && this.frame - this.endFrame > 45;
  }

  tick(input: InputFrame): void {
    if (this.paused) return;
    this.frame++;
    const r = this.round;
    const wasEnded = this.ended;
    // Live-apply threshold/brush overrides from the tuning panel.
    r.config.threshold = this.template.threshold ?? this.settings.threshold;
    r.config.brushWidth = this.settings.brushWidth || undefined;
    r.step(input);
    for (const e of r.events) {
      if (e === 'countdownBeep') this.sfx.countdown();
      else if (e === 'go') this.sfx.go();
      else if (e === 'finish') {
        if (r.qualified) this.sfx.finish();
        else this.sfx.timeup();
      }
      else if (e === 'timeup') this.sfx.timeup();
      else if (e === 'paintOn') this.sfx.paintOn();
      else if (e === 'paintOff') this.sfx.paintOff();
      else if (e === 'color') this.sfx.color();
      else if (e === 'station') this.sfx.splash();
      else if (e === 'gateOpen') this.sfx.gateOpen();
      else if (e === 'finishTooEarly') {
        this.sfx.wall();
        this.tooEarlyFrames = 90;
      }
      else if (e === 'gateClose') this.sfx.paintOff();
      else if (e === 'yetiCharge') this.sfx.growl();
      else if (e === 'yetiWarn') this.sfx.growl();
      else if (e === 'yetiHit') {
        this.sfx.roar();
        this.roarFrames = 50;
        this.shake = 14;
      }
    }
    for (const e of r.skier.events) {
      if (e === 'jump') this.sfx.jump();
      else if (e === 'land') this.sfx.land();
      else if (e === 'crash') {
        this.sfx.crash();
        this.shake = 8;
      } else if (e === 'wall') this.sfx.wall();
    }
    if (!wasEnded && this.ended) this.onEnd();
    this.updateParticles();
    const sp = speedOf(r.skier) / r.config.ski.maxSpeed;
    this.sfx.setScrape(r.phase === 'playing' && r.skier.mode === 'ski' ? sp : 0, r.skier.braking);
    if (this.shake > 0) this.shake--;
    if (this.roarFrames > 0) this.roarFrames--;
    if (this.tooEarlyFrames > 0) this.tooEarlyFrames--;
  }

  private onEnd(): void {
    this.endFrame = this.frame;
    this.sfx.setScrape(0, false);
    const r = this.round;
    this.submitRun();
    const acc = r.finishAccuracy ?? r.score().accuracy;
    // Only qualified finishes (90%+) set a best time.
    const time = r.qualified && r.finishTick !== null ? r.finishTick / TICK_RATE : undefined;
    const prev = this.best;
    const better =
      !prev ||
      (time !== undefined && (prev.time === undefined || time < prev.time)) ||
      (time === undefined && prev.time === undefined && acc > prev.accuracy);
    if (better) {
      this.newRecord = prev !== null;
      this.best = { time: time ?? prev?.time, accuracy: Math.max(acc, prev?.accuracy ?? 0) };
      saveBest(this.template.id, this.best);
      if (this.newRecord) this.sfx.record();
    } else if (prev && acc > prev.accuracy) {
      this.best = { ...prev, accuracy: acc };
      saveBest(this.template.id, this.best);
    }
  }

  /** Send the run to the leaderboard (signed-in players only). */
  private submitRun(): void {
    const r = this.round;
    if (!this.profile) {
      this.submit = { color: '#808080', text: 'Guest run: sign in from the menu to rank' };
      return;
    }
    this.submit = { color: '#3858e8', text: 'Saving to the leaderboard...' };
    // Only qualified finishes (90%+) are ranked; others still count rounds and yeti hits.
    const finished = r.qualified && r.finishTick !== null;
    leaderboard()
      .submitRun(this.profile, {
        templateId: this.template.id,
        finished,
        timeMs: finished ? Math.round((r.finishTick! / TICK_RATE) * 1000) : null,
        accuracy: r.finishAccuracy ?? r.score().accuracy,
        yetiHits: r.yetiHits,
        seed: r.config.seed,
      })
      .then((res) => {
        const parts: string[] = [];
        if (res.fastRank) parts.push(`#${res.fastRank} FASTEST`);
        if (res.accRank) parts.push(`#${res.accRank} MOST ACCURATE`);
        if (parts.length) {
          this.submit = { color: '#f860c0', text: `TOP 3! ${parts.join(' & ')}` };
          this.sfx.record();
        } else {
          this.submit = {
            color: finished ? '#20a838' : '#808080',
            text: finished ? 'Saved. Not top 3 yet!' : r.phase === 'finished' ? 'Under 90%: not ranked' : 'Saved.',
          };
        }
      })
      .catch((e) => {
        const code = e instanceof LeaderboardError ? e.code : 'network';
        this.submit = { color: '#e8202a', text: code === 'network' ? 'Leaderboard offline: run not saved' : `Not saved (${code})` };
      });
  }

  private updateParticles(): void {
    const s = this.round.skier;
    const sp = speedOf(s);
    if (s.mode === 'ski' && (s.braking ? sp > 20 : sp > 120 && this.frame % 3 === 0)) {
      const n = s.braking ? 2 : 1;
      for (let i = 0; i < n; i++) {
        this.particles.push({
          x: s.x + (Math.random() - 0.5) * 8,
          y: s.y + 1,
          vx: -s.vx * 0.2 + (Math.random() - 0.5) * 30,
          vy: -s.vy * 0.2 - Math.random() * 20,
          life: 12 + Math.random() * 10,
        });
      }
    }
    if (s.events.includes('crash') || s.events.includes('land')) {
      for (let i = 0; i < 10; i++) {
        this.particles.push({
          x: s.x,
          y: s.y,
          vx: (Math.random() - 0.5) * 80,
          vy: (Math.random() - 0.7) * 60,
          life: 14 + Math.random() * 12,
        });
      }
    }
    for (const p of this.particles) {
      p.x += p.vx / TICK_RATE;
      p.y += p.vy / TICK_RATE;
      p.vy += 2;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const r = this.round;
    // --- Arena ------------------------------------------------------------
    ctx.save();
    const sx = this.shake ? Math.round((Math.random() - 0.5) * 3) : 0;
    const sy = this.shake ? Math.round((Math.random() - 0.5) * 3) : 0;
    ctx.translate(sx, HUD_HEIGHT + sy);
    ctx.fillStyle = '#fff';
    ctx.fillRect(-4, -4, ARENA_WIDTH + 8, ARENA_HEIGHT + 8);
    ctx.drawImage(this.guide, 0, 0);
    this.paint.flush();
    ctx.drawImage(this.paint.canvas, 0, 0);

    // Depth-sorted sprites (obstacles + skier).
    const s = r.skier;
    const items: Array<{ y: number; draw: () => void }> = r.arena.obstacles.map((o) => ({
      y: o.y,
      draw: () => drawSprite(ctx, propSprites![o.kind], o.x, o.y),
    }));
    for (const st of this.template.stations) {
      items.push({ y: st.y, draw: () => drawSprite(ctx, stationSprites![st.color], st.x, st.y) });
    }
    for (const y of r.yetis) {
      if (y.phase === 'walking') items.push({ y: y.y, draw: () => this.drawYeti(ctx, y) });
    }
    items.push({ y: s.y, draw: () => this.drawSkier(ctx) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();

    for (const y of r.yetis) if (y.phase === 'warning') this.drawYetiWarning(ctx, y.warnX, y.warnY);
    this.drawGate(ctx);
    ctx.fillStyle = '#a8b8d0';
    for (const p of this.particles) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    ctx.restore();

    this.drawHud(ctx);

    if (r.phase === 'playing' && r.gateOpen && this.frame % 40 < 30) {
      drawPanel(ctx, 130, HUD_HEIGHT + 26, 220, r.paintOn ? 26 : 16, '#20a838');
      drawTextAligned(ctx, 'GATE OPEN! Ski to the FINISH', 240, HUD_HEIGHT + 31, 'center', '#fff');
      if (r.paintOn) drawTextAligned(ctx, this.touchHints ? 'Tip: PAINT off on the way!' : 'Tip: paint off (E) on the way!', 240, HUD_HEIGHT + 41, 'center', '#f8d800');
    }
    if (r.phase === 'countdown') this.drawCountdown(ctx);
    else if (r.phase === 'playing' && r.elapsedSeconds < 0.6) {
      drawTextOutlined(ctx, 'GO!', SCREEN_WIDTH / 2, 150, 'center', '#20a838', '#000', 6);
    }
    if (this.ended && !this.showingResults) {
      const label = r.phase === 'finished' ? 'FINISHED!' : "TIME'S UP!";
      drawTextOutlined(ctx, label, SCREEN_WIDTH / 2, 150, 'center', r.phase === 'finished' ? '#f8d800' : '#e8202a', '#000', 4);
    }
    if (this.showingResults && !this.panelsElsewhere) this.drawResults(ctx);
    if (this.paused && !this.panelsElsewhere) {
      drawPanel(ctx, 170, 150, 140, 40);
      drawTextAligned(ctx, 'PAUSED', 240, 158, 'center', '#000', 2);
      drawTextAligned(ctx, this.touchHints ? 'Tap RESUME or QUIT' : 'P resume · Esc quit', 240, 176, 'center');
    }
  }

  private drawSkier(ctx: CanvasRenderingContext2D): void {
    const r = this.round;
    const s = r.skier;
    const sp = skierSprites!;
    // Brush preview ring when not laying paint, so players can aim.
    if (!r.paintOn || s.mode === 'air') this.drawBrushRing(ctx, s.x, s.y, r.brushRadius, brushSwatch(r.color).base);
    if (s.mode === 'crashed') {
      drawSprite(ctx, sp.crash, s.x, s.y);
      return;
    }
    if (s.graceTicks > 0 && Math.floor(this.frame / 4) % 2 === 0) return; // blink
    let lift = 0;
    if (s.mode === 'air') {
      const total = Math.round(r.config.ski.jumpTime * TICK_RATE);
      const t = 1 - s.modeTicks / total;
      lift = Math.round(Math.sin(t * Math.PI) * 10);
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(Math.round(s.x) - 5, Math.round(s.y) + 1, 10, 2);
      ctx.fillRect(Math.round(s.x) - 3, Math.round(s.y), 6, 4);
    }
    drawSprite(ctx, sp.dirs[facing8(s.heading)], s.x, s.y - lift);
  }

  private drawYeti(ctx: CanvasRenderingContext2D, y: Yeti): void {
    const ys = yetiSprites!;
    const left = y.dx < 0;
    let sprite;
    if (this.roarFrames > 0) sprite = left ? ys.roarLeft : ys.roarRight;
    else sprite = (left ? ys.left : ys.right)[Math.floor(this.frame / 10) % 2];
    drawSprite(ctx, sprite, y.x, y.y);
    if (this.roarFrames > 0) {
      drawPanel(ctx, Math.round(y.x) - 22, Math.round(y.y) - 42, 44, 14);
      drawTextAligned(ctx, 'ROAR!', Math.round(y.x), Math.round(y.y) - 38, 'center', '#e8202a');
    }
  }

  /** Finish gate: two slalom flags and a banner. Red = closed, green and waving = open. */
  private drawGate(ctx: CanvasRenderingContext2D): void {
    const r = this.round;
    const { x, y } = r.finish;
    const open = r.gateOpen || r.qualified;
    // Grey: paint more first · Red: finishes unranked · Green: 90%+, ranked.
    const armed = r.score().accuracy >= MIN_FINISH_ACCURACY || r.phase === 'finished';
    const flag = open ? '#20a838' : armed ? '#e8202a' : '#a0a0a0';
    const wave = open && Math.floor(this.frame / 8) % 2 ? 1 : 0;
    for (const side of [-1, 1]) {
      const px = Math.round(x + side * 20);
      ctx.fillStyle = '#000';
      ctx.fillRect(px, y - 8, 1, 16);
      ctx.fillStyle = '#000';
      // Flags point outward so the FINISH label sits clear between the poles.
      ctx.fillRect(px + (side < 0 ? -7 : 1), y - 8 + wave, 7, 6);
      ctx.fillStyle = flag;
      ctx.fillRect(px + (side < 0 ? -6 : 2), y - 7 + wave, 5, 4);
    }
    // Banner and finish line.
    if (open) {
      for (let i = -18; i < 19; i += 2) {
        ctx.fillStyle = (i / 2 + Math.floor(this.frame / 10)) % 2 ? '#000' : '#fff';
        ctx.fillRect(Math.round(x + i), y + 6, 2, 2);
      }
    } else {
      ctx.fillStyle = '#c0c0c0';
      for (let i = -18; i < 19; i += 4) ctx.fillRect(Math.round(x + i), y + 7, 2, 1);
    }
    drawTextAligned(ctx, 'FINISH', x, y - 6, 'center', open ? '#20a838' : armed ? '#000' : '#a0a0a0');
    if (this.tooEarlyFrames > 0 && r.phase === 'playing') {
      drawPanel(ctx, x - 70, y + 12, 140, 24, '#f8d800');
      drawTextAligned(ctx, 'Paint more first!', x, y + 15, 'center', '#000');
      drawTextAligned(ctx, `${Math.round(MIN_FINISH_ACCURACY * 100)}% needed to finish`, x, y + 25, 'center', '#404040');
    }
  }

  private drawYetiWarning(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    if (Math.floor(this.frame / 8) % 2) return;
    const bx = Math.round(Math.min(ARENA_WIDTH - 44, Math.max(4, x - 20)));
    const by = Math.round(Math.min(ARENA_HEIGHT - 18, Math.max(4, y - 7)));
    drawPanel(ctx, bx, by, 40, 14, '#f8d800');
    drawTextAligned(ctx, 'YETI!', bx + 20, by + 4, 'center', '#000');
  }

  private drawBrushRing(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string): void {
    ctx.fillStyle = color;
    const n = 16;
    for (let i = 0; i < n; i += 2) {
      const a = (i / n) * Math.PI * 2 + this.frame * 0.05;
      ctx.fillRect(Math.round(x + Math.cos(a) * radius), Math.round(y + Math.sin(a) * radius), 1, 1);
    }
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const r = this.round;
    const sc = r.score();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SCREEN_WIDTH, HUD_HEIGHT);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, HUD_HEIGHT - 2, SCREEN_WIDTH, 2);

    // Timer: elapsed (big) and remaining.
    const elapsed = r.phase === 'finished' && r.finishTick !== null ? r.finishTick / TICK_RATE : r.elapsedSeconds;
    drawText(ctx, 'TIME', 4, 3);
    drawText(ctx, formatTime(elapsed), 30, 3, '#000');
    const low = r.remainingSeconds <= 10 && r.phase === 'playing';
    drawText(ctx, `left ${formatTime(r.remainingSeconds)}`, 4, 13, low && this.frame % 30 < 15 ? '#e8202a' : '#606060');

    // Accuracy meter with threshold marker.
    const thr = r.config.threshold;
    drawText(ctx, 'ACCURACY', 96, 3);
    const pct = `${Math.floor(sc.accuracy * 100)}%`;
    drawTextAligned(ctx, pct, 238, 3, 'right', sc.accuracy >= thr ? '#20a838' : '#000');
    drawBar(ctx, 96, 13, 142, 6, sc.accuracy, brushSwatch(r.color).base, thr);

    // Paint state.
    const sw = brushSwatch(r.color);
    ctx.fillStyle = '#000';
    ctx.fillRect(252, 4, 16, 16);
    ctx.fillStyle = r.paintOn ? sw.base : '#fff';
    ctx.fillRect(254, 6, 12, 12);
    if (!r.paintOn) {
      ctx.fillStyle = sw.base;
      for (let i = 0; i < 12; i++) ctx.fillRect(254 + i, 6 + i, 1, 1);
    }
    drawText(ctx, sw.label, 272, 3);
    drawText(ctx, r.paintOn ? 'PAINT ON' : 'PAINT OFF', 272, 13, r.paintOn ? '#000' : '#e8202a');

    // Picture name + best.
    drawTextAligned(ctx, this.template.name, SCREEN_WIDTH - 4, 3, 'right');
    const best = this.best?.time !== undefined ? `best ${formatTime(this.best.time)}` : 'no best yet';
    drawTextAligned(ctx, best, SCREEN_WIDTH - 4, 13, 'right', '#606060');
  }

  private drawCountdown(ctx: CanvasRenderingContext2D): void {
    const n = this.round.countdownNumber;
    drawPanel(ctx, 80, 60, 320, 62);
    drawTextAligned(ctx, `Paint the ${this.template.name}!`, 240, 70, 'center', '#000', 2);
    drawTextAligned(ctx, `Ski through FINISH to end. ${Math.round(this.round.config.threshold * 100)}%+ gets ranked`, 240, 92, 'center', '#404040');
    drawTextAligned(ctx, this.touchHints ? 'Paint starts OFF: tap PAINT to paint' : 'Paint starts OFF: press E to paint · Space jump', 240, 104, 'center', '#3858e8');
    drawTextOutlined(ctx, String(n), 240, 140, 'center', '#e8202a', '#000', 6);
  }

  private drawResults(ctx: CanvasRenderingContext2D): void {
    const r = this.round;
    const sc = r.score();
    const x = 70;
    const y = 40;
    const w = 340;
    const h = 276;
    drawPanel(ctx, x, y, w, h);
    const finished = r.phase === 'finished';
    const title = r.qualified ? 'Masterpiece!' : finished ? 'Finished!' : "Time's up!";
    drawTextAligned(ctx, title, 240, y + 10, 'center', r.qualified ? '#3858e8' : finished ? '#f88010' : '#e8202a', 3);

    // Mini gallery: target vs. painting.
    const ty = y + 44;
    const tw = this.targetThumb.width;
    const th = this.targetThumb.height;
    const lx = 240 - tw - 12;
    const rx = 240 + 12;
    for (const [bx, label] of [[lx, 'Target'], [rx, 'Your painting']] as const) {
      ctx.fillStyle = '#000';
      ctx.fillRect(bx - 2, ty - 2, tw + 4, th + 4);
      ctx.fillStyle = '#fff';
      ctx.fillRect(bx, ty, tw, th);
      drawTextAligned(ctx, label, bx + tw / 2, ty + th + 5, 'center');
    }
    ctx.drawImage(this.targetThumb, lx, ty);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.paint.canvas, rx, ty, tw, th);

    const ly = ty + th + 20;
    const timeStr = finished && r.finishTick !== null ? formatTime(r.finishTick / TICK_RATE) : '--';
    const rows: Array<[string, string]> = [
      ['Time', timeStr + (finished && !r.qualified ? ' (under 90%)' : '')],
      ['Accuracy', `${((r.finishAccuracy ?? sc.accuracy) * 100).toFixed(1)}%`],
      ['Picture covered', `${(sc.coverage * 100).toFixed(1)}%`],
      ['Stray paint', `${sc.stray} cells`],
      ['Yeti wipeouts', String(r.yetiHits)],
      ['Best time', this.best?.time !== undefined ? formatTime(this.best.time) : '--'],
    ];
    rows.forEach(([k, v], i) => {
      drawText(ctx, k, x + 40, ly + i * 11);
      drawTextAligned(ctx, v, x + w - 40, ly + i * 11, 'right');
    });
    if (this.newRecord) {
      const blink = this.frame % 40 < 28;
      if (blink) drawTextAligned(ctx, '* NEW PERSONAL RECORD! *', 240, ly + 70, 'center', '#f860c0');
    }
    if (this.submit.text) drawTextAligned(ctx, this.submit.text, 240, ly + 82, 'center', this.submit.color);
    drawTextAligned(ctx, this.touchHints ? 'Tap SKI AGAIN or MENU' : 'Enter/R ski again · Esc menu', 240, y + h - 14, 'center', '#404040');
  }
}
