#!/usr/bin/env python3
"""드투어 화면 4종 캡처 — 홈·피팅·비교·조건 (390x844, Muse 수정본 CSS 검증용).

결과: dretour/preview-home-v4.png, preview-fitting-v4.png,
      preview-compare-v4.png, preview-conditions-v4.png
"""
import functools
import http.server
import json
import os
import threading

# 이 환경의 Chromium은 시스템 라이브러리 대신 캐시된 deps를 쓴다.
_DEPS = "/workspace/.cache/chromedeps/libs/usr/lib/x86_64-linux-gnu"
if os.path.isdir(_DEPS):
    os.environ["LD_LIBRARY_PATH"] = _DEPS + os.pathsep + os.environ.get("LD_LIBRARY_PATH", "")

from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
PORT = 8767
BASE = f"http://127.0.0.1:{PORT}/index.html"


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def flower(pts):
    return {"tool": "flower", "pts": [{"x": x, "y": y} for x, y in pts]}


def build_seed():
    return {
        "version": 2,
        "activeTourId": "t1",
        "tours": [{
            "id": "t1", "date": "2026-12-10", "status": "active", "decision": None, "pick": None,
            "createdAt": "2026-12-10T10:00:00.000Z", "updatedAt": "2026-12-10T10:00:00.000Z",
            "shops": [
                {
                    "id": "s1", "name": "메종 레브", "order": 1,
                    "quote": {"base": 2450000, "extra": 55000},
                    "benefit": {"text": "드레스 피팅비 무료", "condition": "", "deadline": "23:59", "deadlineDayOnly": False},
                    "close": {"time": "19:00"}, "memo": "",
                    "createdAt": "2026-12-10T10:00:00.000Z",
                    "dresses": [
                        {"id": "d1", "number": 1, "line": "aline", "hold": True, "holdReason": "오늘까지 잡아 둠",
                         "neckline": "브이넥", "bolero": None, "fabric": "실크", "condition": "샘플", "lighting": "on",
                         "lace": True, "veil": False, "extra": 55000,
                         "memo": "어깨선이 마음에 듦. 허리 밴드가 살짝 답답함.",
                         "fav": True,
                         "drawing": {"version": 1, "actions": [
                             flower([(0.42, 0.26), (0.5, 0.24), (0.58, 0.27)]),
                             flower([(0.38, 0.46), (0.45, 0.52), (0.53, 0.57), (0.6, 0.62)]),
                             {"tool": "bead", "pts": [{"x": 0.41 + i * 0.02, "y": 0.3} for i in range(10)]},
                         ]},
                         "createdAt": "2026-12-10T10:10:00.000Z", "updatedAt": "2026-12-10T10:10:00.000Z"},
                        {"id": "d2", "number": 2, "line": "bell", "hold": False, "holdReason": "",
                         "neckline": "스퀘어넥", "bolero": None, "fabric": "튤", "condition": "새것", "lighting": None,
                         "lace": False, "veil": False, "extra": None,
                         "memo": "치마 볼륨이 큼. 키가 작아 보임.",
                         "fav": False, "drawing": {"version": 1, "actions": []},
                         "createdAt": "2026-12-10T10:20:00.000Z", "updatedAt": "2026-12-10T10:20:00.000Z"},
                    ]
                },
                {
                    "id": "s2", "name": "아틀리에 루나", "order": 2,
                    "quote": {"base": 2380000, "extra": None},
                    "benefit": {"text": "본식 드레스 업그레이드 15%", "condition": "", "deadline": "23:15", "deadlineDayOnly": False},
                    "close": {"time": "18:30"}, "memo": "",
                    "createdAt": "2026-12-10T10:30:00.000Z",
                    "dresses": [
                        {"id": "d3", "number": 1, "line": "mermaid", "hold": False, "holdReason": "",
                         "neckline": "오프숄더", "bolero": "케이프", "fabric": "실크", "condition": "새것", "lighting": "off",
                         "lace": False, "veil": False, "extra": None,
                         "memo": "라인이 정말 예쁨. 다만 상체가 조임.",
                         "fav": True,
                         "drawing": {"version": 1, "actions": [flower([(0.44, 0.3), (0.5, 0.34), (0.56, 0.3)])]},
                         "createdAt": "2026-12-10T10:40:00.000Z", "updatedAt": "2026-12-10T10:40:00.000Z"},
                        {"id": "d4", "number": 2, "line": "semimermaid", "hold": False, "holdReason": "",
                         "neckline": "브이넥", "bolero": None, "fabric": "새틴", "condition": "샘플", "lighting": None,
                         "lace": False, "veil": False, "extra": None, "memo": "허리선이 편함.",
                         "fav": False, "drawing": {"version": 1, "actions": []},
                         "createdAt": "2026-12-10T10:45:00.000Z", "updatedAt": "2026-12-10T10:45:00.000Z"},
                    ]
                }
            ]
        }]
    }


def main():
    serve()
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"],
                                    env=dict(os.environ, LANG="ko_KR.UTF-8", LANGUAGE="ko_KR:ko",
                                             LD_LIBRARY_PATH=os.environ.get("LD_LIBRARY_PATH", "")))
        page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console." + m.type + ": " + m.text) if m.type == "error" else None)
        page.add_init_script("localStorage.setItem('dretour.v1', %s)" % json.dumps(json.dumps(build_seed())))

        def shot(name, hash_, wait=1200):
            page.goto(BASE + hash_)
            page.wait_for_timeout(wait)
            path = os.path.join(ROOT, name)
            page.screenshot(path=path)
            print("saved", path)

        shot("preview-home-v4.png", "#/", wait=1000)
        shot("preview-fitting-v4.png", "#/fit/s1/d1", wait=1500)
        shot("preview-compare-v4.png", "#/compare", wait=1500)
        shot("preview-conditions-v4.png", "#/shop/s1/conditions", wait=1000)

        print("console/js errors:", errors if errors else "none")
        browser.close()


if __name__ == "__main__":
    main()
