#!/usr/bin/env python3
"""요약 카드 캔버스가 Pretendard로 그리는지 실측 확인."""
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
PORT = 8771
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
        page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page.add_init_script("localStorage.setItem('dretour.v1', %s)" % seed)
        page.goto(BASE + "#/compare")
        page.wait_for_timeout(1000)
        out = page.evaluate("""async () => {
          await document.fonts.ready;
          const c = document.createElement('canvas');
          const ctx = c.getContext('2d');
          const s = '오늘의 샵 비교 메종 레브 아틀리에 루나';
          const P = '"Pretendard Variable","Noto Sans CJK KR",sans-serif';
          const N = '"Noto Sans CJK KR",sans-serif';
          const S = 'sans-serif';
          ctx.font = '700 42px ' + P; const wp = ctx.measureText(s).width;
          ctx.font = '700 42px ' + N; const wn = ctx.measureText(s).width;
          ctx.font = '700 42px ' + S; const ws = ctx.measureText(s).width;
          return {
            check700: document.fonts.check('700 42px "Pretendard Variable"'),
            check400: document.fonts.check('400 15px "Pretendard Variable"'),
            width_pretendard: Math.round(wp), width_noto: Math.round(wn), width_generic: Math.round(ws),
            loadedFaces: [...document.fonts].filter(f => f.family.indexOf('Pretendard') >= 0).length
          };
        }""")
        print(json.dumps(out, ensure_ascii=False, indent=1))
        browser.close()


if __name__ == "__main__":
    main()
