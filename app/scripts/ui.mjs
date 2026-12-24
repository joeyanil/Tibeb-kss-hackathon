// A tiny terminal toolkit (no dependencies): colours, bars, boxes and a live task list.
const out = process.stdout;
export const isTTY = !!out.isTTY && process.env.TERM !== 'dumb' && !process.env.CI;
const noColor = !!process.env.NO_COLOR || (!isTTY && !process.env.FORCE_COLOR);
const trueColor = /truecolor|24bit/i.test(process.env.COLORTERM || '') || !!process.env.WT_SESSION;
const sgr = (code, s) => (noColor ? s : `\x1b[${code}m${s}\x1b[0m`);
export const c = {
  bold: s => sgr('1', s), dim: s => sgr('2', s), red: s => sgr('31', s), green: s => sgr('32', s),
  yellow: s => sgr('33', s), blue: s => sgr('34', s), cyan: s => sgr('36', s), gray: s => sgr('90', s), under: s => sgr('4', s),
};
export const strip = s => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
export const vlen = s => [...strip(s)].length;
export const pad = (s, n) => s + ' '.repeat(Math.max(0, n - vlen(s)));
export const clip = (s, n) => (s.length > n ? s.slice(0, Math.max(0, n - 1)) + '…' : s);
// Cut a line to n visible characters (keeps colour codes intact), adding an ellipsis
export function fit(s, n) {
  if (vlen(s) <= n) return s;
  let o = '', vis = 0, i = 0; const re = /\x1b\[[0-9;?]*[A-Za-z]/y;
  while (i < s.length && vis < n - 1) {
    re.lastIndex = i; const m = re.exec(s);
    if (m) { o += m[0]; i += m[0].length; continue; }
    const cp = String.fromCodePoint(s.codePointAt(i)); o += cp; i += cp.length; vis++;
  }
  return o + '…' + (s.includes('\x1b') ? '\x1b[0m' : '');
}
export const cols = () => Math.max(60, Math.min(out.columns || 80, 100));

// brand gradient: sky blue -> violet
export function gradient(text) {
  if (noColor) return text;
  const a = [56, 189, 248], b = [139, 92, 246], chars = [...text], n = Math.max(1, chars.length - 1);
  return chars.map((ch, i) => {
    if (ch === ' ') return ch;
    if (!trueColor) return sgr(i / n < 0.5 ? '36' : '35', ch);
    const [r, g, bl] = a.map((v, k) => Math.round(v + (b[k] - v) * (i / n)));
    return `\x1b[38;2;${r};${g};${bl}m${ch}\x1b[0m`;
  }).join('');
}

export const LOGO = [
  '╔╦╗╦╔╗ ╔═╗╔╗   ╦╔═╔═╗╔═╗',
  ' ║ ║╠╩╗║╣ ╠╩╗  ╠╩╗╚═╗╚═╗',
  ' ╩ ╩╚═╝╚═╝╚═╝  ╩ ╩╚═╝╚═╝',
];

export function bar(p, w = 26) {
  const f = Math.round(Math.max(0, Math.min(1, p)) * w);
  return c.cyan('█'.repeat(f)) + c.gray('░'.repeat(w - f)) + ' ' + String(Math.round(p * 100)).padStart(3) + '%';
}

const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
export const dur = ms => (ms < 1000 ? ms + 'ms' : (ms / 1000).toFixed(1) + 's');

// A checklist that updates in place: ○ waiting, spinner running, ✔ done, ✖ failed
export class Tasks {
  constructor(titles) { this.items = titles.map(title => ({ title, state: 'wait', note: '', p: null, t0: 0, ms: 0 })); this.tick = 0; }
  start(i, note = '') { Object.assign(this.items[i], { state: 'run', note, p: null, t0: Date.now() }); }
  set(i, o) { Object.assign(this.items[i], o); }
  done(i, note) { const it = this.items[i]; it.ms = Date.now() - it.t0; it.state = 'ok'; it.p = null; if (note !== undefined) it.note = note; }
  fail(i, note) { const it = this.items[i]; it.state = 'bad'; it.note = note; it.p = null; }
  lines(w) {
    this.tick++;
    return this.items.map(it => {
      const icon = it.state === 'ok' ? c.green('✔') : it.state === 'bad' ? c.red('✖') : it.state === 'run' ? c.cyan(SPIN[this.tick % SPIN.length]) : c.gray('○');
      const title = it.state === 'wait' ? c.gray(it.title) : it.state === 'run' ? c.bold(it.title) : it.title;
      const right = it.state === 'ok' ? c.gray((it.note ? it.note + '  ' : '') + dur(it.ms))
        : it.state === 'run' ? (it.p != null ? bar(it.p, 18) + ' ' + c.gray(clip(it.note, Math.max(10, w - 62))) : c.gray(clip(it.note, Math.max(10, w - 40))))
        : it.state === 'bad' ? c.red(clip(it.note, w - 40)) : '';
      return '  ' + icon + ' ' + pad(title, 32) + right;
    });
  }
}

// Rounded panels with optional titles; a section break is a line between groups.
export function panel(sections, w) {
  const inner = w - 4, top = (t) => '╭' + (t ? '─ ' + c.bold(t) + ' ' + '─'.repeat(Math.max(1, w - 5 - vlen(t))) : '─'.repeat(w - 2)) + '╮';
  const row = s => '│ ' + pad(s, inner) + ' │';
  const lines = [c.gray(top(sections[0].title))];
  sections.forEach((s, i) => {
    if (i > 0) lines.push(c.gray('├' + (s.title ? '─ ' : '─') + (s.title ? s.title + ' ' : '') + '─'.repeat(Math.max(1, w - (s.title ? 5 : 3) - (s.title ? vlen(s.title) : 0))) + '┤'));
    s.lines.forEach(l => lines.push(c.gray('│ ') + pad(fit(l, inner), inner) + c.gray(' │')));
  });
  lines.push(c.gray('╰' + '─'.repeat(w - 2) + '╯'));
  return lines.map(l => '  ' + l);
}

export const screen = {
  enter() { if (isTTY) out.write('\x1b[?1049h\x1b[?25l'); },
  leave() { if (isTTY) out.write('\x1b[?25h\x1b[?1049l'); },
  draw(lines) { const max = (out.columns || 80) - 1; out.write('\x1b[H' + lines.map(l => fit(l, max) + '\x1b[K').join('\n') + '\x1b[J'); },
};
