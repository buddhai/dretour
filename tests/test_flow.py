#!/usr/bin/env python3
"""드투어 DRÉTOUR — 390x844 모바일 뷰포트 동작 검증 (Playwright, headless Chromium).

검증 흐름
  1) 첫 화면이 바로 샵 목록 — '샵 추가하기' 버튼 → 바텀시트 입력 → 샵 카드 생성
  2) 피팅: 라인 선택 전 도안 없음 → 6종 라인 → 도안 표시
  3) 그리기: 꽃 탭·드래그·길게 누르기(중복 없음) → 되돌리기 → 전부 지우기(확인)
  4) 레이스·베일 토글, 빠른 메모·추가금, 상세 시트(넥라인/볼레로/소재/상태/조명/홀딩 사유)
  5) 보관 배지·찜 토글, 다음 드레스, 메모만 남기기
  6) 샵 조건 입력(혜택 마감 / 영업 종료 분리)
  7) 새로고침 후 복원
  8) 샵 비교: 6종 크로키 이미지 카드·견적/추가금·태그·1픽 토글 (결정 모달 없음)
  9) 요약 카드 저장(PNG 다운로드)·내용 복사(클립보드)
 10) 스크린샷: dretour/preview-fitting-v3.png, dretour/preview-compare-v3.png
"""
import datetime as dt
import functools
import http.server
import os
import sys
import threading

# 이 환경의 Chromium은 시스템 라이브러리 대신 캐시된 deps를 쓴다.
_DEPS = "/workspace/.cache/chromedeps/libs/usr/lib/x86_64-linux-gnu"
if os.path.isdir(_DEPS):
    os.environ["LD_LIBRARY_PATH"] = _DEPS + os.pathsep + os.environ.get("LD_LIBRARY_PATH", "")

from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
PORT = 8765
BASE = f"http://127.0.0.1:{PORT}/index.html"
OUT_FIT = os.path.join(ROOT, "preview-fitting-v3.png")
OUT_CMP = os.path.join(ROOT, "preview-compare-v3.png")

RESULTS = []


def check(name, cond, detail=""):
    RESULTS.append((name, bool(cond), detail))
    print(("PASS  " if cond else "FAIL  ") + name + (("  — " + str(detail)) if detail else ""))
    return bool(cond)


def wait_pixels(page, selector, minimum, timeout_ms=6000):
    """캔버스에 실제로 픽셀이 그려질 때까지 (스케치 이미지 로드 대기)."""
    waited = 0
    px = 0
    while waited < timeout_ms:
        px = page.evaluate("""(sel) => {
            const c = document.querySelector(sel);
            if (!c) return 0;
            const ctx = c.getContext('2d');
            const d = ctx.getImageData(0, 0, c.width, c.height).data;
            let n = 0;
            for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
            return n;
        }""", selector)
        if px >= minimum:
            return px
        page.wait_for_timeout(150)
        waited += 150
    return px


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    serve()
    errors = []
    # 자정을 넘기면 '이미 지난 시각'으로 처리되므로, 오늘 안의 미래 시각으로 자른다.
    _now = dt.datetime.now()
    _deadline_dt = min(_now + dt.timedelta(minutes=45), _now.replace(hour=23, minute=59))
    deadline = _deadline_dt.strftime("%H:%M")

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"],
                                    env=dict(os.environ, LANG="ko_KR.UTF-8", LANGUAGE="ko_KR:ko",
                                             LD_LIBRARY_PATH=os.environ.get("LD_LIBRARY_PATH", "")))
        page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

        def db():
            return page.evaluate("() => JSON.parse(localStorage.getItem('dretour.v1') || '{}')")

        def footer_gap(sel):
            """하단 요소의 아래쪽과 뷰포트 바닥 사이 간격(px)."""
            box = page.locator(sel).bounding_box()
            if not box:
                return 9999
            return round(page.evaluate("window.innerHeight") - (box["y"] + box["height"]))

        def draft_actions(shop_id):
            return page.evaluate("""(sid) => {
                const raw = localStorage.getItem('dretour.v1.draft.' + sid);
                if (!raw) return -1;
                return JSON.parse(raw).data.actions.length;
            }""", shop_id)

        page.goto(BASE)
        page.wait_for_load_state("networkidle")
        check("표지: 첫 진입 시 표지 + 3종 룩북 + 카카오 로그인 UI 표시",
              page.locator(".cover-screen").count() == 1
              and page.locator(".cover-trio .cover-card").count() == 3
              and page.locator('[data-act="auth-kakao"]').count() == 1
              and page.locator('[data-act="auth-guest"]').count() == 1)
        check("Supabase Sync SDK 로드 확인", page.evaluate("() => !!(window.DRETOUR_SYNC && window.DRETOUR_SYNC.isReady())"))
        page.screenshot(path=os.path.join(ROOT, "preview-cover.png"))
        page.click('[data-act="auth-guest"]')
        page.wait_for_selector(".tour-screen")
        page.wait_for_timeout(150)

        first = page.inner_text(".screen")
        check("샵 목록: 카카오 시작 후 바로 샵 목록(투어 시작 버튼 없음)", page.locator(".screen #shop-name-input").count() == 0
              and page.locator('[data-act="shop-sheet-open"]').count() == 1
              and page.locator('[data-act="start"]').count() == 0
              and page.locator('[data-act="resume"]').count() == 0)
        check("첫 화면: 헤더는 워드마크만", page.locator(".tourbar .wordmark").count() == 1
              and page.locator('.tourbar:has-text("지난 투어")').count() == 0
              and page.locator(".tourbar .topbar-title").count() == 0)
        check("첫 화면: 날짜·오늘/지난 투어 구분 없음", not any(x in first for x in ("오늘 투어", "지난 투어", "요일", "월 ", "투어 마치기")), first)
        check("첫 화면: 뻔한 안내 문구 없음", page.locator(".tour-lead").count() == 0)
        check("첫 화면: 빈 드레스샵 목록(빠른 청담 드레스샵 칩)", page.locator(".tour-empty-card").count() == 0
              and page.locator(".quick-shop-chip").count() == 5
              and page.locator(".tour-foot").count() == 0
              and "이 기기에만" not in first
              and page.locator(".bottombar").count() == 0)

        check("첫 화면: 드레스샵 추가 버튼 하나 — 인라인 입력창·추가 버튼 없음",
              page.locator(".tour-add .btn").count() == 1
              and page.inner_text(".tour-add") == "드레스샵 추가"
              and page.locator(".screen .add-shop").count() == 0
              and page.locator('.screen input[type="text"]').count() == 0)
        check("첫 화면: 빈 화면의 샵 추가하기도 화면 바닥(푸터)에 붙음",
              footer_gap(".tour-actions") <= 28, footer_gap(".tour-actions"))

        # 1) 샵 추가하기 → 바텀시트 입력 → 추가
        page.click('.tour-add [data-act="shop-sheet-open"]')
        page.wait_for_selector(".sheet #shop-name-input")
        page.wait_for_timeout(250)
        check("샵 추가: 버튼을 누르면 아래에서 입력 시트가 열림", page.locator(".sheet").count() == 1
              and page.locator("#modal-root .sheet-backdrop").count() == 1
              and page.inner_text(".sheet .sheet-title") == "드레스샵 추가")
        check("샵 추가: 시트가 열리면 이름 입력창에 자동 포커스",
              page.evaluate("() => document.activeElement && document.activeElement.id") == "shop-name-input")
        check("샵 추가: 입력창은 시트 안에만 있고 화면 본문에는 없음",
              page.locator(".sheet #shop-name-input").count() == 1
              and page.locator(".screen #shop-name-input").count() == 0)

        page.click('[data-act="add-shop"]')
        page.wait_for_timeout(200)
        check("샵 추가: 빈 이름이면 추가하지 않고 시트 유지", db().get("tours", []) == []
              and page.locator(".sheet").count() == 1 and "비어 있어요" in page.inner_text("#toast"), db().get("tours"))

        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
        check("샵 추가: ESC로 시트 닫힘", page.locator(".sheet").count() == 0
              and page.locator('[data-act="shop-sheet-open"]').count() == 1)

        page.click('.tour-add [data-act="shop-sheet-open"]')
        page.wait_for_selector(".sheet #shop-name-input")
        page.click("#modal-root .sheet-backdrop", position={"x": 8, "y": 8})
        page.wait_for_timeout(200)
        check("샵 추가: 배경을 누르면 시트 닫힘", page.locator(".sheet").count() == 0)

        # 1) 샵 이름을 넣으면 투어가 열리고 샵 카드까지 — 투어 시작 버튼 없이
        page.click('.tour-add [data-act="shop-sheet-open"]')
        page.wait_for_selector(".sheet #shop-name-input")
        page.fill("#shop-name-input", "메종 레브")
        page.click('[data-act="add-shop"]')
        page.wait_for_timeout(300)
        check("샵 추가: 추가를 누르면 시트가 닫힘", page.locator(".sheet").count() == 0
              and page.locator("#modal-root").inner_text().strip() == "")
        seeded = db()["tours"]
        check("샵 추가: 투어가 자동으로 만들어짐", len(seeded) == 1 and seeded[0]["status"] == "active"
              and len(seeded[0]["shops"]) == 1 and seeded[0]["shops"][0]["name"] == "메종 레브", seeded)
        check("샵 추가: 드레스샵 카드와 '드레스샵 1'", page.locator(".shop-card").count() == 1
              and "드레스샵 1" in page.inner_text(".screen"))
        check("샵 카드: 번호 배지 + 한 줄 메타", page.locator(".shop-card .shop-no").count() == 1
              and page.inner_text(".shop-card .shop-no") == "01"
              and page.inner_text(".shop-card .shop-meta") == "기록 전 · 견적 미기록"
              and page.locator(".shop-card .thumb--empty").count() == 0)
        check("샵 추가: 비교 CTA는 드레스샵 비교 하나", page.locator(".tour-cta .btn").count() == 1
              and "드레스샵 비교" in page.inner_text(".tour-cta")
              and "투어 마치기" not in page.inner_text(".screen"))
        check("샵 추가: 샵이 있을 때도 버튼 하나 — 목록 아래, 드레스샵 비교 위",
              page.locator(".tour-add .btn").count() == 1
              and page.inner_text(".tour-add") == "드레스샵 추가"
              and page.locator(".tour-add").bounding_box()["y"] > page.locator(".shop-list").bounding_box()["y"]
              and page.locator(".tour-add").bounding_box()["y"] < page.locator(".tour-cta").bounding_box()["y"])
        check("첫 화면: 샵이 있어도 하단 버튼이 화면 바닥(푸터)에 붙음",
              page.locator(".tour-actions").count() == 1
              and 0 <= footer_gap(".tour-actions") <= 28
              and page.locator(".tour-actions .tour-add").count() == 1
              and page.locator(".tour-actions .tour-cta").count() == 1, footer_gap(".tour-actions"))
        check("첫 화면: 샵이 있어도 기기 저장 안내 없음", page.locator(".tour-foot").count() == 0
              and "이 기기에만" not in page.inner_text(".screen"))

        page.click('[data-act="go"][data-href="#/compare"]')
        page.wait_for_selector(".cmp-cards")
        page.wait_for_timeout(250)
        one = page.inner_text(".screen")
        check("비교: 한 샵이면 추가 안내", "한 곳뿐" in one and page.locator('button:has-text("샵 추가")').count() == 1)
        page.click('.topbar [data-act="go"]')
        page.wait_for_selector('[data-act="shop-sheet-open"]')

        page.click('[data-act="shop-sheet-open"]')
        page.wait_for_selector(".sheet #shop-name-input")
        page.fill("#shop-name-input", "아틀리에 루나")
        page.press("#shop-name-input", "Enter")
        page.wait_for_timeout(300)
        check("샵 추가: 엔터로 추가되고 시트가 닫힘", page.locator(".sheet").count() == 0)
        check("투어: 샵 2곳 추가", page.locator(".shop-card").count() == 2, page.locator(".shop-card").count())

        # 2) 피팅 — 라인 선택 전
        page.locator(".shop-card").nth(0).click()
        page.wait_for_selector('[data-act="new-dress"]')
        page.click('[data-act="new-dress"]')
        page.wait_for_selector(".stage-empty")
        check("피팅: 라인 선택 전 도안 없음", page.locator("#v050-stage").count() == 0 and page.locator(".stage-empty").count() == 1)
        check("피팅: 빈 도안 안내는 한 줄", page.locator(".stage-empty span").count() == 1
              and "메모만 남겨도" not in page.inner_text(".stage-empty"))
        labels = page.eval_on_selector_all(".line-chip > span:last-child", "els => els.map(e => e.textContent.trim())")
        check("피팅: 라인 칩 6종", labels == ["A라인", "벨라인", "머메이드", "세미머메이드", "슬림", "엠파이어"], labels)
        page.click('[data-act="toggle-draw"]')
        page.wait_for_selector(".tool-chip")
        check("피팅: 도구 칩 7종", page.locator(".tool-chip").count() == 7, page.locator(".tool-chip").count())
        check("피팅: 도구 이름 유지",
              [t.strip() for t in page.eval_on_selector_all(".tool-chip span:last-child", "els => els.map(e => e.textContent)")] ==
              ["레이스", "꽃", "베일", "펜", "비즈", "되돌리기", "지우기"])
        page.click('[data-act="toggle-draw"]')
        page.wait_for_selector('[data-line="aline"]')

        page.click('[data-line="aline"]')
        page.wait_for_selector("#ink")
        page.wait_for_timeout(250)
        check("피팅: A라인 선택 시 도안 표시", page.locator("#v050-stage svg").count() == 1)
        chips = page.eval_on_selector_all(".line-chip svg, .line-chip-img", "els => els.map(e => e.getBoundingClientRect().width)")
        check("피팅: 라인 칩 6종이 크로키 이미지", len(chips) == 6 and all(w > 0 for w in chips), chips)
        svg_paths = page.locator("#v050-stage svg path").count()
        check("피팅: 크로키 스케치가 실제로 그려짐(픽셀)", svg_paths > 10, svg_paths)
        page.click('[data-act="toggle-draw"]')
        page.wait_for_selector(".tool-chip")

        box = page.locator("#ink").bounding_box()

        def P(fx, fy):
            return box["x"] + box["width"] * fx, box["y"] + box["height"] * fy

        shop_a = db()["tours"][0]["shops"][0]["id"]

        x, y = P(0.42, 0.30)
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.up()
        page.wait_for_timeout(120)
        check("그리기: 한 번 탭 = 꽃 1송이(1동작)", draft_actions(shop_a) == 1, draft_actions(shop_a))

        x1, y1 = P(0.44, 0.42)
        x2, y2 = P(0.56, 0.72)
        page.mouse.move(x1, y1)
        page.mouse.down()
        page.mouse.move(x2, y2, steps=24)
        page.mouse.up()
        page.wait_for_timeout(150)
        check("그리기: 드래그 = 한 동작으로 이어짐", draft_actions(shop_a) == 2, draft_actions(shop_a))

        x, y = P(0.60, 0.34)
        page.mouse.move(x, y)
        page.mouse.down()
        page.wait_for_timeout(900)
        page.mouse.up()
        page.wait_for_timeout(120)
        check("그리기: 길게 눌러도 꽃 1송이만", draft_actions(shop_a) == 3, draft_actions(shop_a))
        pts = page.evaluate("""(sid) => {
            const raw = localStorage.getItem('dretour.v1.draft.' + sid);
            const a = JSON.parse(raw).data.actions;
            return a[a.length-1].pts.length;
        }""", shop_a)
        check("그리기: 길게 누른 동작의 좌표 1개", pts == 1, pts)

        page.click('[data-tool="undo"]')
        page.wait_for_timeout(150)
        check("그리기: 되돌리기 = 직전 1동작", draft_actions(shop_a) == 2, draft_actions(shop_a))

        page.click('[data-tool="clear"]')
        page.wait_for_selector(".modal")
        check("그리기: 전부 지우기 전 확인창", "전부 지울까요" in page.inner_text(".modal"))
        page.click('[data-modal="cancel"]')
        page.wait_for_timeout(150)
        check("그리기: 확인 취소 시 기록 유지", draft_actions(shop_a) == 2, draft_actions(shop_a))
        page.click('[data-tool="clear"]')
        page.wait_for_selector(".modal")
        page.click('[data-modal="ok"]')
        page.wait_for_timeout(200)
        check("그리기: 확인 후 전부 지움", draft_actions(shop_a) == 0, draft_actions(shop_a))

        # 다시 그리기 — 스크린샷용
        for fx, fy in ((0.43, 0.28), (0.50, 0.26), (0.57, 0.30)):
            x, y = P(fx, fy)
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.up()
            page.wait_for_timeout(60)
        x1, y1 = P(0.40, 0.46)
        x2, y2 = P(0.60, 0.64)
        page.mouse.move(x1, y1)
        page.mouse.down()
        page.mouse.move(x2, y2, steps=20)
        page.mouse.up()
        page.wait_for_timeout(120)
        page.click('[data-tool="bead"]')
        page.wait_for_timeout(120)
        x1, y1 = P(0.44, 0.335)
        x2, y2 = P(0.56, 0.335)
        page.mouse.move(x1, y1)
        page.mouse.down()
        page.mouse.move(x2, y2, steps=18)
        page.mouse.up()
        page.wait_for_timeout(150)

        svg_before = len(page.inner_html("#v050-stage"))
        # 4) 레이스·베일 토글
        page.click('[data-tool="lace"]')
        page.wait_for_timeout(250)
        check("데코: 레이스 토글 켜짐", page.get_attribute('[data-tool="lace"]', 'aria-pressed') == 'true')
        check("데코: 무대 라벨에 레이스", "레이스" in page.inner_text(".stage-tag"))
        page.click('[data-tool="veil"]')
        page.wait_for_timeout(250)
        check("데코: 베일 토글 켜짐", page.get_attribute('[data-tool="veil"]', 'aria-pressed') == 'true')
        check("데코: 무대 라벨에 베일", "베일" in page.inner_text(".stage-tag"))
        svg_after = len(page.inner_html("#v050-stage"))
        check("데코: 레이스·베일 레이어가 도안 위에 그려짐", svg_after > svg_before, f"{svg_before} → {svg_after}")
        page.click('[data-act="toggle-draw"]')
        page.click('[data-act="v50-tab"][data-tab="etc"]')
        page.wait_for_selector("#memo")

        # 빠른 메모·추가금
        memo1 = "어깨선이 마음에 듦. 허리 밴드가 살짝 답답함."
        page.fill("#memo", memo1)
        page.fill("#extra", "55000")
        page.wait_for_timeout(250)
        d0 = page.evaluate("""(sid) => {
            const raw = localStorage.getItem('dretour.v1.draft.' + sid);
            return JSON.parse(raw).data;
        }""", shop_a)
        check("빠른 입력: 메모·추가금 저장", d0["memo"] == memo1 and d0["extra"] == 55000, (d0["memo"], d0["extra"]))

        # 상세 시트
        page.click(".qb-detail")
        page.wait_for_selector(".sheet")
        check("상세: 시트 열림", page.locator(".sheet").count() == 1)
        check("상세: 뻔한 보조 설명 없음", page.locator(".sheet-hint").count() == 0)
        page.click('[data-act="sheet-opt"][data-key="neckline"][data-value="브이넥"]')
        page.wait_for_timeout(150)
        page.click('[data-act="sheet-opt"][data-key="bolero"][data-value="케이프"]')
        page.wait_for_timeout(150)
        page.click('[data-act="sheet-opt"][data-key="fabric"][data-value="실크"]')
        page.wait_for_timeout(150)
        page.click('[data-act="sheet-opt"][data-key="condition"][data-value="샘플"]')
        page.wait_for_timeout(150)
        page.click('[data-act="sheet-light"][data-value="on"]')
        page.wait_for_timeout(150)
        page.fill("#sheet-hold-reason", "오늘까지 잡아 둠")
        page.wait_for_timeout(200)
        page.click(".sheet-x")
        page.wait_for_timeout(300)
        d1 = page.evaluate("""(sid) => JSON.parse(localStorage.getItem('dretour.v1.draft.' + sid)).data""", shop_a)
        check("상세: 넥라인·볼레로·소재·상태·조명 기록",
              d1["neckline"] == "브이넥" and d1["bolero"] == "케이프" and d1["fabric"] == "실크"
              and d1["condition"] == "샘플" and d1["lighting"] == "on", d1)
        check("상세: 홀딩 사유를 적으면 보관 중", d1["holdReason"] == "오늘까지 잡아 둠" and d1["hold"] is True)

        # 보관·찜
        check("헤더: 보관 배지 유지", "보관 중" in page.inner_text(".hold-pill"))
        page.click(".hold-pill")
        page.wait_for_timeout(200)
        check("헤더: 보관 토글", "보관 중" not in page.inner_text(".hold-pill"))
        page.click(".hold-pill")
        page.wait_for_timeout(200)
        page.click(".heart-btn")
        page.wait_for_timeout(250)
        check("헤더: 찜 토글", page.get_attribute(".heart-btn", "aria-pressed") == "true")

        # 5) 저장 후 다음 드레스로 넘어가기 확인
        page.click('[data-act="save-dress"]')
        page.wait_for_selector(".modal", timeout=3000)
        check("저장 모달: 다음 드레스 질문 표시", "다음 드레스로 넘어갈까요?" in page.inner_text(".modal"), page.inner_text(".modal"))
        page.click('.modal button[data-modal="ok"]')
        page.wait_for_selector(".stage-empty")
        page.wait_for_timeout(250)
        check("다음 드레스: 같은 샵에서 새 벌", "2번 드레스" in page.inner_text(".fit-title"), page.inner_text(".fit-title"))
        memo2 = "없으면 허리가 답답함."
        page.click('[data-act="v50-tab"][data-tab="etc"]')
        page.wait_for_selector("#memo")
        page.fill("#memo", memo2)
        page.wait_for_timeout(200)
        page.click('.fit-top [data-act="go"]')
        page.wait_for_selector(".dress-list")
        page.wait_for_timeout(300)
        check("메모만: 빈 벌이 아닌 기록으로 저장", page.locator(".dress-row").count() == 2, page.locator(".dress-row").count())
        check("샵: 1·2번 순서 표시", "1번 드레스" in page.inner_text(".dress-list") and "2번 드레스" in page.inner_text(".dress-list"))
        check("샵: 옛 표기('드레스 01') 없음", "드레스 0" not in page.inner_text(".screen"))
        check("샵: 보관 중·찜 표시", "보관 중" in page.inner_text(".dress-list"))

        # 6) 두 번째 샵
        page.click(".topbar [data-act='go']")
        page.wait_for_selector(".shop-card")
        page.locator(".shop-card").nth(1).click()
        page.wait_for_selector('[data-act="new-dress"]')
        page.click('[data-act="new-dress"]')
        page.wait_for_selector(".stage-empty")
        page.click('[data-line="bell"]')
        page.wait_for_selector("#ink")
        page.wait_for_timeout(200)
        page.click('[data-act="v50-tab"][data-tab="etc"]')
        page.wait_for_selector("#memo")
        page.fill("#memo", "치마 볼륨이 큼. 키가 작아 보임.")
        page.wait_for_timeout(150)
        page.click(".heart-btn")
        page.wait_for_timeout(200)
        page.click(".qb-detail")
        page.wait_for_selector(".sheet")
        page.click('[data-act="sheet-opt"][data-key="neckline"][data-value="스퀘어넥"]')
        page.wait_for_timeout(150)
        page.click(".sheet-x")
        page.wait_for_timeout(250)
        page.click('.fit-top [data-act="go"]')
        page.wait_for_selector(".dress-list")
        page.wait_for_timeout(300)
        check("아틀리에 루나: 벨라인 드레스 저장", page.locator(".dress-row").count() == 1)

        # 7) 샵 조건 — 혜택 마감 / 영업 종료 분리
        page.click('[data-act="go"][data-href$="/conditions"]')
        page.wait_for_selector("#f-deadline")
        page.fill("#f-base", "2380000")
        page.fill("#f-deadline", "23:15")
        page.fill("#f-close", "18:30")
        page.wait_for_timeout(300)
        check("조건: 혜택 마감과 영업 종료 따로", "23:15" in page.inner_text('[data-cond-preview]') and "18:30" in page.inner_text('[data-cond-preview]'))
        cond_text = page.inner_text(".screen")
        check("조건: 보조 안내문구 삭제", page.locator(".field-hint").count() == 0
              and page.locator(".hint").count() == 0
              and "들은 만큼" not in cond_text and "나중에 적어도" not in cond_text
              and "보장하지 않아요" not in cond_text and "따로 봐요" not in cond_text)

        page.click(".topbar [data-act='go']")
        page.wait_for_selector('[data-act="new-dress"]')
        page.click(".topbar [data-act='go']")
        page.wait_for_selector(".shop-card")
        page.locator(".shop-card").nth(0).click()
        page.wait_for_selector('[data-act="go"][data-href$="/conditions"]')
        page.click('[data-act="go"][data-href$="/conditions"]')
        page.wait_for_selector("#f-deadline")
        page.fill("#f-base", "2450000")
        page.fill("#f-extra", "55000")
        page.fill("#f-deadline", deadline)
        page.fill("#f-close", "19:00")
        page.wait_for_timeout(350)
        check("조건: 남은 시간 표시", "분 남음" in page.inner_text('[data-cond-preview]') or "시간" in page.inner_text('[data-cond-preview]'))

        # 8) 새로고침 후 복원
        page.reload()
        page.wait_for_load_state("networkidle")
        t = [x for x in db()["tours"] if x["status"] == "active"][0]
        shop_a_obj = t["shops"][0]
        d1s = shop_a_obj["dresses"][0]
        d2s = shop_a_obj["dresses"][1]
        check("저장: 드레스 2벌 유지", len(shop_a_obj["dresses"]) == 2)
        check("저장: 라인·레이스·베일 유지", d1s["line"] == "aline" and d1s["lace"] is True and d1s["veil"] is True, (d1s["line"], d1s["lace"], d1s["veil"]))
        check("저장: 상세 기록 유지", d1s["neckline"] == "브이넥" and d1s["bolero"] == "케이프" and d1s["lighting"] == "on")
        check("저장: 찜·보관 유지", d1s["fav"] is True and d1s["hold"] is True)
        check("저장: 메모·추가금 유지", d1s["memo"] == memo1 and d1s["extra"] == 55000)
        check("저장: 2번 드레스는 메모만", d2s["line"] is None and len(d2s["drawing"]["actions"]) == 0 and d2s["memo"] == memo2)

        actions_saved = len(d1s["drawing"]["actions"])
        page.goto(BASE + f'#/fit/{shop_a_obj["id"]}/{d1s["id"]}')
        page.wait_for_selector("#ink")
        page.wait_for_timeout(400)
        check("복원: 같은 샵·같은 벌 열림", "메종 레브" in page.inner_text(".fit-title") and "1번 드레스" in page.inner_text(".fit-title"))
        page.click('[data-act="v50-tab"][data-tab="etc"]')
        page.wait_for_selector("#memo")
        check("복원: 메모 그대로", page.input_value("#memo") == memo1, page.input_value("#memo"))
        page.click('[data-act="toggle-draw"]')
        page.wait_for_selector('[data-tool="lace"]')
        check("복원: 레이스·베일 토글 유지",
              page.get_attribute('[data-tool="lace"]', 'aria-pressed') == 'true' and page.get_attribute('[data-tool="veil"]', 'aria-pressed') == 'true')
        ink_px = page.evaluate("""() => {
            const c = document.querySelector('#ink'); const ctx = c.getContext('2d');
            const d = ctx.getImageData(0,0,c.width,c.height).data; let n=0;
            for (let i=3;i<d.length;i+=4) if (d[i]>0) n++;
            return n;
        }""")
        check("복원: 그린 꽃·비즈가 다시 그려짐", ink_px > 1000, ink_px)
        check("복원: 동작 수 일치", actions_saved >= 5, actions_saved)

        # 스크린샷은 레이스만 — 베일은 켜고 끄는 기능으로 확인했고, 상의 탭이 열린 상태로 남긴다
        page.click('[data-tool="veil"]')
        page.click('[data-act="v50-tab"][data-tab="top"]')
        page.wait_for_timeout(1200)
        page.screenshot(path=OUT_FIT)
        print("saved", OUT_FIT)

        # 9) 비교 — 크로키 이미지 카드 + 1픽 + 요약 저장/복사
        page.goto(BASE + "#/compare")
        page.wait_for_selector(".cmp-cards")
        page.wait_for_timeout(700)
        cmp_text = page.inner_text(".screen")
        check("비교: 두 샵 나란히", page.locator(".cmp-card").count() == 2)
        check("비교: 혜택 체크리스트 블록 없음", "오늘 투어 혜택" not in cmp_text and "업그레이드 20%" not in cmp_text)
        check("비교: 혜택 마감·영업 종료 분리 행", "혜택 마감" in cmp_text and "영업 종료" in cmp_text and "19:00" in cmp_text and "18:30" in cmp_text)
        imgs = page.eval_on_selector_all(".cmp-card .cmp-img",
                                         "els => els.map(e => [e.getAttribute('src'), e.naturalWidth, e.clientHeight])")
        check("비교: 카드마다 크로키 스케치 이미지", len(imgs) == 2 and all(w > 0 and h > 100 for _, w, h in imgs), imgs)
        arts = page.eval_on_selector_all(".cmp-art", "els => els.map(e => { const r = e.getBoundingClientRect(); return Math.round(r.width / r.height * 100) / 100; })")
        check("비교: 3:4 스케치 프레임", all(abs(a - 0.75) < 0.03 for a in arts), arts)
        check("비교: 견적·추가금 표시", "2,450,000원" in cmp_text and "추가금 55,000원" in cmp_text and "2,380,000원" in cmp_text)
        check("비교: 미기록은 '미기록'으로 유지", "추가금 미기록" in cmp_text)
        tags_txt = page.eval_on_selector_all(".cmp-card .cmp-tags", "els => els.map(e => e.textContent.trim())")
        check("비교: 태그는 라인 빼고 1줄 요약", page.locator(".cmp-card .tag").count() >= 2
              and len(tags_txt) == 2
              and all("A라인" not in t and "벨라인" not in t for t in tags_txt)
              and "브이넥" in tags_txt[0] and "스퀘어넥" in tags_txt[1], tags_txt)
        check("비교: 나머지 기록 펼치기", page.locator(".cmp-card details.details").count() >= 1)
        check("비교: 카드마다 1픽 토글", page.locator(".cmp-pick").count() == 2)
        check("비교: 하단 안내문구 삭제", page.locator(".cmp-note").count() == 0
              and "예약 요청을 보내지" not in cmp_text and "요약 카드를 저장해 전화" not in cmp_text
              and "이 기기에만 표시" not in cmp_text
              and page.locator(".screen .dateline").count() == 0 and "곳 비교" not in cmp_text)
        check("비교: 오늘 투어·투어 마치기 라벨 없음", "오늘 투어" not in cmp_text
              and page.locator('[data-act="end-tour"]').count() == 0
              and page.locator(".cmp-more").count() == 0)
        check("비교: 결정 왕관 버튼·보류 버튼 없음",
              page.locator(".decide-main").count() == 0 and page.locator(".decide-hold").count() == 0)

        # 하단 고정 버튼 = 요약 카드 저장 + 내용 복사
        check("비교: 하단 고정 요약 카드 저장 버튼", page.locator(".cmp-actions .cmp-save").count() == 1
              and "요약 카드 저장" in page.inner_text(".cmp-save"))
        check("비교: 보조 내용 복사 버튼", page.locator(".cmp-actions .cmp-copy").count() == 1
              and "내용 복사" in page.inner_text(".cmp-copy"))

        # 1픽 토글 — 한 곳만 남는다
        page.locator(".cmp-pick").nth(1).click()
        page.wait_for_timeout(350)
        t = [x for x in db()["tours"] if x["status"] == "active"][0]
        check("1픽: 두 번째 샵을 1픽으로 저장", t.get("pick") == t["shops"][1]["id"], t.get("pick"))
        check("1픽: 카드에 선택 표시", page.locator(".cmp-card.is-pick").count() == 1
              and page.locator(".cmp-card").nth(1).get_attribute("class").find("is-pick") >= 0)
        check("1픽: 토글 aria-pressed", page.locator(".cmp-pick").nth(1).get_attribute("aria-pressed") == "true"
              and page.locator(".cmp-pick").nth(0).get_attribute("aria-pressed") == "false")
        page.locator(".cmp-pick").nth(0).click()
        page.wait_for_timeout(300)
        t = [x for x in db()["tours"] if x["status"] == "active"][0]
        check("1픽: 다른 샵을 고르면 하나만 남음", t.get("pick") == t["shops"][0]["id"]
              and page.locator(".cmp-card.is-pick").count() == 1, t.get("pick"))
        page.locator(".cmp-pick").nth(0).click()
        page.wait_for_timeout(300)
        t = [x for x in db()["tours"] if x["status"] == "active"][0]
        check("1픽: 다시 누르면 해제", t.get("pick") is None and page.locator(".cmp-card.is-pick").count() == 0)
        page.locator(".cmp-pick").nth(1).click()
        page.wait_for_timeout(300)
        check("1픽: 기록된 1픽 표시", page.locator(".cmp-card.is-pick .cmp-name").count() == 1
              and "아틀리에 루나" in page.inner_text(".cmp-card.is-pick"))
        names = page.eval_on_selector_all(".cmp-card .cmp-name", "els => els.map(e => e.textContent.trim())")
        check("비교: 카드 순서는 투어 순서 유지", names == ["메종 레브", "아틀리에 루나"], names)

        # 스크린샷 — 1픽이 켜진 상태
        page.locator(".cmp-pick").nth(0).click()
        page.wait_for_timeout(2400)
        page.screenshot(path=OUT_CMP)
        print("saved", OUT_CMP)

        # 사용법 도움말
        page.click('[data-act="help"]')
        page.wait_for_selector(".modal")
        check("비교: 도움말은 외부 전송 없음을 밝힘", "보내지 않아요" in page.inner_text(".modal"))
        page.click('[data-modal="cancel"]')
        page.wait_for_timeout(200)

        # 요약 카드 PNG 저장
        with page.expect_download(timeout=15000) as dl:
            page.click('[data-act="save-summary"]')
        download = dl.value
        summary_path = os.path.join(ROOT, "tmp_test_summary.png")
        download.save_as(summary_path)
        expected_name = dt.date.today().strftime("dretour-%Y-%m-%d.png")
        check("요약: PNG 파일로 저장", download.suggested_filename == expected_name
              and os.path.getsize(summary_path) > 20000, (download.suggested_filename, os.path.getsize(summary_path)))
        check("요약: 저장 뒤 토스트", "저장했어요" in page.inner_text("#toast"))

        # 내용 복사 — 클립보드
        page.context.grant_permissions(["clipboard-read", "clipboard-write"])
        page.click('[data-act="copy-summary"]')
        page.wait_for_timeout(500)
        clip = page.evaluate("() => navigator.clipboard.readText()")
        check("복사: 샵 이름·견적·1픽이 글에 담김",
              "메종 레브" in clip and "2,450,000원" in clip and "1픽 ★ 메종 레브" in clip and "추가금 55,000원" in clip,
              clip[:120])
        check("복사: 전화·카톡용 안내 토스트", "복사했어요" in page.inner_text("#toast"))

        # 10) 다시 첫 화면 — 하나로 이어진 드레스샵 목록, 마치기·지난 투어 없음
        page.goto(BASE + "#/tour")
        page.wait_for_selector('[data-act="shop-sheet-open"]')
        page.wait_for_timeout(300)
        last = page.inner_text(".screen")
        check("드레스샵 목록: 두 드레스샵이 그대로 이어짐", page.locator(".shop-card").count() == 2 and "드레스샵 2" in last, last[:120])
        check("드레스샵 목록: 날짜·투어 구분 없음", not any(x in last for x in ("오늘 투어", "지난 투어", "요일", "투어 마치기")), last[:120])
        check("드레스샵 목록: 비교 버튼은 드레스샵 비교 하나", page.locator(".tour-cta .btn").count() == 1
              and page.locator('.tour-cta .btn:has-text("드레스샵 비교")').count() == 1)
        check("드레스샵 목록: 인라인 입력창 없는 드레스샵 추가 버튼", page.locator(".tour-add .btn").count() == 1
              and page.locator(".screen #shop-name-input").count() == 0)
        check("샵 카드: 두 샵 모두 번호 배지", page.eval_on_selector_all(".shop-card .shop-no", "els => els.map(e => e.textContent.trim())") == ["01", "02"])

        # 11) 샵 자동완성 — 내장 목록(shops.js)에서 찾아 추가
        db_len = page.evaluate("() => (window.DRETOUR_SHOPS || []).length")
        db_rows = page.evaluate("""() => (window.DRETOUR_SHOPS || []).map(s => ({n: s.name, a: s.addr, t: s.tel, i: s.ig}))""")
        check("샵 목록: 내장 샵 30곳 이상", db_len >= 30, db_len)
        check("샵 목록: 이름 중복 없음", len({r["n"] for r in db_rows}) == len(db_rows))
        check("샵 목록: 인스타 주소 형식",
              all((r["i"] == "") or r["i"].startswith("https://www.instagram.com/") for r in db_rows),
              [r["i"] for r in db_rows if r["i"] and not r["i"].startswith("https://www.instagram.com/")][:3])
        check("샵 목록: 이름·주소 빠짐 없음", all(r["n"] and r["a"] for r in db_rows))
        with_ig = [r for r in db_rows if r["i"]]
        check("샵 목록: 인스타 계정 보유 25곳 이상", len(with_ig) >= 25, len(with_ig))

        page.click('[data-act="shop-sheet-open"]')
        page.wait_for_selector(".sheet #shop-name-input")
        page.fill("#shop-name-input", "레이나")
        page.wait_for_timeout(220)
        sug = page.eval_on_selector_all(
            ".sug", "els => els.map(e => [e.querySelector('.sug-name').textContent.trim(), e.querySelector('.sug-meta').textContent.trim(), !!e.querySelector('.sug-ig')])")
        names = [s[0] for s in sug]
        check("자동완성: '레이나' 입력에 샵 목록이 뜸", "레이나모라" in names, sug)
        first = [s for s in sug if s[0] == "레이나모라"]
        check("자동완성: 샵명 + 위치 + 인스타 표시", bool(first) and first[0][1].startswith("서울 강남구") and first[0][2] is True, first)
        check("자동완성: 이미 넣은 샵은 추천에서 빠짐", "메종레브" not in names, names)

        page.fill("#shop-name-input", "ㅁㅈ")
        page.wait_for_timeout(200)
        cho = page.eval_on_selector_all(".sug .sug-name", "els => els.map(e => e.textContent.trim())")
        check("자동완성: 초성 'ㅁㅈ'로 찾기", any(n.startswith("메종") for n in cho), cho)

        page.fill("#shop-name-input", "메종 클로이")
        page.wait_for_timeout(200)
        spaced = page.eval_on_selector_all(".sug .sug-name", "els => els.map(e => e.textContent.trim())")
        check("자동완성: 공백을 무시하고 찾기", "메종클로이" in spaced, spaced)

        page.fill("#shop-name-input", "레이나")
        page.wait_for_timeout(200)
        page.click(".sug:has-text('레이나모라')")
        page.wait_for_timeout(200)
        check("자동완성: 추천을 누르면 시트에서 선택 확인됨",
              page.locator(".sheet").count() == 1
              and "레이나모라" in page.inner_text("#shop-add-btn"))
        page.click("#shop-add-btn")
        page.wait_for_timeout(350)
        check("자동완성: 추가 버튼 누르면 시트가 닫힘", page.locator(".sheet").count() == 0)
        t = [x for x in db()["tours"] if x["status"] == "active"][0]
        added = t["shops"][-1]
        check("자동완성: 샵이 이름·위치·인스타와 함께 추가됨",
              added["name"] == "레이나모라"
              and added["addr"].startswith("서울 강남구")
              and added["ig"] == "https://www.instagram.com/reinamora_wedding_dress/", added)
        check("자동완성: 샵 카드 3곳", page.locator(".shop-card").count() == 3, page.locator(".shop-card").count())
        check("저장됨 표시: 첫 화면에 없음", page.locator(".save-ind").count() == 0)

        # 12) 샵 상세 — 위치와 인스타그램 바로가기
        page.locator(".shop-card").nth(2).click()
        page.wait_for_selector(".shop-chip.is-ig")
        page.wait_for_timeout(250)
        link = page.locator(".shop-chip.is-ig")
        check("샵 상세: 위치 표시", page.inner_text(".shop-addr").startswith("서울 강남구"), page.inner_text(".shop-addr"))
        check("샵 상세: 인스타그램 링크", link.count() == 1
              and "인스타그램" in link.inner_text()
              and link.get_attribute("href") == "https://www.instagram.com/reinamora_wedding_dress/"
              and link.get_attribute("target") == "_blank"
              and "noopener" in (link.get_attribute("rel") or ""), link.get_attribute("href"))
        check("저장됨 표시: 샵 상세에 없음", page.locator(".save-ind").count() == 0)

        # 13) 인스타 주소 직접 고치기 (@아이디 → 주소로 보정)
        page.click(".shop-edit")
        page.wait_for_selector("#shop-ig-input")
        check("샵 정보: 수정 시트에 지금 아이디가 들어 있음", page.input_value("#shop-ig-input") == "@reinamora_wedding_dress")
        page.fill("#shop-ig-input", "@my_test_handle")
        page.click('[data-act="shop-info-save"]')
        page.wait_for_timeout(350)
        check("샵 정보: 저장하면 시트가 닫힘", page.locator(".sheet").count() == 0)
        check("샵 정보: @아이디가 인스타 주소로 보정됨",
              page.get_attribute(".shop-chip.is-ig", "href") == "https://www.instagram.com/my_test_handle/"
              and "저장했어요" in page.inner_text("#toast"), page.get_attribute(".shop-chip.is-ig", "href"))
        page.reload()
        page.wait_for_load_state("networkidle")
        page.wait_for_selector(".shop-chip.is-ig")
        check("샵 정보: 새로고침해도 유지", page.get_attribute(".shop-chip.is-ig", "href") == "https://www.instagram.com/my_test_handle/")

        # 14) 목록에 없는 샵은 그대로 직접 추가 + 인스타 없이 시작
        page.goto(BASE + "#/tour")
        page.wait_for_selector('[data-act="shop-sheet-open"]')
        page.click('[data-act="shop-sheet-open"]')
        page.wait_for_selector(".sheet #shop-name-input")
        page.fill("#shop-name-input", "테스트샵")
        page.wait_for_timeout(200)
        check("직접 추가: 목록에 없으면 추천 없음", page.locator(".sug").count() == 0)
        page.press("#shop-name-input", "Enter")
        page.wait_for_timeout(350)
        t = [x for x in db()["tours"] if x["status"] == "active"][0]
        free = t["shops"][-1]
        check("직접 추가: 입력한 이름 그대로 저장", free["name"] == "테스트샵" and free["ig"] == "", free)
        page.locator(".shop-card").nth(3).click()
        page.wait_for_selector(".shop-info")
        check("인스타 없음: 넣기 버튼 노출", page.locator(".shop-chip.is-empty").count() == 1
              and "인스타 추가" in page.inner_text(".shop-chip.is-empty"))
        page.click(".shop-chip.is-empty")
        page.wait_for_selector("#shop-ig-input")
        page.fill("#shop-ig-input", "https://www.instagram.com/test_shop_demo/?hl=ko")
        page.fill("#shop-addr-input", "서울 마포구 테스트로 1")
        page.click('[data-act="shop-info-save"]')
        page.wait_for_timeout(350)
        check("인스타 없음: 주소를 넣으면 보기 링크가 생김",
              page.get_attribute(".shop-chip.is-ig", "href") == "https://www.instagram.com/test_shop_demo/"
              and page.inner_text(".shop-addr") == "서울 마포구 테스트로 1",
              page.get_attribute(".shop-chip.is-ig", "href"))

        # 15) 키보드로도 추천 선택 — ↓ 로 첫 항목을 짚고 Enter 선택 → Enter 추가
        page.goto(BASE + "#/tour")
        page.wait_for_selector('[data-act="shop-sheet-open"]')
        page.click('[data-act="shop-sheet-open"]')
        page.wait_for_selector(".sheet #shop-name-input")
        page.fill("#shop-name-input", "클라라")
        page.wait_for_timeout(220)
        page.press("#shop-name-input", "ArrowDown")
        page.wait_for_timeout(150)
        check("키보드: ↓ 로 첫 추천이 선택됨", page.locator(".sug.is-on").count() == 1
              and "클라라웨딩" in page.inner_text(".sug.is-on"))
        page.press("#shop-name-input", "Enter")
        page.wait_for_timeout(200)
        page.press("#shop-name-input", "Enter")
        page.wait_for_timeout(350)
        t = [x for x in db()["tours"] if x["status"] == "active"][0]
        kb = t["shops"][-1]
        check("키보드: Enter로 추천 샵 추가", kb["name"] == "클라라웨딩"
              and kb["ig"] == "https://www.instagram.com/clarawedding_official/", kb)

        page.screenshot(path=os.path.join(ROOT, "preview-tour.png"))

        # 편집 모드 → 드레스샵 삭제 확인
        before_cnt = page.locator(".shop-card").count()
        page.click('[data-act="toggle-shop-edit"]')
        page.wait_for_selector(".shop-del-btn")
        check("편집 모드: 삭제 버튼 표시", page.locator(".shop-del-btn").count() == before_cnt)
        page.locator(".shop-del-btn").last.click()
        page.wait_for_selector('[data-modal="ok"]')
        page.click('[data-modal="ok"]')
        page.wait_for_timeout(250)
        check("편집 모드: 확인 후 드레스샵 삭제됨", page.locator(".shop-card").count() == before_cnt - 1)
        page.click('[data-act="toggle-shop-edit"]')
        page.wait_for_timeout(150)

        # 로그인 상태에서도 루트(#/) 진입 시 표지가 먼저 표시되는지 확인
        page.evaluate("() => localStorage.setItem('dretour.v1.auth', 'kakao')")
        page.goto(BASE + "#/")
        page.wait_for_selector(".cover-screen")
        check("표지: 로그인 상태에서도 루트 진입 시 표지 표시",
              page.locator(".cover-screen").count() == 1 and page.locator(".btn-cover-enter").count() == 1)
        page.click(".btn-cover-enter")
        page.wait_for_selector(".tour-screen")

        page.click('.tour-auth-btn')
        page.wait_for_selector(".my-screen")
        check("마이페이지: 우상단 MY 버튼으로 진입 및 메뉴 표시",
              page.locator(".my-screen .my-stat").count() == 3 and page.locator('[data-act="auth-kakao"]').count() == 1)
        page.screenshot(path=os.path.join(ROOT, "preview-my.png"))
        page.click('.my-head [data-act="back"]')
        page.wait_for_selector(".tour-screen")

        browser.close()

    errs = [e for e in errors if "service worker" not in e.lower()]
    check("콘솔/JS 오류 없음", not errs, errs[:3])

    failed = [r for r in RESULTS if not r[1]]
    print("\n%d checks, %d failed" % (len(RESULTS), len(failed)))
    if failed:
        for name, _, detail in failed:
            print(" -", name, detail)
        sys.exit(1)


if __name__ == "__main__":
    main()
