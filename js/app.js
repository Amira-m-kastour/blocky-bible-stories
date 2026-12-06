// Blocky Bible Stories: library, player and narration.
import { SECTIONS } from './stories/index.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ------------------------------------------------------------ load stories
const modules = await Promise.all(SECTIONS.map(s => import('./stories/' + s.file)));
const STORIES = [];
modules.forEach((m, i) => m.default.forEach(st => STORIES.push({ ...st, section: SECTIONS[i] })));
const byId = new Map(STORIES.map(s => [s.id, s]));
$('#count').textContent = STORIES.length;

// ------------------------------------------------------------ library
let testament = 'all', query = '';
function renderLibrary() {
  const q = query.trim().toLowerCase(); let shown = 0;
  const html = SECTIONS.map(sec => {
    if (testament !== 'all' && sec.testament !== testament) return '';
    const list = STORIES.filter(s => s.section === sec && (!q || (s.title + ' ' + s.ref + ' ' + s.beats.map(b => b[1]).join(' ')).toLowerCase().includes(q)));
    if (!list.length) return ''; shown += list.length;
    return `<section class="sec" id="sec-${sec.id}"><div class="sec-head"><h3>${esc(sec.title)}</h3><span>${esc(sec.refs)}</span><span class="n">${list.length} ${list.length === 1 ? 'story' : 'stories'}</span></div><div class="grid">${list.map(card).join('')}</div></section>`;
  }).join('');
  $('#sections').innerHTML = html; $('#empty').hidden = shown > 0;
}
function card(s) {
  const mins = Math.max(1, Math.round(s.beats.reduce((a, b) => a + beatSeconds(b[1]), 0) / 60));
  return `<a class="card" href="#/story/${s.id}"><div class="thumb" style="background-image:url('assets/thumbs/${s.id}.jpg')">${s.film ? '<span class="film-badge">Film</span>' : ''}<span class="play" aria-hidden="true">&#9654;</span></div><div class="meta"><strong>${esc(s.title)}</strong><span>${esc(s.ref)} · ${mins} min</span></div></a>`;
}
$('#search').addEventListener('input', e => { query = e.target.value; renderLibrary(); });
document.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { document.querySelectorAll('.chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); testament = c.dataset.t; renderLibrary(); }));
renderLibrary();

const ICON = {
  back: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  prev: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 5v14M19 5l-10 7 10 7z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M18 5v14M5 5l10 7-10 7z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/></svg>',
  voice: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  auto: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M20 12a8 8 0 11-2.3-5.6M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  fs: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
for (const k of ['back', 'prev', 'next', 'voice', 'auto', 'fs']) { const el = document.getElementById(k === 'back' ? 'close' : k); if (el) el.innerHTML = ICON[k]; }

// ------------------------------------------------------------ narration
const synth = window.speechSynthesis;
let voice = null;
function pickVoice() {
  if (!synth) return; const vs = synth.getVoices().filter(v => /^en/i.test(v.lang)); if (!vs.length) return;
  const pref = [/Google UK English Male/i, /Daniel/i, /Microsoft (Ryan|Guy|George|Davis)/i, /Natural/i, /en-GB/i, /Google US English/i];
  for (const re of pref) { const v = vs.find(v => re.test(v.name) || re.test(v.lang)); if (v) { voice = v; return; } }
  voice = vs[0];
}
if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }
function beatSeconds(text) { return Math.max(5, text.split(/\s+/).length / 2.5 + 1.6); }

// ------------------------------------------------------------ player
let stage = null, story = null, bi = 0, t = 0, dur = 6, playing = false, last = 0, speechDone = true, utter = null, ended = false, raf = 0, parseBeat = null;
const prefs = { voice: true, cc: true, auto: false };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('bbs-prefs') || '{}')); } catch (e) { }
const savePrefs = () => { try { localStorage.setItem('bbs-prefs', JSON.stringify(prefs)); } catch (e) { } };
function syncToggles() { for (const k of ['voice', 'cc', 'auto']) { const b = $('#' + k); b.classList.toggle('on', !!prefs[k]); b.setAttribute('aria-pressed', !!prefs[k]); } $('#caption').classList.toggle('off', !prefs.cc); }
syncToggles();

async function ensureStage() {
  if (stage) return; const eng = await import('./engine.js'); parseBeat = eng.parseBeat; stage = new eng.Stage($('#stage'));
  if (innerWidth < 800) stage.sun.shadow.mapSize.set(1024, 1024);
  addEventListener('resize', () => stage && stage.resize());
}
async function openStory(id) {
  const s = byId.get(id); if (!s) { location.hash = '#/'; return; }
  await ensureStage(); story = s; $('#player').hidden = false; document.body.style.overflow = 'hidden';
  $('#ptitle').textContent = s.title; $('#pref').textContent = s.ref;
  $('#titlecard h2').textContent = s.title; $('#titlecard .ref').textContent = s.ref;
  $('#dots').innerHTML = s.beats.map((_, i) => `<button aria-label="Scene ${i + 1}"></button>`).join('');
  $('#dots').querySelectorAll('button').forEach((b, i) => b.onclick = () => goBeat(i));
  stage.resize(); document.title = s.title + ' · Blocky Bible Stories';
  goBeat(0); setPlaying(true); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
}
function closeStory() {
  stopSpeech(); setPlaying(false); cancelAnimationFrame(raf); $('#player').hidden = true; document.body.style.overflow = ''; story = null; document.title = 'Blocky Bible Stories · In tribute to Mamdouh Kastour';
  if (document.fullscreenElement) document.exitFullscreen?.();
}
function goBeat(i) {
  if (!story) return; ended = false; $('#endcard').hidden = true; bi = Math.max(0, Math.min(story.beats.length - 1, i)); t = 0;
  const [spec, text] = story.beats[bi]; dur = beatSeconds(text);
  stage.load(parseBeat(spec, text), story.id, bi);
  $('#caption').textContent = text; $('#titlecard').classList.toggle('gone', bi > 0);
  if (bi === 0) setTimeout(() => { if (story && bi === 0) $('#titlecard').classList.add('gone'); }, 3500);
  $('#dots').querySelectorAll('button').forEach((b, k) => { b.classList.toggle('cur', k === bi); b.classList.toggle('done', k < bi); });
  speak(text);
}
function speak(text) {
  stopSpeech(); speechDone = true; if (!prefs.voice || !synth || !playing) return;
  utter = new SpeechSynthesisUtterance(text); if (voice) utter.voice = voice; utter.lang = voice?.lang || 'en-GB'; utter.rate = .95; utter.pitch = 1;
  speechDone = false; utter.onend = utter.onerror = () => { speechDone = true; };
  synth.speak(utter);
}
function stopSpeech() { if (synth) synth.cancel(); speechDone = true; }
function setPlaying(p) {
  playing = p; const b = $('#play'); b.innerHTML = p ? ICON.pause : ICON.play; b.setAttribute('aria-label', p ? 'Pause' : 'Play');
  if (!synth) return; if (!p) synth.pause(); else if (synth.paused) synth.resume();
}
function finish() {
  ended = true; setPlaying(false); stopSpeech(); const s = story; const idx = STORIES.indexOf(s); const nxt = STORIES[idx + 1];
  $('#endcard h2').textContent = s.title; $('#endcard .ref').textContent = s.ref; $('#endcard').hidden = false;
  $('#nextstory').hidden = !nxt; $('#nextstory').textContent = nxt ? 'Next: ' + nxt.title : '';
  $('#nextstory').onclick = () => { location.hash = '#/story/' + nxt.id; };
  if (prefs.auto && nxt) setTimeout(() => { if (ended && story === s) location.hash = '#/story/' + nxt.id; }, 4000);
}
function loop(now) {
  raf = requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; if (!story) return;
  if (playing) {
    t += dt;
    const minDone = t >= dur; const voiceWait = prefs.voice && synth && !speechDone && t < dur * 2.2;
    if (minDone && !voiceWait && t > (prefs.voice && synth ? .2 : 0)) { if (bi < story.beats.length - 1) goBeat(bi + 1); else if (!ended) finish(); }
  }
  stage.update(Math.min(t, dur * 1.4), dur); stage.render();
}

// controls
$('#close').onclick = () => { location.hash = '#library'; };
$('#play').onclick = () => { if (ended) { goBeat(0); setPlaying(true); speak(story.beats[0][1]); return; } setPlaying(!playing); if (playing && speechDone && t < dur) speak(story.beats[bi][1]); };
$('#prev').onclick = () => goBeat(bi - 1);
$('#next').onclick = () => { if (bi < story.beats.length - 1) goBeat(bi + 1); else finish(); };
$('#replay').onclick = () => { setPlaying(true); goBeat(0); };
$('#voice').onclick = () => { prefs.voice = !prefs.voice; savePrefs(); syncToggles(); if (!prefs.voice) stopSpeech(); else if (playing) speak(story.beats[bi][1]); };
$('#cc').onclick = () => { prefs.cc = !prefs.cc; savePrefs(); syncToggles(); };
$('#auto').onclick = () => { prefs.auto = !prefs.auto; savePrefs(); syncToggles(); };
$('#fs').onclick = () => { const p = $('#player'); if (document.fullscreenElement) document.exitFullscreen?.(); else p.requestFullscreen?.(); };
addEventListener('keydown', e => {
  if (!story) return;
  if (e.key === 'Escape' && !document.fullscreenElement) $('#close').click();
  else if (e.key === ' ') { e.preventDefault(); $('#play').click(); }
  else if (e.key === 'ArrowRight') $('#next').click();
  else if (e.key === 'ArrowLeft') $('#prev').click();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && story && playing) setPlaying(false); });

// ------------------------------------------------------------ routing
function route() {
  const m = location.hash.match(/^#\/story\/([\w-]+)/);
  if (m) openStory(m[1]); else if (story) closeStory();
}
addEventListener('hashchange', route); route();
