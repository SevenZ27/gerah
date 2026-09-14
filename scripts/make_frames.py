"""Cut media-src/gerah.mp4 into the scroll image sequence.

    python scripts/make_frames.py                 # 96 frames (default)
    python scripts/make_frames.py --frames 120
    python scripts/make_frames.py --input other.mp4

Writes public/media/frames/{desktop,mobile}/0001.webp ..., three stills for
reduced motion in public/media/stills/, and public/media/manifest.json.
Uses the ffmpeg binary that ships with imageio-ffmpeg, so nothing else to install.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import imageio_ffmpeg
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public" / "media"
SIZES = {"desktop": 1600, "mobile": 900}


def duration_seconds(ffmpeg: str, video: Path) -> float:
    # ffmpeg -i prints the duration on stderr and exits with an error, that is expected
    out = subprocess.run([ffmpeg, "-hide_banner", "-i", str(video)], capture_output=True, text=True).stderr
    m = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", out)
    if not m:
        raise SystemExit(f"could not read duration of {video}")
    h, mnt, s = m.groups()
    return int(h) * 3600 + int(mnt) * 60 + float(s)


def extract(ffmpeg: str, video: Path, n: int, tmp: Path) -> list[Path]:
    dur = duration_seconds(ffmpeg, video)
    fps = n / dur
    cmd = [ffmpeg, "-hide_banner", "-loglevel", "error", "-i", str(video),
           "-vf", f"fps={fps:.6f}", "-q:v", "2", "-frames:v", str(n), str(tmp / "%04d.png")]
    subprocess.run(cmd, check=True)
    frames = sorted(tmp.glob("*.png"))
    if len(frames) < n:
        # rounding on short clips can drop the last frame, repeat it rather than fail
        while len(frames) < n:
            extra = tmp / f"{len(frames) + 1:04d}.png"
            shutil.copy(frames[-1], extra)
            frames.append(extra)
    print(f"video {dur:.2f}s, sampled at {fps:.3f} fps -> {len(frames)} frames")
    return frames[:n]


def save_webp(src: Path, dest: Path, width: int, quality: int) -> int:
    with Image.open(src) as im:
        im = im.convert("RGB")
        h = round(im.height * width / im.width)
        im = im.resize((width, h), Image.LANCZOS)
        dest.parent.mkdir(parents=True, exist_ok=True)
        im.save(dest, "WEBP", quality=quality, method=6)
    return dest.stat().st_size


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default=str(ROOT / "media-src" / "gerah.mp4"))
    ap.add_argument("--frames", type=int, default=96)
    ap.add_argument("--quality", type=int, default=72)
    args = ap.parse_args()

    video = Path(args.input)
    if not video.exists():
        sys.exit(f"missing {video}. Put the generated clip there first.")
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()

    for name in SIZES:
        shutil.rmtree(MEDIA / "frames" / name, ignore_errors=True)
    shutil.rmtree(MEDIA / "stills", ignore_errors=True)

    totals = {name: 0 for name in SIZES}
    with tempfile.TemporaryDirectory() as t:
        frames = extract(ffmpeg, video, args.frames, Path(t))
        for i, f in enumerate(frames, 1):
            for name, width in SIZES.items():
                totals[name] += save_webp(f, MEDIA / "frames" / name / f"{i:04d}.webp", width, args.quality)
        stills = {"start": frames[0], "middle": frames[len(frames) // 2], "end": frames[-1]}
        still_bytes = sum(save_webp(f, MEDIA / "stills" / f"{k}.webp", SIZES["desktop"], 80) for k, f in stills.items())

    (MEDIA / "manifest.json").write_text(json.dumps({"frames": args.frames, "ready": True}) + "\n", encoding="utf-8")
    for name, b in totals.items():
        print(f"{name:<8} {args.frames} frames, {b / 1e6:.2f} MB")
    print(f"stills   3 files, {still_bytes / 1e6:.2f} MB")
    print(f"total    {(sum(totals.values()) + still_bytes) / 1e6:.2f} MB")
    print("manifest.json set to ready: true")


if __name__ == "__main__":
    main()
