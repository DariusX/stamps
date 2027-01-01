"""
Prepare web-ready assets from raw album page scans:
1. Crops every stamp defined in data/catalog.json (applying optional `rotate`)
   and resizes to max 800px on the longest side for fast web loading.
2. Generates web-optimized album page scans (max 1600px on the longest side)
   under images/pages/ and records `web_image` on each page in data/catalog.json.

Raw archival scans in rawimages/ stay untouched and can be gitignored.

Usage:
    python scripts/crop_stamps.py
"""

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "data" / "catalog.json"

MAX_CROP_DIM = 800
MAX_PAGE_DIM = 1600


def main() -> None:
    with CATALOG_PATH.open("r", encoding="utf-8") as f:
        catalog = json.load(f)

    page_cache: dict[str, Image.Image] = {}
    cropped_count = 0
    pages_count = 0

    # 1. Generate web-optimized album pages
    for album in catalog.get("albums", []):
        album_id = album["id"]
        for page in album.get("pages", []):
            src_rel = page["image"]
            src_path = ROOT / src_rel
            if src_rel not in page_cache:
                page_cache[src_rel] = Image.open(src_path)

            web_rel = f"images/pages/{album_id}/{src_path.name}"
            web_path = ROOT / web_rel
            web_path.parent.mkdir(parents=True, exist_ok=True)

            im_copy = page_cache[src_rel].copy()
            im_copy.thumbnail((MAX_PAGE_DIM, MAX_PAGE_DIM), Image.Resampling.LANCZOS)
            im_copy.save(web_path, quality=82, optimize=True)
            page["web_image"] = web_rel
            pages_count += 1

    # 2. Crop & optimize individual stamps
    for stamp in catalog.get("stamps", []):
        src_rel = stamp["source_page"]
        out_rel = stamp["crop_image"]
        bbox = stamp["bbox"]  # [x1, y1, x2, y2]
        rotate_deg = stamp.get("rotate", 0)

        if src_rel not in page_cache:
            page_cache[src_rel] = Image.open(ROOT / src_rel)

        im = page_cache[src_rel]
        w, h = im.size
        x1 = max(0, min(w, int(bbox[0])))
        y1 = max(0, min(h, int(bbox[1])))
        x2 = max(0, min(w, int(bbox[2])))
        y2 = max(0, min(h, int(bbox[3])))

        crop = im.crop((x1, y1, x2, y2))
        if rotate_deg:
            crop = crop.rotate(rotate_deg, expand=True)
        crop.thumbnail((MAX_CROP_DIM, MAX_CROP_DIM), Image.Resampling.LANCZOS)

        out_path = ROOT / out_rel
        out_path.parent.mkdir(parents=True, exist_ok=True)
        crop.save(out_path, quality=85, optimize=True)
        cropped_count += 1

    with CATALOG_PATH.open("w", encoding="utf-8") as f:
        json.dump(catalog, f, indent=2, ensure_ascii=False)

    print(f"Done. Generated {pages_count} web page(s) and {cropped_count} optimized stamp crop(s).")


if __name__ == "__main__":
    main()
