#!/usr/bin/env python3
"""드투어 피팅 화면 + 드로잉 확대 컷 캡처 (꽃·라인·비즈 톤 확인용).

- 갤럭시 Z 폴드7 커버 412x915 전체 화면 → dretour/preview-fold7-cover-fitting.png
- 같은 화면의 도안 확대 컷(560x450) → dretour/preview-25d-detail.png

시드는 실제로 그린 것과 같은 좌표(정규 0~1)의 꽃·펜·비즈 동작을 넣는다.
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

from playwright.sync_api import sync_playwright  # noqa: E402
from PIL import Image  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
PORT = 8781
BASE = f"http://127.0.0.1:{PORT}/index.html"

# 확대 컷 영역 (도안 요소 기준 CSS px, 스테이지 좌상단 원점)
CROP = {"x": 40, "y": 136, "w": 280, "h": 280}


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def pen(pts):
    return {"tool": "pen", "pts": [{"x": x, "y": y} for x, y in pts]}


def beads(y, x0, x1, step=0.0118):
    out, x = [], x0
    while x <= x1:
        out.append({"x": round(x, 4), "y": y})
        x += step
    return {"tool": "bead", "pts": out}


def flowers(pts):
    return {"tool": "flower", "pts": [{"x": x, "y": y} for x, y in pts]}


def build_seed():
    actions = [
        # 보디스 위 잔꽃 자수 띠
        flowers([(0.418, 0.262), (0.468, 0.246), (0.518, 0.262),
                 (0.443, 0.312), (0.497, 0.316)]),
        # 허리 비즈 띠 + 손으로 그은 허리선
        beads(0.362, 0.392, 0.606),
        pen([(0.386, 0.392 + 0.0009 * i * i - 0.003 * i) for i in range(0, 1)]
            + [(0.386 + 0.0055 * i, 0.386 + 0.00028 * i * i) for i in range(41)]),
        # 스커트 드레이프 표시선
        pen([(0.44 + 0.0 * i, 0.44 + 0.006 * i) for i in range(1)]
            + [(0.437 + 0.0012 * i, 0.44 + 0.0058 * i) for i in range(30)]),
        # 스커트 위 꽃 두 송이와 아래 비즈 띠
        flowers([(0.452, 0.548), (0.545, 0.608)]),
        beads(0.702, 0.404, 0.596),
    ]
    return {
        "version": 2,
        "activeTourId": "t1",
        "tours": [{
            "id": "t1", "date": "2026-12-10", "status": "active", "decision": None, "pick": None,
            "createdAt": "2026-12-10T10:00:00.000Z", "updatedAt": "2026-12-10T10:00:00.000Z",
            "shops": [{
                "id": "s1", "name": "메종 레브", "order": 1,
                "quote": {"base": 2450000, "extra": 55000},
                "benefit": {"text": "드레스 피팅비 무료", "condition": "", "deadline": "23:59", "deadlineDayOnly": False},
                "close": {"time": "19:00"}, "memo": "",
                "createdAt": "2026-12-10T10:00:00.000Z",
                "dresses": [{
                    "id": "d1", "number": 1, "line": "aline", "hold": True, "holdReason": "오늘까지 잡아 둠",
                    "neckline": "브이넥", "bolero": None, "fabric": "실크", "condition": "샘플", "lighting": "on",
                    "lace": True, "veil": False, "extra": 55000,
                    "memo": "어깨선이 마음에 듦. 허리 밴드가 살짝 답답함.", "fav": True,
                    "drawing": {"version": 1, "actions": actions},
                    "createdAt": "2026-12-10T10:10:00.000Z", "updatedAt": "2026-12-10T10:10:00.000Z",
                }],
            }],
        }],
    }


def main():
    serve()
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"],
                                    env=dict(os.environ, LANG="ko_KR.UTF-8", LANGUAGE="ko_KR:ko",
                                             LD_LIBRARY_PATH=os.environ.get("LD_LIBRARY_PATH", "")))
        page = browser.new_page(viewport={"width": 412, "height": 915}, device_scale_factor=2, locale="ko-KR")
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console.error: " + m.text) if m.type == "error" else None)
        page.add_init_script("localStorage.setItem('dretour.v1', %s)" % json.dumps(json.dumps(build_seed())))
        page.goto(BASE + "#/fit/s1/d1")
        page.wait_for_timeout(1800)
        page.evaluate("async () => { if (document.fonts && document.fonts.ready) await document.fonts.ready; }")
        page.wait_for_timeout(300)

        full = os.path.join(ROOT, "preview-fold7-cover-fitting.png")
        page.screenshot(path=full)
        print("saved", full)

        stage_tmp = os.path.join(ROOT, "tmp-stage-ink.png")
        page.locator(".stage").screenshot(path=stage_tmp)
        print("stage box", page.locator(".stage").bounding_box())

        im = Image.open(stage_tmp)
        c = CROP
        box = (c["x"] * 2, c["y"] * 2, (c["x"] + c["w"]) * 2, (c["y"] + c["h"]) * 2)
        detail = im.crop(box)
        out = os.path.join(ROOT, "preview-25d-detail.png")
        detail.save(out)
        print("saved", out, detail.size)
        os.remove(stage_tmp)

        print("console/js errors:", errors if errors else "none")
        browser.close()
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
