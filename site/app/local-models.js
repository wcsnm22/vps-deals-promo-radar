/* Model weights are optional downloads; this UI never sends book text to a model host. */
(function () {
  "use strict";
  let last = null,
    host = null,
    hooks = null,
    activationRequested = false;
  let seq = 0;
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
  function error(text) {
    if (host && host.isConnected)
      host.querySelector(".model-live").textContent = text;
  }
  function invoke(method, ...args) {
    try {
      if (!A() || typeof A()[method] !== "function")
        throw Error("此安装包未包含本地推理功能，请更新应用。");
      A()[method](...args);
    } catch (e) {
      error(e.message);
    }
  }
  function request(method, args, callback) {
    const id = "models-" + Date.now() + "-" + ++seq;
    const timer = setTimeout(() => {
      pending.delete(id);
      callback(null, "读取模型信息超时，请重试。");
    }, 15000);
    pending.set(id, { callback, timer });
    try {
      if (!A() || typeof A()[method] !== "function")
        throw Error("当前安装包未包含本机推理引擎。");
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
    if (!failure && typeof raw === "string") {
      try {
        value = JSON.parse(raw);
      } catch (_) {
        failure = "模型状态格式无效。";
      }
    }
    p.callback(value, failure);
  }
  function refresh() {
    request("getLocalModelStatus", [], (value, failure) =>
      failure ? error(failure) : update(value),
    );
  }
  const gib = (value) => (Number(value || 0) / 1073741824).toFixed(1) + " GiB";
  const size = (value) =>
    Number(value) >= 1e9
      ? (value / 1e9).toFixed(2) + " GB"
      : Math.round(Number(value || 0) / 1e6) + " MB";
  function showLicense(model) {
    if (!hooks) return;
    const body = hooks.showSheet("模型许可与下载来源");
    body.append(
      node("h3", "", model.name),
      node(
        "p",
        "",
        "许可：" +
          (model.licenseName || model.license || "见下方全文") +
          (String(model.family || "").startsWith("hunyuan")
            ? "。该许可不适用于欧盟、英国和韩国境内；本应用与腾讯无关联，也未获其背书。"
            : "。本应用与模型发布方不存在官方背书关系。"),
      ),
    );
    body.append(
      node(
        "p",
        "muted",
        "固定版本：" +
          (model.sourceRevision || "") +
          "\nSHA-256：" +
          model.sha256,
      ),
    );
    body.append(
      button("来源网页（联网）", () => invoke("openSource", model.sourceUrl)),
    );
    const legal = node(
      "pre",
      "license-text",
      "正在读取随应用附带的完整模型许可…",
    );
    body.append(legal);
    request("getLocalModelLicense", [model.id], (result, failure) => {
      legal.textContent =
        failure ||
        (result && result.licenseText) ||
        "无法读取许可，请暂勿下载。";
      if (result)
        for (const [title, value] of [
          ["llama.cpp 推理引擎 MIT 许可", result.engineLicenseText],
          ["原生运行库许可与归属", result.runtimeLicenseText],
        ])
          if (value) {
            const details = node("details", "license-details");
            details.append(
              node("summary", "", title),
              node("pre", "license-text", value),
            );
            body.append(details);
          }
    });
  }
  function start(method, model) {
    activationRequested = model ? model.id : "import";
    // Native download/import presents a confirmation containing size, traffic and license notice.
    invoke(method, ...(model ? [model.id] : []));
  }
  function cards(status) {
    if (!host || !host.isConnected) return;
    const list = host.querySelector(".model-cards");
    list.replaceChildren();
    for (const model of status.models || []) {
      const card = node("section", "model-card");
      card.append(
        node(
          "h4",
          "",
          model.name + (model.id === status.recommendedId ? " · 推荐" : ""),
        ),
      );
      card.append(
        node(
          "p",
          "muted",
          size(model.bytes) +
            " · " +
            (model.licenseName || model.license || "许可见详情") +
            "\n" +
            (model.description || "") +
            "\n所需可用内存至少 " +
            gib(model.minAvailableRamBytes),
        ),
      );
      const row = node("div", "row wrap");
      const download = button(
        model.downloaded ? "重新下载 / 校验" : "下载并自动配置",
        () => start("downloadLocalModel", model),
        "primary",
      );
      download.disabled = !!status.busy || !status.engineAvailable;
      row.append(
        download,
        button("许可与来源", () => showLicense(model)),
      );
      if (model.downloaded) {
        const activate = button(
          model.selected && status.ready ? "重新校验并测试" : "使用此模型",
          () => start("activateLocalModel", model),
        );
        activate.disabled = !!status.busy;
        row.append(activate);
        const remove = button("删除模型", () =>
          invoke("removeLocalModel", model.id),
        );
        remove.disabled = !!status.busy;
        row.append(remove);
      }
      card.append(row);
      list.append(card);
    }
  }
  let cardSignature = "";
  function update(raw) {
    let status = raw;
    if (typeof status === "string") {
      try {
        status = JSON.parse(status);
      } catch (_) {
        error("模型状态格式错误");
        return;
      }
    }
    if (!status || typeof status !== "object") return;
    last = status;
    if (hooks && hooks.onStatus) hooks.onStatus(status);
    if (status.state === "error" || status.state === "cancelled")
      activationRequested = false;
    if (
      activationRequested &&
      status.state === "ready" &&
      status.ready &&
      status.enabled &&
      !status.busy &&
      (activationRequested === "import" ||
        activationRequested === status.selectedId)
    ) {
      activationRequested = false;
    }
    if (!host || !host.isConnected) return;
    host.querySelector(".model-resources").textContent =
      "架构：" +
      (status.abi || "未知") +
      " · 当前可用内存 " +
      gib(status.availableRamBytes) +
      " · 可用空间 " +
      gib(status.freeDiskBytes);
    let text =
      status.message ||
      (status.ready
        ? "模型已校验"
        : status.selectedId
          ? "模型文件已保留，尚未完成本机校验"
          : "尚未下载本机模型");
    if (status.ready && !status.enabled)
      text +=
        "\n已保留本机模型；当前翻译来源是云端，切换到「本机模型」即可使用，无需重新下载。";
    if (!status.engineAvailable)
      text =
        status.engineError ||
        "当前设备架构不支持此本机引擎；阅读和离线词典不受影响。";
    if (
      status.totalBytes > 0 &&
      (status.state === "downloading" || status.state === "verifying")
    )
      text +=
        "\n" + size(status.downloadedBytes) + " / " + size(status.totalBytes);
    if (status.ready)
      text +=
        "\n自动配置：CPU · " +
        status.threads +
        " 线程 · 上下文 " +
        status.contextTokens +
        " tokens";
    host.querySelector(".model-live").textContent = text;
    const progress = host.querySelector(".model-progress");
    progress.hidden = !status.busy;
    progress.max = Number(status.totalBytes) || 1;
    progress.value = Number(status.downloadedBytes) || 0;
    host.querySelector(".model-cancel").disabled = !status.busy;
    const signature = JSON.stringify([
      status.engineAvailable,
      status.busy,
      status.ready,
      status.recommendedId,
      status.models,
    ]);
    if (cardSignature !== signature) {
      cardSignature = signature;
      cards(status);
    }
    const selector = host.querySelector(".translation-provider");
    if (hooks) selector.value = hooks.getProvider();
  }
  function mount(parent, integration) {
    hooks = integration;
    cardSignature = "";
    host = node("section", "card local-model-settings");
    host.append(
      node("h3", "", "离线翻译"),
      node("p", "muted card-intro", "支持本机离线模型翻译与云端服务自由切换。"),
    );
    const label = node("label", "field");
    label.append(node("span", "", "句子 / 段落翻译来源"));
    const select = node("select", "translation-provider");
    for (const [value, text] of [
      ["local", "本机模型 · 不联网推理"],
      ["cloud", "云端 AI · 使用我配置的服务"],
    ]) {
      const option = node("option", "", text);
      option.value = value;
      select.append(option);
    }
    select.value = hooks.getProvider();
    select.onchange = () => {
      activationRequested = false;
      hooks.setProvider(select.value);
    };
    label.append(select);
    host.append(label);
    host.append(node("p", "muted model-resources", "正在读取设备能力…"));
    const live = node("p", "notice model-live", "正在读取模型状态…");
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    host.append(live);
    const progress = node("progress", "model-progress");
    progress.hidden = true;
    host.append(progress, node("div", "model-cards"));
    const controls = node("div", "row wrap");
    controls.append(
      button("刷新状态", refresh),
      button("从手机导入模型", () => start("importLocalModel")),
      button(
        "取消下载 / 配置",
        () => {
          activationRequested = false;
          invoke("cancelLocalModelWork");
        },
        "pill model-cancel",
      ),
    );
    const details = node("details", "more");
    details.append(
      node("summary", "", "说明与更多"),
      controls,
      node(
        "p",
        "muted",
        "通用 CPU 推理，不要求特定品牌 NPU；首次下载需要联网，之后翻译不发送原文到服务器。仅接受下方目录列出的同版本 GGUF 文件，导入按大小及 SHA-256 识别。中断下载可续传；关闭应用不保证后台继续下载。下载前请阅读模型许可，建议使用 Wi-Fi。模型不进入书库备份。",
      ),
      node(
        "p",
        "muted",
        "本机模型未就绪或运行失败时不会悄悄改用云端。已有译文缓存可能来自之前选择的服务；切换来源不会自动重译。小模型可能误译，不能替代权威词典。",
      ),
    );
    host.append(details);
    parent.append(host);
    if (last) update(last);
    refresh();
  }
  window.LumaLocalModels = {
    mount,
    update,
    reply,
    refresh,
    error,
    notifyStatus: (status) => {
      if (hooks && hooks.onStatus) hooks.onStatus(status);
    },
    cancelled: () => {
      activationRequested = false;
    },
  };
})();
