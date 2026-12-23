/**
 * Main App Orchestrator — Floating Pill Navigation, Swipeable Liquid Glass Bottom Dock,
 * Directional View Transitions, Smooth Modal/Toast Transitions, Theme Sync & Android Back.
 */
(function () {
  const { renderIconFrame, esc, rarityLabel } = window.IconRenderer;
  const TR = window.TextTranslator;

  const PARAM_NAMES = ["HP", "MP", "ATK", "DEF", "MAT", "MDF", "AGI", "LUK"];
  const TABS = ["guide", "codex", "save"];

  const appState = {
    tab: "guide",
    lang: localStorage.getItem("sl_lang") || "vi",
    theme: localStorage.getItem("sl_theme") || "light",
    gameDb: null,
    guideData: null,
    deepGuide: null,
  };

  function applyTheme(theme) {
    appState.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("sl_theme", theme);
    const meta = document.getElementById("metaThemeColor");
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0b101b" : "#eef3f9");
    if (window.AndroidSaveBridge && typeof window.AndroidSaveBridge.setTheme === "function") {
      try { window.AndroidSaveBridge.setTheme(theme); } catch (_) {}
    }
    const sun = document.getElementById("themeIconSun");
    const moon = document.getElementById("themeIconMoon");
    if (sun && moon) {
      sun.style.display = theme === "light" ? "block" : "none";
      moon.style.display = theme === "dark" ? "block" : "none";
    }
  }

  function toast(msg, kind = "ok") {
    const stack = document.getElementById("toastStack");
    if (!stack) return;
    // Cap stack to 2 toasts so rapid taps feel clean
    while (stack.children.length >= 2) stack.firstElementChild.remove();
    const el = document.createElement("div");
    el.className = `toast glass-chrome ${kind}`;
    el.textContent = msg;
    stack.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-shown"));
    setTimeout(() => {
      el.classList.remove("is-shown");
      setTimeout(() => el.remove(), 210);
    }, 2600);
  }

  function openModal(el) {
    if (!el) return;
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add("is-open"));
  }

  function closeModal(el) {
    if (!el || el.hidden) return;
    el.classList.remove("is-open");
    setTimeout(() => {
      if (!el.classList.contains("is-open")) el.hidden = true;
    }, 190);
  }

  function movePillIndicator() {
    // Desktop pill indicator
    const active = document.querySelector(`.nav-pill[data-tab="${appState.tab}"]`);
    const indicator = document.getElementById("navPillIndicator");
    if (active && indicator && active.offsetWidth > 0) {
      indicator.style.width = `${active.offsetWidth}px`;
      indicator.style.transform = `translate3d(${active.offsetLeft - 4}px, 0, 0)`;
    }
    // Mobile sliding dock indicator
    moveMobileIndicator(TABS.indexOf(appState.tab));
  }

  function moveMobileIndicator(idx, dragOffsetPx = 0, dragging = false) {
    const dock = document.getElementById("mobileBottomDock");
    const ind = document.getElementById("mobileTabIndicator");
    if (!dock || !ind) return;
    const dockW = dock.clientWidth;
    if (dockW <= 0) return;
    const pad = 5;
    const gap = 4;
    const slotW = (dockW - pad * 2 - gap * 2) / 3;
    const baseX = idx * (slotW + gap);
    const maxX = 2 * (slotW + gap);
    const x = Math.max(0, Math.min(maxX, baseX + dragOffsetPx));
    ind.classList.toggle("is-dragging", dragging);
    ind.style.width = `${slotW}px`;
    ind.style.transform = dragging
      ? `translate3d(${x}px, 0, 0) scale(1.04)`
      : `translate3d(${x}px, 0, 0)`;
  }

  function initMobileDockSwipe() {
    const dock = document.getElementById("mobileBottomDock");
    if (!dock) return;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startIdx = 0;
    let isSwiping = false;
    let lastTargetIdx = 0;

    dock.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      startIdx = TABS.indexOf(appState.tab);
      lastTargetIdx = startIdx;
      isSwiping = false;
    });

    dock.addEventListener("pointermove", (e) => {
      if (pointerId !== e.pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!isSwiping) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          isSwiping = true;
          try { dock.setPointerCapture(pointerId); } catch (_) {}
        } else if (Math.abs(dy) > 14) {
          pointerId = null;
          return;
        } else {
          return;
        }
      }
      const dockW = dock.clientWidth;
      const slotStep = (dockW - 10 - 8) / 3 + 4;
      moveMobileIndicator(startIdx, dx, true);
      const projected = Math.round((startIdx * slotStep + dx) / slotStep);
      const clamped = Math.max(0, Math.min(2, projected));
      if (clamped !== lastTargetIdx) {
        lastTargetIdx = clamped;
        dock.querySelectorAll(".mobile-tab").forEach((btn, bi) => {
          btn.classList.toggle("active", bi === clamped);
        });
      }
    });

    function finishSwipe(e) {
      if (pointerId !== e.pointerId) return;
      const dx = e.clientX - startX;
      const wasSwiping = isSwiping;
      pointerId = null;
      isSwiping = false;
      try { dock.releasePointerCapture(e.pointerId); } catch (_) {}
      if (!wasSwiping) return;

      // Suppress trailing click event on button after swipe
      const suppressClick = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      dock.addEventListener("click", suppressClick, { capture: true, once: true });
      setTimeout(() => dock.removeEventListener("click", suppressClick, { capture: true }), 80);

      let nextIdx = lastTargetIdx;
      // Also honor quick directional flick even if < half a slot
      if (nextIdx === startIdx && Math.abs(dx) > 28) {
        nextIdx = Math.max(0, Math.min(2, startIdx + (dx > 0 ? 1 : -1)));
      }
      if (nextIdx !== startIdx) {
        switchTab(TABS[nextIdx]);
      } else {
        moveMobileIndicator(startIdx, 0, false);
        dock.querySelectorAll(".mobile-tab").forEach((btn, bi) => {
          btn.classList.toggle("active", bi === startIdx);
        });
      }
    }

    dock.addEventListener("pointerup", finishSwipe);
    dock.addEventListener("pointercancel", () => {
      if (pointerId === null) return;
      pointerId = null;
      isSwiping = false;
      moveMobileIndicator(TABS.indexOf(appState.tab), 0, false);
    });
  }

  function getCtx() {
    return {
      gameDb: appState.gameDb,
      guideData: appState.guideData,
      deepGuide: appState.deepGuide,
      lang: appState.lang,
      toast,
      reloadData: loadAllData,
      openGameItemDetail,
      quickAddToSave,
      onDirtyChange: () => {},
    };
  }

  function renderActiveView(direction = 0) {
    document.querySelectorAll(".view").forEach((v) => {
      v.classList.remove("active", "slide-from-right", "slide-from-left");
    });
    document.querySelectorAll(".nav-pill, .mobile-tab").forEach((p) => {
      const on = p.dataset.tab === appState.tab;
      p.classList.toggle("active", on);
      p.setAttribute("aria-selected", on ? "true" : "false");
    });
    movePillIndicator();

    const target = document.getElementById(`view-${appState.tab}`);
    if (!target) return;
    target.classList.add("active");
    if (direction > 0) target.classList.add("slide-from-right");
    else if (direction < 0) target.classList.add("slide-from-left");

    const ctx = getCtx();
    if (appState.tab === "guide") window.GuideView.render(target, ctx);
    else if (appState.tab === "codex") window.CodexView.render(target, ctx);
    else if (appState.tab === "save") window.SaveEditor.render(target, ctx);
  }

  function switchTab(tab) {
    const prevIdx = TABS.indexOf(appState.tab);
    const nextIdx = TABS.indexOf(tab);
    if (prevIdx === nextIdx) return;
    appState.tab = tab;
    renderActiveView(nextIdx > prevIdx ? 1 : -1);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function findGameObj(kind, id) {
    if (!appState.gameDb) return null;
    const key = kind === "item" ? "items" : kind === "weapon" ? "weapons" : kind === "armor" ? "armors" : kind === "state" ? "states" : "skills";
    return (appState.gameDb[key] || []).find((x) => Number(x.id) === Number(id)) || null;
  }

  async function quickAddToSave(kind, id) {
    try {
      await window.SaveEditor.addItemOrEquip(kind, id, 1, getCtx());
    } catch (err) {
      toast("Lỗi thêm vào save: " + err.message, "err");
    }
  }

  function lookupGuideExtra(kind, id, lang) {
    if (!appState.guideData || !Array.isArray(appState.guideData.pages)) return { guideEffect: "", ingredients: [], usedInDishes: [] };
    let guideEffect = "";
    let ingredients = [];
    const usedInDishes = [];
    for (const page of appState.guideData.pages) {
      if (page.type !== "items" && page.type !== "dish") continue;
      for (const sec of page.sections || []) {
        for (const e of sec.entries || []) {
          const m = e.matchedGameItem;
          if (m && m.kind === kind && Number(m.id) === Number(id)) {
            const ld = (e.langs && (e.langs[lang] || e.langs.vi || e.langs.en)) || {};
            if (!guideEffect && ld.effect) guideEffect = ld.effect;
            if (!ingredients.length && Array.isArray(e.ingredients) && e.ingredients.length) {
              ingredients = e.ingredients;
            }
          }
          if (kind === "item" && page.type === "dish" && Array.isArray(e.ingredients)) {
            const usesIt = e.ingredients.some((ig) => ig.matchedGameItem && ig.matchedGameItem.kind === "item" && Number(ig.matchedGameItem.id) === Number(id));
            if (usesIt && m && m.kind === "item") {
              const ld = (e.langs && (e.langs[lang] || e.langs.vi || e.langs.en)) || {};
              if (!usedInDishes.some((x) => x.id === Number(m.id))) {
                usedInDishes.push({ id: Number(m.id), iconIndex: m.iconIndex, rarityColor: m.rarityColor, name: ld.name || m.vnName || `#${m.id}` });
              }
            }
          }
        }
      }
    }
    return { guideEffect, ingredients, usedInDishes };
  }

  function openGameItemDetail(kind, id, extra = "") {
    const obj = findGameObj(kind, id);
    if (!obj) return;
    const lang = appState.lang;
    const opts = typeof extra === "string" ? { guideEffect: extra } : (extra || {});
    let guideEffect = opts.guideEffect || "";
    let ingredients = Array.isArray(opts.ingredients) ? opts.ingredients : [];
    const auto = lookupGuideExtra(kind, id, lang);
    if (!guideEffect) guideEffect = auto.guideEffect;
    if (!ingredients.length) ingredients = auto.ingredients;
    const usedInDishes = auto.usedInDishes || [];

    const modal = document.getElementById("detailModal");
    const body = document.getElementById("detailModalBody");
    const title = obj.names?.[lang] || obj.names?.vi || obj.names?.en || obj.rawName;
    const desc = obj.desc?.[lang] || obj.desc?.vi || obj.desc?.en || "";
    const ability = obj.ability?.[lang] || obj.ability?.vi || obj.ability?.en || "";
    const sub = obj.subtitle?.[lang] || obj.subtitle?.vi || "";
    const canAdd = (kind === "item" || kind === "weapon" || kind === "armor") && Number(obj.iconIndex || 0) > 0;

    const recipeHtml = ingredients.length
      ? `<div class="detail-section">
          <h4>Công thức nấu ăn (Nguyên liệu)</h4>
          <div class="recipe-grid">
            ${ingredients.map((ig) => {
              const im = ig.matchedGameItem;
              const iname = (ig.names && (ig.names[lang] || ig.names.vi || ig.names.en)) || (im ? im.vnName : "");
              if (!iname) return "";
              const clickAttr = im ? `data-open-ing="${im.kind}:${im.id}"` : "";
              return `<div class="recipe-item ${im ? "clickable" : ""}" ${clickAttr}>
                ${renderIconFrame(im ? im.iconIndex : 0, 24, im ? im.rarityColor : "#94a3b8", "sm")}
                <div style="min-width:0">
                  <div class="owned-item-name" style="font-size:12.5px">${esc(iname)}</div>
                  ${im ? `<div class="item-card-sub">#${im.id}</div>` : ""}
                </div>
              </div>`;
            }).join("")}
          </div>
        </div>`
      : "";

    const usedInHtml = usedInDishes.length
      ? `<div class="detail-section">
          <h4>Dùng để nấu các món (${usedInDishes.length})</h4>
          <div class="recipe-grid">
            ${usedInDishes.map((d) => `
              <div class="recipe-item clickable" data-open-ing="item:${d.id}">
                ${renderIconFrame(d.iconIndex || 0, 24, d.rarityColor || "#94a3b8", "sm")}
                <div style="min-width:0">
                  <div class="owned-item-name" style="font-size:12.5px">${esc(d.name)}</div>
                  <div class="item-card-sub">#${d.id}</div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>`
      : "";

    const statsHtml = Array.isArray(obj.params) && obj.params.some((v) => v !== 0)
      ? `<div class="detail-section"><h4>Thuộc tính gốc</h4><div class="stat-chips">${obj.params.map((v, i) => v ? `<div class="stat-chip"><div class="k">${PARAM_NAMES[i]}</div><div class="v">${v > 0 ? "+" : ""}${v}</div></div>` : "").join("")}</div></div>`
      : "";

    const metaPills = [];
    metaPills.push(`<span class="badge">${kind.toUpperCase()} #${obj.id}</span>`);
    if (obj.rarityTier > 0) metaPills.push(`<span class="badge rarity" style="--rarity-color:${obj.rarityColor}"><span class="rarity-dot" style="background:${obj.rarityColor}"></span>${esc(rarityLabel(obj.rarityTier, lang))}</span>`);
    if (obj.price > 0) metaPills.push(`<span class="badge">${obj.price.toLocaleString()} G</span>`);
    if (obj.unbreakable) metaPills.push(`<span class="badge success">Bất hoại</span>`);
    else if (obj.durability) metaPills.push(`<span class="badge">Độ bền ${obj.durability}</span>`);

    const renderDetailSection = (heading, text, extraStyle = "") => {
      if (!text) return "";
      const trBtn = TR ? TR.renderButton(text, lang, false) : "";
      return `
        <div class="detail-section" data-tr-block>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:${heading ? "6px" : "2px"}">
            ${heading ? `<h4 style="margin:0">${heading}</h4>` : "<span></span>"}
            ${trBtn}
          </div>
          <div class="detail-text" ${extraStyle ? `style="${extraStyle}"` : ""}>${esc(text)}</div>
        </div>
      `;
    };

    const titleTrBtn = TR ? TR.renderButton(title, lang, false) : "";

    body.innerHTML = `
      <div class="detail-head" data-tr-block>
        ${renderIconFrame(obj.iconIndex, 54, obj.rarityColor, "lg")}
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h2>${esc(title)}</h2>
            ${titleTrBtn}
          </div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px">${esc([obj.names?.en, obj.names?.cn, obj.names?.ja].filter((x) => x && x !== title).slice(0, 2).join(" · "))}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${metaPills.join("")}</div>
        </div>
      </div>

      ${recipeHtml}
      ${usedInHtml}
      ${renderDetailSection("", sub, "font-style:italic")}
      ${renderDetailSection("Hiệu ứng (guide.nlch.io)", guideEffect)}
      ${renderDetailSection("Kỹ năng / Công dụng trong game", ability)}
      ${renderDetailSection("Mô tả trong game", desc)}
      ${statsHtml}
      ${obj.lootPools && obj.lootPools.length ? `<div class="detail-section"><h4>Loot Pool</h4><div class="item-pills">${obj.lootPools.map((p) => `<span class="badge">${esc(p)}</span>`).join("")}</div></div>` : ""}

      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;padding-top:14px;border-top:1px solid var(--divider)">
        ${canAdd ? `<button class="glass-btn primary" id="modalAddSaveBtn">+ Thêm vào Save đang mở</button>` : ""}
        <button class="glass-btn" id="modalDoneBtn">Đóng</button>
      </div>
    `;

    openModal(modal);
    if (TR) TR.bind(body, toast);
    const addBtn = body.querySelector("#modalAddSaveBtn");
    if (addBtn) addBtn.addEventListener("click", async () => { await quickAddToSave(kind, id); closeModal(modal); });
    body.querySelector("#modalDoneBtn").addEventListener("click", () => closeModal(modal));
    body.querySelectorAll("[data-open-ing]").forEach((el) => {
      el.addEventListener("click", () => {
        const [ik, iid] = el.dataset.openIng.split(":");
        openGameItemDetail(ik, Number(iid));
      });
    });
  }

  function openSearch() {
    const modal = document.getElementById("searchModal");
    const input = document.getElementById("globalSearchInput");
    openModal(modal);
    input.value = "";
    renderSearchResults("");
    setTimeout(() => input.focus(), 40);
  }

  function renderSearchResults(query) {
    const resEl = document.getElementById("globalSearchResults");
    const q = query.trim().toLowerCase();
    const hits = [];
    const lang = appState.lang;

    if (appState.gameDb) {
      ["items", "weapons", "armors", "states"].forEach((key) => {
        for (const it of appState.gameDb[key] || []) {
          const hay = `${it.id} ${it.rawName} ${it.names.vi} ${it.names.en} ${it.names.cn}`.toLowerCase();
          if (!q || hay.includes(q)) {
            hits.push({
              type: "game",
              kind: it.kind,
              id: it.id,
              iconIndex: it.iconIndex,
              color: it.rarityColor,
              title: it.names[lang] || it.names.vi || it.names.en,
              sub: `${it.kind.toUpperCase()} #${it.id} · ${it.names.en || ""}`,
            });
            if (hits.length >= 28) return;
          }
        }
      });
    }

    if (appState.deepGuide && Array.isArray(appState.deepGuide.pages) && q.length >= 2 && hits.length < 40) {
      for (const page of appState.deepGuide.pages) {
        for (const sec of page.sections || []) {
          for (const card of sec.cards || []) {
            const hay = [card.title, card.location, card.condition, card.summary, ...(card.steps || [])].filter(Boolean).join(" ").toLowerCase();
            if (hay.includes(q)) {
              hits.push({
                type: "guide",
                pageId: page.id,
                title: card.title,
                sub: `Bí kíp · ${page.title?.[lang] || page.title?.vi || page.id}`,
              });
              if (hits.length >= 42) break;
            }
          }
          if (hits.length >= 42) break;
        }
        if (hits.length >= 42) break;
      }
    }

    if (appState.guideData && q.length >= 2 && hits.length < 40) {
      for (const page of appState.guideData.pages || []) {
        if (page.type !== "events") continue;
        for (const sec of page.sections || []) {
          for (const e of sec.entries || []) {
            const ld = (e.langs && (e.langs[lang] || e.langs.en)) || {};
            if (`${ld.code} ${ld.name} ${ld.desc}`.toLowerCase().includes(q)) {
              hits.push({
                type: "guide",
                pageId: page.id,
                title: `${ld.code ? ld.code + " · " : ""}${ld.name || ""}`,
                sub: `${page.title[lang] || page.id} · ${(ld.desc || "").slice(0, 70)}`,
              });
              if (hits.length >= 42) break;
            }
          }
        }
      }
    }

    if (!hits.length) {
      resEl.innerHTML = `<div class="empty-state" style="padding:28px">Không có kết quả cho "<strong>${esc(query)}</strong>".</div>`;
      return;
    }

    resEl.innerHTML = hits.map((h) => `
      <div class="search-result-item" data-sr-type="${h.type}" data-sr-kind="${h.kind || ""}" data-sr-id="${h.id || ""}" data-sr-page="${h.pageId || ""}">
        ${h.type === "game" ? renderIconFrame(h.iconIndex, 24, h.color, "sm") : `<span class="badge accent">Event</span>`}
        <div style="flex:1;min-width:0">
          <div class="owned-item-name">${esc(h.title)}</div>
          <div class="item-card-sub">${esc(h.sub)}</div>
        </div>
      </div>
    `).join("");

    resEl.querySelectorAll(".search-result-item").forEach((el) => {
      el.addEventListener("click", () => {
        closeModal(document.getElementById("searchModal"));
        if (el.dataset.srType === "game") {
          openGameItemDetail(el.dataset.srKind, Number(el.dataset.srId));
        } else {
          window.GuideView.setPage(el.dataset.srPage);
          switchTab("guide");
        }
      });
    });
  }

  async function loadAllData() {
    const [dbRes, guideRes, deepRes] = await Promise.all([
      fetch("./data/game-db.json"),
      fetch("./data/guide-data.json"),
      fetch("./data/deep-guide.json").catch(() => null),
    ]);
    appState.gameDb = await dbRes.json();
    appState.guideData = await guideRes.json();
    appState.deepGuide = deepRes && deepRes.ok ? await deepRes.json() : null;
    window.IconRenderer.configure(appState.gameDb.native64Ids);
    renderActiveView(0);
  }

  async function init() {
    applyTheme(appState.theme);
    const langSel = document.getElementById("langSelect");
    langSel.value = appState.lang;
    langSel.addEventListener("change", () => {
      appState.lang = langSel.value;
      localStorage.setItem("sl_lang", appState.lang);
      renderActiveView(0);
    });

    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      applyTheme(appState.theme === "light" ? "dark" : "light");
    });

    document.getElementById("navBrand").addEventListener("click", () => switchTab("guide"));
    document.querySelectorAll(".nav-pill, .mobile-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    initMobileDockSwipe();
    initOverscrollBounce();
    window.addEventListener("resize", movePillIndicator);

    window.__handleAndroidBack = function () {
      const sm = document.getElementById("searchModal");
      const dm = document.getElementById("detailModal");
      if (sm && !sm.hidden) { closeModal(sm); return true; }
      if (dm && !dm.hidden) { closeModal(dm); return true; }
      if (appState.tab !== "guide") { switchTab("guide"); return true; }
      return false;
    };

    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href^='http']");
      if (a && window.AndroidSaveBridge && typeof window.AndroidSaveBridge.openExternalUrl === "function") {
        e.preventDefault();
        window.AndroidSaveBridge.openExternalUrl(a.href);
      }
    });

    document.getElementById("globalSearchBtn").addEventListener("click", openSearch);
    document.getElementById("searchCloseBtn").addEventListener("click", () => closeModal(document.getElementById("searchModal")));
    document.getElementById("globalSearchInput").addEventListener("input", (e) => renderSearchResults(e.target.value));
    document.getElementById("searchModal").addEventListener("click", (e) => {
      if (e.target.id === "searchModal") closeModal(e.target);
    });

    document.getElementById("detailCloseBtn").addEventListener("click", () => closeModal(document.getElementById("detailModal")));
    document.getElementById("detailModal").addEventListener("click", (e) => {
      if (e.target.id === "detailModal") closeModal(e.target);
    });

    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (e.key === "Escape") {
        closeModal(document.getElementById("searchModal"));
        closeModal(document.getElementById("detailModal"));
        return;
      }
      if ((e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) && !["INPUT", "TEXTAREA", "SELECT"].includes(tag)) {
        e.preventDefault();
        openSearch();
      }
    });

    try {
      await loadAllData();
    } catch (err) {
      toast("Lỗi tải dữ liệu: " + err.message, "err");
    } finally {
      const loader = document.getElementById("appLoader");
      if (loader) {
        loader.classList.add("hidden");
        setTimeout(() => loader.remove(), 260);
      }
      requestAnimationFrame(movePillIndicator);
    }
  }

  /**
   * Apple-style fluid rubber-band overscroll bounce at top & bottom boundaries.
   * Supports:
   * 1. Direct touch pull at scroll top/bottom with progressive Apple rubberband() resistance
   * 2. Fast momentum fling hitting top/bottom edge (elastic impulse + smooth spring return)
   * 3. Desktop mouse wheel / trackpad overscroll bounce
   * Composite-only translate3d on .app-shell; clears transform when settled so position:sticky stays crisp.
   */
  function initOverscrollBounce() {
    const shell = document.querySelector(".app-shell");
    if (!shell) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const MAX_PULL = 74;
    let y = 0;
    let v = 0;
    let rafId = 0;
    let lastTick = 0;
    let pulling = false;
    let touchActive = false;
    let startY = 0;
    let startX = 0;
    let pullOriginY = 0;
    let pullDir = 0; // +1 pulling down at top, -1 pulling up at bottom
    let wheelTimer = 0;

    // Velocity tracking for momentum edge hit
    let lastScrollY = window.scrollY;
    let lastScrollT = performance.now();
    let scrollVel = 0; // px/ms
    let lastBounceT = 0;

    function rubberband(overshoot, dim = 260, c = 0.55) {
      const sign = overshoot < 0 ? -1 : 1;
      const abs = Math.abs(overshoot);
      const val = (abs * dim * c) / (dim + c * abs);
      return sign * Math.min(MAX_PULL, val);
    }

    function maxScrollY() {
      return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function modalOrInnerScrollTarget(el, dir = 0) {
      if (!el || !el.closest) return false;
      if (el.closest(".modal-backdrop:not([hidden])")) return true;
      const scroller = el.closest(".picker-grid:not(.is-expanded)");
      if (scroller && scroller.scrollHeight > scroller.clientHeight + 2) {
        // Allow outer page scroll/bounce when inner picker-grid is already at its top or bottom boundary!
        const atTop = scroller.scrollTop <= 0;
        const atBot = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
        if (dir > 0 && atTop) return false;
        if (dir < 0 && atBot) return false;
        if (dir !== 0) return true;
      }
      return false;
    }

    function applyOffset(val) {
      if (Math.abs(val) < 0.15) {
        shell.style.transform = "";
        shell.style.willChange = "";
      } else {
        shell.style.willChange = "transform";
        shell.style.transform = `translate3d(0, ${val.toFixed(2)}px, 0)`;
      }
    }

    function startSpring(initialVel = 0) {
      if (initialVel) v = initialVel;
      if (rafId) return;
      lastTick = performance.now();
      const stiffness = 310;
      const damping = 24;

      const step = (now) => {
        const dt = Math.min(0.032, Math.max(0.004, (now - lastTick) / 1000));
        lastTick = now;
        const accel = -stiffness * y - damping * v;
        v += accel * dt;
        y += v * dt;

        if (Math.abs(y) < 0.25 && Math.abs(v) < 1.8) {
          y = 0;
          v = 0;
          rafId = 0;
          applyOffset(0);
          return;
        }
        applyOffset(y);
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    }

    function triggerEdgeImpulse(direction, speedPxPerMs) {
      const now = performance.now();
      if (now - lastBounceT < 260) return;
      lastBounceT = now;
      // direction: +1 (hit top, bounce down), -1 (hit bottom, bounce up)
      const mag = Math.min(40, Math.max(14, speedPxPerMs * 15));
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      // Give velocity impulse so the shell visibly stretches past edge and springs smoothly back!
      v = direction * mag * 14;
      startSpring();
    }

    // 1. High-velocity scroll slamming into top or bottom edge
    window.addEventListener("scroll", () => {
      const now = performance.now();
      const curY = window.scrollY;
      const dt = Math.max(1, now - lastScrollT);
      const dy = curY - lastScrollY;
      if (dt < 120 && Math.abs(dy) > 0) {
        const instV = dy / dt; // px/ms (+ downward, - upward)
        scrollVel = scrollVel * 0.45 + instV * 0.55;
      } else if (dt >= 120) {
        scrollVel = 0;
      }

      const maxS = maxScrollY();
      if (!pulling && maxS > 60) {
        if (curY <= 0 && lastScrollY > 0 && scrollVel < -0.75) {
          triggerEdgeImpulse(+1, Math.abs(scrollVel));
          scrollVel = 0;
        } else if (curY >= maxS - 1 && lastScrollY < maxS - 1 && scrollVel > 0.75) {
          triggerEdgeImpulse(-1, Math.abs(scrollVel));
          scrollVel = 0;
        }
      }
      lastScrollY = curY;
      lastScrollT = now;
    }, { passive: true });

    // 2. Direct touch rubber-band pull at top/bottom boundary (interruptible mid-spring!)
    let touchTarget = null;
    window.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || (e.target && e.target.closest && e.target.closest(".modal-backdrop:not([hidden])"))) return;
      touchActive = true;
      touchTarget = e.target;
      pulling = false;
      pullDir = 0;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      pullOriginY = startY;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (!touchActive || e.touches.length !== 1) return;
      const cy = e.touches[0].clientY;
      const cx = e.touches[0].clientX;
      const totalDy = cy - startY;
      const totalDx = cx - startX;

      if (!pulling) {
        if (Math.abs(totalDx) > Math.abs(totalDy) && Math.abs(totalDx) > 10) {
          touchActive = false;
          return;
        }
        const dir = totalDy > 0 ? +1 : -1;
        if (modalOrInnerScrollTarget(touchTarget, dir)) return;
        const curScroll = window.scrollY;
        const maxS = maxScrollY();
        if (curScroll <= 0 && totalDy > 6) {
          pulling = true;
          pullDir = +1;
          pullOriginY = cy;
        } else if (curScroll >= maxS - 1 && totalDy < -6) {
          pulling = true;
          pullDir = -1;
          pullOriginY = cy;
        }
      }

      if (pulling) {
        const delta = cy - pullOriginY;
        if ((pullDir === 1 && delta <= 0) || (pullDir === -1 && delta >= 0)) {
          pulling = false;
          y = 0;
          applyOffset(0);
          return;
        }
        y = rubberband(delta);
        applyOffset(y);
      }
    }, { passive: true });

    function finishTouch() {
      if (!touchActive) return;
      touchActive = false;
      if (pulling || Math.abs(y) > 0.2) {
        pulling = false;
        startSpring();
      }
    }
    window.addEventListener("touchend", finishTouch, { passive: true });
    window.addEventListener("touchcancel", finishTouch, { passive: true });

    // 3. Desktop wheel / trackpad overscroll bounce
    window.addEventListener("wheel", (e) => {
      const dir = e.deltaY < 0 ? +1 : -1;
      if (modalOrInnerScrollTarget(e.target, dir)) return;
      const curScroll = window.scrollY;
      const maxS = maxScrollY();
      const atTop = curScroll <= 0 && e.deltaY < 0;
      const atBot = curScroll >= maxS - 1 && e.deltaY > 0;
      if (!atTop && !atBot) return;

      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      const rawStep = -e.deltaY * 0.28;
      y = Math.max(-MAX_PULL * 0.65, Math.min(MAX_PULL * 0.65, y + rawStep));
      v = 0;
      applyOffset(y);
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => startSpring(), 85);
    }, { passive: true });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
