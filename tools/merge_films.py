"""Merge the render workers' film lists into assets/films/index.json (only films whose files all exist)."""
import json, os
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/films')
out = {}
for f in sorted(os.listdir(D)):
    if f.startswith('index.part'):
        for k, v in json.load(open(os.path.join(D, f))).items():
            if all(os.path.exists(os.path.join(D, k + ext)) for ext in ('.mp4', '.en.m4a', '.ar.m4a', '.en.vtt', '.ar.vtt')): out[k] = v
json.dump(out, open(os.path.join(D, 'index.json'), 'w'), separators=(',', ':'))
print('films in index:', len(out))
