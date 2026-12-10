#!/usr/bin/env python3
"""타이포·컴포넌트 치수 감사 (검증용). 계산된 스타일을 수치로 뽑아 확인한다."""
import functools
import http.server
import json
import os
import threading

_DEPS = "/workspace/.cache/chromedeps/libs/usr/lib/x86_64-linux-gnu"
if os.path.isdir(_DEPS):
    os.environ["LD_LIBRARY_PATH"] = _DEPS + os.pathsep + os.environ.get("LD_LIBRARY_PATH", "")

from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
PORT = 8801
BASE = f"http://127.0.0.1:{PORT}/index.html"


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


SEED = {
    "version": 2, "activeTourId": "t1",
    "tours": [{
        "id": "t1", "date": "2026-12-09", "status": "active", "decision": None, "pick": "s1",
        "createdAt": "2026-12-09T10:00:00.000Z", "updatedAt": "2026-12-09T10:00:00.000Z",
        "shops": [
            {"id": "s1", "name": "메종 레브", "order": 1,
             "quote": {"base": 2450000, "extra": 55000},
             "benefit": {"text": "드레스 피팅비 무료", "condition": "", "deadline": "23:59", "deadlineDayOnly": False},
             "close": {"time": "19:00"}, "memo": "", "createdAt": "2026-12-09T10:00:00.000Z",
             "dresses": [{"id": "d1", "number": 1, "line": "aline", "hold": True, "holdReason": "오늘까지 잡아 둠",
                          "neckline": "브이넥", "bolero": "케이프", "fabric": "실크", "condition": "샘플", "lighting": "on",
                          "lace": True, "veil": False, "extra": 55000, "fav": True,
                          "memo": "어깨선이 마음에 듦. 허리 밴드가 살짝 답답함.",
                          "drawing": {"version": 1, "actions": []},
                          "createdAt": "2026-12-09T10:10:00.000Z", "updatedAt": "2026-12-09T10:10:00.000Z"}]},
            {"id": "s2", "name": "아틀리에 루나", "order": 2,
             "quote": {"base": 2380000, "extra": None},
             "benefit": {"text": "본식 드레스 업그레이드 15%", "condition": "", "deadline": "23:15", "deadlineDayOnly": False},
             "close": {"time": "18:30"}, "memo": "", "createdAt": "2026-12-09T10:30:00.000Z",
             "dresses": [{"id": "d3", "number": 1, "line": "bell", "hold": False, "holdReason": "",
                          "neckline": "스퀘어넥", "bolero": None, "fabric": "튤", "condition": "새것", "lighting": None,
                          "lace": False, "veil": False, "extra": None, "fav": False,
                          "memo": "치마 볼륨이 큼. 키가 작아 보임.",
                          "drawing": {"version": 1, "actions": []},
                          "createdAt": "2026-12-09T10:40:00.000Z", "updatedAt": "2026-12-09T10:40:00.000Z"}]},
        ]}],
}

JS = """() => {
  const g = (sel, props) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const o = {w: Math.round(r.width), h: Math.round(r.height)};
    props.forEach(p => o[p] = cs[p]);
    return o;
  };
  const T = ['fontSize','fontWeight','lineHeight','letterSpacing','color'];
  return {
    body: g('body', ['letterSpacing','fontVariantNumeric','fontSize']),
    topbarTitle: g('.topbar-title', T),
    homeH1: g('.hero h1', T.concat(['paddingTop'])),
    homeDress: g('.home-dress', ['width']),
    resumeTitle: g('.resume-title', T),
    homeBtn: g('.home-actions .btn-primary', ['height','fontSize','borderRadius']),
    cmpName: g('.cmp-name', T),
    cmpDress: g('.cmp-dress', T),
    cmpMemo: g('.cmp-memo', T),
    cmpPrice: g('.cmp-price', T),
    cmpExtra: g('.cmp-price .extra', T),
    tag: g('.tag', T.concat(['borderWidth','borderRadius','backgroundColor'])),
    cmpRows: g('.cmp-rows', T),
    cmpPick: g('.cmp-pick', ['height','borderRadius','fontSize','fontWeight','borderWidth']),
    cmpSave: g('.cmp-save', ['height','borderRadius','fontSize','fontWeight']),
    cmpCopy: g('.cmp-copy', ['height','borderRadius','fontSize']),
    cmpArt: g('.cmp-art', ['borderWidth','borderRadius','backgroundColor']),
    card: g('.cmp-card', ['borderRadius','borderWidth','boxShadow']),
    fieldLabel: g('.field-label', T),
    field: g('.field', ['marginTop']),
    input: g('#f-base', ['height','borderRadius','backgroundColor','borderWidth','fontSize']),
    lineChip: g('.line-chip', ['height','borderWidth']),
    toolChip: g('.tool-chip', ['height','borderWidth']),
    quickBar: g('.quick-bar', ['height','borderRadius']),
    fitBar: g('.fit-bar', ['borderWidth','borderRadius','padding']),
  };
}"""


def main():
    serve()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"],
                                    env=dict(os.environ, LANG="ko_KR.UTF-8", LANGUAGE="ko_KR:ko",
                                             LD_LIBRARY_PATH=os.environ.get("LD_LIBRARY_PATH", "")))
        page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page.add_init_script("localStorage.setItem('dretour.v1', %s)" % json.dumps(json.dumps(SEED)))

        for hash_, label in (("#/", "home"), ("#/compare", "compare"), ("#/fit/s1/d1", "fit"),
                             ("#/shop/s1/conditions", "conditions")):
            page.goto(BASE + hash_)
            page.wait_for_timeout(700)
            data = page.evaluate(JS)
            data = {k: v for k, v in data.items() if v is not None}
            print("==", label)
            print(json.dumps(data, ensure_ascii=False, indent=1))
        page.focus("#f-base")
        page.wait_for_timeout(200)
        print("focus:", page.evaluate("""() => { const cs=getComputedStyle(document.querySelector('#f-base'));
            return [cs.borderColor, cs.borderWidth, cs.backgroundColor]; }"""))
        browser.close()


if __name__ == "__main__":
    main()
