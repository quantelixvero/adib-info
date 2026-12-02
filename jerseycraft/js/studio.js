/* =========================================================
   DHAKA COLLEGE JERSEY STUDIO — Interactive Controller
   ========================================================= */
(() => {
  const DATA = window.JERSEY_STUDIO_DATA;
  const STORE = window.JERSEY_STORE;

  // ---------- Utilities ----------
  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  let toastTimer = null;
  function showToast(msg) {
    let el = document.querySelector(".studio-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "studio-toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2600);
  }

  function copyHex(hex) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(hex).then(() => showToast(`Copied color ${hex}`)).catch(() => showToast(`Color: ${hex}`));
    } else {
      showToast(`Color: ${hex}`);
    }
  }

  // ---------- Lightbox ----------
  let lightboxEl = null;
  function openLightbox(src, caption) {
    if (!lightboxEl) {
      lightboxEl = document.createElement("div");
      lightboxEl.className = "studio-lightbox";
      lightboxEl.innerHTML = `
        <img src="" alt="" />
        <div class="studio-lightbox-bar">
          <span data-lb-caption></span>
          <a class="btn-dark-pill" data-lb-download download>Download</a>
          <button type="button" class="btn-dark-pill" data-lb-close>Close (Esc)</button>
        </div>
      `;
      document.body.appendChild(lightboxEl);
      lightboxEl.querySelector("[data-lb-close]").onclick = closeLightbox;
      lightboxEl.onclick = (e) => {
        if (e.target === lightboxEl) closeLightbox();
      };
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeLightbox();
      });
    }
    const img = lightboxEl.querySelector("img");
    img.src = src;
    img.alt = caption || "Preview";
    lightboxEl.querySelector("[data-lb-caption]").textContent = caption || "";
    lightboxEl.querySelector("[data-lb-download]").href = src;
    lightboxEl.classList.add("is-open");
  }

  function closeLightbox() {
    if (lightboxEl) lightboxEl.classList.remove("is-open");
  }

  // ---------- Header, Top Scroll Progress Bar & Mobile Menu ----------
  function initShell() {
    let progressBar = document.querySelector(".scroll-progress-bar");
    if (!progressBar) {
      progressBar = document.createElement("div");
      progressBar.className = "scroll-progress-bar";
      progressBar.setAttribute("aria-hidden", "true");
      document.body.appendChild(progressBar);
    }

    const header = document.querySelector("[data-header]");
    const onScroll = () => {
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 30);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      progressBar.style.transform = `scaleX(${ratio})`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    const toggle = document.querySelector("[data-menu-toggle]");
    const menu = document.querySelector("[data-menu]");
    if (toggle && menu) {
      toggle.addEventListener("click", () => {
        const open = !menu.classList.contains("is-open");
        menu.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        menu.setAttribute("aria-hidden", String(!open));
        document.body.classList.toggle("menu-open", open);
      });
      menu.querySelectorAll("a").forEach((a) =>
        a.addEventListener("click", () => {
          menu.classList.remove("is-open");
          toggle.setAttribute("aria-expanded", "false");
          document.body.classList.remove("menu-open");
        })
      );
    }

    // Reveal animations
    const reveals = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window && reveals.length) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              en.target.classList.add("is-visible");
              io.unobserve(en.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      reveals.forEach((el) => io.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add("is-visible"));
    }

    // Global swatch copy listener
    document.addEventListener("click", (e) => {
      const sw = e.target.closest("[data-copy-hex]");
      if (sw) {
        e.preventDefault();
        e.stopPropagation();
        copyHex(sw.dataset.copyHex);
      }
      const ty = e.target.closest("[data-thank-id]");
      if (ty) {
        e.preventDefault();
        e.stopPropagation();
        const id = ty.dataset.thankId;
        const res = STORE.toggleThankYou(id);
        syncThankButtons();
        showToast(res.isThanked ? "Thank you recorded! ♥" : "Thank you removed");
      }
    });
  }

  function syncThankButtons() {
    const counts = STORE.getThanksCounts();
    const thanked = STORE.getThankedIds();
    document.querySelectorAll("[data-thank-id]").forEach((btn) => {
      const id = btn.dataset.thankId;
      btn.classList.toggle("is-thanked", thanked.has(id));
      const numEl = btn.querySelector("[data-thank-count]");
      if (numEl) numEl.textContent = counts[id] || 0;
    });
    const totalEl = document.querySelector("[data-total-thanks]");
    if (totalEl) totalEl.textContent = STORE.getTotalThanks();
  }

  // ---------- Hero Slideshow ----------
  function initHero() {
    const hero = document.querySelector("[data-hero]");
    if (!hero) return;
    const slides = [...hero.querySelectorAll(".hero-slide")];
    const titleEl = hero.querySelector("[data-hero-title]");
    const metaEl = hero.querySelector("[data-hero-meta]");
    const linkEl = hero.querySelector("[data-hero-link]");
    const countEl = hero.querySelector("[data-hero-count]");
    const progWrap = hero.querySelector("[data-hero-progress]");
    let idx = 0;

    if (progWrap) {
      progWrap.innerHTML = slides
        .map((_, i) => `<button type="button" class="hero-tick${i === 0 ? " is-active" : ""}" data-hero-tick="${i}" aria-label="Slide ${i + 1}"></button>`)
        .join("");
      progWrap.querySelectorAll("[data-hero-tick]").forEach((b) =>
        b.addEventListener("click", () => go(Number(b.dataset.heroTick)))
      );
    }

    function go(next) {
      idx = (next + slides.length) % slides.length;
      slides.forEach((s, i) => {
        s.classList.toggle("is-active", i === idx);
        s.setAttribute("aria-hidden", String(i !== idx));
      });
      const active = slides[idx];
      if (titleEl) titleEl.textContent = active.dataset.title || "";
      if (metaEl) metaEl.textContent = active.dataset.meta || "";
      if (linkEl) linkEl.href = active.dataset.href || "#";
      if (countEl) countEl.textContent = `0${idx + 1} / 0${slides.length}`;
      if (progWrap) {
        progWrap.querySelectorAll(".hero-tick").forEach((t, i) => t.classList.toggle("is-active", i === idx));
      }
    }

    hero.querySelector("[data-hero-prev]")?.addEventListener("click", () => go(idx - 1));
    hero.querySelector("[data-hero-next]")?.addEventListener("click", () => go(idx + 1));

    let timer = setInterval(() => go(idx + 1), 5500);
    hero.addEventListener("mouseenter", () => clearInterval(timer));
    hero.addEventListener("mouseleave", () => {
      clearInterval(timer);
      timer = setInterval(() => go(idx + 1), 5500);
    });
  }

  // ---------- Featured 3 Main Jerseys (Home) ----------
  function renderFeaturedJerseys() {
    const host = document.querySelector("[data-featured-jerseys]");
    if (!host) return;

    host.innerHTML = DATA.mainJerseys
      .map((j) => {
        const hasMultiple = j.variants.length > 1;
        const variantsHtml = hasMultiple
          ? `<div class="variant-chip-row" data-card-variants="${esc(j.id)}">
              ${j.variants
                .map(
                  (v, vi) =>
                    `<button type="button" class="variant-chip${vi === 0 ? " is-active" : ""}" data-pick-variant="${esc(v.id)}" data-jersey-id="${esc(j.id)}">${esc(v.name.replace(/^Variant \d+ — /, ""))}</button>`
                )
                .join("")}
            </div>`
          : "";

        return `
        <article class="story-row" data-featured-card="${esc(j.id)}">
          <div class="story-media story-media--jersey" data-card-media="${esc(j.id)}">
            <span class="jersey-side-badge" data-side-badge="${esc(j.id)}">Front · Hover for Back</span>
            <img class="jersey-img-front" src="${esc(j.front)}" alt="${esc(j.name)} Front View" loading="lazy" />
            <img class="jersey-img-back" src="${esc(j.back)}" alt="${esc(j.name)} Back View" loading="lazy" />
          </div>
          <div class="story-info">
            <div class="story-top">
              <span class="story-index">${esc(j.index)}</span>
              <span class="story-cat">${esc(j.colorLabel)}</span>
            </div>
            <div>
              <h3 class="story-title">${esc(j.name)}</h3>
              ${variantsHtml}
            </div>
            <div class="jersey-card-actions">
              <a class="btn-primary-sienna" href="jersey.html?id=${encodeURIComponent(j.id)}">
                Explore Variants &amp; Art
                <svg width="14" height="14" viewBox="0 0 24 24"><path d="M7 17L17 7M8 7h9v9" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
              </a>
              ${j.has3D ? `<a class="btn-outline-sm" href="${esc(j.url3D)}">View 360° 3D →</a>` : ""}
            </div>
          </div>
        </article>`;
      })
      .join("");

    // Wire variant chips on featured cards
    host.querySelectorAll("[data-pick-variant]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const jId = btn.dataset.jerseyId;
        const vId = btn.dataset.pickVariant;
        const jersey = DATA.mainJerseys.find((x) => x.id === jId);
        const variant = jersey?.variants.find((v) => v.id === vId);
        if (!variant) return;
        const card = host.querySelector(`[data-featured-card="${jId}"]`);
        card.querySelector(".jersey-img-front").src = variant.front;
        card.querySelector(".jersey-img-back").src = variant.back;
        card.querySelectorAll("[data-pick-variant]").forEach((b) => b.classList.toggle("is-active", b === btn));
        showToast(`Switched to ${variant.name}`);
      });
    });
  }

  // ---------- Home Art & Pattern Studio (Section 03) ----------
  function initArtStudio() {
    const studio = document.querySelector("[data-art-studio]");
    if (!studio) return;

    let activeJerseyId = "charcoal-black";
    let mode = "color"; // 'color' | 'bw'
    let scale = "small"; // 'small' | 'large'

    const tabsEl = studio.querySelector("[data-art-jersey-tabs]");
    const varRowEl = studio.querySelector("[data-art-variant-row]");
    const gridEl = studio.querySelector("[data-art-grid]");
    const modeBtns = studio.querySelectorAll("[data-art-mode]");
    const scaleBtns = studio.querySelectorAll("[data-art-scale]");

    if (varRowEl) {
      varRowEl.hidden = true;
      varRowEl.innerHTML = "";
    }

    function render() {
      const jersey = DATA.mainJerseys.find((j) => j.id === activeJerseyId) || DATA.mainJerseys[0];
      const bArt = jersey.bodyArt;
      const modeLabel = mode === "color" ? "Full Color Print Sheet" : "B&W Vector-Ready Sheet";
      const cards = [];

      // Collect per-variant body color artworks if distinct variants define their own color finishes
      const seenBodySrcs = new Set();
      if (mode === "color") {
        jersey.variants.forEach((v) => {
          const vBodySrc =
            scale === "large"
              ? v.bodyArtColorLarge || v.bodyArtColor
              : v.bodyArtColor;
          if (vBodySrc && !seenBodySrcs.has(vBodySrc)) {
            seenBodySrcs.add(vBodySrc);
            cards.push({
              title: `${jersey.variants.length > 1 ? v.name.split(" — ")[0] + ": " : "Body Artwork — "}${v.bodyArtTitle || bArt.title}`,
              meta: `${modeLabel} · ${v.bodyArtDim || bArt.dimensions}`,
              src: vBodySrc
            });
          }
        });
      }

      if (!cards.length && bArt) {
        const bodySrc =
          mode === "color"
            ? scale === "large" && bArt.colorLarge
              ? bArt.colorLarge
              : bArt.color
            : scale === "large" && bArt.bwLarge
            ? bArt.bwLarge
            : bArt.bw;
        cards.push({
          title: `Body Artwork — ${bArt.title}`,
          meta: `${modeLabel} · ${bArt.dimensions}`,
          src: bodySrc
        });
      }

      // Show ALL unique connected sleeve variant artworks for the selected jersey
      const seenSleeveSrcs = new Set();
      jersey.variants.forEach((v) => {
        const sleeveSrc =
          mode === "color"
            ? scale === "large" && v.sleeveArtColorLarge
              ? v.sleeveArtColorLarge
              : v.sleeveArtColor
            : scale === "large" && v.sleeveArtBwLarge
            ? v.sleeveArtBwLarge
            : v.sleeveArtBw;
        if (sleeveSrc && !seenSleeveSrcs.has(sleeveSrc)) {
          seenSleeveSrcs.add(sleeveSrc);
          const hasDistinctSleeves =
            jersey.variants.length > 1 &&
            new Set(jersey.variants.map((item) => item.sleeveArtColor).filter(Boolean)).size > 1;
          cards.push({
            title: `${hasDistinctSleeves ? v.name.split(" — ")[0] + ": " : "Sleeve Artwork — "}${v.sleeveTitle}`,
            meta: `${modeLabel} · ${v.sleeveDim}`,
            src: sleeveSrc
          });
        }
      });

      gridEl.classList.toggle("art-grid--multi", cards.length > 2);
      gridEl.innerHTML = cards
        .map(
          (c) => `
          <article class="art-card">
            <div class="art-card-media" data-zoom-src="${esc(c.src)}" data-zoom-cap="${esc(c.title)}">
              <img src="${esc(c.src)}" alt="${esc(c.title)}" loading="lazy" />
            </div>
            <div class="art-card-body">
              <div>
                <h3 class="art-card-title">${esc(c.title)}</h3>
                <p class="art-card-meta">${esc(c.meta)}</p>
              </div>
              <div class="art-card-actions">
                <button type="button" class="btn-dark-pill" data-zoom-src="${esc(c.src)}" data-zoom-cap="${esc(c.title)}">Zoom</button>
                <a class="btn-dark-pill" href="${esc(c.src)}" download>Download PNG</a>
              </div>
            </div>
          </article>`
        )
        .join("");

      gridEl.querySelectorAll("[data-zoom-src]").forEach((el) =>
        el.addEventListener("click", () => openLightbox(el.dataset.zoomSrc, el.dataset.zoomCap))
      );
    }

    tabsEl.querySelectorAll("[data-art-jersey]").forEach((btn) =>
      btn.addEventListener("click", () => {
        activeJerseyId = btn.dataset.artJersey;
        tabsEl.querySelectorAll("[data-art-jersey]").forEach((b) => b.classList.toggle("is-active", b === btn));
        render();
      })
    );

    modeBtns.forEach((btn) =>
      btn.addEventListener("click", () => {
        mode = btn.dataset.artMode;
        modeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        render();
      })
    );

    scaleBtns.forEach((btn) =>
      btn.addEventListener("click", () => {
        scale = btn.dataset.artScale;
        scaleBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        render();
      })
    );

    render();
  }

  // ---------- Archive Grid (Home preview + Archive page) ----------
  async function renderArchiveGrid() {
    const grid = document.querySelector("[data-archive-grid]");
    if (!grid) return;

    const { main, custom, extras } = await STORE.getAllJerseys();
    const filterBtns = document.querySelectorAll("[data-archive-filter]");
    let currentFilter = "all";

    const items = [
      ...main.map((j) => ({
        id: j.id,
        name: j.name,
        family: j.colorFamily,
        tag: `${j.colorLabel} · ${j.variants.length} ${j.variants.length > 1 ? "Variants" : "Edition"}`,
        front: j.front,
        href: `jersey.html?id=${encodeURIComponent(j.id)}`,
        isCustom: false
      })),
      ...custom.map((j) => ({
        id: j.id,
        name: j.name,
        family: j.colorFamily || "custom",
        tag: `${j.colorLabel} · Added Jersey`,
        front: j.front,
        href: `jersey.html?id=${encodeURIComponent(j.id)}`,
        isCustom: true
      })),
      ...extras.map((e) => ({
        id: e.id,
        name: e.name,
        family: "extras",
        tag: e.subtitle,
        front: e.front,
        href: null,
        isCustom: false
      }))
    ];

    function draw() {
      const visible = currentFilter === "all" ? items : items.filter((it) => it.family === currentFilter || (currentFilter === "custom" && it.isCustom));
      const countEl = document.querySelector("[data-archive-count]");
      if (countEl) countEl.textContent = `${visible.length} Designs`;

      grid.innerHTML = visible
        .map((it) => {
          const actionHtml = it.href
            ? `<a class="archive-card" href="${esc(it.href)}">`
            : `<div class="archive-card" data-zoom-src="${esc(it.front)}" data-zoom-cap="${esc(it.name)}" style="cursor:zoom-in">`;
          const endTag = it.href ? `</a>` : `</div>`;
          return `
            ${actionHtml}
              <div class="archive-card-media archive-card-media--jersey">
                <img src="${esc(it.front)}" alt="${esc(it.name)}" loading="lazy" />
              </div>
              <div class="archive-card-body">
                <span class="archive-card-tag">${esc(it.tag)}</span>
                <h3 class="archive-card-title">${esc(it.name)}</h3>
              </div>
            ${endTag}`;
        })
        .join("");

      grid.querySelectorAll("[data-zoom-src]").forEach((el) =>
        el.addEventListener("click", () => openLightbox(el.dataset.zoomSrc, el.dataset.zoomCap))
      );
    }

    filterBtns.forEach((btn) =>
      btn.addEventListener("click", () => {
        currentFilter = btn.dataset.archiveFilter;
        filterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        draw();
      })
    );

    draw();
  }

  // ---------- Thank You Wall ----------
  function initThankYouWall() {
    const listEl = document.querySelector("[data-thank-notes]");
    const formEl = document.querySelector("[data-thank-form]");
    if (!listEl) return;

    function renderNotes() {
      const notes = STORE.getThankNotes();
      listEl.innerHTML = notes
        .map(
          (n) => `
          <article class="thank-note-card">
            <p class="thank-note-quote">“${esc(n.message)}”</p>
            <div class="thank-note-foot">
              <span><strong>${esc(n.name)}</strong> · ${esc(n.hall)}</span>
              <span>${esc(n.jersey)} · ${esc(n.date)}</span>
            </div>
          </article>`
        )
        .join("");
    }

    if (formEl) {
      formEl.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(formEl);
        const message = String(fd.get("message") || "").trim();
        if (!message) {
          showToast("Please write a short thank you message.");
          return;
        }
        STORE.addThankNote({
          name: String(fd.get("name") || ""),
          hall: String(fd.get("hall") || ""),
          jersey: String(fd.get("jersey") || "Collection"),
          message
        });
        formEl.reset();
        renderNotes();
        showToast("Thank you note added to the wall! ♥");
      });
    }

    renderNotes();
  }

  // ---------- Add New Jersey Modal ----------
  function fileToDataURL(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.size) {
        resolve("");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function initAddJerseyModal() {
    const modal = document.querySelector("[data-add-modal]");
    const form = document.querySelector("[data-add-jersey-form]");
    if (!modal || !form) return;

    document.querySelectorAll("[data-open-add-jersey]").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        modal.classList.add("is-open");
      })
    );
    modal.querySelectorAll("[data-close-add-modal]").forEach((btn) =>
      btn.addEventListener("click", () => modal.classList.remove("is-open"))
    );
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("is-open");
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const name = String(fd.get("name") || "").trim();
      const colorLabel = String(fd.get("colorLabel") || "").trim();
      const frontFile = fd.get("frontFile");
      if (!name || !frontFile || !frontFile.size) {
        showToast("Please enter a jersey name and upload a Front image.");
        return;
      }

      const [frontUrl, backUrl, bodyColorUrl, bodyBwUrl, sleeveColorUrl, sleeveBwUrl] = await Promise.all([
        fileToDataURL(frontFile),
        fileToDataURL(fd.get("backFile")),
        fileToDataURL(fd.get("bodyArtColorFile")),
        fileToDataURL(fd.get("bodyArtBwFile")),
        fileToDataURL(fd.get("sleeveArtColorFile")),
        fileToDataURL(fd.get("sleeveArtBwFile"))
      ]);

      const hex1 = String(fd.get("hex1") || "#171512");
      const hex2 = String(fd.get("hex2") || "#f2eee6");
      const id = "custom-" + Date.now();
      const newJersey = {
        id,
        name,
        colorFamily: String(fd.get("colorFamily") || "custom"),
        colorLabel: colorLabel || name,
        subtitle: String(fd.get("subtitle") || "Custom Added Edition"),
        edition: String(fd.get("edition") || "Dhaka College Custom"),
        hall: String(fd.get("hall") || "Custom Archive"),
        description: String(fd.get("description") || "User-added jersey edition saved locally in your studio archive."),
        swatches: [
          { name: "Primary", hex: hex1 },
          { name: "Accent", hex: hex2 }
        ],
        front: frontUrl,
        back: backUrl || frontUrl,
        bodyArt: bodyColorUrl || bodyBwUrl ? {
          color: bodyColorUrl || bodyBwUrl,
          bw: bodyBwUrl || bodyColorUrl,
          title: "Custom Body Artwork",
          dimensions: "Uploaded Sheet"
        } : null,
        variants: [
          {
            id: id + "-v1",
            name: "Main Edition",
            sub: colorLabel || "Custom Design",
            front: frontUrl,
            back: backUrl || frontUrl,
            sleeveArtColor: sleeveColorUrl || sleeveBwUrl || "",
            sleeveArtBw: sleeveBwUrl || sleeveColorUrl || "",
            sleeveTitle: "Custom Sleeve Artwork",
            sleeveDim: "Uploaded Sheet"
          }
        ],
        createdAt: Date.now()
      };

      await STORE.saveCustomJersey(newJersey);
      form.reset();
      modal.classList.remove("is-open");
      await renderArchiveGrid();
      syncThankButtons();
      showToast(`"${name}" added to the Archive!`);
    });
  }

  // ---------- Jersey Detail Page (jersey.html) ----------
  async function initDetailPage() {
    const page = document.querySelector("[data-jersey-detail]");
    if (!page) return;

    const params = new URLSearchParams(window.location.search);
    const id = params.get("id") || "charcoal-black";
    const { all } = await STORE.getAllJerseys();
    const jersey = all.find((j) => j.id === id) || DATA.mainJerseys[0];

    document.title = `${jersey.name} — Dhaka College Jersey Studio`;

    let activeVarIdx = 0;
    let artMode = "color";
    let artScale = "small";

    const frontImg = page.querySelector("[data-detail-front]");
    const backImg = page.querySelector("[data-detail-back]");
    const titleEl = page.querySelector("[data-detail-title]");
    const colorEl = page.querySelector("[data-detail-color]");
    const subEl = page.querySelector("[data-detail-sub]");
    const descEl = page.querySelector("[data-detail-desc]");
    const swatchWrap = page.querySelector("[data-detail-swatches]");
    const varWrap = page.querySelector("[data-detail-variants]");
    const thankBtn = page.querySelector("[data-detail-thank]");
    const view3DBtn = page.querySelector("[data-detail-3d]");
    const artGrid = page.querySelector("[data-detail-art-grid]");
    const deleteBtn = page.querySelector("[data-detail-delete]");

    titleEl.textContent = jersey.name;
    colorEl.textContent = jersey.colorLabel || jersey.name;
    subEl.textContent = jersey.subtitle || "";
    descEl.textContent = jersey.description || "";

    if (thankBtn) {
      thankBtn.dataset.thankId = jersey.id;
    }
    if (view3DBtn) {
      if (jersey.has3D && jersey.url3D) {
        view3DBtn.hidden = false;
        view3DBtn.href = jersey.url3D;
      } else {
        view3DBtn.hidden = true;
      }
    }
    if (deleteBtn && String(jersey.id).startsWith("custom-")) {
      deleteBtn.hidden = false;
      deleteBtn.onclick = async () => {
        await STORE.deleteCustomJersey(jersey.id);
        window.location.href = "archive.html";
      };
    }

    if (swatchWrap && jersey.swatches) {
      swatchWrap.innerHTML = jersey.swatches
        .map(
          (s) => `
          <button type="button" class="swatch-pill" data-copy-hex="${esc(s.hex)}" style="background:rgba(255,255,255,0.06);color:#f4f0e8;border-color:rgba(244,240,232,0.22)">
            <span class="swatch-dot" style="background:${esc(s.hex)}"></span>
            <span>${esc(s.name)} · ${esc(s.hex)}</span>
          </button>`
        )
        .join("");
    }

    function renderVariantAndArt() {
      const variants = jersey.variants || [{ id: "main", name: "Main Edition", sub: jersey.subtitle, front: jersey.front, back: jersey.back }];
      const v = variants[activeVarIdx] || variants[0];

      frontImg.src = v.front;
      backImg.src = v.back || v.front;
      frontImg.parentElement.onclick = () => openLightbox(v.front, `${jersey.name} — ${v.name} (Front)`);
      backImg.parentElement.onclick = () => openLightbox(v.back || v.front, `${jersey.name} — ${v.name} (Back)`);

      if (varWrap) {
        varWrap.innerHTML = variants
          .map(
            (vr, i) => `
            <button type="button" class="detail-variant-btn${i === activeVarIdx ? " is-active" : ""}" data-dvar="${i}">
              <img class="detail-variant-thumb" src="${esc(vr.front)}" alt="" />
              <span>
                <span class="detail-variant-name">${esc(vr.name)}</span>
                <span class="detail-variant-sub">${esc(vr.sub || "")}</span>
              </span>
            </button>`
          )
          .join("");
        varWrap.querySelectorAll("[data-dvar]").forEach((b) =>
          b.addEventListener("click", () => {
            activeVarIdx = Number(b.dataset.dvar);
            renderVariantAndArt();
          })
        );
      }

      if (artGrid) {
        const cards = [];
        if (jersey.bodyArt || v.bodyArtColor) {
          const bSrc =
            artMode === "color"
              ? artScale === "large"
                ? v.bodyArtColorLarge || jersey.bodyArt?.colorLarge || v.bodyArtColor || jersey.bodyArt?.color
                : v.bodyArtColor || jersey.bodyArt?.color
              : artScale === "large"
              ? v.bodyArtBwLarge || jersey.bodyArt?.bwLarge || v.bodyArtBw || jersey.bodyArt?.bw
              : v.bodyArtBw || jersey.bodyArt?.bw;
          if (bSrc) {
            const bTitle =
              artMode === "color" && v.bodyArtTitle
                ? v.bodyArtTitle
                : jersey.bodyArt?.title || v.name;
            const bDim = v.bodyArtDim || jersey.bodyArt?.dimensions || "Print Sheet";
            cards.push({
              title: `Body Artwork — ${bTitle}`,
              meta: `${artMode === "color" ? "Color" : "B&W Vector"} · ${bDim}`,
              src: bSrc
            });
          }
        }
        const sSrc =
          artMode === "color"
            ? artScale === "large" && v.sleeveArtColorLarge
              ? v.sleeveArtColorLarge
              : v.sleeveArtColor
            : artScale === "large" && v.sleeveArtBwLarge
            ? v.sleeveArtBwLarge
            : v.sleeveArtBw;
        if (sSrc) {
          cards.push({
            title: `Sleeve Artwork — ${v.sleeveTitle || v.name}`,
            meta: `${artMode === "color" ? "Color" : "B&W Vector"} · ${v.sleeveDim || "Print Sheet"}`,
            src: sSrc
          });
        }

        if (cards.length) {
          artGrid.innerHTML = cards
            .map(
              (c) => `
              <article class="art-card">
                <div class="art-card-media" data-zoom-src="${esc(c.src)}" data-zoom-cap="${esc(c.title)}">
                  <img src="${esc(c.src)}" alt="${esc(c.title)}" loading="lazy" />
                </div>
                <div class="art-card-body">
                  <div>
                    <h3 class="art-card-title">${esc(c.title)}</h3>
                    <p class="art-card-meta">${esc(c.meta)}</p>
                  </div>
                  <div class="art-card-actions">
                    <button type="button" class="btn-dark-pill" data-zoom-src="${esc(c.src)}" data-zoom-cap="${esc(c.title)}">Zoom</button>
                    <a class="btn-dark-pill" href="${esc(c.src)}" download>Download PNG</a>
                  </div>
                </div>
              </article>`
            )
            .join("");
          artGrid.querySelectorAll("[data-zoom-src]").forEach((el) =>
            el.addEventListener("click", () => openLightbox(el.dataset.zoomSrc, el.dataset.zoomCap))
          );
        } else {
          artGrid.innerHTML = `<p style="color:var(--cream-muted)">No separate artwork sheets attached for this custom entry.</p>`;
        }
      }
      syncThankButtons();
    }

    page.querySelectorAll("[data-detail-art-mode]").forEach((btn) =>
      btn.addEventListener("click", () => {
        artMode = btn.dataset.detailArtMode;
        page.querySelectorAll("[data-detail-art-mode]").forEach((b) => b.classList.toggle("is-active", b === btn));
        renderVariantAndArt();
      })
    );
    page.querySelectorAll("[data-detail-art-scale]").forEach((btn) =>
      btn.addEventListener("click", () => {
        artScale = btn.dataset.detailArtScale;
        page.querySelectorAll("[data-detail-art-scale]").forEach((b) => b.classList.toggle("is-active", b === btn));
        renderVariantAndArt();
      })
    );

    renderVariantAndArt();
  }

  // ---------- Boot ----------
  document.addEventListener("DOMContentLoaded", async () => {
    initShell();
    initHero();
    renderFeaturedJerseys();
    initArtStudio();
    await renderArchiveGrid();
    initThankYouWall();
    initAddJerseyModal();
    await initDetailPage();
    syncThankButtons();
  });
})();
