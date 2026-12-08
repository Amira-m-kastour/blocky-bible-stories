"""Render every story as a smooth-3D film, on the same timeline as the existing films,
reusing their soundtracks (English and Arabic) and captions.
usage: WORKER=k python3 render3d.py [story-id ...]
Outputs in /home/claude/films3d/: <id>.en.mp4, <id>.ar.mp4, <id>.en.vtt, <id>.ar.vtt"""
import base64, json, mimetypes, os, shutil, subprocess, sys, time
import numpy as np
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OLD = ROOT + '/assets/films'; OUT = os.environ.get('OUT', '/tmp/films3d'); os.makedirs(OUT, exist_ok=True)
CLAIMS = '/tmp/claims3d'; os.makedirs(CLAIMS, exist_ok=True)
FPS = int(os.environ.get('FPS', '12')); TITLE, TAIL = 3.2, 4.0; W = os.environ.get('WORKER', '0'); TMP = f'/tmp/r3d{W}'; os.makedirs(TMP, exist_ok=True)
index = json.load(open(OLD + '/index.json'))


def serve(route):
    path = route.request.url.split('://film.test', 1)[1].split('?')[0]
    fp = os.path.normpath(ROOT + path)
    if not fp.startswith(ROOT) or not os.path.isfile(fp): return route.fulfill(status=404, body='nf')
    ct = 'text/javascript' if fp.endswith('.js') else (mimetypes.guess_type(fp)[0] or 'application/octet-stream')
    route.fulfill(status=200, body=open(fp, 'rb').read(), headers={'Content-Type': ct})


def main():
    want = sys.argv[1:]
    with sync_playwright() as pw:
        b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 1400, 'height': 1100})
        pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        pg.route('http://film.test/**', serve); pg.goto('http://film.test/tools/film3d.html?ss=1')
        pg.wait_for_function('window.ready===true', timeout=180000)
        stories = pg.evaluate('list()')
        for s in stories:
            sid = s['id']
            if want and sid not in want: continue
            if not want:
                if os.path.exists(f'{OUT}/{sid}.ar.mp4'): continue
                try: os.close(os.open(f'{CLAIMS}/{sid}', os.O_CREAT | os.O_EXCL))
                except FileExistsError: continue
            t0 = time.time(); info = index[sid]; T = info['duration']; n = s['n']
            st = [0.0] + info['starts'][1:]; beats_end = T - TAIL; durs = [st[i + 1] - st[i] for i in range(n - 1)] + [beats_end - st[-1]]
            vid = f'{TMP}/v.mp4'
            ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS), '-i', '-',
                                   '-vf', 'framerate=fps=24', '-c:v', 'libx264', '-crf', '30', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', '24', '-an', vid], stdin=subprocess.PIPE)
            nf = int(round(T * FPS))
            for f in range(nf):
                tt = f / FPS
                if tt < beats_end:
                    bi = int(np.searchsorted(st, tt, side='right') - 1); lt = tt - st[bi]; d = durs[bi]
                    extra = {'title': tt} if tt < TITLE else None
                    if bi == 0: lt = max(0.0, tt - TITLE * .5); d = durs[0] - TITLE * .5
                else:
                    bi = n - 1; d = durs[bi]; lt = d + (tt - beats_end) * .5; extra = {'end': tt - beats_end}
                u = pg.evaluate('([a,b,c,d,e])=>frame(a,b,c,d,e)', [sid, bi, lt, d, extra])
                ff.stdin.write(base64.b64decode(u.split(',')[1]))
            ff.stdin.close()
            if ff.wait() != 0: print('VIDEO FAILED', sid, flush=True); continue
            for lang in ('en', 'ar'):
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', vid, '-i', f'{OLD}/{sid}.{lang}.mp4', '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-shortest',
                                '-movflags', '+faststart', '-metadata:s:a:0', 'language=' + ('ara' if lang == 'ar' else 'eng'), f'{TMP}/{lang}.mp4'], check=True)
                shutil.copy(f'{OLD}/{sid}.{lang}.vtt', f'{OUT}/{sid}.{lang}.vtt')
            os.replace(f'{TMP}/en.mp4', f'{OUT}/{sid}.en.mp4'); os.replace(f'{TMP}/ar.mp4', f'{OUT}/{sid}.ar.mp4')
            print(f'film {sid}: {T:.0f}s, {nf} frames in {time.time() - t0:.0f}s ({(time.time() - t0) / nf * 1000:.0f} ms/frame)', flush=True)
        b.close()


main()
