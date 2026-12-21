/**
 * Exact ShiroinIconAtlas renderer matching bin/www/js/plugins/rpg_custom_MZ.js
 * - Icons in native64Ids displayed > 32px use /assets/IconSet_native64.png (4 cols, 64x64 cell)
 * - All other icons use /assets/IconSet.png (16 cols, 32x32 cell)
 */
(function () {
  const DEFAULT_NATIVE_64 = [
    302, 528, 531, 922, 930, 116, 400,
    864, 865, 866, 867, 868, 869, 870, 871, 872, 873, 874, 875, 876, 877, 878, 879,
    880, 881, 882, 883, 884, 885, 886, 887, 888, 889, 890, 891, 892, 893, 894, 895
  ];

  const slotMap = new Map(DEFAULT_NATIVE_64.map((id, slot) => [id, slot]));

  function configure(nativeIds) {
    if (!Array.isArray(nativeIds)) return;
    slotMap.clear();
    nativeIds.forEach((id, slot) => slotMap.set(Number(id), slot));
  }

  function iconStyle(iconIndex, size = 36) {
    const idx = Number(iconIndex || 0);
    if (!idx || idx <= 0) return null;
    const hdSlot = size > 32 ? slotMap.get(idx) : undefined;
    const isHd = hdSlot !== undefined;
    const cell = isHd ? 64 : 32;
    const cols = isHd ? 4 : 16;
    const sheetW = isHd ? 256 : 512;
    const sheetH = isHd ? 640 : 2880;
    const pos = isHd ? hdSlot : idx;
    const col = pos % cols;
    const row = Math.floor(pos / cols);
    const scale = size / cell;
    const url = isHd ? "./assets/IconSet_native64.png" : "./assets/IconSet.png";
    const bgX = -(col * cell * scale);
    const bgY = -(row * cell * scale);
    const bgW = sheetW * scale;
    const bgH = sheetH * scale;
    return `width:${size}px;height:${size}px;background-image:url('${url}');background-position:${bgX}px ${bgY}px;background-size:${bgW}px ${bgH}px;background-repeat:no-repeat;`;
  }

  function renderIconHtml(iconIndex, size = 36, extraClass = "") {
    const st = iconStyle(iconIndex, size);
    if (!st) {
      return `<span class="game-icon ${extraClass}" style="width:${size}px;height:${size}px;display:inline-grid;place-items:center;opacity:0.35;font-size:${Math.round(size * 0.45)}px;">✦</span>`;
    }
    return `<span class="game-icon ${extraClass}" style="${st}" aria-hidden="true"></span>`;
  }

  function renderIconFrame(iconIndex, size = 36, rarityColor = "#94a3b8", frameClass = "") {
    const safeColor = rarityColor || "#94a3b8";
    return `<div class="icon-frame ${frameClass}" style="--rarity-color:${safeColor}">${renderIconHtml(iconIndex, size)}</div>`;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function rarityLabel(tier, lang = "vi") {
    const map = {
      vi: { 0: "Thường", 1: "Lam", 2: "Tím", 3: "Hồng", 4: "Hoàng kim", 5: "Thần thoại" },
      en: { 0: "Common", 1: "Blue", 2: "Purple", 3: "Pink", 4: "Gold", 5: "Mythic" },
      cn: { 0: "普通", 1: "蓝色", 2: "紫色", 3: "粉色", 4: "史诗金", 5: "神话红" },
      tw: { 0: "普通", 1: "藍色", 2: "紫色", 3: "粉色", 4: "史詩金", 5: "神話紅" },
      ja: { 0: "一般", 1: "青", 2: "紫", 3: "ピンク", 4: "金", 5: "赤" },
    };
    const m = map[lang] || map.vi;
    return m[Number(tier || 0)] || m[0];
  }

  window.IconRenderer = { configure, renderIconHtml, renderIconFrame, esc, rarityLabel };
})();
