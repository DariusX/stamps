"""
Prepare web-ready stamp crops from raw album page scans:
- Crops every stamp defined in data/catalog.json (applying optional `rotate`
  and automatic fine straightening / deskewing up to +/-12 deg), and resizes
  to max 800px on the longest side for fast web loading.
- Updates `asset_version` in data/catalog.json for browser cache-busting.

Optional per-stamp fields in data/catalog.json:
- `rotate`: coarse rotation in degrees CCW (e.g., 90, 180, 270).
- `deskew`: omit (or `true`) for automatic straightening, `false` to disable,
  or a float (degrees CCW) for a manual fine-rotation override.

Raw archival scans in rawimages/ stay untouched and can be gitignored.

Usage:
    python scripts/crop_stamps.py
"""

import json
import time
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "data" / "catalog.json"

MAX_CROP_DIM = 800
MAX_PAGE_DIM = 1600
MAX_DESKEW_DEG = 12.0


def detect_skew_angle(im: Image.Image, max_angle: float = MAX_DESKEW_DEG) -> float:
    """
    Estimate fine slant angle (degrees CCW to straighten) using high-pass
    projection sharpness of strong frame/perforation edges.
    Returns 0.0 if the stamp is already straight or no clear peak is found.
    """
    g = im.convert("L")
    g.thumbnail((200, 200), Image.Resampling.BILINEAR)
    g = g.filter(ImageFilter.GaussianBlur(radius=0.8))
    arr = np.asarray(g, dtype=np.float32)
    if arr.shape[0] < 16 or arr.shape[1] < 16:
        return 0.0

    gx = arr[1:-1, 2:] - arr[1:-1, :-2]
    gy = arr[2:, 1:-1] - arr[:-2, 1:-1]
    mag = np.hypot(gx, gy)
    thresh = np.percentile(mag, 72)
    edges = np.where(mag > thresh, mag, 0.0)
    mmax = float(edges.max())
    if mmax < 1e-3:
        return 0.0

    e_img = Image.fromarray((edges / mmax * 255.0).astype(np.uint8))

    def score(angle: float) -> float:
        r = np.asarray(
            e_img.rotate(angle, resample=Image.Resampling.BILINEAR, expand=True),
            dtype=np.float64,
        )
        dr = np.diff(r.sum(axis=1))
        dc = np.diff(r.sum(axis=0))
        return float(np.dot(dr, dr) + np.dot(dc, dc))

    angles = np.arange(-max_angle, max_angle + 0.01, 0.5)
    scores = np.array([score(float(a)) for a in angles])
    coarse_best = float(angles[int(np.argmax(scores))])

    fine_angles = np.arange(
        max(-max_angle, coarse_best - 0.8),
        min(max_angle, coarse_best + 0.8) + 0.01,
        0.2,
    )
    fine_scores = np.array([score(float(a)) for a in fine_angles])
    best = float(fine_angles[int(np.argmax(fine_scores))])
    best_sc = float(fine_scores.max())
    zero_sc = score(0.0)

    if abs(best) < 0.6 or best_sc < zero_sc * 1.12:
        return 0.0
    return best


def sample_paper_color(im: Image.Image) -> tuple[int, int, int]:
    """Sample median RGB of the outer 4-pixel border to blend any edge fill."""
    arr = np.asarray(im.convert("RGB"))
    border = np.concatenate(
        [
            arr[:4, :, :].reshape(-1, 3),
            arr[-4:, :, :].reshape(-1, 3),
            arr[:, :4, :].reshape(-1, 3),
            arr[:, -4:, :].reshape(-1, 3),
        ],
        axis=0,
    )
    return tuple(int(v) for v in np.median(border, axis=0))


def crop_and_straighten(
    im: Image.Image,
    bbox: list[int],
    rotate_deg: int = 0,
    deskew_opt: bool | float = True,
) -> tuple[Image.Image, float]:
    w, h = im.size
    x1 = max(0, min(w, int(bbox[0])))
    y1 = max(0, min(h, int(bbox[1])))
    x2 = max(0, min(w, int(bbox[2])))
    y2 = max(0, min(h, int(bbox[3])))
    bw, bh = x2 - x1, y2 - y1

    tight = im.crop((x1, y1, x2, y2))
    if rotate_deg:
        tight = tight.rotate(rotate_deg, expand=True)

    if deskew_opt is False:
        return tight, 0.0
    if isinstance(deskew_opt, (int, float)) and not isinstance(deskew_opt, bool):
        angle = float(deskew_opt)
    else:
        angle = detect_skew_angle(tight)

    if abs(angle) < 0.5:
        return tight, 0.0

    # Pad from the original scan around bbox so fine rotation leaves no dark corners
    pad = int(max(bw, bh) * 0.22)
    px1, py1 = max(0, x1 - pad), max(0, y1 - pad)
    px2, py2 = min(w, x2 + pad), min(h, y2 + pad)
    padded = im.crop((px1, py1, px2, py2))

    cx = (x1 + x2) / 2.0 - px1
    cy = (y1 + y2) / 2.0 - py1

    if rotate_deg:
        pw, ph = padded.size
        padded = padded.rotate(rotate_deg, expand=True)
        if rotate_deg == 90:
            cx, cy = cy, pw - cx
            bw, bh = bh, bw
        elif rotate_deg == 270:
            cx, cy = ph - cy, cx
            bw, bh = bh, bw
        elif rotate_deg == 180:
            cx, cy = pw - cx, ph - cy

    bg = sample_paper_color(tight)
    rot = padded.rotate(
        angle,
        resample=Image.Resampling.BICUBIC,
        center=(cx, cy),
        fillcolor=bg,
    )
    fx1 = max(0, int(round(cx - bw / 2.0)))
    fy1 = max(0, int(round(cy - bh / 2.0)))
    fx2 = min(rot.width, int(round(cx + bw / 2.0)))
    fy2 = min(rot.height, int(round(cy + bh / 2.0)))
    return rot.crop((fx1, fy1, fx2, fy2)), angle


def main() -> None:
    with CATALOG_PATH.open("r", encoding="utf-8") as f:
        catalog = json.load(f)

    page_cache: dict[str, Image.Image] = {}
    cropped_count = 0
    straightened_count = 0

    # Crop, auto-straighten & optimize individual stamps
    for stamp in catalog.get("stamps", []):
        src_rel = stamp["source_page"]
        out_rel = stamp["crop_image"]
        bbox = stamp["bbox"]  # [x1, y1, x2, y2]
        rotate_deg = stamp.get("rotate", 0)
        deskew_opt = stamp.get("deskew", True)

        if src_rel not in page_cache:
            page_cache[src_rel] = Image.open(ROOT / src_rel)

        crop, angle = crop_and_straighten(
            page_cache[src_rel],
            bbox,
            rotate_deg=rotate_deg,
            deskew_opt=deskew_opt,
        )
        if abs(angle) >= 0.5:
            straightened_count += 1

        crop.thumbnail((MAX_CROP_DIM, MAX_CROP_DIM), Image.Resampling.LANCZOS)
        out_path = ROOT / out_rel
        out_path.parent.mkdir(parents=True, exist_ok=True)
        crop.save(out_path, quality=85, optimize=True)
        cropped_count += 1

    catalog["asset_version"] = str(int(time.time()))
    with CATALOG_PATH.open("w", encoding="utf-8") as f:
        json.dump(catalog, f, indent=2, ensure_ascii=False)

    print(
        f"Done. Generated {cropped_count} optimized stamp crop(s) "
        f"({straightened_count} auto-straightened)."
    )


if __name__ == "__main__":
    main()
