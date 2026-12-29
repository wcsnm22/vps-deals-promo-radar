/* Pair-matched multilingual offline Wiktionary packs (CC BY-SA 4.0).
 * Shows ONLY the dictionary matching the selected (source -> target) language pair in Settings,
 * keeping Settings calm and uncluttered; all packs are still manageable in a clean sheet.
 */
(function () {
  "use strict";
  let last = null,
    host = null,
    hooks = null,
    sheetHost = null,
    sheetFilter = "installed",
    seq = 0;
  const pending = new Map();
  const A = () => window.Android;

  function node(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = String(text);
    return n;
  }
  function button(text, action, cls = "pill") {
    const n = node("button", cls, text);
    n.type = "button";
    n.onclick = action;
    return n;
  }
  function formatMb(bytes) {
    const n = Number(bytes || 0);
    if (!n) return "已内置";
    const mb = n / 1e6;
    return mb >= 10 ? Math.round(mb) + " MB" : mb.toFixed(1) + " MB";
  }
  function baseCode(code) {
    if (!code) return "";
    const low = String(code).toLowerCase();
    const dash = low.indexOf("-");
    return dash > 0 ? low.slice(0, dash) : low;
  }
  function error(text) {
    if (host && host.isConnected) {
      const live = host.querySelector(".dict-live");
      if (live) {
        live.hidden = false;
        live.textContent = text;
      }
    }
  }
  function request(method, args, callback) {
    const id = "dict-" + Date.now() + "-" + ++seq;
    const timer = setTimeout(() => {
      pending.delete(id);
      callback(null, "读取离线词典目录超时。");
    }, 15000);
    pending.set(id, { callback, timer });
    try {
      if (!A() || typeof A()[method] !== "function") {
        clearTimeout(timer);
        pending.delete(id);
        callback(null, "");
        return;
      }
      A()[method](id, ...args);
    } catch (e) {
      clearTimeout(timer);
      pending.delete(id);
      callback(null, e.message);
    }
  }
  function reply(id, raw, failure) {
    const p = pending.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    pending.delete(id);
    let value = raw;
    if (!failure && typeof raw === "string" && raw) {
      try {
        value = JSON.parse(raw);
      } catch (_) {
        failure = "词典目录格式无效。";
      }
    }
    p.callback(value, failure);
  }
  function refresh() {
    if (!A() || typeof A().getDictionaryStatus !== "function") {
      if (typeof fetch === "function") {
        fetch("dictionary/catalog.json")
          .then((r) => (r.ok ? r.json() : null))
          .then((cat) => {
            if (cat && Array.isArray(cat.packs)) {
              update({
                state: "idle",
                busy: false,
                message: "",
                packs: cat.packs.map((p) =>
                  Object.assign({}, p, { installed: !!p.builtin }),
                ),
              });
            }
          })
          .catch(() => {});
      }
      return;
    }
    request("getDictionaryStatus", [], (value, failure) =>
      failure ? error(failure) : update(value),
    );
  }
  function downloadById(id) {
    if (!A() || typeof A().downloadDictionary !== "function") {
      if (hooks && hooks.toast)
        hooks.toast("离线词典下载需要在 Android 客户端内使用");
      return;
    }
    try {
      A().downloadDictionary(id);
    } catch (e) {
      error(e.message);
    }
  }
  function removeById(id) {
    if (!A() || typeof A().removeDictionary !== "function") return;
    try {
      A().removeDictionary(id);
    } catch (e) {
      error(e.message);
    }
  }
  function cancel() {
    if (!A() || typeof A().cancelDictionaryDownload !== "function") return;
    try {
      A().cancelDictionaryDownload();
    } catch (e) {
      error(e.message);
    }
  }

  function buildPackCard(pack, status) {
    const nativeReady = !!(A() && typeof A().downloadDictionary === "function");
    const card = node(
      "div",
      "dict-pack-card" + (pack.installed ? " installed" : ""),
    );
    const top = node("div", "dict-pack-top");
    const titleWrap = node("div", "dict-pack-titles");
    const nonZhUi =
      window.LumaI18n && window.LumaI18n.getEffectiveLang() !== "zh";
    titleWrap.append(
      node(
        "strong",
        "dict-pack-name",
        nonZhUi ? pack.nativeName || pack.name : pack.name,
      ),
      node(
        "span",
        "dict-pack-native",
        nonZhUi ? pack.source || pack.id : pack.nativeName || pack.id,
      ),
    );
    const badge = node(
      "span",
      "dict-pack-badge" + (pack.installed ? " is-ready" : ""),
      pack.builtin
        ? "内置"
        : pack.installed
          ? "已安装"
          : formatMb(pack.compressedBytes),
    );
    top.append(titleWrap, badge);

    const metaText =
      Number(pack.entryCount || 0).toLocaleString() +
      " 词条 · " +
      Number(pack.senseCount || 0).toLocaleString() +
      " 义项" +
      (pack.builtin
        ? " · 永久离线"
        : " · 下载 " +
          formatMb(pack.compressedBytes) +
          " / 解压 " +
          formatMb(pack.uncompressedBytes));
    const meta = node("p", "muted dict-pack-meta", metaText);

    const actions = node("div", "row wrap dict-pack-actions");
    if (pack.builtin) {
      actions.append(node("span", "muted dict-pack-hint", "默认内置，离线可用"));
    } else if (pack.installed) {
      const del = button("删除词典", () => removeById(pack.id), "pill");
      del.disabled = !!status.busy;
      actions.append(del);
    } else {
      const isCurrent = status.busy && status.operationId === pack.id;
      const dl = button(
        isCurrent ? "下载中…" : "下载此离线词典",
        () => downloadById(pack.id),
        "primary",
      );
      dl.disabled = !!status.busy || !nativeReady;
      actions.append(dl);
    }
    card.append(top, meta, actions);
    return card;
  }

  function findMatchedPack(packs, srcLang, tgtLang) {
    const src = baseCode(srcLang);
    const tgt = baseCode(tgtLang || "zh-CN");
    if (!src || src === "auto") return null;
    return (
      packs.find(
        (p) =>
          baseCode(p.langCode) === src &&
          baseCode(p.targetLang || "zh") === tgt,
      ) || null
    );
  }

  function renderMatched() {
    if (!host || !host.isConnected) return;
    const slot = host.querySelector(".dict-matched-slot");
    const summaryEl = host.querySelector(".dict-installed-summary");
    if (!slot) return;
    slot.replaceChildren();

    const status = last || { packs: [], busy: false };
    const packs = status.packs || [];
    const src = hooks && hooks.getSourceLang ? hooks.getSourceLang() : "auto";
    const tgt = hooks && hooks.getTargetLang ? hooks.getTargetLang() : "zh-CN";
    const srcBase = baseCode(src);
    const tgtBase = baseCode(tgt);

    if (!packs.length) {
      slot.append(node("p", "muted dict-slot-note", "正在读取离线词典目录…"));
      return;
    }

    if (srcBase === "auto" || !srcBase) {
      const builtin = packs.find((p) => p.builtin);
      const hint = node("div", "dict-slot-empty");
      hint.append(
        node(
          "p",
          "",
          tgtBase === "zh" && builtin
            ? "当前为「自动识别 → 中文」，默认使用内置英汉离线词典。"
            : "当前为「自动识别」模式。",
        ),
        node(
          "small",
          "muted",
          "在上方选择具体的「原文语言」与「译文语言」（如 日语 → 英语、中文 → 英语、法语 → 中文），此处将自动匹配对应的离线词典包供您一键下载。",
        ),
      );
      slot.append(hint);
    } else if (srcBase === tgtBase) {
      const hint = node("div", "dict-slot-empty");
      hint.append(
        node("p", "", "原文语言与译文语言相同，请选择不同的译文语言。"),
      );
      slot.append(hint);
    } else {
      const matched = findMatchedPack(packs, src, tgt);
      if (matched) {
        slot.append(buildPackCard(matched, status));
      } else {
        // Check if there's an alternative target pack (e.g. X -> en or X -> zh) for the same source language
        const alt = packs.find(
          (p) => baseCode(p.langCode) === srcBase && !p.builtin,
        );
        const hint = node("div", "dict-slot-empty");
        hint.append(
          node(
            "p",
            "",
            "当前语言组合暂无线下维基词典包，整句翻译与语境释义将直接由本地 / 云端 AI 模型完成。",
          ),
        );
        if (alt) {
          hint.append(
            node(
              "small",
              "muted",
              "提示：该原文语种已有「" +
                alt.name +
                "（" +
                alt.nativeName +
                "）」，如需使用可切换目标语种或在下方全部词典中下载。",
            ),
          );
        }
        slot.append(hint);
      }
    }

    if (summaryEl) {
      const installed = packs.filter((p) => p.installed);
      const names = installed
        .map((p) => p.name.replace("离线词典", "") + (p.builtin ? "(内置)" : ""))
        .join("、");
      summaryEl.textContent =
        "已安装离线词典（" +
        installed.length +
        " / " +
        packs.length +
        "）：" +
        (names || "无");
    }
  }

  function renderManagerSheet() {
    if (!sheetHost || !sheetHost.isConnected) return;
    const status = last || { packs: [], busy: false };
    const packs = status.packs || [];
    const listWrap = sheetHost.querySelector(".dict-sheet-list");
    if (!listWrap) return;
    listWrap.replaceChildren();

    const filtered = packs.filter((p) => {
      if (sheetFilter === "installed") return !!p.installed;
      if (sheetFilter === "all") return true;
      return baseCode(p.targetLang || "zh") === sheetFilter;
    });

    if (!filtered.length) {
      listWrap.append(node("p", "muted", "当前筛选下暂无词典包。"));
      return;
    }
    for (const pack of filtered) {
      listWrap.append(buildPackCard(pack, status));
    }
  }

  function openManagerSheet() {
    if (!hooks || !hooks.showSheet) return;
    const n = hooks.showSheet("离线词典管理");
    sheetHost = n;
    const filters = [
      ["installed", "已安装"],
      ["zh", "译为中文"],
      ["en", "→ English"],
      ["de", "→ Deutsch"],
      ["ar", "→ العربية"],
      ["ja", "→ 日本語"],
      ["ko", "→ 한국어"],
      ["vi", "→ Tiếng Việt"],
      ["th", "→ ไทย"],
      ["id", "→ Indonesia"],
      ["ms", "→ Melayu"],
      ["es", "→ Español"],
      ["fr", "→ Français"],
      ["ru", "→ Русский"],
      ["pt", "→ Português"],
      ["all", "全部"],
    ];
    const bar = node("div", "row wrap dict-filter-bar");
    const btns = [];
    for (const [key, label] of filters) {
      const b = button(
        label,
        () => {
          sheetFilter = key;
          btns.forEach(([k, el]) =>
            el.classList.toggle("active", k === sheetFilter),
          );
          renderManagerSheet();
        },
        "pill" + (key === sheetFilter ? " active" : ""),
      );
      btns.push([key, b]);
      bar.append(b);
    }
    const listWrap = node("div", "dict-sheet-list");
    n.append(
      node(
        "p",
        "muted",
        "全部离线词典来自各语种维基词典（CC BY-SA 4.0），下载时自动双重 SHA-256 校验，安装后永久离线可用。",
      ),
      bar,
      listWrap,
    );
    renderManagerSheet();
  }

  function update(raw) {
    let status = raw;
    if (typeof status === "string") {
      try {
        status = JSON.parse(status);
      } catch (_) {
        error("词典状态格式无效");
        return;
      }
    }
    if (!status || typeof status !== "object") return;
    last = status;
    if (hooks && hooks.onStatus) hooks.onStatus(status);

    if (host && host.isConnected) {
      const live = host.querySelector(".dict-live");
      const progress = host.querySelector(".dict-progress");
      const cancelBtn = host.querySelector(".dict-cancel");

      const showLive =
        !!status.busy ||
        status.state === "error" ||
        status.state === "cancelled" ||
        status.state === "ready";
      if (live) {
        live.hidden = !showLive || !status.message;
        let text = status.message || "";
        if (
          status.busy &&
          status.totalBytes > 0 &&
          status.state === "downloading"
        ) {
          text +=
            " (" +
            formatMb(status.downloadedBytes) +
            " / " +
            formatMb(status.totalBytes) +
            ")";
        }
        live.textContent = text;
      }
      if (progress) {
        progress.hidden = !status.busy;
        progress.max = Number(status.totalBytes) || 1;
        progress.value = Number(status.downloadedBytes) || 0;
      }
      if (cancelBtn) {
        cancelBtn.hidden = !status.busy;
        cancelBtn.disabled = !status.busy;
      }
      renderMatched();
    }
    if (sheetHost && sheetHost.isConnected) {
      renderManagerSheet();
    }
  }

  function mount(parent, integration) {
    hooks = integration || {};
    host = node("div", "dict-packs-wrap");

    const live = node("p", "notice dict-live", "");
    live.hidden = true;
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");

    const progress = node("progress", "model-progress dict-progress");
    progress.hidden = true;

    const cancelRow = node("div", "row wrap dict-bar");
    const cancelBtn = button("取消下载", cancel, "pill dict-cancel");
    cancelBtn.hidden = true;
    cancelRow.append(cancelBtn);

    const slot = node("div", "dict-matched-slot");
    const summary = node("p", "muted dict-installed-summary", "");
    const footerRow = node("div", "row wrap dict-footer-row");
    footerRow.append(
      button("管理已安装 / 全部词典", openManagerSheet, "pill"),
    );

    host.append(live, progress, cancelRow, slot, summary, footerRow);
    parent.append(host);

    if (last) update(last);
    refresh();
  }

  window.LumaOfflineDictionaries = {
    mount,
    update,
    reply,
    refresh,
    error,
    downloadById,
    removeById,
    syncPair: renderMatched,
    openManager: openManagerSheet,
    getStatus: () => last,
  };
})();
