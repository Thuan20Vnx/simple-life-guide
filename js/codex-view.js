/**
 * Game Codex View — Reorganized with dedicated Cooking & Ingredients menus,
 * contextual sub-filters, zero scroll-jump surgical tab switching,
 * inline Vietnamese translation buttons, and 1-click "+ Save".
 */
(function () {
  const { renderIconFrame, renderIconHtml, esc, rarityLabel } = window.IconRenderer;
  const TR = window.TextTranslator;

  const state = {
    tab: "dishes", // dishes | ingredients | items | weapons | armors | states | skills | achievements
    query: "",
    rarityFilter: "all",
    subFilter: "all",
  };

  const TABS = [
    { id: "dishes", label: "Nấu ăn & Công thức" },
    { id: "ingredients", label: "Nguyên liệu" },
    { id: "items", label: "Vật phẩm" },
    { id: "weapons", label: "Vũ khí" },
    { id: "armors", label: "Trang bị" },
    { id: "states", label: "Trạng thái" },
    { id: "skills", label: "Kỹ năng" },
    { id: "achievements", label: "Thành tựu" },
  ];

  const ITEM_SUBFILTERS = [
    ["all", "Tất cả"],
    ["consumable", "Tiêu hao"],
    ["dish", "Món ăn"],
    ["ingredient", "Nguyên liệu"],
    ["tarot", "Tarot"],
    ["polaroid", "Polaroid"],
    ["material", "Vật liệu"],
    ["key", "Sự kiện / Khác"],
  ];

  const WEAPON_SUBFILTERS = [
    ["all", "Tất cả"],
    ["melee_sharp", "Cận chiến (Sắc)"],
    ["melee_blunt", "Cận chiến (Cùn)"],
    ["bow", "Cung"],
    ["thrown", "Ám khí"],
    ["staff", "Trượng phép"],
  ];

  const ARMOR_SUBFILTERS = [
    ["all", "Tất cả"],
    ["brother", "Anh trai"],
    ["sister", "Em gái"],
    ["zako", "Chế độ Gà mờ"],
  ];

  const PARAM_NAMES = ["HP", "MP", "ATK", "DEF", "MAT", "MDF", "AGI", "LUK"];

  let recipeByItemId = new Map();
  let dishesByIngredientId = new Map();
  let cachedGuideRef = null;

  function ensureRecipeMaps(guideData) {
    if (cachedGuideRef === guideData) return;
    cachedGuideRef = guideData;
    recipeByItemId = new Map();
    dishesByIngredientId = new Map();
    if (!guideData || !Array.isArray(guideData.pages)) return;
    for (const p of guideData.pages) {
      if (p.type !== "dish") continue;
      for (const sec of p.sections || []) {
        for (const e of sec.entries || []) {
          const m = e.matchedGameItem;
          const ings = Array.isArray(e.ingredients) ? e.ingredients : [];
          if (m && m.kind === "item" && m.id) {
            recipeByItemId.set(Number(m.id), { ingredients: ings, langs: e.langs || {} });
            for (const ig of ings) {
              const im = ig.matchedGameItem;
              if (im && im.kind === "item" && im.id) {
                const iid = Number(im.id);
                if (!dishesByIngredientId.has(iid)) dishesByIngredientId.set(iid, []);
                const arr = dishesByIngredientId.get(iid);
                if (!arr.some((x) => x.id === Number(m.id))) {
                  arr.push({ id: Number(m.id), name: (e.langs?.vi?.name) || m.vnName || `#${m.id}` });
                }
              }
            }
          }
        }
      }
    }
  }

  function getTabCollection(gameDb, tabId) {
    if (!gameDb) return [];
    const hasIcon = (x) => Boolean(x && Number(x.iconIndex || 0) > 0);
    if (tabId === "dishes") return (gameDb.items || []).filter((x) => hasIcon(x) && x.itemCategory === "dish");
    if (tabId === "ingredients") return (gameDb.items || []).filter((x) => hasIcon(x) && x.itemCategory === "ingredient");
    if (tabId === "items" || tabId === "weapons" || tabId === "armors") {
      return (gameDb[tabId] || []).filter(hasIcon);
    }
    if (tabId === "achievements") {
      const a = gameDb.achievements || {};
      return Array.isArray(a) ? a : Object.values(a);
    }
    return gameDb[tabId] || [];
  }

  function getFilteredList(gameDb, lang) {
    const rawList = getTabCollection(gameDb, state.tab);
    const q = state.query.trim().toLowerCase();

    if (state.tab === "achievements") {
      return {
        total: rawList.length,
        list: rawList.filter((a) => {
          if (!q) return true;
          const loc = a[lang] || a.vi || a.en || {};
          return `${a.key || ""} ${loc.name || ""} ${loc.desc || ""} ${loc.description || ""}`.toLowerCase().includes(q);
        }),
      };
    }

    const list = rawList.filter((item) => {
      if (state.rarityFilter !== "all" && String(item.rarityTier ?? 0) !== String(state.rarityFilter)) return false;
      if (state.subFilter !== "all") {
        if (state.tab === "items") {
          const cat = item.itemCategory || "key";
          if (state.subFilter === "key") {
            if (cat !== "key" && cat !== "misc") return false;
          } else if (cat !== state.subFilter) return false;
        } else if (state.tab === "weapons") {
          if ((item.weaponGroup || "other") !== state.subFilter) return false;
        } else if (state.tab === "armors") {
          if ((item.armorGroup || "other") !== state.subFilter) return false;
        }
      }
      if (!q) return true;
      const rec = state.tab === "dishes" ? recipeByItemId.get(Number(item.id)) : null;
      const ingText = rec ? (rec.ingredients || []).map((ig) => `${ig.names?.vi || ""} ${ig.names?.en || ""}`).join(" ") : "";
      const hay = [
        item.id,
        item.rawName,
        item.names?.vi, item.names?.en, item.names?.cn, item.names?.ja,
        item.desc?.vi, item.desc?.en,
        item.ability?.vi, item.ability?.en,
        (item.lootPools || []).join(" "),
        (item.ingredientTags || []).join(" "),
        ingText,
      ].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
    return { total: rawList.length, list };
  }

  function renderSubFilterBar() {
    const showRarity = state.tab !== "achievements" && state.tab !== "states" && state.tab !== "skills";
    const subDefs = state.tab === "items" ? ITEM_SUBFILTERS
      : state.tab === "weapons" ? WEAPON_SUBFILTERS
      : state.tab === "armors" ? ARMOR_SUBFILTERS
      : null;

    if (!subDefs && !showRarity) return "";
    return `
      <div class="filter-strip">
        ${subDefs ? `
          <div class="chip-row scroll-chips">
            ${subDefs.map(([id, lbl]) => `
              <button class="chip-btn ${state.subFilter === id ? "active" : ""}" data-codex-sub="${id}">${lbl}</button>
            `).join("")}
          </div>
        ` : ""}
        ${showRarity ? `
          <div class="chip-row scroll-chips">
            <button class="chip-btn ${state.rarityFilter === "all" ? "active" : ""}" data-cr="all">Mọi phẩm chất</button>
            ${[
              [0, "Thường", "#94a3b8"],
              [1, "Lam", "#0ea5e9"],
              [2, "Tím", "#9b51e0"],
              [3, "Hồng", "#e84cd5"],
              [4, "Hoàng kim", "#e5b81b"],
              [5, "Đỏ", "#ff4d4f"],
            ].map(([t, label, col]) => `
              <button class="chip-btn ${String(state.rarityFilter) === String(t) ? "active" : ""}" data-cr="${t}">
                <span class="rarity-dot" style="background:${col}"></span>${label}
              </button>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderCardsMarkup(ctx) {
    const { gameDb, lang } = ctx;
    const { total, list } = getFilteredList(gameDb, lang);

    if (list.length === 0) {
      return { total, shown: 0, html: `<div class="empty-state glass-surface">Không tìm thấy mục phù hợp với từ khóa hoặc bộ lọc.</div>` };
    }

    if (state.tab === "achievements") {
      return {
        total,
        shown: list.length,
        html: `
          <div class="cards-grid compact">
            ${list.map((a, idx) => {
              const loc = a[lang] || a.vi || a.en || {};
              const name = loc.name || a.en?.name || a.key || `Thành tựu #${idx + 1}`;
              const desc = loc.desc || loc.description || a.en?.desc || a.en?.description || "";
              const trBtn = TR ? TR.renderButton([name, desc].filter(Boolean).join("\n"), lang, true) : "";
              return `
                <article class="achv-card glass-surface" data-tr-block>
                  <div class="achv-num">${idx + 1}</div>
                  <div class="achv-body">
                    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
                      <div class="achv-title">${esc(name)}</div>
                      ${trBtn}
                    </div>
                    ${desc ? `<div>${esc(desc)}</div>` : ""}
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        `,
      };
    }

    const showAdd = state.tab === "dishes" || state.tab === "ingredients" || state.tab === "items" || state.tab === "weapons" || state.tab === "armors";

    return {
      total,
      shown: list.length,
      html: `
        <div class="cards-grid compact">
          ${list.map((item) => {
            const title = item.names?.[lang] || item.names?.vi || item.names?.en || item.rawName;
            const sub = item.names?.en && item.names.en !== title ? `${item.names.en} · #${item.id}` : `#${item.id} · ${item.rawName}`;
            const rec = state.tab === "dishes" ? recipeByItemId.get(Number(item.id)) : null;
            const guideEff = rec ? ((rec.langs?.[lang] || rec.langs?.vi || rec.langs?.en || {}).effect || "") : "";
            const desc = guideEff || item.ability?.[lang] || item.desc?.[lang] || item.desc?.vi || item.desc?.en || "";
            const statBadges = Array.isArray(item.params)
              ? item.params.map((v, i) => v ? `<span class="badge">${PARAM_NAMES[i]} ${v > 0 ? "+" : ""}${v}</span>` : "").filter(Boolean).slice(0, 3).join("")
              : "";

            // Dish recipe ingredients right on the card!
            const ings = rec && Array.isArray(rec.ingredients) ? rec.ingredients : [];
            const ingsHtml = ings.length
              ? `<div class="ingredient-list">${ings.map((ig) => {
                  const im = ig.matchedGameItem;
                  const iname = (ig.names && (ig.names[lang] || ig.names.vi || ig.names.en)) || "";
                  if (!iname) return "";
                  return `<span class="ingredient-chip">${renderIconHtml(im ? im.iconIndex : 0, 18)}<span>${esc(iname)}</span></span>`;
                }).join("")}</div>`
              : "";

            // Ingredient usage count pill
            const usedIn = state.tab === "ingredients" ? (dishesByIngredientId.get(Number(item.id)) || []) : [];
            const usedBadge = usedIn.length ? `<span class="badge accent">Nấu ${usedIn.length} món</span>` : "";

            // Translate icon button for untranslated text
            const trPayload = [title, desc].filter((t) => TR && TR.needsTranslation(t, lang)).join("\n");
            const trBtn = trPayload && TR ? TR.renderButton(trPayload, lang, true) : "";

            return `
              <article class="item-card glass-surface" style="--rarity-color:${item.rarityColor}" data-game-kind="${item.kind}" data-game-id="${item.id}" data-tr-block>
                <div class="item-card-head">
                  ${renderIconFrame(item.iconIndex, 36, item.rarityColor)}
                  <div class="item-card-meta">
                    <h3 class="item-card-title">${esc(title)}</h3>
                    <div class="item-card-sub">${esc(sub)}</div>
                  </div>
                  ${trBtn}
                </div>
                ${desc ? `<div class="item-card-effect" style="-webkit-line-clamp:3">${esc(desc)}</div>` : ""}
                ${ingsHtml}
                <div class="item-card-footer">
                  <div class="item-pills">
                    ${item.rarityTier > 0 ? `<span class="badge rarity" style="--rarity-color:${item.rarityColor}"><span class="rarity-dot" style="background:${item.rarityColor}"></span>${esc(rarityLabel(item.rarityTier, lang))}</span>` : ""}
                    ${ings.length ? `<span class="badge accent">${ings.length} nguyên liệu</span>` : ""}
                    ${usedBadge}
                    ${statBadges}
                    ${item.price > 0 && !statBadges ? `<span class="badge">${item.price.toLocaleString()} G</span>` : ""}
                  </div>
                  ${showAdd ? `<button class="glass-btn sm" data-add-save="${item.kind}:${item.id}">+ Save</button>` : ""}
                </div>
              </article>
            `;
          }).join("")}
        </div>
      `,
    };
  }

  function bindCardsEvents(cardsHost, ctx) {
    if (TR) TR.bind(cardsHost, ctx.toast);
    cardsHost.querySelectorAll("[data-add-save]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const [kind, id] = btn.dataset.addSave.split(":");
        ctx.quickAddToSave(kind, Number(id));
      });
    });
    cardsHost.querySelectorAll("[data-game-kind][data-game-id]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-add-save]") || e.target.closest("[data-translate-src]")) return;
        ctx.openGameItemDetail(el.dataset.gameKind, Number(el.dataset.gameId));
      });
    });
  }

  function patchBody(container, ctx, preserveScroll = true) {
    const sy = window.scrollY;
    const subHost = container.querySelector("#codexSubFiltersHost");
    const cardsHost = container.querySelector("#codexCardsHost");
    const countEl = container.querySelector("#codexCountLabel");
    if (!cardsHost) return;

    if (subHost) {
      subHost.innerHTML = renderSubFilterBar();
      subHost.querySelectorAll("[data-codex-sub]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.subFilter = btn.dataset.codexSub;
          patchBody(container, ctx, true);
        });
      });
      subHost.querySelectorAll("[data-cr]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.rarityFilter = btn.dataset.cr;
          patchBody(container, ctx, true);
        });
      });
    }

    const res = renderCardsMarkup(ctx);
    cardsHost.innerHTML = res.html;
    if (countEl) countEl.textContent = `${res.shown}/${res.total} mục`;
    bindCardsEvents(cardsHost, ctx);

    // Keep exact scroll position without jumping back to top!
    if (preserveScroll) {
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo(0, Math.min(sy, maxY));
    }
  }

  function render(container, ctx) {
    const { gameDb, guideData } = ctx;
    if (!gameDb) {
      container.innerHTML = `<div class="empty-state glass-surface">Chưa có dữ liệu game-db.json.</div>`;
      return;
    }
    ensureRecipeMaps(guideData);

    // Build outer shell once (or when lang changes) so switching tabs NEVER destroys header or jumps scroll!
    const existingShell = container.querySelector("#codexShellRoot");
    if (existingShell && existingShell.dataset.lang === ctx.lang) {
      container.querySelectorAll("[data-codex-tab]").forEach((b) => {
        b.classList.toggle("active", b.dataset.codexTab === state.tab);
      });
      patchBody(container, ctx, true);
      return;
    }

    container.innerHTML = `
      <div class="guide-main" id="codexShellRoot" data-lang="${esc(ctx.lang)}">
        <div class="panel-header glass-surface">
          <div class="panel-header-top">
            <div class="page-title-block">
              <h1>Từ điển Vật phẩm &amp; Công thức</h1>
              <p class="page-subtitle">Dữ liệu trích xuất chuẩn từ game · <span id="codexCountLabel"></span></p>
            </div>
          </div>

          <div class="save-subtabs glass-surface codex-tabs-track" id="codexTabsTrack">
            ${TABS.map((t) => `
              <button class="subtab-btn ${state.tab === t.id ? "active" : ""}" data-codex-tab="${t.id}">
                ${t.label} <span style="opacity:.65;font-size:11px">${getTabCollection(gameDb, t.id).length}</span>
              </button>
            `).join("")}
          </div>

          <div class="toolbar-row">
            <div class="search-box">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
              <input class="glass-input" id="codexSearchInput" type="search" value="${esc(state.query)}" placeholder="Tìm món ăn, nguyên liệu, vũ khí, kỹ năng, ID…">
            </div>
          </div>

          <div id="codexSubFiltersHost"></div>
        </div>

        <div id="codexCardsHost"></div>
      </div>
    `;

    container.querySelectorAll("[data-codex-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextTab = btn.dataset.codexTab;
        if (nextTab === state.tab) return;
        state.tab = nextTab;
        state.rarityFilter = "all";
        state.subFilter = "all";
        container.querySelectorAll("[data-codex-tab]").forEach((b) => {
          b.classList.toggle("active", b.dataset.codexTab === state.tab);
        });
        patchBody(container, ctx, true);
      });
    });

    const si = container.querySelector("#codexSearchInput");
    if (si) {
      si.addEventListener("input", (e) => {
        state.query = e.target.value;
        patchBody(container, ctx, false);
      });
    }

    patchBody(container, ctx, false);
  }

  window.CodexView = { render };
})();
