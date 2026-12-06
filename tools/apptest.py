"""Load the real app pages headless, open a story, screenshot home and player."""
import os, mimetypes, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = sys.argv[1] if len(sys.argv) > 1 else 'app-shots'
os.makedirs(OUT, exist_ok=True)
def serve(route):
    path = route.request.url.split('://app.test', 1)[1].split('?')[0].split('#')[0]
    if path.endswith('/'): path += 'index.html'
    fp = os.path.normpath(ROOT + path)
    if not fp.startswith(ROOT) or not os.path.isfile(fp): return route.fulfill(status=404, body='nf')
    ct = 'text/javascript' if fp.endswith('.js') else (mimetypes.guess_type(fp)[0] or 'application/octet-stream')
    route.fulfill(status=200, body=open(fp, 'rb').read(), headers={'Content-Type': ct})
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for name, vp in [('desktop', {'width': 1280, 'height': 800}), ('phone', {'width': 390, 'height': 844})]:
        pg = b.new_page(viewport=vp)
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.route('http://app.test/**', serve)
        pg.goto('http://app.test/'); pg.wait_for_selector('.card'); pg.wait_for_timeout(1200)
        pg.screenshot(path=f'{OUT}/{name}_home.jpg', type='jpeg', quality=80)
        pg.evaluate("document.querySelector('#library').scrollIntoView()"); pg.wait_for_timeout(600)
        pg.screenshot(path=f'{OUT}/{name}_library.jpg', type='jpeg', quality=80)
        pg.fill('#search', 'lion'); pg.wait_for_timeout(300); print(name, 'search lion ->', pg.eval_on_selector_all('.card', 'e=>e.length'), 'cards')
        pg.fill('#search', '')
        pg.goto('http://app.test/#/story/noah'); pg.wait_for_timeout(2500)
        pg.screenshot(path=f'{OUT}/{name}_player.jpg', type='jpeg', quality=80)
        pg.click('#next'); pg.click('#next'); pg.click('#next'); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{OUT}/{name}_player2.jpg', type='jpeg', quality=80)
        for _ in range(4): pg.click('#next')
        pg.wait_for_timeout(500); print(name, 'endcard hidden:', pg.eval_on_selector('#endcard', 'e=>e.hidden'), pg.inner_text('#nextstory'))
        pg.screenshot(path=f'{OUT}/{name}_end.jpg', type='jpeg', quality=80)
        pg.click('#close'); pg.wait_for_timeout(400); print(name, 'player hidden after close:', pg.eval_on_selector('#player', 'e=>e.hidden'))
        pg.close()
    b.close()
print('ERRORS', errs[:10])
