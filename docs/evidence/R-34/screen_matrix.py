"""Route x width x theme check: overflow, console errors, blank pages, axe, one screenshot.

usage: matrix.py DIST OUT WIDTHS(csv) [--axe]   (serves the mock build itself)
"""
import functools, http.server, json, os, re, sys, threading, urllib.error, urllib.request
BACKEND = os.environ.get('BACKEND', '')
USER = os.environ.get('SG_USER', 'admin')
PASSWORD = open(os.environ['PW_FILE']).read().strip() if os.environ.get('PW_FILE') else 'demo123'
from playwright.sync_api import sync_playwright

DIST, OUT = sys.argv[1], sys.argv[2]
WIDTHS = [int(w) for w in sys.argv[3].split(',')]
AXE = '--axe' in sys.argv
ROOT = os.environ.get('FRONTEND', '.')
HEIGHT = {375: 812, 1366: 768, 1440: 900, 1920: 1080, 2560: 1440}
os.makedirs(OUT, exist_ok=True)


class Spa(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def proxy(self):
        n = int(self.headers.get('Content-Length') or 0)
        h = {k: v for k, v in self.headers.items() if k.lower() in ('authorization', 'content-type', 'accept')}
        req = urllib.request.Request(BACKEND + self.path, data=self.rfile.read(n) if n else None, headers=h, method=self.command)
        try:
            res = urllib.request.urlopen(req, timeout=60)
        except urllib.error.HTTPError as e:
            res = e
        body = res.read()
        self.send_response(res.code)
        self.send_header('Content-Type', res.headers.get('Content-Type', 'application/json'))
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        return self.proxy() if BACKEND and self.path.startswith('/api/') else super().do_GET()

    def do_POST(self):
        return self.proxy()

    def send_head(self):
        if not os.path.exists(self.translate_path(self.path)):
            self.path = '/index.html'
        return super().send_head()


Spa.extensions_map = {**Spa.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
PORT = int(os.environ.get('PORT', '4394'))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Spa, directory=DIST))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://localhost:{PORT}'

ROUTES = [
    ('login', '/login'), ('overview', '/'), *([('my-work', '/my-work')] if not os.environ.get('NO_MYWORK') else []), ('suppliers', '/suppliers'),
    ('supplier-360', None), ('risk', '/risk'), ('risk-case', '/risk/RC-000045'),
    ('recommendations', '/recommendations'), ('approvals', '/approvals'), ('what-if', '/what-if'),
    ('lifecycle', '/lifecycle'), ('documents', '/lifecycle?tab=documents'), ('scorecard', '/lifecycle?tab=scorecard'),
    ('offboarding', '/lifecycle?tab=offboarding'), ('stage-approvals', '/lifecycle?tab=approvals'),
    ('integrations', '/integrations'), ('audit', '/audit'), ('reconciliation', '/reconciliation'),
    ('ai-usage', '/admin/ai-usage'), ('billing', '/admin/ai-usage?tab=billing'), ('limits', '/admin/ai-usage?tab=limits'),
    ('profile', '/profile'), ('settings', '/settings'), ('not-found', '/no-such-page'),
]
ONLY = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None

CHECK = r"""() => {
  const de = document.documentElement;
  const main = document.querySelector('main') || document.body;
  const clipped = (el) => { for (let p = el.parentElement; p && p !== main; p = p.parentElement) {
    if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true; } return false; };
  const wide = [], small = [];
  const edge = main.getBoundingClientRect().right;
  for (const el of main.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (!r.width || el.closest('.sr-only')) continue;
    if (r.right > edge + 1 && !clipped(el)) wide.push(el.tagName + ' ' + (el.textContent || '').trim().slice(0, 30));
    const card = el.parentElement && el.parentElement.closest('[class*="shadow-soft"]');
    if (card && r.right > card.getBoundingClientRect().right + 1 && !clipped(el)) wide.push('card:' + el.tagName + ' ' + (el.textContent || '').trim().slice(0, 30));
  }
  for (const el of main.querySelectorAll('button, a[href], select, input:not([type=hidden]), summary')) {
    const r = el.getBoundingClientRect();
    if (r.width > 1 && (r.width < 24 || r.height < 24) && !el.closest('.sr-only') && el.type !== 'checkbox' && el.type !== 'radio')
      small.push(el.tagName + ' ' + (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30) + ` ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  const charts = [...main.querySelectorAll('.recharts-surface')].filter((s) => s.getBoundingClientRect().width > 40
    && !s.closest('.recharts-legend-wrapper') && !s.querySelector('path.recharts-rectangle, .recharts-area, .recharts-line, .recharts-sector, .recharts-bar-rectangle'));
  const text = (main.innerText || '').trim();
  return { over: de.scrollWidth - de.clientWidth, out: [...new Set(wide)].slice(0, 4), small: [...new Set(small)].slice(0, 4),
    chars: text.length, h1: (document.querySelector('h1') || {}).innerText || '', crash: /something went wrong|unexpected application error/i.test(text),
    busy: main.querySelectorAll('[aria-busy="true"], .animate-pulse').length, emptyCharts: charts.length };
}"""

results = []
with sync_playwright() as p:
    browser = p.chromium.launch(channel='msedge')
    for theme in ('light', 'dark'):
        for w in WIDTHS:
            ctx = browser.new_context(viewport={'width': w, 'height': HEIGHT.get(w, 900)}, color_scheme=theme,
                                      reduced_motion='reduce', has_touch=w < 768)
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)[:160]))
            page.on('console', lambda m: errors.append(f'console: {m.text[:160]}') if m.type == 'error' else None)
            page.on('response', lambda r: errors.append(f'http {r.status}: {r.url.replace(BASE, "")[:100]}') if r.status >= 400 else None)
            page.add_init_script(f"localStorage.setItem('sg-theme','{theme}')")
            page.goto(BASE + '/#/login')
            page.wait_for_timeout(1500)
            supplier = None
            signed_in = False
            for name, path in ROUTES:
                if ONLY and name not in ONLY:
                    continue
                if name != 'login' and not signed_in:
                    page.evaluate("() => { location.hash = '#/login'; }")
                    page.get_by_label('Username').fill(USER)
                    page.locator('input[autocomplete="current-password"]').fill(PASSWORD)
                    page.get_by_role('button', name='Sign in', exact=True).click()
                    try:
                        page.wait_for_url(lambda u: '/login' not in u)
                    except Exception:
                        print('LOGIN FAILED', errors[:4], page.inner_text('body')[:300].replace(chr(10), ' '), flush=True)
                        raise
                    try:
                        page.get_by_role('button', name='Skip', exact=True).click(timeout=6000)
                    except Exception:
                        pass
                    signed_in = True
                if name == 'supplier-360':
                    page.evaluate("() => { location.hash = '#/suppliers'; }")
                    page.wait_for_timeout(2000)
                    hrefs = page.eval_on_selector_all('main a[href*="/suppliers/"]', 'els => els.map(e => e.getAttribute("href"))')
                    path = hrefs[0].split('#')[-1] if hrefs else '/suppliers/SUP-1008'
                if name == 'risk-case' and BACKEND:
                    page.evaluate("() => { location.hash = '#/risk'; }")
                    page.wait_for_timeout(2500)
                    hrefs = page.eval_on_selector_all('main a[href*="/risk/"]', 'els => els.map(e => e.getAttribute("href"))')
                    if not hrefs:
                        print(theme, w, name, 'skipped: no risk case in the database', flush=True)
                        continue
                    path = hrefs[0].split('#')[-1]
                errors.clear()
                if name != 'login':
                    page.evaluate("p => { location.hash = '#' + p; }", path)
                page.wait_for_timeout(2200)
                r = page.evaluate(CHECK)
                r.update(route=name, path=path, width=w, theme=theme)
                if AXE:
                    if not page.evaluate('() => !!window.axe'):
                        page.add_script_tag(path=os.path.join(ROOT, 'node_modules/axe-core/axe.min.js'))
                    r['axe'] = page.evaluate("""async () => (await window.axe.run(document, { runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }))
                        .violations.map(v => ({ id: v.id, n: v.nodes.length, first: v.nodes[0].target.join(' ').slice(0, 90), why: (v.nodes[0].failureSummary || '').slice(0, 220) }))""")
                r['errors'] = list(dict.fromkeys(errors))[:4]
                page.screenshot(path=f'{OUT}/{name}-{w}-{theme}.png', full_page=True)
                results.append(r)
                bad = {k: r[k] for k in ('over', 'out', 'small', 'errors', 'axe', 'crash', 'emptyCharts', 'busy') if r.get(k)}
                if r['chars'] < 60:
                    bad['blank'] = r['chars']
                print(theme, w, name, 'ok' if not bad else json.dumps(bad), flush=True)
            ctx.close()
    browser.close()
srv.shutdown()
json.dump(results, open(f'{OUT}/results.json', 'w'), indent=1)
print('done', len(results))
