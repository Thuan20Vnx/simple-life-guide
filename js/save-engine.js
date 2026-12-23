/**
 * 100% Offline RMMZ + YEP_ItemCore Save Engine (Client-side JS + pako.min.js)
 * Works identically on Android WebView (offline), Mobile Browser, and Desktop.
 */
(function () {
  const utf8Dec = new TextDecoder("utf-8");
  const utf8Enc = new TextEncoder();

  function base64ToUint8(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function uint8ToBase64(bytes) {
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      const sub = bytes.subarray(i, Math.min(i + chunk, bytes.length));
      binary += String.fromCharCode.apply(null, sub);
    }
    return btoa(binary);
  }

  /**
   * Exact RMMZ StorageManager format:
   * File bytes are UTF-8 encoding of a Latin-1 string containing zlib (level 1) compressed UTF-8 JSON.
   */
  function decodeRmmzSaveBytes(rawBytes) {
    if (!window.pako) throw new Error("Thiếu thư viện nén pako.min.js.");
    const latin1Str = utf8Dec.decode(rawBytes);
    const compBytes = new Uint8Array(latin1Str.length);
    for (let i = 0; i < latin1Str.length; i++) {
      compBytes[i] = latin1Str.charCodeAt(i) & 0xff;
    }
    const inflated = window.pako.inflate(compBytes);
    const jsonStr = typeof inflated === "string" ? inflated : utf8Dec.decode(inflated);
    return JSON.parse(jsonStr);
  }

  function encodeRmmzSaveBytes(obj) {
    if (!window.pako) throw new Error("Thiếu thư viện nén pako.min.js.");
    const errs = validateSavePayload(obj);
    if (errs.length) throw new Error(errs.join("; "));
    const jsonBytes = utf8Enc.encode(JSON.stringify(obj));
    const compBytes = window.pako.deflate(jsonBytes, { level: 1 });
    let latin1Str = "";
    const chunk = 0x8000;
    for (let i = 0; i < compBytes.length; i += chunk) {
      const sub = compBytes.subarray(i, Math.min(i + chunk, compBytes.length));
      latin1Str += String.fromCharCode.apply(null, sub);
    }
    const encoded = utf8Enc.encode(latin1Str);
    // In-memory round-trip integrity check before returning
    const verify = decodeRmmzSaveBytes(encoded);
    if (!verify || typeof verify !== "object" || !verify.party) {
      throw new Error("Kiểm tra nén/giải nén lại thất bại — đã hủy để bảo vệ save.");
    }
    return encoded;
  }

  function validateSavePayload(data) {
    const errs = [];
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return ["Dữ liệu save phải là đối tượng JSON hợp lệ."];
    }
    for (const req of ["party", "actors", "variables", "switches"]) {
      if (!data[req] || typeof data[req] !== "object") {
        errs.push(`Thiếu hoặc sai kiểu trường bắt buộc: ${req}`);
      }
    }
    for (const lk of ["items", "weapons", "armors"]) {
      if (data[lk] !== undefined && data[lk] !== null && !Array.isArray(data[lk])) {
        errs.push(`Trường '${lk}' bắt buộc phải là mảng (Array) để tránh lỗi YEP_ItemCore.`);
      }
    }
    return errs;
  }

  function extractSummary(data, filename, size, extra = {}) {
    const vdata = data?.variables?._data || [];
    const sdata = data?.strings?._data || [];
    const party = data?.party || {};
    const vget = (i, d = 0) => (vdata[i] !== undefined && vdata[i] !== null ? vdata[i] : d);
    const sget = (i, d = "") => (sdata[i] !== undefined && sdata[i] !== null ? String(sdata[i]) : d);
    const name = String(filename || "save").replace(/\.rmmzsave$/i, "");
    return {
      name,
      filename: filename || `${name}.rmmzsave`,
      fileSize: size || 0,
      playtime: extra.playtime || "--:--:--",
      timestamp: extra.timestamp || Date.now(),
      gold: Number(party._gold || 0),
      steps: Number(party._steps || 0),
      day: vget(66, 1),
      hour: vget(61, 0),
      minute: vget(62, 0),
      affection: vget(12, 0),
      imoutoName: sget(120, "Imouto"),
      brotherName: sget(121, "Onii-chan"),
      itemCount: Object.values(party._items || {}).filter((v) => Number(v) > 0).length,
      weaponCount: Object.values(party._weapons || {}).filter((v) => Number(v) > 0).length,
      armorCount: Object.values(party._armors || {}).filter((v) => Number(v) > 0).length,
      uri: extra.uri || null,
    };
  }

  function _colorRank(note) {
    const table = { 16: 1, 15: 2, 14: 3, 13: 4, 1: 5 };
    const m = (note || "").match(/<颜色\s*:\s*(\d+)\s*>/);
    return m ? (table[Number(m[1])] || 0) : 0;
  }

  /**
   * Exact port of YEP_X_ItemDurability.js (DataManager.processIDurNotetags1 + calcDefaultDurability).
   * In this game:
   * - Weapons always have positive durability (base 500..8000 + 75*(ATK+MAT), modified by tags),
   *   and <Unbreakable> sets durability = 114514, durMax = 114514, unbreakable = true.
   * - Armors default to durability = -1, durMax = 114514 (inherently unbreakable), except Armor #50 (<Durability: 10>).
   */
  function computeBaseDurability(base, kind) {
    const note = (base && (base.rawNote ?? base.note)) || "";
    const params = (base && Array.isArray(base.params)) ? base.params : [0, 0, 0, 0, 0, 0, 0, 0];
    let dur = -999;
    let durMax = 114514;
    let unbreakable = false;
    let extraDur = 0;
    let extraMul = 1.0;

    for (const line of String(note).split(/[\r\n]+/)) {
      let m;
      if ((m = line.match(/<DURABILITY:[ ](\d+)>/i))) {
        dur = Math.max(1, parseInt(m[1], 10));
      } else if ((m = line.match(/<DURABILITY MAXIMUM:[ ](\d+)>/i))) {
        durMax = parseInt(m[1], 10);
      } else if (/<(?:UNBREAKABLE|BYPASS DURABILITY)>/i.test(line)) {
        dur = 9999999;
        unbreakable = true;
      } else if ((m = line.match(/<extraDurability:[ ](\d+)>/i))) {
        extraDur += parseInt(m[1], 10);
      } else if ((m = line.match(/<extraMultiplyDurability:[ ]([\d.]+)>/i))) {
        extraMul *= parseFloat(m[1]);
      }
    }

    if (dur === -999) {
      if (kind === "weapon") {
        let baseVal = 500;
        if (note.includes("<颜色:13>")) baseVal = 8000;
        if (note.includes("<颜色:14>")) baseVal = 3500;
        if (note.includes("<颜色:15>")) baseVal = 1500;
        if (note.includes("<颜色:16>")) baseVal = 800;
        const atk = Number(params[2] || 0);
        const mat = Number(params[4] || 0);
        dur = baseVal + (atk * 75) + (mat * 75);
      } else {
        dur = -1;
      }
    }

    if (dur > 0) {
      dur += extraDur;
      dur = Math.floor(dur * extraMul);
    }

    if (dur > 0) {
      dur = Math.min(dur, durMax);
      durMax = dur;
    }

    return { dur, durMax, unbreakable };
  }

  /**
   * Exact port of YEP_ItemCore.js DataManager.makeIndependentEquipTemplateFingerprint.
   * Ensures Common Event #2's migrateFingerprintedIndependentEquips() recognizes created/edited
   * equipment and does NOT strip `unbreakable` or overwrite user-edited `params` on load.
   */
  function _fnv1a32(text, seed) {
    let hash = seed >>> 0;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      hash ^= code & 0xff;
      hash = Math.imul(hash, 0x01000193);
      hash ^= code >>> 8;
      hash = Math.imul(hash, 0x01000193);
    }
    return (`00000000${(hash >>> 0).toString(16)}`).slice(-8);
  }

  function computeTemplateFingerprint(base, kind) {
    if (!base || (kind !== "weapon" && kind !== "armor" && kind !== "item")) return null;
    const params = [];
    for (let i = 0; i < 8; i++) {
      const v = Array.isArray(base.params) ? Number(base.params[i]) : 0;
      params.push(Number.isFinite(v) ? v : 0);
    }
    const traits = Array.isArray(base.traits)
      ? base.traits.map((t) => {
          if (!t) return null;
          const code = Number(t.code);
          const dataId = Number(t.dataId);
          const value = Number(t.value);
          return [
            Number.isFinite(code) ? code : 0,
            Number.isFinite(dataId) ? dataId : 0,
            Number.isFinite(value) ? value : 0,
          ];
        })
      : [];
    const note = String(base.rawNote ?? base.note ?? "").replace(/\r\n?/g, "\n");
    const source = JSON.stringify({
      kind,
      baseItemId: Number(base.id) || 0,
      price: Number(base.price) || 0,
      params,
      traits,
      note,
    });
    return `1:${_fnv1a32(source, 0x811c9dc5)}${_fnv1a32(source, 0x9747b28c)}`;
  }

  function _getParamId(text) {
    const s = String(text || "").trim().toUpperCase();
    if (["MHP", "MAXHP", "MAX HP", "HP"].includes(s)) return 0;
    if (["MMP", "MAXMP", "MAX MP", "MP"].includes(s)) return 1;
    if (["ATK", "ATTACK"].includes(s)) return 2;
    if (["DEF", "DEFENSE"].includes(s)) return 3;
    if (["MAT", "MAGIC ATTACK", "M.ATTACK", "INT"].includes(s)) return 4;
    if (["MDF", "MAGIC DEFENSE", "M.DEFENSE", "RES"].includes(s)) return 5;
    if (["AGI", "AGILITY", "SPD"].includes(s)) return 6;
    if (["LUK"].includes(s)) return 7;
    return null;
  }

  function _getXParamId(text) {
    const s = String(text || "").trim().toUpperCase();
    if (["HIT", "HIT RATE"].includes(s)) return 0;
    if (["EVA", "EVADE", "EVASION"].includes(s)) return 1;
    if (["CRI", "CRITICAL", "CRITICAL HIT"].includes(s)) return 2;
    if (["CEV", "CRITICAL EVADE", "CRITICAL EVASION"].includes(s)) return 3;
    if (["MEV", "MAGIC EVADE", "MAGIC EVASION"].includes(s)) return 4;
    if (["MRF", "MAGIC REFLECT", "MAGIC REFLECTION"].includes(s)) return 5;
    if (["CNT", "COUNTER", "COUNTERATTACK"].includes(s)) return 6;
    if (["HRG", "HP REGEN", "HP REGENERATION"].includes(s)) return 7;
    if (["MRG", "MP REGEN", "MP REGENERATION"].includes(s)) return 8;
    if (["TRG", "TP REGEN", "TP REGENERATION"].includes(s)) return 9;
    return null;
  }

  function _extractMultiLineTag(note, tagName) {
    if (!note) return null;
    const escTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = String(note).match(new RegExp(`<${escTag}>[\\r\\n]*([\\s\\S]*?)[\\r\\n]*<\\/${escTag}>`, "i"));
    return m ? m[1].trim() : null;
  }

  function _parseEquipPluginNotetags(note) {
    const plusParams = [0, 0, 0, 0, 0, 0, 0, 0];
    const rateParams = [1, 1, 1, 1, 1, 1, 1, 1];
    const flatParams = [0, 0, 0, 0, 0, 0, 0, 0];
    const maxParams = [];
    const maxPlusParams = [0, 0, 0, 0, 0, 0, 0, 0];
    const minParams = [];
    const plusXParams = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const rateXParams = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
    const flatXParams = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const passiveStates = [];

    for (const line of String(note || "").split(/[\r\n]+/)) {
      let m;
      if ((m = line.match(/<(.+?) MAX PLUS:\s*([+\-]?\d+)>/i))) {
        const pid = _getParamId(m[1]);
        if (pid !== null) maxPlusParams[pid] += parseInt(m[2], 10);
      } else if ((m = line.match(/<(.*) PLUS:[ ]([\+\-]\d+)([%％])>/i))) {
        const xid = _getXParamId(m[1]);
        if (xid !== null) plusXParams[xid] = parseFloat(m[2]) * 0.01;
      } else if ((m = line.match(/<(.*) PLUS:[ ]([\+\-]\d+)\.(\d+)>/i))) {
        const xid = _getXParamId(m[1]);
        if (xid !== null) plusXParams[xid] = parseFloat(`${m[2]}.${m[3]}`);
      } else if ((m = line.match(/<(.*) PLUS:[ ]([\+\-]\d+)>/i))) {
        const pid = _getParamId(m[1]);
        if (pid !== null) plusParams[pid] = parseInt(m[2], 10);
      } else if ((m = line.match(/<(.*) RATE:[ ](\d+)([%％])>/i))) {
        const pid = _getParamId(m[1]);
        const xid = _getXParamId(m[1]);
        const rate = parseFloat(m[2]) * 0.01;
        if (pid !== null) rateParams[pid] = rate;
        if (xid !== null) rateXParams[xid] = rate;
      } else if ((m = line.match(/<(.*) RATE:[ ](\d+)\.(\d+)>/i))) {
        const pid = _getParamId(m[1]);
        const xid = _getXParamId(m[1]);
        const rate = parseFloat(`${m[2]}.${m[3]}`);
        if (pid !== null) rateParams[pid] = rate;
        if (xid !== null) rateXParams[xid] = rate;
      } else if ((m = line.match(/<(.*) FLAT:[ ]([\+\-]\d+)([%％])>/i))) {
        const xid = _getXParamId(m[1]);
        if (xid !== null) flatXParams[xid] = parseFloat(m[2]) * 0.01;
      } else if ((m = line.match(/<(.*) FLAT:[ ]([\+\-]\d+)\.(\d+)>/i))) {
        const xid = _getXParamId(m[1]);
        if (xid !== null) flatXParams[xid] = parseFloat(`${m[2]}.${m[3]}`);
      } else if ((m = line.match(/<(.*) FLAT:[ ]([\+\-]\d+)>/i))) {
        const pid = _getParamId(m[1]);
        if (pid !== null) flatParams[pid] = parseInt(m[2], 10);
      } else if ((m = line.match(/<(.*) MAX:[ ](\d+)>/i))) {
        const pid = _getParamId(m[1]);
        if (pid !== null) maxParams[pid] = parseInt(m[2], 10);
      } else if ((m = line.match(/<(.*) MIN:[ ](\d+)>/i))) {
        const pid = _getParamId(m[1]);
        if (pid !== null) minParams[pid] = parseInt(m[2], 10);
      } else if ((m = line.match(/<Passive State\s*:\s*([^>]+)>/i))) {
        for (const tok of m[1].split(",")) {
          const n = parseInt(tok.trim(), 10);
          if (!isNaN(n) && n > 0 && !passiveStates.includes(n)) passiveStates.push(n);
        }
      }
    }

    return {
      plusParams, rateParams, flatParams, maxParams, maxPlusParams, minParams,
      plusXParams, rateXParams, flatXParams, passiveStates,
      customOnEquipEval: _extractMultiLineTag(note, "Custom On Equip Eval"),
      customOnRemoveEquipEval: _extractMultiLineTag(note, "Custom On Remove Equip Eval"),
      customWhileEquippedEval: _extractMultiLineTag(note, "Custom While Equipped Eval"),
      onCreationEval: _extractMultiLineTag(note, "On Creation Eval") || "",
      breakEval: _extractMultiLineTag(note, "Custom Break Effect") || "",
    };
  }

  function hasCorruptedRepairFlag(val) {
    if (Array.isArray(val)) return Boolean(val[0]);
    return Boolean(val);
  }

  function isEquipUnbreakable(inst, kind, base) {
    if (!inst) return false;
    if (kind === "armor") {
      const baseDur = base ? computeBaseDurability(base, "armor") : null;
      if (baseDur && baseDur.dur < 0 && Number(inst.durability) < 0) return true;
    }
    return Boolean(inst.unbreakable) || Number(inst.durability || 0) >= 114514;
  }

  function isEquipCorruptedDurability(inst, kind) {
    if (!inst) return false;
    if (hasCorruptedRepairFlag(inst.repairWeaponUnbreakable) || hasCorruptedRepairFlag(inst.repairArmorUnbreakable)) {
      return true;
    }
    if (kind === "weapon" && !inst.unbreakable) {
      const dur = Number(inst.durability);
      const durMax = Number(inst.durMax);
      if (!Number.isFinite(durMax) || durMax <= 0 || !Number.isFinite(dur) || dur <= 0) {
        return true;
      }
    }
    return false;
  }

  function setEquipUnbreakable(inst, kind, base, enabled) {
    if (!inst) return;
    // Always repair the repair-kit arrays (must be [false], NOT true/[true]!)
    inst.repairWeaponUnbreakable = [false];
    inst.repairArmorUnbreakable = [false];
    // Preserve/set accurate template fingerprint so CE#2 never strips `unbreakable` on load
    if (!inst._templateFingerprint && base) {
      const fp = computeTemplateFingerprint(base, kind);
      if (fp) inst._templateFingerprint = fp;
    }

    const baseDur = base ? computeBaseDurability(base, kind) : { dur: kind === "weapon" ? 1500 : -1, durMax: kind === "weapon" ? 1500 : 114514, unbreakable: false };

    if (kind === "armor" && baseDur.dur < 0) {
      // Standard armors in this game are inherently unbreakable (durability: -1, durMax: 114514)
      delete inst.unbreakable;
      inst.durability = -1;
      inst.durMax = 114514;
      return;
    }

    if (enabled) {
      // Setting BOTH unbreakable = true AND durability = durMax = 9999999 guarantees:
      // 1. Melee & monitoring plugins see weapon.unbreakable === true (0 wear, cannot break)
      // 2. Bows & staffs (which deduct durability directly without checking .unbreakable) never hit 0
      // 3. HUD & tooltip (current >= 114514) display "∞"
      // 4. Equip grid badge (durability / durMax * 100) displays clean "100%"
      inst.unbreakable = true;
      inst.durability = 9999999;
      inst.durMax = 9999999;
    } else {
      delete inst.unbreakable;
      const safeMax = (baseDur.durMax > 0 && baseDur.durMax < 114514)
        ? baseDur.durMax
        : (kind === "weapon" ? 1500 : 10);
      inst.durMax = safeMax;
      inst.durability = safeMax;
    }
  }

  function repairEquipDurability(inst, kind, base) {
    if (!inst) return;
    inst.repairWeaponUnbreakable = [false];
    inst.repairArmorUnbreakable = [false];
    if (!inst._templateFingerprint && base) {
      const fp = computeTemplateFingerprint(base, kind);
      if (fp) inst._templateFingerprint = fp;
    }

    const baseDur = base ? computeBaseDurability(base, kind) : { dur: kind === "weapon" ? 1500 : -1, durMax: kind === "weapon" ? 1500 : 114514, unbreakable: false };

    if (kind === "armor" && baseDur.dur < 0) {
      delete inst.unbreakable;
      inst.durability = -1;
      inst.durMax = 114514;
      return;
    }

    if (Boolean(inst.unbreakable) || Number(inst.durability || 0) >= 114514) {
      inst.unbreakable = true;
      inst.durability = 9999999;
      inst.durMax = 9999999;
      return;
    }

    const curMax = Number(inst.durMax || 0);
    const targetMax = curMax > 0 ? curMax : (baseDur.durMax > 0 ? baseDur.durMax : 1500);
    inst.durMax = targetMax;
    inst.durability = targetMax;
  }

  /**
   * Exact offline port of server.py's build_independent_instance for YEP_ItemCore + YEP_X_ItemDurability.
   */
  function createIndependentInstance(saveData, gameDb, kind, baseId) {
    if (kind !== "weapon" && kind !== "armor") {
      throw new Error("kind phải là 'weapon' hoặc 'armor'.");
    }
    const list = kind === "weapon" ? (gameDb.weapons || []) : (gameDb.armors || []);
    const base = list.find((x) => Number(x.id) === Number(baseId));
    if (!base) throw new Error(`Không tìm thấy ${kind} gốc ID=${baseId}.`);

    const targetKey = kind === "weapon" ? "weapons" : "armors";
    const partyKey = kind === "weapon" ? "_weapons" : "_armors";
    if (!Array.isArray(saveData[targetKey])) saveData[targetKey] = [];
    const indList = saveData[targetKey];

    const startingId = 300;
    const newId = startingId + 1 + indList.length;
    const note = base.rawNote || "";
    const { dur, durMax, unbreakable } = computeBaseDurability(base, kind);
    const parsedTags = _parseEquipPluginNotetags(note);
    const itemRank = _colorRank(note);
    const displayName = base.names?.vi || base.names?.en || base.rawName || `#${baseId}`;

    const meta = {};
    const metaArray = {};
    for (const rawLine of note.split(/\r?\n/)) {
      const m = rawLine.trim().match(/^<([^:>]+)(?::([^>]*))?>$/);
      if (m) {
        const mk = m[1].trim();
        const mv = m[2] !== undefined ? m[2] : true;
        meta[mk] = mv;
        if (!metaArray[mk]) metaArray[mk] = [];
        metaArray[mk].push(mv);
      }
    }

    const template = indList.find((x) => x && typeof x === "object");
    const inst = template ? JSON.parse(JSON.stringify(template)) : {};

    Object.assign(inst, {
      id: newId,
      description: "",
      etypeId: base.etypeId || 1,
      traits: Array.isArray(base.traits) ? JSON.parse(JSON.stringify(base.traits)) : [],
      iconIndex: Number(base.iconIndex || 0),
      name: displayName,
      note: "",
      params: Array.isArray(base.params) ? [...base.params] : [0, 0, 0, 0, 0, 0, 0, 0],
      price: Number(base.price || 0),
      meta,
      metaArray,
      baseItemId: Number(baseId),
      baseItemName: base.rawName || displayName,
      baseItemPrice: Number(base.price || 0),
      baseItemIconIndex: Number(base.iconIndex || 0),
      namePrefix: "",
      nameSuffix: "",
      priorityName: "",
      boostCount: 0,
      itemRank,
      plusParams: parsedTags.plusParams,
      rateParams: parsedTags.rateParams,
      flatParams: parsedTags.flatParams,
      maxParams: parsedTags.maxParams,
      maxPlusParams: parsedTags.maxPlusParams,
      minParams: parsedTags.minParams,
      plusXParams: parsedTags.plusXParams,
      rateXParams: parsedTags.rateXParams,
      flatXParams: parsedTags.flatXParams,
      plusSParams: Array(10).fill(0),
      rateSParams: Array(10).fill(1),
      flatSParams: Array(10).fill(0),
      maxBuff: [0, 0, 0, 0, 0, 0, 0, 0],
      maxDebuff: [0, 0, 0, 0, 0, 0, 0, 0],
      randomVariance: 0,
      textColor: 0,
      beIndependent: false,
      setPriorityName: false,
      customOnEquipEval: parsedTags.customOnEquipEval,
      customOnRemoveEquipEval: parsedTags.customOnRemoveEquipEval,
      customWhileEquippedEval: parsedTags.customWhileEquippedEval,
      passiveStates: parsedTags.passiveStates,
      infoEval: "",
      infoTextTop: [],
      infoTextBottom: [],
      onCreationEval: parsedTags.onCreationEval,
      onGainEval: "",
      durability: dur,
      durVariance: 0,
      durMax: durMax,
      breakSound: { name: "Crash", volume: 100, pitch: 150, pan: 0 },
      breakEval: parsedTags.breakEval,
      repairWeaponType: [0],
      repairArmorType: [0],
      repairSound: { name: "Skill2", volume: 100, pitch: 150, pan: 0 },
      repairWeaponUnbreakable: [false],
      repairArmorUnbreakable: [false],
      repairDurabilityEval: "",
      lootBuffs: {},
      zzyTWF: {},
    });

    if (unbreakable) {
      inst.unbreakable = true;
    } else {
      delete inst.unbreakable;
    }

    const fp = computeTemplateFingerprint(base, kind);
    if (fp) {
      inst._templateFingerprint = fp;
    } else {
      delete inst._templateFingerprint;
    }
    delete inst._independentEquipPatches;
    delete inst._rubedoFingerprint;
    delete inst.needAlias;

    if (kind === "weapon") {
      inst.animationId = Number(base.animationId || 0);
      inst.wtypeId = Number(base.wtypeId || 0);
      delete inst.atypeId;
    } else {
      inst.atypeId = Number(base.atypeId || 0);
      delete inst.wtypeId;
      delete inst.animationId;
    }

    indList.push(inst);
    saveData.party = saveData.party || {};
    saveData.party[partyKey] = saveData.party[partyKey] || {};
    saveData.party[partyKey][String(newId)] = 1;

    saveData.variables = saveData.variables || { _data: [] };
    saveData.variables._data = saveData.variables._data || [];
    while (saveData.variables._data.length <= 305) saveData.variables._data.push(null);
    saveData.variables._data[305] = newId;

    return inst;
  }

  const SELF_DESTRUCT_ARMOR_INFO = {
    26: "Tự hủy sau khi hồi sinh",
    37: "Vỡ mất khi bị quái đánh hỏng",
    50: "Biến mất khi hải âu ăn hết độ bền",
    81: "Biến mất khi kiếm linh bị hạ gục",
    125: "Biến mất sau 1 ngày (gọi Nắng Gắt)",
    126: "Biến mất sau 1 ngày (gọi Nắng Đẹp)",
    127: "Biến mất sau 1 ngày (gọi Trời Mây)",
    128: "Biến mất sau 1 ngày (gọi Trời Mưa)",
  };

  const NO_DESTROY_START = "/*SL_NO_DESTROY*/";
  const NO_DESTROY_END = "/*END_SL_NO_DESTROY*/";
  const NO_DESTROY_RE = /\n?\/\*SL_NO_DESTROY\*\/[\s\S]*?\/\*END_SL_NO_DESTROY\*\//g;
  const NO_DESTROY_SNIPPET =
    `${NO_DESTROY_START}\n` +
    `setTimeout(()=>{try{if(!item||!$gameParty||$gameParty.hasItem(item,true))return;if(typeof Scene_Shop!=="undefined"&&SceneManager._scene instanceof Scene_Shop)return;if(typeof item.durMax==="number"&&item.durMax>0&&item.durMax<114514&&Number(item.durability)<=0)item.durability=item.durMax;if(DataManager.isArmor(item)){if(!$dataArmors[item.id])$dataArmors[item.id]=item;$gameParty._armors[item.id]=1;}else if(DataManager.isWeapon(item)){if(!$dataWeapons[item.id])$dataWeapons[item.id]=item;$gameParty._weapons[item.id]=1;}const act=a||$gameParty.leader();if(act&&DataManager.isArmor(item)){const s=act.equips().findIndex((e,k)=>k>=1&&!e);if(s>0)act.changeEquip(s,item);}}catch(_){}},0);\n` +
    `${NO_DESTROY_END}`;

  function isEquipNoSelfDestruct(inst) {
    return Boolean(inst && typeof inst.customOnRemoveEquipEval === "string" && inst.customOnRemoveEquipEval.includes(NO_DESTROY_START));
  }

  function setEquipNoSelfDestruct(inst, kind, base, enabled) {
    if (!inst) return;
    if (!inst._templateFingerprint && base) {
      const fp = computeTemplateFingerprint(base, kind);
      if (fp) inst._templateFingerprint = fp;
    }
    const raw = typeof inst.customOnRemoveEquipEval === "string" ? inst.customOnRemoveEquipEval : "";
    const cleaned = raw.replace(NO_DESTROY_RE, "").trim();
    if (enabled) {
      inst.customOnRemoveEquipEval = cleaned ? `${cleaned}\n${NO_DESTROY_SNIPPET}` : NO_DESTROY_SNIPPET;
    } else {
      inst.customOnRemoveEquipEval = cleaned || null;
    }
  }

  function isAndroidNative() {
    return Boolean(window.AndroidSaveBridge && typeof window.AndroidSaveBridge.isAndroid === "function" && window.AndroidSaveBridge.isAndroid());
  }

  window.SaveEngine = {
    base64ToUint8,
    uint8ToBase64,
    decodeRmmzSaveBytes,
    encodeRmmzSaveBytes,
    validateSavePayload,
    extractSummary,
    computeBaseDurability,
    computeTemplateFingerprint,
    isEquipUnbreakable,
    isEquipCorruptedDurability,
    setEquipUnbreakable,
    repairEquipDurability,
    SELF_DESTRUCT_ARMOR_INFO,
    isEquipNoSelfDestruct,
    setEquipNoSelfDestruct,
    createIndependentInstance,
    isAndroidNative,
  };
})();
