// Blocky Bible Stories: library, player and narration, in English and Arabic.
import { SECTIONS } from './stories/index.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stripTashkeel = s => s.replace(/[ً-ْٰـ]/g, '');
const normAr = s => stripTashkeel(s).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const arNum = n => Number(n).toLocaleString('ar-EG');

// ------------------------------------------------------------ language
const params = new URLSearchParams(location.search);
let lang = params.get('lang') || (() => { try { return localStorage.getItem('bbs-lang'); } catch (e) { return null; } })() || ((navigator.language || '').startsWith('ar') ? 'ar' : 'en');
if (!['en', 'ar'].includes(lang)) lang = 'en';

const SEC_AR = {
  beginnings: ['من الخليقة إلى بابل', 'التكوين ١–١١'], patriarchs: ['الآباء', 'التكوين ١٢–٥٠'], exodus: ['الخروج والبرية', 'الخروج، العدد'],
  conquest: ['يشوع والقضاة وراعوث', 'يشوع، القضاة، راعوث'], kingdom: ['الملوك والمملكة', 'صموئيل، الملوك، أخبار الأيام'],
  prophets: ['الأنبياء والسبي والعودة', 'من إشعياء إلى نحميا، وأيوب'], deuterocanon: ['الأسفار القانونية الثانية', 'طوبيا، يهوديت، دانيال ١٣–١٤، المكابيين'],
  nativity: ['ميلاد يسوع', 'متى ١–٢، لوقا ١–٢'], ministry: ['الخدمة والمعجزات', 'الأناجيل'], parables: ['الأمثال', 'الأناجيل'],
  passion: ['الآلام والقيامة', 'الأناجيل، أعمال الرسل ١'], church: ['أعمال الرسل والرؤيا', 'أعمال الرسل، الرؤيا'],
};
const UI = {
  en: {
    title: 'Blocky Bible Stories · In tribute to Mamdouh Kastour', brand: 'Blocky Bible Stories', navStories: 'Stories', navFilm: 'Film', navTribute: 'Tribute', langBtn: 'العربية',
    eyebrow: 'In tribute', h1: 'In tribute to my father,<br><span>Mamdouh Kastour</span> <em>(1950–2020)</em>',
    lead: 'The stories he loved, from the first light of Creation to the river of life in the new Jerusalem, retold in blocks for every generation of our family.',
    begin: 'Begin at the beginning', browse: n => `Browse all ${n} stories`,
    filmEyebrow: 'Featured film', filmTitle: 'David and Goliath', filmText: 'A short film with narration and music, 52 seconds. Every story in the library below is a film too, in English and Arabic.',
    library: 'The Library', search: 'Search stories, people or books', all: 'All', ot: 'Old Testament', nt: 'New Testament', empty: 'No stories match your search.',
    count: n => `${n} ${n === 1 ? 'story' : 'stories'}`, mins: n => `${n} min`, film: 'Film',
    foot: 'In tribute to my father, Mamdouh Kastour (1950–2020).', footSmall: 'Story retellings follow the Bible; scenes are original blocky artwork. Portrait © the Kastour family.',
    end: 'The end', again: 'Watch again', next: t => 'Next: ' + t, mem: 'In tribute to Mamdouh Kastour (1950–2020)', tap: 'Tap play to start with sound',
    aBack: 'Back to library', aPrev: 'Previous scene', aNext: 'Next scene', aPlay: 'Play', aPause: 'Pause', aVoice: 'Narration', aCC: 'Captions', aAuto: 'Play the next story automatically', aFs: 'Full screen', scene: n => 'Scene ' + n, aSearch: 'Search stories', aTestament: 'Testament', aPlayer: 'Story player', noFilm: 'This film could not be loaded. Check your connection and try again.',
  },
  ar: {
    title: 'قصص الكتاب المقدس بالمكعبات · إهداءً إلى ممدوح قسطور', brand: 'قصص الكتاب المقدس بالمكعبات', navStories: 'القصص', navFilm: 'الفيلم', navTribute: 'الإهداء', langBtn: 'English',
    eyebrow: 'إهداء', h1: 'إهداءً إلى أبي،<br><span>ممدوح قسطور</span> <em>(١٩٥٠–٢٠٢٠)</em>',
    lead: 'القصص التي أحبها، من أول نور في الخليقة إلى نهر الحياة في أورشليم الجديدة، نرويها بالمكعبات لكل أجيال عائلتنا.',
    begin: 'ابدأ من البداية', browse: n => `تصفّح القصص كلها (${arNum(n)})`,
    filmEyebrow: 'الفيلم المميز', filmTitle: 'داود وجليات', filmText: 'فيلم قصير بالتعليق الصوتي العربي والموسيقى، مدته دقيقة واحدة. وكل قصص المكتبة أفلام أيضًا بالعربية والإنجليزية.',
    library: 'المكتبة', search: 'ابحث عن قصة أو شخص أو سفر', all: 'الكل', ot: 'العهد القديم', nt: 'العهد الجديد', empty: 'لا توجد قصص مطابقة لبحثك.',
    count: n => n === 1 ? 'قصة واحدة' : n === 2 ? 'قصتان' : n <= 10 ? `${arNum(n)} قصص` : `${arNum(n)} قصة`,
    mins: n => n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتان' : `${arNum(n)} دقائق`, film: 'فيلم',
    foot: 'إهداءً إلى أبي، ممدوح قسطور (١٩٥٠–٢٠٢٠).', footSmall: 'القصص مأخوذة من الكتاب المقدس، والمشاهد رسوم مكعبات أصلية. الصورة © عائلة قسطور.',
    end: 'النهاية', again: 'شاهد مرة أخرى', next: t => 'القصة التالية: ' + t, mem: 'إهداءً إلى ممدوح قسطور (١٩٥٠–٢٠٢٠)', tap: 'اضغط زر التشغيل للبدء بالصوت',
    aBack: 'العودة إلى المكتبة', aPrev: 'المشهد السابق', aNext: 'المشهد التالي', aPlay: 'تشغيل', aPause: 'إيقاف مؤقت', aVoice: 'الراوي', aCC: 'الترجمة المكتوبة', aAuto: 'تشغيل القصة التالية تلقائيًا', aFs: 'ملء الشاشة', scene: n => 'المشهد ' + arNum(n), aSearch: 'البحث في القصص', aTestament: 'العهد', aPlayer: 'مشغل القصة', noFilm: 'تعذّر تحميل هذا الفيلم. تحقّق من اتصالك وحاول مرة أخرى.',
  },
};
// Page-level settings: the 3D page (3d/index.html) sets window.SITE to use its own films, thumbnails and wording.
const SITE = window.SITE || {}; const A = SITE.assets || 'assets/';
const FDIR = SITE.films || A + 'films/', TDIR = SITE.thumbs || A + 'thumbs/';
UI.en.navOther = 'New: 3D films'; UI.ar.navOther = 'جديد: أفلام ثلاثية الأبعاد';
if (SITE.ui) for (const l in SITE.ui) Object.assign(UI[l], SITE.ui[l]);
const featured = l => SITE.featuredId ? filmUrl(SITE.featuredId, l) : SITE.featured ? SITE.featured[l] : (l === 'ar' ? A + 'david-and-goliath-ar.mp4' : A + 'david-and-goliath.mp4');
const featuredPoster = l => SITE.featuredPoster ? SITE.featuredPoster[l] : (l === 'ar' ? A + 'film-poster-ar.jpg' : A + 'film-poster.jpg');
const T = k => UI[lang][k];

// ------------------------------------------------------------ load stories (English scenes + Arabic text)
const modules = await Promise.all(SECTIONS.map(s => import('./stories/' + s.file)));
const STORIES = [];
modules.forEach((m, i) => m.default.forEach(st => STORIES.push({ ...st, section: SECTIONS[i] })));
const byId = new Map(STORIES.map(s => [s.id, s]));
let FILMS = {};
try { FILMS = await (await fetch(SITE.filmIndex || FDIR + 'index.json', { cache: 'no-cache' })).json(); } catch (e) { FILMS = {}; }
// The 3D page lists which 3D films are ready; any story without one plays its blocky film meanwhile.
let READY = null; if (SITE.readyList) try { READY = new Set(await (await fetch(SITE.readyList, { cache: 'no-cache' })).json()); } catch (e) { READY = null; }
const filmUrl = (id, l) => (READY && !READY.has(id) ? A + 'films/' : FDIR) + id + '.' + l + '.mp4';
let arLoaded = false;
async function loadArabic() {
  if (arLoaded) return; const mods = await Promise.all(SECTIONS.map(s => import('./i18n/ar/' + s.file)));
  for (const m of mods) for (const [id, [title, ref, lines]] of Object.entries(m.default)) { const s = byId.get(id); if (s) s.ar = { title, ref, lines, caps: lines.map(stripTashkeel), search: normAr(title + ' ' + ref + ' ' + lines.join(' ')) }; }
  arLoaded = true;
}
const sTitle = s => lang === 'ar' && s.ar ? s.ar.title : s.title;
const sRef = s => lang === 'ar' && s.ar ? s.ar.ref : s.ref;
const sCap = (s, i) => lang === 'ar' && s.ar ? s.ar.caps[i] : s.beats[i][1];
const secTitle = sec => lang === 'ar' ? SEC_AR[sec.id][0] : sec.title;
const secRefs = sec => lang === 'ar' ? SEC_AR[sec.id][1] : sec.refs;

// ------------------------------------------------------------ static text
function applyLanguage() {
  const html = document.documentElement; html.lang = lang; html.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(el => { const v = UI[lang][el.dataset.t]; if (typeof v === 'string') el.innerHTML = v; });
  document.querySelectorAll('[data-ta]').forEach(el => el.setAttribute('aria-label', UI[lang][el.dataset.ta]));
  $('#browse').textContent = T('browse')(STORIES.length); $('#search').placeholder = T('search'); $('#search').setAttribute('aria-label', T('aSearch')); $('.chips').setAttribute('aria-label', T('aTestament')); $('#player').setAttribute('aria-label', T('aPlayer'));
  if (!story) $('#film video').src = featured(lang);
  $('#film video').poster = featuredPoster(lang);
  if (!story) document.title = T('title');
}
$('#lang').addEventListener('click', async () => {
  lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('bbs-lang', lang); } catch (e) { }
  const u = new URL(location.href); u.searchParams.set('lang', lang); history.replaceState(null, '', u);
  if (lang === 'ar') await loadArabic(); applyLanguage(); renderLibrary(); if (story) playerText();
  if (film && story) filmLang();
});

// ------------------------------------------------------------ library
let testament = 'all', query = '';
function renderLibrary() {
  const q = lang === 'ar' ? normAr(query.trim()) : query.trim().toLowerCase(); let shown = 0;
  const html = SECTIONS.map(sec => {
    if (testament !== 'all' && sec.testament !== testament) return '';
    const list = STORIES.filter(s => s.section === sec && (!q || (lang === 'ar' && s.ar ? s.ar.search.includes(q) : (s.title + ' ' + s.ref + ' ' + s.beats.map(b => b[1]).join(' ')).toLowerCase().includes(q))));
    if (!list.length) return ''; shown += list.length;
    return `<section class="sec" id="sec-${sec.id}"><div class="sec-head"><h3>${esc(secTitle(sec))}</h3><span>${esc(secRefs(sec))}</span><span class="n">${T('count')(list.length)}</span></div><div class="grid">${list.map(card).join('')}</div></section>`;
  }).join('');
  $('#sections').innerHTML = html; $('#empty').hidden = shown > 0;
}
function card(s) {
  const mins = Math.max(1, Math.round((FILMS[s.id] ? FILMS[s.id].duration : s.beats.reduce((a, b) => a + beatSeconds(b[1]), 0)) / 60));
  return `<a class="card" href="#/story/${s.id}"><div class="thumb" style="background-image:url('${TDIR}${s.id}.jpg')"><span class="play" aria-hidden="true">&#9654;</span></div><div class="meta"><strong>${esc(sTitle(s))}</strong><span>${esc(sRef(s))} · ${T('mins')(mins)}</span></div></a>`;
}
$('#search').addEventListener('input', e => { query = e.target.value; renderLibrary(); });
document.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { document.querySelectorAll('.chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); testament = c.dataset.testament; renderLibrary(); }));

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
// Live 3D mode only (used when a story has no film): recorded clips in assets/audio/{en,ar}, falling back to a device voice.
const synth = window.speechSynthesis;
const voices = { en: null, ar: null };
function pickVoices() {
  if (!synth) return; const all = synth.getVoices();
  const en = all.filter(v => /^en/i.test(v.lang)); const pref = [/Google UK English Male/i, /Daniel/i, /Microsoft (Ryan|Guy|George|Davis)/i, /Natural/i, /en-GB/i, /Google US English/i];
  voices.en = null; for (const re of pref) { const v = en.find(v => re.test(v.name) || re.test(v.lang)); if (v) { voices.en = v; break; } } if (!voices.en) voices.en = en[0] || null;
  const ar = all.filter(v => /^ar/i.test(v.lang)); voices.ar = ar.find(v => /ar-EG/i.test(v.lang)) || ar.find(v => /Natural|Google/i.test(v.name)) || ar[0] || null;
}
if (synth) { pickVoices(); synth.onvoiceschanged = pickVoices; }
function beatSeconds(text) { return Math.max(5, text.split(/\s+/).length / 2.5 + 1.6); }
const audio = new Audio(); audio.preload = 'auto';


// ------------------------------------------------------------ finished films (assets/films)
// One file per language with the sound inside ({id}.{lang}.mp4): many TV and phone
// browsers refuse to play a second, separate audio stream next to a video.
const filmV = $('#filmv');
let film = null;
const bigPlay = $('#bigplay');
function showBigPlay(on) { bigPlay.hidden = !on; if (on && TV) focusEl(bigPlay, true); }
bigPlay.onclick = () => { showBigPlay(false); setPlaying(true); };
filmV.addEventListener('error', () => { if (film && filmV.getAttribute('src')) { setPlaying(false); showBigPlay(false); $('#caption').textContent = T('noFilm'); } });
function unloadFeatured() { const v = $('#film video'); v.pause(); v.removeAttribute('src'); v.load(); }
function startFilm(s) {
  film = FILMS[s.id]; filmV.hidden = false; $('#stage').style.visibility = 'hidden'; $('#titlecard').classList.add('gone');
  unloadFeatured(); showBigPlay(false);
  filmV.muted = !prefs.voice; filmV.src = filmUrl(s.id, lang); filmV.load();
  filmV.onended = () => { if (story === s) finish(); };
}
function filmLang() {
  const t = filmV.currentTime, wasPlaying = playing && !ended;
  filmV.pause(); filmV.src = filmUrl(story.id, lang); filmV.load();
  filmV.addEventListener('loadedmetadata', () => { try { filmV.currentTime = t; } catch (e) { } if (wasPlaying) filmPlay(true); }, { once: true });
}
function stopFilm() { film = null; showBigPlay(false); filmV.pause(); filmV.hidden = true; filmV.removeAttribute('src'); filmV.load(); $('#stage').style.visibility = ''; }
function filmPlay(p) {
  if (!film) return;
  if (p) {
    showBigPlay(false);
    const pr = filmV.play();
    if (pr && pr.catch) pr.catch(err => {
      if (!film || !err || err.name !== 'NotAllowedError') return;
      playing = false; $('#play').innerHTML = ICON.play; $('#play').setAttribute('aria-label', T('aPlay'));
      $('#caption').textContent = ''; showBigPlay(true);
    });
  } else filmV.pause();
}
function filmSeek(i) {
  if (!film) return; const t = film.starts[Math.max(0, Math.min(film.starts.length - 1, i))] + .05; filmV.currentTime = t;
  if (ended) { ended = false; $('#endcard').hidden = true; setPlaying(true); }
}
function filmTick() {
  const ct = filmV.currentTime;
  let k = 0; while (k + 1 < film.starts.length && ct + .08 >= film.starts[k + 1]) k++;
  if (k !== bi) { bi = k; $('#dots').querySelectorAll('button').forEach((b, j) => { b.classList.toggle('cur', j === bi); b.classList.toggle('done', j < bi); }); }
  const cap = ct >= film.starts[0] - .2 && ct < film.duration - 3.5 ? sCap(story, bi) : '';
  if ($('#caption').textContent !== cap && playing) $('#caption').textContent = cap;
}
// ------------------------------------------------------------ player
let stage = null, story = null, bi = 0, t = 0, dur = 6, playing = false, last = 0, speechDone = true, ended = false, raf = 0, parseBeat = null;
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
function playerText() {
  const s = story; $('#ptitle').textContent = sTitle(s); $('#pref').textContent = sRef(s);
  $('#titlecard h2').textContent = sTitle(s); $('#titlecard .ref').textContent = sRef(s); document.title = sTitle(s) + ' · ' + T('brand');
  $('#dots').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-label', T('scene')(i + 1)));
  $('#play').setAttribute('aria-label', playing ? T('aPause') : T('aPlay'));
  if (!$('#endcard').hidden) { const nxt = STORIES[STORIES.indexOf(s) + 1]; $('#endcard h2').textContent = sTitle(s); $('#endcard .ref').textContent = sRef(s); if (nxt) $('#nextstory').textContent = T('next')(sTitle(nxt)); }
  else if (film && !playing && $('#caption').textContent) $('#caption').textContent = sCap(s, bi);
}
async function openStory(id) {
  const s = byId.get(id); if (!s) { location.hash = '#/'; return; }
  if (lang === 'ar') await loadArabic();
  story = s; $('#film video').pause(); showBigPlay(false); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (!FILMS[s.id]) { try { await ensureStage(); } catch (e) { console.error(e); if (story !== s) return; $('#player').hidden = false; $('#caption').textContent = lang === 'ar' ? 'هذا الجهاز لا يدعم العرض ثلاثي الأبعاد.' : 'This device cannot show 3D scenes.'; return; } }
  $('#player').hidden = false; document.body.style.overflow = 'hidden';
  $('#ptitle').textContent = sTitle(s); $('#pref').textContent = sRef(s);
  $('#titlecard h2').textContent = sTitle(s); $('#titlecard .ref').textContent = sRef(s);
  $('#dots').innerHTML = s.beats.map((_, i) => `<button aria-label="${T('scene')(i + 1)}"></button>`).join('');
  $('#dots').querySelectorAll('button').forEach((b, i) => b.onclick = () => FILMS[s.id] ? filmSeek(i) : goBeat(i));
  if (stage) stage.resize(); document.title = sTitle(s) + ' · ' + T('brand');
  if (FILMS[s.id]) { startFilm(s); bi = 0; ended = false; $('#endcard').hidden = true; $('#caption').textContent = ''; $('#dots').querySelectorAll('button').forEach((b, k) => { b.classList.toggle('cur', k === 0); b.classList.remove('done'); }); setPlaying(true); }
  else { stopFilm(); setPlaying(true); goBeat(0); }
  cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
}
function closeStory() {
  const was = story && story.id;
  if (TV && was) setTimeout(() => focusEl(document.querySelector(`.card[href="#/story/${was}"]`), true), 60);
  stopFilm(); stopSpeech(); setPlaying(false); cancelAnimationFrame(raf); $('#player').hidden = true; document.body.style.overflow = ''; story = null; document.title = T('title');
  if (document.fullscreenElement) document.exitFullscreen?.();
  const fv = $('#film video'); if (!fv.getAttribute('src')) fv.src = featured(lang);
}
function goBeat(i) {
  if (!story) return; ended = false; $('#endcard').hidden = true; bi = Math.max(0, Math.min(story.beats.length - 1, i)); t = 0;
  const [spec, text] = story.beats[bi]; const cap = sCap(story, bi);
  dur = lang === 'ar' ? Math.max(5, cap.split(/\s+/).length / 2.1 + 1.6) : beatSeconds(text);
  stage.load(parseBeat(spec, text), story.id, bi);
  $('#caption').textContent = cap; $('#titlecard').classList.toggle('gone', bi > 0);
  if (bi === 0) setTimeout(() => { if (story && bi === 0) $('#titlecard').classList.add('gone'); }, 3500);
  $('#dots').querySelectorAll('button').forEach((b, k) => { b.classList.toggle('cur', k === bi); b.classList.toggle('done', k < bi); });
  speak();
}
function speakSynth(text, v, langCode) {
  if (!synth) return; const u = new SpeechSynthesisUtterance(text); if (v) u.voice = v; u.lang = v?.lang || langCode; u.rate = .95;
  speechDone = false; u.onend = u.onerror = () => { speechDone = true; }; synth.speak(u);
}
function speak() {
  stopSpeech(); speechDone = true; if (!prefs.voice || !playing || !story) return;
  if (lang === 'ar') {
    if (film) return;
    const src = `${A}audio/ar/${story.id}-${bi}.mp3`; speechDone = false;
    audio.onended = () => { speechDone = true; };
    audio.onerror = () => { speechDone = true; if (voices.ar) speakSynth(sCap(story, bi), voices.ar, 'ar'); };
    audio.src = src; audio.currentTime = 0;
    audio.play().catch(err => { speechDone = true; if (err && err.name === 'NotAllowedError') { setPlaying(false); $('#caption').textContent = T('tap'); } });
  } else {
    if (film) return;
    speechDone = false; audio.onended = () => { speechDone = true; };
    audio.onerror = () => { speechDone = true; speakSynth(story.beats[bi][1], voices.en, 'en-GB'); };
    audio.src = `${A}audio/en/${story.id}-${bi}.mp3`; audio.currentTime = 0;
    audio.play().catch(err => { speechDone = true; if (err && err.name === 'NotAllowedError') { setPlaying(false); $('#caption').textContent = T('tap'); } });
  }
}
function stopSpeech() { if (synth) synth.cancel(); audio.pause(); audio.onended = audio.onerror = null; speechDone = true; }
function setPlaying(p) {
  playing = p; const b = $('#play'); b.innerHTML = p ? ICON.pause : ICON.play; b.setAttribute('aria-label', p ? T('aPause') : T('aPlay'));
  if (film) { filmPlay(p); return; }
  if (!p) { if (synth) synth.pause(); if (!audio.paused) audio.pause(); }
  else { if (synth && synth.paused) synth.resume(); if (lang === 'ar' && audio.src && audio.paused && !speechDone) audio.play().catch(() => { }); }
}
function finish() {
  ended = true; setPlaying(false); stopSpeech(); if (film) filmV.pause(); const s = story; const idx = STORIES.indexOf(s); const nxt = STORIES[idx + 1];
  $('#endcard h2').textContent = sTitle(s); $('#endcard .ref').textContent = sRef(s); $('#endcard').hidden = false;
  $('#nextstory').hidden = !nxt; $('#nextstory').textContent = nxt ? T('next')(sTitle(nxt)) : '';
  $('#nextstory').onclick = () => { location.hash = '#/story/' + nxt.id; };
  if (TV) focusEl(nxt ? $('#nextstory') : $('#replay'));
  if (prefs.auto && nxt) setTimeout(() => { if (ended && story === s) location.hash = '#/story/' + nxt.id; }, 4000);
}
function loop(now) {
  raf = requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; if (!story) return;
  if (film) { filmTick(); return; }
  if (playing) {
    t += dt;
    const voiceWait = prefs.voice && !speechDone && t < dur * 2.5;
    if (t >= dur && !voiceWait) { if (bi < story.beats.length - 1) goBeat(bi + 1); else if (!ended) finish(); }
  }
  stage.update(Math.min(t, dur * 1.4), dur); stage.render();
}

// controls
$('#close').onclick = () => { location.hash = '#library'; };
$('#play').onclick = () => {
  if (film) { if (ended) { filmSeek(0); return; } setPlaying(!playing); return; }
  if (ended) { setPlaying(true); goBeat(0); return; }
  setPlaying(!playing); if (playing) { $('#caption').textContent = sCap(story, bi); if (speechDone && t < dur) speak(); }
};
$('#prev').onclick = () => film ? filmSeek(bi - 1) : goBeat(bi - 1);
$('#next').onclick = () => { if (film) { if (bi < story.beats.length - 1) filmSeek(bi + 1); else finish(); return; } if (bi < story.beats.length - 1) goBeat(bi + 1); else finish(); };
$('#replay').onclick = () => { if (film) { filmSeek(0); if (!playing) setPlaying(true); return; } setPlaying(true); goBeat(0); };
$('#voice').onclick = () => { prefs.voice = !prefs.voice; savePrefs(); syncToggles(); filmV.muted = !prefs.voice; if (!prefs.voice) stopSpeech(); else if (playing) speak(); };
$('#cc').onclick = () => { prefs.cc = !prefs.cc; savePrefs(); syncToggles(); };
$('#auto').onclick = () => { prefs.auto = !prefs.auto; savePrefs(); syncToggles(); };
$('#fs').onclick = () => { const p = $('#player'); if (document.fullscreenElement) document.exitFullscreen?.(); else p.requestFullscreen?.(); };
// ------------------------------------------------------------ keyboard and TV remote
// TV mode (the Android TV app, or ?tv=1): arrow keys move a visible focus between items, OK selects, media keys work.
const TV = /[?&]tv=1\b/.test(location.search) || /BlockyBibleTV/.test(navigator.userAgent);
if (TV) document.documentElement.classList.add('tv');
const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const MEDIA = { MediaPlayPause: 'toggle', MediaPlay: 'play', MediaPause: 'pause', MediaStop: 'pause', MediaTrackNext: 'next', MediaTrackPrevious: 'prev', MediaFastForward: 'next', MediaRewind: 'prev' };
function focusables(root) {
  return [...root.querySelectorAll('a[href], button, input, video[controls]')].filter(el => {
    if (el.disabled || el.closest('[hidden]')) return false;
    const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  });
}
function focusEl(el, center) { if (!el) return false; el.focus({ preventScroll: true }); el.scrollIntoView({ block: center ? 'center' : 'nearest', inline: 'nearest' }); return true; }
function moveFocus(key, root) {
  const list = focusables(root), cur = document.activeElement;
  if (!list.includes(cur)) return focusEl(list.find(el => { const r = el.getBoundingClientRect(); return r.top >= 60 && r.bottom <= innerHeight; }) || list[0], true);
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  const h = key === 'ArrowLeft' || key === 'ArrowRight', sign = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
  let best = null, bestScore = Infinity;
  for (const el of list) {
    if (el === cur) continue; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const d = (h ? x - ax : y - ay) * sign; if (d <= 4) continue;
    const overlap = h ? Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) : Math.min(a.right, r.right) - Math.max(a.left, r.left);
    const ortho = overlap > 0 ? 0 : Math.abs(h ? y - ay : x - ax);
    if (h && overlap <= 0) continue;
    const score = d + ortho * 3 + (el.closest('.top') && !cur.closest('.top') ? 1e5 : 0); if (score < bestScore) { bestScore = score; best = el; }
  }
  return best ? focusEl(best, !h) : false;
}
function media(act) {
  if (act === 'next') return $('#next').click(); if (act === 'prev') return $('#prev').click();
  if (act === 'toggle' || (act === 'play') !== playing) $('#play').click();
}
window.tvBack = () => { if (story) { location.hash = '#library'; return true; } return false; };
addEventListener('keydown', e => {
  const k = e.key, a = document.activeElement;
  if (MEDIA[k]) { if (story) { e.preventDefault(); media(MEDIA[k]); } return; }
  if (story) {
    const rtl = lang === 'ar', inBar = a && a.closest && a.closest('#player .bar, #endcard');
    if (k === 'Escape' && !document.fullscreenElement) return $('#close').click();
    if (TV && ARROWS.includes(k) && (inBar || k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault();
      if (!inBar) return focusEl(!$('#endcard').hidden ? ($('#nextstory').hidden ? $('#replay') : $('#nextstory')) : $('#play'));
      if (!moveFocus(k, $('#player')) && (k === 'ArrowUp' || k === 'ArrowDown') && $('#endcard').hidden) a.blur();
      return;
    }
    if (k === ' ' || (k === 'Enter' && !inBar)) { e.preventDefault(); $('#play').click(); }
    else if (k === (rtl ? 'ArrowLeft' : 'ArrowRight')) $('#next').click();
    else if (k === (rtl ? 'ArrowRight' : 'ArrowLeft')) $('#prev').click();
    return;
  }
  if (!TV) return;
  if (ARROWS.includes(k)) {
    if (a && a.tagName === 'INPUT' && (k === 'ArrowLeft' || k === 'ArrowRight') && a.value) return;
    e.preventDefault(); moveFocus(k, document);
  } else if (k === 'Enter' && a && a.tagName === 'VIDEO') { e.preventDefault(); a.paused ? a.play() : a.pause(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && story && playing) setPlaying(false); });

// ------------------------------------------------------------ start
if (lang === 'ar') await loadArabic();
applyLanguage(); renderLibrary();
function route() {
  const m = location.hash.match(/^#\/story\/([\w-]+)/);
  if (m) openStory(m[1]); else if (story) closeStory();
}
addEventListener('hashchange', route); route();
if (TV && !story) focusEl($('.hero .btn.primary'));
