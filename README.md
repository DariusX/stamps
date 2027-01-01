# Stamp Collection Catalog

A static, searchable philatelic catalog with gallery grid, table view, interactive album-page overlays, Wikipedia historical links, and a "Surprise Me!" random stamp explorer.

## Local Preview

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

## Adding New Album Pages

1. Place high-resolution scans in `rawimages/<AlbumName>/` (gitignored so the repo stays lightweight).
2. Add the page and stamp entries to `data/catalog.json`.
3. Run the asset optimizer to generate web-sized album pages and cropped stamp images:
   ```bash
   python scripts/crop_stamps.py
   ```
4. Commit and push to GitHub—GitHub Pages updates automatically.
