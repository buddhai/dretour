#!/usr/bin/env python3
"""720x800(폴드7 메인) 레이아웃 실측 — 중앙 정렬·하단바 가림·스크롤 확인."""
import functools
import http.server
import json
import os
import threading

_DEPS = "/workspace/.cache/chromedeps/libs/usr/lib/x86_64-linux-gnu"
if os.path.isdir(_DEPS):
    os.environ["LD_LIBRARY_PATH"] = _DEPS + os.pathsep + os.environ.get("LD_LIBRARY_PATH", "")

from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
PORT = 8770
BASE = f"http://127.0.0.1:{PORT}/index.html"


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    from preview_v5 import build_seed
    seed = json.dumps(json.dumps(build_seed()))

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"],
                                    env=dict(os.environ, LANG="ko_KR.UTF-8", LANGUAGE="ko_KR:ko",
                                             LD_LIBRARY_PATH=os.environ.get("LD_LIBRARY_PATH", "")))
        page = browser.new_page(viewport={"width": 720, "height": 800}, device_scale_factor=2, locale="ko-KR")
        page.add_init_script("localStorage.setItem('dretour.v1', %s)" % seed)
        page.goto(BASE + "#/compare")
        page.wait_for_timeout(1200)
        data = page.evaluate("""() => {
          const r = s => { const e = document.querySelector(s); if (!e) return null;
            const b = e.getBoundingClientRect();
            return {l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width),
                    t: Math.round(b.top), b: Math.round(b.bottom)}; };
          return {
            vw: window.innerWidth, vh: window.innerHeight,
            app: r('.app'), screen: r('.screen'), cards: r('.cmp-cards'),
            bar: r('.cmp-actions'), more: r('.cmp-more'),
            scrollH: document.documentElement.scrollHeight,
            bodyOverflowX: getComputedStyle(document.body).overflowX,
            barCss: (() => { const e = document.querySelector('.cmp-actions'); const c = getComputedStyle(e);
              return {left: c.left, right: c.right, ml: c.marginLeft, mr: c.marginRight, max: c.maxWidth, pos: c.position}; })()
          };
        }""")
        print(json.dumps(data, ensure_ascii=False, indent=1))
        # 맨 아래로 스크롤했을 때 '샵 더 추가'가 하단바에 가리지 않는지
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        page.wait_for_timeout(500)
        after = page.evaluate("""() => {
          const b = document.querySelector('.cmp-actions').getBoundingClientRect();
          const m = document.querySelector('.cmp-more').getBoundingClientRect();
          return {barTop: Math.round(b.top), moreBottom: Math.round(m.bottom),
                  covered: m.bottom > b.top, y: window.scrollY};
        }""")
        print("after scroll bottom:", after)
        page.screenshot(path=os.path.join(ROOT, "preview-fold7-main-compare-bottom.png"))
        browser.close()


if __name__ == "__main__":
    main()
