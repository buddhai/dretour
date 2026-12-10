#!/usr/bin/env python3
"""라이브(buddhai.github.io/dretour) 검증 — 폰트 로드·콘솔 에러·모바일 캡처 2장.

결과: dretour/preview-live-home.png, dretour/preview-live-compare.png
"""
import json
import os
import sys

_DEPS = "/workspace/.cache/chromedeps/libs/usr/lib/x86_64-linux-gnu"
if os.path.isdir(_DEPS):
    os.environ["LD_LIBRARY_PATH"] = _DEPS + os.pathsep + os.environ.get("LD_LIBRARY_PATH", "")

from playwright.sync_api import sync_playwright  # noqa: E402

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from preview_v4 import build_seed  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
BASE = "https://buddhai.github.io/dretour/"

errors = []
font_resps = []

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console.error: " + m.text) if m.type == "error" else None)
    page.on("response", lambda r: font_resps.append((r.status, r.url.split("/")[-1]))
            if "pretendard" in r.url.lower() else None)
    page.add_init_script("localStorage.setItem('dretour.v1', %s)" % json.dumps(json.dumps(build_seed())))

    def shot(name, tail, wait):
        page.goto(BASE + tail, wait_until="networkidle")
        page.wait_for_timeout(wait)
        path = os.path.join(ROOT, name)
        page.screenshot(path=path)
        print("saved", path)

    shot("preview-live-home.png", "#/", 1500)
    info = page.evaluate("""async () => {
        await document.fonts.ready;
        const faces = [...document.fonts].filter(f => f.family.includes('Pretendard'));
        return {
          url: location.href,
          check: document.fonts.check('16px "Pretendard Variable"'),
          faces: faces.length,
          loaded: faces.filter(f => f.status === 'loaded').length,
          bodyFam: getComputedStyle(document.body).fontFamily,
          h1Fam: getComputedStyle(document.querySelector('h1')).fontFamily,
          cssLinks: [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href)
        };
    }""")
    print("FONT", json.dumps(info, ensure_ascii=False, indent=1))
    print("FONT_RESP", sorted(set(font_resps)))

    shot("preview-live-compare.png", "#/compare", 2000)

    print("ERRORS", errors if errors else "none")
    browser.close()
