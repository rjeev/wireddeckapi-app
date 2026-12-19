const REPO = "rjeev/wireddeckapi-app";
const RELEASES_PAGE = `https://github.com/${REPO}/releases`;
const LATEST_API = `https://api.github.com/repos/${REPO}/releases/latest`;
const CACHE_KEY = "wireddeckapi_latest_release_v1";
const CACHE_TTL_MS = 10 * 60 * 1000;

function detectPlatform() {
  const ua = navigator.userAgent || "";
  const plat = (navigator.userAgentData?.platform || navigator.platform || "").toLowerCase();

  if (/mac|darwin/.test(plat) || /Mac OS X/.test(ua)) {
    return { os: "macos", label: "macOS" };
  }
  if (/win/.test(plat) || /Windows/.test(ua)) {
    return { os: "windows", label: "Windows" };
  }
  if (/linux|x11/.test(plat) || /Linux/.test(ua)) {
    return { os: "linux", label: "Linux" };
  }
  return { os: null, label: null };
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function highlightDetectedOS() {
  const { os, label } = detectPlatform();
  if (!os) return;

  const card = document.querySelector(`.os-card[data-os="${os}"]`);
  if (card) {
    card.classList.add("is-recommended");
    const badge = card.querySelector(".os-badge");
    if (badge) badge.hidden = false;
  }

  const heroLabel = document.getElementById("hero-primary-label");
  if (heroLabel && label) {
    heroLabel.textContent = `Download for ${label}`;
  }
}

async function fetchLatestRelease() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.ts < CACHE_TTL_MS) {
        return parsed.data;
      }
    }
  } catch {
    // ignore storage failures
  }

  const res = await fetch(LATEST_API, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // ignore storage failures
  }
  return data;
}

function hydrateReleaseDownloads(release) {
  const tag = release?.tag_name || "v0.1.0";
  const assets = Array.isArray(release?.assets) ? release.assets : [];

  const headerVer = document.getElementById("header-version");
  if (headerVer) headerVer.textContent = tag;

  const statusLine = document.getElementById("release-status-line");
  if (statusLine) {
    const dateStr = release?.published_at
      ? new Date(release.published_at).toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "";
    statusLine.innerHTML = `Latest release: <strong>${tag}</strong>${dateStr ? ` · Published ${dateStr}` : ""} · <a href="${release.html_url || RELEASES_PAGE}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline">Release notes</a>`;
  }

  const items = document.querySelectorAll("[data-asset-match]");
  items.forEach((el) => {
    const pattern = new RegExp(el.getAttribute("data-asset-match"), "i");
    const match = assets.find((a) => pattern.test(a.name));
    if (match?.browser_download_url) {
      el.setAttribute("href", match.browser_download_url);
      const meta = el.querySelector("[data-asset-meta]");
      const size = formatBytes(match.size);
      if (meta && size) {
        meta.textContent = `${match.name} · ${size}`;
      }
    }
  });

  // Also point hero primary button to detected OS primary installer if available
  const { os } = detectPlatform();
  const heroBtn = document.getElementById("hero-primary-dl");
  if (heroBtn && os) {
    const firstCardLink = document.querySelector(`.os-card[data-os="${os}"] .dl-item`);
    const resolvedHref = firstCardLink?.getAttribute("href");
    if (resolvedHref && resolvedHref !== `${RELEASES_PAGE}/latest`) {
      heroBtn.setAttribute("href", resolvedHref);
      heroBtn.setAttribute("target", "_blank");
      heroBtn.setAttribute("rel", "noopener noreferrer");
    }
  }
}

function showPendingReleaseState() {
  const statusLine = document.getElementById("release-status-line");
  if (statusLine) {
    statusLine.innerHTML = `Installers publish automatically to <a href="${RELEASES_PAGE}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline"><strong>${REPO}/releases</strong></a> on first release tag.`;
  }
}

function setupShowcaseTabs() {
  const tabs = document.querySelectorAll(".showcase-tab");
  const img = document.getElementById("showcase-image");
  const caption = document.getElementById("showcase-caption-text");
  if (!tabs.length || !img) return;

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");

      const shot = tab.getAttribute("data-shot");
      const text = tab.getAttribute("data-caption");
      if (shot) img.src = shot;
      if (text && caption) caption.textContent = text;
    });
  });
}

function setupLightbox() {
  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lightbox-img");
  const lbTitle = document.getElementById("lightbox-title");
  const closeBtn = document.getElementById("lightbox-close");
  const showcaseViewport = document.getElementById("showcase-viewport");

  if (!lightbox || !lbImg || !lbTitle) return;

  function openLightbox(src, title) {
    lbImg.src = src;
    lbImg.alt = title;
    lbTitle.textContent = title;
    lightbox.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    document.body.style.overflow = "";
  }

  if (showcaseViewport) {
    showcaseViewport.addEventListener("click", () => {
      const img = document.getElementById("showcase-image");
      const caption = document.getElementById("showcase-caption-text");
      if (img) {
        openLightbox(img.getAttribute("src"), caption?.textContent?.trim() || "WiredDeckAPI");
      }
    });
  }

  document.querySelectorAll("[data-zoom-src]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openLightbox(
        btn.getAttribute("data-zoom-src"),
        btn.getAttribute("data-zoom-title") || "Screenshot Preview",
      );
    });
  });

  closeBtn?.addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightbox.classList.contains("is-open")) {
      closeLightbox();
    }
  });
}

function setupCopyButtons() {
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const text = btn.getAttribute("data-copy") || "";
      try {
        await navigator.clipboard.writeText(text);
        const prev = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => {
          btn.textContent = prev || "Copy";
        }, 1600);
      } catch {
        // ignore clipboard denial
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  highlightDetectedOS();
  setupShowcaseTabs();
  setupLightbox();
  setupCopyButtons();

  fetchLatestRelease()
    .then(hydrateReleaseDownloads)
    .catch(showPendingReleaseState);
});
