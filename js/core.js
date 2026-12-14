// Núcleo: motor, evaluación, clasificación, libro de aperturas, sonidos y tablero.
import { Chess } from '../lib/chess.js';
export { Chess };

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ================= Motor ================= */
export class Engine {
  constructor() { this.q = Promise.resolve(); this.ready = this.boot(); this.mpv = 0; }
  boot() {
    const tryOne = (url, ms) => new Promise((res, rej) => {
      let w;
      try { w = new Worker(url); } catch (e) { return rej(e); }
      const t = setTimeout(() => { w.terminate(); rej(new Error('timeout')); }, ms);
      w.onerror = e => { clearTimeout(t); w.terminate(); rej(e); };
      w.onmessage = e => { if (String(e.data).includes('uciok')) { clearTimeout(t); w.onerror = null; res(w); } };
      w.postMessage('uci');
    });
    return tryOne('engine/sf.js', 25000).catch(() => tryOne('engine/sf-asm.js', 60000)).then(w => {
      this.w = w; w.onmessage = e => this.h && this.h(String(e.data));
      w.postMessage('setoption name Hash value 32');
      w.postMessage('ucinewgame');
    });
  }
  // Devuelve {1:{cp,mate,pv}, 2:{...}} desde el punto de vista del bando que mueve.
  analyze(fen, { depth = 14, multipv = 2, movetime = 0 } = {}) {
    const job = this.q.then(() => this.ready).then(() => new Promise(res => {
      const lines = {};
      if (this.mpv !== multipv) { this.w.postMessage('setoption name MultiPV value ' + multipv); this.mpv = multipv; }
      this.h = l => {
        if (l.startsWith('info') && l.includes(' pv ') && l.includes('score')) {
          const k = +(l.match(/multipv (\d+)/) || [0, 1])[1];
          const m = l.match(/score (cp|mate) (-?\d+)/);
          lines[k] = { cp: m[1] === 'cp' ? +m[2] : null, mate: m[1] === 'mate' ? +m[2] : null, pv: l.split(' pv ')[1].trim().split(' ') };
        } else if (l.startsWith('bestmove')) { this.h = null; res(lines); }
      };
      this.w.postMessage('position fen ' + fen);
      this.w.postMessage(movetime ? 'go movetime ' + movetime : 'go depth ' + depth);
    }));
    this.q = job.catch(() => {});
    return job;
  }
  stop() { if (this.w) this.w.postMessage('stop'); }
}

/* ================= Evaluación ================= */
export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
export const wW = s => s.mate != null ? (s.mate > 0 ? 100 : s.mate < 0 ? 0 : 50) : winPct(s.cp);
export const forC = (s, c) => c === 'w' ? wW(s) : 100 - wW(s);
export const flipS = s => ({ cp: s.cp == null ? null : -s.cp, mate: s.mate == null ? null : -s.mate });
export const fmt = s => s.end ? (s.mate > 0 ? '1-0' : s.mate < 0 ? '0-1' : '½') : s.mate != null ? (s.mate > 0 ? '+M' + s.mate : '−M' + (-s.mate)) : (s.cp >= 0 ? '+' : '−') + (Math.abs(s.cp) / 100).toFixed(1);
export const accOf = loss => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

export function pvSan(fen, pv, n = 8) {
  const g = new Chess(fen); const out = [];
  for (const u of (pv || []).slice(0, n)) {
    try { out.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); } catch { break; }
  }
  return out;
}
export function material(fen) {
  let t = 0; for (const ch of fen.split(' ')[0]) { const l = ch.toLowerCase(); if (VAL[l] && l !== 'p') t += VAL[l]; } return t;
}

// Evalúa una posición y la deja en "puntos de vista de blancas".
export async function evalPos(engine, fen, depth) {
  const b = new Chess(fen);
  if (b.isCheckmate()) return { s: { cp: null, mate: b.turn() === 'w' ? -1 : 1, end: true }, n: 0 };
  if (b.isGameOver()) return { s: { cp: 0, mate: null, end: true }, n: 0 };
  const L = await engine.analyze(fen, { depth, multipv: 2 });
  const t = b.turn(), one = L[1] || { cp: 0, mate: null, pv: [] };
  const p = { s: t === 'w' ? strip(one) : strip(flipS(one)), pv: one.pv.slice(0, 12), n: b.moves().length };
  if (L[2]) p.s2 = t === 'w' ? strip(L[2]) : strip(flipS(L[2]));
  return p;
}
const strip = s => ({ cp: s.cp, mate: s.mate });

/* ================= Libro de aperturas ================= */
let BOOK = null;
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const epd = f => f.split(' ').slice(0, 4).join(' ');
export async function loadBook() {
  if (BOOK) return BOOK;
  try { BOOK = await (await fetch('data/book.json')).json(); } catch { BOOK = { names: [], pos: {} }; }
  return BOOK;
}
export function bookInfo(fen) {
  if (!BOOK) return null;
  const v = BOOK.pos[fnv(epd(fen))];
  if (v === undefined) return null;
  return { name: v >= 0 ? BOOK.names[v] : null };
}
const FAM = [
  ['Sicilian Defense', 'Defensa Siciliana'], ['French Defense', 'Defensa Francesa'], ['Caro-Kann Defense', 'Defensa Caro-Kann'],
  ['Ruy Lopez', 'Apertura Española'], ['Italian Game', 'Apertura Italiana'], ["Queen's Gambit Declined", 'Gambito de Dama Rehusado'],
  ["Queen's Gambit Accepted", 'Gambito de Dama Aceptado'], ["Queen's Gambit", 'Gambito de Dama'], ["King's Gambit", 'Gambito de Rey'],
  ["King's Indian Defense", 'Defensa India de Rey'], ["Queen's Indian Defense", 'Defensa India de Dama'], ['Nimzo-Indian Defense', 'Defensa Nimzoindia'],
  ['Scandinavian Defense', 'Defensa Escandinava'], ['Pirc Defense', 'Defensa Pirc'], ['Modern Defense', 'Defensa Moderna'],
  ['English Opening', 'Apertura Inglesa'], ['Scotch Game', 'Apertura Escocesa'], ['Petrov\'s Defense', 'Defensa Petrov'],
  ['Philidor Defense', 'Defensa Philidor'], ['Slav Defense', 'Defensa Eslava'], ['Dutch Defense', 'Defensa Holandesa'],
  ['Alekhine Defense', 'Defensa Alekhine'], ['Grünfeld Defense', 'Defensa Grünfeld'], ['Four Knights Game', 'Cuatro Caballos'],
  ['Three Knights Opening', 'Tres Caballos'], ['Vienna Game', 'Partida Vienesa'], ['London System', 'Sistema Londres'],
  ['Bishop\'s Opening', 'Apertura de Alfil'], ['Center Game', 'Partida del Centro'], ['Benoni Defense', 'Defensa Benoni'],
  ['Catalan Opening', 'Apertura Catalana'], ['Two Knights Defense', 'Defensa de los Dos Caballos'], ['Owen Defense', 'Defensa Owen'],
  ["King's Pawn Game", 'Peón de Rey'], ["Queen's Pawn Game", 'Peón de Dama'], ['Reti Opening', 'Apertura Réti'],
  ['Bird Opening', 'Apertura Bird'], ['Englund Gambit', 'Gambito Englund'], ['Elephant Gambit', 'Gambito Elefante'],
  ['Latvian Gambit', 'Gambito Letón'], ['Ponziani Opening', 'Apertura Ponziani'], ['Evans Gambit', 'Gambito Evans'],
  ['Danish Gambit', 'Gambito Danés'], ['Budapest Defense', 'Defensa Budapest'], ['Benko Gambit', 'Gambito Benko'],
  ['Trompowsky Attack', 'Ataque Trompowsky'], ['Colle System', 'Sistema Colle'], ['Nimzowitsch Defense', 'Defensa Nimzowitsch'],
  ['Zukertort Opening', 'Apertura Zukertort'], ['King\'s Knight Opening', 'Apertura del Caballo de Rey'], ['Queen\'s Knight Attack', 'Ataque del Caballo de Dama'], ['Nimzo-Larsen Attack', 'Ataque Nimzo-Larsen'], ['Indian Defense', 'Defensa India'], ['Horwitz Defense', 'Defensa Horwitz'], ['Mieses Opening', 'Apertura Mieses'], ['Van \'t Kruijs Opening', 'Apertura Van \'t Kruijs'], ['Kadas Opening', 'Apertura Kadas'], ['Rat Defense', 'Defensa Rata'], ['St. George Defense', 'Defensa San Jorge'], ['Semi-Slav Defense', 'Defensa Semieslava'], ['Tarrasch Defense', 'Defensa Tarrasch'], ['Old Indian Defense', 'Defensa India Antigua'], ['Polish Opening', 'Apertura Polaca'], ['Hungarian Opening', 'Apertura Húngara']
];
export function openingEs(label) {
  if (!label) return '';
  let s = label.replace(/^[A-E]\d\d /, '');
  for (const [en, es] of FAM) if (s.startsWith(en)) { s = es + s.slice(en.length); break; }
  return s.replace(': ', ': ').replace(/ Variation/g, '').replace(/ Attack/g, ' (ataque)');
}

/* ================= Clasificación ================= */
export const CLS = {
  brilliant:  { n: 'Brillante', s: '!!', c: 'var(--brilliant)' },
  great:      { n: 'Genial', s: '!', c: 'var(--great)' },
  best:       { n: 'La mejor', s: '★', c: 'var(--best)' },
  excellent:  { n: 'Excelente', s: '✓', c: 'var(--excellent)' },
  good:       { n: 'Buena', s: '✓', c: 'var(--good)' },
  book:       { n: 'Libro', s: 'L', c: 'var(--book)' },
  forced:     { n: 'Forzada', s: '□', c: 'var(--forced)' },
  inaccuracy: { n: 'Imprecisión', s: '?!', c: 'var(--inaccuracy)' },
  mistake:    { n: 'Error', s: '?', c: 'var(--mistake)' },
  miss:       { n: 'Oportunidad perdida', s: '✕', c: 'var(--miss)' },
  blunder:    { n: 'Garrafal', s: '??', c: 'var(--blunder)' }
};
export const ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];

// m: jugada verbose de chess.js; before/after: posiciones evaluadas; prevLoss: pérdida de la jugada anterior del rival; inBook
export function classify(m, i, before, after, prevLoss, inBook) {
  const c = m.color;
  const wB = forC(before.s, c), wA = forC(after.s, c);
  const uci = m.from + m.to + (m.promotion || '');
  const best = before.pv && before.pv[0];
  const isBest = uci === best;
  const loss = isBest ? 0 : Math.max(0, wB - wA);
  const gap = before.s2 ? wB - forC(before.s2, c) : 0;
  let sac = false;
  const a = new Chess(m.after), opp = c === 'w' ? 'b' : 'w';
  const pc = a.get(m.to); const mv = pc ? VAL[pc.type] : 0; const cap = m.captured ? VAL[m.captured] : 0;
  if (mv >= 3) {
    const att = a.attackers(m.to, opp);
    if (att.length) {
      const def = a.attackers(m.to, c);
      const minA = Math.min(...att.map(s => VAL[a.get(s).type] || 99));
      if (mv - cap >= 2 && (!def.length || minA < mv)) sac = true;
    }
  }
  let k;
  if (before.n === 1) k = 'forced';
  else if (inBook && loss < 5) k = 'book';
  else if (sac && loss < 2 && wA >= 50 && (wB < 97 || (isBest && before.s.mate != null))) k = 'brilliant';
  else if (isBest && gap >= 15 && wB < 97 && wA >= 40) k = 'great';
  else if (isBest || loss < 0.4) k = 'best';
  else if (prevLoss >= 10 && loss >= 8 && !(loss >= 20 && wA < 30)) k = 'miss';
  else if (loss < 2) k = 'excellent';
  else if (loss < 5) k = 'good';
  else if (loss < 10) k = 'inaccuracy';
  else if (loss < 20) k = 'mistake';
  else k = 'blunder';
  const x = { i, m, c, wB, wA, loss, uci, best, isBest, k, acc: accOf(loss) };
  x.phase = i < 20 ? 'apertura' : material(m.before) <= 26 ? 'final' : 'medio juego';
  x.why = reasons(x, before, after);
  return x;
}

function reasons(x, before, after) {
  const r = {};
  const bestLine = before.pv ? pvSan(x.m.before, before.pv) : [];
  r.bestSan = bestLine[0] && bestLine[0].san;
  r.bestLine = bestLine.map(m => m.san);
  const reply = after.pv ? pvSan(x.m.after, after.pv) : [];
  r.reply = reply.map(m => m.san);
  const me = x.c, good = ['best', 'great', 'brilliant', 'book', 'forced'].includes(x.k);
  if (before.s.mate != null && (me === 'w' ? before.s.mate > 0 : before.s.mate < 0) && !good) r.missedMate = Math.abs(before.s.mate);
  if (after.s.mate != null && !after.s.end && (me === 'w' ? after.s.mate < 0 : after.s.mate > 0)
      && !(before.s.mate != null && (me === 'w' ? before.s.mate < 0 : before.s.mate > 0))) r.allowsMate = Math.abs(after.s.mate);
  if (reply[0] && reply[0].captured && VAL[reply[0].captured] >= 3) r.loses = { san: reply[0].san, captured: reply[0].captured };
  if (bestLine[0] && bestLine[0].captured && VAL[bestLine[0].captured] >= 3 && bestLine[0].to !== x.m.to) r.couldWin = { san: bestLine[0].san, captured: bestLine[0].captured };
  return r;
}

export function summary(moves, c) {
  const all = moves.filter(m => m.c === c);
  const ms = all.filter(m => m.k !== 'forced' && m.k !== 'book');
  const cnt = Object.fromEntries(ORDER.map(k => [k, 0]));
  all.forEach(m => { if (cnt[m.k] != null) cnt[m.k]++; });
  const phase = { apertura: [], 'medio juego': [], final: [] };
  ms.forEach(m => phase[m.phase].push(m.acc));
  const pAcc = Object.fromEntries(Object.entries(phase).map(([k, v]) => [k, v.length ? v.reduce((s, x) => s + x, 0) / v.length : null]));
  const tags = { hang: 0, mate: 0, missMate: 0, missCap: 0 };
  ms.forEach(m => { if (!['inaccuracy', 'mistake', 'miss', 'blunder'].includes(m.k)) return; if (m.why.loses) tags.hang++; if (m.why.allowsMate) tags.mate++; if (m.why.missedMate) tags.missMate++; if (m.why.couldWin) tags.missCap++; });
  if (!ms.length) return { acc: 100, cnt, pAcc, tags };
  const a = ms.map(m => Math.max(m.acc, 1));
  const mean = a.reduce((s, v) => s + v, 0) / a.length;
  const harm = a.length / a.reduce((s, v) => s + 1 / v, 0);
  return { acc: (mean + harm) / 2, cnt, pAcc, tags };
}

// Estimación aproximada de nivel a partir de la precisión (orientativa).
export const estRating = acc => Math.round(Math.max(200, Math.min(2800, 200 + Math.pow(Math.max(0, acc - 40) / 60, 1.6) * 2600)) / 50) * 50;

/* ================= Sonidos (sintetizados) ================= */
let AC = null;
export const sound = { on: true };
function ctx() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { AC = null; } } if (AC && AC.state === 'suspended') AC.resume().catch(() => {}); return AC; }
function knock(t0, { f = 180, vol = .5, dur = .09, bright = 2400 } = {}) {
  const a = ctx(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6);
  const src = a.createBufferSource(); src.buffer = buf;
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = bright; bp.Q.value = .9;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(bp).connect(g).connect(a.destination); src.start(t0);
  const o = a.createOscillator(), og = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * .6, t0 + dur);
  og.gain.setValueAtTime(vol * .9, t0); og.gain.exponentialRampToValueAtTime(.001, t0 + dur * 1.4);
  o.connect(og).connect(a.destination); o.start(t0); o.stop(t0 + dur * 1.5);
}
function tone(t0, f, dur, vol = .18, type = 'sine') {
  const a = ctx(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + .02);
}
export function play(kind) {
  if (!sound.on) return; const a = ctx(); if (!a) return; const t = a.currentTime + .01;
  switch (kind) {
    case 'move': knock(t, { f: 190, vol: .55, bright: 2000 }); break;
    case 'capture': knock(t, { f: 150, vol: .8, dur: .07, bright: 3200 }); knock(t + .055, { f: 120, vol: .6, dur: .08, bright: 1500 }); break;
    case 'castle': knock(t, { f: 200, vol: .55, bright: 2100 }); knock(t + .13, { f: 170, vol: .55, bright: 1800 }); break;
    case 'check': knock(t, { f: 190, vol: .55 }); tone(t + .02, 880, .22, .12, 'triangle'); break;
    case 'promote': knock(t, { f: 190, vol: .5 }); tone(t + .03, 660, .15, .12); tone(t + .12, 990, .25, .12); break;
    case 'start': tone(t, 523, .25, .12); tone(t + .12, 784, .35, .12); break;
    case 'end': tone(t, 784, .3, .13); tone(t + .15, 659, .3, .13); tone(t + .3, 523, .5, .13); break;
    case 'illegal': tone(t, 140, .18, .15, 'square'); break;
  }
}
export function moveSound(m) {
  if (!m) return;
  if (m.san.includes('#')) { play(m.captured ? 'capture' : 'move'); setTimeout(() => play('end'), 160); return; }
  if (m.san.includes('+')) return play('check');
  if (m.san.startsWith('O-O')) return play('castle');
  if (m.promotion) return play('promote');
  if (m.captured) return play('capture');
  play('move');
}

/* ================= Tablero ================= */
export const THEMES = {
  pizarra: ['#e6e0cf', '#5d7a8c'], madera: ['#ecd3a6', '#a8764a'], verde: ['#eeeed2', '#6f9a55'], marmol: ['#e9e9ee', '#8e93a6'], noche: ['#9fa8b8', '#3e4759']
};
export class Board {
  constructor(svg, { onMove } = {}) {
    this.svg = svg; this.flip = false; this.onMove = onMove; this.interactive = false; this.sel = null; this.fen = new Chess().fen();
    this.arrows = []; this.last = null; this.badge = null; this.hint = null; this.color = 'w';
    svg.addEventListener('pointerdown', e => this.down(e));
    svg.addEventListener('pointermove', e => this.moveDrag(e));
    svg.addEventListener('pointerup', e => this.up(e));
    svg.addEventListener('pointercancel', () => { this.drag = null; this.draw(); });
  }
  xy(sq) { const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1; return [(this.flip ? 7 - f : f) * 40, (this.flip ? r : 7 - r) * 40]; }
  sqAt(e) {
    const r = this.svg.getBoundingClientRect(); const x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    const f = this.flip ? 7 - x : x, rk = this.flip ? y : 7 - y; return String.fromCharCode(97 + f) + (rk + 1);
  }
  set(fen, { last = null, arrows = [], badge = null, animate = null } = {}) {
    const prev = this.fen; this.fen = fen; this.last = last; this.arrows = arrows; this.badge = badge; this.sel = null;
    this.draw();
    if (animate && prev) this.animate(animate);
  }
  animate(m) {
    const el = this.svg.querySelector(`use[data-sq="${m.to}"]`); if (!el) return;
    const [x0, y0] = this.xy(m.from), [x1, y1] = this.xy(m.to); const t0 = performance.now(), D = 140;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const step = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
      el.setAttribute('x', x0 + (x1 - x0) * e); el.setAttribute('y', y0 + (y1 - y0) * e); if (k < 1) requestAnimationFrame(step); };
    el.setAttribute('x', x0); el.setAttribute('y', y0); requestAnimationFrame(step);
  }
  pieces() {
    const out = []; this.fen.split(' ')[0].split('/').forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) { f += +ch; continue; }
      out.push({ sq: String.fromCharCode(97 + f) + (8 - ri), code: (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toLowerCase() }); f++; } });
    return out;
  }
  draw() {
    let o = '';
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const sq = String.fromCharCode(97 + f) + (r + 1); const [x, y] = this.xy(sq);
      o += `<rect x="${x}" y="${y}" width="40" height="40" fill="${(f + r) % 2 ? 'var(--lt)' : 'var(--dk)'}"/>`;
    }
    if (this.last) for (const sq of [this.last.from, this.last.to]) { const [x, y] = this.xy(sq); o += `<rect x="${x}" y="${y}" width="40" height="40" fill="${this.badge ? this.badge.c : 'var(--hl)'}" opacity=".45"/>`; }
    const g = new Chess(this.fen);
    if (g.inCheck()) { const k = g.findPiece({ type: 'k', color: g.turn() })[0]; if (k) { const [x, y] = this.xy(k); o += `<rect x="${x}" y="${y}" width="40" height="40" fill="#e0402f" opacity=".55"/>`; } }
    if (this.sel) { const [x, y] = this.xy(this.sel); o += `<rect x="${x}" y="${y}" width="40" height="40" fill="var(--hl)" opacity=".6"/>`; }
    for (let i = 0; i < 8; i++) {
      const f = this.flip ? 7 - i : i, r = this.flip ? i + 1 : 8 - i;
      o += `<text x="${i * 40 + 37}" y="317" font-size="7" font-weight="700" text-anchor="end" fill="${i % 2 ? 'var(--dk)' : 'var(--lt)'}">${'abcdefgh'[f]}</text>`;
      o += `<text x="2" y="${i * 40 + 9}" font-size="7" font-weight="700" fill="${i % 2 ? 'var(--lt)' : 'var(--dk)'}">${r}</text>`;
    }
    for (const p of this.pieces()) { if (this.drag && this.drag.from === p.sq && this.drag.moved) continue; const [x, y] = this.xy(p.sq); o += `<use href="#${p.code}" data-sq="${p.sq}" x="${x}" y="${y}"/>`; }
    if (this.sel) for (const m of g.moves({ square: this.sel, verbose: true })) {
      const [x, y] = this.xy(m.to);
      o += m.captured ? `<circle cx="${x + 20}" cy="${y + 20}" r="17" fill="none" stroke="#0005" stroke-width="3.5"/>` : `<circle cx="${x + 20}" cy="${y + 20}" r="6" fill="#0004"/>`;
    }
    for (const a of this.arrows) o += this.arrow(a.from, a.to, a.c);
    if (this.badge && this.last) { const [x, y] = this.xy(this.last.to); o += `<circle cx="${x + 35}" cy="${y + 5}" r="8" fill="${this.badge.c}" stroke="#fff" stroke-width="1.2"/><text x="${x + 35}" y="${y + 8}" font-size="8" font-weight="700" text-anchor="middle" fill="#fff">${this.badge.s}</text>`; }
    if (this.drag && this.drag.moved) o += `<use href="#${this.drag.code}" x="${this.drag.x - 20}" y="${this.drag.y - 20}" style="pointer-events:none"/>`;
    this.svg.innerHTML = o;
  }
  arrow(a, b, col) {
    const [x1, y1] = this.xy(a).map(v => v + 20), [x2, y2] = this.xy(b).map(v => v + 20);
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const ex = x2 - ux * 12, ey = y2 - uy * 12, px = -uy, py = ux;
    return `<g opacity=".82" style="pointer-events:none"><line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="7" stroke-linecap="round"/><polygon points="${x2 - ux * 2},${y2 - uy * 2} ${ex + px * 9},${ey + py * 9} ${ex - px * 9},${ey - py * 9}" fill="${col}"/></g>`;
  }
  mine(sq) { const g = new Chess(this.fen); const p = g.get(sq); return p && p.color === g.turn() && p.color === this.color; }
  local(e) { const r = this.svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 320]; }
  down(e) {
    if (!this.interactive) return; const sq = this.sqAt(e); if (!sq) return;
    if (this.sel && this.sel !== sq && this.tryMove(this.sel, sq)) return;
    if (this.mine(sq)) {
      e.preventDefault(); this.svg.setPointerCapture(e.pointerId);
      const [x, y] = this.local(e); const p = this.pieces().find(p => p.sq === sq);
      this.drag = { from: sq, code: p.code, x, y, moved: false, wasSel: this.sel === sq }; this.sel = sq; this.draw();
    } else { this.sel = null; this.draw(); }
  }
  moveDrag(e) { if (!this.drag) return; const [x, y] = this.local(e); if (Math.hypot(x - this.drag.x, y - this.drag.y) > 4) this.drag.moved = true; this.drag.x = x; this.drag.y = y; if (this.drag.moved) this.draw(); }
  up(e) {
    if (!this.drag) return; const d = this.drag; this.drag = null; const sq = this.sqAt(e);
    if (d.moved && sq && sq !== d.from) { if (!this.tryMove(d.from, sq)) { this.sel = null; this.draw(); } return; }
    if (!d.moved && d.wasSel) this.sel = null;
    this.draw();
  }
  tryMove(from, to) {
    const g = new Chess(this.fen);
    const ms = g.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!ms.length) { if (this.mine(to)) return false; this.sel = null; this.draw(); return true; }
    this.sel = null;
    if (ms.length > 1 || ms[0].promotion) { this.onMove && this.onMove({ from, to, promotion: 'ask' }); return true; }
    this.onMove && this.onMove({ from, to }); return true;
  }
}
