"""Headless check of the Arabic mode: page direction, translated text, search, player captions and narration clips."""
import os, mimetypes, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = sys.argv[1] if len(sys.argv) > 1 else 'app-shots-ar'
os.makedirs(OUT, exist_ok=True)
audio_hits = []
def serve(route):
    path = route.request.url.split('://app.test', 1)[1].split('?')[0].split('#')[0]
    if path.endswith('/'): path += 'index.html'
    fp = os.path.normpath(ROOT + path)
    if '/audio/' in path: audio_hits.append((path, os.path.isfile(fp)))
    if not fp.startswith(ROOT) or not os.path.isfile(fp): return route.fulfill(status=404, body='nf')
    ct = 'text/javascript' if fp.endswith('.js') else (mimetypes.guess_type(fp)[0] or 'application/octet-stream')
    route.fulfill(status=200, body=open(fp, 'rb').read(), headers={'Content-Type': ct})
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for name, vp in [('desktop', {'width': 1280, 'height': 800}), ('phone', {'width': 390, 'height': 844})]:
        pg = b.new_page(viewport=vp)
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.route('http://app.test/**', serve)
        pg.goto('http://app.test/?lang=ar'); pg.wait_for_selector('.card'); pg.wait_for_timeout(1500)
        print(name, 'dir:', pg.evaluate('document.documentElement.dir'), '| h1:', pg.inner_text('.dedication h1').replace('\n', ' '), '| first card:', pg.inner_text('.card .meta strong'))
        pg.screenshot(path=f'{OUT}/{name}_home.jpg', type='jpeg', quality=80)
        pg.evaluate("document.querySelector('#library').scrollIntoView()"); pg.wait_for_timeout(500)
        pg.screenshot(path=f'{OUT}/{name}_library.jpg', type='jpeg', quality=80)
        for q in ['يونان', 'اسد', 'مريم']:
            pg.fill('#search', q); pg.wait_for_timeout(250); print(name, 'search', q, '->', pg.eval_on_selector_all('.card', 'e=>e.length'), 'cards')
        pg.fill('#search', '')
        pg.goto('http://app.test/?lang=ar#/story/jonah'); pg.wait_for_timeout(3000)
        print(name, 'caption:', pg.inner_text('#caption')[:60])
        pg.screenshot(path=f'{OUT}/{name}_player.jpg', type='jpeg', quality=80)
        pg.click('#next'); pg.click('#next'); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{OUT}/{name}_player2.jpg', type='jpeg', quality=80)
        print(name, 'audio playing:', pg.evaluate("[...document.querySelectorAll('audio')].length"), 'title:', pg.title())
        pg.click('#lang') if False else None
        pg.close()
    # switch language with the button
    pg = b.new_page(viewport={'width': 1280, 'height': 800}); pg.route('http://app.test/**', serve)
    pg.goto('http://app.test/?lang=en'); pg.wait_for_selector('.card'); pg.click('#lang'); pg.wait_for_timeout(800)
    print('toggle -> dir', pg.evaluate('document.documentElement.dir'), '| url', pg.url, '| brand', pg.inner_text('.brand'))
    pg.click('#lang'); pg.wait_for_timeout(500); print('toggle back -> dir', pg.evaluate('document.documentElement.dir'), '| first card', pg.inner_text('.card .meta strong'))
    b.close()
print('AUDIO REQUESTS', audio_hits[:6], 'missing:', [a for a in audio_hits if not a[1]][:5])
print('ERRORS', errs[:10])
