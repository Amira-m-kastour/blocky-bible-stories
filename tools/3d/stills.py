"""Render sample stills with the 3D engine and time them.
usage: python3 stills.py out.jpg story:beat[:t] ...   (query string via QS env)"""
import base64, io, mimetypes, os, sys, time
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def serve(route):
    path = route.request.url.split('://film.test', 1)[1].split('?')[0]
    fp = os.path.normpath(ROOT + path)
    if not fp.startswith(ROOT) or not os.path.isfile(fp): return route.fulfill(status=404, body='nf')
    ct = 'text/javascript' if fp.endswith('.js') else (mimetypes.guess_type(fp)[0] or 'application/octet-stream')
    route.fulfill(status=200, body=open(fp, 'rb').read(), headers={'Content-Type': ct})


out, specs = sys.argv[1], sys.argv[2:]
ims = []
with sync_playwright() as pw:
    b = pw.chromium.launch(args=os.environ.get('ARGS', '').split() or None); pg = b.new_page(viewport={'width': 1400, 'height': 1100})
    pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
    pg.on('console', lambda m: m.type in ('error', 'warning') and print('CONSOLE', m.text[:200], flush=True))
    pg.route('http://film.test/**', serve); pg.goto('http://film.test/tools/film3d.html' + os.environ.get('QS', ''))
    pg.wait_for_function('window.ready===true', timeout=180000)
    print(pg.evaluate("()=>{const g=stage.renderer.getContext();const e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'}"))
    for sp in specs:
        sid, bi, *tt = sp.split(':'); bi = int(bi); t = float(tt[0]) if tt else 3.0
        t0 = time.time(); u = pg.evaluate('([a,b,c])=>frame(a,b,c,8,null)', [sid, bi, t]); t1 = time.time()
        for k in range(5): pg.evaluate('([a,b,c])=>frame(a,b,c,8,null).length', [sid, bi, t + .04 * (k + 1)])
        t2 = time.time()
        print(f'{sp}: load+first {t1 - t0:.2f}s, steady {(t2 - t1) / 5 * 1000:.0f} ms/frame', flush=True)
        ims.append(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))))
    print('warnings', pg.evaluate('getWarnings()'))
    b.close()
cols = 2 if len(ims) > 1 else 1; w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (w * cols, h * rows), 'white')
for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * w, (i // cols) * h))
if cols > 1: sheet = sheet.resize((sheet.width * 2 // 3, sheet.height * 2 // 3))
sheet.save(out, quality=88)
