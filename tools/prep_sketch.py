#!/usr/bin/env python3
"""드투어 크로키 스케치 6종 정규화.

downloads/dretour-sketch-*.png (1024x1536, 아이보리 종이 위 세피아 연필 스케치)를
  1) 종이 배경을 알파로 날리고(선·음영만 남김),
  2) 800x1100 동일 프레임에 드레스 높이 900px·어깨선 y=100으로 맞춰
  3) dretour/assets/sketch_<line>.png 로 저장한다. (96색 팔레트로 가볍게)
  4) assets/sketch_meta.json 에 밑단 윤곽(레이스 트리밍용)을 남긴다.
  5) assets/chip_<line>.png — 라인 칩용 작은 도안(드레스만 크롭).
"""
import json
import os
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
DL = os.path.join(os.path.dirname(ROOT), "downloads")
OUT = os.path.join(ROOT, "assets")

LINES = {
    "aline": "dretour-sketch-aline-sample.png",
    "bell": "dretour-sketch-bell.png",
    "mermaid": "dretour-sketch-mermaid-sample.png",
    "semimermaid": "dretour-sketch-semimermaid.png",
    "slim": "dretour-sketch-slim.png",
    "empire": "dretour-sketch-empire.png",
}

W, H = 800, 1100
DRESS_H = 900
MAX_W = 750
TOP_Y = 100


def background(arr):
    """가장자리에서 종이색을 잰다."""
    edge = np.concatenate([
        arr[:20].reshape(-1, 3), arr[-20:].reshape(-1, 3),
        arr[:, :20].reshape(-1, 3), arr[:, -20:].reshape(-1, 3),
    ])
    return np.median(edge, axis=0)


def sketch_alpha(rgb):
    """종이 밝기 대비 어두운 정도 → 알파. 종이(밝음)는 투명, 선은 진하게."""
    bg = background(rgb)
    ratio = np.clip(rgb / np.maximum(bg, 1), 0, 1)          # 채널별 종이 대비
    darkness = 1.0 - ratio.min(axis=2)                       # 0(종이) ~ 1(검정)
    alpha = np.clip((darkness - 0.028) * 14.0, 0, 1)
    alpha[alpha < 0.05] = 0                                   # 종이 결·미세 노이즈 제거
    return alpha, bg


def content_bbox(alpha):
    ys, xs = np.where(alpha > 0.10)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def main():
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for line, fn in LINES.items():
        im = Image.open(os.path.join(DL, fn)).convert("RGB")
        rgb = np.asarray(im).astype(np.float32)
        alpha, _ = sketch_alpha(rgb)
        x0, y0, x1, y1 = content_bbox(alpha)
        bw, bh = x1 - x0, y1 - y0
        scale = min(DRESS_H / bh, MAX_W / bw)

        # 잘라내고 확대 (LANCZOS 로 선을 부드럽게)
        crop = im.crop((x0, y0, x1, y1))
        nw, nh = max(1, round(bw * scale)), max(1, round(bh * scale))
        crop = crop.resize((nw, nh), Image.LANCZOS)

        # 알파도 같은 비율로 — 크롭 영역만 남긴 알파를 다시 계산
        small = np.asarray(crop).astype(np.float32)
        a, bg = sketch_alpha(small)
        # 알파로 날린 만큼 색을 되돌려(un-premultiply) 원래 농도를 살린다
        safe = np.maximum(a, 1e-6)[..., None]
        color = np.clip((small - bg * (1 - a[..., None])) / safe, 0, 255)
        # 색을 빼고 뉴트럴 흑연 톤으로 (베이지/세피아 제거)
        lum = color[..., 0] * 0.299 + color[..., 1] * 0.587 + color[..., 2] * 0.114
        color = np.stack([lum, lum, lum], axis=2)

        out = np.zeros((H, W, 4), dtype=np.uint8)
        ox = (W - nw) // 2
        oy = TOP_Y
        region = out[oy:oy + nh, ox:ox + nw]
        region[..., 0] = color[..., 0].round().astype(np.uint8)
        region[..., 1] = color[..., 1].round().astype(np.uint8)
        region[..., 2] = color[..., 2].round().astype(np.uint8)
        region[..., 3] = (a * 255).round().astype(np.uint8)

        sheet = Image.fromarray(out, "RGBA")
        sheet.quantize(colors=96, method=Image.FASTOCTREE).save(
            os.path.join(OUT, "sketch_%s.png" % line), optimize=True)

        # 비교 카드용 — 드레스만 크롭해 세로 600px
        pad_x = max(6, int(nw * 0.03))
        pad_y = max(6, int(nh * 0.03))
        card = sheet.crop((max(0, ox - pad_x), max(0, oy - pad_y),
                           min(W, ox + nw + pad_x), min(H, oy + nh + pad_y)))
        cw600 = round(card.width * 600 / card.height)
        card.resize((cw600, 600), Image.LANCZOS).quantize(colors=96, method=Image.FASTOCTREE).save(
            os.path.join(OUT, "card_%s.png" % line), optimize=True)

        # 라인 칩 — 작은 크기에서도 보이도록 선을 굵히고 회색 한 톤으로
        dress = sheet.crop((ox, oy, ox + nw, oy + nh))
        ch = 72
        cw = max(1, round(nw * ch / nh))
        big = dress.split()[3].resize((cw * 3, ch * 3), Image.LANCZOS)
        big = big.filter(ImageFilter.MaxFilter(7)).point(lambda v: min(255, int(v * 1.4)))
        mask = big.resize((cw, ch), Image.LANCZOS)
        chip = Image.new("RGBA", (cw, ch), (104, 104, 108, 255))
        chip.putalpha(mask)
        chip.quantize(colors=64, method=Image.FASTOCTREE).save(
            os.path.join(OUT, "chip_%s.png" % line), optimize=True)

        # 밑단 윤곽: 각 열의 가장 아래 불투명 픽셀
        am = out[..., 3] > 55
        hem = []
        for x in range(W):
            col = np.where(am[:, x])[0]
            if len(col):
                hem.append((x, int(col.max())))
        # 넥라인 윤곽: 드레스 가운데 좁은 구간의 가장 위 불투명 픽셀
        neck = []
        cx0 = ox + nw * 0.30
        cx1 = ox + nw * 0.70
        top_lim = oy + nh * 0.30
        for x in range(int(cx0), int(cx1)):
            col = np.where(am[:int(top_lim), x])[0]
            if len(col):
                neck.append((x, int(col.min())))
        # 어깨선만 남긴다 — 옆선까지 따라 내려가면 스캘럽이 세로로 붙는다
        neck = [p for p in neck if p[1] <= oy + nh * 0.16]
        # 12px 간격으로 줄이고, 좌우 끝 3%는 그림자라 버린다
        if hem:
            xs = [p[0] for p in hem]
            lo, hi = min(xs), max(xs)
            keep = [p for p in hem if lo + (hi - lo) * 0.03 <= p[0] <= hi - (hi - lo) * 0.03]
            step = max(1, len(keep) // 64)
            poly = [[round(p[0] / W, 4), round(p[1] / H, 4)] for p in keep[::step]]
            last = [round(keep[-1][0] / W, 4), round(keep[-1][1] / H, 4)]
            if poly[-1] != last:
                poly.append(last)
        else:
            poly = []
        meta[line] = {
            "hem": poly,
            "neck": None,
            "box": [round(ox / W, 4), round(oy / H, 4), round(nw / W, 4), round(nh / H, 4)],
        }
        if neck:
            step = max(1, len(neck) // 40)
            nk = neck[::step]
            if nk[-1] != neck[-1]:
                nk.append(neck[-1])
            meta[line]["neck"] = [[round(p[0] / W, 4), round(p[1] / H, 4)] for p in nk]
        print(line, "crop", (bw, bh), "scale", round(scale, 3), "->", (nw, nh), "hem pts", len(poly))

    # 베일도 무채색으로 — 종이 위 베이지 튈을 흑연 톤으로
    veil = Image.open(os.path.join(ROOT, "apk-assets", "veil.png")).convert("RGBA")
    va = np.asarray(veil).astype(np.float32)
    vg = va[..., 0] * 0.299 + va[..., 1] * 0.587 + va[..., 2] * 0.114
    vg = np.clip((vg - 150) * 1.35 + 150, 0, 255)
    veil_out = np.dstack([vg, vg, vg, va[..., 3]]).astype(np.uint8)
    Image.fromarray(veil_out, "RGBA").quantize(colors=64, method=Image.FASTOCTREE).save(
        os.path.join(OUT, "veil_neutral.png"), optimize=True)

    with open(os.path.join(OUT, "sketch_meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False)


if __name__ == "__main__":
    main()
