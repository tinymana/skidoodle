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
}

