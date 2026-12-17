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
// Curva por nivel: en niveles bajos una ventaja vale menos (como hace chess.com), así que las pérdidas pesan menos.
export const kfOf = elo => { const e = +elo; return !e ? 0.9 : Math.max(0.8, Math.min(1, 0.8 + (e - 400) / 1600 * 0.2)); };
const wK = (s, kf) => s.mate != null ? (s.mate > 0 ? 100 : s.mate < 0 ? 0 : 50) : winPct(s.cp * kf);
const forCK = (s, c, kf) => c === 'w' ? wK(s, kf) : 100 - wK(s, kf);
export function classify(m, i, before, after, prevLoss, inBook, kf = 0.9) {
  const c = m.color;
  const wB = forCK(before.s, c, kf), wA = forCK(after.s, c, kf);
  const uci = m.from + m.to + (m.promotion || '');
  const best = before.pv && before.pv[0];
  const isBest = uci === best;
  const loss = isBest ? 0 : Math.max(0, wB - wA);
  const gap = before.s2 ? wB - forCK(before.s2, c, kf) : 0;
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
  else if (isBest || loss < 0.7) k = 'best';
  else if (prevLoss >= 10 && loss >= 10 && !(loss >= 20 && wA < 30)) k = 'miss';
  else if (loss < 3) k = 'excellent';
  else if (loss < 5) k = 'good';
  else if (loss < 10) k = 'inaccuracy';
  else if (loss < 20) k = 'mistake';
  else k = 'blunder';
  // Tenías mate forzado y lo alargas: ya no es «la mejor» aunque sigas ganando (como en chess.com).
  let lossX = loss, mateDelay = 0;
  const mateFor = sc => sc && sc.mate != null && !sc.end ? (c === 'w' ? sc.mate : -sc.mate) : null;
  const mB = mateFor(before.s), mA = mateFor(after.s);
  if (!isBest && mB > 0 && mA > 0 && !after.s.end) {
    mateDelay = mA - (mB - 1);
    if (mateDelay >= 1) {
      const RK = ['brilliant', 'great', 'best', 'excellent', 'good', 'inaccuracy'];
      const kk = mateDelay >= 3 ? 'inaccuracy' : mateDelay === 2 ? 'good' : 'excellent';
      if (RK.indexOf(k) >= 0 && RK.indexOf(k) < RK.indexOf(kk)) k = kk;
      lossX = Math.max(loss, mateDelay >= 3 ? 6 : mateDelay === 2 ? 3.5 : 1.5);
    }
  }
  const x = { i, m, c, wB, wA, loss: lossX, uci, best, isBest, k, mateDelay, mateNow: mateDelay > 0 ? mA : 0, acc: accOf(lossX * (1 + (1 - kf) * 2.5)) };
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
  if (r.missedMate && x.mateNow) r.mateStill = x.mateNow;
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
// Calibrada para parecerse al «Game Rating» de chess.com (p. ej. 77 → ~800, 83 → ~1050).
export const estRating = acc => Math.round(Math.max(100, Math.min(2800, 375 + Math.pow(Math.max(0, acc - 45) / 55, 3) * 2085)) / 50) * 50;

/* ================= Sonidos (madera sintetizada) ================= */
let AC = null, MASTER = null;
export const sound = { on: true, vol: .9 };
function ctx() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); MASTER = AC.createDynamicsCompressor(); MASTER.threshold.value = -10; MASTER.connect(AC.destination); } catch { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {}); return AC;
}
export const unlockAudio = () => ctx();
// Golpe de pieza de madera sobre el tablero: transitorio + modos de resonancia de la madera + golpe grave del tablero.
function wood(t0, { vol = .7, pitch = 1, bright = 1 } = {}) {
  const a = ctx(); if (!a) return; vol *= sound.vol;
  const n = Math.floor(a.sampleRate * .012), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const src = a.createBufferSource(); src.buffer = buf;
  const hp = a.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 3200 * bright; hp.Q.value = .7;
  const ng = a.createGain(); ng.gain.value = vol * .9;
  src.connect(hp).connect(ng).connect(MASTER); src.start(t0);
  const modes = [[560, .060, 1], [1240, .038, .55], [2050, .026, .32], [3300, .016, .18]];
  for (const [f, dec, amp] of modes) {
    const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f * pitch * (1 + (Math.random() - .5) * .02);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol * amp * .45, t0 + .0015); g.gain.setTargetAtTime(0, t0 + .0015, dec / 3);
    o.connect(g).connect(MASTER); o.start(t0); o.stop(t0 + dec * 2.5);
  }
  const b = a.createOscillator(), bg = a.createGain(); b.type = 'sine'; b.frequency.setValueAtTime(170 * pitch, t0); b.frequency.exponentialRampToValueAtTime(110 * pitch, t0 + .06);
  bg.gain.setValueAtTime(0, t0); bg.gain.linearRampToValueAtTime(vol * .55, t0 + .003); bg.gain.setTargetAtTime(0, t0 + .003, .018);
  b.connect(bg).connect(MASTER); b.start(t0); b.stop(t0 + .12);
}
function bell(t0, f, dur, vol = .12) {
  const a = ctx(); if (!a) return; vol *= sound.vol;
  for (const [m, k] of [[1, 1], [2.01, .35], [3.02, .12]]) {
    const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f * m;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol * k, t0 + .01); g.gain.setTargetAtTime(0, t0 + .01, dur / 4);
    o.connect(g).connect(MASTER); o.start(t0); o.stop(t0 + dur + .05);
  }
}
export function play(kind) {
  if (!sound.on) return; const a = ctx(); if (!a) return; const t = a.currentTime + .005;
  switch (kind) {
    case 'move': wood(t, { vol: .75 }); break;
    case 'capture': wood(t, { vol: .95, pitch: 1.18, bright: 1.3 }); wood(t + .028, { vol: .7, pitch: .92 }); break;
    case 'castle': wood(t, { vol: .7 }); wood(t + .1, { vol: .7, pitch: .9 }); break;
    case 'check': wood(t, { vol: .8, pitch: 1.05 }); bell(t + .01, 1175, .35, .1); break;
    case 'promote': wood(t, { vol: .75 }); bell(t + .05, 880, .3, .09); bell(t + .14, 1319, .45, .09); break;
    case 'premove': wood(t, { vol: .25, pitch: 1.4 }); break;
    case 'start': bell(t, 659, .5, .1); bell(t + .14, 988, .7, .1); break;
    case 'end': bell(t, 988, .5, .1); bell(t + .16, 784, .5, .1); bell(t + .32, 659, .9, .1); break;
    case 'illegal': wood(t, { vol: .3, pitch: .6 }); break;
  }
}
export function moveSound(m) {
  if (!m) return;
  if (m.san.includes('#')) { play(m.captured ? 'capture' : 'move'); setTimeout(() => play('end'), 200); return; }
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
// Jugadas "pseudo-legales" para premover: como si ya fuera tu turno.
function premoveTargets(fen, sq, color) {
  const parts = fen.split(' '); parts[1] = color; parts[3] = '-';
  try { const g = new Chess(parts.join(' '), { skipValidation: true }); return g.moves({ square: sq, verbose: true }).map(m => m.to); }
  catch { return []; }
}
export class Board {
  // color: 'w' | 'b' | 'both' (exploración libre). onMove({from,to,promotion}); onPremove(pm|null)
  constructor(svg, { onMove, onPremove } = {}) {
    this.svg = svg; this.flip = false; this.onMove = onMove; this.onPremove = onPremove; this.interactive = false; this.premoveOk = false;
    this.sel = null; this.fen = new Chess().fen(); this.arrows = []; this.last = null; this.badge = null; this.color = 'w'; this.premove = null;
    svg.addEventListener('pointerdown', e => this.down(e));
    svg.addEventListener('pointermove', e => this.moveDrag(e));
    svg.addEventListener('pointerup', e => this.up(e));
    svg.addEventListener('pointercancel', () => this.cancelDrag());
    svg.addEventListener('contextmenu', e => e.preventDefault());
    this.marks = { sq: new Map(), arrows: [] }; this.rdown = null;
  }
  xy(sq) { const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1; return [(this.flip ? 7 - f : f) * 40, (this.flip ? r : 7 - r) * 40]; }
  sqAt(e) {
    const r = this.svg.getBoundingClientRect(); const x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    const f = this.flip ? 7 - x : x, rk = this.flip ? y : 7 - y; return String.fromCharCode(97 + f) + (rk + 1);
  }
  set(fen, { last = null, arrows = [], badge = null, animate = null } = {}) {
    const d = this.drag; if (fen !== this.fen) this.clearMarks(false); this.fen = fen; this.last = last; this.arrows = arrows; this.badge = badge; this.sel = null; this.drag = null;
    // si estabas arrastrando una pieza cuando el rival movió, no se pierde el arrastre
    const pc = d && this.pieceAt(d.from); if (pc && pc.code === d.code) { this.drag = d; this.sel = d.from; }
    this.draw();
    if (this.drag && this.drag.moved) this.showGhost();
    if (animate) this.animate(animate);
  }
  // Marcas con clic derecho, como en chess.com: clic = resaltar casilla; arrastrar = flecha.
  // Mayús = verde, Ctrl = azul, Alt = amarillo; sin tecla = naranja.
  markColor(e) { return e.shiftKey ? '#5fae3c' : e.ctrlKey || e.metaKey ? '#3a8fd6' : e.altKey ? '#e8b931' : '#e8703a'; }
  clearMarks(redraw = true) { if (!this.marks || (!this.marks.sq.size && !this.marks.arrows.length)) return; this.marks.sq.clear(); this.marks.arrows = []; if (redraw) this.draw(); }
  rightDown(e) {
    if (this.premove || this.sel || this.drag) { this.clearPremove(); this.sel = null; this.drag = null; this.draw(); return; }
    const sq = this.sqAt(e); if (!sq) return; this.rdown = { sq, c: this.markColor(e) };
  }
  rightUp(e) {
    const r = this.rdown; this.rdown = null; if (!r) return; const sq = this.sqAt(e); if (!sq) { this.draw(); return; }
    if (sq === r.sq) { if (this.marks.sq.get(sq) === r.c) this.marks.sq.delete(sq); else this.marks.sq.set(sq, r.c); }
    else { const i = this.marks.arrows.findIndex(a => a.from === r.sq && a.to === sq); if (i >= 0 && this.marks.arrows[i].c === r.c) this.marks.arrows.splice(i, 1); else { if (i >= 0) this.marks.arrows.splice(i, 1); this.marks.arrows.push({ from: r.sq, to: sq, c: r.c }); } }
    this.draw();
  }
  clearPremove() { if (this.premove) { this.premove = null; this.onPremove && this.onPremove(null); } }
  animate(m) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = this.svg.querySelector(`use[data-sq="${m.to}"]`); if (!el) return;
    const [x0, y0] = this.xy(m.from), [x1, y1] = this.xy(m.to); const t0 = performance.now(), D = 120;
    const step = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
      el.setAttribute('x', x0 + (x1 - x0) * e); el.setAttribute('y', y0 + (y1 - y0) * e); if (k < 1) requestAnimationFrame(step); };
    el.setAttribute('x', x0); el.setAttribute('y', y0); requestAnimationFrame(step);
  }
  pieces() {
    const out = []; this.fen.split(' ')[0].split('/').forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) { f += +ch; continue; }
      out.push({ sq: String.fromCharCode(97 + f) + (8 - ri), code: (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toLowerCase() }); f++; } });
    return out;
  }
  turn() { return this.fen.split(' ')[1]; }
  myTurn() { return this.color === 'both' || this.turn() === this.color; }
  pieceAt(sq) { return this.pieces().find(p => p.sq === sq); }
  canPick(sq) {
    const p = this.pieceAt(sq); if (!p) return false;
    if (this.color === 'both') return p.code[0] === this.turn();
    if (p.code[0] !== this.color) return false;
    return this.myTurn() ? this.interactive : this.premoveOk;
  }
  targets(sq) {
    if (this.myTurn()) return new Chess(this.fen).moves({ square: sq, verbose: true }).map(m => ({ to: m.to, cap: !!m.captured }));
    return premoveTargets(this.fen, sq, this.color).map(to => ({ to, cap: !!this.pieceAt(to), pre: true }));
  }
  draw() {
    let o = '';
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const sq = String.fromCharCode(97 + f) + (r + 1); const [x, y] = this.xy(sq);
      o += `<rect x="${x}" y="${y}" width="40" height="40" fill="${(f + r) % 2 ? 'var(--lt)' : 'var(--dk)'}"/>`;
    }
    const hl = (sq, fill, op) => { const [x, y] = this.xy(sq); o += `<rect x="${x}" y="${y}" width="40" height="40" fill="${fill}" opacity="${op}"/>`; };
    if (this.last) for (const sq of [this.last.from, this.last.to]) hl(sq, this.badge ? this.badge.c : 'var(--hl)', .45);
    const g = new Chess(this.fen);
    if (g.inCheck()) { const k = g.findPiece({ type: 'k', color: g.turn() })[0]; if (k) hl(k, '#e0402f', .55); }
    if (this.premove) { hl(this.premove.from, '#d64545', .5); hl(this.premove.to, '#d64545', .5); }
    if (this.sel) hl(this.sel, 'var(--hl)', .6);
    for (let i = 0; i < 8; i++) {
      const f = this.flip ? 7 - i : i, r = this.flip ? i + 1 : 8 - i;
      o += `<text x="${i * 40 + 37}" y="317" font-size="7" font-weight="700" text-anchor="end" fill="${i % 2 ? 'var(--dk)' : 'var(--lt)'}" style="pointer-events:none">${'abcdefgh'[f]}</text>`;
      o += `<text x="2" y="${i * 40 + 9}" font-size="7" font-weight="700" fill="${i % 2 ? 'var(--lt)' : 'var(--dk)'}" style="pointer-events:none">${r}</text>`;
    }
    for (const p of this.pieces()) { const [x, y] = this.xy(p.sq); const ghost = this.drag && this.drag.moved && this.drag.from === p.sq; o += `<use href="#${p.code}" data-sq="${p.sq}" x="${x}" y="${y}"${ghost ? ' opacity=".3"' : ''}/>`; }
    if (this.sel) for (const t of this.targets(this.sel)) {
      const [x, y] = this.xy(t.to), col = t.pre ? '#a3303055' : '#0004';
      o += t.cap ? `<circle cx="${x + 20}" cy="${y + 20}" r="17" fill="none" stroke="${t.pre ? '#a3303066' : '#0005'}" stroke-width="3.5"/>` : `<circle cx="${x + 20}" cy="${y + 20}" r="6" fill="${col}"/>`;
    }
    for (const a of this.arrows) o += this.arrow(a.from, a.to, a.c, a.n);
    if (this.marks) { for (const [sq, c] of this.marks.sq) { const [x, y] = this.xy(sq); o += `<circle cx="${x + 20}" cy="${y + 20}" r="17.5" fill="none" stroke="${c}" stroke-width="3" opacity=".9" style="pointer-events:none"/>`; } for (const a of this.marks.arrows) o += this.arrow(a.from, a.to, a.c); }
    if (this.badge && this.last) { const [x, y] = this.xy(this.last.to); o += `<circle cx="${x + 35}" cy="${y + 5}" r="8" fill="${this.badge.c}" stroke="#fff" stroke-width="1.2"/><text x="${x + 35}" y="${y + 8}" font-size="8" font-weight="700" text-anchor="middle" fill="#fff">${this.badge.s}</text>`; }
    o += '<g id="hover" style="pointer-events:none"></g>';
    o += '<use id="dragGhost" href="#wp" x="-99" y="-99" style="pointer-events:none;display:none"/>';
    this.svg.innerHTML = o;
  }
  arrow(a, b, col, n) {
    const [x1, y1] = this.xy(a).map(v => v + 20), [x2, y2] = this.xy(b).map(v => v + 20);
    const adx = Math.abs(x2 - x1), ady = Math.abs(y2 - y1);
    // salto de caballo: flecha en forma de L (primero el tramo largo), como en chess.com
    if ((adx === 80 && ady === 40) || (adx === 40 && ady === 80)) {
      const cx = adx > ady ? x2 : x1, cy = adx > ady ? y1 : y2;
      const ux = Math.sign(x2 - cx), uy = Math.sign(y2 - cy), ex = x2 - ux * 12, ey = y2 - uy * 12, px = -uy, py = ux;
      return `<g opacity=".82" style="pointer-events:none"><polyline points="${x1},${y1} ${cx},${cy} ${ex},${ey}" fill="none" stroke="${col}" stroke-width="7" stroke-linejoin="miter" stroke-linecap="round"/><polygon points="${x2 - ux * 2},${y2 - uy * 2} ${ex + px * 9},${ey + py * 9} ${ex - px * 9},${ey - py * 9}" fill="${col}"/>${n ? `<circle cx="${x1}" cy="${y1}" r="7" fill="${col}" stroke="#fff" stroke-width="1"/><text x="${x1}" y="${y1 + 3}" font-size="8.5" font-weight="800" text-anchor="middle" fill="#fff">${n}</text>` : ''}</g>`;
    }
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const ex = x2 - ux * 12, ey = y2 - uy * 12, px = -uy, py = ux;
    return `<g opacity=".82" style="pointer-events:none"><line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="7" stroke-linecap="round"/><polygon points="${x2 - ux * 2},${y2 - uy * 2} ${ex + px * 9},${ey + py * 9} ${ex - px * 9},${ey - py * 9}" fill="${col}"/>${n ? `<circle cx="${x1}" cy="${y1}" r="7" fill="${col}" stroke="#fff" stroke-width="1"/><text x="${x1}" y="${y1 + 3}" font-size="8.5" font-weight="800" text-anchor="middle" fill="#fff">${n}</text>` : ''}</g>`;
  }
  local(e) { const r = this.svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 320]; }
  down(e) {
    if (e.button === 2) { this.rightDown(e); return; }
    unlockAudio(); this.clearMarks();
    const sq = this.sqAt(e); if (!sq) return;
    if (!this.interactive && !this.premoveOk && this.color !== 'both') return;
    if (this.sel && this.sel !== sq && this.targets(this.sel).some(t => t.to === sq)) { e.preventDefault(); this.commit(this.sel, sq); return; }
    if (this.canPick(sq)) {
      e.preventDefault(); try { this.svg.setPointerCapture(e.pointerId); } catch {}
      const [x, y] = this.local(e);
      this.drag = { from: sq, code: this.pieceAt(sq).code, x0: x, y0: y, moved: false, wasSel: this.sel === sq };
      this.sel = sq; if (!this.myTurn()) this.clearPremove(); this.draw();
    } else { if (this.premove) this.clearPremove(); this.sel = null; this.draw(); }
  }
  moveDrag(e) {
    if (this.rdown) { const sq = this.sqAt(e), hv = this.svg.querySelector('#hover'); if (hv) hv.innerHTML = sq && sq !== this.rdown.sq ? this.arrow(this.rdown.sq, sq, this.rdown.c) : ''; return; }
    if (!this.drag) return; const [x, y] = this.local(e);
    if (!this.drag.moved && Math.hypot(x - this.drag.x0, y - this.drag.y0) > 3) {
      this.drag.moved = true; this.showGhost();
    }
    if (!this.drag.moved) return;
    const gh = this.svg.querySelector('#dragGhost'); this.drag.gx = x - 20; this.drag.gy = y - 22; gh.setAttribute('x', x - 20); gh.setAttribute('y', y - 22);
    const sq = this.sqAt(e), hv = this.svg.querySelector('#hover');
    if (hv) { if (sq) { const [hx, hy] = this.xy(sq); hv.innerHTML = `<rect x="${hx}" y="${hy}" width="40" height="40" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.5"/>`; } else hv.innerHTML = ''; }
  }
  showGhost() {
    const el = this.svg.querySelector(`use[data-sq="${this.drag.from}"]`); if (el) el.setAttribute('opacity', '.3');
    const gh = this.svg.querySelector('#dragGhost'); gh.setAttribute('href', '#' + this.drag.code); gh.style.display = '';
    if (this.drag.gx != null) { gh.setAttribute('x', this.drag.gx); gh.setAttribute('y', this.drag.gy); }
  }
  cancelDrag() { this.drag = null; this.draw(); }
  up(e) {
    if (e.button === 2) { this.rightUp(e); return; }
    if (!this.drag) return; const d = this.drag; this.drag = null; const sq = this.sqAt(e);
    if (d.moved) {
      if (sq && sq !== d.from && this.targets(d.from).some(t => t.to === sq)) { this.commit(d.from, sq, true); return; }
      this.sel = null; this.draw(); return;
    }
    if (d.wasSel) this.sel = null;
    this.draw();
  }
  commit(from, to, dragged = false) {
    this.sel = null;
    if (!this.myTurn()) { // premove
      const p = this.pieceAt(from); const promo = p && p.code[1] === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : undefined;
      this.premove = { from, to, promotion: promo }; play('premove'); this.draw(); this.onPremove && this.onPremove(this.premove); return;
    }
    const g = new Chess(this.fen);
    const ms = g.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!ms.length) { this.draw(); return; }
    this.draw();
    if (ms[0].promotion) this.onMove && this.onMove({ from, to, promotion: 'ask', dragged });
    else this.onMove && this.onMove({ from, to, dragged });
  }
}

/* ================= Explicar por qué una jugada es mejor ================= */
const PN = { p: 'un peón', n: 'un caballo', b: 'un alfil', r: 'una torre', q: 'la dama', k: 'el rey' };
const PNd = { p: 'el peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama', k: 'el rey' };
function matOf(fen, c) { let t = 0; for (const ch of fen.split(' ')[0]) { const l = ch.toLowerCase(); if (VAL[l] && (ch === ch.toUpperCase()) === (c === 'w')) t += VAL[l]; } return t; }
// fen: posición antes de mover; pv: línea del motor (uci); c: bando; s: evaluación de esa línea (blancas)
export function whyBest(fen, pv, c, s) {
  const line = pvSan(fen, pv, 8); if (!line.length) return '';
  const m = line[0], opp = c === 'w' ? 'b' : 'w', out = [];
  if (s && s.mate != null && (c === 'w' ? s.mate > 0 : s.mate < 0)) return `porque fuerza mate en ${Math.abs(s.mate)}`;
  // material ganado a lo largo de la línea
  const d0 = matOf(fen, c) - matOf(fen, opp);
  const at = line[Math.min(line.length, 5) - 1]; const d1 = matOf(at.after, c) - matOf(at.after, opp);
  const gain = d1 - d0;
  if (m.captured && VAL[m.captured] >= 3 && gain >= 2) out.push(`porque captura ${PN[m.captured]} y sales ganando material`);
  else if (gain >= 2) {
    const big = line.slice(1, 5).filter((x, i) => i % 2 === 1 && x.captured).sort((a, b) => VAL[b.captured] - VAL[a.captured])[0];
    out.push(big ? `porque tras ${line.slice(0, Math.min(line.indexOf(big) + 1, 5)).map(x => x.san).join(' ')} ganas ${PN[big.captured]}` : 'porque gana material en pocas jugadas');
  }
  if (!out.length) {
    const a = new Chess(m.after);
    if (m.san.includes('+')) out.push('porque da jaque y quita la iniciativa al rival');
    else if (m.san.startsWith('O-O')) out.push('porque pone tu rey a salvo y conecta las torres');
    else {
      // ¿ataca algo valioso?
      const targets = [];
      for (const r of a.board()) for (const p of r) if (p && p.color === opp && VAL[p.type] >= 3) {
        const att = a.attackers(p.square, c); if (att.includes(m.to)) targets.push(p);
      }
      targets.sort((x, y) => VAL[y.type] - VAL[x.type]);
      if (targets[0]) out.push(`porque ataca ${PNd[targets[0].type]} del rival`);
      else {
        // ¿salva una pieza atacada?
        const b = new Chess(fen); const moved = b.get(m.from);
        const minAtt = (g, sq, col) => Math.min(99, ...g.attackers(sq, col).map(x => VAL[g.get(x).type] || 99));
        const threatened = (g, sq, col, v) => { const n = g.attackers(sq, col).length; return n && (minAtt(g, sq, col) < v || !g.attackers(sq, col === 'w' ? 'b' : 'w').length); };
        if (moved && VAL[moved.type] >= 3 && threatened(b, m.from, opp, VAL[moved.type]) && !threatened(a, m.to, opp, VAL[moved.type])) out.push(`porque saca ${PNd[moved.type]} de un ataque y lo pone a salvo`);
        else if (['n', 'b'].includes(m.piece) && (m.from[1] === '1' || m.from[1] === '8')) out.push('porque desarrolla una pieza y prepara el enroque');
        else if (m.piece === 'p' && ['d', 'e'].includes(m.to[0])) out.push('porque lucha por el centro');
        else out.push('porque mejora tu posición sin dejar debilidades');
      }
    }
  }
  return out.join(', ');
}
