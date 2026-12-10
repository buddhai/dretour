#!/usr/bin/env python3
"""라인 칩 텍스트 폭 측정 — '세미머메이드'가 옆 칩과 붙는지 수치로 확인."""
import functools
import http.server
import os
import threading

_DEPS = "/workspace/.cache/chromedeps/libs/usr/lib/x86_64-linux-gnu"
if os.path.isdir(_DEPS):
    os.environ["LD_LIBRARY_PATH"] = _DEPS + os.pathsep + os.environ.get("LD_LIBRARY_PATH", "")

from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
PORT = 8769
BASE = f"http://127.0.0.1:{PORT}/index.html"
sys_seed = os.path.join(ROOT, "tools", "_seed.json")


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    import json
    from preview_v5 import build_seed
    seed = json.dumps(json.dumps(build_seed()))

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"],
                                    env=dict(os.environ, LANG="ko_KR.UTF-8", LANGUAGE="ko_KR:ko",
                                             LD_LIBRARY_PATH=os.environ.get("LD_LIBRARY_PATH", "")))
        for w in (390, 412):
            page = browser.new_page(viewport={"width": w, "height": 844}, device_scale_factor=2, locale="ko-KR")
            page.add_init_script("localStorage.setItem('dretour.v1', %s)" % seed)
            page.goto(BASE + "#/fit/s1/d1")
            page.wait_for_timeout(1200)
            data = page.evaluate("""() => {
              const chips = [...document.querySelectorAll('.line-chip')].map(c => {
                const span = c.querySelector('span');
                const cr = c.getBoundingClientRect(), sr = span.getBoundingClientRect();
                return {label: span.textContent, cell: Math.round(cr.width*10)/10,
                        text: Math.round(sr.width*10)/10, left: Math.round(sr.left*10)/10,
                        right: Math.round(sr.right*10)/10};
              });
              return chips;
            }""")
            print("viewport", w)
            for i, c in enumerate(data):
                gap = None if i == 0 else round(c["left"] - data[i-1]["right"], 1)
                print("  %-8s cell=%.1f text=%.1f gap_left=%s" % (c["label"], c["cell"], c["text"], gap))
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
