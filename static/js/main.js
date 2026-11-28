/**
 * AstroAlert — Main JavaScript
 * Handles: APOD hero, NEO feed, stats, detail page
 */

// ─────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────
const $ = id => document.getElementById(id);
const fmt = n => n?.toLocaleString() ?? "—";

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

// ─────────────────────────────────────────────
// APOD — Astronomy Picture of the Day
// ─────────────────────────────────────────────
async function loadAPOD() {
  try {
    const res  = await fetch("/api/apod");
    const data = await res.json();

    // Hero background
    const heroBg = $("apod-bg");
    if (heroBg) {
      let imgUrl = "";
      if (data.media_type === "image") {
        imgUrl = data.url;
      } else if (data.media_type === "video") {
        // Today is a video — use thumbnail or a beautiful fallback
        imgUrl = data.thumbnail_url ?? "https://apod.nasa.gov/apod/image/2401/NGC1232_misc_1024.jpg";
      }
      if (imgUrl) heroBg.style.backgroundImage = `url('${imgUrl}')`;
    }

    // Hero caption
    const caption = $("apod-caption");
    if (caption) caption.textContent = `📸 Today: "${data.title}"`;

    // APOD section card
    const img  = $("apod-img");
    const link = $("apod-link");
    if (img && data.media_type === "image") {
      img.src = data.url;
      img.alt = data.title;
    } else if (img) {
      img.src = data.thumbnail_url ?? "";
      img.alt = data.title;
    }
    if ($("apod-title"))       $("apod-title").textContent       = data.title;
    if ($("apod-date"))        $("apod-date").textContent        = formatDate(data.date);
    if ($("apod-explanation")) $("apod-explanation").textContent = data.explanation;
    if (link)                  link.href                        = data.hdurl ?? data.url ?? "#";

  } catch (err) {
    console.error("APOD load failed:", err);
  }
}

// ─────────────────────────────────────────────
// NEO Stats
// ─────────────────────────────────────────────
async function loadStats() {
  try {
    const res  = await fetch("/api/stats");
    const data = await res.json();
    if ($("stat-total"))     $("stat-total").textContent     = fmt(data.near_earth_object_count);
    if ($("stat-hazardous")) $("stat-hazardous").textContent = fmt(data.potentially_hazardous_asteroid_count);
  } catch (err) {
    console.error("Stats load failed:", err);
  }
}

// ─────────────────────────────────────────────
// NEO Feed — Asteroid cards
// ─────────────────────────────────────────────
let allAsteroids = [];

function renderAsteroids(asteroids) {
  const grid       = $("asteroid-grid");
  const emptyState = $("empty-state");
  if (!grid) return;

  grid.innerHTML = "";

  if (!asteroids.length) {
    if (emptyState) emptyState.classList.remove("hidden");
    return;
  }
  if (emptyState) emptyState.classList.add("hidden");

  asteroids.forEach(a => {
    const isHazardous = a.is_hazardous;
    const card        = document.createElement("div");
    card.className    = `asteroid-card ${isHazardous ? "hazardous" : ""}`;
    card.innerHTML    = `
      <div class="card-header">
        <div class="card-name">${a.name}</div>
        <span class="hazard-badge ${isHazardous ? "danger" : "safe"}">
          ${isHazardous ? "☠️ HAZARDOUS" : "✅ SAFE"}
        </span>
      </div>
      <div class="card-meta">
        <div class="meta-item">
          <div class="meta-label">Miss Distance</div>
          <div class="meta-value ${a.miss_distance_km < 500000 ? "close" : ""}">${fmt(a.miss_distance_km)} km</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Velocity</div>
          <div class="meta-value">${fmt(a.velocity_kmh)} km/h</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Diameter (min)</div>
          <div class="meta-value">${a.diameter_min_km} km</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Diameter (max)</div>
          <div class="meta-value">${a.diameter_max_km} km</div>
        </div>
      </div>
      <div class="card-date">📅 Close approach: ${formatDate(a.close_approach_date)}</div>
      <div class="card-footer">Click for full details →</div>
    `;

    card.addEventListener("click", () => {
      window.location.href = `/asteroid/${a.id}`;
    });

    grid.appendChild(card);
  });
}

async function loadNEOFeed(startDate = null) {
  const loader     = $("loader");
  const grid       = $("asteroid-grid");
  const emptyState = $("empty-state");

  if (loader)     loader.classList.remove("hidden");
  if (grid)       grid.innerHTML = "";
  if (emptyState) emptyState.classList.add("hidden");

  try {
    const url = startDate ? `/api/neo/feed?start_date=${startDate}` : "/api/neo/feed";
    const res  = await fetch(url);
    const data = await res.json();

    allAsteroids = data.asteroids;

    // Update week count
    if ($("stat-week"))    $("stat-week").textContent    = fmt(data.element_count);
    if ($("stat-closest")) $("stat-closest").textContent = allAsteroids.length ? fmt(allAsteroids[0].miss_distance_km) : "—";

    applyFilters();
  } catch (err) {
    console.error("NEO feed failed:", err);
  } finally {
    if (loader) loader.classList.add("hidden");
  }
}

function applyFilters() {
  const hazardousOnly = $("filter-hazardous")?.checked;
  const filtered = hazardousOnly
    ? allAsteroids.filter(a => a.is_hazardous)
    : allAsteroids;
  renderAsteroids(filtered);
}

// ─────────────────────────────────────────────
// Asteroid Detail Page
// ─────────────────────────────────────────────
async function loadAsteroidDetail(id) {
  try {
    const res  = await fetch(`/api/neo/${id}`);
    const data = await res.json();

    $("loader").classList.add("hidden");
    $("detail-card").classList.remove("hidden");

    $("detail-name").textContent   = data.name;
    $("d-id").textContent          = data.id;
    $("d-magnitude").textContent   = data.absolute_magnitude_h ?? "—";
    $("d-diameter").textContent    = `${data.estimated_diameter?.kilometers?.estimated_diameter_min?.toFixed(3)} – ${data.estimated_diameter?.kilometers?.estimated_diameter_max?.toFixed(3)}`;
    $("d-orbit-class").textContent = data.orbital_data?.orbit_class?.orbit_class_type ?? "—";
    $("d-first-obs").textContent   = formatDate(data.orbital_data?.first_observation_date);
    $("d-last-obs").textContent    = formatDate(data.orbital_data?.last_observation_date);

    const isHazardous              = data.is_potentially_hazardous_asteroid;
    const badge                    = $("detail-hazard-badge");
    badge.className                = `hazard-badge ${isHazardous ? "danger" : "safe"}`;
    badge.textContent              = isHazardous ? "☠️ POTENTIALLY HAZARDOUS" : "✅ NON-HAZARDOUS";

    const link = $("detail-nasa-link");
    if (link) link.href = data.nasa_jpl_url ?? "#";

    // Build approach table
    const tbody     = $("approach-tbody");
    const approaches = data.close_approach_data ?? [];
    const recent     = approaches.slice(-10).reverse(); // last 10, newest first

    tbody.innerHTML = recent.map(ca => `
      <tr>
        <td>${formatDate(ca.close_approach_date)}</td>
        <td>${fmt(Math.round(parseFloat(ca.miss_distance.kilometers)))}</td>
        <td>${fmt(Math.round(parseFloat(ca.relative_velocity.kilometers_per_hour)))}</td>
        <td>${ca.orbiting_body}</td>
      </tr>
    `).join("");

  } catch (err) {
    console.error("Detail load failed:", err);
  }
}

// ─────────────────────────────────────────────
// Event Listeners
// ─────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {

  // ── Dashboard page ──
  if ($("asteroid-grid")) {
    loadAPOD();
    loadStats();
    loadNEOFeed();

    // Filter checkbox
    $("filter-hazardous")?.addEventListener("change", applyFilters);

    // Date picker
    $("date-picker")?.addEventListener("change", e => {
      loadNEOFeed(e.target.value);
    });

    // Refresh button
    $("btn-refresh")?.addEventListener("click", () => {
      const dp = $("date-picker");
      loadNEOFeed(dp?.value || null);
    });
  }

  // ── Detail page ──
  if (typeof asteroidId !== "undefined" && asteroidId) {
    loadAsteroidDetail(asteroidId);
  }
});
