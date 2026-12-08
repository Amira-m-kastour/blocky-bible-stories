import base64, io, json, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright
sys.argv = [sys.argv[0], '/dev/null'] + sys.argv[1:]; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stills.py')).read().split("out, specs")[0])
OUT = ROOT + '/3d/thumbs'; os.makedirs(OUT, exist_ok=True); th = json.load(open('/tmp/thumbs.json'))
only = set(sys.argv[2:])
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 1400, 'height': 1100})
    pg.route('http://film.test/**', serve); pg.goto('http://film.test/tools/film3d.html?ss=1.5')
    pg.wait_for_function('window.ready===true', timeout=180000)
    for sid, bi in th.items():
        if only and sid not in only: continue
        u = pg.evaluate('([a,b])=>frame(a,b,4.4,8,null)', [sid, bi])
        im = Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((480, 270), Image.LANCZOS)
        im.save(f'{OUT}/{sid}.jpg', quality=80, optimize=True)
    u = pg.evaluate('([a,b])=>frame(a,b,4.0,8,null)', ['david-goliath', 4])
    Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').save(ROOT + '/3d/poster.jpg', quality=84, optimize=True)
    b.close()
print('thumbs', len(os.listdir(OUT)))
