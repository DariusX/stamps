# Stamp Collection Catalog — Project & Agent Instructions

This repository is a static, GitHub Pages–hosted philatelic catalog (`index.html`, `styles.css`, `app.js`) backed by a single JSON database (`data/catalog.json`) and web-optimized stamp/page images (`images/`).

---

## Project Layout

```text
stamps/
├── GEMINI.md                  # This file — full context & workflow instructions
├── index.html                 # Static web app (Grid, Table, Detail Modal, Direct Link, Surprise Me!)
├── styles.css                 # Styling
├── app.js                     # Client-side search, filters, shuffle-bag randomizer, Wikipedia linker
├── data/
│   └── catalog.json           # Source of truth: albums, pages, stamps, bboxes, counts, wiki_links
├── scripts/
│   ├── find_new_pages.py      # Finds unindexed scans in rawimages/ and builds coordinate grids
│   ├── merge_stamps.py        # Merges parsed batches into catalog.json with duplicate detection
│   └── crop_stamps.py         # Crops & auto-straightens stamps (<=800px) for web
├── rawimages/<Album>/         # High-res archival scans (GITIGNORED — kept local only)
├── images/<Album>/            # Web-optimized cropped stamp images (committed for GitHub Pages)
├── .gitignore                 # Ignores rawimages/, __pycache__/, OS clutter
└── .nojekyll                  # Disables Jekyll on GitHub Pages
```

---

## Standard Workflow: When the User Says "I've added new files"

Whenever the user says *"I've added new files"* (or similar), execute this exact end-to-end pipeline:

### Step 0 — Ensure Python & Image Dependencies Are Installed
- Verify `python` (Python 3) is available; if missing, help install it (e.g., `winget install Python.Python.3.12` on Windows, `brew install python` on macOS, or the system package manager on Linux).
- Verify `PIL` (`pillow`) and `numpy` are importable; if missing, run `pip install pillow numpy`.
- *(Note: If a new user asks to "clear out the sample stamps" to start fresh, delete the contents of `images/` and reset `data/catalog.json` to `{"collection_title": "My Stamp Collection", "albums": [], "stamps": []}`.)*

### Step 1 — Detect Unindexed Scans & Generate Coordinate Grids
Run:
```bash
python scripts/find_new_pages.py --grids <scratch_dir>/grids
```
- This compares every image recursively under `rawimages/` (including any **new album subfolders** like `rawimages/E-Album/`, `rawimages/Europe/`, etc.) against all `page["image"]` paths already in `data/catalog.json`.
- Each top-level subfolder under `rawimages/` represents an **Album** (its folder name becomes `album` / `album.id`). New folders are automatically registered as new albums by `scripts/merge_stamps.py`, and their cropped assets are saved to `images/<Album>/` and `images/pages/<Album>/`.
- It prints only the **new** scans, their album folder name, exact pixel dimensions (`WxH`), and saves coordinate grid overlays (`thick red` every 500px X, `thin red` every 100px X; `thick blue` every 500px Y, `thin blue` every 100px Y).
- If no new files are found, tell the user and stop.

### Step 2 — Inspect & Parse New Pages
- If there are **1–5 new pages**, inspect the grid images directly (`read_file` at high resolution).
- If there are **more than 5 new pages**, fan out in parallel using subagents (5–6 pages per worker), each writing a batch JSON file (`batch_XX_YY.json`) to a scratch directory.
- **Identification rules:**
  - Identify every intact stamp on each page (skip torn-off fragments or tiny cut-off slivers from adjacent pages).
  - Read pixel bounding boxes `bbox: [x1, y1, x2, y2]` in the **original image's** pixel coordinates with a neat small margin around perforations.
  - If a page is scanned sideways or a stamp is mounted upside-down, set `"rotate"` (`90` for CCW when text reads downward, `270` for CW when text reads upward, `180` if upside-down) so the cropped image displays upright.
  - Include **1 to 2 Wikipedia links** in `wiki_links` for interesting words/phrases in `design` (the `phrase` must appear **verbatim** inside `design`, and the URL must be a real English Wikipedia article).
  - Use unique stamp IDs prefixed by the slugified album name and page number, e.g. `<album-slug>-p001-01` (such as `e-album-p001-01`), and save `crop_image` to `images/<Album>/<id>.jpg`.
  - Set `"count": 1` on each parsed stamp (deduplication happens in Step 3 across the **entire** collection, even across different album folders).

### Step 3 — Merge & Deduplicate (`count` Increment)
Run:
```bash
python scripts/merge_stamps.py <batch1.json> [batch2.json ...]
```
- Registers any new albums and pages into `data/catalog.json`.
- **Duplicate check:** For each incoming stamp, checks if the stamp already exists in `data/catalog.json` (matching on normalized `country` + Scott/SG catalog number + denomination, OR same `country` + `year` + `denomination` + normalized `title`).
  - If a duplicate is found, it **increments `count`** on the existing stamp and records the extra copy's location (`album`, `page`, `album_page_label`, `position`, `source_page`, `bbox`, `condition_notes`) in `additional_copies` so the Album Page view still highlights it.
  - Otherwise, it adds the stamp as a new entry with `"count": 1`.

### Step 4 — Crop Stamps & Compress Web Assets
Run:
```bash
python scripts/crop_stamps.py
```
- Generates cropped, upright, **auto-straightened** (fine deskew up to ±12° with padded source margins so no black corner wedges appear), web-ready stamp images under `images/<Album>/` (max 800px, JPEG quality 85, `optimize=True`) and bumps `asset_version` in `data/catalog.json` for cache-busting. You can optionally set `"deskew": false` or `"deskew": <degrees>` on any individual stamp in `data/catalog.json` to override.
- Leaves `rawimages/` completely untouched locally.

### Step 5 — Verify Everything
- Confirm `data/catalog.json` parses cleanly and every `crop_image` and `web_image` exists on disk.
- Spot-check any new Wikipedia URLs (HTTP HEAD check; fix any 404s so no dead links are published).

### Step 6 — Summarize & Ask About Git Push
- Present a concise summary:
  - New pages added (and which album(s))
  - New unique stamps added
  - Any duplicate stamps detected (with their updated `count`)
  - New total collection count & publishable site size
- **Always ask the user:** *"Would you like me to commit and push these changes to Git so GitHub Pages updates?"*
- Wait for confirmation before running `git add` / `git commit` / `git push`.

---

## `data/catalog.json` Schema Reference

### Batch JSON Format (input to `scripts/merge_stamps.py`)
```json
{
  "pages": [
    {
      "album": "D-Album",
      "page_number": 39,
      "album_page_label": "Page 105 — Switzerland",
      "image": "rawimages/D-Album/page-039.jpg",
      "width": 3000,
      "height": 4000
    }
  ],
  "stamps": [
    {
      "id": "d-album-p039-01",
      "album": "D-Album",
      "page": 39,
      "album_page_label": "Page 105 — Switzerland",
      "position": "Top row, left",
      "country": "Switzerland",
      "modern_country": "Switzerland",
      "year": 1960,
      "issue_date": "1960-05-01",
      "denomination": "10 rappen",
      "denomination_value": 0.10,
      "currency": "Swiss Franc",
      "title": "Stamp Title",
      "series": "Series Name",
      "design": "Historical & visual description containing the wiki_links phrases verbatim.",
      "wiki_links": [
        { "phrase": "exact phrase in design", "url": "https://en.wikipedia.org/wiki/Article" }
      ],
      "colors": ["Green"],
      "condition": "Used",
      "condition_notes": "Clean copy with light circular cancel.",
      "postmark": "Circular postmark",
      "catalog_numbers": { "scott": "123", "sg": "456" },
      "estimated_value_usd": { "min": 0.15, "max": 0.40 },
      "tags": ["Definitive"],
      "verified": true,
      "count": 1,
      "source_page": "rawimages/D-Album/page-039.jpg",
      "crop_image": "images/D-Album/d-album-p039-01.jpg",
      "bbox": [100, 200, 600, 750],
      "rotate": 0
    }
  ]
}
```
*(Optional fields: `rotate` if 0, `additional_copies` added automatically by `merge_stamps.py` when duplicates are found.)*

---

## Web App Features (`index.html`, `styles.css`, `app.js`)
- **Zero-dependency static site:** Preview locally with `python -m http.server 8000` (open `http://localhost:8000`).
- **Views:** Gallery Grid and Compact Table, plus a rich Detail Modal with direct-link icon (`?stamp=<id>` opens in a new tab).
- **Discovery:** Full-text search, Album / Country / Tag filters, sorting, **✦ Surprise Me!** non-repeating shuffle-bag randomizer (toolbar + `R` key in modal), and 1–2 inline Wikipedia links in each stamp's *Design & Historical Notes*.
- **Quantities:** Stamps with `count > 1` display a `×N` badge on cards/table rows, a `Qty: N` chip in the modal, and multiply into the header's total copies & estimated value stats.
