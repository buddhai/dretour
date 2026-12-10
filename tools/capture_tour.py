#!/usr/bin/env python3
"""첫 화면(샵 목록)·샵 추가 시트·샵 상세 캡처 — 갤럭시 Z 폴드7 커버 412x915.

- preview-tour-empty.png : 샵이 하나도 없는 첫 진입
- preview-tour-active.png: 샵 2곳(시드) — 드레스·견적이 적힌 상태
- preview-tour-sheet.png : '샵 추가하기'를 누르고 '메종'을 쳤을 때 — 자동완성 목록
- preview-shop-detail.png: 위치·인스타그램 보기 링크가 있는 샵 상세
"""
import functools
import http.server
import json
import os
import sys
import threading

_DEPS = "/workspace/.cache/chromedeps/libs/usr/lib/x86_64-linux-gnu"
if os.path.isdir(_DEPS):
    os.environ["LD_LIBRARY_PATH"] = _DEPS + os.pathsep + os.environ.get("LD_LIBRARY_PATH", "")

from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
PORT = 8771
BASE = f"http://127.0.0.1:{PORT}/index.html"
sys.path.insert(0, os.path.join(ROOT, "tools"))
from preview_v5 import build_seed  # noqa: E402


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    serve()
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"],
                                   env=dict(os.environ, LANG="ko_KR.UTF-8", LANGUAGE="ko_KR:ko",
                                            LD_LIBRARY_PATH=os.environ.get("LD_LIBRARY_PATH", "")))
        ctx = browser.new_context(viewport={"width": 412, "height": 915}, device_scale_factor=2, locale="ko-KR")

        # 1) 빈 상태
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        page.goto(BASE, wait_until="networkidle")
        page.wait_for_timeout(1400)
        page.evaluate("async () => { if (document.fonts && document.fonts.ready) { await document.fonts.ready; } }")
        page.wait_for_timeout(300)
        shot(page, "preview-tour-empty.png")

        # 1-2) 샵 추가하기 시트 — '메종'을 치면 자동완성 목록이 뜬다
        page.click('[data-act="shop-sheet-open"]')
        page.wait_for_selector(".sheet #shop-name-input")
        page.fill("#shop-name-input", "메종")
        page.wait_for_timeout(350)
        page.evaluate("async () => { if (document.fonts && document.fonts.ready) { await document.fonts.ready; } }")
        page.wait_for_timeout(200)
        shot(page, "preview-tour-sheet.png")
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)

        # 1-3) 샵 상세 — 위치·인스타그램 보기
        page3 = ctx.new_page()
        page3.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page3.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        seed = build_seed()
        shop0 = seed["tours"][0]["shops"][0]
        shop0["addr"] = "서울 강남구 도산대로67길 7 5층"
        shop0["tel"] = "02-514-2223"
        shop0["ig"] = "https://www.instagram.com/maisonreve_official/"
        page3.add_init_script("localStorage.setItem('dretour.v1', %s)" % json.dumps(json.dumps(seed)))
        page3.goto(BASE + "#/shop/s1", wait_until="networkidle")
        page3.wait_for_timeout(1400)
        page3.evaluate("async () => { if (document.fonts && document.fonts.ready) { await document.fonts.ready; } }")
        page3.wait_for_timeout(300)
        shot(page3, "preview-shop-detail.png")

        # 2) 샵 2곳
        page2 = ctx.new_page()
        page2.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page2.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        page2.add_init_script("localStorage.setItem('dretour.v1', %s)" % json.dumps(json.dumps(build_seed())))
        page2.goto(BASE + "#/", wait_until="networkidle")
        page2.wait_for_timeout(1400)
        page2.evaluate("async () => { if (document.fonts && document.fonts.ready) { await document.fonts.ready; } }")
        page2.wait_for_timeout(300)
        shot(page2, "preview-tour-active.png")
        browser.close()
    print("console/js errors:", errors if errors else "none")
    if errors:
        sys.exit(1)


def shot(page, name):
    path = os.path.join(ROOT, name)
    page.screenshot(path=path)
    m = page.evaluate("""() => {
      const r = s => { const e = document.querySelector(s); if (!e) return null;
        const b = e.getBoundingClientRect();
        return {t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height)}; };
      return { vh: window.innerHeight, scrollH: document.documentElement.scrollHeight,
               lead: r('.tour-lead'), list: r('.shop-list'), add: r('.tour-add'),
               cta: r('.tour-cta'),
               hscroll: document.documentElement.scrollWidth - window.innerWidth };
    }""")
    print("saved", path, m)


if __name__ == "__main__":
    main()
