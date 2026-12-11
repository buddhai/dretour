#!/usr/bin/env python3
"""드투어 라이브 v5 검증 — 412x915 모바일에서 실제 배포본을 눌러 본다.

확인: 200/리소스 오류 0/콘솔·JS 오류 0/첫 화면이 바로 샵 목록/샵 추가하기 시트/6종 스케치 렌더/
      '1번 드레스' 표기/2.5D 도구(꽃·비즈) 그리기/비교 카드 이미지/캡처 저장.
"""
import hashlib
import json
import os
import sys

_DEPS = "/workspace/.cache/chromedeps/libs/usr/lib/x86_64-linux-gnu"
if os.path.isdir(_DEPS):
    os.environ["LD_LIBRARY_PATH"] = _DEPS + os.pathsep + os.environ.get("LD_LIBRARY_PATH", "")

import urllib.request  # noqa: E402

from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from preview_v4 import build_seed  # noqa: E402

BASE = "https://buddhai.github.io/dretour/"
OUT = "/workspace/browser"
LOCAL = ROOT
RESULTS = []


def check(name, cond, detail=""):
    RESULTS.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + (("  — " + str(detail)) if detail else ""))


def remote_md5(path):
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return hashlib.md5(r.read()).hexdigest(), r.status


def local_md5(path):
    with open(os.path.join(LOCAL, path), "rb") as f:
        return hashlib.md5(f.read()).hexdigest()


# 1) 배포 파일 동기화
for f in ("index.html", "app.js", "styles.css", "shops.js", "manifest.json", "sw.js", "icon.svg"):
    rm, st = remote_md5(f)
    check(f"라이브 {f} 최신 커밋과 일치 (HTTP {st})", rm == local_md5(f), rm[:8])

errors, bad = [], []

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"])
    ctx = browser.new_context(viewport={"width": 412, "height": 915}, device_scale_factor=2, locale="ko-KR")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)

    page.goto(BASE, wait_until="networkidle")
    page.wait_for_timeout(800)
    check("표지: 첫 진입 시 표지 + 카카오 로그인 UI",
          page.locator(".cover-screen").count() == 1
          and page.locator('[data-act="auth-kakao"]').count() == 1)
    check("라이브: Supabase Sync SDK 로드됨", page.evaluate("() => !!(window.DRETOUR_SYNC && window.DRETOUR_SYNC.isReady())"))
    page.screenshot(path=os.path.join(LOCAL, "preview-cover.png"))
    page.click('[data-act="auth-guest"]')
    page.wait_for_selector(".tour-screen")
    page.wait_for_timeout(300)
    check("첫 화면: 카카오 시작 후 드레스샵 목록", page.locator(".screen #shop-name-input").count() == 0
          and page.locator('[data-act="shop-sheet-open"]').count() == 1
          and page.locator('[data-act="start"]').count() == 0
          and page.locator(".tour-lead").count() == 0)
    check("첫 화면: 인라인 입력창 없이 드레스샵 추가 버튼 하나",
          page.inner_text(".tour-add") == "드레스샵 추가"
          and page.locator(".screen input[type=\"text\"]").count() == 0)
    check("첫 화면: 날짜·투어 마치기 없음",
          not any(t in page.inner_text(".screen") for t in ("오늘 투어", "지난 투어", "요일", "투어 마치기")))
    check("첫 화면: 기기 저장 안내 문구 없음",
          page.locator(".tour-foot").count() == 0
          and "이 기기에만" not in page.inner_text(".screen"))
    hscroll = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    check("첫 화면: 가로 스크롤 없음 (412px)", hscroll <= 1, hscroll)
    page.screenshot(path=os.path.join(OUT, "dretour-live-v5.png"))
    print("saved", os.path.join(OUT, "dretour-live-v5.png"))

    # 샵 → 드레스 (샵 추가하기 시트로 입력)
    page.click('.tour-add [data-act="shop-sheet-open"]')
    page.wait_for_selector(".sheet #shop-name-input")
    page.wait_for_timeout(250)
    check("샵 추가: 시트가 열리고 이름 입력창에 자동 포커스",
          page.locator(".sheet").count() == 1
          and page.evaluate("() => document.activeElement && document.activeElement.id") == "shop-name-input")
    page.screenshot(path=os.path.join(OUT, "dretour-live-v5-sheet.png"))
    print("saved", os.path.join(OUT, "dretour-live-v5-sheet.png"))

    # 자동완성 — 이름을 치면 샵 목록이 뜨고, 인스타 계정 보유가 표시된다
    n_shops = page.evaluate("() => (window.DRETOUR_SHOPS || []).length")
    check("라이브 샵 목록: 30곳 이상 내장", n_shops >= 30, n_shops)
    page.fill("#shop-name-input", "메종")
    page.wait_for_timeout(400)
    sug_live = page.eval_on_selector_all(
        ".sug", "els => els.map(e => [e.querySelector('.sug-name').textContent.trim(), !!e.querySelector('.sug-ig')])")
    check("라이브 자동완성: '메종'에 샵 목록이 뜨고 인스타 표시",
          any(n == "메종레브" and ig for n, ig in sug_live), sug_live)

    page.fill("#shop-name-input", "메종 레브")
    page.press("#shop-name-input", "Enter")
    page.wait_for_timeout(400)
    check("샵 추가: 엔터로 추가되고 시트가 닫힘", page.locator(".sheet").count() == 0
          and page.locator(".shop-card").count() == 1)
    page.locator(".shop-card").nth(0).click()
    page.wait_for_selector('[data-act="new-dress"]')
    page.click('[data-act="new-dress"]')
    page.wait_for_selector(".stage-empty")

    # 6종 라인 스케치 렌더
    for key in ("aline", "bell", "mermaid", "semimermaid", "slim", "empire"):
        page.click(f'[data-line="{key}"]')
        page.wait_for_timeout(450)
        px = page.evaluate("""() => { const c = document.querySelector('#base');
            const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0;
            for (let i=3;i<d.length;i+=4) if (d[i]>0) n++; return n; }""")
        check(f"피팅: {key} 스케치 렌더", px > 5000, px)

    # 1번 드레스 표기
    body = page.inner_text("body")
    check("표기: '1번 드레스' 노출", "1번 드레스" in body)

    # 2.5D 도구 — 꽃·비즈로 찍고 잉크 캔버스 픽셀 확인
    def ink_pixels():
        return page.evaluate("""() => { const c = document.querySelector('#ink'); if (!c) return -1;
            const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0;
            for (let i=3;i<d.length;i+=4) if (d[i]>0) n++; return n; }""")

    for tool in ("lace", "flower", "veil", "pen", "bead", "undo", "clear"):
        check(f"도구: {tool} 버튼", page.locator(f'[data-tool="{tool}"]').count() >= 1)

    box = page.locator("#base").bounding_box()
    page.locator('[data-tool="flower"]').click()
    page.wait_for_timeout(200)
    before = ink_pixels()
    for (fx, fy) in ((0.42, 0.30), (0.58, 0.34), (0.50, 0.44)):
        page.click("#ink", position={"x": box["width"] * fx, "y": box["height"] * fy})
        page.wait_for_timeout(180)
    after_flower = ink_pixels()
    check("그리기: 꽃 3탭 후 잉크 픽셀 증가", after_flower > before, (before, after_flower))
    page.locator('[data-tool="bead"]').click()
    page.wait_for_timeout(200)
    for (fx, fy) in ((0.36, 0.55), (0.45, 0.60), (0.55, 0.58), (0.64, 0.62)):
        page.click("#ink", position={"x": box["width"] * fx, "y": box["height"] * fy})
        page.wait_for_timeout(180)
    after_bead = ink_pixels()
    check("그리기: 비즈 4탭 후 잉크 픽셀 증가", after_bead > after_flower, (after_flower, after_bead))
    page.screenshot(path=os.path.join(OUT, "dretour-live-v5-fitting.png"))
    print("saved", os.path.join(OUT, "dretour-live-v5-fitting.png"))

    # 비교 화면 (시드 데이터로 2샵 비교)
    page2 = ctx.new_page()
    page2.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page2.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page2.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
    page2.add_init_script("localStorage.setItem('dretour.v1', %s)" % json.dumps(json.dumps(build_seed())))
    page2.goto(BASE + "#/compare", wait_until="networkidle")
    page2.wait_for_timeout(1200)
    imgs = page2.evaluate("""() => [...document.querySelectorAll('.cmp-img')].map(i => ({w: i.naturalWidth, h: i.naturalHeight}))""")
    check("비교: 카드 도안 이미지 로드", len(imgs) >= 2 and all(i["w"] > 100 for i in imgs), imgs[:3])
    hs = page2.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    check("비교: 가로 스크롤 없음 (412px)", hs <= 1, hs)
    page2.screenshot(path=os.path.join(OUT, "dretour-live-v5-compare.png"))
    print("saved", os.path.join(OUT, "dretour-live-v5-compare.png"))

    # 샵 상세 — 위치·인스타그램 보기 (시드 데이터로 바로 열기)
    page4 = ctx.new_page()
    page4.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page4.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
    page4.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
    seed4 = build_seed()
    seed4["tours"][0]["shops"][0]["addr"] = "서울 강남구 도산대로67길 7 5층"
    seed4["tours"][0]["shops"][0]["tel"] = "02-514-2223"
    seed4["tours"][0]["shops"][0]["ig"] = "https://www.instagram.com/maisonreve_official/"
    page4.add_init_script("localStorage.setItem('dretour.v1', %s)" % json.dumps(json.dumps(seed4)))
    page4.goto(BASE + "#/shop/s1", wait_until="networkidle")
    page4.wait_for_timeout(900)
    check("라이브 샵 상세: 위치 표시", page4.inner_text(".shop-addr").startswith("서울 강남구"))
    check("라이브 샵 상세: 인스타그램 보기 링크",
          page4.get_attribute(".shop-chip.is-ig", "href") == "https://www.instagram.com/maisonreve_official/"
          and page4.get_attribute(".shop-chip.is-ig", "target") == "_blank")
    page4.screenshot(path=os.path.join(OUT, "dretour-live-v5-shop.png"))
    print("saved", os.path.join(OUT, "dretour-live-v5-shop.png"))

    page.goto(BASE + "#/tour", wait_until="networkidle")
    page.wait_for_selector(".tour-auth-btn")
    page.click('.tour-auth-btn')
    page.wait_for_selector(".my-screen")
    check("라이브 마이페이지: MY 버튼 진입 및 3칸 요약·카카오 로그인 표시",
          page.locator(".my-screen .my-stat").count() == 3 and page.locator('[data-act="auth-kakao"]').count() == 1)
    page.screenshot(path=os.path.join(OUT, "dretour-live-v5-my.png"))
    print("saved", os.path.join(OUT, "dretour-live-v5-my.png"))

    # 데스크톱
    page3 = ctx.new_page()
    page3.set_viewport_size({"width": 1280, "height": 900})
    page3.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    page3.goto(BASE, wait_until="networkidle")
    page3.wait_for_timeout(600)
    page3.screenshot(path=os.path.join(OUT, "dretour-live-v5-desktop.png"))
    print("saved", os.path.join(OUT, "dretour-live-v5-desktop.png"))

    check("콘솔/JS 오류 0건", not errors, errors[:4])
    check("4xx/5xx 응답 0건", not bad, bad[:4])
    browser.close()

failed = [r for r in RESULTS if not r[1]]
print("\n%d checks, %d failed" % (len(RESULTS), len(failed)))
sys.exit(1 if failed else 0)
