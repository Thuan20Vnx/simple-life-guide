/**
 * Smart One-Click Vietnamese Translator for Untranslated Game Text (CN/JP/EN -> VI).
 * - Tier 1: Persistent localStorage cache + curated offline game glossary (instant, 0ms)
 * - Tier 2: Android Native Bridge (AndroidSaveBridge.translateTextAsync) or PC Local Server (/api/translate)
 * - Tier 3: Direct client fetch fallback (when online)
 */
(function () {
  const CACHE_KEY = "sl_trans_cache_v1";
  const CJK_RE = /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/;
  const VI_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

  // Curated offline glossary for common untranslated CN/EN game terms, tarot, skills, states
  const OFFLINE_GLOSSARY = {
    "魔术师": "Pháp Sư (The Magician)",
    "女帝": "Nữ Hoàng (The Empress)",
    "隐者": "Ẩn Sĩ (The Hermit)",
    "倒吊人": "Kẻ Treo Ngược (The Hanged Man)",
    "月": "Mặt Trăng (The Moon)",
    "审判": "Phán Xét (Judgement)",
    "肉排片": "Thịt Bít Tết Thái Lát",
    "椰子蟹": "Cua Dừa",
    "炸薯条": "Khoai Tây Chiên",
    "天妇罗妖精": "Yêu Tinh Tempura",
    "福袋？": "Túi Phúc?",
    "晴天": "Trời Nắng",
    "阴天": "Trời U Ám",
    "雨天": "Trời Mưa",
    "炎热天": "Ngày Nắng Nóng",
    "妹妹的约定:不要受伤": "Lời Hứa Của Em Gái: Không Được Bị Thương",
    "妹妹的约定:肉料理": "Lời Hứa Của Em Gái: Món Thịt",
    "妹妹的慰藉": "Sự An Ủi Của Em Gái",
    "暗杀者匕首": "Dao Găm Sát Thủ",
    "犬咬": "Nanh Chó",
    "五枝刀": "Ngũ Chi Đao",
    "金萝卜大剑": "Đại Kiếm Cà Rốt Vàng",
    "镜花水月": "Kính Hoa Thủy Nguyệt",
    "色拉的数位笔": "Bút Vẽ Kỹ Thuật Số Của Sera",
    "妹妹的外套": "Áo Khoác Của Em Gái",
    "妹妹的泳装": "Đồ Bơi Của Em Gái",
    "兔兔涂鸦": "Hình Vẽ Bậy Thỏ Con",
    "色欲恶魔的契约": "Khế Ước Ác Quỷ Sắc Dục",
    "傲慢恶魔的契约": "Khế Ước Ác Quỷ Kiêu Ngạo",
    "无法战斗": "Mất Khả Năng Chiến Đấu",
    "测试用无敌BUFF": "BUFF Bất Tử (Dùng Thử Nghiệm)",
    "兴奋": "Hưng Phấn",
    "兽": "Quái Thú",
    "【恶魔诅咒】": "【Lời Nguyền Ác Quỷ】",
    "热死了…": "Nóng Chết Mất…",
    "怪物迷彩": "Ngụy Trang Quái Vật",
    "杂鱼哥哥": "Anh Trai Gà Mờ",
    "初号机枢": "Lõi Sơ Hiệu Cơ",
    "真视之瞳": "Con Mắt Chân Thị",
    "平衡之力": "Sức Mạnh Cân Bằng",
    "生命力": "Sinh Lực",
    "闪步CD缩减": "Giảm Hồi Chiêu Lướt",
    "中毒抗性": "Kháng Độc",
    "武器节制": "Tiết Chế Độ Bền Vũ Khí",
    "魔法节制": "Tiết Chế Ma Pháp",
    "Lecture": "Bài Giảng / Thuyết Giáo",
    "The Toilet": "Phòng Vệ Sinh",
    "Promise to See the Sea": "Lời Hứa Đi Ngắm Biển",
    "Midnight Visit I": "Lẻn Vào Phòng Đêm I",
    "Midnight Visit II": "Lẻn Vào Phòng Đêm II",
    "Peeping while Undressing III": "Nhìn Trộm Thay Đồ III",
    "Lewd Treatment III": "Chữa Trị Nhạy Cảm III",
    "Soliloquy": "Độc Thoại",
    "Angels in White?": "Thiên Thần Áo Trắng?",
    "Too Hot?": "Nóng Quá Chăng?",
    "By the Fan": "Ngồi Trước Quạt",
    "Demon's Curse": "Lời Nguyền Ác Quỷ",
    "Imouto's Cooking": "Em Gái Nấu Ăn",
    "Drink Cola": "Uống Cola",
    "In Heat": "Đang Phát Tình",
    "Horror Videotape": "Băng Video Kinh Dị",
  };

  let cache = {};
  try {
    cache = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch (_) {
    cache = {};
  }

  function saveCache() {
    try {
      const keys = Object.keys(cache);
      if (keys.length > 800) {
        for (const k of keys.slice(0, 200)) delete cache[k];
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (_) {}
  }

  function needsTranslation(text, targetLang = "vi") {
    const s = String(text || "").trim();
    if (!s || s.length < 1) return false;
    if (targetLang === "vi") {
      if (CJK_RE.test(s)) return true;
      // Ignore URLs, pure numeric/code tokens, and short technical badges (like "HP +10", "S-A-1", "ATK")
      const stripped = s.replace(/https?:\/\/\S+/g, "").replace(/[0-9%+\-.,:/()[\]·•~♥♡?!#_*]+/g, " ").trim();
      if (!stripped || stripped.length < 4) return false;
      if (VI_DIACRITIC_RE.test(stripped)) return false;
      // Check if it looks like real English words (>= 2 words or a known non-Vietnamese English word >= 5 letters)
      const words = stripped.split(/\s+/).filter((w) => /^[A-Za-z']+$/.test(w));
      if (words.length >= 2) return true;
      if (words.length === 1 && words[0].length >= 5) {
        const ignore = new Set(["Imouto", "Onii", "Polaroid", "Tarot", "Boss", "Status", "Common", "Legend", "Uncommon", "Mythic", "Discord", "Email", "Steam", "Patreon", "Android", "Windows", "Nvidia", "Radeon", "SteamDeck", "Backup", "Save", "Guide", "Video", "Audio", "Mouse", "Shift", "Space", "Enter", "Esc", "Ctrl", "Zako", "Mammon", "Ginkela", "Jackalope", "Mio", "Sera"]);
        if (!ignore.has(words[0])) return true;
      }
      return false;
    }
    if (targetLang === "en") {
      return CJK_RE.test(s);
    }
    return false;
  }

  // Android async callback bridge
  const pendingAndroid = new Map();
  let reqCounter = 1;
  window.__onAndroidTranslateResult = function (reqId, payloadStr) {
    const entry = pendingAndroid.get(reqId);
    if (!entry) return;
    pendingAndroid.delete(reqId);
    try {
      const p = JSON.parse(payloadStr || "{}");
      if (p.ok && p.translated) entry.resolve(p.translated);
      else entry.reject(new Error(p.error || "Không thể dịch lúc này."));
    } catch (e) {
      entry.reject(e);
    }
  };

  function translateViaAndroid(text, tl) {
    return new Promise((resolve, reject) => {
      const id = `tr_${Date.now()}_${reqCounter++}`;
      const timer = setTimeout(() => {
        if (pendingAndroid.has(id)) {
          pendingAndroid.delete(id);
          reject(new Error("Hết thời gian dịch (kiểm tra kết nối mạng)."));
        }
      }, 10000);
      pendingAndroid.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      window.AndroidSaveBridge.translateTextAsync(id, text, tl);
    });
  }

  async function translateText(text, targetLang = "vi") {
    const clean = String(text || "").trim();
    if (!clean) return "";
    const tl = targetLang === "cn" ? "zh-CN" : targetLang === "tw" ? "zh-TW" : targetLang;
    const key = `${tl}::${clean}`;

    if (cache[key]) return cache[key];
    if (tl === "vi" && OFFLINE_GLOSSARY[clean]) {
      cache[key] = OFFLINE_GLOSSARY[clean];
      saveCache();
      return OFFLINE_GLOSSARY[clean];
    }

    let translated = "";

    // Tier 2a: Android Native Bridge (works inside APK with INTERNET permission)
    if (window.AndroidSaveBridge && typeof window.AndroidSaveBridge.translateTextAsync === "function") {
      translated = await translateViaAndroid(clean, tl);
    } else {
      // Tier 2b: Local PC Server proxy (CORS-free, only when hosted on local server)
      const isLocalServer = /^(127\.0\.0\.1|localhost|192\.168\.|10\.)/.test(location.hostname);
      let triedServer = false;
      if (isLocalServer) {
        try {
          const res = await fetch("/api/translate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: clean, target: tl }),
          });
          if (res.ok) {
            triedServer = true;
            const j = await res.json();
            if (j.ok && j.translated) translated = j.translated;
            else if (j.error) throw new Error(j.error);
          }
        } catch (err) {
          if (triedServer) throw err;
        }
      }

      // Tier 3: Direct Google Translate GTX fallback (offline browser mode)
      if (!translated) {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(clean)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Không kết nối được máy chủ dịch.");
        const arr = await res.json();
        if (Array.isArray(arr) && Array.isArray(arr[0])) {
          translated = arr[0].map((seg) => (Array.isArray(seg) ? seg[0] : "")).join("").trim();
        }
      }
    }

    if (!translated) throw new Error("Không nhận được bản dịch.");
    cache[key] = translated;
    saveCache();
    return translated;
  }

  const TRANSLATE_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>`;

  function escAttr(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /**
   * Returns a compact translate icon button if the text needs translation, else "".
   */
  function renderButton(text, targetLang = "vi", compact = false) {
    if (!needsTranslation(text, targetLang)) return "";
    return `<button type="button" class="translate-btn${compact ? " compact" : ""}" data-translate-src="${escAttr(text)}" data-translate-lang="${escAttr(targetLang)}" title="Dịch sang Tiếng Việt" aria-label="Dịch">${TRANSLATE_SVG}${compact ? "" : "<span>Dịch</span>"}</button>`;
  }

  /**
   * Bind click handlers to all [data-translate-src] buttons inside rootEl.
   * Translates the nearest [data-translatable-target] or inserts an inline translated callout right beneath!
   */
  function bind(rootEl, toastFn) {
    if (!rootEl) return;
    rootEl.querySelectorAll("[data-translate-src]").forEach((btn) => {
      if (btn.dataset.trBound) return;
      btn.dataset.trBound = "1";
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();

        // Toggle back to original if already translated
        const wrap = btn.closest("[data-tr-block]") || btn.parentElement;
        const existingOut = wrap ? wrap.querySelector(":scope > .translated-inline") : null;
        if (btn.dataset.trState === "done" && existingOut) {
          const showing = !existingOut.hidden;
          existingOut.hidden = showing;
          btn.classList.toggle("is-active", !showing);
          const lbl = btn.querySelector("span");
          if (lbl) lbl.textContent = showing ? "Dịch" : "Ẩn dịch";
          return;
        }

        const src = btn.dataset.translateSrc || "";
        const tl = btn.dataset.translateLang || "vi";
        btn.disabled = true;
        btn.classList.add("is-loading");
        try {
          const out = await translateText(src, tl);
          let box = existingOut;
          if (!box && wrap) {
            box = document.createElement("div");
            box.className = "translated-inline";
            wrap.appendChild(box);
          }
          if (box) {
            box.hidden = false;
            box.textContent = out;
          }
          btn.dataset.trState = "done";
          btn.classList.add("is-active");
          const lbl = btn.querySelector("span");
          if (lbl) lbl.textContent = "Ẩn dịch";
        } catch (err) {
          if (toastFn) toastFn("Chưa dịch được (cần mạng lần đầu): " + (err.message || err), "err");
        } finally {
          btn.disabled = false;
          btn.classList.remove("is-loading");
        }
      });
    });
  }

  window.TextTranslator = {
    needsTranslation,
    translateText,
    renderButton,
    bind,
    TRANSLATE_SVG,
  };
})();
