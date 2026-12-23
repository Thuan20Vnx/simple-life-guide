/**
 * Guide View — Renders all 15 pages from guide.nlch.io with real matched in-game icons,
 * dish recipe modal support, structured Drops source cards, compact Notice changelog,
 * 2-column Tips bento grid, rarity filters, card/table toggle, and 1-click "+ Save".
 */
(function () {
  const { renderIconFrame, renderIconHtml, esc, rarityLabel } = window.IconRenderer;
  const TR = window.TextTranslator;

  const GROUP_META = {
    deep: { vi: "Bí kíp mã nguồn", en: "Source Deep Guide", cn: "源码深度攻略", tw: "源碼深度攻略", ja: "ソース詳細攻略" },
    overview: { vi: "Tổng quan", en: "Overview", cn: "总览", tw: "總覽", ja: "概要" },
    catalog: { vi: "Vật phẩm & Trang bị", en: "Items & Gear", cn: "道具与装备", tw: "道具與裝備", ja: "アイテム・装備" },
    events: { vi: "Sự kiện & Thành tựu", en: "Events & Achievements", cn: "事件与成就", tw: "事件與成就", ja: "イベント・実績" },
    system: { vi: "Hệ thống", en: "System", cn: "系统", tw: "系統", ja: "システム" },
  };

  const state = {
    pageId: "DeepUpgrades",
    query: "",
    rarityFilter: "all",
    viewMode: "cards", // "cards" | "table"
    tipsFilter: "all", // "all" | "short" | "long"
    tipsLimit: 24,
  };

  let dishMetaLookup = new Map();

  function pickLang(page, lang) {
    if (page.langs && page.langs.includes(lang)) return lang;
    if (page.langs && page.langs.includes("en")) return "en";
    if (page.langs && page.langs.includes("cn")) return "cn";
    return (page.langs && page.langs[0]) || "vi";
  }

  function linkify(text, links = []) {
    let out = esc(text);
    links.forEach((lk) => {
      if (!lk.href) return;
      const t = esc(lk.text);
      if (t && t.length >= 2 && out.includes(t)) {
        out = out.replace(t, `<a href="${esc(lk.href)}" target="_blank" rel="noopener noreferrer">${t}</a>`);
      }
    });
    out = out.replace(/(?<!href=")(https?:\/\/[^\s<"']+)/g, (url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
    });
    return out;
  }

  function getTitle(obj, lang) {
    if (!obj) return "";
    return obj[lang] || obj.vi || obj.en || obj.cn || obj.tw || obj.ja || "";
  }

  function getFilteredItems(page, lang) {
    const q = state.query.trim().toLowerCase();
    const rf = state.rarityFilter;
    return (page.sections || [])
      .map((sec) => {
        const entries = (sec.entries || []).filter((e) => {
          if (page.type === "drops") {
            const ld = (e.langs && e.langs[lang]) || {};
            const drops = e.dropItems || [];
            if (rf !== "all") {
              if (!drops.some((d) => d.matchedGameItem && String(d.matchedGameItem.rarityTier) === String(rf))) return false;
            }
            if (!q) return true;
            const hay = [
              ld.source, ld.note,
              ...drops.flatMap((d) => [
                d.names?.[lang], d.names?.vi, d.names?.en, d.rate,
                d.matchedGameItem ? `${d.matchedGameItem.vnName} ${d.matchedGameItem.enName} ${d.matchedGameItem.id}` : "",
              ]),
            ].filter(Boolean).join(" ").toLowerCase();
            return hay.includes(q);
          }

          const matched = e.matchedGameItem;
          if (rf !== "all") {
            if (!matched) return false;
            if (String(matched.rarityTier) !== String(rf)) return false;
          }
          if (!q) return true;
          const ld = (e.langs && e.langs[lang]) || {};
          const hay = [
            ld.name, ld.effect, ld.desc, ld.detail, ld.source, ld.drop, ld.note, ld.code, ld.result, ld.text,
            Array.isArray(ld.ingredients) ? ld.ingredients.join(" ") : "",
            matched ? `${matched.vnName} ${matched.enName} ${matched.cnName} ${matched.id}` : "",
          ].filter(Boolean).join(" ").toLowerCase();
          return hay.includes(q);
        });
        return { ...sec, entries };
      })
      .filter((sec) => sec.entries.length > 0);
  }

  function renderItemCard(entry, lang, idxKey) {
    const ld = (entry.langs && entry.langs[lang]) || (entry.langs && entry.langs.en) || {};
    const m = entry.matchedGameItem;
    const iconIdx = m ? m.iconIndex : 0;
    const rarityColor = m ? m.rarityColor : "#94a3b8";
    const title = ld.name || (m ? m.vnName : "—");
    const subParts = [];
    if (m) {
      if (m.enName && m.enName !== title) subParts.push(m.enName);
      subParts.push(`ID #${m.id}`);
    }
    const canAdd = m && (m.kind === "item" || m.kind === "weapon" || m.kind === "armor") && Number(m.iconIndex || 0) > 0;
    const priceHtml = m && m.price > 0 ? `<span class="badge">${m.price.toLocaleString()} G</span>` : "";
    const rarityHtml = m && m.rarityTier > 0
      ? `<span class="badge rarity" style="--rarity-color:${rarityColor}"><span class="rarity-dot" style="background:${rarityColor}"></span>${esc(rarityLabel(m.rarityTier, lang))}</span>`
      : "";

    const hasIngs = Array.isArray(entry.ingredients) && entry.ingredients.length > 0;
    if (hasIngs && idxKey) {
      dishMetaLookup.set(idxKey, { ingredients: entry.ingredients, effect: ld.effect || "" });
    }

    const ingsHtml = hasIngs
      ? `<div class="ingredient-list">${entry.ingredients.map((ig) => {
          const im = ig.matchedGameItem;
          const iname = (ig.names && (ig.names[lang] || ig.names.vi || ig.names.en)) || "";
          if (!iname) return "";
          return `<span class="ingredient-chip">${renderIconHtml(im ? im.iconIndex : 0, 20)}<span>${esc(iname)}</span></span>`;
        }).join("")}</div>`
      : "";

    const detailKey = m ? `data-game-kind="${m.kind}" data-game-id="${m.id}"` : "";
    const trPayload = [title, ld.effect || ""].filter((t) => TR && TR.needsTranslation(t, lang)).join("\n");
    const trBtn = trPayload && TR ? TR.renderButton(trPayload, lang, true) : "";
    return `
      <article class="item-card glass-surface" style="--rarity-color:${rarityColor}" ${detailKey} data-guide-effect="${esc(ld.effect || "")}" ${hasIngs && idxKey ? `data-dish-key="${esc(idxKey)}"` : ""} data-tr-block>
        <div class="item-card-head">
          ${renderIconFrame(iconIdx, 36, rarityColor)}
          <div class="item-card-meta">
            <h3 class="item-card-title">${esc(title)}</h3>
            <div class="item-card-sub">${esc(subParts.join(" · "))}</div>
          </div>
          ${trBtn}
        </div>
        ${ld.effect ? `<div class="item-card-effect">${esc(ld.effect)}</div>` : ""}
        ${ingsHtml}
        <div class="item-card-footer">
          <div class="item-pills">${rarityHtml}${priceHtml}${hasIngs ? `<span class="badge accent">${entry.ingredients.length} nguyên liệu</span>` : ""}</div>
          ${canAdd ? `<button class="glass-btn sm" data-add-save="${m.kind}:${m.id}" title="Thêm vào Save đang mở">+ Save</button>` : ""}
        </div>
      </article>
    `;
  }

  function renderTableView(sections, lang, pageType) {
    const rows = sections.flatMap((sec) => sec.entries);
    if (!rows.length) return `<div class="empty-state glass-surface">Không tìm thấy mục nào phù hợp.</div>`;

    if (pageType === "drops") {
      const flatDrops = [];
      rows.forEach((e) => {
        const ld = (e.langs && e.langs[lang]) || {};
        (e.dropItems || []).forEach((d) => flatDrops.push({ source: ld.source, note: ld.note, d }));
      });
      return `
        <div class="glass-table-wrap glass-surface">
          <table class="glass-table">
            <thead>
              <tr><th style="width:48px">Icon</th><th>Vật phẩm rơi</th><th>Nguồn / Quái</th><th style="width:105px">Tỉ lệ</th><th style="width:86px">Lưu</th></tr>
            </thead>
            <tbody>
              ${flatDrops.map(({ source, note, d }) => {
                const m = d.matchedGameItem;
                const rc = m ? m.rarityColor : "#94a3b8";
                const dname = d.names?.[lang] || d.names?.vi || d.names?.en || "—";
                const canAdd = m && (m.kind === "item" || m.kind === "weapon" || m.kind === "armor") && Number(m.iconIndex || 0) > 0;
                return `
                  <tr ${m ? `data-game-kind="${m.kind}" data-game-id="${m.id}"` : ""}>
                    <td>${renderIconFrame(m ? m.iconIndex : 0, 22, rc, "sm")}</td>
                    <td><strong>${esc(dname)}</strong>${m ? `<div class="item-card-sub">#${m.id}</div>` : ""}</td>
                    <td style="color:var(--text-secondary)">${esc(source || "")}${note ? `<div class="item-card-sub" style="white-space:normal">${esc(note)}</div>` : ""}</td>
                    <td>${d.rate ? `<span class="badge accent">${esc(d.rate)}</span>` : "—"}</td>
                    <td>${canAdd ? `<button class="glass-btn sm" data-add-save="${m.kind}:${m.id}">+ Save</button>` : ""}</td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    return `
      <div class="glass-table-wrap glass-surface">
        <table class="glass-table">
          <thead>
            <tr>
              <th style="width:52px">Icon</th>
              <th>Tên</th>
              <th>${pageType === "status" ? "Mô tả / Nguồn" : pageType === "dish" ? "Nguyên liệu / Hiệu ứng" : "Hiệu ứng"}</th>
              <th style="width:92px">Giá / Lưu</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((e, i) => {
              const ld = (e.langs && e.langs[lang]) || {};
              const m = e.matchedGameItem;
              const rc = m ? m.rarityColor : "#94a3b8";
              const title = ld.name || (m ? m.vnName : "—");
              const idxKey = pageType === "dish" ? `dish_tbl_${i}` : "";
              if (pageType === "dish" && Array.isArray(e.ingredients)) {
                dishMetaLookup.set(idxKey, { ingredients: e.ingredients, effect: ld.effect || "" });
              }
              const desc = pageType === "status"
                ? [ld.desc, ld.detail, ld.source].filter(Boolean).join(" — ")
                : pageType === "dish"
                  ? [(ld.ingredients || []).join(" + "), ld.effect].filter(Boolean).join("\n")
                  : (ld.effect || "");
              const canAdd = m && (m.kind === "item" || m.kind === "weapon" || m.kind === "armor") && Number(m.iconIndex || 0) > 0;
              return `
                <tr ${m ? `data-game-kind="${m.kind}" data-game-id="${m.id}"` : ""} ${idxKey ? `data-dish-key="${idxKey}"` : ""} data-guide-effect="${esc(ld.effect || "")}">
                  <td>${renderIconFrame(m ? m.iconIndex : 0, 24, rc, "sm")}</td>
                  <td><strong>${esc(title)}</strong>${m ? `<div class="item-card-sub">#${m.id} · ${esc(m.enName || "")}</div>` : ""}</td>
                  <td style="color:var(--text-secondary);white-space:pre-line">${esc(desc)}</td>
                  <td>${canAdd ? `<button class="glass-btn sm" data-add-save="${m.kind}:${m.id}">+ Save</button>` : (m && m.price ? `${m.price.toLocaleString()} G` : "")}</td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderStatusCard(entry, lang) {
    const ld = (entry.langs && entry.langs[lang]) || {};
    const m = entry.matchedGameItem;
    const rc = m ? m.rarityColor : "#38bdf8";
    const body = [ld.desc, ld.detail].filter(Boolean).join("\n");
    return `
      <article class="item-card glass-surface" style="--rarity-color:${rc}" ${m ? `data-game-kind="${m.kind}" data-game-id="${m.id}"` : ""}>
        <div class="item-card-head">
          ${renderIconFrame(m ? m.iconIndex : 0, 36, rc)}
          <div class="item-card-meta">
            <h3 class="item-card-title">${esc(ld.name || (m ? m.vnName : "—"))}</h3>
            <div class="item-card-sub">${m ? `State #${m.id}` : "Trạng thái đặc biệt"}</div>
          </div>
        </div>
        ${body ? `<div class="item-card-effect">${esc(body)}</div>` : ""}
        ${ld.source ? `<div class="item-card-footer"><span class="badge">${esc(ld.source)}</span></div>` : ""}
      </article>
    `;
  }

  function renderDropSourceCard(entry, lang) {
    const ld = (entry.langs && entry.langs[lang]) || (entry.langs && entry.langs.en) || {};
    const drops = entry.dropItems || [];
    return `
      <article class="drop-source-card glass-surface">
        <div class="drop-source-head">
          <h3 class="drop-source-title">${esc(ld.source || "Nguồn rơi")}</h3>
          <span class="badge">${drops.length} vật phẩm</span>
        </div>
        ${ld.note ? `<div class="drop-source-note">${esc(ld.note)}</div>` : ""}
        <div class="drop-items-list">
          ${drops.map((d) => {
            const m = d.matchedGameItem;
            const rc = m ? m.rarityColor : "#94a3b8";
            const dname = d.names?.[lang] || d.names?.vi || d.names?.en || "—";
            const canAdd = m && (m.kind === "item" || m.kind === "weapon" || m.kind === "armor") && Number(m.iconIndex || 0) > 0;
            return `
              <div class="drop-row ${m ? "clickable" : ""}" ${m ? `data-game-kind="${m.kind}" data-game-id="${m.id}"` : ""}>
                ${renderIconFrame(m ? m.iconIndex : 0, 22, rc, "sm")}
                <div class="drop-row-name">${esc(dname)}</div>
                ${d.rate ? `<span class="badge accent">${esc(d.rate)}</span>` : ""}
                ${canAdd ? `<button class="glass-btn sm" data-add-save="${m.kind}:${m.id}" title="Thêm vào Save">+ Save</button>` : ""}
              </div>
            `;
          }).join("")}
        </div>
      </article>
    `;
  }

  function renderEventCard(entry, lang) {
    const ld = (entry.langs && entry.langs[lang]) || {};
    return `
      <article class="event-card glass-surface">
        <div><span class="event-code">${esc(ld.code || "•")}</span></div>
        <div class="event-col">
          <h4>${esc(ld.name || "—")}</h4>
          <p>${esc(ld.desc || "")}</p>
        </div>
        <div class="event-col">
          <div class="event-result-label">Kết quả / Phần thưởng</div>
          <p>${esc(ld.result || "—")}</p>
        </div>
      </article>
    `;
  }

  function renderAchvCard(entry, lang) {
    const ld = (entry.langs && entry.langs[lang]) || {};
    const txt = (ld.text || "").trim();
    const lines = txt.split("\n").filter(Boolean);
    const title = lines[0] || `#${entry.number || ""}`;
    const rest = lines.slice(1).join("\n");
    return `
      <article class="achv-card glass-surface">
        <div class="achv-num">${entry.number ?? "★"}</div>
        <div class="achv-body">
          <div class="achv-title">${esc(title.replace(/^\d+[\.\、]\s*/, ""))}</div>
          <div>${esc(rest)}</div>
        </div>
      </article>
    `;
  }

  function renderRichCard(entry, lang, uiLang) {
    const ld = (entry.langs && entry.langs[lang]) || (entry.langs && entry.langs.en) || {};
    const imgsHtml = (ld.imgs || []).map((src) => `<img src="${esc(src)}" alt="Guide illustration" loading="lazy">`).join("");
    const text = (ld.text || "").trim();
    const trBtn = TR ? TR.renderButton(text, uiLang || lang, false) : "";
    return `
      <article class="rich-card glass-surface" data-tr-block>
        ${trBtn ? `<div style="display:flex;justify-content:flex-end;margin-bottom:6px">${trBtn}</div>` : ""}
        <div>${linkify(text, ld.links || [])}</div>
        ${imgsHtml}
      </article>
    `;
  }

  function renderNoticePage(entries, lang) {
    // Split official notices/links from dated changelog entries
    const dateRe = /^(?:\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/;
    const notices = [];
    const logs = [];
    let inChangelog = false;

    entries.forEach((e) => {
      const ld = (e.langs && e.langs[lang]) || (e.langs && e.langs.en) || {};
      const t = (ld.text || "").trim();
      if (!t && !(ld.imgs && ld.imgs.length)) return;
      if (/^(báo cáo chỉnh sửa|edit report|更新日志|更新日誌|更新履歴|수정 내역)/i.test(t)) {
        inChangelog = true;
        return;
      }
      if (inChangelog || dateRe.test(t)) {
        inChangelog = true;
        const m = t.match(/^(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})\s*([\s\S]*)$/);
        logs.push({ date: m ? m[1] : "", body: m ? m[2].trim() : t, links: ld.links || [] });
      } else {
        notices.push({ text: t, links: ld.links || [], imgs: ld.imgs || [] });
      }
    });

    const renderLogRow = (l) => `
      <div class="changelog-row">
        <span class="changelog-date">${esc(l.date || "•")}</span>
        <div style="flex:1;min-width:0;white-space:pre-line">${linkify(l.body, l.links)}</div>
      </div>
    `;

    const noticesHtml = notices.length ? `
      <div class="section-block">
        <div class="section-heading"><h2>Thông báo &amp; Liên kết chính thức <span class="badge">${notices.length}</span></h2></div>
        <div class="notice-grid">
          ${notices.map((n, i) => {
            const isLong = n.text.length > 260;
            return `
              <article class="tip-card glass-surface" style="flex-direction:column;gap:6px">
                <div class="tip-content ${isLong ? "clamped" : ""}" id="notice-txt-${i}">${linkify(n.text, n.links)}</div>
                ${isLong ? `<button class="expand-link" data-expand="notice-txt-${i}">Xem thêm</button>` : ""}
                ${(n.imgs || []).map((src) => `<img src="${esc(src)}" alt="" style="max-width:100%;border-radius:12px">`).join("")}
              </article>
            `;
          }).join("")}
        </div>
      </div>
    ` : "";

    const recentLogs = logs.slice(0, 12);
    const olderLogs = logs.slice(12);
    const logsHtml = logs.length ? `
      <div class="section-block">
        <div class="section-heading"><h2>Nhật ký cập nhật hướng dẫn <span class="badge">${logs.length}</span></h2></div>
        <div class="changelog-card glass-surface">
          ${recentLogs.map(renderLogRow).join("")}
          ${olderLogs.length ? `
            <details class="changelog-details">
              <summary>Xem thêm ${olderLogs.length} bản cập nhật cũ hơn…</summary>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
                ${olderLogs.map(renderLogRow).join("")}
              </div>
            </details>
          ` : ""}
        </div>
      </div>
    ` : "";

    return noticesHtml + logsHtml;
  }

  function renderTipsPage(entries, lang) {
    const items = entries.map((e, i) => {
      const ld = (e.langs && e.langs[lang]) || (e.langs && e.langs.en) || {};
      return { num: i + 1, text: (ld.text || "").trim(), links: ld.links || [] };
    }).filter((x) => {
      if (!x.text) return false;
      if (state.tipsFilter === "short") return x.text.length <= 220;
      if (state.tipsFilter === "long") return x.text.length > 220;
      return true;
    });

    if (!items.length) return `<div class="empty-state glass-surface">Không có mẹo nào phù hợp bộ lọc.</div>`;

    const shown = state.query.trim() ? items : items.slice(0, state.tipsLimit);
    const remaining = items.length - shown.length;

    return `
      <div class="tips-grid">
        ${shown.map((it) => {
          const isLong = it.text.length > 260;
          return `
            <article class="tip-card glass-surface">
              <span class="tip-num">#${it.num}</span>
              <div style="flex:1;min-width:0">
                <div class="tip-content ${isLong ? "clamped" : ""}" id="tip-txt-${it.num}">${linkify(it.text, it.links)}</div>
                ${isLong ? `<button class="expand-link" data-expand="tip-txt-${it.num}">Xem thêm</button>` : ""}
              </div>
            </article>
          `;
        }).join("")}
      </div>
      ${remaining > 0 ? `
        <div style="display:flex;justify-content:center;gap:10px;margin-top:6px">
          <button class="glass-btn" id="tipsMoreBtn">Hiển thị thêm 24 mẹo (còn ${remaining})</button>
          <button class="glass-btn" id="tipsAllBtn">Xem tất cả (${items.length})</button>
        </div>
      ` : ""}
    `;
  }

  function lookupDbObj(gameDb, kind, id) {
    if (!gameDb) return null;
    const key = kind === "item" ? "items" : kind === "weapon" ? "weapons" : kind === "armor" ? "armors" : kind === "state" ? "states" : "skills";
    return (gameDb[key] || []).find((x) => Number(x.id) === Number(id)) || null;
  }

  function renderDeepPage(page, ctx) {
    const q = state.query.trim().toLowerCase();
    const { gameDb, lang } = ctx;
    const sections = (page.sections || [])
      .map((sec) => {
        const cards = (sec.cards || []).filter((c) => {
          if (!q) return true;
          const refText = (c.refs || []).map((r) => {
            const obj = lookupDbObj(gameDb, r.kind, r.id);
            return `${r.kind}#${r.id} ${r.note || ""} ${obj?.names?.vi || ""} ${obj?.names?.en || ""} ${obj?.rawName || ""}`;
          }).join(" ");
          const hay = [c.badge, c.title, c.location, c.condition, c.summary, ...(c.steps || []), refText].filter(Boolean).join(" ").toLowerCase();
          return hay.includes(q);
        });
        return { ...sec, cards };
      })
      .filter((sec) => sec.cards.length > 0);

    const total = sections.reduce((acc, s) => acc + s.cards.length, 0);
    if (!total) {
      return {
        total: 0,
        html: `<div class="empty-state glass-surface">Không tìm thấy mục nào khớp "<strong>${esc(state.query)}</strong>".</div>`,
      };
    }

    const html = sections.map((sec) => `
      <div class="section-block">
        <div class="section-heading"><h2>${esc(sec.title)} <span class="badge">${sec.cards.length}</span></h2></div>
        <div class="deep-grid stagger-cards">
          ${sec.cards.map((c) => {
            const tone = c.badgeTone || "accent";
            const refsHtml = (c.refs || []).length ? `
              <div class="deep-refs">
                ${c.refs.map((r) => {
                  const obj = lookupDbObj(gameDb, r.kind, r.id);
                  const iconIdx = obj ? obj.iconIndex : 0;
                  const rc = obj ? obj.rarityColor : "#94a3b8";
                  const name = (obj && (obj.names?.[lang] || obj.names?.vi || obj.names?.en || obj.rawName)) || `${r.kind} #${r.id}`;
                  const canAdd = obj && (r.kind === "item" || r.kind === "weapon" || r.kind === "armor") && Number(obj.iconIndex || 0) > 0;
                  return `
                    <div class="deep-ref-chip" ${obj ? `data-game-kind="${r.kind}" data-game-id="${r.id}"` : ""}>
                      ${renderIconFrame(iconIdx, 22, rc, "sm")}
                      <div class="deep-ref-info">
                        <div class="deep-ref-name">${esc(name)} <span class="deep-ref-id">#${r.id}</span></div>
                        ${r.note ? `<div class="deep-ref-note">${esc(r.note)}</div>` : ""}
                      </div>
                      ${canAdd ? `<button class="glass-btn xs" data-add-save="${r.kind}:${r.id}" title="Thêm vào Save">+ Save</button>` : ""}
                    </div>
                  `;
                }).join("")}
              </div>
            ` : "";
            const stepsHtml = (c.steps || []).length ? `
              <ul class="deep-steps">
                ${c.steps.map((st) => `<li>${esc(st)}</li>`).join("")}
              </ul>
            ` : "";
            return `
              <article class="deep-card glass-surface">
                <div class="deep-card-head">
                  <h3>${esc(c.title)}</h3>
                  ${c.badge ? `<span class="badge ${esc(tone)}">${esc(c.badge)}</span>` : ""}
                </div>
                <div class="deep-meta-row">
                  ${c.location ? `<div class="deep-meta-pill"><strong>Vị trí:</strong> ${esc(c.location)}</div>` : ""}
                  ${c.condition ? `<div class="deep-meta-pill"><strong>Điều kiện:</strong> ${esc(c.condition)}</div>` : ""}
                </div>
                ${c.summary ? `<p class="deep-summary">${esc(c.summary)}</p>` : ""}
                ${stepsHtml}
                ${refsHtml}
              </article>
            `;
          }).join("")}
        </div>
      </div>
    `).join("");

    return { total, html };
  }

  function render(container, ctx) {
    const { guideData, deepGuide, lang } = ctx;
    if (!guideData || !guideData.pages) {
      container.innerHTML = `<div class="empty-state glass-surface">Chưa có dữ liệu hướng dẫn.</div>`;
      return;
    }

    dishMetaLookup = new Map();
    const deepPages = (deepGuide && Array.isArray(deepGuide.pages))
      ? deepGuide.pages.map((p) => ({
          ...p,
          stats: { total: (p.sections || []).reduce((a, s) => a + (s.cards?.length || 0), 0) },
        }))
      : [];
    const pages = [...deepPages, ...guideData.pages];
    const page = pages.find((p) => p.id === state.pageId) || pages[0];
    state.pageId = page.id;
    const isDeep = page.type === "deep";
    const activeLang = isDeep ? lang : pickLang(page, lang);

    const groups = ["deep", "overview", "catalog", "events", "system"]
      .map((gid) => ({
        id: gid,
        label: getTitle(GROUP_META[gid], lang),
        items: pages.filter((p) => p.group === gid),
      }))
      .filter((g) => g.items.length > 0);

    const isCatalog = page.type === "items" || page.type === "dish" || page.type === "drops" || page.type === "status";
    const supportsRarity = page.type === "items" || page.type === "dish" || page.type === "drops";
    let totalShown = 0;
    let bodyHtml = "";
    let filteredSections = [];

    if (isDeep) {
      const res = renderDeepPage(page, ctx);
      totalShown = res.total;
      bodyHtml = res.html;
    } else {
      filteredSections = getFilteredItems(page, activeLang);
      totalShown = page.type === "drops"
        ? filteredSections.reduce((a, s) => a + s.entries.reduce((b, e) => b + (e.dropItems?.length || 0), 0), 0)
        : filteredSections.reduce((a, s) => a + s.entries.length, 0);
    }

    const fallbackBadge = !isDeep && activeLang !== lang
      ? `<span class="badge warning">Hiển thị ${activeLang.toUpperCase()} (chưa có bản ${lang.toUpperCase()})</span>`
      : "";
    const matchBadge = isDeep
      ? `<span class="badge success">Chuẩn mã nguồn</span>`
      : (page.stats && page.stats.matched !== undefined
        ? `<span class="badge success">${page.stats.matched}/${page.stats.total} icon chuẩn</span>`
        : "");

    const notesHtml = (page.notes || []).map((n) => {
      const nt = getTitle(n, activeLang);
      return nt ? `<div class="note-callout glass-surface">${esc(nt)}</div>` : "";
    }).join("");

    if (!isDeep) {
      if (totalShown === 0) {
        bodyHtml = `<div class="empty-state glass-surface">Không tìm thấy kết quả cho "<strong>${esc(state.query)}</strong>".</div>`;
      } else if (page.id === "Notice") {
        bodyHtml = renderNoticePage(filteredSections.flatMap((s) => s.entries), activeLang);
      } else if (page.id === "Tips") {
        bodyHtml = renderTipsPage(filteredSections.flatMap((s) => s.entries), activeLang);
      } else if (isCatalog && state.viewMode === "table") {
        bodyHtml = renderTableView(filteredSections, activeLang, page.type);
      } else {
        let itemCounter = 0;
        bodyHtml = filteredSections.map((sec) => {
          const secTitle = getTitle(sec.title, activeLang);
          const showSecHeading = filteredSections.length > 1 || page.type === "events" || page.type === "drops";
          let inner = "";
          if (page.type === "items" || page.type === "dish") {
            inner = `<div class="cards-grid stagger-cards">${sec.entries.map((e) => renderItemCard(e, activeLang, `dish_${itemCounter++}`)).join("")}</div>`;
          } else if (page.type === "status") {
            inner = `<div class="cards-grid stagger-cards">${sec.entries.map((e) => renderStatusCard(e, activeLang)).join("")}</div>`;
          } else if (page.type === "drops") {
            inner = `<div class="drops-grid stagger-cards">${sec.entries.map((e) => renderDropSourceCard(e, activeLang)).join("")}</div>`;
          } else if (page.type === "events") {
            inner = `<div class="events-list">${sec.entries.map((e) => renderEventCard(e, activeLang)).join("")}</div>`;
          } else if (page.type === "achv") {
            inner = `<div class="rich-stack">${sec.entries.map((e) => renderAchvCard(e, activeLang)).join("")}</div>`;
          } else {
            inner = `<div class="rich-stack">${sec.entries.map((e) => renderRichCard(e, activeLang, lang)).join("")}</div>`;
          }
          return `
            <div class="section-block">
              ${showSecHeading && secTitle ? `<div class="section-heading"><h2>${esc(secTitle)} <span class="badge">${sec.entries.length}</span></h2></div>` : ""}
              ${inner}
            </div>
          `;
        }).join("");
      }
    }

    const rarityChips = supportsRarity ? `
      <div class="chip-row">
        <button class="chip-btn ${state.rarityFilter === "all" ? "active" : ""}" data-rarity="all">Tất cả</button>
        ${[
          [0, "Thường", "#94a3b8"],
          [1, "Lam", "#0ea5e9"],
          [2, "Tím", "#9b51e0"],
          [3, "Hồng", "#e84cd5"],
          [4, "Hoàng kim", "#e5b81b"],
          [5, "Đỏ", "#ff4d4f"],
        ].map(([t, label, col]) => `
          <button class="chip-btn ${String(state.rarityFilter) === String(t) ? "active" : ""}" data-rarity="${t}">
            <span class="rarity-dot" style="background:${col}"></span>${label}
          </button>
        `).join("")}
      </div>
    ` : (page.id === "Tips" ? `
      <div class="chip-row">
        <button class="chip-btn ${state.tipsFilter === "all" ? "active" : ""}" data-tfilter="all">Tất cả</button>
        <button class="chip-btn ${state.tipsFilter === "short" ? "active" : ""}" data-tfilter="short">Mẹo nhanh</button>
        <button class="chip-btn ${state.tipsFilter === "long" ? "active" : ""}" data-tfilter="long">Hướng dẫn chi tiết / Boss / Cheat</button>
      </div>
    ` : "");

    const viewToggle = isCatalog ? `
      <div class="chip-row">
        <button class="chip-btn ${state.viewMode === "cards" ? "active" : ""}" data-vmode="cards">Thẻ</button>
        <button class="chip-btn ${state.viewMode === "table" ? "active" : ""}" data-vmode="table">Bảng</button>
      </div>
    ` : "";

    container.innerHTML = `
      <div class="guide-layout">
        <aside class="guide-sidebar glass-surface">
          ${groups.map((g) => `
            <div class="sidebar-group">
              <div class="sidebar-group-title">${esc(g.label)}</div>
              ${g.items.map((it) => `
                <button class="sidebar-item ${it.id === page.id ? "active" : ""}" data-guide-page="${esc(it.id)}">
                  <span>${esc(getTitle(it.title, lang))}</span>
                  <span class="sidebar-count">${it.stats ? it.stats.total : 0}</span>
                </button>
              `).join("")}
            </div>
          `).join("")}
        </aside>

        <div class="guide-main">
          <div class="panel-header glass-surface">
            <div class="panel-header-top">
              <div class="page-title-block">
                <h1>${esc(getTitle(page.title, lang))} ${matchBadge} ${fallbackBadge}</h1>
                <p class="page-subtitle">${isDeep ? `${esc(page.subtitle || "Trích xuất trực tiếp từ mã nguồn game")} · Hiển thị ${totalShown} mục` : `Nguồn dữ liệu: <a href="https://guide.nlch.io/" target="_blank" rel="noopener" style="color:var(--accent);text-decoration:none;">guide.nlch.io</a> · Hiển thị ${totalShown} mục`}</p>
              </div>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                ${viewToggle}
                ${(window.SaveEngine && window.SaveEngine.isAndroidNative()) || !/^(127\.0\.0\.1|localhost|192\.168\.|10\.)/.test(location.hostname) ? "" : `
                <button class="glass-btn sm" id="syncGuideBtn" title="Cập nhật lại dữ liệu từ guide.nlch.io">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
                  Đồng bộ Web
                </button>`}
              </div>
            </div>
            <div class="toolbar-row">
              <div class="search-box">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                <input class="glass-input" id="guideSearchInput" type="text" value="${esc(state.query)}" placeholder="Lọc trong trang ${esc(getTitle(page.title, lang))}…">
              </div>
              ${rarityChips}
            </div>
          </div>

          ${notesHtml}
          ${bodyHtml}
        </div>
      </div>
    `;

    // Bind events
    if (TR) TR.bind(container, ctx.toast);
    container.querySelectorAll("[data-guide-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sb = container.querySelector(".guide-sidebar");
        const sbLeft = sb ? sb.scrollLeft : 0;
        const sy = window.scrollY;
        state.pageId = btn.dataset.guidePage;
        state.rarityFilter = "all";
        state.query = "";
        state.tipsLimit = 24;
        render(container, ctx);
        const sb2 = container.querySelector(".guide-sidebar");
        if (sb2) sb2.scrollLeft = sbLeft;
        const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo(0, Math.min(sy, maxY));
      });
    });

    const si = container.querySelector("#guideSearchInput");
    if (si) {
      si.addEventListener("input", (e) => {
        const pos = e.target.selectionStart;
        state.query = e.target.value;
        render(container, ctx);
        const next = container.querySelector("#guideSearchInput");
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    container.querySelectorAll("[data-rarity]").forEach((btn) => {
      btn.addEventListener("click", () => { state.rarityFilter = btn.dataset.rarity; render(container, ctx); });
    });
    container.querySelectorAll("[data-tfilter]").forEach((btn) => {
      btn.addEventListener("click", () => { state.tipsFilter = btn.dataset.tfilter; state.tipsLimit = 24; render(container, ctx); });
    });
    container.querySelectorAll("[data-vmode]").forEach((btn) => {
      btn.addEventListener("click", () => { state.viewMode = btn.dataset.vmode; render(container, ctx); });
    });

    container.querySelectorAll("[data-expand]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const el = document.getElementById(btn.dataset.expand);
        if (!el) return;
        const collapsed = el.classList.toggle("clamped");
        btn.textContent = collapsed ? "Xem thêm" : "Thu gọn";
      });
    });

    const moreBtn = container.querySelector("#tipsMoreBtn");
    if (moreBtn) moreBtn.addEventListener("click", () => { state.tipsLimit += 24; render(container, ctx); });
    const allBtn = container.querySelector("#tipsAllBtn");
    if (allBtn) allBtn.addEventListener("click", () => { state.tipsLimit = 9999; render(container, ctx); });

    // Update changelog summary label cleanly when toggled
    container.querySelectorAll(".changelog-details").forEach((det) => {
      const sum = det.querySelector("summary");
      if (!sum) return;
      const closedText = sum.textContent;
      det.addEventListener("toggle", () => {
        sum.textContent = det.open ? "Thu gọn lịch sử cập nhật cũ" : closedText;
      });
    });

    // Keep active horizontal pill centered on mobile
    const activePill = container.querySelector(".guide-sidebar .sidebar-item.active");
    if (activePill && window.innerWidth <= 960) {
      activePill.scrollIntoView({ inline: "center", block: "nearest" });
    }

    const syncBtn = container.querySelector("#syncGuideBtn");
    if (syncBtn) {
      syncBtn.addEventListener("click", async () => {
        syncBtn.disabled = true;
        syncBtn.textContent = "Đang đồng bộ…";
        try {
          const r = await fetch("/api/sync-guide", { method: "POST" });
          const j = await r.json();
          if (!r.ok || !j.ok) throw new Error(j.error || "Sync thất bại");
          await ctx.reloadData();
          ctx.toast("Đã đồng bộ dữ liệu mới từ guide.nlch.io!", "ok");
        } catch (err) {
          ctx.toast("Lỗi đồng bộ: " + err.message, "err");
        } finally {
          syncBtn.disabled = false;
        }
      });
    }

    container.querySelectorAll("[data-add-save]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const [kind, id] = btn.dataset.addSave.split(":");
        ctx.quickAddToSave(kind, Number(id));
      });
    });

    container.querySelectorAll("[data-game-kind][data-game-id]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-add-save]") || e.target.closest("[data-translate-src]")) return;
        const dishKey = el.dataset.dishKey;
        const dishMeta = dishKey ? dishMetaLookup.get(dishKey) : null;
        ctx.openGameItemDetail(el.dataset.gameKind, Number(el.dataset.gameId), {
          guideEffect: el.dataset.guideEffect || (dishMeta ? dishMeta.effect : ""),
          ingredients: dishMeta ? dishMeta.ingredients : [],
        });
      });
    });
  }

  function setPage(id) { state.pageId = id; }

  window.GuideView = { render, setPage };
})();
