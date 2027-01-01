# Stamp Collection Catalog

Turn photos of your physical stamp albums into a fast, searchable, free website you can browse and share with anyone.

### Live Demo
**[Browse my stamp collection here → https://dariusx.github.io/stamps/](https://dariusx.github.io/stamps/)**

Features included out of the box:
- **Gallery Grid & Compact Table views** with cropped, auto-straightened stamp images
- **Instant search & filters** by album, country, tag, year, catalog number, or value
- **Wikipedia links** inside each stamp's historical notes for curious readers
- **✦ Surprise Me!** non-repeating random stamp explorer
- **Direct shareable links** for every individual stamp (`?stamp=...`)
- **Duplicate tracking** (`count` badge whenever you have multiple copies of a stamp)
- **Zero servers or hosting fees** — runs 100% free on GitHub Pages

---

## Step 1: Get Your Own Copy

Click the **Fork** button at the top-right of this GitHub page (this creates your own copy under your GitHub account), then download/clone it to your computer.

Now choose whichever workflow below fits you best!

---

## Option A: If You Already Use an AI Agent *(Easiest — No Coding Needed)*

This repository includes agent instruction files (`GEMINI.md`, `AGENTS.md`, and `CLAUDE.md`) that teach AI agents—such as Google Antigravity, Gemini CLI, OpenAI Codex, or Claude Code—the entire workflow automatically, including installing any helper tools they need.

1. **Take photos of your album pages** — a phone camera works great!
2. **Create a folder for your album inside `rawimages/`** (for example, `rawimages/My-First-Album/` or `rawimages/Europe/`) and drop your photos inside.
   - *Don't worry about large photo sizes:* the `rawimages/` folder stays on your computer and is automatically ignored by GitHub.
3. **Open this project folder in your AI agent.**
   - *(First time only)* Tell the agent: **"Clear out the sample stamps so I can start fresh with my own collection."**
4. **Add your stamps** by simply typing:
   > **"I've added new files"**
5. **Let the agent do the rest.** It will automatically:
   - Set up any needed Python image tools if they aren't installed yet
   - Detect only the new photos you haven't cataloged yet
   - Identify every stamp (country, year, title, series, catalog numbers, estimated value, and 1–2 Wikipedia links)
   - Check if you already own a stamp and increment its `count` instead of creating a duplicate
   - Crop, automatically straighten, and compress each stamp into `images/`
   - Ask if you'd like to save and publish the updates to GitHub

Whenever you photograph more pages later, just drop them into `rawimages/` and say **"I've added new files"** again!

---

## Option B: If You Don't Use an AI Agent *(Manual Setup)*

You can still use the exact same website and cropping tools by hand:

1. **Install Python & image helpers (one-time setup):**
   Install [Python](https://www.python.org/downloads/), then run:
   ```bash
   pip install pillow numpy
   ```
2. **Clear out the sample collection:**
   Delete the sample stamp images inside `images/` and replace `data/catalog.json` with this empty starter template:
   ```json
   {
     "collection_title": "My Stamp Collection",
     "albums": [],
     "stamps": []
   }
   ```
3. **Add your album photos** into a folder under `rawimages/` (for example, `rawimages/Album-1/page-001.jpg`).
4. **Add your stamps to `data/catalog.json`.** For each stamp, add an entry inside `"stamps": [...]` with its details and its pixel bounding box (`bbox: [left, top, right, bottom]`) on the album photo:
   ```json
   {
     "id": "album-1-p001-01",
     "album": "Album-1",
     "page": 1,
     "album_page_label": "Page 1",
     "position": "Top left",
     "country": "Canada",
     "modern_country": "Canada",
     "year": 1967,
     "issue_date": "1967-02-08",
     "denomination": "5 cents",
     "denomination_value": 0.05,
     "currency": "Canadian Dollar",
     "title": "Queen Elizabeth II (Centennial)",
     "series": "1967 Centennial Definitives",
     "design": "Blue portrait of Queen Elizabeth II issued for the Canadian Centennial.",
     "wiki_links": [
       { "phrase": "Canadian Centennial", "url": "https://en.wikipedia.org/wiki/Canadian_Centennial" }
     ],
     "colors": ["Blue"],
     "condition": "Used",
     "condition_notes": "Clean copy with light cancel.",
     "postmark": "Circular postmark",
     "catalog_numbers": { "scott": "458" },
     "estimated_value_usd": { "min": 0.10, "max": 0.25 },
     "tags": ["Definitive", "Royalty"],
     "verified": true,
     "count": 1,
     "source_page": "rawimages/Album-1/page-001.jpg",
     "crop_image": "images/Album-1/album-1-p001-01.jpg",
     "bbox": [100, 150, 500, 620]
   }
   ```
   - *Tip:* Need to find exact pixel coordinates? Run `python scripts/find_new_pages.py --grids grids` to generate a version of your photo with a red/blue coordinate grid drawn on top!
   - If a stamp was photographed sideways or upside-down, add `"rotate": 90`, `180`, or `270`.
5. **Crop, straighten, and compress your stamps** by running:
   ```bash
   python scripts/crop_stamps.py
   ```
   This automatically crops every stamp, straightens slightly slanted stamps, compresses them for fast web loading, and saves them to `images/`.

---

## Preview Locally on Your Computer

Before publishing, you can test your website right on your own computer:

```bash
python -m http.server 8000
```

Then open **[http://localhost:8000](http://localhost:8000)** in your web browser.

---

## Publish Your Catalog for Free on GitHub Pages

Once your catalog looks good locally, put it online for free:

1. **Upload your changes to your GitHub repository:**
   ```bash
   git add -A
   git commit -m "Add my stamp collection"
   git push origin main
   ```
   *(If you use an AI agent, you can just ask it to commit and push for you! Your large original photos in `rawimages/` are automatically skipped—only your lightweight cropped images and website files are uploaded.)*
2. **Turn on GitHub Pages:**
   - Open your repository on GitHub.
   - Click **Settings** (top tab) → **Pages** (left sidebar).
   - Under **Build and deployment → Source**, choose **Deploy from a branch**.
   - Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
3. **Visit your live site!** After about 1 minute, your catalog will be live at:
   ```text
   https://<your-github-username>.github.io/<your-repo-name>/
   ```

Every time you push new stamps in the future, your live website updates automatically.
