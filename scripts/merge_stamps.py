"""
Merge one or more parsed batch JSON files into data/catalog.json.

Features:
- Automatically registers new albums and pages.
- Checks each incoming stamp against existing stamps in data/catalog.json:
  If the stamp is already in the collection (same country + matching Scott/SG
  catalog number, OR same country + year + denomination + normalized title),
  increments `count` on the existing stamp and records the extra location in
  `additional_copies` instead of creating a duplicate entry.
- Defaults `count` to 1 for all newly added stamps.
- Validates that `wiki_links` phrases appear verbatim in `design` (max 2 links).

Usage:
    python scripts/merge_stamps.py batch_01.json [batch_02.json ...]
"""

import datetime
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "data" / "catalog.json"

GENERIC_CATALOG_VALS = {"", "bob precancel", "unlisted", "unknown", "n/a", "none"}


def norm(s: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def clean_cat_num(val: str | None) -> str:
    v = (val or "").strip().lower()
    return "" if v in GENERIC_CATALOG_VALS else v


def find_duplicate(existing_stamps: list[dict], incoming: dict) -> dict | None:
    inc_country = norm(incoming.get("country"))
    inc_scott = clean_cat_num(incoming.get("catalog_numbers", {}).get("scott"))
    inc_sg = clean_cat_num(incoming.get("catalog_numbers", {}).get("sg"))
    inc_year = incoming.get("year")
    inc_denom = norm(incoming.get("denomination"))
    inc_title = norm(incoming.get("title"))

    for ex in existing_stamps:
        if norm(ex.get("country")) != inc_country:
            continue

        ex_scott = clean_cat_num(ex.get("catalog_numbers", {}).get("scott"))
        ex_sg = clean_cat_num(ex.get("catalog_numbers", {}).get("sg"))

        # 1. Exact catalog number match within same country + same denomination
        if inc_scott and ex_scott and inc_scott == ex_scott and inc_denom == norm(ex.get("denomination")):
            return ex
        if inc_sg and ex_sg and inc_sg == ex_sg and inc_denom == norm(ex.get("denomination")):
            return ex

        # 2. Same country + year + denomination + title
        if (
            inc_year
            and ex.get("year") == inc_year
            and inc_denom
            and inc_denom == norm(ex.get("denomination"))
            and inc_title
            and inc_title == norm(ex.get("title"))
        ):
            return ex

    return None


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python scripts/merge_stamps.py <batch1.json> [batch2.json ...]")
        sys.exit(1)

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    albums_by_id = {a["id"]: a for a in catalog.get("albums", [])}
    stamps = catalog.get("stamps", [])
    seen_ids = {s["id"] for s in stamps}

    added_stamps = 0
    incremented_dups = 0
    added_pages = 0

    for arg in sys.argv[1:]:
        batch = json.loads(Path(arg).read_text(encoding="utf-8"))

        # Register pages (and create album if new)
        for p in batch.get("pages", []):
            album_id = p.get("album") or Path(p["image"]).parent.name
            if album_id not in albums_by_id:
                new_album = {
                    "id": album_id,
                    "name": album_id,
                    "description": f"Stamp album {album_id}",
                    "pages": [],
                }
                catalog["albums"].append(new_album)
                albums_by_id[album_id] = new_album

            album = albums_by_id[album_id]
            existing_imgs = {ep["image"] for ep in album["pages"]}
            if p["image"] not in existing_imgs:
                page_entry = {k: v for k, v in p.items() if k != "album"}
                album["pages"].append(page_entry)
                added_pages += 1

        # Merge stamps with duplicate detection
        for s in batch.get("stamps", []):
            dup = find_duplicate(stamps, s)
            if dup is not None:
                dup["count"] = dup.get("count", 1) + 1
                copies = dup.setdefault("additional_copies", [])
                copy_rec = {
                    "album": s.get("album"),
                    "page": s.get("page"),
                    "album_page_label": s.get("album_page_label"),
                    "position": s.get("position"),
                    "source_page": s.get("source_page"),
                    "bbox": s.get("bbox"),
                    "condition_notes": s.get("condition_notes"),
                }
                if copy_rec not in copies:
                    copies.append(copy_rec)
                incremented_dups += 1
                print(
                    f"DUPLICATE: '{s.get('title')}' ({s.get('country')}, {s.get('year')}) "
                    f"matched {dup['id']} -> count={dup['count']}"
                )
                continue

            sid = s["id"]
            if sid in seen_ids:
                raise ValueError(f"Duplicate stamp id: {sid}")
            seen_ids.add(sid)

            s["count"] = s.get("count", 1)
            wl = s.get("wiki_links", [])
            valid_wl = [
                l for l in wl
                if l.get("phrase") and l.get("url") and l["phrase"].lower() in s.get("design", "").lower()
            ]
            s["wiki_links"] = valid_wl[:2]
            stamps.append(s)
            added_stamps += 1

    # Sort pages inside each album by page_number
    for album in catalog["albums"]:
        album["pages"].sort(key=lambda p: p.get("page_number", 0))

    catalog["stamps"] = stamps
    catalog["updated_at"] = datetime.date.today().isoformat()

    CATALOG_PATH.write_text(json.dumps(catalog, indent=2, ensure_ascii=False), encoding="utf-8")
    total_copies = sum(s.get("count", 1) for s in stamps)
    print(
        f"Merge complete: +{added_pages} page(s), +{added_stamps} new stamp(s), "
        f"{incremented_dups} duplicate(s) incremented. "
        f"Catalog total: {len(stamps)} unique stamps ({total_copies} total copies)."
    )


if __name__ == "__main__":
    main()
