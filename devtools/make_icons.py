"""앱 아이콘 만들기 — 민트 바탕 + 가운데 아일랜드 알약(그림 칸 · 점 · 시간 줄).
python devtools/make_icons.py  →  icons/icon-192.png · icon-512.png · apple-touch-icon.png
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
MINT, INK, PEACH, WHITE = (125, 224, 217), (27, 27, 29), (246, 217, 203), (255, 255, 255)


def icon(size):
    s = 4                                     # 크게 그린 뒤 줄여 테두리를 매끄럽게
    W = size * s
    im = Image.new("RGB", (W, W), MINT)
    d = ImageDraw.Draw(im)
    pw, ph = int(W * 0.66), int(W * 0.25)     # 알약 — 가운데 80% 안(마스커블 안전 영역)
    x0, y0 = (W - pw) // 2, (W - ph) // 2
    d.rounded_rectangle([x0, y0, x0 + pw, y0 + ph], radius=ph // 2, fill=INK)
    pad = int(ph * 0.18)
    a = ph - pad * 2                          # 그림 칸
    d.rounded_rectangle([x0 + pad, y0 + pad, x0 + pad + a, y0 + pad + a], radius=int(a * 0.3), fill=PEACH)
    r = int(ph * 0.09)                        # 재는 중 점
    cx, cy = x0 + pad + a + int(ph * 0.32), y0 + ph // 2
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=MINT)
    lx0, lx1, lh = cx + int(ph * 0.28), x0 + pw - int(ph * 0.42), int(ph * 0.14)   # 시간 글자 자리
    d.rounded_rectangle([lx0, cy - lh // 2, lx1, cy + lh // 2], radius=lh // 2, fill=WHITE)
    return im.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    icon(192).save(OUT / "icon-192.png")
    icon(512).save(OUT / "icon-512.png")
    icon(180).save(OUT / "apple-touch-icon.png")
    print("만듦:", ", ".join(p.name for p in sorted(OUT.glob("*.png"))))
