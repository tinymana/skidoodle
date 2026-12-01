/**
 * Arcade-style sign-in: 3 initials + 6-digit PIN. New initials are claimed on
 * first use; after that the PIN is required. Type letters and digits directly,
 * Backspace to fix, Enter to go, Esc to play as a guest (runs aren't ranked).
 */
import { drawTextAligned } from '../render/font';
import { drawPanel } from '../render/ui';
import { leaderboard } from '../net';
import { LeaderboardError, type Profile, saveProfile } from '../net/leaderboard';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './constants';
import { button } from '../ui/buttons';
import type { Layout } from '../ui/layout';

type Status = { kind: 'idle' | 'busy' | 'error' | 'ok'; text: string };

export class ProfileScene {
  private frame = 0;
  initials = '';
  pin = '';
  status: Status = { kind: 'idle', text: '' };
  /** Set once sign-in succeeds; main switches to the menu. */
  done: Profile | null = null;

  tick(): void {
    this.frame++;
  }

  key(code: string, keyChar: string): void {
    if (this.status.kind === 'busy' || this.done) return;
    if (code === 'Backspace') {
      if (this.pin) this.pin = this.pin.slice(0, -1);
      else this.initials = this.initials.slice(0, -1);
      this.status = { kind: 'idle', text: '' };
      return;
    }
    if (code === 'Enter' || code === 'NumpadEnter') {
      void this.submit();
      return;
    }
    const ch = keyChar.length === 1 ? keyChar.toUpperCase() : '';
    if (this.initials.length < 3) {
      if (/^[A-Z]$/.test(ch)) this.initials += ch;
    } else if (this.pin.length < 6 && /^[0-9]$/.test(ch)) {
      this.pin += ch;
    }
  }

  async submit(): Promise<void> {
    if (this.initials.length < 3) return void (this.status = { kind: 'error', text: 'Type 3 letters for your initials' });
    if (this.pin.length < 6) return void (this.status = { kind: 'error', text: 'Type a 6-digit PIN' });
    this.status = { kind: 'busy', text: 'Checking...' };
    try {
      const r = await leaderboard().login(this.initials, this.pin);
      const profile = { initials: this.initials, pin: this.pin };
      saveProfile(profile);
      this.status = {
        kind: 'ok',
        text: r.status === 'created' ? `Welcome, ${this.initials}! Remember your PIN.` : `Welcome back, ${this.initials}!`,
      };
      setTimeout(() => (this.done = profile), r.status === 'created' ? 1600 : 700);
    } catch (e) {
      const code = e instanceof LeaderboardError ? e.code : 'network';
      const text =
        code === 'wrong_pin' ? `Wrong PIN for ${this.initials} (taken?)`
        : code === 'locked' ? 'Too many tries. Wait 10 minutes.'
        : code === 'invalid' ? 'Initials: 3 letters. PIN: 6 digits.'
        : 'Leaderboard unreachable. Try again or Esc.';
      this.pin = '';
      this.status = { kind: 'error', text };
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    drawTextAligned(ctx, "Who's skiing?", 240, 30, 'center', '#3020b0', 3);
    drawPanel(ctx, 90, 70, 300, 230);

    drawTextAligned(ctx, 'YOUR INITIALS', 240, 86, 'center', '#606060');
    for (let i = 0; i < 3; i++) this.box(ctx, 186 + i * 38, 100, 30, 34, this.initials[i] ?? '', 3, this.initials.length === i);

    drawTextAligned(ctx, '6-DIGIT PIN', 240, 150, 'center', '#606060');
    const pinActive = this.initials.length === 3;
    for (let i = 0; i < 6; i++) {
      const ch = this.pin[i] ? (i === this.pin.length - 1 && this.frame % 60 < 40 ? this.pin[i] : '*') : '';
      this.box(ctx, 136 + i * 36, 164, 28, 30, ch, 2, pinActive && this.pin.length === i);
    }

    const col = { idle: '#404040', busy: '#3858e8', error: '#e8202a', ok: '#20a838' }[this.status.kind];
    const msg = this.status.text || 'New initials are yours. Same PIN next time!';
    drawTextAligned(ctx, msg, 240, 212, 'center', this.status.text ? col : '#808080');

    drawTextAligned(ctx, 'Type letters, then digits', 240, 236, 'center', '#000');
    drawTextAligned(ctx, 'Enter: go · Backspace: fix', 240, 250, 'center', '#000');
    drawTextAligned(ctx, 'Esc: play as guest (not ranked)', 240, 264, 'center', '#808080');
    drawTextAligned(ctx, leaderboard().online ? 'Leaderboard: ONLINE' : 'Leaderboard: this device only', 240, 284, 'center', leaderboard().online ? '#20a838' : '#a0a0a0');
  }

  private box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ch: string, scale: number, active: boolean): void {
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = active ? '#c0c4f8' : '#fff';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    if (ch) drawTextAligned(ctx, ch, x + w / 2 + 1, y + (h - 7 * scale) / 2, 'center', '#000', scale);
    else if (active && this.frame % 40 < 24) {
      ctx.fillStyle = '#000';
      ctx.fillRect(x + 6, y + h - 7, w - 12, 2);
    }
  }

  /** On-screen keypad input (phones). */
  tapKey(k: string): void {
    if (k === 'DEL') this.key('Backspace', '');
    else if (k === 'GO') this.key('Enter', '');
    else this.key('', k);
  }

  /** Phone layout: big boxes and an on-screen keypad (letters, then digits). */
  renderTouch(ctx: CanvasRenderingContext2D, L: Layout, onGuest: () => void): void {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, L.vw, L.vh);
    const portrait = L.mode === 'portrait';
    const leftW = portrait ? L.vw : Math.floor(L.vw * 0.45);
    const cx = Math.round(leftW / 2);
    let y = portrait ? 40 : 14;
    drawTextAligned(ctx, "Who's skiing?", cx, y, 'center', '#3020b0', 3);
    y += portrait ? 50 : 34;
    drawTextAligned(ctx, 'YOUR INITIALS', cx, y, 'center', '#606060', portrait ? 2 : 1);
    y += portrait ? 22 : 12;
    const ib = portrait ? 56 : 40;
    for (let i = 0; i < 3; i++) this.box(ctx, cx - (ib * 3 + 16) / 2 + i * (ib + 8), y, ib, ib, this.initials[i] ?? '', portrait ? 4 : 3, this.initials.length === i);
    y += ib + (portrait ? 24 : 12);
    drawTextAligned(ctx, '6-DIGIT PIN', cx, y, 'center', '#606060', portrait ? 2 : 1);
    y += portrait ? 22 : 12;
    const pb = portrait ? 50 : 34;
    const pinActive = this.initials.length === 3;
    for (let i = 0; i < 6; i++) {
      const ch = this.pin[i] ? (i === this.pin.length - 1 && this.frame % 60 < 40 ? this.pin[i] : '*') : '';
      this.box(ctx, cx - (pb * 6 + 30) / 2 + i * (pb + 6), y, pb, pb, ch, portrait ? 3 : 2, pinActive && this.pin.length === i);
    }
    y += pb + (portrait ? 20 : 10);
    const col = { idle: '#404040', busy: '#3858e8', error: '#e8202a', ok: '#20a838' }[this.status.kind];
    const ss = portrait && (this.status.text || 'x').length <= 36 ? 2 : 1;
    drawTextAligned(ctx, this.status.text || 'New initials are yours to keep!', cx, y, 'center', this.status.text ? col : '#808080', ss);
    y += ss * 8 + 8;
    drawTextAligned(ctx, leaderboard().online ? 'Leaderboard: ONLINE' : 'Leaderboard: this device only', cx, y, 'center', leaderboard().online ? '#20a838' : '#a0a0a0');

    // Keypad.
    const kx = portrait ? 8 : leftW + 8;
    const kw = portrait ? L.vw - 16 : L.vw - leftW - 16;
    const letters = this.initials.length < 3;
    const keys = letters ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('') : '123456789'.split('').concat(['0']);
    const cols = letters ? 7 : 3;
    const rowsN = Math.ceil((keys.length + 2) / cols);
    const bottom = L.vh - (portrait ? 70 : 50);
    const top = portrait ? Math.max(y + 24, bottom - rowsN * 66) : 14;
    const gap = 6;
    const kh = Math.min(portrait ? 60 : 56, Math.floor((bottom - top - gap * (rowsN - 1)) / rowsN));
    const kwEach = Math.floor((kw - gap * (cols - 1)) / cols);
    const all = [...keys, 'DEL', 'GO'];
    all.forEach((k, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const isAction = k === 'DEL' || k === 'GO';
      button(ctx, { x: kx + c * (kwEach + gap), y: top + r * (kh + gap), w: kwEach, h: kh }, k, () => this.tapKey(k), {
        scale: isAction ? 2 : 3,
        fill: k === 'GO' ? '#c0c4f8' : '#fff',
      });
    });
    const gy = L.vh - (portrait ? 60 : 42);
    button(ctx, { x: kx, y: gy, w: kw, h: portrait ? 50 : 36 }, 'PLAY AS GUEST (NOT RANKED)', onGuest, { scale: 2, color: '#606060' });
  }
}
