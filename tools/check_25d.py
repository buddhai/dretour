#!/usr/bin/env python3
"""드투어 2.5D 곡률 확인용 임시 캡처 (검증 후 지워도 됨)."""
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
PORT = 8774
BASE = f"http://127.0.0.1:{PORT}/index.html"


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def seed():
    # 가로 펜 선 + 비즈 줄을 허리·힙에 그어 곡률을 확인한다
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
                    "drawing": {"version": 1, "actions": [
                        {"tool": "pen", "pts": [{"x": 0.30 + i * 0.01, "y": 0.60} for i in range(41)]},
                        {"tool": "bead", "pts": [{"x": 0.28 + i * 0.011, "y": 0.68} for i in range(41)]},
                        {"tool": "flower", "pts": [{"x": 0.42, "y": 0.30}, {"x": 0.5, "y": 0.275}, {"x": 0.58, "y": 0.30},
                                                   {"x": 0.40, "y": 0.40}, {"x": 0.60, "y": 0.40}]},
                        {"tool": "pen", "pts": [{"x": 0.50, "y": 0.34}, {"x": 0.50, "y": 0.56}]},
                    ]},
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
        page.add_init_script("localStorage.setItem('dretour.v1', %s)" % json.dumps(json.dumps(seed())))
        page.goto(BASE + "#/fit/s1/d1")
        page.wait_for_timeout(1600)
        stage = page.locator(".stage").bounding_box()
        print("stage", stage)
        page.screenshot(path=os.path.join(ROOT, "preview-25d-check.png"))
        page.locator(".stage").screenshot(path=os.path.join(ROOT, "preview-25d-stage.png"))
        print("errors:", errors if errors else "none")
        browser.close()
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
