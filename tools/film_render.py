"""Render every story as a finished film: one silent video (960x540, 24 fps) plus an English
and an Arabic soundtrack (narration + music bed) and captions, synced by the app.

usage: python3 tools/film_render.py [story-id ...]      (no ids = all stories, skipping finished ones)
Outputs in assets/films/: <id>.en.mp4 and <id>.ar.mp4 (picture with that language's soundtrack inside),
<id>.en.vtt, <id>.ar.vtt, and index.json
(per story: duration and the start time of every scene).
"""
import hashlib, base64, json, mimetypes, os, re, subprocess, sys, time
import numpy as np, soundfile as sf
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILMS = os.path.join(ROOT, 'assets/films'); os.makedirs(FILMS, exist_ok=True)
TMP = f"/tmp/films{os.environ.get('WORKER', '0')}"; os.makedirs(TMP, exist_ok=True)
FPS, SR = 24, 22050
TITLE, TAIL, LEAD = 3.2, 4.0, 0.5   # title card length, closing card length, narration start inside a scene
WORKER, WORKERS = (int(os.environ.get('WORKER', '0')), int(os.environ.get('WORKERS', '1')))
INDEX = os.path.join(FILMS, f'index.part{WORKER}.json')
index = json.load(open(INDEX)) if os.path.exists(INDEX) else {}
strip = lambda s: re.sub(r'[ً-ْٰـ]', '', s)


def decode(mp3):
    wav = TMP + '/n.wav'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', mp3, '-ac', '1', '-ar', str(SR), wav], check=True)
    x, _ = sf.read(wav, dtype='float32'); return x


def music(T, seed):
    r = np.random.default_rng(seed); n = int(T * SR); t = np.arange(n) / SR; mix = np.zeros(n)
    keys = [[146.8, 185, 220], [110, 138.6, 164.8], [123.5, 146.8, 185], [98, 123.5, 146.8], [130.8, 164.8, 196], [116.5, 146.8, 174.6]]
    shift = 2 ** (r.integers(-3, 3) / 12); order = r.permutation(len(keys))[:4]
    for i in range(int(T / 4) + 1):
        a = int(i * 4 * SR); b = min(n, int((i + 1) * 4 * SR) + SR); tt = np.arange(b - a) / SR
        env = np.minimum(1, tt / 1.2) * np.exp(-np.maximum(0, tt - 4) * 3)
        for f in keys[order[i % 4]]: mix[a:b] += 0.03 * env * (np.sin(2 * np.pi * f * shift * tt) + 0.3 * np.sin(4 * np.pi * f * shift * tt))
    scale = [293.7, 329.6, 370, 440, 493.9]
    for k in range(int(T / 1.5)):
        a = int(k * 1.5 * SR); L = int(1.2 * SR); tt = np.arange(L) / SR
        if a + L < n and r.random() < .7: mix[a:a + L] += 0.014 * np.sin(2 * np.pi * scale[r.integers(0, 5)] * shift * tt) * np.exp(-tt * 3)
    return mix * np.clip(np.minimum(t / 2, (T - t) / 3), 0, 1)


def vtt_time(s):
    h, s = divmod(s, 3600); m, s = divmod(s, 60); return f'{int(h):02d}:{int(m):02d}:{s:06.3f}'


def serve_factory():
    def serve(route):
        path = route.request.url.split('://film.test', 1)[1].split('?')[0]
        fp = os.path.normpath(ROOT + path)
        if not fp.startswith(ROOT) or not os.path.isfile(fp): return route.fulfill(status=404, body='nf')
        ct = 'text/javascript' if fp.endswith('.js') else (mimetypes.guess_type(fp)[0] or 'application/octet-stream')
        route.fulfill(status=200, body=open(fp, 'rb').read(), headers={'Content-Type': ct})
    return serve


START = time.time()


def main():
    ar_lines = {(l['id'], l['i']): l['text'] for l in json.load(open('/tmp/arall.json'))}
    with sync_playwright() as pw:
        b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 960, 'height': 1100})
        pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        pg.route('http://film.test/**', serve_factory()); pg.goto('http://film.test/tools/film.html?noaa')
        pg.wait_for_function('window.ready===true', timeout=180000)
        stories = pg.evaluate('list()'); want = set(sys.argv[1:])
        en_text = {}
        for l in json.load(open('/tmp/en.json')): en_text[(l['id'], l['i'])] = l['text']
        for k, s in enumerate(stories):
            sid = s['id']
            if want and sid not in want: continue
            if not want and any(sid in json.load(open(os.path.join(FILMS, f))) for f in os.listdir(FILMS) if f.startswith('index.part')): continue
            if not want:
                try: os.close(os.open(f'/tmp/film_claims/{sid}', os.O_CREAT | os.O_EXCL)); 
                except FileExistsError: continue
            if not want and sid in index and os.path.exists(f'{FILMS}/{sid}.mp4'): continue
            if not want and any(sid in json.load(open(os.path.join(FILMS, f))) for f in os.listdir(FILMS) if f.startswith('index.part')): continue
            if time.time() - START > float(os.environ.get('BUDGET', '1e9')): print('budget reached', flush=True); break
            t0 = time.time()
            clips = {lang: [decode(f"{ROOT}/assets/audio/{lang}/{sid}-{i}.mp3") for i in range(s['n'])] for lang in ('en', 'ar')}
            durs = [max(4.0, max(len(clips['en'][i]), len(clips['ar'][i])) / SR + LEAD + 0.9) for i in range(s['n'])]
            durs[0] += TITLE  # scene one starts under the title card
            starts = list(np.cumsum([0] + durs[:-1])); T = sum(durs) + TAIL
            # ---- video
            tmp = f'{FILMS}/{sid}.tmp.mp4'
            ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS), '-i', '-',
                                   '-c:v', 'libx264', '-crf', '30', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-movflags', '+faststart', '-an', tmp], stdin=subprocess.PIPE)
            nframes = int(round(T * FPS))
            for f in range(nframes):
                tt = f / FPS
                if tt < sum(durs):
                    bi = int(np.searchsorted(starts, tt, side='right') - 1); lt = tt - starts[bi]; d = durs[bi]
                    extra = {'title': tt} if tt < TITLE else None
                    if bi == 0: lt = max(0.0, tt - TITLE * .5); d = durs[0] - TITLE * .5
                else:
                    bi = s['n'] - 1; d = durs[bi]; lt = d + (tt - sum(durs)) * .5; extra = {'end': tt - sum(durs)}
                u = pg.evaluate('([a,b,c,d,e])=>frame(a,b,c,d,e)', [sid, bi, lt, d, extra])
                ff.stdin.write(base64.b64decode(u.split(',')[1]))
            ff.stdin.close()
            if ff.wait() != 0: print('VIDEO FAILED', sid, flush=True); continue
            # ---- audio and captions per language
            bed = music(T, int(hashlib.md5(sid.encode()).hexdigest()[:8], 16))
            for lang in ('en', 'ar'):
                mix = bed.copy()
                for i, x in enumerate(clips[lang]):
                    a = int((starts[i] + LEAD + (TITLE if i == 0 else 0)) * SR); mix[a:a + len(x)] += x[:max(0, len(mix) - a)] * .95
                mix = mix / max(1e-6, np.abs(mix).max()) * .9
                sf.write(TMP + '/mix.wav', mix.astype('float32'), SR)
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', TMP + '/mix.wav', '-c:a', 'aac', '-b:a', '56k', '-ac', '1', TMP + f'/{lang}.m4a'], check=True)
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-i', TMP + f'/{lang}.m4a', '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy',
                                '-movflags', '+faststart', '-metadata:s:a:0', 'language=' + ('ara' if lang == 'ar' else 'eng'), TMP + f'/{lang}.mp4'], check=True)
                os.replace(TMP + f'/{lang}.mp4', f'{FILMS}/{sid}.{lang}.mp4')
                with open(f'{FILMS}/{sid}.{lang}.vtt', 'w', encoding='utf-8') as v:
                    v.write('WEBVTT\n\n')
                    for i in range(s['n']):
                        a = starts[i] + (TITLE if i == 0 else 0); e = starts[i] + durs[i]
                        txt = en_text[(sid, i)] if lang == 'en' else strip(ar_lines[(sid, i)])
                        v.write(f'{i + 1}\n{vtt_time(a)} --> {vtt_time(e)}\n{txt}\n\n')
            os.remove(tmp)
            index[sid] = {'duration': round(T, 2), 'starts': [round(x + (TITLE if i == 0 else 0), 2) for i, x in enumerate(starts)]}
            json.dump(index, open(INDEX, 'w'), indent=0)
            print(f'film {sid}: {T:.0f}s video, {nframes} frames in {time.time() - t0:.0f}s', flush=True)
        b.close()


main()
