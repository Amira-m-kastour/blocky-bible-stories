"""Headless test of the story engine.
usage: python3 shoot.py check            -> run every beat of every story, report errors/warnings
       python3 shoot.py shots id:beat:t ...  -> save screenshots to /home/claude/shots/
"""
import sys, os, base64, mimetypes, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('OUT', 'shots')


def serve(route):
    path = route.request.url.split('://app.test', 1)[1].split('?')[0]
    fp = os.path.normpath(ROOT + path)
    if not fp.startswith(ROOT) or not os.path.isfile(fp):
        return route.fulfill(status=404, body='nf')
    ct = 'text/javascript' if fp.endswith('.js') else (mimetypes.guess_type(fp)[0] or 'application/octet-stream')
    route.fulfill(status=200, body=open(fp, 'rb').read(), headers={'Content-Type': ct})


errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.route('http://app.test/**', serve)
    pg.goto('http://app.test/tools/test.html')
    pg.wait_for_function('window.ready===true', timeout=120000)
    if sys.argv[1] == 'check':
        lst = pg.evaluate('list()')
        fails = []
        for s in lst:
            for bi in range(s['n']):
                for t in (0.05, 0.6):
                    try:
                        pg.evaluate('([a,b,c,d])=>renderAt(a,b,c,d)', [s['id'], bi, t, 'norender'])
                    except Exception as e:
                        fails.append(f"{s['id']}#{bi}: {str(e)[:200]}")
                        break
        print('stories', len(lst), 'sections', sorted(set(x['section'] for x in lst)))
        print('stories', len(lst), 'beats', sum(s['n'] for s in lst))
        print('FAILS', len(fails)); [print(' ', f) for f in fails[:40]]
        print('WARN', json.dumps(pg.evaluate('getWarnings()')))
    elif sys.argv[1] == 'thumbs':
        import io
        from PIL import Image
        os.makedirs(ROOT + '/assets/thumbs', exist_ok=True)
        lst = pg.evaluate('list()')
        only = set(sys.argv[2:])
        for s in lst:
            if only and s['id'] not in only: continue
            bi = int(os.environ.get('BEAT', '1')) if s['n'] > 1 else 0
            if s.get('thumb') is not None: bi = s['thumb']
            bi = min(bi, s['n'] - 1)
            u = pg.evaluate('([a,b,c])=>renderAt(a,b,c,true)', [s['id'], bi, 0.55])
            im = Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((480, 270), Image.LANCZOS)
            im.save(f"{ROOT}/assets/thumbs/{s['id']}.jpg", quality=78, optimize=True)
            print('thumb', s['id'], flush=True)
    else:
        os.makedirs(OUT, exist_ok=True)
        for spec in sys.argv[2:]:
            sid, bi, t = spec.split(':')
            u = pg.evaluate('([a,b,c])=>renderAt(a,b,c,true)', [sid, int(bi), float(t)])
            open(f'{OUT}/{sid}_{bi}_{t}.jpg', 'wb').write(base64.b64decode(u.split(',')[1]))
        print('WARN', json.dumps(pg.evaluate('getWarnings()')))
    b.close()
print('PAGE ERRORS', errors[:10])
