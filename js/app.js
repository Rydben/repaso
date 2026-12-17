import { Chess, Engine, Board, esc, evalPos, classify, summary, CLS, ORDER, fmt, wW, forC, pvSan, loadBook, bookInfo, openingEs, play, moveSound, sound, THEMES, estRating, whyBest, unlockAudio, kfOf } from './core.js';

const $ = id => document.getElementById(id);
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
};
const toast = (t, ms = 2600) => { const el = $('toast'); el.textContent = t; el.classList.remove('hide'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hide'), ms); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ================= Ajustes ================= */
const S = Object.assign({ name: '', user: ls.get('rp_user', ''), persona: 'lia', voice: 'key', voiceName: '', theme: 'pizarra', nota: ls.get('rp_nota', 'es'), sound: true,
  showEval: true, postSummary: true, showTimes: true, showIcons: true }, ls.get('rp2_set', {}));
if (S.persona === 'bruno') S.persona = 'elena'; if (S.persona === 'chispa') S.persona = 'rayo';

// Entrenadores: estilos originales (no imitan a personas reales).
const PERSONAS = {
  lia: { name: 'Lía', tag: 'Profesora paciente', col: '#2f8fb0', hair: '#5a3825', face: 0, voice: 'airy', rate: 1, pitch: 1.05,
    desc: 'paciente y cálida, como una profesora que celebra cada avance y explica con calma',
    good: ['¡Muy bien!', 'Así se hace.', 'Me encanta esta jugada.', 'Bien pensado.', 'Perfecto, sigue así.'],
    ok: ['Jugada sólida.', 'Bien, tranquilo y seguro.', 'Correcto.', 'Sigue el plan.'],
    bad: ['Tranquilo, de esto se aprende.', 'No pasa nada, fíjate en esto.', 'Aquí hay una lección.', 'Vamos a ver qué pasó aquí.'],
    oppGood: ['Tu rival también juega bien.', 'Buena respuesta de tu rival.', 'Tu rival no se deja.'],
    oppBad: ['¡Atención! Tu rival se equivocó.', 'Tu rival acaba de fallar.', 'Aquí tu rival te dio una oportunidad.'],
    end: ['Has hecho un buen trabajo hoy.', 'Cada partida te hace más fuerte.', 'Sigue practicando, vas por buen camino.'] },
  elena: { name: 'Elena', tag: 'Gran Maestra serena', col: '#3c4a7a', hair: '#1d1d1d', face: 1, voice: 'rounded', rate: .97, pitch: .95,
    desc: 'una Gran Maestra serena y precisa, que habla con calma, en frases cortas y técnicas, como una campeona del mundo analizando',
    good: ['Precisa.', 'Exacto, eso es lo correcto.', 'Muy bien calculado.', 'Esa es la jugada.', 'Limpia.'],
    ok: ['Razonable.', 'Jugable.', 'Sin problemas.', 'Natural.'],
    bad: ['Esto es impreciso.', 'Aquí se pierde el hilo.', 'Hay que calcular un poco más.', 'No. Revisemos.'],
    oppGood: ['El rival responde con precisión.', 'Respuesta correcta del rival.', 'Bien jugado por tu oponente.'],
    oppBad: ['El rival comete un error.', 'Esto es una imprecisión del rival.', 'Aquí el rival se equivoca.'],
    end: ['Revisa los momentos críticos con calma.', 'La precisión llega con el cálculo.', 'Buen material para estudiar.'] },
  nico: { name: 'Nico', tag: 'Profe entusiasta', col: '#e0822f', hair: '#7a4a1e', face: 2, voice: 'buttery', rate: 1.06, pitch: 1.05,
    desc: 'un profesor muy entusiasta, que explica principios con energía, usa exclamaciones y anima mucho, como un streamer que enseña ajedrez',
    good: ['¡Eso es! ¡Qué buena!', '¡Mira esto, jugadón!', '¡Así se juega, señoras y señores!', '¡Bravo!', '¡Esa me encanta!'],
    ok: ['Bien, bien.', 'Jugada sensata.', 'Correcto, seguimos.', 'Ok, tiene sentido.'],
    bad: ['¡Uy, uy, uy! Espera, espera.', '¡Nooo! Mira lo que pasa aquí.', 'Ay, aquí se nos escapa algo.', '¡Cuidado con esto!'],
    oppGood: ['¡Uf, tu rival también sabe!', 'Buena del rival, ojo.', 'El rival no regala nada.'],
    oppBad: ['¡Ahí está! ¡El rival se equivocó!', '¡Oportunidad! El rival falló.', '¡Mira lo que acaba de hacer tu rival!'],
    end: ['¡Gran partida para aprender!', '¡A seguir mejorando!', '¡Esto se pone bueno, vamos por más!'] },
  rayo: { name: 'Rayo', tag: 'Campeón de blitz', col: '#7a5bbf', hair: '#e0b22b', face: 3, voice: 'glassy', rate: 1.1, pitch: 1.1,
    desc: 'un campeón de partidas rápidas, seguro de sí mismo, bromista y directo, que comenta rápido y con humor',
    good: ['¡Pum! Rapidito y bueno.', 'Eso es de crack.', 'Nada mal, nada mal.', '¡Toma ya!', 'Eso lo jugaría yo.'],
    ok: ['Normal.', 'Va, va.', 'Pasa.', 'Correcto, siguiente.'],
    bad: ['¡Ay! Eso dolió.', 'El tablero está llorando.', 'Mmm, esto no.', 'Uf, regalito.'],
    oppGood: ['El rival tampoco es manco.', 'Bien del rival.', 'Ok, el rival se defiende.'],
    oppBad: ['¡Regalo del rival!', 'El rival se durmió.', '¡Error del rival, a por él!'],
    end: ['Otra y te va mejor.', 'Practica táctica y vuelve.', 'Nada mal. La próxima, más rápido.'] }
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
if (!S.v3) { if (S.nota === 'es') S.nota = 'fig'; S.v3 = 1; }
// jugada en texto (lo que dice el entrenador): notación española salvo que elijas la inglesa
const san = s => S.nota !== 'en' ? s.replace(/[KQRBN]/g, c => ({ K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' }[c])) : s;
const P = () => PERSONAS[S.persona];
// jugada en la lista: con icono de pieza (como chess.com) o con letras
const mvHtml = s => { if (S.nota === 'fig' && /^[KQRBN]/.test(s)) return `<svg class="fig" viewBox="0 0 40 40" aria-label="${esc(san(s[0]))}"><use href="#w${s[0].toLowerCase()}"/></svg>${esc(s.slice(1))}`; return esc(san(s)); };
// convierte las jugadas dentro de un texto (Nf6 → Cf6) si usas notación española
const sanText = t => S.nota !== 'en' ? t.replace(/\b([KQRBN])(?=[a-h1-8x])/g, c => ({ K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' }[c])) : t;
const whyES = (...a) => sanText(whyBest(...a));
const pick = (arr, s) => arr[Math.abs(s) % arr.length];
const PN = { p: 'el peón', n: 'el caballo', b: 'el alfil', r: 'la torre', q: 'la dama', k: 'el rey' };
const moveNo = i => Math.ceil((i + 1) / 2);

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
const coachAv = (p = P()) => avatar({ col: p.col, hair: p.hair, face: p.face });
const meAv = () => `<svg class="av" width="38" height="38" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#3c4048"/><use href="#wp" x="0" y="0"/></svg>`;

/* ================= Capacidades (Claude, voz, base de datos) ================= */
let sample = null, tts = null, dict = null, db = null, uid = null, desktop = null;
const synth = (() => { try { return window.speechSynthesis || null; } catch { return null; } })();
// Elige la voz en español más natural disponible en el dispositivo.
function voiceScore(v) {
  let s = 0; const n = v.name.toLowerCase();
  if (/natural|neural|online/.test(n)) s += 6; if (/premium|enhanced|mejorad|siri/.test(n)) s += 5; if (/google/.test(n)) s += 3;
  if (/(us|mx|419)/i.test(v.lang)) s += 1; if (/compact|espeak/.test(n)) s -= 4; return s;
}
const esVoices = () => synth ? synth.getVoices().filter(v => /^es/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a)) : [];
const curVoice = () => { const vs = esVoices(); return vs.find(v => v.name === S.voiceName) || vs[0] || null; };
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
    const st = await desktop.install.state(); const b = $('hInstall');
    if (st === 'available') { b.textContent = 'Instalar app'; b.classList.remove('hide'); b.onclick = () => desktop.install.request().catch(() => {}); }
    else if (st === 'installed' && desktop.install.open) { b.textContent = 'Abrir app'; b.classList.remove('hide'); b.onclick = () => desktop.install.open().catch(() => {}); }
  } catch {}
}
function refreshCaps() {
  $('bMore').classList.toggle('hide', !(mode === 'review' || (sample && mode === 'coach')));
  $('askF').classList.toggle('hide', !sample || mode === 'bot');
  $('bMic').classList.toggle('hide', !dict);
  $('bSpeak').classList.toggle('hide', !(tts || synth) || mode === 'bot');
  if (mode === 'review') renderSummary();
}

/* ================= Voz ================= */
let speakId = 0;
function stopSpeak() { speakId++; if (tts) try { tts.stop(); } catch {} if (synth) try { synth.cancel(); } catch {} }
function speakable(t) {
  const L = S.nota === 'es' ? { R: 'rey', D: 'dama', T: 'torre', A: 'alfil', C: 'caballo' } : { K: 'rey', Q: 'dama', R: 'torre', B: 'alfil', N: 'caballo' };
  return t.replace(/Evaluación:[^.]*\.[^.]*\./g, '').replace(/Evaluación:.*$/s, '').replace(/[★✓□]/g, '').replace(/\(\s*\)/g, '')
    .replace(/\bO-O-O\b/g, 'enroque largo').replace(/\bO-O\b/g, 'enroque corto')
    .replace(/\b([KQRBNDTAC])?([a-h])?([1-8])?(x)?([a-h][1-8])(=([QRBNDTAC]))?([+#])?/g, (m, p, f, r, x, to, _, pr, ck) => {
      if (p && !L[p]) return m;
      let s = (p ? L[p] + ' ' : '') + (f && !p ? f + ' ' : '') + (x ? 'por ' : '') + to;
      if (pr) s += ' corona ' + (L[pr] || pr); if (ck === '+') s += ', jaque'; if (ck === '#') s += ', jaque mate';
      return s;
    }).replace(/\s+/g, ' ').trim();
}
function setSpeaking(on) { const a = $('cAv').firstChild; if (a && a.classList) a.classList.toggle('speaking', on); }
// Devuelve una promesa que se resuelve cuando termina de hablar.
async function speak(text, force = false) {
  if (!(tts || synth) || (!force && S.voice === 'off')) return;
  const say = speakable(text).slice(0, 1900); if (!say) return;
  const id = ++speakId; const p = P();
  try {
    setSpeaking(true);
    if (tts) { try { tts.stop(); } catch {} await tts.speak(say, { language: 'es', voice: p.voice }); }
    else {
      synth.cancel();
      // frases por separado: suena más natural y evita cortes en algunos navegadores
      const parts = say.match(/[^.!?¡¿]+[.!?]*|[¡¿][^.!?]+[.!?]*/g) || [say];
      for (const part of parts) {
        if (id !== speakId) break;
        await new Promise(res => {
          const u = new SpeechSynthesisUtterance(part.trim()); const v = curVoice();
          if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-ES';
          u.rate = p.rate; u.pitch = p.pitch; u.onend = u.onerror = res; synth.speak(u); setTimeout(res, 20000);
        });
      }
    }
  } catch (e) { if (e && e.code === 'not_granted') { tts = null; refreshCaps(); } }
  finally { if (id === speakId) setSpeaking(false); }
}
$('bSpeak').onclick = () => speak(($('ai').textContent || $('say').textContent), true);

/* ================= Historial (guardado en tu cuenta) ================= */
let games = [];
const col = () => `data/users/${uid}/lists/games`;
async function loadGames() {
  let list = ls.get('rp2_games', []);
  if (db) {
    try {
      const snap = await Promise.race([db.collection(col()).get(), new Promise((_, r) => setTimeout(() => r(new Error('t')), 10000))]);
      const remote = snap.docs.map(d => { try { return JSON.parse(JSON.stringify(d.data())); } catch { return null; } }).filter(g => g && g.id && g.pgn);
      const ids = new Set(remote.map(g => g.id));
      for (const g of list) if (!ids.has(g.id)) { try { await db.doc(col() + '/' + g.id).set(g); remote.push(g); } catch {} }
      list = remote;
    } catch { /* sin conexión: copia local */ }
  }
  const old = ls.get('rp_hist', null);
  if (old && old.length) {
    const ids = new Set(list.map(g => g.id));
    old.forEach((h, i) => {
      const id = 'v1-' + hash(h.pgn || String(i)); if (ids.has(id)) return;
      const rec = { id, ts: Date.now() - (i + 1) * 60000, w: h.w, b: h.b, r: h.r, me: h.me || null, acc: +h.acc || 0, opening: '', mode: 'analisis', pgn: h.pgn, pos: JSON.stringify(h.pos) };
      list.push(rec); if (db) db.doc(col() + '/' + id).set(rec).catch(() => {});
    });
    try { localStorage.removeItem('rp_hist'); } catch {}
  }
  games = list.map(g => Object.isFrozen(g) ? { ...g } : g);
  persist();
  if (view === 'historial') renderHist();
  if (view === 'estadisticas') renderStats();
}
function persist() { if (!games.length) { ls.set('rp2_games', []); return 0; } for (let k = games.length; k > 0; k = k > 60 ? Math.floor(k * 0.8) : k - 5) if (ls.set('rp2_games', games.slice(0, k))) return k; return 0; }
async function saveGame(rec) {
  if (rec._i) { const { _i, ...r } = rec; rec = r; }
  games = [rec, ...games.filter(g => g.id !== rec.id)];
  if (!saveGame.bulk) persist();
  if (db) { try { await db.doc(col() + '/' + rec.id).set(rec); } catch { toast('No pude guardarla en tu cuenta; queda en este navegador.'); } }
}
async function deleteGame(id) {
  games = games.filter(g => g.id !== id); persist();
  if (db) { try { await db.doc(col() + '/' + id).delete(); } catch {} }
}
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }

/* ================= Navegación ================= */
const VIEWS = ['inicio', 'bots', 'analizar', 'historial', 'estadisticas', 'game'];
let view = 'inicio', mode = null;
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
document.addEventListener('pointerdown', () => unlockAudio(), { once: true });
$('hHist').onclick = () => go('historial');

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
  $('coachSel').innerHTML = Object.entries(PERSONAS).map(([k, p]) => `<option value="${k}">${p.name} · ${p.tag}</option>`).join('');
  $('coachSel').value = S.persona;
  $('botList').innerHTML = BOTS.map(b => `<button class="bot ${b.id === pickBot ? 'on' : ''}" data-bot="${b.id}">${avatar(b, 72)}<b>${b.name}</b><small>${b.elo >= 2700 ? 'Maestro' : b.elo}</small></button>`).join('');
  const b = BOTS.find(b => b.id === pickBot) || BOTS[1];
  if (pickMode === 'coach') {
    $('pickAv').innerHTML = coachAv(); $('pickName').textContent = `${P().name} · ${P().tag}`;
    $('pickLine').textContent = `Jugarás contra ${b.name} (${b.elo >= 2700 ? 'maestro' : b.elo}). Te comentaré cada jugada en voz alta y podrás pedirme pistas o deshacer.`;
  } else { $('pickAv').innerHTML = avatar(b); $('pickName').textContent = `${b.name} · ${b.elo >= 2700 ? 'Maestro' : b.elo}`; $('pickLine').textContent = b.line; }
}
$('botList').onclick = e => { const b = e.target.closest('.bot'); if (!b) return; pickBot = b.dataset.bot; ls.set('rp2_bot', pickBot); renderPick(); };
$('coachSel').onchange = () => { S.persona = $('coachSel').value; saveS(); renderPick(); speak(`Hola, soy ${P().name}. ${pick(P().good, Date.now())}`, true); };
$('colorSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; pickColor = b.dataset.c; [...$('colorSeg').children].forEach(x => x.classList.toggle('on', x === b)); };
$('bStart').onclick = () => startGame(pickMode, BOTS.find(b => b.id === pickBot) || BOTS[1], pickColor === 'r' ? (Math.random() < .5 ? 'w' : 'b') : pickColor);

/* ================= Estado de la vista de partida ================= */
let G = null, R = null, cur = 0, lineView = null, chat = [], explore = null, auto = null, retry = null;
const board = new Board($('board'), { onMove: mv => boardMove(mv), onPremove: pm => { if (G && mode !== 'review') G.premove = pm; } });
function boardMove(mv) { if (mode === 'review') (retry ? retryMove(mv) : exploreMove(mv)); else userMove(mv); }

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
// Piezas que ha capturado el bando c, y su ventaja de material (como en chess.com: ♟♟♞ +3).
function captHtml(fen, c) {
  const START = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const pc = (c, t, n) => `<svg viewBox="0 0 40 40" class="cpi"><use href="#${c}${t}"/></svg>`.repeat(n);
  const bd = fen.split(' ')[0], opp = c === 'w' ? 'b' : 'w';
  let o = '';
  for (const p of ['p', 'b', 'n', 'r', 'q']) { const ch = opp === 'w' ? p.toUpperCase() : p; let n = 0; for (const x of bd) if (x === ch) n++; const miss = Math.max(0, START[p] - n); if (miss) o += `<span class="cp">${pc(opp, p, miss)}</span>`; }
  const md = materialDiff(fen) * (c === 'w' ? 1 : -1);
  return o + (md > 0 ? `<b class="adv">+${md}</b>` : '');
}
function setPlayers({ w, b, wAv, bAv, wInfo = '', bInfo = '' }) {
  const top = board.flip ? 'w' : 'b', fen = board.fen || '';
  const inf = (c, t) => `<span class="caps">${fen ? captHtml(fen, c) : ''}</span>${t ? `<span>${esc(t)}</span>` : ''}`;
  const T = top === 'w' ? [w, wAv, inf('w', wInfo)] : [b, bAv, inf('b', bInfo)], B = top === 'w' ? [b, bAv, inf('b', bInfo)] : [w, wAv, inf('w', wInfo)];
  $('topName').innerHTML = T[0]; $('topAv').innerHTML = T[1]; $('topInfo').innerHTML = T[2];
  $('botName').innerHTML = B[0]; $('botAv').innerHTML = B[1]; $('botInfo').innerHTML = B[2];
}
function leaveGame() { stopAuto(); stopSpeak(); if (botEngine) botEngine.stop(); if (G) G.dead = true; }
const fmtTime = s => s == null ? '' : s < 10 ? (Number.isInteger(s) ? s : s.toFixed(1)) + 's' : s < 60 ? Math.round(s) + 's' : Math.floor(s / 60) + 'm' + String(Math.round(s % 60)).padStart(2, '0');

/* ================= Textos del entrenador ================= */
const BLUE = '#2f86e0'; // flecha de la jugada que debiste hacer
const RED = '#e0453a', GREEN = '#4fa83a'; // amenaza del rival / cómo castigar su error
const PNAME = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
// Tras un error: la respuesta que lo castiga (flecha roja si el error es tuyo, verde si es del rival).
function threatOf(x) {
  if (!x || !['inaccuracy', 'mistake', 'blunder', 'miss'].includes(x.k)) return null;
  const a = R.pos[x.i + 1]; if (!a || !a.pv || !a.pv.length || a.s.end) return null;
  const m = pvSan(R.fens[x.i + 1], a.pv, 1)[0]; if (!m) return null;
  if (x.k === 'inaccuracy' && !m.captured && !/[+#]/.test(m.san)) return null;
  const mine = R.me ? x.c === R.me : true;
  const what = m.captured ? ` y se lleva ${m.captured === 'q' ? 'la' : m.captured === 'r' ? 'la' : 'el'} ${PNAME[m.captured]}` : /#/.test(m.san) ? ': ¡jaque mate!' : /\+/.test(m.san) ? ' con jaque' : '';
  return { m, mine, c: mine ? RED : GREEN,
    text: mine ? `Cuidado, la flecha roja: ahora tu rival puede jugar ${san(m.san)}${what}.` : `La flecha verde muestra cómo castigarlo: ${san(m.san)}${what}.` };
}
const isKey = k => !['best', 'excellent', 'good', 'book', 'forced'].includes(k);
const shortSay = (x, p) => ({ book: 'Teoría.', best: pick(p.good, x.i), excellent: pick(p.ok, x.i), good: pick(p.ok, x.i + 1), forced: 'Forzada.' }[x.k] || '');
// x: jugada clasificada; pos: posiciones evaluadas (o null en juego); me: bando del alumno (o null)
function coachText(x, pos, me, opening, { short = false } = {}) {
  const p = P(), w = x.why, k = x.k, s = x.i;
  const B = w.bestSan ? san(w.bestSan) : null;
  const S2 = san(x.m.san);
  const mine = me ? me === x.c : null;
  const t = [];
  const before = pos ? pos[x.i] : null, after = pos ? pos[x.i + 1] : null;
  const why = before && before.pv && !x.isBest ? whyES(x.m.before, before.pv, x.c, before.s) : '';
  if (mine === false) {
    // jugada del rival: comentario en tercera persona y cómo aprovecharla
    if (k === 'book') t.push(`Tu rival sigue la teoría${opening ? ': ' + opening : ''}.`);
    else if (['brilliant', 'great'].includes(k)) t.push(`¡Ojo! ${S2} es una gran jugada de tu rival.`);
    else if (!isKey(k)) t.push(short ? `${S2}. ${pick(p.oppGood, s)}` : `Tu rival juega ${S2}. ${pick(p.oppGood, s)}`);
    else {
      t.push(`${pick(p.oppBad, s)} ${S2} es ${CLS[k].n.toLowerCase() === 'garrafal' ? 'un error garrafal' : CLS[k].n.toLowerCase() === 'error' ? 'un error' : 'una ' + CLS[k].n.toLowerCase()}.`);
      if (after && after.pv && after.pv[0]) {
        const r = pvSan(x.m.after, after.pv, 1)[0];
        if (r) t.push(`Ahora puedes aprovechar con ${san(r.san)}, ${whyES(x.m.after, after.pv, me, after.s)}.`);
      }
    }
    return t.join(' ');
  }
  const who = mine ? '' : (x.c === 'w' ? 'Las blancas' : 'Las negras');
  switch (k) {
    case 'book': t.push(`Jugada de libro${opening ? ': ' + opening : ''}.`); break;
    case 'brilliant': t.push(pick(p.good, s), `¡Brillante! ${mine ? 'Sacrificas' : who + ' sacrifican'} ${PN[new Chess(x.m.after).get(x.m.to).type]} y la posición lo justifica.`); break;
    case 'great': t.push(pick(p.good, s), 'Gran jugada: era prácticamente la única que mantenía la posición.'); break;
    case 'best': t.push(short ? pick(p.good, s) : pick(p.good, s) + ' Es la mejor jugada.'); break;
    case 'excellent': t.push(short ? pick(p.ok, s) : `Excelente.${B && !x.isBest ? ` Casi tan buena como ${B}.` : ''}`); break;
    case 'good': t.push(short ? pick(p.ok, s) : `Buena, aunque ${B ? B + ' era más precisa' + (why ? ', ' + why : '') : 'había algo más preciso'}.`); break;
    case 'forced': t.push('Jugada forzada: era la única legal.'); break;
    case 'inaccuracy': t.push(pick(p.bad, s), `${S2} es una imprecisión.`); break;
    case 'mistake': t.push(pick(p.bad, s), `${S2} es un error.`); break;
    case 'miss': t.push(pick(p.bad, s), 'Oportunidad perdida: el rival acababa de fallar y no se castigó.'); break;
    case 'blunder': t.push(pick(p.bad, s), `${S2} es un error garrafal.`); break;
  }
  if (['inaccuracy', 'mistake', 'miss', 'blunder'].includes(k)) {
    if (w.allowsMate) t.push(`Permite mate en ${w.allowsMate}: ${w.reply.slice(0, 3).map(san).join(' ')}.`);
    else if (w.loses) t.push(`El rival responde ${san(w.loses.san)} y se lleva ${PN[w.loses.captured]}.`);
    if (w.missedMate && !w.mateStill) t.push(`¡Había mate en ${w.missedMate} con ${B}${pos && !short ? ' (la flecha azul)' : ''}!`);
    else if (w.mateStill) {}
    else if (B) t.push(`Lo mejor era ${B}${why ? ', ' + why : ''}${pos && !short ? ' (la flecha azul)' : ''}.`);
  }
  if (w.mateStill) t.push(`¡Había mate en ${w.missedMate} con ${B}${pos && !short ? ' (la flecha azul)' : ''}! Sigues teniendo mate, pero ahora en ${w.mateStill}${w.loses ? ` y además regalas ${PN[w.loses.captured]}` : ''}.`);
  if (pos && !short) t.push(`Evaluación: ${fmt(pos[x.i].s)} → ${fmt(pos[x.i + 1].s)}.`);
  return t.join(' ');
}

/* ================= Jugar (bots y entrenador) ================= */
function startGame(kind, bot, color) {
  leaveGame();
  mode = kind; R = null; chat = []; lineView = null; explore = null;
  const g = new Chess(); const myName = S.name || S.user || 'Tú';
  g.setHeader('Event', kind === 'coach' ? 'Partida con entrenador' : 'Partida contra bot');
  g.setHeader('Date', new Date().toLocaleDateString('en-CA').replace(/-/g, '.'));
  g.setHeader('White', color === 'w' ? myName : bot.name);
  g.setHeader('Black', color === 'b' ? myName : bot.name);
  G = { g, bot, color, evals: new Map(), cls: {}, over: false, view: null, thinking: false, hints: 0, dead: false, resignArm: false, times: [], t0: performance.now(), premove: null, kind };
  board.flip = color === 'b'; board.color = color; board.premove = null;
  ['bBest', 'bLine', 'bAuto', 'bBack', 'bMate', 'bNextBig'].forEach(id => $(id).classList.add('hide')); G && (G.mateInfo = null);
  $('bHint').classList.toggle('hide', kind !== 'coach'); $('bUndo').classList.remove('hide');
  $('playCtrls').classList.remove('hide'); $('endCtrls').classList.add('hide'); $('sum').classList.add('hide');
  $('evalbar').classList.add('hide'); $('graph').classList.add('hide');
  $('ai').textContent = ''; $('opening').textContent = '';
  if (kind === 'coach') { $('cAv').innerHTML = coachAv(); $('who').textContent = `${P().name} · ${P().tag}`; $('say').textContent = `¡Empezamos! Juegas con ${color === 'w' ? 'blancas' : 'negras'} contra ${bot.name}. Antes de cada jugada piensa en jaques, capturas y amenazas. Si te atascas, pídeme una pista.`; }
  else { $('cAv').innerHTML = avatar(bot); $('who').textContent = bot.name; $('say').textContent = bot.line; }
  refreshCaps(); renderLive(); go('partida'); play('start');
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
  board.premoveOk = G.view == null && !G.over && g.turn() !== G.color;
  if (G.premove && !board.premove) board.premove = G.premove;
  board.set(fen, { last, badge: c && mode === 'coach' ? CLS[c.k] : null, animate });
  const me = S.name || S.user || 'Tú', bot = G.bot;
  const botLbl = `${esc(bot.name)} <small>(${bot.elo >= 2700 ? 'Maestro' : bot.elo})</small>`;
  setPlayers({ w: G.color === 'w' ? esc(me) : botLbl, b: G.color === 'b' ? esc(me) : botLbl,
    wAv: G.color === 'w' ? meAv() : avatar(bot, 38), bAv: G.color === 'b' ? meAv() : avatar(bot, 38), });
  let o = '';
  hist.forEach((m, i) => {
    if (m.color === 'w') o += `<span class="n">${i / 2 + 1}.</span>`;
    const cc = G.cls[i]; const dot = S.showIcons && cc && mode === 'coach' && !['best', 'excellent', 'good', 'forced'].includes(cc.k) ? `<span class="dot" style="background:${CLS[cc.k].c}">${CLS[cc.k].s}</span>` : '';
    const tm = S.showTimes && G.times[i] != null ? `<small class="tm">${fmtTime(G.times[i])}</small>` : '';
    o += `<button class="mv ${i + 1 === ply ? 'on' : ''}" data-i="${i + 1}">${dot}${mvHtml(m.san)}${tm}</button>`;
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
  if (!G || G.over || G.thinking || G.g.turn() !== G.color) return;
  if (mv.promotion === 'ask') return askPromo(G.color, p => userMove({ from: mv.from, to: mv.to, promotion: p }));
  let m; try { m = G.g.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { play('illegal'); return; }
  G.times[G.g.history().length - 1] = (performance.now() - G.t0) / 1000; G.t0 = performance.now();
  afterMove(m, true, !mv.dragged);
}
async function afterMove(m, byUser, animate = true) {
  stopLine(); if (byUser) { G.mateInfo = null; $('bMate').classList.add('hide'); }
  moveSound(m);
  const ply = G.g.history().length - 1; const myG = G;
  renderLive(animate ? m : null);
  if (mode === 'bot' && byUser && m.captured && ['q', 'r'].includes(m.captured)) $('say').textContent = pick(['¡Ay! No vi eso.', 'Uy, mi pieza...', 'Bien visto.'], ply);
  if (checkEnd()) { if (mode === 'coach' && byUser) coachComment(m, ply); return; }
  if (byUser) {
    if (mode === 'coach') { G.thinking = true; renderLive(); await coachComment(m, ply); if (myG !== G || G.dead) return; G.thinking = false; }
    setTimeout(botMove, mode === 'coach' ? 150 : 250);
  } else {
    if (mode === 'coach') evalCached(G.g.fen());
    if (G.premove) { const pm = G.premove; G.premove = null; board.premove = null; setTimeout(() => tryPremove(pm), 60); }
  }
}
function tryPremove(pm) {
  if (!G || G.over || G.g.turn() !== G.color) return;
  const legal = G.g.moves({ verbose: true }).some(m => m.from === pm.from && m.to === pm.to);
  if (!legal) { renderLive(); return; }
  userMove({ from: pm.from, to: pm.to, promotion: pm.promotion || 'q' });
}

async function chooseBotMove(fen, bot) {
  const g = new Chess(fen), legal = g.moves({ verbose: true });
  const pl = m => ({ from: m.from, to: m.to, promotion: m.promotion });
  if (legal.length === 1) return pl(legal[0]);
  if (bot.book && Math.random() < bot.book) { const bk = legal.filter(m => bookInfo(m.after)); if (bk.length && +fen.split(' ')[5] < 15) return pl(bk[Math.floor(Math.random() * bk.length)]); }
  if (bot.rnd && Math.random() < bot.rnd) return pl(legal[Math.floor(Math.random() * legal.length)]);
  const L = await botE().analyze(fen, { depth: bot.depth, multipv: bot.temp ? 5 : 1 });
  const lines = Object.values(L).filter(l => l.pv && l.pv[0]);
  if (!lines.length) return pl(legal[0]);
  const v = l => l.mate != null ? (l.mate > 0 ? 10000 - l.mate * 10 : -10000 - l.mate * 10) : l.cp;
  let pickL = lines[0];
  if (bot.temp) {
    const best = Math.max(...lines.map(v)); const ws = lines.map(l => Math.exp(-(best - v(l)) / bot.temp)); const tot = ws.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot; for (let i = 0; i < lines.length; i++) { r -= ws[i]; if (r <= 0) { pickL = lines[i]; break; } }
  }
  const u = pickL.pv[0]; return { from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] };
}
async function botMove() {
  if (!G || G.over || G.dead || G.g.turn() === G.color) return;
  const myG = G; G.thinking = true; renderLive();
  const t0 = performance.now();
  const mv = await chooseBotMove(G.g.fen(), G.bot);
  await sleep(Math.max(0, 300 + Math.random() * 500 - (performance.now() - t0)));
  if (myG !== G || G.dead || G.over) return;
  G.thinking = false;
  let m; try { m = G.g.move(mv); } catch { renderLive(); return; }
  G.times[G.g.history().length - 1] = (performance.now() - t0) / 1000; G.t0 = performance.now();
  if (G.view != null) G.view = null;
  afterMove(m, false);
}

async function coachComment(m, ply) {
  const myG = G;
  $('who').textContent = `${P().name} está mirando tu jugada…`;
  const before = await evalCached(m.before), after = await evalCached(m.after);
  if (myG !== G || G.dead) return;
  let prevLoss = 0;
  if (ply > 0) { const pm = G.g.history({ verbose: true })[ply - 1]; const pb = G.evals.get(pm.before), pa = G.evals.get(pm.after); if (pb && pa) { const [b1, a1] = await Promise.all([pb, pa]); prevLoss = Math.max(0, forC(b1.s, pm.color) - forC(a1.s, pm.color)); } }
  let inBook = true; const hist = G.g.history({ verbose: true }); for (let i = 0; i <= ply && i < hist.length; i++) if (!bookInfo(hist[i].after)) { inBook = false; break; }
  const x = classify(m, ply, before, after, prevLoss, inBook, kfOf(G.bot.elo));
  G.cls[ply] = x;
  const bk = bookInfo(m.after);
  const pos = []; pos[ply] = before; pos[ply + 1] = after;
  const txt = coachText(x, pos, G.color, bk && bk.name ? openingEs(bk.name) : '').replace(/ Evaluación:.*$/, '');
  if (G.view == null) { renderLive(); if (['inaccuracy', 'mistake', 'miss', 'blunder'].includes(x.k) && x.best) board.set(board.fen, { last: board.last, badge: board.badge, arrows: [{ from: x.best.slice(0, 2), to: x.best.slice(2, 4), c: BLUE }] }); }
  $('who').innerHTML = headerFor(x, after.s);
  const opp = G.color === 'w' ? 'b' : 'w';
  G.mateInfo = x.why.missedMate && before.pv ? { fen: m.before, pv: before.pv, mover: G.color, n: x.why.missedMate, label: 'Ver cómo era tu mate' }
    : x.why.allowsMate && after.pv ? { fen: m.after, pv: after.pv, mover: opp, n: x.why.allowsMate, label: 'Ver el mate del rival' } : null;
  setMateBtn(G.mateInfo);
  $('say').textContent = txt; $('ai').textContent = ''; chat = [];
  if (S.voice === 'all' || (S.voice === 'key' && isKey(x.k))) await speak(txt);
}

$('bHint').onclick = async () => {
  if (!G || G.over || G.g.turn() !== G.color) return;
  $('say').textContent = 'Déjame mirar…';
  const e = await evalCached(G.g.fen()); if (!e.pv || !e.pv[0]) return;
  G.hints++;
  const u = e.pv[0], m = pvSan(G.g.fen(), [u])[0];
  board.set(board.fen, { last: board.last, arrows: [{ from: u.slice(0, 2), to: u.slice(2, 4), c: BLUE }] });
  const t = `Mira esta idea: ${san(m.san)}, ${whyES(G.g.fen(), e.pv, G.color, e.s)}.`;
  $('say').textContent = t; speak(t, true);
};
$('bUndo').onclick = () => {
  if (!G || G.thinking || mode === 'review') return;
  if (G.over) { G.over = false; $('playCtrls').classList.remove('hide'); $('endCtrls').classList.add('hide'); }
  const g = G.g; if (!g.history().length) return;
  g.undo(); if (g.turn() !== G.color && g.history().length) g.undo();
  const n = g.history().length; Object.keys(G.cls).forEach(k => { if (+k >= n) delete G.cls[k]; }); G.times.length = n;
  G.premove = null; board.premove = null; G.view = null; play('move'); renderLive();
  if (g.turn() !== G.color) setTimeout(botMove, 400);
};
$('bResign').onclick = () => {
  if (!G || G.over) return;
  if (!G.resignArm) { G.resignArm = true; $('bResign').textContent = '¿Seguro? Pulsa otra vez'; setTimeout(() => { if (G) G.resignArm = false; $('bResign').textContent = 'Rendirse'; }, 3000); return; }
  $('bResign').textContent = 'Rendirse';
  endGame(G.color === 'w' ? '0-1' : '1-0', 'Te rendiste');
};
$('bNewGame').onclick = () => { pickMode = mode === 'coach' ? 'coach' : 'bot'; go(pickMode === 'coach' ? 'coach' : 'bots'); };
$('bAgain').onclick = () => G && startGame(G.kind === 'coach' ? 'coach' : 'bot', G.bot, G.color);

function checkEnd() {
  const g = G.g; if (!g.isGameOver()) return false;
  if (g.isCheckmate()) endGame(g.turn() === 'w' ? '0-1' : '1-0', 'Jaque mate');
  else endGame('1/2-1/2', g.isStalemate() ? 'Rey ahogado' : g.isThreefoldRepetition() ? 'Triple repetición' : g.isInsufficientMaterial() ? 'Material insuficiente' : 'Tablas');
  return true;
}
function endGame(result, why) {
  G.over = true; G.g.setHeader('Result', result); G.result = result; G.premove = null; board.premove = null;
  board.interactive = false; board.premoveOk = false; play('end');
  const won = (result === '1-0' && G.color === 'w') || (result === '0-1' && G.color === 'b'), draw = result === '1/2-1/2';
  $('endTitle').textContent = draw ? 'Tablas' : won ? '¡Ganaste!' : `Ganó ${G.bot.name}`;
  $('endTxt').textContent = why + '. Revisa la partida con tu entrenador para ver tus mejores momentos y qué mejorar.';
  $('dEnd').classList.remove('hide');
  $('playCtrls').classList.add('hide'); $('endCtrls').classList.remove('hide'); $('bReview').classList.remove('hide');
  if (mode === 'bot') $('say').textContent = draw ? 'Tablas. Buena pelea.' : won ? G.bot.lose : G.bot.win;
  else { const t = draw ? 'Tablas. Vamos a revisar la partida juntos.' : won ? '¡Felicidades, ganaste! Revisemos qué hiciste bien.' : 'Esta vez no salió. Revisemos la partida para aprender.'; $('say').textContent = t; speak(t); }
}
$('dClose').onclick = () => $('dEnd').classList.add('hide');
$('dReview').onclick = () => { $('dEnd').classList.add('hide'); reviewPlayed(); };
$('bReview').onclick = () => reviewPlayed();

async function reviewPlayed() {
  if (!G || !G.g) return;
  const pgn = G.g.pgn(), cache = G.evals;
  $('cAv').innerHTML = coachAv(); $('who').textContent = P().name; $('say').textContent = 'Analizando la partida completa…';
  try { await analyzeAndOpen(pgn, { me: G.color, mode: G.kind, bot: G.bot.id, cache, depth: 14, times: G.times.slice(), progress: (i, n) => { $('say').textContent = `Analizando posición ${i} de ${n}…`; } }); }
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
function splitPgns(text) {
  const t = text.replace(/\r/g, '').trim();
  const parts = t.split(/(?=\[Event\s+")/).map(x => x.trim()).filter(x => /\d\.\s*\S/.test(x));
  return parts.length ? parts : [t];
}
function parsePgn(text) {
  const g = new Chess();
  try { g.loadPgn(text.trim()); } catch { throw new Error('No pude leer ese PGN. Revisa que esté completo.'); }
  const hist = g.history({ verbose: true });
  if (!hist.length) throw new Error('Esa partida no tiene jugadas.');
  let comments = []; try { comments = g.getComments(); } catch {}
  return { h: g.getHeaders(), hist, fens: [hist[0].before, ...hist.map(m => m.after)], comments };
}
// Tiempo por jugada a partir de los relojes [%clk] del PGN (chess.com y Lichess los incluyen).
function timesFromPgn(h, fens, comments) {
  const clk = new Map();
  for (const c of comments) { const m = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/.exec(c.comment || ''); if (m) clk.set(c.fen, +m[1] * 3600 + +m[2] * 60 + +m[3]); }
  if (!clk.size) return null;
  const tc = /^(\d+)(?:\+(\d+(?:\.\d+)?))?/.exec(h.TimeControl || ''); const base = tc ? +tc[1] : null, inc = tc && tc[2] ? +tc[2] : 0;
  const last = { w: base, b: base }; const out = [];
  for (let i = 1; i < fens.length; i++) {
    const c = i % 2 === 1 ? (fens[0].split(' ')[1] === 'w' ? 'w' : 'b') : (fens[0].split(' ')[1] === 'w' ? 'b' : 'w');
    const now = clk.get(fens[i]);
    if (now != null && last[c] != null) out.push(Math.max(0, last[c] - now + inc)); else out.push(null);
    if (now != null) last[c] = now;
  }
  return out;
}
function buildReview(pgn, pos, me, times = null, botElo = null) {
  const { h, hist, fens, comments } = parsePgn(pgn);
  const kf = { w: kfOf(h.WhiteElo || botElo), b: kfOf(h.BlackElo || botElo) };
  let inBook = true, opening = '';
  const moves = hist.map((m, i) => {
    const bk = bookInfo(m.after); if (!bk) inBook = false; else if (bk.name) opening = bk.name;
    const prev = i > 0 ? Math.max(0, forC(pos[i - 1].s, hist[i - 1].color) - forC(pos[i].s, hist[i - 1].color)) : 0;
    return classify(m, i, pos[i], pos[i + 1], prev, inBook && !!bk, kf[m.color]);
  });
  if (!me) me = meFromHeaders(h);
  return { pgn, h, fens, pos, moves, me, opening: openingEs(opening), times: times || timesFromPgn(h, fens, comments), stats: { w: summary(moves, 'w'), b: summary(moves, 'b') } };
}
function meFromHeaders(h) {
  const names = [S.user, S.name].map(x => (x || '').toLowerCase().trim()).filter(Boolean);
  for (const c of ['White', 'Black']) { const v = (h[c] || '').toLowerCase().trim(); if (v && names.includes(v)) return c === 'White' ? 'w' : 'b'; }
  return null;
}
// Pregunta quién eres cuando la partida no lo dice; recuerda tu usuario para las siguientes.
function askWho(h) {
  return new Promise(res => {
    $('whoW').textContent = (h.White || 'Blancas') + ' (blancas)'; $('whoB').textContent = (h.Black || 'Negras') + ' (negras)';
    $('dWho').classList.remove('hide');
    const done = c => { $('dWho').classList.add('hide'); if (c && $('whoRemember').checked) { S.user = h[c === 'w' ? 'White' : 'Black'] || S.user; saveS(); } res(c); };
    $('whoW').onclick = () => done('w'); $('whoB').onclick = () => done('b'); $('whoNone').onclick = () => done(null);
  });
}
async function analyzeAndOpen(pgn, { me = null, mode: md = 'analisis', bot = null, cache = null, depth = 14, progress, times = null, open = true }) {
  await loadBook();
  const parsed = parsePgn(pgn);
  if (!me) me = meFromHeaders(parsed.h);
  if (!me && md === 'analisis') me = await askWho(parsed.h);
  const pos = await analyzePositions(parsed.fens, { depth, cache, progress });
  const rv = buildReview(pgn, pos, me, times, bot ? (BOTS.find(b => b.id === bot) || {}).elo : null);
  const meC = rv.me || 'w';
  const rec = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(), w: rv.h.White || 'Blancas', b: rv.h.Black || 'Negras', r: rv.h.Result || '*', me: rv.me, acc: +rv.stats[meC].acc.toFixed(1), opening: rv.opening, mode: md, bot, pgn,
    pos: JSON.stringify(pos.map(p => ({ s: p.s, s2: p.s2, pv: p.pv && p.pv.slice(0, 8), n: p.n }))), times: rv.times ? JSON.stringify(rv.times) : null };
  const same = games.find(g => g.pgn === pgn); if (same) rec.id = same.id;
  await saveGame(rec);
  if (open) openReview(rv, rec);
  return rec;
}
$('bGo').onclick = async () => {
  const txt = $('pgn').value; $('msg').classList.add('hide'); unlockAudio();
  if (!txt.trim()) { $('msg').textContent = 'Pega primero el PGN de tu partida.'; $('msg').classList.remove('hide'); return; }
  $('bGo').disabled = $('bSample').disabled = true; $('progWrap').classList.remove('hide'); $('progTxt').textContent = 'Cargando el motor…';
  // Varias partidas pegadas juntas: se analizan una tras otra y se guardan en el historial
  const parts = splitPgns(txt);
  try {
    if (parts.length > 1) {
      let ok = 0, fail = 0;
      for (let k = 0; k < parts.length; k++) {
        try {
          await analyzeAndOpen(parts[k], { depth: +$('depth').value, open: false, progress: (i, n) => { $('prog').style.width = ((k + i / n) / parts.length * 100) + '%'; $('progTxt').textContent = `Partida ${k + 1} de ${parts.length} · posición ${i} de ${n}`; } });
          ok++;
        } catch { fail++; }
      }
      toast(`${ok} partida${ok !== 1 ? 's' : ''} analizada${ok !== 1 ? 's' : ''} y guardada${ok !== 1 ? 's' : ''}${fail ? ` · ${fail} no se pudo leer` : ''}.`, 4000);
      $('pgn').value = ''; go('historial');
    } else await analyzeAndOpen(txt, { depth: +$('depth').value, progress: (i, n) => { $('prog').style.width = (i / n * 100) + '%'; $('progTxt').textContent = `Analizando posición ${i} de ${n}`; } });
  }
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
  mode = 'review'; R = rv; window.__rv = rv; R.rec = rec; cur = 0; lineView = null; chat = []; explore = null; R.summarized = false;
  const botObj = rec && rec.bot ? BOTS.find(b => b.id === rec.bot) : null;
  R.bot = botObj;
  if (botObj) G = { bot: botObj, color: rv.me || 'w', dead: true, kind: rec.mode === 'coach' ? 'coach' : 'bot' };
  board.flip = rv.me === 'b'; board.color = 'both'; board.interactive = true; board.premoveOk = false; board.premove = null;
  ['bHint', 'bUndo', 'bBack', 'bMate'].forEach(id => $(id).classList.add('hide'));
  ['bBest', 'bLine', 'bAuto', 'bNextBig'].forEach(id => $(id).classList.remove('hide'));
  $('playCtrls').classList.add('hide'); $('endCtrls').classList.toggle('hide', !botObj); $('bReview').classList.add('hide');
  $('evalbar').classList.toggle('hide', !S.showEval); $('graph').classList.toggle('hide', !S.showEval); $('sum').classList.remove('hide');
  $('cAv').innerHTML = coachAv();
  $('opening').textContent = rv.opening ? 'Apertura: ' + rv.opening : '';
  refreshCaps(); renderReviewMoves(); renderSummary(); show(0, false);
  go('partida');
  const me = rv.me || 'w', st = rv.stats[me];
  const intro = headline() + ` Pulsa «Iniciar repaso» y te comento la partida jugada a jugada.`;
  $('say').textContent = intro; speak(intro);
}
function renderReviewMoves() {
  let o = '';
  R.moves.forEach((x, i) => {
    if (x.c === 'w' || i === 0) o += `<span class="n">${moveNo(i)}.</span>`;
    if (i === 0 && x.c === 'b') o += '<span></span>';
    const k = CLS[x.k], dot = S.showIcons && !['excellent', 'good', 'best', 'forced'].includes(x.k);
    const tm = S.showTimes && R.times && R.times[i] != null ? `<small class="tm">${fmtTime(R.times[i])}</small>` : '';
    o += `<button class="mv" data-i="${i + 1}">${dot ? `<span class="dot" style="background:${k.c}">${k.s}</span>` : ''}<span style="color:${['best', 'excellent', 'good', 'forced', 'book'].includes(x.k) || !S.showIcons ? 'inherit' : k.c};display:inline-flex;align-items:center">${mvHtml(x.m.san)}</span>${tm}</button>`;
  });
  $('moves').innerHTML = o;
}
function reviewPlayers() {
  const h = R.h, bot = R.bot, me = R.me;
  const nm = c => { const n = h[c === 'w' ? 'White' : 'Black'] || (c === 'w' ? 'Blancas' : 'Negras'), e = h[c === 'w' ? 'WhiteElo' : 'BlackElo']; return esc(n) + (e ? ` <small>(${esc(e)})</small>` : '') + (me === c ? ' <small>· tú</small>' : ''); };
  const av = c => bot && me && c !== me ? avatar(bot, 38) : me === c ? meAv() : `<svg class="av" width="38" height="38" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#3c4048"/><use href="#${c}k"/></svg>`;
  setPlayers({ w: nm('w'), b: nm('b'), wAv: av('w'), bAv: av('b'), wInfo: 'Precisión ' + R.stats.w.acc.toFixed(1), bInfo: 'Precisión ' + R.stats.b.acc.toFixed(1) });
}
const ES_IS = { book: 'es una jugada de libro', best: 'es la mejor', excellent: 'es excelente', good: 'es buena', great: 'es una gran jugada', brilliant: '¡es brillante!', forced: 'es forzada', inaccuracy: 'es una imprecisión', mistake: 'es un error', miss: 'es una oportunidad perdida', blunder: 'es un error garrafal' };
function headerFor(x, s) {
  const k = CLS[x.k]; const whose = R && R.me ? (x.c === R.me ? '' : 'Tu rival: ') : '';
  const lastBook = x.k === 'book' && R && R.moves[x.i + 1] && R.moves[x.i + 1].k !== 'book' ? 'es la última jugada de libro' : ES_IS[x.k];
  return `<span class="hd"><span class="cls"><span class="dot" style="background:${k.c}">${k.s}</span><span>${whose}<b class="hmv">${mvHtml(x.m.san)}</b> ${lastBook}</span></span>${s && S.showEval ? `<span class="evc ${wW(s) >= 50 ? 'w' : 'b'}">${fmt(s)}</span>` : ''}</span>`;
}
function show(i, withSound = true, { silent = false, short = false } = {}) {
  if (mode !== 'review') return;
  stopLine();
  const prev = cur; lineView = null; explore = null; $('bBack').classList.add('hide');
  cur = Math.max(0, Math.min(R.moves.length, i));
  const x = R.moves[cur - 1];
  const arrows = [];
  if (x && !x.isBest && !['best', 'brilliant', 'great', 'forced', 'book'].includes(x.k) && x.best) arrows.push({ from: x.best.slice(0, 2), to: x.best.slice(2, 4), c: BLUE });
  const th = threatOf(x); if (th) arrows.push({ from: th.m.from, to: th.m.to, c: th.c });
  retry = null; $('bRetry').classList.toggle('hide', !(x && R.me && x.c === R.me && ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(x.k) && x.best));
  const step = withSound && cur === prev + 1 && x;
  board.set(R.fens[cur], { last: x && x.m, arrows, badge: x && S.showIcons ? CLS[x.k] : null, animate: step ? x.m : null });
  if (step) moveSound(x.m);
  setEval(R.pos[cur].s); reviewPlayers();
  document.querySelectorAll('#moves .mv').forEach(b => b.classList.toggle('on', +b.dataset.i === cur)); scrollMoves();
  $('ai').textContent = ''; chat = [];
  $('cAv').innerHTML = coachAv();
  let t = '';
  if (x) {
    $('who').innerHTML = headerFor(x, R.pos[cur].s);
    const bk = bookInfo(x.m.after);
    t = coachText(x, R.pos, R.me, bk && bk.name ? openingEs(bk.name) : R.opening, { short });
    if (th && !short && !t.includes(san(th.m.san))) t += ' ' + th.text;
    $('say').textContent = t;
  } else { $('who').textContent = `${P().name} · ${P().tag}`; }
  R.mateInfo = reviewMate(x); setMateBtn(R.mateInfo);
  $('bBest').disabled = !(x && x.why.bestSan); $('bLine').disabled = !(R.pos[cur].pv && R.pos[cur].pv.length);
  drawGraph();
  if (!silent && withSound && x) {
    if (S.voice === 'all' || (S.voice === 'key' && (isKey(x.k) || x.k === 'brilliant'))) speak(t); else stopSpeak();
  }
  if (!silent && cur === R.moves.length && S.postSummary && !R.summarized && !auto) { R.summarized = true; const at = R; setTimeout(() => { if (R === at && cur === R.moves.length && !lineRun && !explore) speakSummary(); }, 700); }
  return t;
}
function drawGraph() {
  const svg = $('graph'); if (!R || !S.showEval) return; const W = svg.clientWidth || 500, H = 100, n = R.pos.length - 1 || 1;
  const X = i => i / n * W, Y = p => H - p / 100 * H;
  const pts = R.pos.map((p, i) => `${X(i)},${Y(wW(p.s))}`).join(' ');
  let o = `<rect width="${W}" height="${H}" fill="#2b2d33"/><polygon points="0,${H} ${pts} ${W},${H}" fill="#f3f1ec"/><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#888" stroke-dasharray="3 3"/>`;
  R.moves.forEach(m => { if (['mistake', 'blunder', 'miss', 'brilliant', 'great'].includes(m.k)) o += `<circle cx="${X(m.i + 1)}" cy="${Y(wW(R.pos[m.i + 1].s))}" r="4" fill="${CLS[m.k].c}" stroke="#fff"/>`; });
  o += `<line x1="${X(cur)}" x2="${X(cur)}" y1="0" y2="${H}" stroke="var(--acc)" stroke-width="2"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = o;
}
$('graph').onclick = e => { if (!R) return; stopAuto(); const r = $('graph').getBoundingClientRect(); show(Math.round((e.clientX - r.left) / r.width * (R.pos.length - 1)), false); };
const graphRO = new ResizeObserver(() => mode === 'review' && drawGraph()); graphRO.observe($('graph'));

/* ----- resumen hablado ----- */
function summaryText() {
  const me = R.me || 'w', st = R.stats[me], p = P(), mine = R.me != null;
  const t = [];
  const res = R.h.Result; const won = (res === '1-0' && me === 'w') || (res === '0-1' && me === 'b');
  t.push(mine ? (res === '1/2-1/2' ? 'Partida terminada en tablas.' : won ? '¡Partida ganada!' : res && res !== '*' ? 'Esta partida se perdió, pero hay mucho que aprender.' : 'Fin del repaso.') : 'Fin del repaso.');
  t.push(`${mine ? 'Tu precisión' : 'La precisión'} fue de ${st.acc.toFixed(0)}, un nivel de juego de unos ${estRating(st.acc)} puntos en esta partida.`);
  const good = (st.cnt.brilliant || 0) + (st.cnt.great || 0);
  if (good) t.push(`Tuviste ${good} jugada${good > 1 ? 's' : ''} de gran nivel.`);
  const key = R.moves.filter(m => m.c === me && ['mistake', 'blunder', 'miss'].includes(m.k)).sort((a, b) => b.loss - a.loss)[0];
  if (key) {
    const why = R.pos[key.i].pv ? whyES(key.m.before, R.pos[key.i].pv, me, R.pos[key.i].s) : '';
    t.push(`El momento clave fue la jugada ${moveNo(key.i)}, ${san(key.m.san)}: lo mejor era ${san(key.why.bestSan || '')}${why ? ', ' + why : ''}.`);
  } else t.push('No cometiste errores graves. ¡Muy limpia!');
  const ph = Object.entries(st.pAcc || {}).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
  if (ph.length > 1) t.push(`Tu mejor fase fue ${ph[0][0]} y la más floja, ${ph[ph.length - 1][0]}.`);
  const tip = adviceFor(st)[0]; if (tip && /limpia/.test(tip)) { if (!key) t.push('Para seguir mejorando, prueba contra un rival más fuerte.'); } else if (tip) t.push('Un consejo: ' + tip[0].toLowerCase() + tip.slice(1));
  t.push(pick(p.end, R.moves.length));
  return t.join(' ');
}
async function speakSummary() {
  if (!R) return;
  const txt = summaryText();
  $('who').textContent = `${P().name} · resumen de la partida`; $('say').textContent = txt; $('ai').textContent = '';
  await speak(txt, S.voice !== 'off');
}

/* ----- repaso guiado: el entrenador comenta cada jugada solo ----- */
function stopAuto() { if (auto) { auto.stop = true; auto = null; $('bAuto').textContent = 'Iniciar repaso'; $('bAuto').classList.remove('on'); } }
$('bAuto').onclick = async () => {
  if (auto) { stopAuto(); stopSpeak(); return; }
  if (!R) return; unlockAudio();
  const run = auto = { stop: false };
  $('bAuto').textContent = 'Pausar repaso'; $('bAuto').classList.add('on');
  if (cur >= R.moves.length) show(0, false, { silent: true });
  while (!run.stop && cur < R.moves.length) {
    const x = R.moves[cur];
    const mineOrUnknown = !R.me || x.c === R.me;
    const important = isKey(x.k) || x.k === 'brilliant' || x.k === 'great';
    const t = show(cur + 1, true, { silent: true, short: !important });
    const say = important || mineOrUnknown ? t : shortSay(x, P()) && `${san(x.m.san)}.`;
    if (S.voice !== 'off' && (tts || synth) && say) { await speak(say, true); await sleep(important ? 500 : 250); }
    else await sleep(important ? 3500 : 1300);
  }
  if (!run.stop) { R.summarized = true; if (S.postSummary) await speakSummary(); if (!run.stop && S.postSummary) { await sleep(600); const n = skills().length; for (let j = 0; j < n && !run.stop; j++) { await sayskill(j); if (S.voice === 'off' || !(tts || synth)) await sleep(4000); else await sleep(400); } } if (auto === run) stopAuto(); }
};

function renderSummary() {
  if (!R) return;
  const S2 = R.stats, h = R.h, me = R.me || 'w', mine = S2[me];
  const rows = ORDER.map(k => `<tr><td><span class="cls"><span class="dot" style="background:${CLS[k].c}">${CLS[k].s}</span>${CLS[k].n}</span></td><td>${S2.w.cnt[k]}</td><td>${S2.b.cnt[k]}</td></tr>`).join('');
  const key = R.moves.filter(m => m.c === me && ['mistake', 'blunder', 'miss'].includes(m.k)).sort((a, b) => b.loss - a.loss).slice(0, 3);
  const good = R.moves.filter(m => m.c === me && ['brilliant', 'great'].includes(m.k)).slice(0, 4);
  const ph = Object.entries(mine.pAcc || {}).filter(([, v]) => v != null);
  const jump = m => `<button class="mv-jump" data-i="${m.i + 1}">${moveNo(m.i)}. ${esc(san(m.m.san))} · ${CLS[m.k].n}</button>`;
  const nm = c => esc(h[c === 'w' ? 'White' : 'Black'] || (c === 'w' ? 'Blancas' : 'Negras'));
  const rows2 = ORDER.filter(k => k !== 'book' || S2.w.cnt.book + S2.b.cnt.book).map(k => `<tr><td>${CLS[k].n}</td><td class="n" style="color:${CLS[k].c}">${S2.w.cnt[k]}</td><td class="ic"><span class="dot" style="background:${CLS[k].c}">${CLS[k].s}</span></td><td class="n" style="color:${CLS[k].c}">${S2.b.cnt[k]}</td></tr>`).join('');
  const sk = skills();
  $('sum').innerHTML = `
    <h3 style="margin-bottom:12px">Resumen de la partida</h3>
    <table class="ov"><thead><tr><th></th><th>${nm('w')}${R.me === 'w' ? ' <small>(tú)</small>' : ''}</th><th></th><th>${nm('b')}${R.me === 'b' ? ' <small>(tú)</small>' : ''}</th></tr></thead><tbody>
      <tr><td>Precisión</td><td><span class="box w">${S2.w.acc.toFixed(1)}</span></td><td></td><td><span class="box b">${S2.b.acc.toFixed(1)}</span></td></tr>
      ${rows2}
      <tr class="sep"><td>Nivel de juego</td><td><span class="box w">${estRating(S2.w.acc)}</span></td><td></td><td><span class="box b">${estRating(S2.b.acc)}</span></td></tr>
    </tbody></table>
    <small style="color:var(--mute)">El nivel de juego es una estimación de cómo jugó cada uno en esta partida, no su ELO real.</small>
    <h3 style="margin:18px 0 8px">Habilidades${R.me ? '' : ' de ' + (me === 'w' ? 'blancas' : 'negras')}</h3>
    <div class="skills">${sk.map((k, j) => `<button class="skill" data-sk="${j}"><span class="si">${k.icon}</span><span class="st"><b>${k.name}</b><small>${k.label}</small></span>${k.score != null ? `<span class="sb"><i style="width:${k.score}%;background:${k.col}"></i></span>` : '<span class="sb"></span>'}<span class="sg">›</span></button>`).join('')}</div>
    <div class="acts" style="margin-top:8px"><button id="bSkills">Repasar habilidades con ${esc(P().name)}</button></div>
    ${key.length ? `<h3 style="margin:18px 0 8px">Momentos clave para repasar</h3><div class="acts">${key.map(jump).join('')}</div>` : ''}
    ${good.length ? `<h3 style="margin:18px 0 8px">Tus mejores momentos</h3><div class="acts">${good.map(jump).join('')}</div>` : ''}
    <h3 style="margin:18px 0 8px">Qué practicar</h3>
    <ul class="tips">${adviceFor(mine).map(t => `<li>${t}</li>`).join('')}</ul>
    <div class="acts"><button id="bSumSpeak" class="pri">Escuchar resumen</button>${sample ? '<button id="bSumAI">Resumen con IA</button>' : ''}</div><div class="ai" id="sumAI"></div>`;
  document.querySelectorAll('.mv-jump').forEach(b => b.onclick = () => { stopAuto(); show(+b.dataset.i, false); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.querySelectorAll('.skill').forEach(b => b.onclick = () => { stopAuto(); sayskill(+b.dataset.sk); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $('bSkills').onclick = () => { window.scrollTo({ top: 0, behavior: 'smooth' }); skillTour(); };
  $('bSumSpeak').onclick = () => { stopAuto(); speakSummary(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  if (sample) $('bSumAI').onclick = summaryAI;
}
/* ----- titular y habilidades (como el resumen avanzado de chess.com) ----- */
function matFor(fen, c) { const d = materialDiff(fen); return c === 'w' ? d : -d; }
function headline() {
  const me = R.me || 'w', mine = !!R.me, res = R.h.Result, p = P();
  const won = (res === '1-0' && me === 'w') || (res === '0-1' && me === 'b'), lost = (res === '1-0' && me === 'b') || (res === '0-1' && me === 'w');
  const T = mine ? { you: 'Tú', g: 'ganaste', y: 'tu' } : { you: me === 'w' ? 'Las blancas' : 'Las negras', g: 'ganaron', y: 'su' };
  const lastSan = R.moves.length ? R.moves[R.moves.length - 1].m.san : '';
  const wins = R.pos.map(x => forC(x.s, me)); const minW = Math.min(...wins.slice(0, -1));
  // primera vez que se gana material de forma duradera
  let gain = -1; for (let i = 1; i < R.fens.length; i++) { if (matFor(R.fens[i], me) >= 3 && R.fens.slice(i).every(f => matFor(f, me) >= 2)) { gain = i; break; } }
  const st = R.stats[me];
  if (won && minW < 25) return `${pick(['¡Qué remontada!', '¡Nunca te rindas!'], R.moves.length)} La partida estaba perdida y aun así ${T.g}.`;
  if (won && gain > 0 && gain < R.fens.length * 0.5) return `¡Boom! ${mine ? 'Ganaste' : T.you + ' ganaron'} material pronto, en la jugada ${moveNo(gain - 1)}, y ${mine ? 'llevaste' : 'llevaron'} la partida a la victoria.`;
  if (won && /#$/.test(lastSan)) return `¡Jaque mate! ${mine ? 'Remataste' : 'Remataron'} la partida con ${san(lastSan)}.`;
  if (won) return st.acc >= 85 ? `Victoria muy limpia: ${mine ? 'jugaste' : 'jugaron'} con precisión de principio a fin.` : `${mine ? '¡Ganaste!' : T.you + ' ganaron.'} No fue perfecta, pero ${mine ? 'aprovechaste' : 'aprovecharon'} los errores del rival.`;
  const first = R.moves.find(m => m.c === me && ['blunder', 'mistake'].includes(m.k));
  if (lost && first) return `Un descuido en la jugada ${moveNo(first.i)} (${san(first.m.san)}) cambió la partida. Vamos a ver qué pasó.`;
  if (lost) return `${mine ? 'Perdiste' : T.you + ' perdieron'}, pero sin errores graves: el rival jugó muy bien.`;
  if (res === '1/2-1/2') return 'Partida igualada que terminó en tablas.';
  return `${mine ? 'Tu' : 'La'} precisión fue de ${st.acc.toFixed(1)}. ${pick(p.good, R.moves.length)}`;
}
function grade(v) { return v == null ? { label: 'Sin datos', col: '#777' } : v >= 90 ? { label: 'Excelente', col: 'var(--best)' } : v >= 80 ? { label: 'Muy bien', col: '#7fb04a' } : v >= 65 ? { label: 'Bien', col: '#c9b23a' } : v >= 50 ? { label: 'Mejorable', col: 'var(--mistake,#e58f2a)' } : { label: 'A practicar', col: 'var(--blunder)' }; }
function skills() {
  const me = R.me || 'w', st = R.stats[me], mine = R.me != null;
  const my = R.moves.filter(m => m.c === me);
  const tu = mine ? 'tu' : 'la', te = mine ? '' : (me === 'w' ? ' (blancas)' : ' (negras)');
  const worstIn = ph => my.filter(m => m.phase === ph && !['book', 'forced'].includes(m.k)).sort((a, b) => b.loss - a.loss)[0];
  const fx = m => `${moveNo(m.i)}${m.c === 'w' ? '.' : '…'} ${san(m.m.san)}`;
  const out = [];
  // Apertura
  { const v = st.pAcc.apertura, book = my.filter(m => m.k === 'book').length, w = worstIn('apertura');
    let t = v == null ? `Casi toda ${tu} apertura fue teoría.` : v >= 80 ? `Me gustó mucho cómo ${mine ? 'jugaste' : 'se jugó'} la apertura.` : v >= 65 ? 'Apertura correcta, con alguna imprecisión.' : 'La apertura costó bastante.';
    if (book) t += ` ${mine ? 'Seguiste' : 'Siguió'} la teoría ${book} jugada${book > 1 ? 's' : ''}${R.opening ? ' de ' + R.opening : ''}.`;
    if (w && w.loss >= 5) t += ` A mejorar: ${fx(w)}; lo mejor era ${san(w.why.bestSan || '')}${R.pos[w.i].pv ? ', ' + whyES(w.m.before, R.pos[w.i].pv, me, R.pos[w.i].s) : ''}.`;
    else t += ' Desarrollo, centro y rey seguro: así se empieza.';
    out.push({ name: 'Apertura', icon: '📖', score: v != null ? v : 100, text: t, at: w && w.loss >= 5 ? w.i + 1 : null }); }
  // Táctica: oportunidades de ganar material o dar mate, y defensa ante amenazas
  { const chances = my.filter(m => ['brilliant', 'great', 'miss'].includes(m.k) || m.why.missedMate || m.why.couldWin || (m.i > 0 && R.moves[m.i - 1].loss >= 10));
    const found = chances.filter(m => m.loss < 2);
    const hung = my.filter(m => ['mistake', 'blunder'].includes(m.k) && (m.why.loses || m.why.allowsMate));
    const score = chances.length || hung.length ? Math.max(0, Math.min(100, (chances.length ? found.length / chances.length * 100 : 100) - hung.length * 12)) : null;
    let t = chances.length ? `${mine ? 'Encontraste' : 'Se encontraron'} ${found.length} de ${chances.length} oportunidades tácticas.` : 'No hubo grandes oportunidades tácticas en esta partida.';
    const bestT = found.sort((a, b) => b.wA - b.wB - (a.wA - a.wB))[0], miss = chances.filter(m => m.loss >= 2).sort((a, b) => b.loss - a.loss)[0];
    if (bestT && ['brilliant', 'great'].includes(bestT.k)) t += ` Tu mejor momento: ${fx(bestT)}.`;
    if (miss) t += ` Se escapó una en ${fx(miss)}: ${san(miss.why.bestSan || '')}${R.pos[miss.i].pv ? ', ' + whyES(miss.m.before, R.pos[miss.i].pv, me, R.pos[miss.i].s) : ''}.`;
    if (hung.length) t += ` Además, ${hung.length === 1 ? 'una jugada dejó' : hung.length + ' jugadas dejaron'} algo sin defensa: antes de mover, revisa qué puede capturar el rival.`;
    out.push({ name: 'Táctica', icon: '🎯', score, text: t, at: miss ? miss.i + 1 : bestT ? bestT.i + 1 : hung[0] ? hung[0].i + 1 : null }); }
  // Estrategia: medio juego
  { const v = st.pAcc['medio juego'], w = worstIn('medio juego'), inac = my.filter(m => m.phase === 'medio juego' && m.k === 'inaccuracy').length;
    let t = v == null ? 'La partida casi no tuvo medio juego.' : v >= 80 ? 'Buen sentido posicional: mejoraste tus piezas sin crear debilidades.' : v >= 65 ? `Medio juego aceptable${inac ? `, con ${inac} imprecisi${inac > 1 ? 'ones' : 'ón'}` : ''}.` : 'En el medio juego se perdió el hilo.';
    if (w && w.loss >= 5) t += ` Revisa ${fx(w)}: era mejor ${san(w.why.bestSan || '')}${R.pos[w.i].pv ? ', ' + whyES(w.m.before, R.pos[w.i].pv, me, R.pos[w.i].s) : ''}.`;
    else if (v != null) t += ' Antes de mover, pregúntate qué pieza está peor y cómo mejorarla.';
    out.push({ name: 'Estrategia', icon: '♟️', score: v, text: t, at: w && w.loss >= 5 ? w.i + 1 : null }); }
  // Finales
  { const v = st.pAcc.final, w = worstIn('final');
    let t = v == null ? 'La partida no llegó al final.' : v >= 80 ? 'Muy buena técnica en el final.' : v >= 65 ? 'Final correcto, aunque se podía apretar más.' : 'El final necesita práctica: rey activo y peones pasados.';
    if (w && w.loss >= 5) t += ` Revisa ${fx(w)}: lo mejor era ${san(w.why.bestSan || '')}.`;
    out.push({ name: 'Finales', icon: '👑', score: v, text: t, at: w && w.loss >= 5 ? w.i + 1 : null }); }
  return out.map(k => Object.assign(k, grade(k.score), k.score != null ? { score: Math.round(k.score) } : {}));
}
async function sayskill(j) {
  const k = skills()[j]; if (!k) return;
  if (k.at) show(k.at, false, { silent: true });
  $('who').innerHTML = `<span class="cls">${k.icon} ${k.name} · ${k.label}</span>`;
  $('say').textContent = k.text; $('ai').textContent = '';
  await speak(k.text, true);
}
async function skillTour() {
  stopAuto(); unlockAudio();
  const run = auto = { stop: false };
  $('bAuto').textContent = 'Pausar repaso'; $('bAuto').classList.add('on');
  const n = skills().length;
  for (let j = 0; j < n && !run.stop; j++) { await sayskill(j); if (S.voice === 'off' || !(tts || synth)) await sleep(4000); else await sleep(500); }
  if (!run.stop) stopAuto();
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

/* ----- explorar tus propias ideas en la revisión ----- */
async function exploreMove(mv) {
  stopAuto(); if (lineRun) { stopLine(); show(cur, false, { silent: true }); return; }
  if (mv.promotion === 'ask') { const c = new Chess(board.fen).turn(); return askPromo(c, p => exploreMove({ ...mv, promotion: p })); }
  const base = explore ? explore.fens[explore.fens.length - 1] : R.fens[cur];
  const g = new Chess(base); let m; try { m = g.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { return; }
  if (!explore) explore = { fens: [base], moves: [] };
  explore.fens.push(m.after); explore.moves.push(m);
  moveSound(m); board.set(m.after, { last: m, animate: mv.dragged ? null : m });
  $('bBack').classList.remove('hide');
  const line = explore.moves.map(x => san(x.san)).join(' ');
  $('who').textContent = 'Tu idea: ' + line; $('say').textContent = 'Calculando…';
  const myEx = explore;
  const [b, a] = await Promise.all([evalPos(ana(), base, 12), evalPos(ana(), m.after, 12)]);
  if (explore !== myEx) return;
  setEval(a.s);
  const x = classify(m, 0, b, a, 0, false);
  const bestM = b.pv && pvSan(base, b.pv, 1)[0];
  const t = x.isBest || x.k === 'best' ? `${san(m.san)} es lo que recomienda el motor. ¡Bien visto!` :
    `${san(m.san)}: ${CLS[x.k].n.toLowerCase()}. El motor prefería ${bestM ? san(bestM.san) : '?'}${b.pv ? ', ' + whyES(base, b.pv, m.color, b.s) : ''}. Evaluación: ${fmt(a.s)}.`;
  $('say').textContent = t;
}
$('bBack').onclick = () => { stopLine(); explore = null; retry = null; if (mode === 'review') show(cur, false, { silent: true }); else { $('bBack').classList.add('hide'); renderLive(); } };

/* ----- Reintentar: busca tú la jugada buena (como «Repetir» en chess.com) ----- */
$('bRetry').onclick = () => {
  const x = R && R.moves[cur - 1]; if (!x || !x.best) return;
  stopAuto(); stopLine(); stopSpeak(); unlockAudio();
  explore = null; retry = { x, tries: 0 };
  board.set(R.fens[x.i], { last: x.i > 0 ? R.moves[x.i - 1].m : null });
  setEval(R.pos[x.i].s);
  $('bBack').classList.remove('hide'); $('bRetry').classList.add('hide');
  $('who').textContent = 'Reintentar · jugada ' + (Math.floor(x.i / 2) + 1);
  const t = `Vamos otra vez. En lugar de ${san(x.m.san)}, busca una jugada mejor. Mueve tú en el tablero.`;
  $('say').textContent = t; speak(t);
};
async function retryMove(mv) {
  const rt = retry, x = rt.x, base = R.fens[x.i];
  if (mv.promotion === 'ask') return askPromo(x.c, p => retryMove({ ...mv, promotion: p }));
  const g = new Chess(base); if (g.turn() !== x.c) return;
  let m; try { m = g.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); } catch { return; }
  moveSound(m); board.set(m.after, { last: m, animate: mv.dragged ? null : m });
  const uci = m.from + m.to + (m.promotion || '');
  let ok = uci === x.best;
  if (!ok && uci === x.m.from + x.m.to + (x.m.promotion || '')) ok = false;
  else if (!ok) {
    $('say').textContent = 'Comprobando…';
    const a = await evalPos(ana(), m.after, 12); if (retry !== rt) return;
    const c = classify(m, 0, R.pos[x.i], a, 0, false);
    ok = c.isBest || ['best', 'excellent', 'great', 'brilliant'].includes(c.k);
  }
  if (retry !== rt) return;
  const why = whyES(base, R.pos[x.i].pv, x.c, R.pos[x.i].s);
  let t;
  if (ok) {
    retry = null; play('start');
    t = uci === x.best ? `¡Eso es! ${san(m.san)} es la mejor jugada${why ? ', ' + why : ''}.` : `¡Muy bien! ${san(m.san)} también es muy buena. La del motor era ${san(x.why.bestSan)}.`;
    $('who').textContent = '¡Lo encontraste!';
  } else if (++rt.tries < 2) {
    const pc = new Chess(base).get(x.best.slice(0, 2));
    t = `${san(m.san)} no es la mejor. Pista: mueve ${pc ? 'tu ' + PNAME[pc.type] : 'otra pieza'}. Inténtalo otra vez.`;
    setTimeout(() => { if (retry === rt) board.set(base, { last: x.i > 0 ? R.moves[x.i - 1].m : null, arrows: [] }); }, 1100);
  } else {
    retry = null;
    board.set(base, { arrows: [{ from: x.best.slice(0, 2), to: x.best.slice(2, 4), c: BLUE }] });
    t = `Casi. La mejor era ${san(x.why.bestSan)} (la flecha azul)${why ? ', ' + why : ''}.`;
    $('who').textContent = 'La solución';
  }
  $('say').textContent = t; speak(t);
}

/* ----- mostrar con flechas cómo era el mate ----- */
const MATE_MAX = 7;
function setMateBtn(mi) { const b = $('bMate'); b.classList.toggle('hide', !mi); if (mi) b.textContent = mi.label; }
function reviewMate(x) {
  if (!x) return null;
  const mine = c => R.me ? c === R.me : true;
  const b = R.pos[x.i], a = R.pos[x.i + 1];
  if (x.why.missedMate && x.why.missedMate <= MATE_MAX && b.pv) return { fen: R.fens[x.i], pv: b.pv, mover: x.c, n: x.why.missedMate, label: mine(x.c) ? 'Ver cómo era tu mate' : 'Ver el mate que se escapó' };
  if (a.s.mate && !a.s.end && Math.abs(a.s.mate) <= MATE_MAX && a.pv) {
    const mover = a.s.mate > 0 ? 'w' : 'b';
    return { fen: R.fens[x.i + 1], pv: a.pv, mover, n: Math.abs(a.s.mate), label: R.me ? (mover === R.me ? 'Ver tu mate' : 'Ver el mate del rival') : 'Ver el mate' };
  }
  return null;
}
let lineRun = null;
function stopLine() { if (lineRun) { lineRun.stop = true; lineRun = null; } }
$('bMate').onclick = () => { const mi = mode === 'review' ? R && R.mateInfo : G && G.mateInfo; if (mi) playMate(mi); };
async function playMate(mi) {
  stopAuto(); stopLine(); stopSpeak(); unlockAudio();
  const run = lineRun = { stop: false };
  const all = pvSan(mi.fen, mi.pv, 14); const line = [];
  for (const m of all) { line.push(m); if (/#$/.test(m.san)) break; }
  if (!line.length || !/#$/.test(line[line.length - 1].san)) { $('say').textContent = 'No tengo la línea completa del mate para esta posición.'; return; }
  const youMate = R ? (R.me ? mi.mover === R.me : null) : mi.mover === G.color;
  const who = youMate === true ? 'tú' : youMate === false ? 'tu rival' : (mi.mover === 'w' ? 'las blancas' : 'las negras');
  if (mode !== 'review') { board.interactive = false; board.premoveOk = false; }
  $('bBack').classList.remove('hide');
  $('who').textContent = `Mate en ${mi.n} · cómo era`;
  const moverCol = youMate === true ? BLUE : '#5fae3c', moverName = youMate === true ? 'azules' : 'verdes';
  const col = c => c === mi.mover ? moverCol : '#d64545';
  const listTxt = k => line.map((m, j) => (j === k ? '[' + san(m.san) + ']' : san(m.san))).join('  ');
  // primero, todas las jugadas del mate a la vez, numeradas
  board.set(mi.fen, { arrows: line.map((m, j) => ({ from: m.from, to: m.to, c: col(m.color), n: j + 1 })) });
  const intro = `Aquí ${who === 'tú' ? 'tenías' : who === 'tu rival' ? 'tu rival tenía' : who + ' tenían'} mate en ${mi.n}. ${mi.n === 1 ? `Mira la flecha ${moverName === 'azules' ? 'azul' : 'verde'}.` : `Las flechas ${moverName} son las jugadas que dan el mate y las rojas, las respuestas del rival. Vamos paso a paso.`}`;
  $('say').textContent = intro;
  await say(intro, 3500); if (run.stop) return;
  let fen = mi.fen, prev = null;
  for (let k = 0; k < line.length; k++) {
    const m = line[k]; if (run.stop) return;
    board.set(fen, { last: prev, arrows: [{ from: m.from, to: m.to, c: col(m.color), n: k + 1 }] });
    const nOpts = new Chess(fen).moves().length;
    let t;
    if (m.color === mi.mover) {
      const isMate = /#$/.test(m.san), chk = /\+$/.test(m.san);
      t = isMate ? `${k ? 'Y ahora' : 'Directamente'} ${san(m.san)}: ¡jaque mate! El rey no tiene escapatoria.`
        : `${k === 0 ? 'Primero' : 'Luego'} ${san(m.san)}${chk ? ': es jaque, y obliga a responder' : m.captured ? ', capturando ' + PN[m.captured] : ''}.`;
    } else { const def = youMate === false ? 'tú' : 'el rival'; t = nOpts === 1 ? (def === 'tú' ? `Solo tienes una jugada: ${san(m.san)}.` : `El rival solo tiene una jugada: ${san(m.san)}.`) : `${def === 'tú' ? 'Tu mejor respuesta es' : 'La mejor defensa es'} ${san(m.san)}${m.captured ? ', capturando ' + PN[m.captured] : ''}, pero no alcanza.`; }
    $('say').textContent = t + '  ·  Línea: ' + listTxt(k);
    await say(t, 2200); if (run.stop) return;
    board.set(m.after, { last: m, arrows: [], animate: m }); moveSound(m); fen = m.after; prev = m;
    await sleep(650);
  }
  if (run.stop) return;
  const end = `Así ${who === 'tú' ? 'podías ganar' : who === 'tu rival' ? 'podía ganarte tu rival' : 'se ganaba'}: ${line.filter(m => m.color === mi.mover).map(m => san(m.san)).join(', ')}. Pulsa «Volver a la partida» cuando quieras.`;
  $('say').textContent = end; lineRun = null; await say(end, 0);
}
async function say(t, minMs) { if (S.voice !== 'off' && (tts || synth)) { await speak(t, true); await sleep(250); } else await sleep(minMs); }

// navegación
$('moves').onclick = e => {
  const b = e.target.closest('.mv'); if (!b) return;
  if (mode === 'review') { stopAuto(); show(+b.dataset.i, false); }
  else if (G) { const n = G.g.history().length; G.view = +b.dataset.i === n ? null : +b.dataset.i; renderLive(); }
};
function nav(d) {
  if (lineRun) { stopLine(); if (mode === 'review') return show(cur, false, { silent: true }); renderLive(); return; }
  if (mode === 'review') {
    stopAuto();
    if (explore) { if (d === -1 && explore.moves.length > 1) { explore.moves.pop(); explore.fens.pop(); const m = explore.moves[explore.moves.length - 1]; board.set(m.after, { last: m }); $('who').textContent = 'Tu idea: ' + explore.moves.map(x => san(x.san)).join(' '); return; } explore = null; }
    if (lineView) return stepLine(d);
    if (d === -99) return show(0, false); if (d === 99) return show(R.moves.length, false); return show(cur + d);
  }
  if (!G) return; const n = G.g.history().length; let v = G.view == null ? n : G.view;
  v = d === -99 ? 0 : d === 99 ? n : Math.max(0, Math.min(n, v + d));
  const was = G.view == null ? n : G.view; const fwd = d === 1 && v === was + 1;
  G.view = v === n ? null : v; renderLive(fwd ? G.g.history({ verbose: true })[v - 1] : null);
  if (fwd) moveSound(G.g.history({ verbose: true })[v - 1]);
}
$('bNextBig').onclick = () => { stopAuto(); if (lineRun || explore) { stopLine(); explore = null; return show(cur, false, { silent: true }); } if (cur < R.moves.length) show(cur + 1); else { R.summarized = true; speakSummary(); } };
$('bFirst').onclick = () => nav(-99); $('bPrev').onclick = () => nav(-1); $('bNext').onclick = () => nav(1); $('bLast').onclick = () => nav(99);
$('bFlip').onclick = () => { board.flip = !board.flip; if (mode === 'review') show(cur, false, { silent: true }); else if (G) renderLive(); };
document.addEventListener('keydown', e => {
  if (view !== 'game' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); nav(1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); nav(-1); }
  if (e.key === 'Escape' && G && G.premove) { G.premove = null; board.premove = null; board.draw(); }
});
$('bBest').onclick = () => {
  stopAuto();
  const x = R && R.moves[cur - 1]; if (!x || !x.best) return;
  board.set(R.fens[cur - 1], { arrows: [{ from: x.best.slice(0, 2), to: x.best.slice(2, 4), c: BLUE }] });
  setEval(R.pos[cur - 1].s);
  const why = whyES(x.m.before, R.pos[cur - 1].pv, x.c, R.pos[cur - 1].s);
  const t = `La mejor era ${san(x.why.bestSan)}${why ? ', ' + why : ''}. Línea del motor: ${x.why.bestLine.map(san).join(' ')}.`;
  $('say').textContent = t; speak(t, true);
};
$('bLine').onclick = () => { stopAuto(); const p = R && R.pos[cur]; if (!p || !p.pv) return; lineView = { line: pvSan(R.fens[cur], p.pv, 10), k: 0 }; stepLine(1); };
function stepLine(d) {
  lineView.k = Math.max(0, Math.min(lineView.line.length, lineView.k + d));
  if (lineView.k === 0) return show(cur, false, { silent: true });
  const m = lineView.line[lineView.k - 1];
  board.set(m.after, { last: m, animate: d === 1 ? m : null }); if (d === 1) moveSound(m);
  $('say').textContent = `Línea del motor (${lineView.k}/${lineView.line.length}): ${lineView.line.map((x, j) => j === lineView.k - 1 ? '[' + san(x.san) + ']' : san(x.san)).join(' ')}. Usa ‹ › para moverte; « vuelve a la partida.`;
}

/* ================= Entrenador con IA (solo en la versión de Claude) ================= */
function context() {
  const p = P();
  let c = `Eres ${p.name}, entrenador de ajedrez: ${p.desc}. Hablas en español, tuteas y explicas para un aficionado que quiere aprender. Tu respuesta se leerá en voz alta: frases naturales, sin listas, sin títulos, sin símbolos. Usa solo los datos del motor que te doy: no inventes jugadas ni variantes. Escribe las jugadas en notación ${S.nota === 'es' ? 'española (R, D, T, A, C)' : 'inglesa'}. Sé breve: 2 a 5 frases.\n\n`;
  if (mode === 'review') {
    const x = R.moves[cur - 1];
    const list = R.moves.slice(0, cur).map((m, j) => (m.c === 'w' ? moveNo(j) + '. ' : '') + m.m.san).join(' ');
    c += `Partida: ${R.h.White || 'Blancas'} vs ${R.h.Black || 'Negras'}. ${R.me ? 'El alumno juega con ' + (R.me === 'w' ? 'blancas' : 'negras') + '.' : ''}${R.opening ? ' Apertura: ' + R.opening + '.' : ''}\nJugadas: ${list || '(inicio)'}\nFEN: ${R.fens[cur]}\nEvaluación (desde blancas): ${fmt(R.pos[cur].s)}\n`;
    if (x) c += `Última jugada: ${x.m.san}, de ${R.me ? (x.c === R.me ? 'el alumno' : 'su rival') : (x.c === 'w' ? 'blancas' : 'negras')}, clasificada "${CLS[x.k].n}". Antes: ${fmt(R.pos[cur - 1].s)}. Mejor según el motor: ${x.why.bestSan || '?'} (línea: ${x.why.bestLine.join(' ')}). Mejor respuesta tras la jugada: ${x.why.reply.join(' ') || '-'}.\n`;
  } else if (G && G.g) {
    c += `Partida en curso: el alumno juega con ${G.color === 'w' ? 'blancas' : 'negras'} contra un bot de nivel ${G.bot.elo}. NO le digas directamente la mejor jugada a menos que la pida; dale ideas.\nJugadas: ${G.g.history().map((m, j) => (j % 2 === 0 ? j / 2 + 1 + '. ' : '') + m).join(' ') || '(inicio)'}\nFEN: ${G.g.fen()}\n`;
  }
  return c;
}
async function askAI(question) {
  if (!sample) return; const out = $('ai');
  const msgs = chat.length ? [...chat, { role: 'user', content: question }] : [{ role: 'user', content: context() + '\nPregunta del alumno: ' + question }];
  out.textContent = 'Pensando…';
  try {
    const r = await sample(msgs, { cache: false, onText: ({ text }) => { out.textContent = text; } });
    out.textContent = r.text; chat = [...msgs, { role: 'assistant', content: r.text }];
    if (S.voice !== 'off') speak(r.text, true);
  } catch (e) { out.textContent = e && e.code === 'rate_limited' ? 'Has hecho muchas preguntas seguidas. Espera un poco.' : 'No pude responder ahora.'; }
}
$('bMore').onclick = () => { if (!sample && mode === 'review') return explainLocal(); stopAuto(); askAI(mode === 'review' ? (R.moves[cur - 1] ? 'Explícame esta jugada: qué idea tenía, por qué recibe esa clasificación y qué debo aprender.' : 'Explícame la idea principal de esta posición.') : '¿Qué debería pensar en esta posición? Dame ideas y planes, sin decirme la jugada exacta.'); };
// «Explicar» sin IA: la explicación completa de la jugada y la línea del motor
function explainLocal() {
  stopAuto(); const x = R.moves[cur - 1]; if (!x) return;
  const bk = bookInfo(x.m.after);
  let t = coachText(x, R.pos, R.me, bk && bk.name ? openingEs(bk.name) : R.opening).replace(/ Evaluación:.*$/, '');
  if (!x.isBest && x.why.bestSan && !/Lo mejor era|Había mate/.test(t)) t += ` La mejor era ${san(x.why.bestSan)}${R.pos[x.i].pv ? ', ' + whyES(x.m.before, R.pos[x.i].pv, x.c, R.pos[x.i].s) : ''} (la flecha azul).`;
  if (x.why.reply.length && ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(x.k)) t += ` Tras ${san(x.m.san)}, lo mejor para el otro bando es ${x.why.reply.slice(0, 3).map(san).join(' ')}.`;
  $('say').textContent = t; speak(t, true);
}
$('askF').onsubmit = e => { e.preventDefault(); const q = $('askI').value.trim(); if (!q) return; $('askI').value = ''; askAI(q); };
async function summaryAI() {
  const me = R.me || 'w', st = R.stats[me], p = P();
  const key = R.moves.filter(m => m.c === me && m.loss >= 10).map(m => `${moveNo(m.i)}. ${m.m.san} (${CLS[m.k].n}, mejor: ${m.why.bestSan || '?'})`).join('; ');
  const prompt = `Eres ${p.name}, entrenador de ajedrez: ${p.desc}. En español y tuteando, da al alumno un resumen hablado de su partida en 4 a 7 frases naturales (se leerá en voz alta, sin listas): qué hizo bien, sus errores clave y 2 consejos concretos. No inventes jugadas.\nPartida: ${R.h.White || 'Blancas'} vs ${R.h.Black || 'Negras'}, resultado ${R.h.Result || '?'}. Apertura: ${R.opening || 'desconocida'}. El alumno juega con ${me === 'w' ? 'blancas' : 'negras'}.\nPrecisión: ${st.acc.toFixed(1)}.\nConteo: ${ORDER.filter(k => st.cnt[k]).map(k => CLS[k].n + ' ' + st.cnt[k]).join(', ')}.\nErrores clave: ${key || 'ninguno grave'}.\nJugadas: ${R.moves.map((m, j) => (m.c === 'w' ? moveNo(j) + '. ' : '') + m.m.san).join(' ')}`;
  const out = $('sumAI'); out.textContent = 'Pensando…';
  try { const r = await sample(prompt, { onText: ({ text }) => { out.textContent = text; } }); out.textContent = r.text; speak(r.text, true); }
  catch (e) { out.textContent = 'No pude generar el resumen ahora.'; }
}
let listening = false, dictWired = false;
$('bMic').onclick = () => {
  if (!dict) return;
  if (!dictWired) {
    dictWired = true;
    dict.onPartial(({ text }) => { $('askI').value = text; });
    dict.onFinal(({ text }) => { $('askI').value = text; });
    dict.onState(({ state }) => { listening = state === 'listening'; $('bMic').classList.toggle('on', listening); $('bMic').textContent = listening ? 'Escuchando…' : 'Hablar'; if (!listening && $('askI').value.trim()) $('askF').requestSubmit(); });
  }
  if (listening) { dict.stop().catch(() => {}); return; }
  stopSpeak(); $('askI').value = '';
  dict.start().catch(e => { if (e && e.code === 'not_granted') { dict = null; refreshCaps(); toast('El micrófono no está permitido. Puedes escribir tu pregunta.'); } });
};

/* ================= Historial ================= */
let histSort = 'date', histFilter = 'all', delArm = null;
$('histSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; histSort = b.dataset.s; [...$('histSeg').children].forEach(x => x.classList.toggle('on', x === b)); renderHist(); };
$('histTabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; histFilter = b.dataset.f; [...$('histTabs').children].forEach(x => x.classList.toggle('on', x === b)); renderHist(); };
function resultFor(g) { if (!g.me || !g.r || g.r === '*') return null; if (g.r === '1/2-1/2') return 'T'; return (g.r === '1-0') === (g.me === 'w') ? 'G' : 'P'; }
// datos de cada partida para el historial (precisión de los dos, jugadas): se calculan una vez
function histInfo(g) {
  if (g._i) return g._i;
  try {
    const pos = typeof g.pos === 'string' ? JSON.parse(g.pos) : g.pos;
    const rv = buildReview(g.pgn, pos, g.me, null, g.bot ? (BOTS.find(b => b.id === g.bot) || {}).elo : null);
    const tc = /^(\d+)(?:\+(\d+))?$/.exec(rv.h.TimeControl || '');
    g._i = { aw: rv.stats.w.acc, ab: rv.stats.b.acc, n: Math.ceil(rv.moves.length / 2), we: rv.h.WhiteElo, be: rv.h.BlackElo, end: rv.h.Termination || '', fen: rv.fens[rv.fens.length - 1], tc: tc ? (tc[2] && +tc[2] ? `${Math.round(tc[1] / 60)} | ${tc[2]}` : +tc[1] >= 60 ? `${Math.round(tc[1] / 60)} min` : `${tc[1]} s`) : '' };
    if (g.me) g.acc = +rv.stats[g.me].acc.toFixed(1);
  } catch { try { g._i = { aw: null, ab: null, n: null }; } catch { return { aw: null, ab: null, n: null }; } }
  return g._i || { aw: null, ab: null, n: null };
}
function renderHist() {
  try { renderHist0(); } catch (e) { console.error('hist', e); $('hist').innerHTML = '<div class="card">No pude mostrar el historial. Recarga la app; si sigue igual, avísame.</div>'; }
}
function renderHist0() {
  const pass = g => histFilter === 'all' || (histFilter === 'fav' ? g.fav : (g.mode || 'analisis') === histFilter);
  games.forEach(histInfo);
  const list = games.filter(pass).sort(histSort === 'best' ? (a, b) => (b.acc || 0) - (a.acc || 0) : (a, b) => (b.ts || 0) - (a.ts || 0));
  $('histNote').textContent = games.length ? `${list.length} de ${games.length} partida${games.length > 1 ? 's' : ''} · guardadas${db ? ' en tu cuenta' : ' en este dispositivo'}` : '';
  if (!list.length) { $('hist').innerHTML = `<div class="card">${games.length ? 'No hay partidas en esta pestaña.' : 'Aún no has analizado partidas. Juega contra un bot o pega una partida en <b>Analizar partida</b>.'}</div>`; return; }
  const MODE = { analisis: 'Analizada', bot: 'Contra bot', coach: 'Con entrenador' };
  const END = t => /resign/i.test(t) ? 'Abandono' : /checkmate/i.test(t) ? 'Jaque mate' : /time/i.test(t) ? 'Tiempo' : /draw|stalemate|repetition|agreement/i.test(t) ? 'Tablas' : '';
  const thumb = fen => { let o = ''; const rows = fen.split(' ')[0].split('/'); for (let r = 0; r < 8; r++) { let f = 0; for (let x = 0; x < 8; x++) o += `<rect x="${x * 40}" y="${r * 40}" width="40" height="40" fill="${(x + r) % 2 ? 'var(--dk)' : 'var(--lt)'}"/>`; for (const ch of rows[r]) { if (/\d/.test(ch)) { f += +ch; continue; } o += `<use href="#${ch === ch.toUpperCase() ? 'w' : 'b'}${ch.toLowerCase()}" x="${f * 40}" y="${r * 40}"/>`; f++; } } return `<svg class="thumb" viewBox="0 0 320 320" aria-hidden="true">${o}</svg>`; };
  const TCI = { bot: '🤖', coach: '🎓', analisis: '⏱' };
  $('hist').innerHTML = list.map((g, i) => { try {
    const r = resultFor(g), I = histInfo(g), d = new Date(g.ts || Date.now());
    const sc = g.r === '1-0' ? ['1', '0'] : g.r === '0-1' ? ['0', '1'] : g.r === '1/2-1/2' ? ['½', '½'] : ['', ''];
    const pl = (c, name, elo) => `<div class="pl"><span class="sq ${c}"></span><b>${esc(name)}</b>${elo ? `<small>(${esc(elo)})</small>` : ''}${g.me === c ? '<small class="you">tú</small>' : ''}</div>`;
    const ac = v => v != null ? v.toFixed(1) : '–';
    return `<div class="hrow3">
      <button class="tb" data-open="${esc(g.id)}" aria-label="Revisar">${I.fen ? thumb(I.fen) : ''}</button>
      <div class="tc"><span>${TCI[g.mode || 'analisis'] || '⏱'}</span><b>${esc(I.tc || (g.mode === 'bot' ? 'Bot' : g.mode === 'coach' ? 'Clase' : '—'))}</b></div>
      <div class="hm">${pl('w', g.w, I.we)}${pl('b', g.b, I.be)}
        <small class="hmeta">${g.opening ? esc(g.opening) + ' · ' : ''}${I.n ? I.n + ' jugadas' : ''}${END(I.end) ? ' · ' + END(I.end) : ''}</small></div>
      <div class="sc"><span>${sc[0]}</span><span>${sc[1]}</span></div>
      <span class="hr ${r || 'x'}" title="${r === 'G' ? 'Ganada' : r === 'P' ? 'Perdida' : r === 'T' ? 'Tablas' : ''}">${histSort === 'best' ? i + 1 : r === 'G' ? '+' : r === 'P' ? '−' : r === 'T' ? '=' : '·'}</span>
      <div class="ac"><span class="${g.me === 'w' ? 'mine' : ''}">${ac(I.aw)}</span><span class="${g.me === 'b' ? 'mine' : ''}">${ac(I.ab)}</span></div>
      <button data-open="${esc(g.id)}" class="rv">Revisar</button>
      <span class="dt">${esc(d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }))}</span>
      <span class="hb"><button class="fav ${g.fav ? 'on' : ''}" data-fav="${esc(g.id)}" aria-label="Favorita">${g.fav ? '♥' : '♡'}</button><button class="del" data-del="${esc(g.id)}" aria-label="Borrar">${delArm === g.id ? '¿Borrar?' : '🗑'}</button></span>
    </div>`;
  } catch (e) { console.error('hist row', e); return ''; } }).join('');
}
/* ---- Copia de seguridad: exportar / importar ---- */
const exportData = () => JSON.stringify({ app: 'repaso', v: 1, at: Date.now(), games: games.map(g => { const { _i, ...r } = g; return r; }) });
const expName = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `repaso-historial-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.json`; };
$('bExport').onclick = () => {
  if (!games.length) { toast('Aún no hay partidas que exportar.'); return; }
  const file = (() => { try { return new File([exportData()], expName(), { type: 'application/json' }); } catch { return null; } })();
  const canShare = !window.claude && file && navigator.canShare && navigator.canShare({ files: [file] });
  $('expShare').classList.toggle('hide', !canShare);
  $('expSave').classList.toggle('hide', !!window.claude);
  $('expTxt').textContent = `${games.length} partida${games.length > 1 ? 's' : ''} con su análisis. ` + (window.claude
    ? 'Copia el texto y pégalo en «Importar» (en Historial) en tu otro dispositivo (por ejemplo, mándatelo por WhatsApp o correo). En esta versión de Claude tus partidas ya se guardan en tu cuenta.'
    : canShare ? 'Pulsa «Compartir archivo» y mándalo a tu otro dispositivo por WhatsApp, correo o AirDrop. Allí ábrelo con «Importar» (en Historial).'
    : 'Guarda el archivo y pásalo a tu otro dispositivo (correo, WhatsApp, USB…). Allí ábrelo con «Importar» (en Historial).');
  $('dExp').classList.remove('hide');
  $('expShare').onclick = async () => { try { await navigator.share({ files: [file], title: 'Historial de Repaso' }); $('dExp').classList.add('hide'); } catch (e) { if (e && e.name !== 'AbortError') toast('No se pudo compartir; usa «Copiar texto».'); } };
  $('expSave').onclick = () => { try { const u = URL.createObjectURL(file); const a = document.createElement('a'); a.href = u; a.download = expName(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('Archivo guardado en Descargas.'); } catch { toast('No se pudo guardar; usa «Copiar texto».'); } };
  $('expCopy').onclick = async () => { try { await navigator.clipboard.writeText(exportData()); toast('Copiado. Pégalo en «Importar» (en Historial) en tu otro dispositivo.', 4000); } catch { toast('No se pudo copiar.'); } };
};
$('expClose').onclick = () => $('dExp').classList.add('hide');
$('bImport').onclick = () => { $('impTxt').value = ''; $('impFile').value = ''; $('dImp').classList.remove('hide'); };
$('impClose').onclick = () => $('dImp').classList.add('hide');
$('impFile').onchange = async () => { const f = $('impFile').files[0]; if (!f) return; try { $('impTxt').value = await f.text(); importNow(); } catch { toast('No pude leer ese archivo.'); } };
$('impGo').onclick = () => importNow();
async function importNow() {
  const txt = $('impTxt').value.trim(); if (!txt) { toast('Elige un archivo o pega el texto.'); return; }
  let data; try { data = JSON.parse(txt); } catch { toast('Ese texto no es un historial exportado de Repaso.', 3500); return; }
  const list = Array.isArray(data) ? data : data && Array.isArray(data.games) ? data.games : null;
  if (!list) { toast('Ese texto no es un historial exportado de Repaso.', 3500); return; }
  const have = new Set(games.map(g => g.id)); let added = 0;
  const ok = list.filter(g => g && typeof g === 'object' && typeof g.id === 'string' && typeof g.pgn === 'string' && g.pos && !have.has(g.id))
    .sort((a, b) => (a.ts || 0) - (b.ts || 0));
  $('impGo').disabled = true; saveGame.bulk = true;
  for (const g of ok) { const rec = { ...g }; delete rec._i; if (typeof rec.pos !== 'string') rec.pos = JSON.stringify(rec.pos); if (rec.times && typeof rec.times !== 'string') rec.times = JSON.stringify(rec.times); await saveGame(rec); added++; }
  $('impGo').disabled = false;
  saveGame.bulk = false; games.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const kept = persist();
  $('dImp').classList.add('hide');
  const dup = list.length - added;
  toast(added ? `${added} partida${added > 1 ? 's' : ''} importada${added > 1 ? 's' : ''}${dup ? ` (${dup} ya las tenías)` : ''}.` : 'No había partidas nuevas: ya las tenías todas.', 4000);
  if (!db && kept < games.length) setTimeout(() => toast(`Este dispositivo solo tiene espacio para ${kept} partidas; las más antiguas no se guardarán.`, 5000), 4200);
  renderHist();
}
$('hist').onclick = async e => {
  const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
  const f = e.target.closest('[data-fav]'); if (f) { const g = games.find(x => x.id === f.dataset.fav); if (g) { g.fav = !g.fav; const { _i, ...rec } = g; saveGame(rec).then(() => { const n = games.find(x => x.id === g.id); if (n) n._i = _i; renderHist(); }); renderHist(); } return; }
  if (d) { if (delArm === d.dataset.del) { delArm = null; await deleteGame(d.dataset.del); } else { delArm = d.dataset.del; setTimeout(() => { delArm = null; if (view === 'historial') renderHist(); }, 3000); } renderHist(); return; }
  if (!o) return;
  const g = games.find(x => x.id === o.dataset.open); if (!g) return;
  try {
    await loadBook(); const pos = typeof g.pos === 'string' ? JSON.parse(g.pos) : g.pos;
    let me = g.me; if (!me) { me = meFromHeaders(parsePgn(g.pgn).h); if (me) { g.me = me; saveGame(g); } }
    openReview(buildReview(g.pgn, pos, me, g.times ? JSON.parse(g.times) : null, g.bot ? (BOTS.find(b => b.id === g.bot) || {}).elo : null), g);
  } catch { toast('No pude abrir esa partida.'); }
};

/* ================= Estadísticas ================= */
let statC = 'all';
$('stats').addEventListener('click', e => { const b = e.target.closest('[data-sc]'); if (b) { statC = b.dataset.sc; renderStats(); } });
function renderStats() {
  const mineOnly = games.filter(g => g.acc && g.me); let gs = [...(mineOnly.length ? mineOnly : games.filter(g => g.acc))].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const seg = `<div class="seg" style="max-width:420px;margin-bottom:14px">${[['all', 'Todas'], ['w', 'Blancas'], ['b', 'Negras']].map(([k, n]) => `<button data-sc="${k}" class="${statC === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  if (statC !== 'all') gs = gs.filter(g => g.me === statC);
  if (!gs.length && games.length) { $('stats').innerHTML = seg + '<div class="card">No hay partidas tuyas con este color todavía.</div>'; return; }
  if (!gs.length) { $('stats').innerHTML = '<div class="card">Cuando analices partidas, aquí verás tu progreso.</div>'; return; }
  const avg = gs.reduce((s, g) => s + g.acc, 0) / gs.length;
  const last10 = gs.slice(-10), avg10 = last10.reduce((s, g) => s + g.acc, 0) / last10.length;
  const res = { G: 0, P: 0, T: 0 }; gs.forEach(g => { const r = resultFor(g); if (r) res[r]++; });
  const best = gs.reduce((a, b) => (b.acc > a.acc ? b : a));
  const vsBot = {}; gs.filter(g => g.bot).forEach(g => { const r = resultFor(g); const v = vsBot[g.bot] || (vsBot[g.bot] = { G: 0, P: 0, T: 0 }); if (r) v[r]++; });
  const trend = gs.slice(-24);
  const nR = res.G + res.T + res.P, pc = n => nR ? ` <span class="pct">${(n / nR * 100).toFixed(1)}%</span>` : '';
  $('stats').innerHTML = seg + `
    <div class="wdl">
      <div class="card"><div class="big">${gs.length}</div><small>▦ Partidas</small></div>
      <div class="card"><div class="big">${res.G}</div><small><i class="sqk g">+</i> Victorias${pc(res.G)}</small></div>
      <div class="card"><div class="big">${res.T}</div><small><i class="sqk t">=</i> Tablas${pc(res.T)}</small></div>
      <div class="card"><div class="big">${res.P}</div><small><i class="sqk p">−</i> Derrotas${pc(res.P)}</small></div>
    </div>
    <div class="kpis" style="margin-top:14px">
      <div class="card"><div class="big">${avg10.toFixed(1)}</div><small>Precisión media (últimas ${last10.length})</small></div>
      <div class="card"><div class="big">≈ ${estRating(avg10)}</div><small>Nivel estimado (orientativo)</small></div>
      <div class="card"><div class="big">${best.acc.toFixed(1)}</div><small>Tu mejor precisión</small></div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Tu precisión, partida a partida</h3><div class="trend">${trend.map(g => `<i style="height:${Math.max(3, g.acc)}%" title="${(g.acc).toFixed(1)}"></i>`).join('')}</div><small style="color:var(--mute)">Media total: ${avg.toFixed(1)} · Mejor partida: ${esc(best.w)} vs ${esc(best.b)} (${best.acc.toFixed(1)})</small></div>
    ${Object.keys(vsBot).length ? `<div class="card" style="margin-top:14px"><h3 style="margin-bottom:8px">Contra los bots</h3><table><thead><tr><th>Bot</th><th>Ganadas</th><th>Tablas</th><th>Perdidas</th></tr></thead><tbody>${BOTS.filter(b => vsBot[b.id]).map(b => `<tr><td>${b.name} (${b.elo >= 2700 ? 'Maestro' : b.elo})</td><td>${vsBot[b.id].G}</td><td>${vsBot[b.id].T}</td><td>${vsBot[b.id].P}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}

/* ================= Ajustes ================= */
$('sPersona').innerHTML = Object.entries(PERSONAS).map(([k, p]) => `<option value="${k}">${p.name} · ${p.tag}</option>`).join('');
function fillVoices() {
  const vs = esVoices(); const box = $('sVoiceRow');
  box.classList.toggle('hide', !!tts || !vs.length);
  $('sVoiceName').innerHTML = `<option value="">Automática (la más natural)</option>` + vs.map(v => `<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  $('sVoiceName').value = vs.some(v => v.name === S.voiceName) ? S.voiceName : '';
}
if (synth) try { synth.addEventListener('voiceschanged', () => { if (!$('dSet').classList.contains('hide')) fillVoices(); }); } catch {}
const TOGGLES = [['tEval', 'showEval'], ['tSum', 'postSummary'], ['tTimes', 'showTimes'], ['tIcons', 'showIcons']];
$('hSet').onclick = () => {
  $('sName').value = S.name; $('sUser').value = S.user; $('sPersona').value = S.persona; $('sVoice').value = S.voice; $('sTheme').value = S.theme; $('sNota').value = S.nota; $('sSound').value = S.sound ? '1' : '0';
  TOGGLES.forEach(([id, k]) => { $(id).checked = !!S[k]; });
  fillVoices(); $('dSet').classList.remove('hide');
};
$('bVoiceTest').onclick = () => { const prev = S.voiceName, pp = S.persona; S.voiceName = $('sVoiceName').value; S.persona = $('sPersona').value; speak(`Hola, soy ${P().name}. Caballo a f3, buena jugada de desarrollo.`, true).finally(() => { S.voiceName = prev; S.persona = pp; }); };
$('bSoundTest').onclick = () => { const was = sound.on; sound.on = true; ['move', 'capture', 'castle', 'check'].forEach((k, i) => setTimeout(() => play(k), i * 450)); setTimeout(() => sound.on = was, 2000); };
$('bSetOk').onclick = () => {
  Object.assign(S, { user: $('sUser').value.trim(), name: $('sName').value.trim(), persona: $('sPersona').value, voice: $('sVoice').value, voiceName: $('sVoiceName').value, theme: $('sTheme').value, nota: $('sNota').value, sound: $('sSound').value === '1' });
  TOGGLES.forEach(([id, k]) => { S[k] = $(id).checked; });
  saveS(); applyTheme(); $('dSet').classList.add('hide');
  homeBoard.draw();
  if (mode === 'review' && view === 'game') { R.me = R.me || meFromHeaders(R.h); $('evalbar').classList.toggle('hide', !S.showEval); $('graph').classList.toggle('hide', !S.showEval); renderReviewMoves(); show(cur, false, { silent: true }); renderSummary(); } else if (G && G.g && view === 'game') renderLive();
};

route();
