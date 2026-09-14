"""Draw public/og.png (1200x630): Jakarta stripes from the pipeline output plus the title.

    python scripts/make_og.py
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]

# ColorBrewer RdBu, 11 classes, blue end first
RDBU = ["#053061", "#2166ac", "#4393c3", "#92c5de", "#d1e5f0", "#f7f7f7", "#fddbc7", "#f4a582", "#d6604d", "#b2182b", "#67001f"]


def hex_rgb(h: str) -> tuple[int, int, int]:
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))  # type: ignore[return-value]


def color(anom: float, limit: float) -> tuple[int, int, int]:
    t = max(-1.0, min(1.0, anom / limit))
    x = (t + 1) / 2 * (len(RDBU) - 1)
    i = min(int(x), len(RDBU) - 2)
    f = x - i
    a, b = hex_rgb(RDBU[i]), hex_rgb(RDBU[i + 1])
    return tuple(round(a[k] + (b[k] - a[k]) * f) for k in range(3))  # type: ignore[return-value]


def font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for name in ("segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf", "Helvetica.ttc"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def main() -> None:
    meta = json.loads((ROOT / "public/data/cities.json").read_text(encoding="utf-8"))["meta"]
    s = json.loads((ROOT / "public/data/series/jakarta.json").read_text(encoding="utf-8"))
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), "#0a0a0a")
    d = ImageDraw.Draw(img)
    top, bottom = 330, 630
    n = len(s["anomaly_tmax"])
    for i, a in enumerate(s["anomaly_tmax"]):
        x0 = round(i * W / n)
        x1 = round((i + 1) * W / n)
        d.rectangle([x0, top, x1, bottom], fill=color(a, meta["stripes_limit"]))
    d.text((64, 70), "Gerah", font=font(34), fill="#f6f3ee")
    d.text((64, 130), f"Sejak {s['years'][0]}, kotamu udah", font=font(64), fill="#ffffff")
    d.text((64, 210), "makin panas berapa?", font=font(64), fill="#ffffff")
    d.text((W - 64, 88), f"38 ibu kota provinsi, {s['years'][0]}-{s['years'][-1]}", font=font(24), fill="#b8b8bd", anchor="ra")
    out = ROOT / "public" / "og.png"
    img.save(out, optimize=True)
    print(f"wrote {out} ({out.stat().st_size / 1e3:.0f} KB)")


if __name__ == "__main__":
    main()
