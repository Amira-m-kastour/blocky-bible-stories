"""Headless check of film playback in both languages."""
import os, mimetypes, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
hits = []
def serve(route):
    path = route.request.url.split('://app.test', 1)[1].split('?')[0].split('#')[0]
    if path.endswith('/'): path += 'index.html'
    fp = os.path.normpath(ROOT + path)
    if '/films/' in path or '/audio/' in path: hits.append(path)
    if not os.path.isfile(fp): return route.fulfill(status=404, body='nf')
    ct = 'text/javascript' if fp.endswith('.js') else (mimetypes.guess_type(fp)[0] or 'application/octet-stream')
    data = open(fp, 'rb').read(); rng = route.request.headers.get('range')
    if rng and rng.startswith('bytes='):
        a_, b_ = rng[6:].split('-'); a_ = int(a_); b_ = int(b_) if b_ else len(data) - 1
        return route.fulfill(status=206, body=data[a_:b_ + 1], headers={'Content-Type': ct, 'Content-Range': f'bytes {a_}-{b_}/{len(data)}', 'Accept-Ranges': 'bytes'})
    route.fulfill(status=200, body=data, headers={'Content-Type': ct, 'Accept-Ranges': 'bytes'})
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for lang in ('en', 'ar'):
        pg = b.new_page(viewport={'width': 1280, 'height': 720}); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route('http://app.test/**', serve); pg.goto(f'http://app.test/?lang={lang}#/story/creation'); pg.wait_for_timeout(6000)
        st = pg.evaluate("()=>{const v=document.getElementById('filmv');return {hidden:v.hidden,t:Math.round(v.currentTime*10)/10,paused:v.paused,src:v.currentSrc.split('/').pop()}}")
        print(lang, 'film:', st, '| caption:', pg.inner_text('#caption')[:50])
        pg.click('#next'); pg.wait_for_timeout(1200)
        print(lang, 'after next:', pg.evaluate("()=>Math.round(document.getElementById('filmv').currentTime*10)/10"), '| cur dot', pg.evaluate("()=>[...document.querySelectorAll('#dots button')].findIndex(b=>b.classList.contains('cur'))"))
        pg.screenshot(path=f'/home/claude/fchk/app_{lang}.jpg', type='jpeg', quality=75)
        pg.goto(f'http://app.test/?lang={lang}#/story/noah'); pg.wait_for_timeout(2500)
        print(lang, 'live story (no film yet) canvas visible:', pg.evaluate("()=>document.getElementById('filmv').hidden"))
        pg.close()
    b.close()
print('media requests:', sorted(set(h.split('/')[-1] for h in hits))[:12]); print('ERRORS', errs)
