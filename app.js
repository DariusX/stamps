const state = {
  catalog: null,
  filtered: [],
  view: "grid",
  search: "",
  album: "",
  country: "",
  tag: "",
  sort: "order",
  activeModalIndex: -1,
  activeModalStampId: null,
  activePageIndex: 0,
  randomBag: [],
};

const els = {
  title: document.getElementById("collection-title"),
  statCount: document.getElementById("stat-count"),
  statYears: document.getElementById("stat-years"),
  statCountries: document.getElementById("stat-countries"),
  statValue: document.getElementById("stat-value"),
  search: document.getElementById("search-input"),
  filterAlbum: document.getElementById("filter-album"),
  filterCountry: document.getElementById("filter-country"),
  filterTag: document.getElementById("filter-tag"),
  sortSelect: document.getElementById("sort-select"),
  resetBtn: document.getElementById("reset-filters"),
  emptyReset: document.getElementById("empty-reset"),
  resultsCount: document.getElementById("results-count"),
  viewGrid: document.getElementById("view-grid"),
  viewTable: document.getElementById("view-table"),
  tableBody: document.getElementById("table-body"),
  viewAlbum: document.getElementById("view-album"),
  albumPrevPage: document.getElementById("album-prev-page"),
  albumNextPage: document.getElementById("album-next-page"),
  albumPageSelect: document.getElementById("album-page-select"),
  albumPageImg: document.getElementById("album-page-img"),
  albumHotspots: document.getElementById("album-hotspots"),
  toggleBoxes: document.getElementById("toggle-boxes"),
  emptyState: document.getElementById("empty-state"),
  viewButtons: document.querySelectorAll(".view-btn"),
  // Modal
  modal: document.getElementById("stamp-modal"),
  modalBreadcrumb: document.getElementById("modal-breadcrumb"),
  modalImg: document.getElementById("modal-img"),
  modalPosition: document.getElementById("modal-position"),
  modalShowOnPage: document.getElementById("modal-show-on-page"),
  modalEyebrow: document.getElementById("modal-eyebrow"),
  modalTitle: document.getElementById("modal-title"),
  modalSeries: document.getElementById("modal-series"),
  modalChips: document.getElementById("modal-chips"),
  modalSpecs: document.getElementById("modal-specs"),
  modalDesign: document.getElementById("modal-design"),
  modalConditionNotes: document.getElementById("modal-condition-notes"),
  modalTags: document.getElementById("modal-tags"),
  modalPrev: document.getElementById("modal-prev"),
  modalNext: document.getElementById("modal-next"),
  modalClose: document.getElementById("modal-close"),
  surpriseBtn: document.getElementById("surprise-btn"),
  modalRandom: document.getElementById("modal-random"),
  modalShare: document.getElementById("modal-share"),
};

function formatCurrency(num) {
  return `$${num.toFixed(2)}`;
}

function formatValueRange(val) {
  if (!val) return "—";
  return `${formatCurrency(val.min)} – ${formatCurrency(val.max)}`;
}

function formatCatalogNumbers(nums) {
  if (!nums) return "—";
  const parts = [];
  if (nums.scott) parts.push(`Scott ${nums.scott}`);
  if (nums.sg) parts.push(`SG ${nums.sg}`);
  if (nums.michel) parts.push(`Mi ${nums.michel}`);
  return parts.join(" · ") || "—";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderTextWithWikiLinks(text, wikiLinks) {
  if (!wikiLinks || !wikiLinks.length) return escapeHtml(text);

  const links = wikiLinks.slice(0, 2).filter((l) => l.phrase && l.url);
  if (!links.length) return escapeHtml(text);

  // Match longest phrases first in a single pass so links never nest
  const sorted = [...links].sort((a, b) => b.phrase.length - a.phrase.length);
  const urlByPhrase = new Map(sorted.map((l) => [l.phrase.toLowerCase(), l.url]));
  const used = new Set();
  const pattern = new RegExp(`(${sorted.map((l) => escapeRegExp(l.phrase)).join("|")})`, "gi");

  let result = "";
  let lastIndex = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index;
    const matchedText = match[0];
    const key = matchedText.toLowerCase();

    result += escapeHtml(text.slice(lastIndex, start));
    if (!used.has(key) && urlByPhrase.has(key)) {
      used.add(key);
      const url = escapeHtml(urlByPhrase.get(key));
      result += `<a class="wiki-link" href="${url}" target="_blank" rel="noopener noreferrer" title="Read about ${escapeHtml(matchedText)} on Wikipedia">${escapeHtml(matchedText)}<span class="wiki-icon" aria-hidden="true">↗</span></a>`;
    } else {
      result += escapeHtml(matchedText);
    }
    lastIndex = start + matchedText.length;
  }
  result += escapeHtml(text.slice(lastIndex));
  return result;
}

function populateFilters(stamps) {
  const albums = [...new Set(stamps.map((s) => s.album))].sort();
  const countries = [...new Set(stamps.map((s) => s.country))].sort();
  const tags = [...new Set(stamps.flatMap((s) => s.tags || []))].sort();

  albums.forEach((a) => {
    els.filterAlbum.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`);
  });
  countries.forEach((c) => {
    els.filterCountry.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`);
  });
  tags.forEach((t) => {
    els.filterTag.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`);
  });
}

function updateStats(stamps) {
  const totalCopies = stamps.reduce((acc, s) => acc + (s.count || 1), 0);
  els.statCount.textContent =
    totalCopies > stamps.length ? `${stamps.length} (${totalCopies})` : String(stamps.length);
  if (!stamps.length) {
    els.statYears.textContent = "—";
    els.statCountries.textContent = "0";
    els.statValue.textContent = "$0.00";
    return;
  }
  const years = stamps.map((s) => s.year).filter(Boolean);
  const minY = Math.min(...years);
  const maxY = Math.max(...years);
  els.statYears.textContent = minY === maxY ? `${minY}` : `${minY}–${maxY}`;
  els.statCountries.textContent = new Set(stamps.map((s) => s.country)).size;

  const minSum = stamps.reduce((acc, s) => acc + (s.estimated_value_usd?.min || 0) * (s.count || 1), 0);
  const maxSum = stamps.reduce((acc, s) => acc + (s.estimated_value_usd?.max || 0) * (s.count || 1), 0);
  els.statValue.textContent = `${formatCurrency(minSum)}–${formatCurrency(maxSum)}`;
}

function applyFilters() {
  const q = state.search.trim().toLowerCase();
  const all = state.catalog.stamps;

  let list = all.filter((s) => {
    if (state.album && s.album !== state.album) return false;
    if (state.country && s.country !== state.country) return false;
    if (state.tag && !(s.tags || []).includes(state.tag)) return false;
    if (q) {
      const haystack = [
        s.title,
        s.country,
        s.modern_country,
        s.year,
        s.denomination,
        s.series,
        s.design,
        s.condition,
        s.condition_notes,
        s.postmark,
        s.album,
        s.album_page_label,
        ...(s.tags || []),
        ...(s.colors || []),
        s.catalog_numbers?.scott ? `scott ${s.catalog_numbers.scott}` : "",
        s.catalog_numbers?.sg ? `sg ${s.catalog_numbers.sg}` : "",
        s.catalog_numbers?.michel ? `michel ${s.catalog_numbers.michel}` : "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (state.sort === "year-asc") list = [...list].sort((a, b) => a.year - b.year);
  else if (state.sort === "year-desc") list = [...list].sort((a, b) => b.year - a.year);
  else if (state.sort === "value-desc")
    list = [...list].sort((a, b) => (b.estimated_value_usd?.max || 0) - (a.estimated_value_usd?.max || 0));
  else if (state.sort === "value-asc")
    list = [...list].sort((a, b) => (a.estimated_value_usd?.min || 0) - (b.estimated_value_usd?.min || 0));
  else if (state.sort === "title") list = [...list].sort((a, b) => a.title.localeCompare(b.title));

  state.filtered = list;
  state.randomBag = [];
  const hasFilters = Boolean(q || state.album || state.country || state.tag);
  els.resetBtn.hidden = !hasFilters;
  els.resultsCount.textContent = `Showing ${list.length} of ${all.length} stamp${all.length === 1 ? "" : "s"}`;

  renderCurrentView();
}

function renderCurrentView() {
  const isEmpty = state.filtered.length === 0;
  els.emptyState.hidden = !isEmpty || state.view === "album";

  els.viewGrid.hidden = state.view !== "grid" || isEmpty;
  els.viewTable.hidden = state.view !== "table" || isEmpty;
  els.viewAlbum.hidden = state.view !== "album";

  if (state.view === "grid" && !isEmpty) renderGrid();
  if (state.view === "table" && !isEmpty) renderTable();
  if (state.view === "album") renderAlbumPage();
}

function renderGrid() {
  els.viewGrid.innerHTML = state.filtered
    .map(
      (s, idx) => `
      <article class="stamp-card" data-idx="${idx}" tabindex="0" role="button" aria-label="${escapeHtml(s.title)}">
        <div class="card-media">
          <span class="year-badge">${escapeHtml(s.year)}</span>
          <span class="value-badge">${formatValueRange(s.estimated_value_usd)}</span>
          <img src="${escapeHtml(s.crop_image)}" alt="${escapeHtml(s.title)}" loading="lazy" />
        </div>
        <div class="card-body">
          <div class="card-meta">${escapeHtml(s.country)} · ${escapeHtml(s.denomination)}</div>
          <h2 class="card-title">${escapeHtml(s.title)}</h2>
          <p class="card-series">${escapeHtml(s.series)}</p>
          <div class="card-footer">
            <span class="mono">${escapeHtml(formatCatalogNumbers(s.catalog_numbers))}</span>
            <span>${escapeHtml(s.condition)}${(s.count || 1) > 1 ? ` · <strong class="count-pill">×${s.count}</strong>` : ""}</span>
          </div>
        </div>
      </article>`
    )
    .join("");
}

function renderTable() {
  els.tableBody.innerHTML = state.filtered
    .map(
      (s, idx) => `
      <tr data-idx="${idx}" tabindex="0">
        <td><img class="table-thumb" src="${escapeHtml(s.crop_image)}" alt="${escapeHtml(s.title)}" loading="lazy" /></td>
        <td class="mono">${escapeHtml(s.year)}</td>
        <td>${escapeHtml(s.country)}</td>
        <td>${escapeHtml(s.denomination)}</td>
        <td>
          <strong>${escapeHtml(s.title)}</strong><br />
          <span class="muted">${escapeHtml(s.series)}</span>
        </td>
        <td class="mono">${escapeHtml(formatCatalogNumbers(s.catalog_numbers))}</td>
        <td>${escapeHtml(s.condition)}${(s.count || 1) > 1 ? ` <span class="count-pill">×${s.count}</span>` : ""}</td>
        <td class="mono">${formatValueRange(s.estimated_value_usd)}</td>
      </tr>`
    )
    .join("");
}

function getAllPages() {
  if (!state.catalog?.albums) return [];
  return state.catalog.albums.flatMap((album) =>
    album.pages.map((page) => ({ ...page, albumName: album.name, albumId: album.id }))
  );
}

function populateAlbumPages() {
  const pages = getAllPages();
  els.albumPageSelect.innerHTML = pages
    .map(
      (p, idx) =>
        `<option value="${idx}">${escapeHtml(p.albumName)} · #${p.page_number} (${escapeHtml(p.album_page_label)})</option>`
    )
    .join("");
}

function renderAlbumPage(highlightId = null) {
  const pages = getAllPages();
  if (!pages.length) return;
  const idx = Math.max(0, Math.min(pages.length - 1, state.activePageIndex));
  state.activePageIndex = idx;
  const page = pages[idx];

  els.albumPageSelect.value = String(idx);
  els.albumPrevPage.disabled = idx <= 0;
  els.albumNextPage.disabled = idx >= pages.length - 1;

  const displayImg = page.web_image || page.image;
  if (els.albumPageImg.getAttribute("src") !== displayImg) {
    els.albumPageImg.src = displayImg;
  }

  const filteredIds = new Set(state.filtered.map((s) => s.id));
  const hotspotItems = [];
  for (const s of state.catalog.stamps) {
    if (s.source_page === page.image && s.bbox) {
      hotspotItems.push({ stamp: s, bbox: s.bbox });
    }
    for (const copy of s.additional_copies || []) {
      if (copy.source_page === page.image && copy.bbox) {
        hotspotItems.push({ stamp: s, bbox: copy.bbox });
      }
    }
  }

  els.albumHotspots.innerHTML = hotspotItems
    .map(({ stamp: s, bbox }) => {
      const [x1, y1, x2, y2] = bbox;
      const left = (x1 / page.width) * 100;
      const top = (y1 / page.height) * 100;
      const width = ((x2 - x1) / page.width) * 100;
      const height = ((y2 - y1) / page.height) * 100;
      const dimmed = !filteredIds.has(s.id) ? "dimmed" : "";
      const highlighted = highlightId === s.id ? "highlighted" : "";
      return `
        <button
          class="hotspot ${dimmed} ${highlighted}"
          data-stamp-id="${escapeHtml(s.id)}"
          style="left:${left}%; top:${top}%; width:${width}%; height:${height}%;"
          aria-label="Inspect ${escapeHtml(s.title)}"
        >
          <span class="hotspot-label">${escapeHtml(s.year)} · ${escapeHtml(s.denomination)} — ${escapeHtml(s.title)}${(s.count || 1) > 1 ? ` (×${s.count})` : ""}</span>
        </button>`;
    })
    .join("");
}

function getStampShareUrl(stampId) {
  const url = new URL(window.location.href);
  url.hash = "";
  url.searchParams.set("stamp", stampId);
  return url.toString();
}

function syncUrlWithStamp(stampId) {
  const url = new URL(window.location.href);
  if (stampId) {
    url.searchParams.set("stamp", stampId);
  } else {
    url.searchParams.delete("stamp");
  }
  history.replaceState(null, "", url.toString());
}

function getStampIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get("stamp");
  if (fromQuery) return fromQuery;
  if (window.location.hash.startsWith("#stamp=")) {
    return decodeURIComponent(window.location.hash.slice("#stamp=".length));
  }
  return null;
}

function openModalByStamp(stamp) {
  const idx = state.filtered.findIndex((s) => s.id === stamp.id);
  state.activeModalIndex = idx;
  state.activeModalStampId = stamp.id;
  syncUrlWithStamp(stamp.id);
  els.modalShare.href = getStampShareUrl(stamp.id);

  els.modalBreadcrumb.textContent = `${stamp.album} / ${stamp.album_page_label} / ${stamp.id}`;
  els.modalImg.src = stamp.crop_image;
  els.modalImg.alt = stamp.title;
  els.modalPosition.textContent = stamp.position;
  els.modalEyebrow.textContent = `${stamp.country} (${stamp.modern_country}) · ${stamp.year}`;
  els.modalTitle.textContent = stamp.title;
  els.modalSeries.textContent = stamp.series;

  const count = stamp.count || 1;
  els.modalChips.innerHTML = `
    <span class="chip chip-accent">${escapeHtml(stamp.denomination)}</span>
    <span class="chip">${escapeHtml(stamp.condition)}</span>
    ${count > 1 ? `<span class="chip chip-count">Qty: ${count}</span>` : ""}
    <span class="chip chip-value">Est. ${formatValueRange(stamp.estimated_value_usd)}</span>
  `;

  els.modalSpecs.innerHTML = `
    <div><dt>Issue Date</dt><dd>${escapeHtml(stamp.issue_date)}</dd></div>
    <div><dt>Catalog Numbers</dt><dd class="mono">${escapeHtml(formatCatalogNumbers(stamp.catalog_numbers))}</dd></div>
    <div><dt>Colors</dt><dd>${escapeHtml((stamp.colors || []).join(", "))}</dd></div>
    <div><dt>Postmark</dt><dd>${escapeHtml(stamp.postmark || "None")}</dd></div>
  `;

  els.modalDesign.innerHTML = renderTextWithWikiLinks(stamp.design, stamp.wiki_links);
  els.modalConditionNotes.textContent = stamp.condition_notes;

  els.modalTags.innerHTML = (stamp.tags || [])
    .map((t) => `<button class="tag-pill" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`)
    .join("");

  els.modalShowOnPage.onclick = () => {
    closeModal();
    const pages = getAllPages();
    const pageIdx = pages.findIndex((p) => p.image === stamp.source_page);
    if (pageIdx >= 0) state.activePageIndex = pageIdx;
    setView("album");
    renderAlbumPage(stamp.id);
  };

  els.modalPrev.disabled = idx <= 0;
  els.modalNext.disabled = idx === -1 || idx >= state.filtered.length - 1;
  els.modal.hidden = false;
  document.body.style.overflow = "hidden";
}

function pickNextRandomStamp(currentId = null) {
  const pool = state.filtered.length ? state.filtered : state.catalog?.stamps || [];
  if (!pool.length) return null;
  if (pool.length === 1) return pool[0];

  // Refill and Fisher-Yates shuffle when bag is empty so you see every stamp before repeats
  if (!state.randomBag.length) {
    state.randomBag = pool.map((s) => s.id);
    for (let i = state.randomBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.randomBag[i], state.randomBag[j]] = [state.randomBag[j], state.randomBag[i]];
    }
    // Avoid immediate repeat across bag boundary
    if (currentId && state.randomBag[state.randomBag.length - 1] === currentId) {
      const first = state.randomBag.shift();
      state.randomBag.push(first);
    }
  }

  let nextId = state.randomBag.pop();
  if (nextId === currentId && state.randomBag.length) {
    state.randomBag.unshift(nextId);
    nextId = state.randomBag.pop();
  }
  return pool.find((s) => s.id === nextId) || pool[0];
}

function openRandomStamp() {
  const currentId =
    !els.modal.hidden && state.activeModalIndex >= 0
      ? state.filtered[state.activeModalIndex]?.id
      : null;
  const stamp = pickNextRandomStamp(currentId);
  if (stamp) openModalByStamp(stamp);
}

function closeModal() {
  els.modal.hidden = true;
  document.body.style.overflow = "";
  state.activeModalStampId = null;
  syncUrlWithStamp(null);
}

function setView(viewName) {
  state.view = viewName;
  els.viewButtons.forEach((btn) => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  renderCurrentView();
}

function resetFilters() {
  state.search = "";
  state.album = "";
  state.country = "";
  state.tag = "";
  els.search.value = "";
  els.filterAlbum.value = "";
  els.filterCountry.value = "";
  els.filterTag.value = "";
  applyFilters();
}

function bindEvents() {
  els.search.addEventListener("input", (e) => {
    state.search = e.target.value;
    applyFilters();
  });
  els.filterAlbum.addEventListener("change", (e) => {
    state.album = e.target.value;
    applyFilters();
  });
  els.filterCountry.addEventListener("change", (e) => {
    state.country = e.target.value;
    applyFilters();
  });
  els.filterTag.addEventListener("change", (e) => {
    state.tag = e.target.value;
    applyFilters();
  });
  els.sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    applyFilters();
  });
  els.resetBtn.addEventListener("click", resetFilters);
  els.emptyReset.addEventListener("click", resetFilters);

  els.viewButtons.forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  els.toggleBoxes.addEventListener("change", (e) => {
    els.albumHotspots.classList.toggle("hotspots-hidden", !e.target.checked);
  });

  els.albumPageSelect.addEventListener("change", (e) => {
    state.activePageIndex = Number(e.target.value);
    renderAlbumPage();
  });
  els.albumPrevPage.addEventListener("click", () => {
    if (state.activePageIndex > 0) {
      state.activePageIndex -= 1;
      renderAlbumPage();
    }
  });
  els.albumNextPage.addEventListener("click", () => {
    const pages = getAllPages();
    if (state.activePageIndex < pages.length - 1) {
      state.activePageIndex += 1;
      renderAlbumPage();
    }
  });

  els.viewGrid.addEventListener("click", (e) => {
    const card = e.target.closest(".stamp-card");
    if (!card) return;
    openModalByStamp(state.filtered[Number(card.dataset.idx)]);
  });

  els.viewGrid.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      const card = e.target.closest(".stamp-card");
      if (!card) return;
      e.preventDefault();
      openModalByStamp(state.filtered[Number(card.dataset.idx)]);
    }
  });

  els.tableBody.addEventListener("click", (e) => {
    const row = e.target.closest("tr[data-idx]");
    if (!row) return;
    openModalByStamp(state.filtered[Number(row.dataset.idx)]);
  });

  els.albumHotspots.addEventListener("click", (e) => {
    const spot = e.target.closest(".hotspot");
    if (!spot) return;
    const stamp = state.catalog.stamps.find((s) => s.id === spot.dataset.stampId);
    if (stamp) openModalByStamp(stamp);
  });

  els.modalTags.addEventListener("click", (e) => {
    const pill = e.target.closest(".tag-pill");
    if (!pill) return;
    state.tag = pill.dataset.tag;
    els.filterTag.value = state.tag;
    closeModal();
    applyFilters();
  });

  els.modalClose.addEventListener("click", closeModal);
  els.surpriseBtn.addEventListener("click", openRandomStamp);
  els.modalRandom.addEventListener("click", openRandomStamp);
  els.modal.addEventListener("click", (e) => {
    if (e.target === els.modal) closeModal();
  });
  els.modalPrev.addEventListener("click", () => {
    if (state.activeModalIndex > 0) {
      openModalByStamp(state.filtered[state.activeModalIndex - 1]);
    }
  });
  els.modalNext.addEventListener("click", () => {
    if (state.activeModalIndex >= 0 && state.activeModalIndex < state.filtered.length - 1) {
      openModalByStamp(state.filtered[state.activeModalIndex + 1]);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (els.modal.hidden) return;
    if (e.key === "Escape") closeModal();
    else if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "r" || e.key === "R")) {
      openRandomStamp();
    } else if (e.key === "ArrowLeft" && state.activeModalIndex > 0) {
      openModalByStamp(state.filtered[state.activeModalIndex - 1]);
    } else if (e.key === "ArrowRight" && state.activeModalIndex < state.filtered.length - 1) {
      openModalByStamp(state.filtered[state.activeModalIndex + 1]);
    }
  });
}

async function init() {
  bindEvents();
  try {
    const res = await fetch("data/catalog.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.catalog = await res.json();
    els.title.textContent = state.catalog.collection_title || "Stamp Collection Catalog";
    populateFilters(state.catalog.stamps);
    populateAlbumPages();
    updateStats(state.catalog.stamps);
    applyFilters();

    const deepLinkId = getStampIdFromUrl();
    if (deepLinkId) {
      const target = state.catalog.stamps.find((s) => s.id === deepLinkId);
      if (target) openModalByStamp(target);
    }
  } catch (err) {
    els.resultsCount.textContent =
      "Could not load data/catalog.json. Run a local server (e.g. `python -m http.server 8000`) to view this page.";
    console.error(err);
  }
}

init();
