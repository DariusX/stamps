"""
Find album page scans under rawimages/ that have not yet been indexed in
data/catalog.json, print their dimensions, and optionally generate coordinate
grid overlays for bounding-box extraction.

Usage:
    python scripts/find_new_pages.py
    python scripts/find_new_pages.py --grids path/to/output_dir
"""

import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "data" / "catalog.json"
RAW_DIR = ROOT / "rawimages"
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def generate_grid(src: Path, dst: Path) -> tuple[int, int]:
    im = Image.open(src)
    w, h = im.size
    g = im.copy()
    draw = ImageDraw.Draw(g)
    for x in range(0, w, 100):
        col = (255, 0, 0) if x % 500 == 0 else (255, 110, 110)
        draw.line([(x, 0), (x, h)], fill=col, width=4 if x % 500 == 0 else 2)
    for y in range(0, h, 100):
        col = (0, 0, 255) if y % 500 == 0 else (110, 110, 255)
        draw.line([(0, y), (w, y)], fill=col, width=4 if y % 500 == 0 else 2)
    g.thumbnail((1200, 1600))
    dst.parent.mkdir(parents=True, exist_ok=True)
    g.save(dst, quality=84)
    return w, h


def main() -> None:
    parser = argparse.ArgumentParser(description="Find unindexed rawimages pages.")
    parser.add_argument("--grids", type=Path, default=None, help="Directory to save coordinate grid overlays.")
    args = parser.parse_args()

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    known = {p["image"] for a in catalog.get("albums", []) for p in a.get("pages", [])}

    all_imgs = sorted(
        p for p in RAW_DIR.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_EXTS
    )
    new_imgs = [p for p in all_imgs if p.relative_to(ROOT).as_posix() not in known]

    print(f"Total scans: {len(all_imgs)} | Already indexed: {len(known)} | New: {len(new_imgs)}")
    for p in new_imgs:
        rel = p.relative_to(ROOT).as_posix()
        rel_raw = p.relative_to(RAW_DIR)
        album = rel_raw.parts[0] if len(rel_raw.parts) > 1 else "Unsorted"
        if args.grids:
            safe_name = f"grid_{album}_{p.name}"
            dst = args.grids / safe_name
            w, h = generate_grid(p, dst)
            print(f"  NEW | album={album} | {rel} | {w}x{h} | grid={dst}")
        else:
            with Image.open(p) as im:
                w, h = im.size
            print(f"  NEW | album={album} | {rel} | {w}x{h}")


if __name__ == "__main__":
    main()
