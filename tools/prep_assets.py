#!/usr/bin/env python3
"""드투어 — APK 에셋 정리/추가 라인 배경 제거 및 공통 프레임 정규화.

1) assets_src/dress_*.png (새로 만든 3종)의 배경을 걷어 알파를 만든다.
2) 6종 드레스를 같은 캔버스(1000x1400)에 같은 비율로 맞춘다.
3) 레이스 자수(넥라인 한 덩이 + 밑단 두 덩이)를 라인별 실루엣에 맞춰 얹은
   레이스 오버레이 PNG를 만든다.
4) 베일은 같은 캔버스로 정규화한다.
"""
import json
import os

import cv2
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "apk-assets")
GEN = os.path.join(ROOT, "assets_src")
OUT = os.path.join(ROOT, "assets")
CANVAS = (1000, 1400)          # 공통 프레임
DRESS_H = 0.90                 # 캔버스 높이 대비 드레스 높이
BOTTOM = 0.965                 # 드레스 밑단 위치(캔버스 비율)


def cut_background(path):
    """단색에 가까운 스튜디오 배경을 GrabCut으로 걷어 RGBA를 만든다."""
    bgr = cv2.imread(path, cv2.IMREAD_COLOR)
    h, w = bgr.shape[:2]
    mask = np.zeros((h, w), np.uint8)
    bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    rect = (max(1, int(w * 0.03)), max(1, int(h * 0.02)), int(w * 0.94), int(h * 0.96))
    cv2.grabCut(bgr, mask, rect, bgd, fgd, 6, cv2.GC_INIT_WITH_RECT)
    alpha = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    alpha = cv2.medianBlur(alpha, 5)
    # 가장 큰 덩이만 남긴다(그림자 조각 제거)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(alpha, 8)
    if n > 1:
        idx = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        alpha = np.where(lab == idx, 255, 0).astype(np.uint8)
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    alpha = cv2.GaussianBlur(alpha, (5, 5), 0)
    rgba = cv2.cvtColor(bgr, cv2.COLOR_BGR2BGRA)
    rgba[:, :, 3] = alpha
    return Image.fromarray(cv2.cvtColor(rgba, cv2.COLOR_BGRA2RGBA))


def bbox(im):
    return im.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()


def fit_to_frame(im):
    """드레스 알파 기준으로 공통 캔버스에 앉힌다."""
    cx, cy = CANVAS
    bb = bbox(im)
    if not bb:
        raise RuntimeError("empty alpha")
    crop = im.crop(bb)
    target_h = cy * DRESS_H
    scale = target_h / crop.height
    new_w = max(1, round(crop.width * scale))
    new_h = max(1, round(crop.height * scale))
    crop = crop.resize((new_w, new_h), Image.LANCZOS)
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    x = (cx - new_w) // 2
    y = round(cy * BOTTOM) - new_h
    canvas.alpha_composite(crop, (max(0, x), max(0, y)))
    return canvas


def alpha_profile(im):
    a = np.array(im.getchannel("A")) > 24
    rows = []
    for y in range(a.shape[0]):
        xs = np.where(a[y])[0]
        rows.append((int(xs.min()), int(xs.max())) if len(xs) else None)
    ys = [y for y, r in enumerate(rows) if r]
    top, bottom = ys[0], ys[-1]
    return {"top": top, "bottom": bottom, "rows": rows}


def split_lace(im):
    """레이스 PNG에서 넥라인 덩이와 밑단 덩이를 나눈다."""
    a = np.array(im.getchannel("A"))
    ys = np.where((a > 20).any(axis=1))[0]
    # 빈 가로줄로 끊어진 구간 찾기
    bands, start = [], None
    for y in range(ys[0], ys[-1] + 2):
        filled = y <= ys[-1] and (a[y] > 20).any()
        if filled and start is None:
            start = y
        elif not filled and start is not None:
            if y - start > 12:
                bands.append((start, y))
            start = None
    pieces = []
    for (y0, y1) in bands:
        sub = a[y0:y1]
        xs = np.where(sub.any(axis=0))[0]
        # 가로로도 끊어진 덩이 분리
        groups, s = [], None
        for x in range(xs[0], xs[-1] + 2):
            filled = x <= xs[-1] and sub[:, x].any()
            if filled and s is None:
                s = x
            elif not filled and s is not None:
                if x - s > 8:
                    groups.append((s, x))
                s = None
        for (x0, x1) in groups:
            pieces.append({"box": (x0, y0, x1, y1), "img": im.crop((x0, y0, x1, y1))})
    return pieces


def place(piece, target_w, center_x, bottom_y=None, top_y=None):
    img = piece["img"]
    scale = target_w / img.width
    w = max(1, round(img.width * scale))
    h = max(1, round(img.height * scale))
    img = img.resize((w, h), Image.LANCZOS)
    y = bottom_y - h if bottom_y is not None else top_y
    return img, (round(center_x - w / 2), round(y))


def build_lace(dress, lace_img):
    prof = alpha_profile(dress)
    rows = prof["rows"]
    cx, cy = CANVAS
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    pieces = split_lace(lace_img)
    if not pieces:
        return canvas
    pieces.sort(key=lambda p: p["box"][1])
    top_piece = pieces[0]
    hem_pieces = pieces[1:]
    # 넥라인: 가슴 위쪽(드레스 높이의 12%)에, 그 높이의 드레스 폭의 46%로
    y_anchor = round(prof["top"] + (prof["bottom"] - prof["top"]) * 0.055)
    r = rows[y_anchor] or rows[prof["top"]]
    width_at = r[1] - r[0]
    img, pos = place(top_piece, width_at * 0.52, cx, top_y=y_anchor)
    canvas.alpha_composite(img, pos)
    # 밑단: 바닥에서 위로, 밑단 폭 안쪽에 좌우로
    hem_y = prof["bottom"] - 4
    hem_w = 0
    for y in range(prof["bottom"], prof["bottom"] - 40, -1):
        if rows[y]:
            hem_w = max(hem_w, rows[y][1] - rows[y][0])
    if hem_pieces:
        if len(hem_pieces) == 1:
            img, pos = place(hem_pieces[0], hem_w * 0.55, cx, bottom_y=hem_y)
            canvas.alpha_composite(img, pos)
        else:
            left = min(hem_pieces, key=lambda p: p["box"][0])
            right = max(hem_pieces, key=lambda p: p["box"][2])
            img, pos = place(left, hem_w * 0.38, cx - hem_w * 0.26, bottom_y=hem_y)
            canvas.alpha_composite(img, pos)
            img, pos = place(right, hem_w * 0.38, cx + hem_w * 0.26, bottom_y=hem_y)
            canvas.alpha_composite(img, pos)
    return canvas


def main():
    os.makedirs(OUT, exist_ok=True)

    lines = {
        "aline": os.path.join(SRC, "dress_aline.webp"),
        "bell": os.path.join(SRC, "dress_ball.webp"),
        "mermaid": os.path.join(SRC, "dress_mermaid.webp"),
        "semimermaid": os.path.join(GEN, "dress_semimermaid.png"),
        "slim": os.path.join(GEN, "dress_slim.png"),
        "empire": os.path.join(GEN, "dress_empire.png"),
    }
    laces = {
        "aline": os.path.join(SRC, "lace_aline.png"),
        "bell": os.path.join(SRC, "lace_ball.png"),
        "mermaid": os.path.join(SRC, "lace_mermaid.png"),
        "semimermaid": os.path.join(SRC, "lace_mermaid.png"),
        "slim": os.path.join(SRC, "lace_mermaid.png"),
        "empire": os.path.join(SRC, "lace_aline.png"),
    }

    frames = {}
    for key, path in lines.items():
        im = Image.open(path).convert("RGBA")
        if key in ("semimermaid", "slim", "empire"):
            im = cut_background(path)
            im.save(os.path.join(GEN, key + "_cut.png"))
        frames[key] = fit_to_frame(im)
        frames[key].save(os.path.join(OUT, "dress_%s.webp" % key), "WEBP", quality=88, method=6)
        print("dress", key, frames[key].size)

    for key, path in laces.items():
        lace = Image.open(path).convert("RGBA")
        overlay = build_lace(frames[key], lace)
        overlay.save(os.path.join(OUT, "lace_%s.png" % key), optimize=True)
        print("lace", key)

    veil = Image.open(os.path.join(SRC, "veil.png")).convert("RGBA")
    fit_to_frame(veil).save(os.path.join(OUT, "veil.webp"), "WEBP", quality=88, method=6)
    print("veil")

    flower = Image.open(os.path.join(SRC, "flower.png")).convert("RGBA")
    bb = bbox(flower)
    flower.crop(bb).save(os.path.join(OUT, "flower.png"), optimize=True)
    print("flower", flower.crop(bb).size)

    print("canvas", CANVAS)


if __name__ == "__main__":
    main()
