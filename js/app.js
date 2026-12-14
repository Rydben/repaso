import { Chess, Engine, Board, esc, evalPos, classify, summary, CLS, ORDER, fmt, wW, forC, pvSan, loadBook, bookInfo, openingEs, play, moveSound, sound, THEMES, estRating } from './core.js';

const $ = id => document.getElementById(id);
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
};
const toast = (t, ms = 2600) => { const el = $('toast'); el.textContent = t; el.classList.remove('hide'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hide'), ms); };

/* ================= Ajustes ================= */
const S = Object.assign({ name: '', user: ls.get('rp_user', ''), persona: ls.get('rp_persona', 'lia'), voice: 'key', theme: 'pizarra', nota: ls.get('rp_nota', 'es'), sound: true }, ls.get('rp2_set', {}));
const PERSONAS = {
  lia:    { name: 'Lía', col: '#2f8fb0', hair: '#5a3825', voice: 'airy', desc: 'paciente y cálida, como una profesora que celebra cada avance y explica con calma',
            good: ['¡Muy bien!', 'Así se hace.', 'Me encanta esta jugada.'], bad: ['Tranquilo, de esto se aprende.', 'No pasa nada, fíjate en esto.', 'Aquí hay una lección.'], hi: ['Mira esto con calma.', 'Vamos a ver.', 'Fíjate bien.'] },
  bruno:  { name: 'Bruno', col: '#b8543a', hair: '#222', voice: 'rounded', desc: 'directo y exigente, como un entrenador de competición que va al grano sin rodeos',
            good: ['Correcto.', 'Eso es.', 'Sólido.'], bad: ['No.', 'Esto no se puede regalar.', 'Aquí fallaste.'], hi: ['Atento.', 'Analicemos.', 'Concentración.'] },
  chispa: { name: 'Chispa', col: '#7a5bbf', hair: '#e0b22b', voice: 'glassy', desc: 'bromista y con mucha energía, que explica con humor y comparaciones divertidas pero con contenido serio',
            good: ['¡Pum! Qué jugadón.', 'Eso huele a maestro.', '¡Toma ya!'], bad: ['Ay, ay, ay…', 'Eso dolió hasta aquí.', 'El tablero está llorando.'], hi: ['¡A ver qué tenemos!', 'Uy, momento interesante.', 'Agárrate.'] }
};
if (!PERSONAS[S.persona]) S.persona = 'lia';
const BOTS = [
  { id: 'tito', name: 'Tito', elo: 400, depth: 1, temp: 400, rnd: .3, col: '#5ea83a', face: 0, line: '¡Hola! Acabo de aprender cómo se mueve el caballo. ¿Es en forma de ele, verdad?', win: '¡No me lo creo! ¡Gané!', lose: 'Buena partida. ¡Tengo que practicar más!' },
  { id: 'nora', name: 'Nora', elo: 800, depth: 3, temp: 180, rnd: .1, col: '#2f8fb0', face: 1, line: 'Juego los fines de semana en el parque. Prepárate.', win: '¡Jaque mate en el parque!', lose: 'Uf, me ganaste limpio.' },
  { id: 'max', name: 'Max', elo: 1200, depth: 5, temp: 90, rnd: .03, book: .6, col: '#e5785a', face: 2, line: 'Me sé unas cuantas aperturas. A ver si tú también.', win: 'La práctica da resultados.', lose: 'Vaya, me superaste. Bien jugado.' },
  { id: 'vera', name: 'Vera', elo: 1600, depth: 8, temp: 40, rnd: 0, book: .85, col: '#a35bbf', face: 3, line: 'Juego torneos del club. No regalo nada.', win: 'Hay que calcular más, amigo.', lose: 'Impresionante. Eso fue de torneo.' },
  { id: 'rex', name: 'Rex', elo: 2000, depth: 11, temp: 14, rnd: 0, book: 1, col: '#c0392b', face: 4, line: 'Experto. Cada error que cometas lo voy a cobrar.', win: 'Previsible.', lose: '¿Cómo...? Tienes talento.' },
  { id: 'titan', name: 'Titán', elo: 2700, depth: 16, temp: 0, rnd: 0, book: 1, col: '#20252e', face: 5, line: 'Soy una máquina. Suerte.', win: 'Resultado esperado.', lose: 'Error en mis cálculos. Felicidades.' }
];
const saveS = () => ls.set('rp2_set', S);
function applyTheme() { const t = THEMES[S.theme] || THEMES.pizarra; document.documentElement.style.setProperty('--lt', t[0]); document.documentElement.style.setProperty('--dk', t[1]); sound.on = !!S.sound; }
applyTheme();
const san = s => S.nota === 'es' ? s.replace(/[KQRBN]/g, c => ({ K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' }[c])) : s;
const P = () => PERSONAS[S.persona];

// avatares dibujados
function avatar(o, size = 52) {
  const faces = [
    '<circle cx="19" cy="24" r="3" fill="#222"/><circle cx="33" cy="24" r="3" fill="#222"/><path d="M19 33q7 6 14 0" stroke="#222" stroke-width="2.5" fill="none"/>',
    '<circle cx="19" cy="24" r="2.6" fill="#222"/><circle cx="33" cy="24" r="2.6" fill="#222"/><path d="M20 34h12" stroke="#222" stroke-width="2.5"/><path d="M14 18l9-2M38 18l-9-2" stroke="#222" stroke-width="2"/>',
    '<rect x="13" y="20" width="11" height="8" rx="3" fill="#222"/><rect x="28" y="20" width="11" height="8" rx="3" fill="#222"/><path d="M24 23h4" stroke="#222" stroke-width="2"/><path d="M20 34q6 4 12 0" stroke="#222" stroke-width="2.5" fill="none"/>',
    '<path d="M15 24q4-4 8 0M29 24q4-4 8 0" stroke="#222" stroke-width="2.5" fill="none"/><path d="M20 33q6 3 12 0" stroke="#222" stroke-width="2.5" fill="none"/>',
    '<path d="M14 21l10 3M38 21l-10 3" stroke="#222" stroke-width="3"/><circle cx="19" cy="26" r="2.4" fill="#222"/><circle cx="33" cy="26" r="2.4" fill="#222"/><path d="M20 36q6-4 12 0" stroke="#222" stroke-width="2.5" fill="none"/>',
    '<rect x="12" y="20" width="28" height="9" rx="4" fill="#6cc3e0"/><rect x="18" y="33" width="16" height="4" rx="2" fill="#6cc3e0"/>'
  ];
  if (o.face === 5) return `<svg class="av" width="${size}" height="${size}" viewBox="0 0 52 52"><circle cx="26" cy="26" r="26" fill="${o.col}"/><rect x="9" y="11" width="34" height="32" rx="9" fill="#3a4150"/>${faces[5]}<rect x="24" y="4" width="4" height="8" fill="#3a4150"/><circle cx="26" cy="4" r="3" fill="#e5785a"/></svg>`;
  return `<svg class="av" width="${size}" height="${size}" viewBox="0 0 52 52"><circle cx="26" cy="26" r="26" fill="${o.col}"/><circle cx="26" cy="28" r="17" fill="#f3d3b8"/><path d="M9 24q2-16 17-16t17 16q-6-7-17-7T9 24z" fill="${o.hair || '#3a2a22'}"/>${faces[o.face || 0]}</svg>`;
}
const coachAv = () => avatar({ col: P().col, hair: P().hair, face: S.persona === 'bruno' ? 1 : S.persona === 'chispa' ? 3 : 0 });
const meAv = () => `<svg class="av" width="38" height="38" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#3c4048"/><use href="#wp" x="0" y="0"/></svg>`;

/* ================= Capacidades (Claude, voz, base de datos) ================= */
let sample = null, tts = null, dict = null, db = null, uid = null, desktop = null;
const synth = (() => { try { return window.speechSynthesis || null; } catch { return null; } })();
let esVoice = null;
function pickVoice() {
  if (!synth) return; const vs = synth.getVoices();
  esVoice = vs.find(v => /^es[-_](US|MX|419)/i.test(v.lang)) || vs.find(v => /^es[-_]ES/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null;
}
if (synth) { pickVoice(); try { synth.addEventListener('voiceschanged', pickVoice); } catch {} }
const capsReady = (async () => {
  await Promise.resolve(); // espera a que el resto del módulo esté listo
  if (window.claude) {
    const use = n => window.claude.use(n).catch(() => null);
    [sample, tts, dict, db, desktop] = await Promise.all([use('sample'), use('tts'), use('dictation'), use('db'), use('desktop')]);
    if (db) { try { const u = await use('user'); uid = u ? await u.id() : null; } catch { uid = null; } if (!uid) db = null; }
    setupInstall();
  }
  refreshCaps();
  await loadGames();
})();
async function setupInstall() {
  try {
    if (!desktop || desktop.fs || !desktop.install) return;
    const st = await desktop.install.state();
    const b = $('hInstall');
    if (st === 'available') { b.textContent = 'Instalar app'; b.classList.remove('hide'); b.onclick = () => desktop.install.request().catch(() => {}); }
    else if (st === 'installed' && desktop.install.open) { b.textContent = 'Abrir app'; b.classList.remove('hide'); b.onclick = () => desktop.install.open().catch(() => {}); }
  } catch {}
}
function stopSpeak() { if (tts) try { tts.stop(); } catch {} if (synth) try { synth.cancel(); } catch {} }
function refreshCaps() {
  const inGame = mode !== null;
  $('bMore').classList.toggle('hide', !sample || mode === 'bot');
  $('askF').classList.toggle('hide', !sample || mode === 'bot');
  $('bMic').classList.toggle('hide', !dict);
  $('bSpeak').classList.toggle('hide', !(tts || synth) || mode === 'bot');
  if (inGame && mode === 'review') renderSummary();
}

/* ================= Historial (guardado en tu cuenta) ================= */
let games = [];
const col = () => `data/users/${uid}/lists/games`;
async function loadGames() {
  let list = ls.get('rp2_games', []);
  if (db) {
    try {
      const snap = await Promise.race([db.collection(col()).get(), new Promise((_, r) => setTimeout(() => r(new Error('t')), 10000))]);
      const remote = snap.docs.map(d => d.data());
      // subir lo que solo estaba en este navegador
      const ids = new Set(remote.map(g => g.id));
      for (const g of list) if (!ids.has(g.id)) { try { await db.doc(col() + '/' + g.id).set(g); remote.push(g); } catch {} }
      list = remote;
    } catch { /* sin conexión: usamos la copia local */ }
  }
  // migrar el historial de la versión anterior
  const old = ls.get('rp_hist', null);
  if (old && old.length) {
    const ids = new Set(list.map(g => g.id));
    old.forEach((h, i) => {
      const id = 'v1-' + hash(h.pgn || String(i));
      if (ids.has(id)) return;
      const rec = { id, ts: Date.now() - (i + 1) * 60000, w: h.w, b: h.b, r: h.r, me: h.me || null, acc: +h.acc || 0, opening: '', mode: 'analisis', pgn: h.pgn, pos: JSON.stringify(h.pos) };
      list.push(rec); if (db) db.doc(col() + '/' + id).set(rec).catch(() => {});
    });
    try { localStorage.removeItem('rp_hist'); } catch {}
  }
  games = list;
  ls.set('rp2_games', games.slice(0, 60));
  if (view === 'historial') renderHist();
  if (view === 'estadisticas') renderStats();
}
async function saveGame(rec) {
  games = [rec, ...games.filter(g => g.id !== rec.id)];
  for (let k = Math.min(games.length, 60); k > 0; k -= 5) if (ls.set('rp2_games', games.slice(0, k))) break;
  if (db) { try { await db.doc(col() + '/' + rec.id).set(rec); } catch { toast('No pude guardarla en tu cuenta; queda en este navegador.'); } }
}
async function deleteGame(id) {
  games = games.filter(g => g.id !== id); ls.set('rp2_games', games.slice(0, 60));
  if (db) { try { await db.doc(col() + '/' + id).delete(); } catch {} }
}
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }

/* ================= Navegación ================= */
const VIEWS = ['inicio', 'bots', 'analizar', 'historial', 'estadisticas', 'game'];
let view = 'inicio';
function route() {
  let h = location.hash.slice(1) || 'inicio';
  if (h === 'coach') { pickMode = 'coach'; h = 'bots'; } else if (h === 'bots') pickMode = 'bot';
  if (h === 'partida') h = 'game';
  if (!VIEWS.includes(h) || (h === 'game' && mode === null)) h = 'inicio';
  if (view === 'game' && h !== 'game') leaveGame();
  view = h;
  VIEWS.forEach(v => $('v-' + v).classList.toggle('on', v === h));
  if (h === 'bots') renderPick();
  if (h === 'historial') renderHist();
  if (h === 'estadisticas') renderStats();
  window.scrollTo(0, 0);
}
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
window.addEventListener('hashchange', route);
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
$('hHist').onclick = () => go('historial');

/* ================= Tablero de inicio ================= */
const homeBoard = new Board($('homeBoard'));
homeBoard.set(new Chess().fen());

/* ================= Motores ================= */
let anaEngine = null, botEngine = null;
const ana = () => anaEngine || (anaEngine = new Engine());
const botE = () => botEngine || (botEngine = new Engine());
loadBook();
setTimeout(() => ana(), 500);

/* ================= Elegir bot / entrenador ================= */
let pickMode = 'bot', pickBot = ls.get('rp2_bot', 'nora'), pickColor = 'w';
function renderPick() {
  $('pickTitle').textContent = pickMode === 'coach' ? 'Jugar con entrenador' : 'Elige un bot';
  $('coachPick').classList.toggle('hide', pickMode !== 'coach');
  $('coachSel').innerHTML = Object.entries(PERSONAS).map(([k, p]) => `<option value="${k}">${p.name}: ${p.desc.split(',')[0]}</option>`).join('');
  $('coachSel').value = S.persona;
  $('botList').innerHTML = BOTS.map(b => `<button class="bot ${b.id === pickBot ? 'on' : ''}" data-bot="${b.id}">${avatar(b, 72)}<b>${b.name}</b><small>${b.elo >= 2700 ? 'Maestro' : b.elo}</small></button>`).join('');
  const b = BOTS.find(b => b.id === pickBot) || BOTS[1];
  if (pickMode === 'coach') {
    $('pickAv').innerHTML = coachAv(); $('pickName').textContent = P().name + ' · entrenador';
    $('pickLine').textContent = `Jugarás contra ${b.name} (${b.elo >= 2700 ? 'maestro' : b.elo}). Yo te comentaré cada jugada en voz alta y podrás pedirme pistas o deshacer.`;
  } else { $('pickAv').innerHTML = avatar(b); $('pickName').textContent = `${b.name} · ${b.elo >= 2700 ? 'Maestro' : b.elo}`; $('pickLine').textContent = b.line; }
}
$('botList').onclick = e => { const b = e.target.closest('.bot'); if (!b) return; pickBot = b.dataset.bot; ls.set('rp2_bot', pickBot); renderPick(); };
$('coachSel').onchange = () => { S.persona = $('coachSel').value; saveS(); renderPick(); };
$('colorSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; pickColor = b.dataset.c; [...$('colorSeg').children].forEach(x => x.classList.toggle('on', x === b)); };
$('bStart').onclick = () => startGame(pickMode, BOTS.find(b => b.id === pickBot) || BOTS[1], pickColor === 'r' ? (Math.random() < .5 ? 'w' : 'b') : pickColor);

/* ================= Estado de la vista de partida ================= */
let mode = null;          // 'bot' | 'coach' | 'review'
let G = null;             // partida en juego
let R = null;             // revisión
let cur = 0, lineView = null, chat = [];
const board = new Board($('board'), { onMove: mv => userMove(mv) });

function setEval(s) {
  const p = wW(s); const fl = board.flip; const showP = fl ? 100 - p : p;
  $('evalfill').style.height = showP + '%';
  $('evalfill').style.background = fl ? '#2b2d33' : '#f3f1ec';
  $('evalbar').style.background = fl ? '#f3f1ec' : '#2b2d33';
  const t = $('evaltxt'); t.textContent = fmt(s).replace('+', '');
  const whiteUp = p >= 50, atBottom = whiteUp !== fl;
  t.style.top = atBottom ? 'auto' : '4px'; t.style.bottom = atBottom ? '4px' : 'auto';
  t.style.color = whiteUp ? '#2b2d33' : '#f3f1ec';
}
function materialDiff(fen) {
  const V = { p: 1, n: 3, b: 3, r: 5, q: 9 }; let d = 0;
  for (const ch of fen.split(' ')[0]) { const v = V[ch.toLowerCase()]; if (v) d += ch === ch.toUpperCase() ? v : -v; }
  return d;
}
function setPlayers({ w, b, wAv, bAv, wInfo = '', bInfo = '' }) {
  const top = board.flip ? 'w' : 'b';
  const T = top === 'w' ? [w, wAv, wInfo] : [b, bAv, bInfo], B = top === 'w' ? [b, bAv, bInfo] : [w, wAv, wInfo];
  $('topName').innerHTML = T[0]; $('topAv').innerHTML = T[1]; $('topInfo').textContent = T[2];
  $('botName').innerHTML = B[0]; $('botAv').innerHTML = B[1]; $('botInfo').textContent = B[2];
}
function leaveGame() { stopSpeak(); if (botEngine) botEngine.stop(); if (G) G.dead = true; }

/* ================= Voz del entrenador ================= */
function speakable(t) {
  const L = S.nota === 'es' ? { R: 'rey', D: 'dama', T: 'torre', A: 'alfil', C: 'caballo' } : { K: 'rey', Q: 'dama', R: 'torre', B: 'alfil', N: 'caballo' };
  return t.replace(/Evaluación:.*$/s, '').replace(/[★✓□]/g, '')
    .replace(/\bO-O-O\b/g, 'enroque largo').replace(/\bO-O\b/g, 'enroque corto')
    .replace(/\b([KQRBNDTAC])?([a-h])?([1-8])?(x)?([a-h][1-8])(=([QRBNDTAC]))?([+#])?/g, (m, p, f, r, x, to, _, pr, ck) => {
      if (p && !L[p]) return m;
      let s = (p ? L[p] + ' ' : '') + (f && !p ? f + ' ' : '') + (x ? (p ? 'por ' : 'por ') : '') + to;
      if (pr) s += ' corona ' + (L[pr] || pr); if (ck === '+') s += ', jaque'; if (ck === '#') s += ', jaque mate';
      return s;
    });
}
async function speak(text, force = false) {
  if (!(tts || synth) || (!force && S.voice === 'off')) return;
  const say = speakable(text).slice(0, 1900).trim(); if (!say) return;
  try {
    $('cAv').firstChild && $('cAv').firstChild.classList.add('speaking');
    if (tts) await tts.speak(say, { language: 'es', voice: P().voice });
    else await new Promise(res => {
      synth.cancel(); const u = new SpeechSynthesisUtterance(say); u.lang = esVoice ? esVoice.lang : 'es-ES'; if (esVoice) u.voice = esVoice;
      u.rate = S.persona === 'chispa' ? 1.1 : S.persona === 'bruno' ? 1.05 : 1; u.pitch = S.persona === 'bruno' ? .85 : S.persona === 'chispa' ? 1.2 : 1.05;
      u.onend = u.onerror = res; synth.speak(u); setTimeout(res, 60000);
    });
  }
  catch (e) { if (e && e.code === 'not_granted') { tts = null; refreshCaps(); } }
  finally { $('cAv').firstChild && $('cAv').firstChild.classList.remove('speaking'); }
}
$('bSpeak').onclick = () => speak(($('ai').textContent || $('say').textContent), true);

/* ================= Texto del entrenador ================= */
const pick = (arr, s) => arr[s % arr.length];
const PN = { p: 'el peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama', k: 'el rey' };
function coachText(x, pos, me, opening) {
  const p = P(), w = x.why, k = x.k, s = x.i;
  const B = w.bestSan ? san(w.bestSan) : null;
  const tu = me ? me === x.c : true;
  const subj = me ? (tu ? 'Tú' : 'Tu rival') : (x.c === 'w' ? 'Las blancas' : 'Las negras');
  const t = [];
  switch (k) {
    case 'book': t.push(`Jugada de libro${opening ? ': ' + opening : ''}. Es teoría conocida de aperturas.`); break;
    case 'brilliant': t.push(pick(p.good, s), `¡Brillante! ${subj} ${!me ? 'sacrifican' : tu ? 'sacrificas' : 'sacrifica'} ${PN[new Chess(x.m.after).get(x.m.to).type]} y la posición lo justifica.`); break;
    case 'great': t.push(pick(p.good, s), 'Gran jugada: era prácticamente la única que mantenía la posición.'); break;
    case 'best': t.push(pick(p.good, s), 'Es la mejor jugada según el motor.'); break;
    case 'excellent': t.push(`Excelente. Casi tan buena como la mejor${B && !x.isBest ? ` (${B})` : ''}.`); break;
    case 'good': t.push(`Buena jugada, aunque había algo más preciso${B ? `: ${B}` : ''}.`); break;
    case 'forced': t.push('Jugada forzada: era el único movimiento legal.'); break;
    case 'inaccuracy': t.push(pick(p.hi, s), 'Imprecisión.'); break;
    case 'mistake': t.push(pick(p.bad, s), 'Error.'); break;
    case 'miss': t.push(pick(p.bad, s), 'Oportunidad perdida: el rival acababa de fallar y no se castigó.'); break;
    case 'blunder': t.push(pick(p.bad, s), 'Garrafal.'); break;
  }
  if (['inaccuracy', 'mistake', 'miss', 'blunder', 'good'].includes(k)) {
    if (w.missedMate) t.push(`¡Había mate en ${w.missedMate}${B ? ` empezando por ${B}` : ''}!`);
    if (w.allowsMate) t.push(`Esto permite mate en ${w.allowsMate}: ${w.reply.slice(0, 3).map(san).join(' ')}.`);
    else if (w.loses && k !== 'good') t.push(`El rival responde ${san(w.loses.san)} y se lleva ${PN[w.loses.captured]}.`);
    if (w.couldWin && !w.missedMate) t.push(`Con ${san(w.couldWin.san)} se ganaba ${PN[w.couldWin.captured]}.`);
    else if (B && k !== 'good' && !w.missedMate) t.push(`Lo mejor era ${B}.`);
  }
  if (pos) t.push(`Evaluación: ${fmt(pos[x.i].s)} → ${fmt(pos[x.i + 1].s)}.`);
  return t.join(' ');
}
const isKey = k => !['best', 'excellent', 'good', 'book', 'forced'].includes(k);

/* ================= Jugar (bots y entrenador) ================= */
function startGame(kind, bot, color) {
  leaveGame();
  mode = kind; R = null; chat = []; lineView = null;
  const g = new Chess();
  const myName = S.name || 'Tú';
  g.setHeader('Event', kind === 'coach' ? 'Partida con entrenador' : 'Partida contra bot');
  g.setHeader('Date', new Date().toLocaleDateString('en-CA').replace(/-/g, '.'));
  g.setHeader('White', color === 'w' ? myName : bot.name);
  g.setHeader('Black', color === 'b' ? myName : bot.name);
  G = { g, bot, color, evals: new Map(), cls: {}, over: false, view: null, thinking: false, hints: 0, dead: false, resignArm: false };
  board.flip = color === 'b'; board.color = color; board.interactive = true;
  ['bBest', 'bLine'].forEach(id => $(id).classList.add('hide'));
  $('bHint').classList.toggle('hide', kind !== 'coach'); $('bUndo').classList.remove('hide');
  $('playCtrls').classList.remove('hide'); $('endCtrls').classList.add('hide'); $('sum').classList.add('hide');
  $('evalbar').classList.add('hide'); $('graph').classList.add('hide');
  $('ai').textContent = ''; $('opening').textContent = '';
  if (kind === 'coach') { $('cAv').innerHTML = coachAv(); $('who').textContent = P().name + ' · entrenador'; $('say').textContent = `¡Empezamos! Juegas con ${color === 'w' ? 'blancas' : 'negras'} contra ${bot.name}. Piensa cada jugada: jaques, capturas y amenazas. Si te atascas, pídeme una pista.`; }
  else { $('cAv').innerHTML = avatar(bot); $('who').textContent = bot.name; $('say').textContent = bot.line; }
  refreshCaps();
  renderLive();
  go('partida');
  play('start');
  if (kind === 'coach') speak($('say').textContent);
  if (g.turn() !== color) setTimeout(botMove, 600); else if (kind === 'coach') evalCached(g.fen());
}
function evalCached(fen) {
  if (!G.evals.has(fen)) G.evals.set(fen, evalPos(ana(), fen, 12));
  return G.evals.get(fen);
}
function renderLive(animate) {
  const g = G.g, hist = g.history({ verbose: true });
  const ply = G.view == null ? hist.length : G.view;
  const fen = ply === 0 ? new Chess().fen() : hist[ply - 1].after;
  const last = ply ? hist[ply - 1] : null;
  const c = last && G.cls[ply - 1];
  board.interactive = G.view == null && !G.over && !G.thinking && g.turn() === G.color;
  board.set(fen, { last, badge: c && mode === 'coach' ? CLS[c.k] : null, animate });
  const md = materialDiff(fen), me = S.name || 'Tú';
  const bot = G.bot;
  setPlayers({ w: G.color === 'w' ? esc(me) : `${esc(bot.name)} <small>(${bot.elo >= 2700 ? 'Maestro' : bot.elo})</small>`, b: G.color === 'b' ? esc(me) : `${esc(bot.name)} <small>(${bot.elo >= 2700 ? 'Maestro' : bot.elo})</small>`,
    wAv: G.color === 'w' ? meAv() : avatar(bot, 38), bAv: G.color === 'b' ? meAv() : avatar(bot, 38), wInfo: md > 0 ? '+' + md : '', bInfo: md < 0 ? '+' + (-md) : '' });
  // lista de jugadas
  let o = '';
  hist.forEach((m, i) => {
    if (m.color === 'w') o += `<span class="n">${i / 2 + 1}.</span>`;
    const cc = G.cls[i]; const dot = cc && mode === 'coach' && cc.k !== 'best' && cc.k !== 'excellent' && cc.k !== 'good' && cc.k !== 'forced' ? `<span class="dot" style="background:${CLS[cc.k].c}">${CLS[cc.k].s}</span>` : '';
    o += `<button class="mv ${i + 1 === ply ? 'on' : ''}" data-i="${i + 1}">${dot}${esc(san(m.san))}</button>`;
  });
  $('moves').innerHTML = o; scrollMoves();
  const bk = [...hist].slice(0, ply).reverse().map(m => bookInfo(m.after)).find(b => b && b.name);
  if (bk) $('opening').textContent = 'Apertura: ' + openingEs(bk.name);
}
function scrollMoves() { const on = document.querySelector('#moves .mv.on'), box = $('moves'); if (on) { const t = on.offsetTop; if (t < box.scrollTop || t > box.scrollTop + box.clientHeight - 36) box.scrollTop = t - box.clientHeight / 2; } }

let promoCb = null;
function askPromo(color, cb) {
  promoCb = cb;
  $('promo').innerHTML = ['q', 'r', 'b', 'n'].map(p => `<button data-p="${p}" aria-label="${PN[p]}"><svg viewBox="0 0 40 40"><use href="#${color}${p}"/></svg></button>`).join('');
  $('dPromo').classList.remove('hide');
}
$('promo').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('dPromo').classList.add('hide'); promoCb && promoCb(b.dataset.p); };

function userMove(mv) {
  if (mode === 'review' || !G || G.over || G.thinking) return;
  if (mv.promotion === 'ask') return askPromo(G.color, p => userMove({ from: mv.from, to: mv.to, promotion: p }));
  let m; try { m = G.g.move(mv); } catch { play('illegal'); return; }
  afterMove(m, true);
}
function afterMove(m, byUser) {
  moveSound(m);
  const ply = G.g.history().length - 1;
  renderLive(m);
  if (mode === 'coach' && byUser) coachComment(m, ply);
  else if (mode === 'bot' && byUser && m.captured && ['q', 'r'].includes(m.captured)) botSay(pick(['¡Ay! No vi eso.', 'Uy, mi pieza...', 'Bien visto.'], ply));
  if (checkEnd()) return;
  if (byUser) setTimeout(botMove, 250);
  else if (mode === 'coach') evalCached(G.g.fen());
}
function botSay(t) { if (mode === 'bot') { $('say').textContent = t; } }

async function chooseBotMove(fen, bot) {
  const g = new Chess(fen), legal = g.moves({ verbose: true });
  if (legal.length === 1) return { from: legal[0].from, to: legal[0].to, promotion: legal[0].promotion };
  if (bot.book && Math.random() < bot.book) {
    const bk = legal.filter(m => bookInfo(m.after));
    if (bk.length && +fen.split(' ')[5] < 15) { const m = bk[Math.floor(Math.random() * bk.length)]; return { from: m.from, to: m.to, promotion: m.promotion }; }
  }
  if (bot.rnd && Math.random() < bot.rnd) { const m = legal[Math.floor(Math.random() * legal.length)]; return { from: m.from, to: m.to, promotion: m.promotion }; }
  const L = await botE().analyze(fen, { depth: bot.depth, multipv: bot.temp ? 5 : 1 });
  const lines = Object.values(L).filter(l => l.pv && l.pv[0]);
  if (!lines.length) { const m = legal[0]; return { from: m.from, to: m.to, promotion: m.promotion }; }
  const v = l => l.mate != null ? (l.mate > 0 ? 10000 - l.mate * 10 : -10000 - l.mate * 10) : l.cp;
  let pickL = lines[0];
  if (bot.temp) {
    const best = Math.max(...lines.map(v));
    const ws = lines.map(l => Math.exp(-(best - v(l)) / bot.temp)); const tot = ws.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot; for (let i = 0; i < lines.length; i++) { r -= ws[i]; if (r <= 0) { pickL = lines[i]; break; } }
  }
  const u = pickL.pv[0]; return { from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] };
}
async function botMove() {
  if (!G || G.over || G.dead || G.g.turn() === G.color) return;
  const myG = G; G.thinking = true; renderLive();
  const t0 = performance.now();
  const mv = await chooseBotMove(G.g.fen(), G.bot);
  const wait = Math.max(0, 350 + Math.random() * 600 - (performance.now() - t0));
  await new Promise(r => setTimeout(r, wait));
  if (myG !== G || G.dead || G.over) return;
  G.thinking = false;
  let m; try { m = G.g.move(mv); } catch { G.thinking = false; renderLive(); return; }
  if (G.view != null) G.view = null;
  afterMove(m, false);
}

async function coachComment(m, ply) {
  const myG = G; const before = await evalCached(m.before), after = await evalCached(m.after);
  if (myG !== G || G.dead) return;
  let prevLoss = 0;
  if (ply > 0) { const pm = G.g.history({ verbose: true })[ply - 1]; const pb = G.evals.get(pm.before), pa = G.evals.get(pm.after); if (pb && pa) { const [b1, a1] = await Promise.all([pb, pa]); prevLoss = Math.max(0, forC(b1.s, pm.color) - forC(a1.s, pm.color)); } }
  let inBook = true; const hist = G.g.history({ verbose: true }); for (let i = 0; i <= ply; i++) if (!bookInfo(hist[i].after)) { inBook = false; break; }
  const x = classify(m, ply, before, after, prevLoss, inBook);
  G.cls[ply] = x;
  const bk = bookInfo(m.after);
  const txt = coachText(x, null, G.color, bk && bk.name ? openingEs(bk.name) : '');
  if (G.view == null) renderLive();
  $('who').innerHTML = `<span class="cls"><span class="dot" style="background:${CLS[x.k].c}">${CLS[x.k].s}</span>${esc(san(m.san))} · ${CLS[x.k].n}</span>`;
  $('say').textContent = txt; $('ai').textContent = ''; chat = [];
  if (S.voice === 'all' || (S.voice === 'key' && isKey(x.k)) || (S.voice === 'key' && x.k === 'brilliant')) speak(txt);
}

$('bHint').onclick = async () => {
  if (!G || G.over || G.g.turn() !== G.color) return;
  $('say').textContent = 'Déjame mirar…';
  const e = await evalCached(G.g.fen()); if (!e.pv || !e.pv[0]) return;
  G.hints++;
  const u = e.pv[0], m = pvSan(G.g.fen(), [u])[0];
  board.set(board.fen, { last: board.last, arrows: [{ from: u.slice(0, 2), to: u.slice(2, 4), c: 'var(--best)' }] });
  board.interactive = true;
  const t = `Mira esta idea: ${san(m.san)}. ${m.captured ? 'Captura ' + PN[m.captured] + '.' : m.san.includes('+') ? 'Da jaque.' : 'Piensa qué amenaza crea.'}`;
  $('say').textContent = t; speak(t);
};
$('bUndo').onclick = () => {
  if (!G || G.thinking || mode === 'review') return;
  if (G.over) { G.over = false; $('playCtrls').classList.remove('hide'); $('endCtrls').classList.add('hide'); }
  const g = G.g; if (!g.history().length) return;
  g.undo(); if (g.turn() !== G.color && g.history().length) g.undo();
  delete G.cls[g.history().length]; delete G.cls[g.history().length + 1];
  G.view = null; play('move'); renderLive();
  if (g.turn() !== G.color) setTimeout(botMove, 400);
};
$('bResign').onclick = () => {
  if (!G || G.over) return;
  if (!G.resignArm) { G.resignArm = true; $('bResign').textContent = '¿Seguro? Pulsa otra vez'; setTimeout(() => { if (G) G.resignArm = false; $('bResign').textContent = 'Rendirse'; }, 3000); return; }
  $('bResign').textContent = 'Rendirse';
  endGame(G.color === 'w' ? '0-1' : '1-0', 'Te rendiste');
};
$('bNewGame').onclick = () => { pickMode = mode === 'coach' ? 'coach' : 'bot'; go(pickMode === 'coach' ? 'coach' : 'bots'); };
$('bAgain').onclick = () => G && startGame(mode === 'review' ? 'bot' : mode, G.bot, G.color);

function checkEnd() {
  const g = G.g; if (!g.isGameOver()) return false;
  if (g.isCheckmate()) endGame(g.turn() === 'w' ? '0-1' : '1-0', 'Jaque mate');
  else endGame('1/2-1/2', g.isStalemate() ? 'Rey ahogado' : g.isThreefoldRepetition() ? 'Triple repetición' : g.isInsufficientMaterial() ? 'Material insuficiente' : 'Tablas');
  return true;
}
function endGame(result, why) {
  G.over = true; G.g.setHeader('Result', result); G.result = result;
  board.interactive = false; play('end');
  const won = (result === '1-0' && G.color === 'w') || (result === '0-1' && G.color === 'b');
  const draw = result === '1/2-1/2';
  $('endTitle').textContent = draw ? 'Tablas' : won ? '¡Ganaste!' : `Ganó ${G.bot.name}`;
  $('endTxt').textContent = why + '. Revisa la partida para ver tus mejores momentos y qué mejorar.';
  $('dEnd').classList.remove('hide');
  $('playCtrls').classList.add('hide'); $('endCtrls').classList.remove('hide');
  if (mode === 'bot') $('say').textContent = draw ? 'Tablas. Buena pelea.' : won ? G.bot.lose : G.bot.win;
  else { const t = draw ? 'Tablas. Vamos a revisar la partida juntos.' : won ? '¡Felicidades, ganaste! Revisemos qué hiciste bien.' : 'Esta vez no salió. Revisemos la partida para aprender.'; $('say').textContent = t; speak(t); }
}
$('dClose').onclick = () => $('dEnd').classList.add('hide');
$('dReview').onclick = () => { $('dEnd').classList.add('hide'); reviewPlayed(); };
$('bReview').onclick = () => reviewPlayed();

async function reviewPlayed() {
  if (!G) return;
  const pgn = G.g.pgn();
  const cache = G.evals;
  $('say').textContent = 'Analizando la partida completa…'; $('who').textContent = P().name;
  $('cAv').innerHTML = coachAv();
  try { await analyzeAndOpen(pgn, { me: G.color, mode: G.mode || mode, bot: G.bot.id, cache, depth: 14, progress: (i, n) => { $('say').textContent = `Analizando posición ${i} de ${n}…`; } }); }
  catch (e) { $('say').textContent = e.message || 'No pude analizar la partida.'; }
}

/* ================= Analizar ================= */
async function analyzePositions(fens, { depth, cache, progress }) {
  const pos = [];
  for (let i = 0; i < fens.length; i++) {
    let p = null;
    if (cache && cache.has(fens[i])) { try { p = await cache.get(fens[i]); } catch { p = null; } }
    if (!p) p = await evalPos(ana(), fens[i], depth);
    pos.push(p); progress && progress(i + 1, fens.length);
  }
  return pos;
}
function parsePgn(text) {
  const g = new Chess();
  try { g.loadPgn(text.trim()); } catch { throw new Error('No pude leer ese PGN. Revisa que esté completo.'); }
  const hist = g.history({ verbose: true });
  if (!hist.length) throw new Error('Esa partida no tiene jugadas.');
  return { h: g.getHeaders(), hist, fens: [hist[0].before, ...hist.map(m => m.after)] };
}
function buildReview(pgn, pos, me) {
  const { h, hist, fens } = parsePgn(pgn);
  let inBook = true, opening = '';
  const moves = hist.map((m, i) => {
    const bk = bookInfo(m.after); if (!bk) inBook = false; else if (bk.name) opening = bk.name;
    const prev = i > 0 ? Math.max(0, forC(pos[i - 1].s, hist[i - 1].color) - forC(pos[i].s, hist[i - 1].color)) : 0;
    return classify(m, i, pos[i], pos[i + 1], prev, inBook && !!bk);
  });
  if (!me) {
    const u = (S.user || '').toLowerCase().trim(), n = (S.name || '').toLowerCase().trim();
    for (const c of ['White', 'Black']) { const v = (h[c] || '').toLowerCase(); if (v && (v === u || v === n)) me = c === 'White' ? 'w' : 'b'; }
  }
  return { pgn, h, fens, pos, moves, me, opening: openingEs(opening), stats: { w: summary(moves, 'w'), b: summary(moves, 'b') } };
}
async function analyzeAndOpen(pgn, { me = null, mode: md = 'analisis', bot = null, cache = null, depth = 14, progress }) {
  await loadBook();
  const { fens } = parsePgn(pgn);
  const pos = await analyzePositions(fens, { depth, cache, progress });
  const rv = buildReview(pgn, pos, me);
  const meC = rv.me || 'w';
  const rec = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(), w: rv.h.White || 'Blancas', b: rv.h.Black || 'Negras', r: rv.h.Result || '*', me: rv.me, acc: +rv.stats[meC].acc.toFixed(1), opening: rv.opening, mode: md, bot, pgn,
    pos: JSON.stringify(pos.map(p => ({ s: p.s, s2: p.s2, pv: p.pv && p.pv.slice(0, 8), n: p.n }))) };
  const same = games.find(g => g.pgn === pgn); if (same) rec.id = same.id;
  await saveGame(rec);
  openReview(rv, rec);
}
$('bGo').onclick = async () => {
  const txt = $('pgn').value; $('msg').classList.add('hide');
  if (!txt.trim()) { $('msg').textContent = 'Pega primero el PGN de tu partida.'; $('msg').classList.remove('hide'); return; }
  $('bGo').disabled = $('bSample').disabled = true; $('progWrap').classList.remove('hide'); $('progTxt').textContent = 'Cargando el motor…';
  try { await analyzeAndOpen(txt, { depth: +$('depth').value, progress: (i, n) => { $('prog').style.width = (i / n * 100) + '%'; $('progTxt').textContent = `Analizando posición ${i} de ${n}`; } }); }
  catch (e) { $('msg').textContent = e.message || 'Algo falló al analizar.'; $('msg').classList.remove('hide'); }
  finally { $('bGo').disabled = $('bSample').disabled = false; $('progWrap').classList.add('hide'); $('prog').style.width = '0'; }
};
$('bSample').onclick = () => {
  $('pgn').value = '[Event "Partida de ejemplo"]\n[White "Morphy"]\n[Black "Duque y Conde"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
  $('bGo').click();
};
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', async e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f) return; $('pgn').value = await f.text(); go('analizar'); });

/* ================= Revisión ================= */
function openReview(rv, rec) {
  leaveGame();
  mode = 'review'; R = rv; R.rec = rec; cur = 0; lineView = null; chat = [];
  const botObj = rec && rec.bot ? BOTS.find(b => b.id === rec.bot) : null;
  if (botObj && G) G.dead = true;
  R.bot = botObj;
  board.flip = rv.me === 'b'; board.interactive = false;
  ['bHint', 'bUndo'].forEach(id => $(id).classList.add('hide'));
  ['bBest', 'bLine'].forEach(id => $(id).classList.remove('hide'));
  $('playCtrls').classList.add('hide'); $('endCtrls').classList.toggle('hide', !botObj);
  if (botObj) { G = { bot: botObj, color: rv.me || 'w', dead: true }; $('bReview').classList.add('hide'); } else $('bReview').classList.remove('hide');
  $('evalbar').classList.remove('hide'); $('graph').classList.remove('hide'); $('sum').classList.remove('hide');
  $('cAv').innerHTML = coachAv();
  $('opening').textContent = rv.opening ? 'Apertura: ' + rv.opening : '';
  refreshCaps(); renderReviewMoves(); renderSummary(); show(0, false);
  go('partida');
  const me = rv.me || 'w', st = rv.stats[me];
  const intro = `${rv.me ? 'Tu precisión' : 'La precisión de ' + (me === 'w' ? 'blancas' : 'negras')} fue ${st.acc.toFixed(1)}. ${st.cnt.brilliant ? `Tuviste ${st.cnt.brilliant} jugada${st.cnt.brilliant > 1 ? 's' : ''} brillante${st.cnt.brilliant > 1 ? 's' : ''}. ` : ''}${st.cnt.blunder ? `Ojo con ${st.cnt.blunder} garrafal${st.cnt.blunder > 1 ? 'es' : ''}. ` : ''}Recorre la partida con las flechas y te comento cada jugada.`;
  $('say').textContent = intro; speak(intro);
}
function renderReviewMoves() {
  let o = '';
  R.moves.forEach((x, i) => {
    if (x.c === 'w' || i === 0) o += `<span class="n">${Math.ceil((i + 1) / 2)}.</span>`;
    if (i === 0 && x.c === 'b') o += '<span></span>';
    const k = CLS[x.k], dot = !['excellent', 'good', 'best', 'forced'].includes(x.k);
    o += `<button class="mv" data-i="${i + 1}">${dot ? `<span class="dot" style="background:${k.c}">${k.s}</span>` : ''}${esc(san(x.m.san))}</button>`;
  });
  $('moves').innerHTML = o;
}
function reviewPlayers() {
  const h = R.h, bot = R.bot, me = R.me;
  const nm = c => { const n = h[c === 'w' ? 'White' : 'Black'] || (c === 'w' ? 'Blancas' : 'Negras'), e = h[c === 'w' ? 'WhiteElo' : 'BlackElo']; return esc(n) + (e ? ` <small>(${esc(e)})</small>` : '') + (me === c ? ' <small>· tú</small>' : ''); };
  const av = c => bot && me && c !== me ? avatar(bot, 38) : me === c ? meAv() : `<svg class="av" width="38" height="38" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#3c4048"/><use href="#${c}k"/></svg>`;
  setPlayers({ w: nm('w'), b: nm('b'), wAv: av('w'), bAv: av('b'), wInfo: 'Precisión ' + R.stats.w.acc.toFixed(1), bInfo: 'Precisión ' + R.stats.b.acc.toFixed(1) });
}
function show(i, withSound = true) {
  if (mode !== 'review') return;
  const prev = cur; lineView = null; cur = Math.max(0, Math.min(R.moves.length, i));
  const x = R.moves[cur - 1];
  const arrows = [];
  if (x && !['best', 'brilliant', 'great', 'forced', 'book'].includes(x.k) && x.best && x.loss >= 2) arrows.push({ from: x.best.slice(0, 2), to: x.best.slice(2, 4), c: 'var(--best)' });
  board.set(R.fens[cur], { last: x && x.m, arrows, badge: x && CLS[x.k], animate: withSound && cur === prev + 1 && x ? x.m : null });
  if (withSound && cur === prev + 1 && x) moveSound(x.m);
  setEval(R.pos[cur].s); reviewPlayers();
  document.querySelectorAll('#moves .mv').forEach(b => b.classList.toggle('on', +b.dataset.i === cur)); scrollMoves();
  $('ai').textContent = ''; chat = [];
  $('cAv').innerHTML = coachAv();
  if (x) {
    const k = CLS[x.k];
    $('who').innerHTML = `<span class="cls"><span class="dot" style="background:${k.c}">${k.s}</span>${Math.ceil((x.i + 1) / 2)}${x.c === 'w' ? '.' : '…'} ${esc(san(x.m.san))} · ${k.n}</span>`;
    const bk = bookInfo(x.m.after);
    const t = coachText(x, R.pos, R.me, bk && bk.name ? openingEs(bk.name) : R.opening);
    $('say').textContent = t;
    if (withSound && (S.voice === 'all' || (S.voice === 'key' && isKey(x.k)))) speak(t); else if (withSound) stopSpeak();
  } else $('who').textContent = P().name;
  $('bBest').disabled = !(x && x.why.bestSan); $('bLine').disabled = !(R.pos[cur].pv && R.pos[cur].pv.length);
  drawGraph();
}
function drawGraph() {
  const svg = $('graph'); if (!R) return; const W = svg.clientWidth || 500, H = 100, n = R.pos.length - 1 || 1;
  const X = i => i / n * W, Y = p => H - p / 100 * H;
  const pts = R.pos.map((p, i) => `${X(i)},${Y(wW(p.s))}`).join(' ');
  let o = `<rect width="${W}" height="${H}" fill="#2b2d33"/><polygon points="0,${H} ${pts} ${W},${H}" fill="#f3f1ec"/><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#888" stroke-dasharray="3 3"/>`;
  R.moves.forEach(m => { if (['mistake', 'blunder', 'miss', 'brilliant', 'great'].includes(m.k)) o += `<circle cx="${X(m.i + 1)}" cy="${Y(wW(R.pos[m.i + 1].s))}" r="4" fill="${CLS[m.k].c}" stroke="#fff"/>`; });
  o += `<line x1="${X(cur)}" x2="${X(cur)}" y1="0" y2="${H}" stroke="var(--acc)" stroke-width="2"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = o;
}
$('graph').onclick = e => { if (!R) return; const r = $('graph').getBoundingClientRect(); show(Math.round((e.clientX - r.left) / r.width * (R.pos.length - 1)), false); };
const graphRO = new ResizeObserver(() => mode === 'review' && drawGraph()); graphRO.observe($('graph'));

function renderSummary() {
  if (!R) return;
  const S2 = R.stats, h = R.h, me = R.me || 'w', mine = S2[me];
  const rows = ORDER.map(k => `<tr><td><span class="cls"><span class="dot" style="background:${CLS[k].c}">${CLS[k].s}</span>${CLS[k].n}</span></td><td>${S2.w.cnt[k]}</td><td>${S2.b.cnt[k]}</td></tr>`).join('');
  const key = R.moves.filter(m => m.c === me && ['mistake', 'blunder', 'miss'].includes(m.k)).sort((a, b) => b.loss - a.loss).slice(0, 3);
  const good = R.moves.filter(m => m.c === me && ['brilliant', 'great'].includes(m.k)).slice(0, 4);
  const ph = Object.entries(mine.pAcc || {}).filter(([, v]) => v != null);
  const jump = m => `<button class="mv-jump" data-i="${m.i + 1}">${Math.ceil((m.i + 1) / 2)}. ${esc(san(m.m.san))} · ${CLS[m.k].n}</button>`;
  $('sum').innerHTML = `
    <h3 style="margin-bottom:12px">Resumen de la partida</h3>
    <div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:6px">
      <div><div class="big">${S2.w.acc.toFixed(1)}</div><small>Precisión de ${esc(h.White || 'Blancas')}</small></div>
      <div><div class="big">${S2.b.acc.toFixed(1)}</div><small>Precisión de ${esc(h.Black || 'Negras')}</small></div>
    </div>
    <p style="color:var(--mute);font-size:14px;margin:0 0 10px">Nivel de juego estimado en esta partida: ${R.me ? 'tú' : (me === 'w' ? 'blancas' : 'negras')} ≈ ${estRating(mine.acc)} (orientativo)</p>
    <table><thead><tr><th></th><th>Blancas</th><th>Negras</th></tr></thead><tbody>${rows}</tbody></table>
    <h3 style="margin:18px 0 8px">Por fases</h3>
    ${ph.map(([k, v]) => `<div style="margin-bottom:8px">${k[0].toUpperCase() + k.slice(1)} · <b>${v.toFixed(0)}</b><div class="bar"><i style="width:${v}%"></i></div></div>`).join('')}
    ${key.length ? `<h3 style="margin:18px 0 8px">Momentos clave para repasar</h3><div class="acts">${key.map(jump).join('')}</div>` : ''}
    ${good.length ? `<h3 style="margin:18px 0 8px">Tus mejores momentos</h3><div class="acts">${good.map(jump).join('')}</div>` : ''}
    <h3 style="margin:18px 0 8px">Qué practicar</h3>
    <ul class="tips">${adviceFor(mine).map(t => `<li>${t}</li>`).join('')}</ul>
    ${sample ? '<div class="acts"><button id="bSumAI" class="pri">Resumen del entrenador</button></div><div class="ai" id="sumAI"></div>' : ''}`;
  document.querySelectorAll('.mv-jump').forEach(b => b.onclick = () => { show(+b.dataset.i, false); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  if (sample) $('bSumAI').onclick = summaryAI;
}
function adviceFor(st) {
  const t = [], tg = st.tags || {}, c = st.cnt;
  if (tg.hang) t.push('Dejaste piezas sin defensa. Antes de cada jugada, mira qué capturas tiene tu rival después de tu movimiento.');
  if (tg.mate) t.push('Permitiste un mate. Revisa la seguridad de tu rey: casillas débiles, columnas abiertas y jaques del rival.');
  if (tg.missMate) t.push('Se te escapó un mate. Practica problemas de mate en 2 y 3 y busca siempre jaques primero.');
  if (tg.missCap) t.push('No viste material gratis. Revisa cada turno: jaques, capturas y amenazas, en ese orden.');
  if (c.miss) t.push('Cuando el rival falle, detente: busca la jugada que castiga su error antes de seguir tu plan.');
  const worst = Object.entries(st.pAcc || {}).filter(([, v]) => v != null).sort((a, b) => a[1] - b[1])[0];
  if (worst && worst[1] < 75) t.push(`Tu fase más floja fue ${worst[0]} (${worst[1].toFixed(0)}). ${worst[0] === 'apertura' ? 'Repasa principios: desarrollo, centro y enroque pronto.' : worst[0] === 'final' ? 'Practica finales básicos: rey activo y peones pasados.' : 'Antes de mover, piensa un plan: qué pieza está peor y cómo mejorarla.'}`);
  if (!t.length) t.push('¡Partida muy limpia! Sube la dificultad: juega contra un bot más fuerte.');
  return t;
}

// navegación
$('moves').onclick = e => {
  const b = e.target.closest('.mv'); if (!b) return;
  if (mode === 'review') show(+b.dataset.i, false);
  else if (G) { const n = G.g.history().length; G.view = +b.dataset.i === n ? null : +b.dataset.i; renderLive(); }
};
function nav(d) {
  if (mode === 'review') { if (lineView) return stepLine(d); if (d === -99) return show(0, false); if (d === 99) return show(R.moves.length, false); return show(cur + d); }
  if (!G) return; const n = G.g.history().length; let v = G.view == null ? n : G.view;
  v = d === -99 ? 0 : d === 99 ? n : Math.max(0, Math.min(n, v + d));
  const was = G.view == null ? n : G.view;
  G.view = v === n ? null : v; renderLive(d === 1 && v === was + 1 ? G.g.history({ verbose: true })[v - 1] : null);
  if (d === 1 && v === was + 1) moveSound(G.g.history({ verbose: true })[v - 1]);
}
$('bFirst').onclick = () => nav(-99); $('bPrev').onclick = () => nav(-1); $('bNext').onclick = () => nav(1); $('bLast').onclick = () => nav(99);
$('bFlip').onclick = () => { board.flip = !board.flip; if (mode === 'review') { show(cur, false); } else if (G) renderLive(); };
document.addEventListener('keydown', e => {
  if (view !== 'game' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); nav(1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); nav(-1); }
});
$('bBest').onclick = () => {
  const x = R && R.moves[cur - 1]; if (!x || !x.best) return;
  board.set(R.fens[cur - 1], { arrows: [{ from: x.best.slice(0, 2), to: x.best.slice(2, 4), c: 'var(--best)' }] });
  setEval(R.pos[cur - 1].s);
  const t = `Desde la posición anterior, la mejor era ${san(x.why.bestSan)}. Línea del motor: ${x.why.bestLine.map(san).join(' ')}.`;
  $('say').textContent = t; speak(t, true);
};
$('bLine').onclick = () => { const p = R && R.pos[cur]; if (!p || !p.pv) return; lineView = { line: pvSan(R.fens[cur], p.pv, 10), k: 0 }; stepLine(1); };
function stepLine(d) {
  lineView.k = Math.max(0, Math.min(lineView.line.length, lineView.k + d));
  if (lineView.k === 0) return show(cur, false);
  const m = lineView.line[lineView.k - 1];
  board.set(m.after, { last: m, animate: d === 1 ? m : null }); if (d === 1) moveSound(m);
  $('say').textContent = `Línea del motor (${lineView.k}/${lineView.line.length}): ${lineView.line.map((x, j) => j === lineView.k - 1 ? '[' + san(x.san) + ']' : san(x.san)).join(' ')}. Usa ‹ › para moverte; « vuelve a la partida.`;
}

/* ================= Entrenador con IA (texto y voz) ================= */
function context() {
  const p = P();
  let c = `Eres ${p.name}, entrenador de ajedrez: ${p.desc}. Hablas en español, tuteas y explicas para un aficionado que quiere aprender. Tu respuesta se leerá en voz alta: frases naturales, sin listas, sin títulos, sin símbolos. Usa solo los datos del motor que te doy: no inventes jugadas ni variantes. Escribe las jugadas en notación ${S.nota === 'es' ? 'española (R, D, T, A, C)' : 'inglesa'}. Sé breve: 2 a 5 frases.\n\n`;
  if (mode === 'review') {
    const x = R.moves[cur - 1];
    const list = R.moves.slice(0, cur).map((m, j) => (m.c === 'w' ? Math.ceil((j + 1) / 2) + '. ' : '') + m.m.san).join(' ');
    c += `Partida: ${R.h.White || 'Blancas'} vs ${R.h.Black || 'Negras'}. ${R.me ? 'El alumno juega con ' + (R.me === 'w' ? 'blancas' : 'negras') + '.' : ''}${R.opening ? ' Apertura: ' + R.opening + '.' : ''}\nJugadas: ${list || '(inicio)'}\nFEN: ${R.fens[cur]}\nEvaluación (desde blancas): ${fmt(R.pos[cur].s)}\n`;
    if (x) c += `Última jugada: ${x.m.san}, clasificada "${CLS[x.k].n}" (pierde ${x.loss.toFixed(1)} puntos de probabilidad de ganar). Antes: ${fmt(R.pos[cur - 1].s)}. Mejor según el motor: ${x.why.bestSan || '?'} (línea: ${x.why.bestLine.join(' ')}). Mejor respuesta del rival tras la jugada: ${x.why.reply.join(' ') || '-'}.\n`;
    else if (R.pos[cur].pv) c += `Línea del motor: ${pvSan(R.fens[cur], R.pos[cur].pv).map(m => m.san).join(' ')}\n`;
  } else if (G) {
    const hist = G.g.history({ verbose: true }); const lastI = hist.length - 1;
    c += `Partida en curso: el alumno juega con ${G.color === 'w' ? 'blancas' : 'negras'} contra un bot de nivel ${G.bot.elo}. NO le digas directamente la mejor jugada a menos que la pida; dale ideas.\nJugadas: ${G.g.history().map((m, j) => (j % 2 === 0 ? j / 2 + 1 + '. ' : '') + m).join(' ') || '(inicio)'}\nFEN: ${G.g.fen()}\nLe toca a: ${G.g.turn() === 'w' ? 'blancas' : 'negras'}\n`;
    const lc = [...Array(hist.length).keys()].reverse().map(i => G.cls[i]).find(Boolean);
    if (lc) c += `Última jugada del alumno: ${lc.m.san}, clasificada "${CLS[lc.k].n}". Mejor era: ${lc.why.bestSan || '?'}. Respuesta del rival que amenaza: ${lc.why.reply.slice(0, 3).join(' ')}.\n`;
    const e = G.evals.get(G.g.fen());
    if (e && e._v) c += `Evaluación actual: ${fmt(e._v.s)}; línea del motor: ${pvSan(G.g.fen(), e._v.pv).map(m => m.san).join(' ')}\n`;
  }
  return c;
}
async function askAI(question) {
  if (!sample) return;
  const out = $('ai');
  if (G && G.evals && mode !== 'review') { const p = G.evals.get(G.g.fen()); if (p) { try { const v = await p; p._v = v; } catch {} } }
  const msgs = chat.length ? [...chat, { role: 'user', content: question }] : [{ role: 'user', content: context() + '\nPregunta del alumno: ' + question }];
  out.textContent = 'Pensando…';
  try {
    const r = await sample(msgs, { cache: false, onText: ({ text }) => { out.textContent = text; } });
    out.textContent = r.text; chat = [...msgs, { role: 'assistant', content: r.text }];
    if (S.voice !== 'off') speak(r.text, true);
  } catch (e) {
    out.textContent = e && e.code === 'rate_limited' ? 'Has hecho muchas preguntas seguidas. Espera un poco.' : e && e.code === 'not_granted' ? 'El entrenador por IA no está disponible aquí.' : 'No pude responder ahora.';
  }
}
$('bMore').onclick = () => askAI(mode === 'review' ? (R.moves[cur - 1] ? 'Explícame esta jugada: qué idea tenía, por qué recibe esa clasificación y qué debo aprender.' : 'Explícame la idea principal de esta posición.') : '¿Qué debería pensar en esta posición? Dame ideas y planes, sin decirme la jugada exacta.');
$('askF').onsubmit = e => { e.preventDefault(); const q = $('askI').value.trim(); if (!q) return; $('askI').value = ''; askAI(q); };
async function summaryAI() {
  const me = R.me || 'w', st = R.stats[me], p = P();
  const key = R.moves.filter(m => m.c === me && m.loss >= 10).map(m => `${Math.ceil((m.i + 1) / 2)}. ${m.m.san} (${CLS[m.k].n}, mejor: ${m.why.bestSan || '?'})`).join('; ');
  const prompt = `Eres ${p.name}, entrenador de ajedrez: ${p.desc}. En español y tuteando, da al alumno un resumen hablado de su partida en 4 a 7 frases naturales (se leerá en voz alta, sin listas): qué hizo bien, sus errores clave y 2 consejos concretos. No inventes jugadas: usa solo estos datos.\nPartida: ${R.h.White || 'Blancas'} vs ${R.h.Black || 'Negras'}, resultado ${R.h.Result || '?'}. Apertura: ${R.opening || 'desconocida'}. El alumno juega con ${me === 'w' ? 'blancas' : 'negras'}.\nPrecisión: ${st.acc.toFixed(1)}. Por fases: ${Object.entries(st.pAcc).filter(([, v]) => v != null).map(([k, v]) => k + ' ' + v.toFixed(0)).join(', ')}.\nConteo: ${ORDER.filter(k => st.cnt[k]).map(k => CLS[k].n + ' ' + st.cnt[k]).join(', ')}.\nErrores clave: ${key || 'ninguno grave'}.\nJugadas: ${R.moves.map((m, j) => (m.c === 'w' ? Math.ceil((j + 1) / 2) + '. ' : '') + m.m.san).join(' ')}`;
  const out = $('sumAI'); out.textContent = 'Pensando…';
  try { const r = await sample(prompt, { onText: ({ text }) => { out.textContent = text; } }); out.textContent = r.text; speak(r.text, true); }
  catch (e) { out.textContent = e && e.code === 'rate_limited' ? 'Espera un poco y vuelve a intentarlo.' : 'No pude generar el resumen ahora.'; }
}
// micrófono: hablarle al entrenador
let listening = false, dictWired = false;
$('bMic').onclick = () => {
  if (!dict) return;
  if (!dictWired) {
    dictWired = true;
    dict.onPartial(({ text }) => { $('askI').value = text; });
    dict.onFinal(({ text }) => { $('askI').value = text; });
    dict.onState(({ state }) => {
      listening = state === 'listening'; $('bMic').classList.toggle('on', listening); $('bMic').textContent = listening ? 'Escuchando…' : 'Hablar';
      if (!listening && $('askI').value.trim()) $('askF').requestSubmit();
    });
  }
  if (listening) { dict.stop().catch(() => {}); return; }
  stopSpeak();
  $('askI').value = '';
  dict.start().catch(e => { if (e && e.code === 'not_granted') { dict = null; refreshCaps(); toast('El micrófono no está permitido. Puedes escribir tu pregunta.'); } });
};

/* ================= Historial ================= */
let histSort = 'date', delArm = null;
$('histSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; histSort = b.dataset.s; [...$('histSeg').children].forEach(x => x.classList.toggle('on', x === b)); renderHist(); };
function resultFor(g) { if (!g.me || !g.r || g.r === '*') return null; if (g.r === '1/2-1/2') return 'T'; return (g.r === '1-0') === (g.me === 'w') ? 'G' : 'P'; }
function renderHist() {
  const list = [...games].sort(histSort === 'best' ? (a, b) => (b.acc || 0) - (a.acc || 0) : (a, b) => (b.ts || 0) - (a.ts || 0));
  $('histNote').textContent = games.length ? `${games.length} partida${games.length > 1 ? 's' : ''} analizada${games.length > 1 ? 's' : ''}${games.length > 1 ? ', guardadas' : ', guardada'}${db ? ' en tu cuenta.' : ' en este navegador.'}` : '';
  if (!list.length) { $('hist').innerHTML = '<div class="card">Aún no has analizado partidas. Juega contra un bot o pega una partida en <b>Analizar partida</b>.</div>'; return; }
  const MODE = { analisis: 'Analizada', bot: 'Contra bot', coach: 'Con entrenador' };
  $('hist').innerHTML = list.map((g, i) => {
    const r = resultFor(g), rc = r === 'G' ? 'var(--best)' : r === 'P' ? 'var(--blunder)' : r === 'T' ? 'var(--forced)' : '#4a4f59';
    const d = new Date(g.ts || Date.now());
    return `<div class="hrow">
      <span class="res" style="background:${rc}" title="${r === 'G' ? 'Ganada' : r === 'P' ? 'Perdida' : r === 'T' ? 'Tablas' : 'Resultado'}">${histSort === 'best' ? i + 1 : (r || '·')}</span>
      <span class="t"><b>${esc(g.w)} vs ${esc(g.b)}</b><small>${esc(d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }))} · ${esc(MODE[g.mode] || 'Analizada')}${g.opening ? ' · ' + esc(g.opening) : ''} · ${esc(g.r || '')}</small></span>
      <span class="acc">${(+g.acc || 0).toFixed(1)}<small>precisión</small></span>
      <span style="display:flex;gap:6px"><button data-open="${esc(g.id)}" class="pri">Ver</button><button data-del="${esc(g.id)}" aria-label="Borrar">${delArm === g.id ? '¿Borrar?' : 'Borrar'}</button></span>
    </div>`;
  }).join('');
}
$('hist').onclick = async e => {
  const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
  if (d) { if (delArm === d.dataset.del) { delArm = null; await deleteGame(d.dataset.del); } else { delArm = d.dataset.del; setTimeout(() => { delArm = null; if (view === 'historial') renderHist(); }, 3000); } renderHist(); return; }
  if (!o) return;
  const g = games.find(x => x.id === o.dataset.open); if (!g) return;
  try { await loadBook(); const pos = typeof g.pos === 'string' ? JSON.parse(g.pos) : g.pos; openReview(buildReview(g.pgn, pos, g.me), g); }
  catch { toast('No pude abrir esa partida.'); }
};

/* ================= Estadísticas ================= */
function renderStats() {
  const mineOnly = games.filter(g => g.acc && g.me); const gs = [...(mineOnly.length ? mineOnly : games.filter(g => g.acc))].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  if (!gs.length) { $('stats').innerHTML = '<div class="card">Cuando analices partidas, aquí verás tu progreso.</div>'; return; }
  const avg = gs.reduce((s, g) => s + g.acc, 0) / gs.length;
  const last10 = gs.slice(-10), avg10 = last10.reduce((s, g) => s + g.acc, 0) / last10.length;
  const res = { G: 0, P: 0, T: 0 }; gs.forEach(g => { const r = resultFor(g); if (r) res[r]++; });
  const best = gs.reduce((a, b) => (b.acc > a.acc ? b : a));
  const vsBot = {}; gs.filter(g => g.bot).forEach(g => { const r = resultFor(g); const v = vsBot[g.bot] || (vsBot[g.bot] = { G: 0, P: 0, T: 0 }); if (r) v[r]++; });
  const trend = gs.slice(-24);
  $('stats').innerHTML = `
    <div class="kpis">
      <div class="card"><div class="big">${avg10.toFixed(1)}</div><small>Precisión media (últimas ${last10.length})</small></div>
      <div class="card"><div class="big">≈ ${estRating(avg10)}</div><small>Nivel estimado (orientativo)</small></div>
      <div class="card"><div class="big">${gs.length}</div><small>Partidas analizadas</small></div>
      <div class="card"><div class="big">${res.G}/${res.T}/${res.P}</div><small>Ganadas / tablas / perdidas</small></div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Tu precisión, partida a partida</h3><div class="trend">${trend.map(g => `<i style="height:${Math.max(3, g.acc)}%" title="${(g.acc).toFixed(1)}"></i>`).join('')}</div><small style="color:var(--mute)">Media total: ${avg.toFixed(1)} · Mejor partida: ${esc(best.w)} vs ${esc(best.b)} (${best.acc.toFixed(1)})</small></div>
    ${Object.keys(vsBot).length ? `<div class="card" style="margin-top:14px"><h3 style="margin-bottom:8px">Contra los bots</h3><table><thead><tr><th>Bot</th><th>Ganadas</th><th>Tablas</th><th>Perdidas</th></tr></thead><tbody>${BOTS.filter(b => vsBot[b.id]).map(b => `<tr><td>${b.name} (${b.elo >= 2700 ? 'Maestro' : b.elo})</td><td>${vsBot[b.id].G}</td><td>${vsBot[b.id].T}</td><td>${vsBot[b.id].P}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}

/* ================= Ajustes ================= */
$('sPersona').innerHTML = Object.entries(PERSONAS).map(([k, p]) => `<option value="${k}">${p.name}: ${p.desc.split(',')[0]}</option>`).join('');
$('hSet').onclick = () => {
  $('sName').value = S.name; $('sUser').value = S.user; $('sPersona').value = S.persona; $('sVoice').value = S.voice; $('sTheme').value = S.theme; $('sNota').value = S.nota; $('sSound').value = S.sound ? '1' : '0';
  $('dSet').classList.remove('hide');
};
$('bSetOk').onclick = () => {
  Object.assign(S, { name: $('sName').value.trim(), user: $('sUser').value.trim(), persona: $('sPersona').value, voice: $('sVoice').value, theme: $('sTheme').value, nota: $('sNota').value, sound: $('sSound').value === '1' });
  saveS(); applyTheme(); $('dSet').classList.add('hide');
  homeBoard.draw();
  if (mode === 'review' && view === 'game') { renderReviewMoves(); show(cur, false); renderSummary(); } else if (G && view === 'game') renderLive();
};

route();
