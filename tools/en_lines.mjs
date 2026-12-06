// Prints every English narration line as JSON: [{id, i, text}]
import fs from 'fs'; import path from 'path'; import url from 'url';
const root = path.dirname(path.dirname(url.fileURLToPath(import.meta.url)));
const out = [];
for (const f of fs.readdirSync(path.join(root, 'js/stories')).filter(f => /^s\d\d/.test(f)).sort()) {
  const en = Function(fs.readFileSync(path.join(root, 'js/stories', f), 'utf8').replace(/export default/, 'return'))();
  for (const s of en) s.beats.forEach((b, i) => out.push({ id: s.id, i, text: b[1] }));
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
