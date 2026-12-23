/**
 * Visual Save Game Editor — Works in 3 modes seamlessly:
 * 1. Android Native APK (100% Offline via SaveEngine + AndroidSaveBridge SAF folder/file picker & local backups)
 * 2. PC Local Server (server.py REST API with auto-backups in bin/www/save/_backups/)
 * 3. Offline Browser Fallback (client-side pako.min.js + file upload/download)
 */
(function () {
  const { renderIconFrame, esc } = window.IconRenderer;
  const SE = window.SaveEngine;

  // Verified game variables from MOG_TimeSystem, QJ-MPMZLib-*, shiroin_chahuiUtil, States.json
  const VAR_GROUPS = [
    {
      title: "Thời gian & Thời tiết",
      items: [
        { id: 66, name: "Ngày hiện tại", desc: "Số ngày đã trôi qua trong game (MOG_TimeSystem).", min: 1, max: 999 },
        {
          id: 67, name: "Thứ trong tuần", desc: "Ngày trong tuần hiển thị trên đồng hồ.",
          options: [[0, "Chủ Nhật (日)"], [1, "Thứ 2 (月)"], [2, "Thứ 3 (火)"], [3, "Thứ 4 (水)"], [4, "Thứ 5 (木)"], [5, "Thứ 6 (金)"], [6, "Thứ 7 (土)"]],
        },
        { id: 61, name: "Giờ hiện tại", desc: "Giờ trong ngày (0–23). Sau 17h tự về nhà; sau 20h có sự kiện tắm.", min: 0, max: 23 },
        { id: 62, name: "Phút hiện tại", desc: "Phút của đồng hồ hiện tại (0–59).", min: 0, max: 59 },
        {
          id: 60, name: "Thời tiết hôm nay", desc: "Ảnh hưởng BGM ngoài trời, sự kiện nắng nóng và phản ứng vũ khí điện khi mưa.",
          options: [[0, "0 · Nắng / Quang đãng"], [1, "1 · Mưa"], [2, "2 · U ám / Nhiều mây"]],
        },
      ],
    },
    {
      title: "Quan hệ & Chỉ số Em gái (Imouto)",
      items: [
        { id: 15, name: "Số Tim Đỏ (0–7)", desc: "Số trái tim đỏ đã đạt được với Em gái (tối đa 7). Dùng để mở khóa nhiều sự kiện SLG.", min: 0, max: 7 },
        { id: 17, name: "Điểm tiến trình Tim Đỏ", desc: "Điểm tích lũy để lên Tim Đỏ tiếp theo (mốc: 100 + Tim Đỏ × 100).", min: 0, max: 9999 },
        { id: 12, name: "Tổng điểm thiện cảm tích lũy", desc: "Tổng thiện cảm Em gái đã tích lũy xuyên suốt quá trình chơi.", min: 0, max: 99999 },
        { id: 18, name: "Số Tim Tím (0–7)", desc: "Số tim tím thân mật (tối đa 7). Cần từ 2 tim tím trở lên để tắm chung với Em gái.", min: 0, max: 7 },
        { id: 16, name: "Điểm tiến trình Tim Tím (0–100)", desc: "Đạt 100 điểm sẽ tăng 1 Tim Tím.", min: 0, max: 100 },
        { id: 20, name: "Tâm trạng Em gái (0–100)", desc: "Dưới 40 là tâm trạng xấu (dễ từ chối); cao giúp dễ nhận yêu cầu & có trạng thái vui vẻ.", min: 0, max: 100 },
        { id: 19, name: "Độ buồn ngủ của Em gái (0–100)", desc: "Từ 70 trở lên (hoặc 2h–6h sáng) Em gái ngủ say hơn khi lẻn vào phòng ban đêm.", min: 0, max: 100 },
        { id: 26, name: "Mức độ thân mật / Cởi đồ", desc: "Từ 10 trở lên sẽ mở khóa tùy chọn cởi đồ trong các phân cảnh thân mật.", min: 0, max: 100 },
      ],
    },
    {
      title: "Chỉ số Anh trai & Hệ thống",
      items: [
        { id: 25, name: "Độ hưng phấn (Onii-chan)", desc: "-10 = Trạng thái Hiền Giả (tăng chỉ số); >20 = Kích thích (mở vào phòng đêm); rất cao = Quái thú.", min: -10, max: 200 },
        { id: 113, name: "Lực chiến hiển thị", desc: "Chỉ số lực chiến (Combat Power) dùng trong một số mốc kiểm tra sức mạnh.", min: 0, max: 999999 },
        { id: 114, name: "Hệ số sát thương chí mạng (%)", desc: "Phần trăm cộng thêm vào sát thương chí mạng (CRB).", min: 0, max: 1000 },
        { id: 55, name: "Giới hạn tin nhắn cộng đồng (0–99)", desc: "Số lượng tin nhắn người chơi khác hiển thị trong bản đồ (Ansuz Message).", min: 0, max: 99 },
      ],
    },
  ];

  // Verified switches from shiroin_chahuiUtil.js, QJ-MPMZLib-*, States.json
  const SWITCH_GROUPS = [
    {
      title: "Sinh hoạt & Sự kiện trong ngày",
      items: [
        { id: 31, name: "Em gái đã tắm hôm nay", desc: "TẮT = Em gái có thể đi tắm sau 20h; BẬT = đã tắm xong hôm nay." },
        { id: 485, name: "Đã cho Em gái tiền tiêu vặt", desc: "Đánh dấu hôm nay đã cho Em gái tiền tiêu vặt hay chưa." },
        { id: 124, name: "Sự kiện Em gái dậy sớm", desc: "BẬT = đánh dấu sáng hôm nay Em gái dậy sớm." },
        { id: 123, name: "Cờ thời tiết nắng nóng", desc: "BẬT khi thời tiết = 0 sẽ kích hoạt hiệu ứng & sự kiện ngày nắng gắt." },
        { id: 440, name: "Đánh dấu Sushi / Pudding", desc: "Cờ đánh dấu sự kiện ăn Sushi / Pudding trong ngày." },
        { id: 500, name: "Đang chơi game cùng Em gái", desc: "Cho phép/đánh dấu trạng thái chơi game chung cùng Em gái trước 20h." },
      ],
    },
    {
      title: "Trạng thái & Điều kiện đặc biệt",
      items: [
        { id: 100, name: "Chế độ Bất tử / Vô địch (God Mode)", desc: "BẬT = miễn nhiễm 100% sát thương quái/boss, đạn xuyên qua người và không dính trạng thái từ đòn đánh (không kích hoạt cờ ZAKO)." },
        { id: 490, name: "Lời hứa: Không được bị thương", desc: "Trạng thái lời hứa với Em gái (nếu giữ nguyên không bị thương sẽ nhận thưởng)." },
        { id: 447, name: "Trạng thái Anh trai gà mờ", desc: "BẬT kích hoạt trạng thái debuff 'Anh trai gà mờ' (State #16)." },
        { id: 151, name: "Trạng thái Toàn thân bốc mùi", desc: "BẬT kích hoạt trạng thái bốc mùi (State #60); TẮT để xóa sạch mùi." },
        { id: 105, name: "Buff Quần lót Em gái", desc: "Liên kết với trạng thái đặc biệt 'Quần lót Em gái' (State #98)." },
        { id: 145, name: "Cho phép Ám sát / Đánh lén", desc: "BẬT cho phép kích hoạt cơ chế sát thương đánh lén khi tấn công." },
        { id: 474, name: "Hoàn thành sưu tập 35 Polaroid", desc: "Cờ xác nhận đã sưu tập đủ bộ 35 tấm NLCH Polaroid." },
        { id: 481, name: "Mốc đặc biệt Tim Đỏ > 4", desc: "Điều kiện mở khóa chuỗi phản ứng đặc biệt khi có trên 4 Tim Đỏ." },
        { id: 223, name: "Sự kiện Khoai tây chiên & Hải âu", desc: "Kích hoạt khi trang bị Khoai tây chiên (Armor #50) gọi sự kiện Hải âu." },
      ],
    },
  ];

  const KNOWN_VAR_MAP = {};
  VAR_GROUPS.forEach((g) => g.items.forEach((v) => { KNOWN_VAR_MAP[v.id] = v.name; }));
  const KNOWN_SW_MAP = {};
  SWITCH_GROUPS.forEach((g) => g.items.forEach((s) => { KNOWN_SW_MAP[s.id] = s.name; }));

  const PARAM_LABELS = ["Max HP", "Max MP", "ATK", "DEF", "MAT", "MDF", "AGI", "LUK"];

  const ITEM_CATS = [
    ["all", "Tất cả"],
    ["dish", "Món ăn"],
    ["ingredient", "Nguyên liệu"],
    ["consumable", "Tiêu hao"],
    ["tarot", "Tarot"],
    ["polaroid", "Polaroid"],
    ["material", "Vật liệu"],
    ["key", "Sự kiện / Khác"],
  ];

  const WEAPON_GROUPS = [
    ["all", "Tất cả"],
    ["melee_sharp", "Cận chiến (Sắc)"],
    ["melee_blunt", "Cận chiến (Cùn)"],
    ["bow", "Cung"],
    ["thrown", "Ám khí"],
    ["staff", "Trượng phép"],
  ];

  const ARMOR_GROUPS = [
    ["all", "Tất cả"],
    ["brother", "Anh trai"],
    ["sister", "Em gái"],
    ["zako", "Chế độ Gà mờ"],
  ];

  const RARITY_CHIPS = [
    ["all", "Tất cả", null],
    ["0", "Thường", "#94a3b8"],
    ["1", "Lam", "#0ea5e9"],
    ["2", "Tím", "#9b51e0"],
    ["3", "Hồng", "#e84cd5"],
    ["4", "Hoàng kim", "#e5b81b"],
    ["5", "Đỏ", "#ff4d4f"],
  ];

  const CHEVRON_SVG = `<svg class="acc-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;

  const state = {
    mode: "detecting",
    slots: [],
    saveDir: "",
    backups: [],
    activeSlot: null,
    activeUri: null,
    isExternal: false,
    data: null,
    originalJson: "",
    dirty: false,
    subtab: "overview",
    itemPickQuery: "",
    itemPickCat: "all",
    itemPickRarity: "all",
    itemPickExpanded: false,
    equipPickKind: "weapon",
    equipPickQuery: "",
    equipPickGroup: "all",
    equipPickRarity: "all",
    equipPickExpanded: false,
    advFilter: "",
    rawVarQuery: "",
    rawSwQuery: "",
    rawSwOnlyOn: true,
    collapsed: { adv_raw: true },
    lastContainer: null,
    lastCtx: null,
  };

  function isCollapsed(key) {
    return Boolean(state.collapsed[key]);
  }

  function renderAccCard({ id, title, metaHtml = "", actionsHtml = "", bodyHtml = "", extraClass = "" }) {
    const col = isCollapsed(id);
    return `
      <div class="editor-card glass-surface acc-card ${col ? "is-collapsed" : ""} ${extraClass}" data-acc-card="${esc(id)}">
        <div class="acc-head" data-acc-toggle="${esc(id)}" role="button" tabindex="0" aria-expanded="${col ? "false" : "true"}">
          <div class="acc-title-wrap">
            ${CHEVRON_SVG}
            <h3 class="acc-title">${title}</h3>
            ${metaHtml}
          </div>
          ${actionsHtml ? `<div class="acc-actions" data-acc-stop>${actionsHtml}</div>` : ""}
        </div>
        <div class="acc-body" ${col ? "hidden" : ""}>
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  function markDirty(ctx) {
    state.dirty = Boolean(state.data) && JSON.stringify(state.data) !== state.originalJson;
    if (ctx && ctx.onDirtyChange) ctx.onDirtyChange(state.dirty);
    updateDirtyBar();
  }

  function updateDirtyBar() {
    const dot = document.getElementById("navDirtyDot");
    const mdot = document.getElementById("mobileDirtyDot");
    if (dot) dot.hidden = !state.dirty;
    if (mdot) mdot.hidden = !state.dirty;
    const statusEl = document.getElementById("stickySaveStatus");
    if (statusEl) {
      statusEl.innerHTML = state.dirty
        ? `<span class="dirty-dot"></span><span>Chưa lưu · <strong>${esc(state.activeSlot || "")}</strong></span>`
        : `<span style="color:var(--success)">●</span><span>Đã lưu · <strong>${esc(state.activeSlot || "")}</strong></span>`;
    }
    const rev = document.getElementById("revertSaveBtn");
    if (rev) rev.disabled = !state.dirty;
  }

  function ensureVarLen(idx) {
    state.data.variables = state.data.variables || { _data: [] };
    state.data.variables._data = state.data.variables._data || [];
    while (state.data.variables._data.length <= idx) state.data.variables._data.push(null);
  }
  function getVar(idx, def = 0) {
    const arr = state.data?.variables?._data || [];
    return arr[idx] !== undefined && arr[idx] !== null ? arr[idx] : def;
  }
  function setVar(idx, val) {
    ensureVarLen(idx);
    state.data.variables._data[idx] = val;
  }

  function getSw(idx) {
    const arr = state.data?.switches?._data || [];
    return Boolean(arr[idx]);
  }
  function setSw(idx, val) {
    state.data.switches = state.data.switches || { _data: [] };
    state.data.switches._data = state.data.switches._data || [];
    while (state.data.switches._data.length <= idx) state.data.switches._data.push(false);
    state.data.switches._data[idx] = Boolean(val);
  }

  function ensureStrLen(idx) {
    state.data.strings = state.data.strings || { _data: [] };
    state.data.strings._data = state.data.strings._data || [];
    while (state.data.strings._data.length <= idx) state.data.strings._data.push("");
  }
  function getStr(idx, def = "") {
    const arr = state.data?.strings?._data || [];
    return arr[idx] !== undefined && arr[idx] !== null ? String(arr[idx]) : def;
  }
  function setStr(idx, val) {
    ensureStrLen(idx);
    state.data.strings._data[idx] = val;
  }

  function popFeedback(el) {
    if (!el || !el.animate) return;
    el.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }],
      { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }

  function parseAndroidFolderList(jsonStr) {
    const parsed = JSON.parse(jsonStr || "{}");
    const files = parsed.files || [];
    state.saveDir = parsed.folderName || "Thư mục đã chọn";
    const slots = [];
    for (const f of files) {
      if (!/^file\d+\.rmmzsave$/i.test(f.name)) continue;
      try {
        const b64 = window.AndroidSaveBridge.readDocumentUri(f.uri);
        const bytes = SE.base64ToUint8(b64);
        const obj = SE.decodeRmmzSaveBytes(bytes);
        slots.push(SE.extractSummary(obj, f.name, bytes.length, { uri: f.uri, timestamp: f.lastModified || Date.now() }));
      } catch (err) {
        slots.push({ name: f.name.replace(/\.rmmzsave$/i, ""), filename: f.name, uri: f.uri, error: String(err.message || err) });
      }
    }
    slots.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    state.slots = slots;
  }

  async function detectModeAndRefresh() {
    if (SE && SE.isAndroidNative()) {
      state.mode = "android";
      try {
        const savedFolderJson = window.AndroidSaveBridge.listSavedFolder();
        if (savedFolderJson) parseAndroidFolderList(savedFolderJson);
      } catch (_) {}
      refreshBackups();
      return;
    }

    try {
      const res = await fetch("/api/saves", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        state.mode = "server";
        state.slots = json.slots || [];
        state.saveDir = json.saveDir || "";
        await refreshBackups();
        return;
      }
    } catch (_) {}

    state.mode = "offline";
    state.slots = [];
    state.backups = [];
  }

  async function refreshBackups() {
    if (state.mode === "android" && window.AndroidSaveBridge) {
      try { state.backups = JSON.parse(window.AndroidSaveBridge.listBackups() || "[]"); } catch (_) { state.backups = []; }
      return;
    }
    if (state.mode === "server") {
      try {
        const res = await fetch("/api/backups", { cache: "no-store" });
        const json = await res.json();
        state.backups = json.backups || [];
      } catch (_) { state.backups = []; }
    }
  }

  async function loadSlot(slotObj, ctx) {
    if (state.mode === "android") {
      const b64 = window.AndroidSaveBridge.readDocumentUri(slotObj.uri);
      const obj = SE.decodeRmmzSaveBytes(SE.base64ToUint8(b64));
      state.activeSlot = slotObj.name;
      state.activeUri = slotObj.uri;
      state.isExternal = false;
      state.data = obj;
      state.originalJson = JSON.stringify(obj);
      markDirty(ctx);
      return;
    }

    const res = await fetch(`/api/saves/${encodeURIComponent(slotObj.name)}`, { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Không đọc được file save.");
    state.activeSlot = slotObj.name;
    state.activeUri = null;
    state.isExternal = false;
    state.data = json.data;
    state.originalJson = JSON.stringify(json.data);
    markDirty(ctx);
  }

  async function ensureLoaded(ctx) {
    if (state.mode === "detecting") await detectModeAndRefresh();
    if (!state.data && state.slots.length) {
      const firstValid = state.slots.find((s) => !s.error);
      if (firstValid) await loadSlot(firstValid, ctx);
    }
  }

  function findBaseItem(gameDb, kind, id) {
    const list = kind === "item" ? gameDb.items : kind === "weapon" ? gameDb.weapons : gameDb.armors;
    return (list || []).find((x) => Number(x.id) === Number(id)) || null;
  }

  async function addItemOrEquip(kind, baseId, qty, ctx) {
    await ensureLoaded(ctx);
    if (!state.data) {
      ctx.toast("Hãy vào tab 'Chỉnh Save' và chọn file .rmmzsave trước nhé!", "err");
      return;
    }
    if (kind === "item") {
      state.data.party = state.data.party || {};
      state.data.party._items = state.data.party._items || {};
      const k = String(baseId);
      const cur = Number(state.data.party._items[k] || 0);
      state.data.party._items[k] = Math.min(999, cur + Number(qty || 1));
      markDirty(ctx);
      const base = findBaseItem(ctx.gameDb, "item", baseId);
      ctx.toast(`Đã thêm ${qty || 1}× ${base ? base.names.vi : `#${baseId}`} vào ${state.activeSlot} (nhớ bấm Lưu!)`, "ok");
      // If currently viewing Save -> Kho đồ, patch owned items cleanly
      if (state.lastContainer && state.subtab === "items") {
        patchOwnedItemsDom(state.lastContainer, ctx);
      }
    } else {
      const inst = SE.createIndependentInstance(state.data, ctx.gameDb, kind, Number(baseId));
      markDirty(ctx);
      ctx.toast(`Đã tạo ${inst.name} (#${inst.id}) trong ${state.activeSlot}!`, "ok");
      if (state.lastContainer && state.subtab === "equips") {
        const sy = window.scrollY;
        const eqGrid = state.lastContainer.querySelector("#saveEquipPickerGrid");
        const gTop = eqGrid ? eqGrid.scrollTop : 0;
        render(state.lastContainer, ctx);
        window.scrollTo(0, sy);
        const eqGrid2 = state.lastContainer.querySelector("#saveEquipPickerGrid");
        if (eqGrid2) eqGrid2.scrollTop = gTop;
      }
    }
  }

  async function saveCurrent(ctx) {
    if (!state.data || !state.activeSlot) return;

    if (state.mode === "android" && window.AndroidSaveBridge) {
      const encoded = SE.encodeRmmzSaveBytes(state.data);
      const b64 = SE.uint8ToBase64(encoded);
      if (state.activeUri) {
        const resJson = window.AndroidSaveBridge.writeDocumentUri(state.activeUri, b64, state.activeSlot);
        const res = JSON.parse(resJson || "{}");
        if (!res.ok) throw new Error(res.error || "Không ghi được vào file save.");
        state.originalJson = JSON.stringify(state.data);
        markDirty(ctx);
        await refreshBackups();
        try {
          const sf = window.AndroidSaveBridge.listSavedFolder();
          if (sf) parseAndroidFolderList(sf);
        } catch (_) {}
        ctx.toast(`Đã lưu trực tiếp ${state.activeSlot}.rmmzsave! (Đã tự tạo backup)`, "ok");
      } else {
        const fname = state.activeSlot.endsWith(".rmmzsave") ? state.activeSlot : `${state.activeSlot}.rmmzsave`;
        window.AndroidSaveBridge.exportSaveFile(fname, b64);
        state.originalJson = JSON.stringify(state.data);
        markDirty(ctx);
        ctx.toast("Chọn nơi lưu file .rmmzsave đã chỉnh sửa!", "ok");
      }
      return;
    }

    if (state.isExternal || state.mode === "offline") {
      const encoded = SE.encodeRmmzSaveBytes(state.data);
      const blob = new Blob([encoded], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = state.activeSlot.endsWith(".rmmzsave") ? state.activeSlot : `${state.activeSlot}.rmmzsave`;
      a.click();
      URL.revokeObjectURL(url);
      state.originalJson = JSON.stringify(state.data);
      markDirty(ctx);
      ctx.toast("Đã tải xuống file .rmmzsave đã chỉnh sửa!", "ok");
      return;
    }

    const res = await fetch(`/api/saves/${encodeURIComponent(state.activeSlot)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: state.data }),
    });
    const j = await res.json();
    if (!res.ok || !j.ok) throw new Error(j.error || "Lưu thất bại.");
    state.originalJson = JSON.stringify(state.data);
    markDirty(ctx);
    await detectModeAndRefresh();
    ctx.toast(`Đã lưu ${state.activeSlot}.rmmzsave! (Backup: ${j.backup || "OK"})`, "ok");
  }

  window.__onAndroidFilePicked = function (payloadStr) {
    try {
      const p = JSON.parse(payloadStr);
      if (p.error) { state.lastCtx?.toast("Lỗi mở file: " + p.error, "err"); return; }
      const bytes = SE.base64ToUint8(p.base64);
      const obj = SE.decodeRmmzSaveBytes(bytes);
      const errs = SE.validateSavePayload(obj);
      if (errs.length) throw new Error(errs.join("; "));
      state.activeSlot = String(p.name || "save").replace(/\.rmmzsave$/i, "");
      state.activeUri = p.uri || null;
      state.isExternal = false;
      state.data = obj;
      state.originalJson = JSON.stringify(obj);
      markDirty(state.lastCtx);
      if (state.lastContainer && state.lastCtx) render(state.lastContainer, state.lastCtx);
      state.lastCtx?.toast(`Đã mở ${p.name}! Chỉnh xong bấm Lưu trực tiếp.`, "ok");
    } catch (err) {
      state.lastCtx?.toast("File save không hợp lệ: " + err.message, "err");
    }
  };

  window.__onAndroidFolderPicked = function (payloadStr) {
    try {
      parseAndroidFolderList(payloadStr);
      const first = state.slots.find((s) => !s.error);
      if (first) loadSlot(first, state.lastCtx);
      if (state.lastContainer && state.lastCtx) render(state.lastContainer, state.lastCtx);
      state.lastCtx?.toast(`Đã tải ${state.slots.length} file save từ thư mục!`, "ok");
    } catch (err) {
      state.lastCtx?.toast("Lỗi đọc thư mục: " + err.message, "err");
    }
  };

  window.__onAndroidExportDone = function (ok, msg) {
    if (ok) state.lastCtx?.toast("Đã xuất file save thành công!", "ok");
    else if (msg) state.lastCtx?.toast("Xuất file: " + msg, "err");
  };

  function formatTime(ts) {
    if (!ts) return "";
    return new Date(ts).toLocaleString("vi-VN", { hour12: false });
  }

  function renderOverview() {
    const p = state.data.party || {};
    const curWeather = Number(getVar(60, 0));
    const isGod = getSw(100);
    const godBanner = `
      <div class="godmode-banner glass-surface ${isGod ? "is-on" : ""}">
        <div class="godmode-info">
          <div class="godmode-title">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            <span>Chế độ Bất tử / Vô địch</span>
            <span class="badge ${isGod ? "success" : ""}">${isGod ? "ĐANG BẬT · S[100]" : "S[100]"}</span>
          </div>
          <div class="godmode-desc">Miễn nhiễm 100% sát thương quái &amp; boss, xuyên đạn và không bị dính trạng thái từ đòn đánh (không dính cờ Gà mờ / ZAKO).</div>
        </div>
        <label class="switch" style="flex-shrink:0">
          <input type="checkbox" data-godmode-toggle ${isGod ? "checked" : ""}>
          <span class="slider"></span>
        </label>
      </div>
    `;
    const financeBody = `
      <div class="field">
        <label>Tiền (Gold / Yen) <span class="var-tag">party._gold</span></label>
        <input class="glass-input" type="number" inputmode="numeric" min="0" data-bind-gold value="${Number(p._gold || 0)}">
      </div>
      <div class="quick-pills">
        <button class="glass-btn sm" data-gold-add="10000">+10,000</button>
        <button class="glass-btn sm" data-gold-add="100000">+100,000</button>
        <button class="glass-btn sm" data-gold-set="999999">999,999</button>
        <button class="glass-btn sm" data-gold-set="9999999">9,999,999</button>
      </div>
      <div class="field-row">
        <div class="field"><label>Ngày <span class="var-tag">V[66]</span></label><input class="glass-input" type="number" inputmode="numeric" min="1" data-bind-var="66" value="${esc(getVar(66, 1))}"></div>
        <div class="field"><label>Giờ <span class="var-tag">V[61]</span></label><input class="glass-input" type="number" inputmode="numeric" min="0" max="23" data-bind-var="61" value="${esc(getVar(61, 0))}"></div>
        <div class="field"><label>Phút <span class="var-tag">V[62]</span></label><input class="glass-input" type="number" inputmode="numeric" min="0" max="59" data-bind-var="62" value="${esc(getVar(62, 0))}"></div>
      </div>
      <div class="field-row">
        <div class="field">
          <label>Thời tiết <span class="var-tag">V[60]</span></label>
          <select class="glass-input" data-bind-var-select="60">
            <option value="0" ${curWeather === 0 ? "selected" : ""}>0 · Nắng</option>
            <option value="1" ${curWeather === 1 ? "selected" : ""}>1 · Mưa</option>
            <option value="2" ${curWeather === 2 ? "selected" : ""}>2 · U ám</option>
          </select>
        </div>
        <div class="field"><label>Bước chân <span class="var-tag">_steps</span></label><input class="glass-input" type="number" inputmode="numeric" min="0" data-bind-steps value="${Number(p._steps || 0)}"></div>
      </div>
    `;
    const imoutoBody = `
      <div class="field-row">
        <div class="field"><label>Tên Em gái <span class="var-tag">str[120]</span></label><input class="glass-input" type="text" data-bind-str="120" value="${esc(getStr(120, "Imouto"))}"></div>
        <div class="field"><label>Tên Anh trai <span class="var-tag">str[121]</span></label><input class="glass-input" type="text" data-bind-str="121" value="${esc(getStr(121, "Onii-chan"))}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Số Tim Đỏ (0–7) <span class="var-tag">V[15]</span></label><input class="glass-input" type="number" inputmode="numeric" min="0" max="7" data-bind-var="15" value="${esc(getVar(15, 0))}"></div>
        <div class="field"><label>Điểm Tim Đỏ <span class="var-tag">V[17]</span></label><input class="glass-input" type="number" inputmode="numeric" data-bind-var="17" value="${esc(getVar(17, 0))}"></div>
        <div class="field"><label>Tổng thiện cảm <span class="var-tag">V[12]</span></label><input class="glass-input" type="number" inputmode="numeric" data-bind-var="12" value="${esc(getVar(12, 0))}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Số Tim Tím (0–7) <span class="var-tag">V[18]</span></label><input class="glass-input" type="number" inputmode="numeric" min="0" max="7" data-bind-var="18" value="${esc(getVar(18, 0))}"></div>
        <div class="field"><label>Điểm Tim Tím <span class="var-tag">V[16]</span></label><input class="glass-input" type="number" inputmode="numeric" min="0" max="100" data-bind-var="16" value="${esc(getVar(16, 0))}"></div>
        <div class="field"><label>Buồn ngủ <span class="var-tag">V[19]</span></label><input class="glass-input" type="number" inputmode="numeric" min="0" max="100" data-bind-var="19" value="${esc(getVar(19, 0))}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Tâm trạng (0–100) <span class="var-tag">V[20]</span></label><input class="glass-input" type="number" inputmode="numeric" min="0" max="100" data-bind-var="20" value="${esc(getVar(20, 0))}"></div>
        <div class="field"><label>Hưng phấn Anh trai <span class="var-tag">V[25]</span></label><input class="glass-input" type="number" inputmode="numeric" data-bind-var="25" value="${esc(getVar(25, 0))}"></div>
      </div>
    `;
    return `
      ${godBanner}
      <div class="editor-grid">
        ${renderAccCard({ id: "ov_finance", title: "Tài chính &amp; Thời gian", metaHtml: `<span class="badge accent">${Number(p._gold || 0).toLocaleString()} G</span>`, bodyHtml: financeBody })}
        ${renderAccCard({ id: "ov_imouto", title: "Tên gọi &amp; Chỉ số Em gái", metaHtml: `<span class="badge" style="color:var(--accent-pink)">Imouto</span>`, bodyHtml: imoutoBody })}
      </div>
    `;
  }

  function renderActors() {
    const actors = (state.data.actors?._data || []).filter((a) => a && (a._actorId === 1 || a._actorId === 2));
    return `
      <div class="editor-grid">
        ${actors.map((a) => {
          const aid = a._actorId;
          const label = aid === 1 ? "Anh trai (Onii-chan)" : "Em gái (Imouto)";
          const pp = a._paramPlus || [0, 0, 0, 0, 0, 0, 0, 0];
          const expVal = (a._exp && a._exp[String(a._classId || aid)]) || 0;
          const bodyHtml = `
            <div class="field-row">
              <div class="field"><label>Cấp (LV)</label><input class="glass-input" type="number" inputmode="numeric" min="1" max="99" data-actor-field="${aid}:_level" value="${a._level || 1}"></div>
              <div class="field"><label>EXP</label><input class="glass-input" type="number" inputmode="numeric" min="0" data-actor-exp="${aid}" value="${expVal}"></div>
              <div class="field"><label>HP</label><input class="glass-input" type="number" inputmode="numeric" min="0" data-actor-field="${aid}:_hp" value="${a._hp || 0}"></div>
              <div class="field"><label>MP</label><input class="glass-input" type="number" inputmode="numeric" min="0" data-actor-field="${aid}:_mp" value="${a._mp || 0}"></div>
              <div class="field"><label>TP</label><input class="glass-input" type="number" inputmode="numeric" min="0" data-actor-field="${aid}:_tp" value="${a._tp || 0}"></div>
            </div>
            <div style="font-size:11.5px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.04em">Chỉ số cộng thêm (paramPlus)</div>
            <div class="param-grid-4">
              ${PARAM_LABELS.map((lbl, i) => `
                <div class="field">
                  <label>${lbl}</label>
                  <input class="glass-input" type="number" inputmode="numeric" data-actor-pp="${aid}:${i}" value="${pp[i] || 0}">
                </div>
              `).join("")}
            </div>
          `;
          return renderAccCard({
            id: `actor_${aid}`,
            title: label,
            metaHtml: `<span class="badge">LV ${a._level || 1}</span>${aid === 1 && getSw(100) ? `<span class="badge success">Bất tử</span>` : ""}`,
            actionsHtml: `${aid === 1 ? `<label class="actor-god-pill" title="Bật/Tắt Bất tử (S[100])"><span>Bất tử</span><span class="switch"><input type="checkbox" data-godmode-toggle ${getSw(100) ? "checked" : ""}><span class="slider"></span></span></label>` : ""}<button class="glass-btn sm" data-actor-heal="${aid}">Hồi đầy HP/MP</button>`,
            bodyHtml,
          });
        }).join("")}
      </div>
    `;
  }

  function renderOwnedItemsMarkup(ctx) {
    const inv = state.data.party?._items || {};
    const ownedEntries = Object.entries(inv)
      .filter(([, q]) => Number(q) > 0)
      .map(([id, q]) => ({ id: Number(id), qty: Number(q), base: findBaseItem(ctx.gameDb, "item", Number(id)) }))
      .sort((a, b) => a.id - b.id);

    if (ownedEntries.length === 0) {
      return { count: 0, html: `<div class="empty-state" style="padding:20px">Túi đồ đang trống. Hãy thêm vật phẩm ở bên dưới!</div>` };
    }
    return {
      count: ownedEntries.length,
      html: `
        <div class="owned-items-grid">
          ${ownedEntries.map(({ id, qty, base }) => `
            <div class="owned-item-card glass-surface" data-owned-id="${id}">
              <div class="owned-item-top">
                <div class="picker-main-btn" data-inspect-item="item:${id}" title="Bấm xem chi tiết vật phẩm">
                  ${renderIconFrame(base ? base.iconIndex : 0, 24, base ? base.rarityColor : "#94a3b8", "sm")}
                  <div class="owned-item-info">
                    <div class="owned-item-name">${esc(base ? base.names.vi : `Item #${id}`)}</div>
                    <div class="item-card-sub">#${id} · Bấm xem chi tiết</div>
                  </div>
                </div>
                <button class="glass-btn danger owned-item-remove" data-iqty-set="${id}:0" title="Xóa vật phẩm">×</button>
              </div>
              <div class="qty-stepper">
                <button class="glass-btn sm" data-iqty="${id}:-1">−</button>
                <input class="glass-input" type="number" inputmode="numeric" min="0" max="999" data-iqty-input="${id}" value="${qty}">
                <button class="glass-btn sm" data-iqty="${id}:+1">+</button>
                <button class="glass-btn sm" data-iqty-set="${id}:99" title="Đặt 99">99</button>
              </div>
            </div>
          `).join("")}
        </div>
      `,
    };
  }

  function isObtainable(it) {
    return Boolean(it && Number(it.iconIndex || 0) > 0);
  }

  function getOwnedEquipMap(kind) {
    const map = new Map();
    const equippedIds = new Set();
    (state.data?.actors?._data || []).forEach((a) => {
      if (!a || !Array.isArray(a._equips)) return;
      a._equips.forEach((eq) => {
        if (eq && eq._dataClass === kind && eq._itemId > 0) equippedIds.add(Number(eq._itemId));
      });
    });
    const partyBag = kind === "weapon" ? (state.data?.party?._weapons || {}) : (state.data?.party?._armors || {});
    const list = kind === "weapon" ? (state.data?.weapons || []) : (state.data?.armors || []);
    for (const inst of list) {
      if (!inst) continue;
      const inBag = Number(partyBag[inst.id] || 0) > 0;
      const isEq = equippedIds.has(Number(inst.id));
      if (!inBag && !isEq) continue;
      const baseId = Number(inst.baseItemId || inst.id);
      const cur = map.get(baseId) || { count: 0, equipped: false };
      cur.count += Math.max(1, Number(partyBag[inst.id] || 0));
      if (isEq) cur.equipped = true;
      map.set(baseId, cur);
    }
    return map;
  }

  function syncItemPickerBagBadges(container) {
    if (!container) return;
    const inv = state.data?.party?._items || {};
    container.querySelectorAll("[data-bag-pill^='item:']").forEach((pill) => {
      const id = pill.dataset.bagPill.split(":")[1];
      const qty = Number(inv[id] || 0);
      pill.textContent = qty > 0 ? `Trong balo ×${qty}` : "Chưa có";
      pill.classList.toggle("in-bag", qty > 0);
      const row = pill.closest(".picker-item");
      if (row) row.classList.toggle("in-bag", qty > 0);
    });
  }

  function getFilteredPickerItems(ctx) {
    const pq = state.itemPickQuery.trim().toLowerCase();
    const all = (ctx.gameDb.items || []).filter(isObtainable);
    const list = all.filter((it) => {
      if (state.itemPickCat !== "all") {
        const cat = it.itemCategory || "key";
        if (state.itemPickCat === "key") {
          if (cat !== "key" && cat !== "misc") return false;
        } else if (cat !== state.itemPickCat) {
          return false;
        }
      }
      if (state.itemPickRarity !== "all" && String(it.rarityTier ?? 0) !== String(state.itemPickRarity)) {
        return false;
      }
      if (!pq) return true;
      return `${it.id} ${it.names.vi} ${it.names.en} ${it.names.cn} ${it.rawName}`.toLowerCase().includes(pq);
    });
    return { list, total: all.length };
  }

  function renderItemPickerRows(ctx) {
    const { list, total } = getFilteredPickerItems(ctx);
    const inv = state.data?.party?._items || {};
    if (!list.length) {
      return { count: 0, total, html: `<div class="empty-state" style="grid-column:1/-1;padding:22px">Không tìm thấy vật phẩm khớp bộ lọc.</div>` };
    }
    return {
      count: list.length,
      total,
      html: list.map((it) => {
        const qty = Number(inv[String(it.id)] || 0);
        return `
          <div class="picker-item ${qty > 0 ? "in-bag" : ""}">
            <div class="picker-main-btn" data-inspect-item="item:${it.id}" title="Bấm để xem chi tiết vật phẩm">
              ${renderIconFrame(it.iconIndex, 24, it.rarityColor, "sm")}
              <div class="owned-item-info">
                <div class="owned-item-name">${esc(it.names.vi)}</div>
                <div class="item-card-sub" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                  <span>#${it.id}</span>
                  <span class="bag-pill ${qty > 0 ? "in-bag" : ""}" data-bag-pill="item:${it.id}">${qty > 0 ? `Trong balo ×${qty}` : "Chưa có"}</span>
                </div>
              </div>
            </div>
            <div class="picker-actions">
              <button class="glass-btn xs accent-tint" data-pick-item="${it.id}:1">+1</button>
              <button class="glass-btn xs primary" data-pick-item="${it.id}:99">+99</button>
            </div>
          </div>
        `;
      }).join(""),
    };
  }

  function renderItems(ctx) {
    const owned = renderOwnedItemsMarkup(ctx);
    const picked = renderItemPickerRows(ctx);

    const ownedCard = renderAccCard({
      id: "items_owned",
      title: `Vật phẩm đang sở hữu (<span id="ownedItemsCount">${owned.count}</span>)`,
      actionsHtml: `
        <button class="glass-btn sm" id="setOwnedAll99Btn">Đang có → 99</button>
        <button class="glass-btn primary sm" id="addAllItems99Btn">Thêm tất cả 99</button>
      `,
      bodyHtml: `<div id="ownedItemsHost">${owned.html}</div>`,
    });

    const pickerBody = `
      <div class="picker-toolbar">
        <div class="search-box" style="flex:1;min-width:180px">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input class="glass-input" id="saveItemPickInput" type="search" value="${esc(state.itemPickQuery)}" placeholder="Tìm trong đủ ${picked.total} vật phẩm… (bấm tên để xem chi tiết)">
        </div>
        <button class="glass-btn sm" id="toggleItemPickerExpandBtn">${state.itemPickExpanded ? "Khung gọn" : "Mở rộng hết"}</button>
      </div>
      <div class="filter-strip">
        <div class="chip-row scroll-chips">
          ${ITEM_CATS.map(([cid, lbl]) => `
            <button class="chip-btn ${state.itemPickCat === cid ? "active" : ""}" data-ipc="${cid}">${lbl}</button>
          `).join("")}
        </div>
        <div class="chip-row scroll-chips">
          ${RARITY_CHIPS.map(([rid, lbl, col]) => `
            <button class="chip-btn ${state.itemPickRarity === rid ? "active" : ""}" data-ipr="${rid}">
              ${col ? `<span class="rarity-dot" style="background:${col}"></span>` : ""}${lbl}
            </button>
          `).join("")}
        </div>
      </div>
      <div class="picker-meta-bar">
        <span id="itemPickerCountLabel">Hiển thị <strong>${picked.count}</strong> / ${picked.total} vật phẩm</span>
        <span class="badge accent">Bấm tên xem chi tiết</span>
      </div>
      <div class="picker-grid ${state.itemPickExpanded ? "is-expanded" : ""}" id="saveItemPickerGrid">${picked.html}</div>
    `;

    const pickerCard = renderAccCard({
      id: "items_picker",
      title: `Thêm vật phẩm mới vào Save`,
      metaHtml: `<span class="badge">${picked.total} mục</span>`,
      bodyHtml: pickerBody,
    });

    return `
      <div class="editor-grid" style="grid-template-columns:1fr">
        ${ownedCard}
        ${pickerCard}
      </div>
    `;
  }

  function patchOwnedItemsDom(container, ctx) {
    const host = container.querySelector("#ownedItemsHost");
    const countEl = container.querySelector("#ownedItemsCount");
    if (!host) return;
    const owned = renderOwnedItemsMarkup(ctx);
    host.innerHTML = owned.html;
    if (countEl) countEl.textContent = String(owned.count);
    bindOwnedItemEvents(host, container, ctx);
    syncItemPickerBagBadges(container);
  }

  function bindInspectButtons(rootEl, ctx) {
    rootEl.querySelectorAll("[data-inspect-item]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const [kind, id] = el.dataset.inspectItem.split(":");
        ctx.openGameItemDetail(kind, Number(id));
      });
    });
  }

  function bindOwnedItemEvents(host, container, ctx) {
    bindInspectButtons(host, ctx);
    host.querySelectorAll("[data-iqty]").forEach((btn) => btn.addEventListener("click", () => {
      const [id, d] = btn.dataset.iqty.split(":");
      const cur = Number(state.data.party._items[id] || 0);
      const nxt = Math.max(0, Math.min(999, cur + Number(d)));
      if (nxt === 0) {
        delete state.data.party._items[id];
        markDirty(ctx);
        patchOwnedItemsDom(container, ctx);
      } else {
        state.data.party._items[id] = nxt;
        const inp = host.querySelector(`[data-iqty-input="${id}"]`);
        if (inp) inp.value = String(nxt);
        syncItemPickerBagBadges(container);
        markDirty(ctx);
        popFeedback(btn);
      }
    }));
    host.querySelectorAll("[data-iqty-set]").forEach((btn) => btn.addEventListener("click", () => {
      const [id, v] = btn.dataset.iqtySet.split(":");
      const nxt = Number(v);
      if (nxt === 0) {
        delete state.data.party._items[id];
        markDirty(ctx);
        patchOwnedItemsDom(container, ctx);
      } else {
        state.data.party._items[id] = nxt;
        const inp = host.querySelector(`[data-iqty-input="${id}"]`);
        if (inp) inp.value = String(nxt);
        syncItemPickerBagBadges(container);
        markDirty(ctx);
        popFeedback(btn);
      }
    }));
    host.querySelectorAll("[data-iqty-input]").forEach((el) => el.addEventListener("input", () => {
      const id = el.dataset.iqtyInput;
      const nxt = Math.max(0, Math.min(999, Number(el.value) || 0));
      if (nxt === 0) delete state.data.party._items[id]; else state.data.party._items[id] = nxt;
      syncItemPickerBagBadges(container);
      markDirty(ctx);
    }));
  }

  function getFilteredPickerEquips(ctx) {
    const pq = state.equipPickQuery.trim().toLowerCase();
    const srcList = (state.equipPickKind === "weapon" ? (ctx.gameDb.weapons || []) : (ctx.gameDb.armors || [])).filter(isObtainable);
    const list = srcList.filter((it) => {
      if (state.equipPickGroup !== "all") {
        const g = state.equipPickKind === "weapon" ? (it.weaponGroup || "other") : (it.armorGroup || "other");
        if (g !== state.equipPickGroup) return false;
      }
      if (state.equipPickRarity !== "all" && String(it.rarityTier ?? 0) !== String(state.equipPickRarity)) {
        return false;
      }
      if (!pq) return true;
      return `${it.id} ${it.names.vi} ${it.names.en} ${it.names.cn} ${it.rawName}`.toLowerCase().includes(pq);
    });
    return { list, total: srcList.length };
  }

  function renderEquipPickerRows(ctx) {
    const { list, total } = getFilteredPickerEquips(ctx);
    const ownedMap = getOwnedEquipMap(state.equipPickKind);
    if (!list.length) {
      return { count: 0, total, html: `<div class="empty-state" style="grid-column:1/-1;padding:22px">Không tìm thấy trang bị khớp bộ lọc.</div>` };
    }
    return {
      count: list.length,
      total,
      html: list.map((it) => {
        const info = ownedMap.get(Number(it.id));
        const hasIt = Boolean(info && info.count > 0);
        const pillText = info?.equipped ? `Đang đeo · ×${info.count}` : hasIt ? `Trong balo ×${info.count}` : "Chưa có";
        return `
          <div class="picker-item ${hasIt ? "in-bag" : ""}">
            <div class="picker-main-btn" data-inspect-item="${state.equipPickKind}:${it.id}" title="Bấm để xem chi tiết & chỉ số">
              ${renderIconFrame(it.iconIndex, 24, it.rarityColor, "sm")}
              <div class="owned-item-info">
                <div class="owned-item-name">${esc(it.names.vi)}</div>
                <div class="item-card-sub" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                  <span>#${it.id}</span>
                  <span class="bag-pill ${hasIt ? "in-bag" : ""}">${pillText}</span>
                </div>
              </div>
            </div>
            <div class="picker-actions">
              <button class="glass-btn xs primary" data-pick-equip="${state.equipPickKind}:${it.id}">+ Tạo</button>
            </div>
          </div>
        `;
      }).join(""),
    };
  }

  function renderEquips(ctx) {
    const equippedIds = new Set();
    (state.data.actors?._data || []).forEach((a) => {
      if (!a || !Array.isArray(a._equips)) return;
      a._equips.forEach((eq) => {
        if (eq && eq._itemId > 0) equippedIds.add(`${eq._dataClass}:${eq._itemId}`);
      });
    });

    const pWeapons = state.data.party?._weapons || {};
    const pArmors = state.data.party?._armors || {};
    const weapons = (state.data.weapons || []).filter((w) => w && (pWeapons[w.id] > 0 || equippedIds.has(`weapon:${w.id}`)));
    const armors = (state.data.armors || []).filter((a) => a && (pArmors[a.id] > 0 || equippedIds.has(`armor:${a.id}`)));

    const renderIndCard = (kind, inst) => {
      const isEq = equippedIds.has(`${kind}:${inst.id}`);
      const baseId = inst.baseItemId || inst.id;
      const base = findBaseItem(ctx.gameDb, kind, baseId);
      const rc = base ? base.rarityColor : "#94a3b8";
      const baseDur = base ? SE.computeBaseDurability(base, kind) : { dur: kind === "weapon" ? 1500 : -1, durMax: kind === "weapon" ? 1500 : 114514, unbreakable: false };
      const isInherentArmor = kind === "armor" && baseDur.dur < 0;
      const unbreak = SE.isEquipUnbreakable(inst, kind, base);
      const corrupted = SE.isEquipCorruptedDurability(inst, kind);
      const noDestroy = kind === "armor" && SE.isEquipNoSelfDestruct(inst);
      const selfDestructHint = kind === "armor" ? (SE.SELF_DESTRUCT_ARMOR_INFO?.[Number(baseId)] || "") : "";
      const hasDur = !isInherentArmor && Number(inst.durMax || -1) > 0 && Number(inst.durability || 0) > 0;
      const params = inst.params || [0, 0, 0, 0, 0, 0, 0, 0];
      const displayName = String(inst.name || (base ? base.names.vi : `#${inst.id}`))
        .replace(/\\str\[120\]/g, getStr(120, "Imouto"))
        .replace(/\\str\[121\]/g, getStr(121, "Onii-chan"));

      let durMarkup = "";
      if (isInherentArmor) {
        durMarkup = selfDestructHint
          ? `<span class="badge ${noDestroy ? "success" : "warning"}" style="white-space:normal">${noDestroy ? "Đã chống tự hủy" : esc(selfDestructHint)}</span>`
          : `<span style="color:var(--text-muted)">Trang bị mặc định không hao mòn</span>`;
        if (corrupted) {
          durMarkup += `<button class="glass-btn sm" data-fix-dur="${kind}:${inst.id}">Sửa cờ lỗi</button>`;
        }
      } else if (corrupted) {
        durMarkup = `<span class="badge" style="background:rgba(239,68,68,.16);color:#ef4444;border-color:rgba(239,68,68,.35)">⚠ Lỗi độ bền (${inst.durability}/${inst.durMax})</span><button class="glass-btn sm primary" data-fix-dur="${kind}:${inst.id}">Sửa lỗi</button>`;
      } else if (unbreak) {
        durMarkup = `<span style="color:var(--success);font-weight:700">Độ bền: ∞ (Bất hoại)</span>`;
      } else if (hasDur) {
        durMarkup = `<span>Độ bền: <strong>${inst.durability}/${inst.durMax}</strong></span><button class="glass-btn sm" data-fix-dur="${kind}:${inst.id}">Sửa đầy</button>`;
      } else {
        durMarkup = `<span style="color:var(--text-muted)">Độ bền: ${inst.durability}/${inst.durMax}</span><button class="glass-btn sm" data-fix-dur="${kind}:${inst.id}">Sửa đầy</button>`;
      }

      const togglesMarkup = `
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
          ${kind === "armor" ? `
            <label style="display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:600;cursor:pointer" title="Tự giữ & đeo lại khi game tự hủy trang bị (qua ngày đổi thời tiết, hồi sinh, vỡ heo đất...). Gỡ thủ công trong túi vẫn hoạt động bình thường.">
              <span>Không tự phá hủy</span>
              <span class="switch"><input type="checkbox" data-eq-nodestroy="${inst.id}" ${noDestroy ? "checked" : ""}><span class="slider"></span></span>
            </label>
          ` : ""}
          ${isInherentArmor ? "" : `
            <label style="display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:600;cursor:pointer">
              <span>Bất hoại</span>
              <span class="switch"><input type="checkbox" data-eq-unbreak="${kind}:${inst.id}" ${unbreak ? "checked" : ""}><span class="slider"></span></span>
            </label>
          `}
        </div>
      `;

      return `
        <div class="editor-card glass-surface" style="padding:13px 14px;gap:10px">
          <div style="display:flex;align-items:center;gap:10px;min-width:0">
            <div class="picker-main-btn" data-inspect-item="${kind}:${baseId}" title="Bấm xem chi tiết">
              ${renderIconFrame(inst.iconIndex || (base ? base.iconIndex : 0), 30, rc)}
              <div style="flex:1;min-width:0">
                <div class="owned-item-name" style="font-size:14px">${esc(displayName)}</div>
                <div class="item-card-sub">Ind #${inst.id} · Gốc #${baseId} ${isEq ? "· Đang trang bị" : ""}</div>
              </div>
            </div>
            ${isEq ? `<span class="badge success">Đang đeo</span>` : `<button class="glass-btn sm danger" data-del-eq="${kind}:${inst.id}">Xóa</button>`}
          </div>
          <div class="param-grid-4">
            ${PARAM_LABELS.map((lbl, i) => `
              <div class="field">
                <label style="font-size:10.5px">${lbl}</label>
                <input class="glass-input" style="padding:5px 7px;font-size:12.5px" type="number" inputmode="numeric" data-eq-param="${kind}:${inst.id}:${i}" value="${params[i] || 0}">
              </div>
            `).join("")}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding-top:6px;border-top:1px solid var(--divider)">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px">
              ${durMarkup}
            </div>
            ${togglesMarkup}
          </div>
        </div>
      `;
    };

    const corruptedWeapons = weapons.filter((w) => SE.isEquipCorruptedDurability(w, "weapon"));
    const corruptedArmors = armors.filter((a) => SE.isEquipCorruptedDurability(a, "armor"));
    const vulnerableArmors = armors.filter((a) => SE.SELF_DESTRUCT_ARMOR_INFO?.[Number(a.baseItemId || a.id)] && !SE.isEquipNoSelfDestruct(a));
    const pickedEq = renderEquipPickerRows(ctx);
    const groupDefs = state.equipPickKind === "weapon" ? WEAPON_GROUPS : ARMOR_GROUPS;

    const weaponsCard = renderAccCard({
      id: "eq_weapons",
      title: `Vũ khí đang có (${weapons.length})`,
      metaHtml: `<span class="badge">YEP_ItemCore</span>`,
      actionsHtml: corruptedWeapons.length ? `<button class="glass-btn sm primary" id="fixAllCorruptedWeaponsBtn">Sửa ${corruptedWeapons.length} vũ khí lỗi</button>` : "",
      bodyHtml: weapons.length ? weapons.map((w) => renderIndCard("weapon", w)).join("") : `<div style="color:var(--text-muted);font-size:13px">Chưa có vũ khí nào.</div>`,
    });

    const armorsActions = [
      corruptedArmors.length ? `<button class="glass-btn sm primary" id="fixAllCorruptedArmorsBtn">Sửa ${corruptedArmors.length} giáp lỗi</button>` : "",
      vulnerableArmors.length ? `<button class="glass-btn sm accent-tint" id="protectAllSelfDestructBtn" title="Bật Không tự phá hủy cho Búp bê thời tiết, Lông Vũ Phượng Hoàng, Heo Đất, Khoai Tây Chiên…">Chống tự hủy (${vulnerableArmors.length})</button>` : "",
    ].filter(Boolean).join("");

    const armorsCard = renderAccCard({
      id: "eq_armors",
      title: `Trang bị / Giáp đang có (${armors.length})`,
      metaHtml: `<span class="badge">YEP_ItemCore</span>`,
      actionsHtml: armorsActions,
      bodyHtml: armors.length ? armors.map((a) => renderIndCard("armor", a)).join("") : `<div style="color:var(--text-muted);font-size:13px">Chưa có trang bị nào.</div>`,
    });

    const pickerCard = renderAccCard({
      id: "eq_picker",
      title: `Tạo vũ khí / trang bị mới`,
      actionsHtml: `
        <div class="chip-row">
          <button class="chip-btn ${state.equipPickKind === "weapon" ? "active" : ""}" data-epk="weapon">Vũ khí (${(ctx.gameDb.weapons || []).filter(isObtainable).length})</button>
          <button class="chip-btn ${state.equipPickKind === "armor" ? "active" : ""}" data-epk="armor">Trang bị (${(ctx.gameDb.armors || []).filter(isObtainable).length})</button>
        </div>
      `,
      bodyHtml: `
        <div class="picker-toolbar">
          <div class="search-box" style="flex:1;min-width:180px">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input class="glass-input" id="saveEquipPickInput" type="search" value="${esc(state.equipPickQuery)}" placeholder="Tìm trong đủ ${pickedEq.total} ${state.equipPickKind === "weapon" ? "vũ khí" : "trang bị"}… (bấm tên xem chi tiết)">
          </div>
          <button class="glass-btn sm" id="toggleEquipPickerExpandBtn">${state.equipPickExpanded ? "Khung gọn" : "Mở rộng hết"}</button>
        </div>
        <div class="filter-strip">
          <div class="chip-row scroll-chips">
            ${groupDefs.map(([gid, lbl]) => `
              <button class="chip-btn ${state.equipPickGroup === gid ? "active" : ""}" data-epg="${gid}">${lbl}</button>
            `).join("")}
          </div>
          <div class="chip-row scroll-chips">
            ${RARITY_CHIPS.map(([rid, lbl, col]) => `
              <button class="chip-btn ${state.equipPickRarity === rid ? "active" : ""}" data-epr="${rid}">
                ${col ? `<span class="rarity-dot" style="background:${col}"></span>` : ""}${lbl}
              </button>
            `).join("")}
          </div>
        </div>
        <div class="picker-meta-bar">
          <span id="equipPickerCountLabel">Hiển thị <strong>${pickedEq.count}</strong> / ${pickedEq.total} ${state.equipPickKind === "weapon" ? "vũ khí" : "trang bị"}</span>
          <span class="badge accent">Bấm tên xem chi tiết</span>
        </div>
        <div class="picker-grid ${state.equipPickExpanded ? "is-expanded" : ""}" id="saveEquipPickerGrid">${pickedEq.html}</div>
      `,
    });

    return `
      <div class="guide-main">
        <div class="editor-grid">
          ${weaponsCard}
          ${armorsCard}
        </div>
        ${pickerCard}
      </div>
    `;
  }

  function renderAdvanced() {
    const q = state.advFilter.trim().toLowerCase();
    const matchItem = (it, prefix) => !q || `${prefix}${it.id} ${it.name} ${it.desc}`.toLowerCase().includes(q);

    // Raw internal variables/switches for power users (hidden inside collapsed <details> by default)
    const vdata = state.data.variables?._data || [];
    const sdata = state.data.switches?._data || [];
    const rvq = state.rawVarQuery.trim().toLowerCase();
    const rsq = state.rawSwQuery.trim().toLowerCase();

    const rawVars = [];
    for (let i = 1; i < Math.max(vdata.length, 320); i++) {
      const val = vdata[i];
      if (!rvq && (val === null || val === undefined || val === 0 || val === "")) continue;
      const lbl = KNOWN_VAR_MAP[i] || "";
      if (rvq && !`${i} ${lbl} ${val}`.toLowerCase().includes(rvq)) continue;
      rawVars.push({ id: i, val, lbl });
    }

    const rawSws = [];
    for (let i = 1; i < Math.max(sdata.length, 501); i++) {
      const val = Boolean(sdata[i]);
      if (state.rawSwOnlyOn && !val) continue;
      const lbl = KNOWN_SW_MAP[i] || "";
      if (rsq && !`${i} ${lbl}`.toLowerCase().includes(rsq)) continue;
      rawSws.push({ id: i, val, lbl });
    }

    const varCardsHtml = VAR_GROUPS.map((g, gi) => {
      const items = g.items.filter((it) => matchItem(it, "v"));
      if (!items.length) return "";
      const bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:8px">
          ${items.map((it) => {
            const cur = getVar(it.id, 0);
            const ctrlHtml = it.options
              ? `<select class="glass-input adv-row-ctrl" data-bind-var-select="${it.id}">
                  ${it.options.map(([ov, ol]) => `<option value="${ov}" ${Number(cur) === Number(ov) ? "selected" : ""}>${esc(ol)}</option>`).join("")}
                </select>`
              : `<input class="glass-input adv-row-ctrl" type="number" inputmode="numeric" ${it.min !== undefined ? `min="${it.min}"` : ""} ${it.max !== undefined ? `max="${it.max}"` : ""} data-bind-var="${it.id}" value="${esc(cur)}">`;
            return `
              <div class="adv-row">
                <div class="adv-row-meta">
                  <div class="adv-row-title"><span>${esc(it.name)}</span><span class="badge">V[${it.id}]</span></div>
                  <div class="adv-row-desc">${esc(it.desc)}</div>
                </div>
                ${ctrlHtml}
              </div>
            `;
          }).join("")}
        </div>
      `;
      return renderAccCard({
        id: `adv_var_${gi}`,
        title: esc(g.title),
        metaHtml: `<span class="badge accent">${items.length} biến</span>`,
        bodyHtml,
      });
    }).join("");

    const swCardsHtml = SWITCH_GROUPS.map((g, gi) => {
      const items = g.items.filter((it) => matchItem(it, "s"));
      if (!items.length) return "";
      const bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:8px">
          ${items.map((it) => `
            <div class="adv-row">
              <div class="adv-row-meta">
                <div class="adv-row-title"><span>${esc(it.name)}</span><span class="badge">S[${it.id}]</span></div>
                <div class="adv-row-desc">${esc(it.desc)}</div>
              </div>
              <label class="switch"><input type="checkbox" data-bind-sw="${it.id}" ${getSw(it.id) ? "checked" : ""}><span class="slider"></span></label>
            </div>
          `).join("")}
        </div>
      `;
      return renderAccCard({
        id: `adv_sw_${gi}`,
        title: esc(g.title),
        metaHtml: `<span class="badge success">${items.length} công tắc</span>`,
        bodyHtml,
      });
    }).join("");

    const rawCardHtml = renderAccCard({
      id: "adv_raw",
      title: "Chế độ Nâng cao: Biến &amp; Switch nội bộ",
      metaHtml: `<span class="badge">Power User</span>`,
      bodyHtml: `
        <div class="note-callout glass-surface">Lưu ý: Nhiều biến/công tắc nội bộ do engine &amp; plugin tự quản lý (như bộ đếm animation, UI, ngôn ngữ <code>V[1]</code>…). Chỉ chỉnh khi bạn biết chính xác ID cần sửa.</div>
        <div class="editor-grid">
          <div style="display:flex;flex-direction:column;gap:8px">
            <div class="adv-group-title">Tất cả biến khác 0 (${rawVars.length})</div>
            <input class="glass-input" id="rawVarSearchInput" value="${esc(state.rawVarQuery)}" placeholder="Lọc theo ID (VD: 88, 129)…">
            <div style="max-height:300px;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:6px">
              ${rawVars.slice(0, 160).map((v) => `
                <div class="var-row">
                  <span class="badge" style="min-width:52px;justify-content:center">V[${v.id}]</span>
                  <div style="flex:1;min-width:0;font-size:12px;color:var(--text-secondary)">${esc(v.lbl || "Biến nội bộ #" + v.id)}</div>
                  <input class="glass-input var-row-input" data-bind-var-raw="${v.id}" value="${esc(Array.isArray(v.val) ? JSON.stringify(v.val) : (v.val ?? 0))}">
                </div>
              `).join("")}
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div class="adv-group-title">Tất cả công tắc (${rawSws.length})</div>
            <div class="toolbar-row">
              <input class="glass-input" id="rawSwSearchInput" style="flex:1" value="${esc(state.rawSwQuery)}" placeholder="Lọc ID công tắc…">
              <label style="display:flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap;cursor:pointer">
                <input type="checkbox" id="rawSwOnlyOnChk" ${state.rawSwOnlyOn ? "checked" : ""}> Chỉ BẬT
              </label>
            </div>
            <div style="max-height:300px;overflow-y:auto;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px">
              ${rawSws.slice(0, 200).map((s) => `
                <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 9px;border-radius:10px;background:var(--glass-bg-subtle);border:1px solid var(--divider)">
                  <span style="font-size:12px;font-weight:600;font-variant-numeric:tabular-nums" title="${esc(s.lbl)}">S[${s.id}]</span>
                  <label class="switch"><input type="checkbox" data-bind-sw="${s.id}" ${s.val ? "checked" : ""}><span class="slider"></span></label>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      `,
    });

    return `
      <div class="guide-main">
        <div class="editor-card glass-surface" style="padding:13px 15px">
          <div class="search-box" style="flex:none">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input class="glass-input" id="advFilterInput" type="search" value="${esc(state.advFilter)}" placeholder="Tìm nhanh biến số / công tắc theo công dụng (VD: tim đỏ, tắm, thời tiết, cởi đồ…)">
          </div>
        </div>
        <div class="editor-grid">
          ${varCardsHtml}
          ${swCardsHtml}
        </div>
        ${rawCardHtml}
      </div>
    `;
  }

  function renderBackups() {
    if (!state.backups.length) {
      return `<div class="empty-state glass-surface">Chưa có bản sao lưu nào. Trước mỗi lần ghi đè save, hệ thống sẽ tự động tạo bản sao lưu an toàn.</div>`;
    }
    return `
      <div class="editor-card glass-surface">
        <h3>
          <span>Lịch sử Sao lưu tự động <span class="badge" style="margin-left:4px">${state.backups.length} bản</span></span>
          <button class="glass-btn sm danger" id="deleteAllBackupsBtn">Xóa tất cả</button>
        </h3>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${state.backups.map((b) => `
            <div class="owned-item-card glass-surface">
              <div class="owned-item-top">
                <div class="owned-item-info">
                  <div class="owned-item-name">${esc(b.filename)}</div>
                  <div class="item-card-sub">Slot: ${esc(b.slot)} · ${esc(b.mtimeIso || "")} · ${(b.fileSize / 1024).toFixed(1)} KB</div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0">
                  <button class="glass-btn sm" data-restore-backup="${esc(b.filename)}">Khôi phục</button>
                  <button class="glass-btn sm danger" data-delete-backup="${esc(b.filename)}">Xóa</button>
                </div>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  async function render(container, ctx) {
    state.lastContainer = container;
    state.lastCtx = ctx;

    if (state.mode === "detecting") await detectModeAndRefresh();
    if (!state.data && state.slots.length) {
      const firstValid = state.slots.find((s) => !s.error);
      if (firstValid) {
        try { await loadSlot(firstValid, ctx); } catch (_) {}
      }
    }

    const isAndroid = state.mode === "android";
    const subtabHtml = {
      overview: state.data ? renderOverview() : "",
      actors: state.data ? renderActors() : "",
      items: state.data ? renderItems(ctx) : "",
      equips: state.data ? renderEquips(ctx) : "",
      advanced: state.data ? renderAdvanced() : "",
      backups: renderBackups(),
    }[state.subtab] || "";

    const saveActionLabel = isAndroid
      ? (state.activeUri ? "Lưu trực tiếp" : "Xuất .rmmzsave")
      : (state.isExternal || state.mode === "offline" ? "Tải .rmmzsave" : "Lưu (Backup)");

    const slotsCollapsed = isCollapsed("slots_panel");
    const activeSummaryBadge = state.data
      ? `<span class="badge success">${esc(state.activeSlot || "save")} · Ngày ${esc(getVar(66, 1))} · ${Number(state.data.party?._gold || 0).toLocaleString()} G</span>`
      : "";

    container.innerHTML = `
      <div class="guide-main save-editor-main">
        <div class="panel-header glass-surface acc-card ${slotsCollapsed ? "is-collapsed" : ""}" data-acc-card="slots_panel">
          <div class="acc-head" data-acc-toggle="slots_panel" role="button" tabindex="0" aria-expanded="${slotsCollapsed ? "false" : "true"}">
            <div class="acc-title-wrap" style="align-items:flex-start">
              ${CHEVRON_SVG}
              <div class="page-title-block">
                <h1 style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0">
                  <span>Chỉnh sửa Save Game</span>
                  ${isAndroid ? `<span class="badge success">Offline Android</span>` : ""}
                  ${slotsCollapsed ? activeSummaryBadge : ""}
                </h1>
                ${!slotsCollapsed ? `<p class="page-subtitle">${isAndroid
                  ? "Chọn thư mục save hoặc 1 file .rmmzsave để chỉnh trực tiếp (tự động sao lưu trước khi ghi)."
                  : `Nén chuẩn RMMZ zlib, kiểm tra YEP_ItemCore &amp; tự động sao lưu${state.saveDir ? ` · <code>${esc(state.saveDir)}</code>` : ""}`
                }</p>` : ""}
              </div>
            </div>
            <div class="acc-actions" data-acc-stop style="display:flex;gap:6px;flex-wrap:wrap">
              ${isAndroid ? `
                <button class="glass-btn primary sm" id="androidPickFolderBtn">Chọn thư mục</button>
                <button class="glass-btn sm" id="androidPickFileBtn">Mở 1 file</button>
                ${state.data ? `<button class="glass-btn sm" id="androidExportBtn">Xuất sao</button>` : ""}
              ` : `
                <button class="glass-btn sm" id="refreshSavesBtn">Tải lại</button>
              `}
            </div>
          </div>

          <div class="acc-body" ${slotsCollapsed ? "hidden" : ""}>
            ${isAndroid && !state.data ? `
              <div class="note-callout glass-surface">Mẹo tìm file save trên Android: Trong game vào màn hình <strong>Lưu / Tải</strong> → nhấn biểu tượng <strong>Thư mục</strong> ở góc dưới trái để xem đường dẫn thư mục save, rồi chọn thư mục hoặc file <code>file0.rmmzsave</code> tại đây!</div>
            ` : ""}

            <div class="save-slots-grid">
              ${state.slots.map((s) => `
                <div class="slot-card glass-surface ${!state.isExternal && state.activeSlot === s.name ? "active" : ""}" data-select-slot="${esc(s.name)}">
                  <div class="slot-card-head">
                    <span class="slot-name">${esc(s.name)}</span>
                    <span class="badge">${esc(s.playtime || "")}</span>
                  </div>
                  ${s.error ? `<div style="color:var(--danger);font-size:12px">Lỗi: ${esc(s.error)}</div>` : `
                    <div class="slot-stats">
                      <span>Ngày <strong>${esc(s.day)}</strong></span>
                      <span>· <strong>${Number(s.gold || 0).toLocaleString()} G</strong></span>
                    </div>
                    <div class="slot-stats" style="color:var(--text-muted);font-size:11.5px">
                      <span>${esc(s.imoutoName || "Imouto")}</span>
                      <span>· ${formatTime(s.timestamp)}</span>
                    </div>
                  `}
                </div>
              `).join("")}

              ${!isAndroid ? `
                <label class="slot-card upload-dropzone" id="uploadSaveZone">
                  <input type="file" id="uploadSaveInput" accept=".rmmzsave" hidden>
                  <span>+ Mở file .rmmzsave</span>
                  <span style="font-size:11px;font-weight:500;opacity:.8">Kéo thả save điện thoại / ngoài</span>
                </label>
              ` : ""}
            </div>
          </div>
        </div>

        <div class="save-subtabs-bar">
          <div class="save-subtabs glass-surface" id="saveSubtabsTrack">
            ${[
              ["overview", "Tổng quan"],
              ["actors", "Nhân vật"],
              ["items", "Kho đồ"],
              ["equips", "Trang bị"],
              ["advanced", "Biến & Switch"],
              ["backups", `Sao lưu (${state.backups.length})`],
            ].map(([id, lbl]) => `
              <button class="subtab-btn ${state.subtab === id ? "active" : ""}" data-save-subtab="${id}">${lbl}</button>
            `).join("")}
          </div>
          ${state.data && state.subtab !== "backups" ? `
            <button class="glass-btn sm" id="toggleAllAccBtn" title="Thu gọn hoặc mở tất cả mục">Thu gọn / Mở hết</button>
          ` : ""}
        </div>

        ${state.data || state.subtab === "backups" ? subtabHtml : `<div class="empty-state glass-surface">Hãy chọn một slot save hoặc mở file <code>.rmmzsave</code> để bắt đầu chỉnh sửa.</div>`}
      </div>

      ${state.data ? `
        <div class="sticky-save-bar glass-chrome">
          <div class="sticky-save-status" id="stickySaveStatus"></div>
          <div style="display:flex;gap:6px;flex-shrink:0">
            <button class="glass-btn sm" id="revertSaveBtn" ${!state.dirty ? "disabled" : ""}>Hoàn tác</button>
            <button class="glass-btn primary sm" id="commitSaveBtn">${saveActionLabel}</button>
          </div>
        </div>
      ` : ""}
    `;

    updateDirtyBar();
    bindEvents(container, ctx);
  }

  function bindEvents(container, ctx) {
    bindInspectButtons(container, ctx);

    const pickFolder = container.querySelector("#androidPickFolderBtn");
    if (pickFolder) pickFolder.addEventListener("click", () => window.AndroidSaveBridge.pickSaveFolder());
    const pickFile = container.querySelector("#androidPickFileBtn");
    if (pickFile) pickFile.addEventListener("click", () => window.AndroidSaveBridge.pickSaveFile());
    const expBtn = container.querySelector("#androidExportBtn");
    if (expBtn) expBtn.addEventListener("click", () => {
      try {
        const b64 = SE.uint8ToBase64(SE.encodeRmmzSaveBytes(state.data));
        const fname = state.activeSlot.endsWith(".rmmzsave") ? state.activeSlot : `${state.activeSlot}.rmmzsave`;
        window.AndroidSaveBridge.exportSaveFile(fname, b64);
      } catch (err) {
        ctx.toast("Lỗi xuất file: " + err.message, "err");
      }
    });

    const refreshBtn = container.querySelector("#refreshSavesBtn");
    if (refreshBtn) refreshBtn.addEventListener("click", async () => {
      await detectModeAndRefresh();
      render(container, ctx);
      ctx.toast("Đã làm mới danh sách save.", "ok");
    });

    container.querySelectorAll("[data-select-slot]").forEach((el) => {
      el.addEventListener("click", async () => {
        const slotName = el.dataset.selectSlot;
        const slotObj = state.slots.find((s) => s.name === slotName);
        if (!slotObj) return;
        if (state.dirty && !confirm("Bạn có thay đổi chưa lưu. Vẫn chuyển sang slot khác?")) return;
        try {
          await loadSlot(slotObj, ctx);
          render(container, ctx);
          ctx.toast(`Đã mở ${slotName}.rmmzsave`, "ok");
        } catch (err) {
          ctx.toast("Lỗi mở save: " + err.message, "err");
        }
      });
    });

    const uploadInput = container.querySelector("#uploadSaveInput");
    const uploadZone = container.querySelector("#uploadSaveZone");
    const handleFile = async (file) => {
      if (!file) return;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const obj = SE.decodeRmmzSaveBytes(bytes);
        const errs = SE.validateSavePayload(obj);
        if (errs.length) throw new Error(errs.join("; "));
        state.activeSlot = file.name.replace(/\.rmmzsave$/i, "");
        state.activeUri = null;
        state.isExternal = true;
        state.data = obj;
        state.originalJson = JSON.stringify(obj);
        markDirty(ctx);
        render(container, ctx);
        ctx.toast(`Đã giải mã file: ${file.name}`, "ok");
      } catch (err) {
        ctx.toast("Lỗi đọc file: " + err.message, "err");
      }
    };
    if (uploadInput) uploadInput.addEventListener("change", (e) => handleFile(e.target.files[0]));
    if (uploadZone) {
      uploadZone.addEventListener("dragover", (e) => { e.preventDefault(); });
      uploadZone.addEventListener("drop", (e) => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); });
    }

    // Collapsible Accordion Toggle (instant surgical DOM toggle — ZERO re-render & ZERO scroll jump!)
    container.querySelectorAll("[data-acc-stop]").forEach((el) => {
      el.addEventListener("click", (e) => e.stopPropagation());
    });
    container.querySelectorAll("[data-acc-toggle]").forEach((head) => {
      const toggleFn = () => {
        const key = head.dataset.accToggle;
        const card = head.closest("[data-acc-card]");
        const body = card ? card.querySelector(":scope > .acc-body") : null;
        const nextCol = !isCollapsed(key);
        state.collapsed[key] = nextCol;
        if (key === "slots_panel") {
          const sy = window.scrollY;
          render(container, ctx);
          window.scrollTo(0, sy);
          return;
        }
        if (card) card.classList.toggle("is-collapsed", nextCol);
        head.setAttribute("aria-expanded", nextCol ? "false" : "true");
        if (body) body.hidden = nextCol;
      };
      head.addEventListener("click", toggleFn);
      head.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleFn(); }
      });
    });

    const toggleAllBtn = container.querySelector("#toggleAllAccBtn");
    if (toggleAllBtn) {
      toggleAllBtn.addEventListener("click", () => {
        const cards = [...container.querySelectorAll("[data-acc-card]")].filter((c) => c.dataset.accCard !== "slots_panel" && c.dataset.accCard !== "adv_raw");
        if (!cards.length) return;
        const anyOpen = cards.some((c) => !c.classList.contains("is-collapsed"));
        cards.forEach((c) => {
          const k = c.dataset.accCard;
          state.collapsed[k] = anyOpen;
          c.classList.toggle("is-collapsed", anyOpen);
          const h = c.querySelector(":scope > [data-acc-toggle]");
          const b = c.querySelector(":scope > .acc-body");
          if (h) h.setAttribute("aria-expanded", anyOpen ? "false" : "true");
          if (b) b.hidden = anyOpen;
        });
        popFeedback(toggleAllBtn);
      });
    }

    container.querySelectorAll("[data-save-subtab]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const track = container.querySelector("#saveSubtabsTrack");
        const trackScroll = track ? track.scrollLeft : 0;
        const sy = window.scrollY;
        state.subtab = btn.dataset.saveSubtab;
        if (state.subtab === "backups") await refreshBackups();
        render(container, ctx);
        const track2 = container.querySelector("#saveSubtabsTrack");
        if (track2) track2.scrollLeft = trackScroll;
        window.scrollTo(0, Math.min(sy, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)));
      });
    });

    // God Mode (Switch 100 — official QJ.MPMZ.tl.ex_isPlayerMuteki switch)
    container.querySelectorAll("[data-godmode-toggle]").forEach((el) => el.addEventListener("change", () => {
      const on = el.checked;
      setSw(100, on);
      if (on) {
        const leader = (state.data.actors?._data || []).find((a) => a && a._actorId === 1);
        if (leader && Number(leader._hp || 0) <= 0) leader._hp = 999;
      }
      const sy = window.scrollY;
      markDirty(ctx);
      render(container, ctx);
      window.scrollTo(0, sy);
      ctx.toast(on ? "Đã bật chế độ Bất tử (Vô địch · S[100])! Nhớ bấm Lưu nhé." : "Đã tắt chế độ Bất tử.", "ok");
    }));

    // Overview & Variable bindings
    const gIn = container.querySelector("[data-bind-gold]");
    if (gIn) gIn.addEventListener("input", () => { state.data.party._gold = Math.max(0, Number(gIn.value) || 0); markDirty(ctx); });
    const sIn = container.querySelector("[data-bind-steps]");
    if (sIn) sIn.addEventListener("input", () => { state.data.party._steps = Math.max(0, Number(sIn.value) || 0); markDirty(ctx); });
    container.querySelectorAll("[data-gold-add]").forEach((b) => b.addEventListener("click", () => {
      state.data.party._gold = Math.max(0, Number(state.data.party._gold || 0) + Number(b.dataset.goldAdd));
      if (gIn) gIn.value = String(state.data.party._gold);
      markDirty(ctx); popFeedback(b);
    }));
    container.querySelectorAll("[data-gold-set]").forEach((b) => b.addEventListener("click", () => {
      state.data.party._gold = Number(b.dataset.goldSet);
      if (gIn) gIn.value = String(state.data.party._gold);
      markDirty(ctx); popFeedback(b);
    }));
    container.querySelectorAll("[data-bind-var]").forEach((el) => el.addEventListener("input", () => {
      const id = Number(el.dataset.bindVar);
      const raw = el.value;
      setVar(id, raw === "" ? 0 : (isNaN(Number(raw)) ? raw : Number(raw)));
      markDirty(ctx);
    }));
    container.querySelectorAll("[data-bind-var-select]").forEach((el) => el.addEventListener("change", () => {
      setVar(Number(el.dataset.bindVarSelect), Number(el.value));
      markDirty(ctx);
    }));
    container.querySelectorAll("[data-bind-str]").forEach((el) => el.addEventListener("input", () => {
      setStr(Number(el.dataset.bindStr), el.value);
      markDirty(ctx);
    }));

    // Actors
    container.querySelectorAll("[data-actor-field]").forEach((el) => el.addEventListener("input", () => {
      const [aid, field] = el.dataset.actorField.split(":");
      const act = (state.data.actors._data || []).find((a) => a && a._actorId === Number(aid));
      if (act) { act[field] = Number(el.value) || 0; markDirty(ctx); }
    }));
    container.querySelectorAll("[data-actor-exp]").forEach((el) => el.addEventListener("input", () => {
      const aid = Number(el.dataset.actorExp);
      const act = (state.data.actors._data || []).find((a) => a && a._actorId === aid);
      if (act) { act._exp = act._exp || {}; act._exp[String(act._classId || aid)] = Math.max(0, Number(el.value) || 0); markDirty(ctx); }
    }));
    container.querySelectorAll("[data-actor-pp]").forEach((el) => el.addEventListener("input", () => {
      const [aid, idx] = el.dataset.actorPp.split(":").map(Number);
      const act = (state.data.actors._data || []).find((a) => a && a._actorId === aid);
      if (act) { act._paramPlus = act._paramPlus || [0,0,0,0,0,0,0,0]; act._paramPlus[idx] = Number(el.value) || 0; markDirty(ctx); }
    }));
    container.querySelectorAll("[data-actor-heal]").forEach((btn) => btn.addEventListener("click", () => {
      const aid = Number(btn.dataset.actorHeal);
      const act = (state.data.actors._data || []).find((a) => a && a._actorId === aid);
      if (act) { act._hp = Math.max(act._hp || 0, 999); act._mp = Math.max(act._mp || 0, 999); markDirty(ctx); render(container, ctx); ctx.toast("Đã hồi HP/MP!", "ok"); }
    }));

    // Items (surgical DOM updates — ZERO scroll jump!)
    const ownedHost = container.querySelector("#ownedItemsHost");
    if (ownedHost) bindOwnedItemEvents(ownedHost, container, ctx);

    const setOwned99Btn = container.querySelector("#setOwnedAll99Btn");
    if (setOwned99Btn) setOwned99Btn.addEventListener("click", () => {
      state.data.party = state.data.party || {};
      state.data.party._items = state.data.party._items || {};
      let cnt = 0;
      for (const k of Object.keys(state.data.party._items)) {
        if (Number(state.data.party._items[k]) > 0) { state.data.party._items[k] = 99; cnt++; }
      }
      markDirty(ctx);
      patchOwnedItemsDom(container, ctx);
      popFeedback(setOwned99Btn);
      ctx.toast(`Đã đặt ${cnt} vật phẩm đang có lên ×99!`, "ok");
    });

    const addAll99Btn = container.querySelector("#addAllItems99Btn");
    if (addAll99Btn) addAll99Btn.addEventListener("click", () => {
      const allItems = (ctx.gameDb.items || []).filter(isObtainable);
      if (!confirm(`Thêm toàn bộ ${allItems.length} vật phẩm thật (có icon) trong game với số lượng ×99 vào save này?`)) return;
      state.data.party = state.data.party || {};
      state.data.party._items = state.data.party._items || {};
      for (const it of allItems) {
        if (it && it.id > 0) state.data.party._items[String(it.id)] = 99;
      }
      markDirty(ctx);
      patchOwnedItemsDom(container, ctx);
      popFeedback(addAll99Btn);
      ctx.toast(`Đã thêm toàn bộ ${allItems.length} vật phẩm (×99) vào ${state.activeSlot}!`, "ok");
    });

    function bindPickerItemButtons(gridEl) {
      bindInspectButtons(gridEl, ctx);
      gridEl.querySelectorAll("[data-pick-item]").forEach((btn) => btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const [idStr, qtyStr] = btn.dataset.pickItem.split(":");
        const id = Number(idStr);
        const qty = Number(qtyStr || 1);
        const hostEl = container.querySelector("#ownedItemsHost");
        const heightBefore = hostEl ? hostEl.offsetHeight : 0;
        const scrollBefore = window.scrollY;
        const gridScrollBefore = gridEl.scrollTop;
        await addItemOrEquip("item", id, qty, ctx);
        popFeedback(btn);
        const heightAfter = hostEl ? hostEl.offsetHeight : 0;
        const delta = heightAfter - heightBefore;
        window.scrollTo(0, Math.max(0, scrollBefore + delta));
        gridEl.scrollTop = gridScrollBefore;
      }));
    }

    const ipi = container.querySelector("#saveItemPickInput");
    const pickerGrid = container.querySelector("#saveItemPickerGrid");
    const updateItemPickerDom = () => {
      if (!pickerGrid) return;
      const res = renderItemPickerRows(ctx);
      pickerGrid.innerHTML = res.html;
      const cntLbl = container.querySelector("#itemPickerCountLabel");
      if (cntLbl) cntLbl.innerHTML = `Hiển thị <strong>${res.count}</strong> / ${res.total} vật phẩm`;
      bindPickerItemButtons(pickerGrid);
    };
    if (pickerGrid) bindPickerItemButtons(pickerGrid);
    if (ipi && pickerGrid) ipi.addEventListener("input", (e) => {
      state.itemPickQuery = e.target.value;
      updateItemPickerDom();
    });
    container.querySelectorAll("[data-ipc]").forEach((btn) => btn.addEventListener("click", () => {
      state.itemPickCat = btn.dataset.ipc;
      container.querySelectorAll("[data-ipc]").forEach((b) => b.classList.toggle("active", b === btn));
      updateItemPickerDom();
    }));
    container.querySelectorAll("[data-ipr]").forEach((btn) => btn.addEventListener("click", () => {
      state.itemPickRarity = btn.dataset.ipr;
      container.querySelectorAll("[data-ipr]").forEach((b) => b.classList.toggle("active", b === btn));
      updateItemPickerDom();
    }));
    const expItemPickBtn = container.querySelector("#toggleItemPickerExpandBtn");
    if (expItemPickBtn && pickerGrid) expItemPickBtn.addEventListener("click", () => {
      state.itemPickExpanded = !state.itemPickExpanded;
      pickerGrid.classList.toggle("is-expanded", state.itemPickExpanded);
      expItemPickBtn.textContent = state.itemPickExpanded ? "Khung gọn" : "Mở rộng hết";
    });

    // Equips
    const findInd = (kind, id) => {
      const list = kind === "weapon" ? state.data.weapons : state.data.armors;
      return (list || []).find((x) => x && Number(x.id) === Number(id));
    };
    container.querySelectorAll("[data-eq-param]").forEach((el) => el.addEventListener("input", () => {
      const [kind, id, idx] = el.dataset.eqParam.split(":");
      const inst = findInd(kind, Number(id));
      if (inst) { inst.params = inst.params || [0,0,0,0,0,0,0,0]; inst.params[Number(idx)] = Number(el.value) || 0; markDirty(ctx); }
    }));
    container.querySelectorAll("[data-fix-dur]").forEach((btn) => btn.addEventListener("click", () => {
      const [kind, id] = btn.dataset.fixDur.split(":");
      const inst = findInd(kind, Number(id));
      if (inst) {
        const base = findBaseItem(ctx.gameDb, kind, inst.baseItemId || inst.id);
        const sy = window.scrollY;
        SE.repairEquipDurability(inst, kind, base);
        markDirty(ctx);
        render(container, ctx);
        window.scrollTo(0, sy);
        ctx.toast("Đã sửa đầy & khôi phục độ bền chuẩn!", "ok");
      }
    }));
    container.querySelectorAll("[data-eq-unbreak]").forEach((el) => el.addEventListener("change", () => {
      const [kind, id] = el.dataset.eqUnbreak.split(":");
      const inst = findInd(kind, Number(id));
      if (inst) {
        const base = findBaseItem(ctx.gameDb, kind, inst.baseItemId || inst.id);
        const sy = window.scrollY;
        SE.setEquipUnbreakable(inst, kind, base, el.checked);
        markDirty(ctx);
        render(container, ctx);
        window.scrollTo(0, sy);
        ctx.toast(el.checked ? "Đã bật Bất hoại (∞) cho trang bị!" : "Đã tắt Bất hoại và khôi phục độ bền gốc.", "ok");
      }
    }));
    container.querySelectorAll("[data-eq-nodestroy]").forEach((el) => el.addEventListener("change", () => {
      const id = Number(el.dataset.eqNodestroy);
      const inst = findInd("armor", id);
      if (inst) {
        const base = findBaseItem(ctx.gameDb, "armor", inst.baseItemId || inst.id);
        const sy = window.scrollY;
        SE.setEquipNoSelfDestruct(inst, "armor", base, el.checked);
        markDirty(ctx);
        render(container, ctx);
        window.scrollTo(0, sy);
        ctx.toast(el.checked ? "Đã bật Không tự phá hủy! Gỡ thủ công vẫn bình thường." : "Đã tắt Không tự phá hủy.", "ok");
      }
    }));
    const protectAllBtn = container.querySelector("#protectAllSelfDestructBtn");
    if (protectAllBtn) protectAllBtn.addEventListener("click", () => {
      let n = 0;
      for (const a of (state.data.armors || [])) {
        if (!a) continue;
        const bid = Number(a.baseItemId || a.id);
        if (SE.SELF_DESTRUCT_ARMOR_INFO?.[bid] && !SE.isEquipNoSelfDestruct(a)) {
          const base = findBaseItem(ctx.gameDb, "armor", bid);
          SE.setEquipNoSelfDestruct(a, "armor", base, true);
          n++;
        }
      }
      const sy = window.scrollY;
      markDirty(ctx);
      render(container, ctx);
      window.scrollTo(0, sy);
      ctx.toast(`Đã bật Không tự phá hủy cho ${n} trang bị dễ biến mất!`, "ok");
    });
    const fixAllW = container.querySelector("#fixAllCorruptedWeaponsBtn");
    if (fixAllW) fixAllW.addEventListener("click", () => {
      let n = 0;
      for (const w of (state.data.weapons || [])) {
        if (w && SE.isEquipCorruptedDurability(w, "weapon")) {
          const base = findBaseItem(ctx.gameDb, "weapon", w.baseItemId || w.id);
          SE.repairEquipDurability(w, "weapon", base);
          n++;
        }
      }
      const sy = window.scrollY;
      markDirty(ctx);
      render(container, ctx);
      window.scrollTo(0, sy);
      ctx.toast(`Đã sửa lỗi độ bền cho ${n} vũ khí!`, "ok");
    });
    const fixAllA = container.querySelector("#fixAllCorruptedArmorsBtn");
    if (fixAllA) fixAllA.addEventListener("click", () => {
      let n = 0;
      for (const a of (state.data.armors || [])) {
        if (a && SE.isEquipCorruptedDurability(a, "armor")) {
          const base = findBaseItem(ctx.gameDb, "armor", a.baseItemId || a.id);
          SE.repairEquipDurability(a, "armor", base);
          n++;
        }
      }
      const sy = window.scrollY;
      markDirty(ctx);
      render(container, ctx);
      window.scrollTo(0, sy);
      ctx.toast(`Đã sửa lỗi cờ độ bền cho ${n} trang bị!`, "ok");
    });
    container.querySelectorAll("[data-del-eq]").forEach((btn) => btn.addEventListener("click", () => {
      const [kind, id] = btn.dataset.delEq.split(":");
      const pk = kind === "weapon" ? "_weapons" : "_armors";
      if (state.data.party?.[pk]) delete state.data.party[pk][id];
      markDirty(ctx); render(container, ctx);
    }));
    container.querySelectorAll("[data-epk]").forEach((btn) => btn.addEventListener("click", () => {
      state.equipPickKind = btn.dataset.epk;
      state.equipPickGroup = "all";
      const sy = window.scrollY;
      render(container, ctx);
      window.scrollTo(0, sy);
    }));

    function bindEquipPickerButtons(gridEl) {
      bindInspectButtons(gridEl, ctx);
      gridEl.querySelectorAll("[data-pick-equip]").forEach((btn) => btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const [kind, id] = btn.dataset.pickEquip.split(":");
        try {
          popFeedback(btn);
          await addItemOrEquip(kind, Number(id), 1, ctx);
        } catch (err) {
          ctx.toast("Lỗi: " + err.message, "err");
        }
      }));
    }

    const epi = container.querySelector("#saveEquipPickInput");
    const equipPickerGrid = container.querySelector("#saveEquipPickerGrid");
    const updateEquipPickerDom = () => {
      if (!equipPickerGrid) return;
      const res = renderEquipPickerRows(ctx);
      equipPickerGrid.innerHTML = res.html;
      const cntLbl = container.querySelector("#equipPickerCountLabel");
      if (cntLbl) cntLbl.innerHTML = `Hiển thị <strong>${res.count}</strong> / ${res.total} ${state.equipPickKind === "weapon" ? "vũ khí" : "trang bị"}`;
      bindEquipPickerButtons(equipPickerGrid);
    };
    if (equipPickerGrid) bindEquipPickerButtons(equipPickerGrid);
    if (epi && equipPickerGrid) epi.addEventListener("input", (e) => {
      state.equipPickQuery = e.target.value;
      updateEquipPickerDom();
    });
    container.querySelectorAll("[data-epg]").forEach((btn) => btn.addEventListener("click", () => {
      state.equipPickGroup = btn.dataset.epg;
      container.querySelectorAll("[data-epg]").forEach((b) => b.classList.toggle("active", b === btn));
      updateEquipPickerDom();
    }));
    container.querySelectorAll("[data-epr]").forEach((btn) => btn.addEventListener("click", () => {
      state.equipPickRarity = btn.dataset.epr;
      container.querySelectorAll("[data-epr]").forEach((b) => b.classList.toggle("active", b === btn));
      updateEquipPickerDom();
    }));
    const expEquipPickBtn = container.querySelector("#toggleEquipPickerExpandBtn");
    if (expEquipPickBtn && equipPickerGrid) expEquipPickBtn.addEventListener("click", () => {
      state.equipPickExpanded = !state.equipPickExpanded;
      equipPickerGrid.classList.toggle("is-expanded", state.equipPickExpanded);
      expEquipPickBtn.textContent = state.equipPickExpanded ? "Khung gọn" : "Mở rộng hết";
    });

    // Advanced categorized filter + raw bindings
    const advIn = container.querySelector("#advFilterInput");
    if (advIn) advIn.addEventListener("input", (e) => {
      const pos = e.target.selectionStart;
      state.advFilter = e.target.value;
      render(container, ctx);
      const nx = container.querySelector("#advFilterInput");
      if (nx) { nx.focus(); nx.setSelectionRange(pos, pos); }
    });
    const rvIn = container.querySelector("#rawVarSearchInput");
    if (rvIn) rvIn.addEventListener("input", (e) => {
      const pos = e.target.selectionStart;
      state.rawVarQuery = e.target.value;
      state.collapsed.adv_raw = false;
      const sy = window.scrollY;
      render(container, ctx);
      window.scrollTo(0, sy);
      const nx = container.querySelector("#rawVarSearchInput"); if (nx) { nx.focus(); nx.setSelectionRange(pos, pos); }
    });
    const rsIn = container.querySelector("#rawSwSearchInput");
    if (rsIn) rsIn.addEventListener("input", (e) => {
      const pos = e.target.selectionStart;
      state.rawSwQuery = e.target.value;
      state.collapsed.adv_raw = false;
      const sy = window.scrollY;
      render(container, ctx);
      window.scrollTo(0, sy);
      const nx = container.querySelector("#rawSwSearchInput"); if (nx) { nx.focus(); nx.setSelectionRange(pos, pos); }
    });
    const rson = container.querySelector("#rawSwOnlyOnChk");
    if (rson) rson.addEventListener("change", () => {
      state.rawSwOnlyOn = rson.checked;
      state.collapsed.adv_raw = false;
      const sy = window.scrollY;
      render(container, ctx);
      window.scrollTo(0, sy);
    });
    container.querySelectorAll("[data-bind-var-raw]").forEach((el) => el.addEventListener("input", () => {
      const id = Number(el.dataset.bindVarRaw);
      const s = el.value.trim();
      let v = s;
      if (s === "") v = null;
      else if (s.startsWith("[") || s.startsWith("{")) { try { v = JSON.parse(s); } catch (_) { v = s; } }
      else if (!isNaN(Number(s))) v = Number(s);
      setVar(id, v); markDirty(ctx);
    }));
    container.querySelectorAll("[data-bind-sw]").forEach((el) => el.addEventListener("change", () => {
      setSw(Number(el.dataset.bindSw), el.checked);
      markDirty(ctx);
    }));

    // Backups restore & delete
    container.querySelectorAll("[data-restore-backup]").forEach((btn) => btn.addEventListener("click", async () => {
      const fn = btn.dataset.restoreBackup;
      if (!confirm(`Khôi phục bản backup "${fn}"?`)) return;
      try {
        if (state.mode === "android") {
          const b64 = window.AndroidSaveBridge.readBackup(fn);
          const obj = SE.decodeRmmzSaveBytes(SE.base64ToUint8(b64));
          state.data = obj;
          markDirty(ctx);
          state.subtab = "overview";
          render(container, ctx);
          ctx.toast(`Đã nạp bản backup ${fn} — bấm Lưu trực tiếp để ghi đè!`, "ok");
          return;
        }
        const res = await fetch("/api/backups/restore", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filename: fn }),
        });
        const j = await res.json();
        if (!res.ok || !j.ok) throw new Error(j.error || "Khôi phục thất bại.");
        await detectModeAndRefresh();
        const slot = state.slots.find((s) => s.name === fn.split(".", 1)[0]);
        if (slot) await loadSlot(slot, ctx);
        render(container, ctx);
        ctx.toast(`Đã khôi phục ${j.restoredTo} thành công!`, "ok");
      } catch (err) {
        ctx.toast("Lỗi khôi phục: " + err.message, "err");
      }
    }));

    container.querySelectorAll("[data-delete-backup]").forEach((btn) => btn.addEventListener("click", async () => {
      const fn = btn.dataset.deleteBackup;
      if (!confirm(`Xóa vĩnh viễn bản sao lưu "${fn}"?`)) return;
      try {
        if (state.mode === "android") {
          const j = JSON.parse(window.AndroidSaveBridge.deleteBackup(fn) || "{}");
          if (!j.ok) throw new Error(j.error || "Xóa backup thất bại.");
        } else {
          const res = await fetch("/api/backups/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ filename: fn }),
          });
          const j = await res.json();
          if (!res.ok || !j.ok) throw new Error(j.error || "Xóa backup thất bại.");
        }
        await refreshBackups();
        render(container, ctx);
        ctx.toast(`Đã xóa bản sao lưu ${fn}`, "ok");
      } catch (err) {
        ctx.toast("Lỗi xóa sao lưu: " + err.message, "err");
      }
    }));

    const delAllBakBtn = container.querySelector("#deleteAllBackupsBtn");
    if (delAllBakBtn) delAllBakBtn.addEventListener("click", async () => {
      if (!confirm(`Xóa vĩnh viễn toàn bộ ${state.backups.length} bản sao lưu?`)) return;
      try {
        if (state.mode === "android") {
          const j = JSON.parse(window.AndroidSaveBridge.deleteAllBackups() || "{}");
          if (!j.ok) throw new Error(j.error || "Xóa tất cả backup thất bại.");
        } else {
          const res = await fetch("/api/backups/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ all: true }),
          });
          const j = await res.json();
          if (!res.ok || !j.ok) throw new Error(j.error || "Xóa tất cả backup thất bại.");
        }
        await refreshBackups();
        render(container, ctx);
        ctx.toast("Đã xóa toàn bộ bản sao lưu!", "ok");
      } catch (err) {
        ctx.toast("Lỗi xóa sao lưu: " + err.message, "err");
      }
    });

    // Sticky Save Bar
    const revertBtn = container.querySelector("#revertSaveBtn");
    if (revertBtn) revertBtn.addEventListener("click", () => {
      if (!state.originalJson) return;
      state.data = JSON.parse(state.originalJson);
      markDirty(ctx);
      render(container, ctx);
      ctx.toast("Đã hoàn tác mọi thay đổi chưa lưu.", "ok");
    });

    const commitBtn = container.querySelector("#commitSaveBtn");
    if (commitBtn) commitBtn.addEventListener("click", async () => {
      commitBtn.disabled = true;
      try {
        await saveCurrent(ctx);
        render(container, ctx);
      } catch (err) {
        ctx.toast("Lỗi lưu file: " + err.message, "err");
      } finally {
        commitBtn.disabled = false;
      }
    });
  }

  window.SaveEditor = { render, addItemOrEquip };
})();
