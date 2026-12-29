/* Downloadable multilingual offline Wiktionary packs (CC BY-SA 4.0). */
(function () {
  "use strict";
  let last = null,
    host = null,
    hooks = null,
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
  function error(text) {
    if (host && host.isConnected) {
      const live = host.querySelector(".dict-live");
      if (live) live.textContent = text;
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
      // Browser/PWA fallback: fetch static catalog.json if available.
      if (typeof fetch === "function") {
        fetch("dictionary/catalog.json")
          .then((r) => (r.ok ? r.json() : null))
          .then((cat) => {
            if (cat && Array.isArray(cat.packs)) {
              update({
                state: "idle",
                busy: false,
                message: "网页预览模式 · 安装 Android 应用即可一键下载多语种离线词典。",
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
      if (hooks && hooks.toast) hooks.toast("离线词典下载需要在 Android 客户端内使用");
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

  let listSignature = "";
  function renderPacks(status) {
    if (!host || !host.isConnected) return;
    const grid = host.querySelector(".dict-pack-grid");
    if (!grid) return;
    grid.replaceChildren();
    const nativeReady = !!(A() && typeof A().downloadDictionary === "function");
    for (const pack of status.packs || []) {
      const card = node("div", "dict-pack-card" + (pack.installed ? " installed" : ""));
      const top = node("div", "dict-pack-top");
      const titleWrap = node("div", "dict-pack-titles");
      titleWrap.append(
        node("strong", "dict-pack-name", pack.name),
        node("span", "dict-pack-native", pack.nativeName || pack.langCode),
      );
      const badge = node(
        "span",
        "dict-pack-badge" + (pack.installed ? " is-ready" : ""),
        pack.builtin ? "内置" : pack.installed ? "已安装" : formatMb(pack.compressedBytes),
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
        actions.append(node("span", "muted dict-pack-hint", "随应用内置，随时可用"));
      } else if (pack.installed) {
        const del = button("删除词典", () => removeById(pack.id), "pill");
        del.disabled = !!status.busy;
        actions.append(del);
      } else {
        const isCurrent = status.busy && status.operationId === pack.id;
        const dl = button(
          isCurrent ? "下载中…" : "下载词典",
          () => downloadById(pack.id),
          "primary",
        );
        dl.disabled = !!status.busy || !nativeReady;
        actions.append(dl);
      }
      card.append(top, meta, actions);
      grid.append(card);
    }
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
    if (!host || !host.isConnected) return;

    const live = host.querySelector(".dict-live");
    let text = status.message || "选择所需语种词典，下载后永久离线查词。";
    if (status.busy && status.totalBytes > 0 && status.state === "downloading") {
      text +=
        " (" +
        formatMb(status.downloadedBytes) +
        " / " +
        formatMb(status.totalBytes) +
        ")";
    }
    if (live) live.textContent = text;

    const progress = host.querySelector(".dict-progress");
    if (progress) {
      progress.hidden = !status.busy;
      progress.max = Number(status.totalBytes) || 1;
      progress.value = Number(status.downloadedBytes) || 0;
    }
    const cancelBtn = host.querySelector(".dict-cancel");
    if (cancelBtn) {
      cancelBtn.hidden = !status.busy;
      cancelBtn.disabled = !status.busy;
    }

    const sig = JSON.stringify([status.busy, status.operationId, status.packs]);
    if (listSignature !== sig) {
      listSignature = sig;
      renderPacks(status);
    }
  }

  function mount(parent, integration) {
    hooks = integration || {};
    listSignature = "";
    host = node("div", "dict-packs-wrap");

    const live = node("p", "notice dict-live", "正在读取多语种离线词典目录…");
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");

    const progress = node("progress", "model-progress dict-progress");
    progress.hidden = true;

    const bar = node("div", "row wrap dict-bar");
    const cancelBtn = button("取消下载", cancel, "pill dict-cancel");
    cancelBtn.hidden = true;
    bar.append(cancelBtn);

    const grid = node("div", "dict-pack-grid");
    host.append(live, progress, bar, grid);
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
    getStatus: () => last,
  };
})();
