// Prints every Arabic narration line as JSON: [{id, i, text}], and checks scene counts against the English stories.
import fs from 'fs'; import path from 'path'; import url from 'url';
const root = path.dirname(path.dirname(url.fileURLToPath(import.meta.url)));
const load = f => { const src = fs.readFileSync(f, 'utf8').replace(/export default/, 'return'); return Function(src)(); };
const loadEn = f => { const src = fs.readFileSync(f, 'utf8').replace(/export default/, 'return'); return Function(src)(); };
const out = []; const problems = [];
for (const f of fs.readdirSync(path.join(root, 'js/stories')).filter(f => /^s\d\d/.test(f)).sort()) {
  const en = loadEn(path.join(root, 'js/stories', f)); const arPath = path.join(root, 'js/i18n/ar', f);
  if (!fs.existsSync(arPath)) { problems.push('missing file ' + f); continue; }
  const ar = load(arPath);
  for (const s of en) {
    const a = ar[s.id]; if (!a) { problems.push('missing story ' + s.id); continue; }
    if (a[2].length !== s.beats.length) problems.push(`${s.id}: ar ${a[2].length} vs en ${s.beats.length}`);
    a[2].forEach((t, i) => out.push({ id: s.id, i, text: t }));
  }
  for (const k of Object.keys(ar)) if (!en.find(s => s.id === k)) problems.push('extra ar story ' + k);
}
if (process.argv[2] === 'check') { console.log('lines', out.length, 'problems', problems.length); problems.forEach(p => console.log(' ', p)); }
else fs.writeFileSync(process.argv[2], JSON.stringify(out));
