/* Local speech packs are independent of system TTS and never upload reading text. */
(function () {
  "use strict";
  let host = null,
    hooks = null,
    last = null,
    seq = 0,
    signature = "";
  const pending = new Map();
  const A = () => window.Android;
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = String(text);
    return n;
  }
  function button(text, action, cls = "pill") {
    const n = el("button", cls, text);
    n.type = "button";
    n.onclick = action;
    return n;
  }
  function input(value, type = "text") {
    const n = el("input");
    n.type = type;
    if (value !== undefined) n.value = value;
    return n;
  }
  function label(text, target) {
    const l = el("label", "field");
    l.append(el("span", "", text));
    if (target) l.append(target);
    return l;
  }
  function error(text) {
    if (host && host.isConnected && typeof host.querySelector === "function") {
      const msg = host.querySelector(".voice-message");
      if (msg) msg.textContent = text;
    }
  }
  function invoke(method, ...args) {
    try {
      if (!A() || typeof A()[method] !== "function")
        throw Error("当前安装包不含独立离线声音，请更新应用。");
      A()[method](...args);
    } catch (e) {
      error(e.message);
    }
  }
  function request(method, args, cb) {
    const id = "voice-" + Date.now() + "-" + ++seq;
    const timer = setTimeout(() => {
      pending.delete(id);
      cb(null, "读取声音信息超时，请重试。");
    }, 15000);
    pending.set(id, { timer, cb });
    try {
      if (!A() || typeof A()[method] !== "function")
        throw Error("请安装支持离线声音的更新版本。");
      A()[method](id, ...args);
    } catch (e) {
      clearTimeout(timer);
      pending.delete(id);
      cb(null, e.message);
    }
  }
  function reply(id, value, failure) {
    const task = pending.get(id);
    if (!task) return;
    pending.delete(id);
    clearTimeout(task.timer);
    if (typeof value === "string" && !failure)
      try {
        value = JSON.parse(value);
      } catch (_) {
        failure = "声音状态格式无效";
      }
    task.cb(value, failure);
  }
  function systemVoiceResult(id, value, failure) {
    reply(id, value, failure);
  }
  function englishFirst(packs) {
    return [...(packs || [])].sort((a, b) => {
      const language = (pack) =>
        (pack.voices || []).some((voice) =>
          /^en(?:-|$)/i.test(String(voice.lang || "")),
        )
          ? 0
          : 1;
      return language(a) - language(b);
    });
  }
  function englishAccent(voice) {
    const accent = String(voice.accent || "").toLowerCase();
    if (accent === "american") return "美式";
    if (accent === "english") return "英式";
    if (accent === "northernirish") return "北爱尔兰";
    if (accent === "scottish") return "苏格兰";
    if (accent === "canadian") return "加拿大";
    return "";
  }
  function voiceName(voice) {
    const accent = englishAccent(voice);
    return voice.name + (accent ? " · " + accent : "");
  }
  function mountSystemVoiceControls(parent, integration) {
    const wrapper = el("section", "system-voice-settings");
    const message = el(
      "p",
      "muted system-voice-message",
      "正在读取设备实际安装的系统音色…",
    );

    const providerRow = el("label", "field");
    providerRow.append(el("span", "", "朗读语音来源"));
    const providerSelect = el("select", "speech-provider-choice");
    [
      ["system", "📱 本地系统 TTS 合成（系统默认 · 离线）"],
      [
        "agent",
        "🧠 下载离线 Agent 合成（Sherpa-ONNX 离线神经语音 · 可选下载）",
      ],
      ["ai", "🤖 联网 AI API 接入（OpenAI / DeepSeek 等兼容接口）"],
      ["youdao", "🌐 免费联网网易有道（美音 / 英音真人原声）"],
    ].forEach(([val, label]) => {
      const opt = el("option", "", label);
      opt.value = val;
      providerSelect.append(opt);
    });
    providerSelect.value = integration.settings.speechProvider || "system";
    providerRow.append(providerSelect);

    const systemPanel = el("div", "system-voice-panel");
    const agentPanel = el("div", "agent-voice-panel");
    const aiPanel = el("div", "ai-voice-panel");
    const youdaoPanel = el("div", "youdao-voice-panel");

    function updateProviderPanels() {
      const p = integration.settings.speechProvider || "system";
      systemPanel.hidden = p !== "system";
      agentPanel.hidden = p !== "agent";
      aiPanel.hidden = p !== "ai";
      youdaoPanel.hidden = p !== "youdao" && p !== "online";
      if (host && host.style) {
        host.style.display = p === "agent" ? "block" : "none";
      }
    }

    providerSelect.onchange = () => {
      if (integration.stopSpeech) integration.stopSpeech();
      integration.settings.speechProvider = providerSelect.value;
      integration.save();
      updateProviderPanels();
    };

    // Agent Panel
    const agentNotice = el(
      "p",
      "muted",
      "端侧离线神经网络语音（Sherpa-ONNX VITS），无需网络，纯本地推理。点击下方按钮下载离线语音包；未下载时将默认使用系统自带 TTS。",
    );
    agentPanel.append(agentNotice);
    const agentContainer = el("div", "agent-voice-container");
    agentPanel.append(agentContainer);
    mount(agentContainer, integration);

    // Youdao Online Voice Panel
    const youdaoRow = el("label", "field");
    youdaoRow.append(el("span", "", "网易有道发音口音"));
    const youdaoAccentSelect = el("select", "online-accent-choice");
    [
      ["en-US", "美式发音 (US · 美音真人原声)"],
      ["en-GB", "英式发音 (UK · 英音真人原声)"],
    ].forEach(([val, label]) => {
      const opt = el("option", "", label);
      opt.value = val;
      youdaoAccentSelect.append(opt);
    });
    youdaoAccentSelect.value =
      integration.settings.enAccent === "uk" ? "en-GB" : "en-US";
    youdaoAccentSelect.onchange = () => {
      if (integration.stopSpeech) integration.stopSpeech();
      integration.settings.enAccent =
        youdaoAccentSelect.value === "en-GB" ? "uk" : "us";
      integration.save();
    };
    youdaoRow.append(youdaoAccentSelect);
    const youdaoPreviewBtn = button(
      "试听有道发音",
      () => {
        if (integration.preview)
          integration.preview(
            integration.settings.enAccent === "uk" ? "en-GB" : "en-US",
          );
      },
      "pill",
    );
    const youdaoNotice = el(
      "p",
      "muted",
      "免费联网调用网易有道音频流，美音/英音可选，纯真人录音质感，免费免配置。",
    );
    youdaoPanel.append(youdaoRow, youdaoPreviewBtn, youdaoNotice);

    // AI Voice Panel
    const aiVoiceRow = el("label", "field");
    aiVoiceRow.append(el("span", "", "云端 AI 朗读音色"));
    const aiVoiceSelect = el("select", "ai-voice-choice");
    [
      ["alloy", "Alloy · 沉稳质感（美音男声）"],
      ["nova", "Nova · 清澈灵动（美音女声）"],
      ["echo", "Echo · 温暖自然（美音男声）"],
      ["fable", "Fable · 故事英音（英音男声）"],
      ["onyx", "Onyx · 深邃磁性（浑厚男声）"],
      ["shimmer", "Shimmer · 柔和甜美（清脆女声）"],
    ].forEach(([val, label]) => {
      const opt = el("option", "", label);
      opt.value = val;
      aiVoiceSelect.append(opt);
    });
    aiVoiceSelect.value = integration.settings.aiVoice || "alloy";
    aiVoiceSelect.onchange = () => {
      if (integration.stopSpeech) integration.stopSpeech();
      integration.settings.aiVoice = aiVoiceSelect.value;
      integration.save();
    };
    aiVoiceRow.append(aiVoiceSelect);
    const aiPreviewBtn = button(
      "试听英语 AI 声音",
      () => {
        if (integration.preview) integration.preview("en");
      },
      "pill",
    );
    const aiNotice = el(
      "p",
      "muted",
      "AI 语音使用下方「云端 AI」配置的 API Key 实时合成；支持 OpenAI / 硅基流动 / 兼容 Audio Speech 服务。",
    );
    aiPanel.append(aiVoiceRow, aiPreviewBtn, aiNotice);

    // System Voice Mod Panel
    const pitchRow = el("div", "system-pitch-controls");
    const personaRow = el("label", "field");
    personaRow.append(el("span", "", "音色角色魔改预设"));
    const personaSelect = el("select", "tts-persona-choice");
    const personas = [
      ["", "原声 · 默认声调 (1.0x)", 1.0],
      ["gb-gentleman", "🇬🇧 伦敦绅士 · 稳重低沉 (0.8x)", 0.8],
      ["gb-lady", "🇬🇧 英伦名媛 · 清雅温婉 (1.15x)", 1.15],
      ["us-anchor", "🇺🇸 美式播音 · 标准新闻 (0.95x)", 0.95],
      ["us-youth", "🇺🇸 美式青年 · 阳光明快 (1.2x)", 1.2],
      ["deep", "🎙️ 磁性低音 · 浑厚共鸣 (0.75x)", 0.75],
      ["clear", "🌸 甜美女声 · 清亮灵动 (1.25x)", 1.25],
    ];
    personas.forEach(([val, label]) => {
      const opt = el("option", "", label);
      opt.value = val;
      personaSelect.append(opt);
    });
    personaRow.append(personaSelect);

    const pitchVal = Number(integration.settings.ttsPitch) || 1.0;
    const pitchRange = input(pitchVal, "range");
    pitchRange.min = 0.5;
    pitchRange.max = 1.8;
    pitchRange.step = 0.05;
    const pitchLabel = label("音高魔改 · " + pitchVal + "×", pitchRange);
    pitchRange.oninput = () => {
      const val = Number(pitchRange.value);
      integration.settings.ttsPitch = val;
      pitchLabel.firstChild.textContent = "音高魔改 · " + val + "×";
      integration.save();
    };
    personaSelect.onchange = () => {
      const found = personas.find((p) => p[0] === personaSelect.value);
      if (found) {
        pitchRange.value = found[2];
        pitchRange.oninput();
      }
    };
    pitchRow.append(personaRow, pitchLabel);

    const choices = el("div", "system-voice-choices");
    const notes = el("div", "system-voice-notes");
    const details = el("details", "more system-voice-more");
    details.append(
      el("summary", "", "系统音色说明与维护"),
      button("安装系统官方语音包", () => invoke("installTtsData"), "pill"),
      button("打开系统语音设置", () => invoke("ttsSettings"), "pill"),
      button("刷新系统音色", refreshSystem),
      notes,
    );
    systemPanel.append(pitchRow, choices, details);

    wrapper.append(
      el(
        "p",
        "muted card-intro",
        "使用设备系统 TTS 音色；英式 / 美式取决于系统已安装的语音包，联网音色必须明确选择；亦可选用离线神经网络 Agent 或网易有道真人发音。",
      ),
      providerRow,
      systemPanel,
      agentPanel,
      aiPanel,
      youdaoPanel,
      message,
    );
    parent.append(wrapper);
    updateProviderPanels();
    function refreshSystem() {
      message.textContent = "正在读取设备实际安装的系统音色…";
      choices.replaceChildren();
      notes.replaceChildren();
      request("getSystemVoiceStatus", [], (status, failure) => {
        if (!wrapper.isConnected) return;
        if (failure || !status || !Array.isArray(status.voices)) {
          message.textContent = failure || "系统音色状态无效，请重试。";
          return;
        }
        const voices = status.voices.filter(
          (v) =>
            v &&
            typeof v.name === "string" &&
            v.name &&
            typeof v.lang === "string" &&
            /^(en|zh)(-|$)/i.test(v.lang),
        );
        const english = voices.filter((v) => /^en(?:-|$)/i.test(v.lang));
        const offlineEnglish = english.filter((v) => !v.network);
        message.textContent = status.ready
          ? english.length
            ? "下方英语音色来自当前设备系统；系统换引擎或安装语音包后请刷新。"
            : "当前设备未提供已安装的系统英语音色；请进入系统语音设置下载安装后刷新。"
          : "系统 TTS 尚未就绪；请检查系统语音设置，或稍后刷新系统音色。";
        if (status.ready && !offlineEnglish.length) {
          notes.append(
            el(
              "p",
              "notice",
              "当前系统引擎未安装离线英语音色；可点击下方“系统语音设置”去系统下载安装，安装后点“刷新系统音色”即可选用。",
            ),
          );
        }
        for (const [lang, key, title] of [
          ["en", "enVoice", "系统英语声音（英式 / 美式）"],
          ["zh", "zhVoice", "系统中文声音（辅助）"],
        ]) {
          const row = el("label", "field");
          row.append(el("span", "", title));
          const select = el("select", "system-voice-choice");
          select.dataset.language = lang;
          const automatic = el("option", "", "自动 · 仅使用设备离线音色");
          automatic.value = "";
          select.append(automatic);
          const match = voices.filter(
            (v) => v.lang.toLowerCase().split("-")[0] === lang,
          );
          for (const voice of match) {
            const region = /^en-GB$/i.test(voice.lang)
              ? "英式"
              : /^en-US$/i.test(voice.lang)
                ? "美式"
                : voice.lang;
            const option = el(
              "option",
              "",
              region +
                " " +
                voice.lang +
                " · " +
                voice.name +
                (voice.network ? " · 联网（手动选用）" : " · 离线"),
            );
            option.value = voice.name;
            select.append(option);
          }
          const current = String(integration.settings[key] || "");
          if (current && !match.some((voice) => voice.name === current)) {
            const missing = el(
              "option",
              "",
              "原选择不可用 · " + current + "（保留，不自动替换）",
            );
            missing.value = current;
            missing.disabled = true;
            select.append(missing);
          }
          select.value = current;
          select.onchange = () => {
            if (integration.stopSpeech) integration.stopSpeech();
            integration.settings[key] = select.value;
            integration.save();
          };
          row.append(select);
          if (typeof integration.preview === "function") {
            const preview = button(
              "试听",
              () => integration.preview(lang),
              "pill",
            );
            preview.setAttribute(
              "aria-label",
              lang === "en" ? "试听英语音色" : "试听中文音色",
            );
            preview.disabled = false;
            row.append(preview);
          }
          choices.append(row);
        }
        const count = (lang) => {
          const list = voices.filter(
            (v) => v.lang.toLowerCase().split("-")[0] === lang,
          );
          return {
            total: list.length,
            offline: list.filter((v) => !v.network).length,
          };
        };
        const enCount = count("en"),
          zhCount = count("zh");
        notes.replaceChildren(
          el(
            "small",
            "muted system-voice-count",
            "设备报告 " +
              enCount.total +
              " 个英语音色（离线 " +
              enCount.offline +
              " 个）、" +
              zhCount.total +
              " 个中文音色（离线 " +
              zhCount.offline +
              " 个）。要安装更多系统音色，点上方“系统语音设置”。",
          ),
          el(
            "small",
            "muted",
            "自动模式只用系统标记为离线的音色；显式选用联网音色时，朗读文本可能发送给系统语音服务。已选音色失效会提示，不会悄悄切换联网音色。",
          ),
        );
      });
    }
    refreshSystem();
    return wrapper;
  }
  function refresh() {
    request("getOfflineVoiceStatus", [], (s, e) => (e ? error(e) : update(s)));
  }
  function stop() {
    if (hooks) hooks.stopSpeech();
  }
  function license(pack) {
    const n = hooks.showSheet("声音来源与许可");
    n.append(
      el("h3", "", pack.name),
      el(
        "p",
        "notice",
        "使用的是数据集模型中的合成音色，不是官方商业音色或任意人物的声音克隆服务。模型与数据集分别遵循来源许可，不能保证所有法律风险归零。",
      ),
    );
    n.append(
      button("模型来源（联网）", () => invoke("openSource", pack.sourceUrl)),
    );
    const body = el("pre", "license-text", "正在读取离线署名、许可和来源说明…");
    n.append(body);
    request("getOfflineVoiceLicense", [pack.id], (value, failure) => {
      body.textContent =
        failure || (value && value.licenseText) || "无法读取声音许可。";
      if (value && value.engineLicenseText) {
        const details = el("details", "license-details");
        details.append(
          el("summary", "", "推理引擎及依赖许可"),
          el("pre", "license-text", value.engineLicenseText),
        );
        n.append(details);
      }
    });
  }
  function controls(s) {
    if (!host || typeof host.querySelector !== "function") return;
    const area = host.querySelector(".voice-choices");
    area.replaceChildren();
    for (const lang of ["en", "zh"]) {
      const label = el("label", "field");
      label.append(
        el("span", "", lang === "en" ? "英语声音来源" : "中文声音来源"),
      );
      const select = el("select", "offline-voice-choice");
      select.dataset.language = lang;
      select.disabled = !!s.busy;
      let option = el("option", "", "系统 TTS · 使用下方系统声音设置");
      option.value = "system";
      select.append(option);
      for (const pack of s.packs || [])
        for (const voice of pack.voices || [])
          if (String(voice.lang).split("-")[0] === lang) {
            option = el(
              "option",
              "",
              voiceName(voice) +
                (pack.ready ? "" : " · 启用并校验内置包后可选"),
            );
            option.value = voice.id;
            option.disabled = !pack.ready;
            select.append(option);
          }
      select.value = (lang === "en" ? s.selectedEn : s.selectedZh) || "system";
      select.onchange = () => {
        stop();
        invoke("chooseOfflineVoice", lang, select.value);
      };
      label.append(select);
      area.append(label);
    }
    const label = el("label", "row");
    const fallback = el("input", "offline-voice-fallback");
    fallback.type = "checkbox";
    fallback.checked = !!s.fallback;
    fallback.onchange = () =>
      invoke("setOfflineVoiceFallback", fallback.checked);
    label.append(
      fallback,
      el("span", "", "失败时尝试系统离线声音（默认关闭）"),
    );
    area.append(label);
  }
  function cards(s) {
    if (!host || typeof host.querySelector !== "function") return;
    const list = host.querySelector(".voice-packs");
    list.replaceChildren();
    for (const pack of englishFirst(s.packs)) {
      const isEnglish = (pack.voices || []).some((voice) =>
        /^en(?:-|$)/i.test(String(voice.lang || "")),
      );
      const card = el("section", "voice-pack");
      card.dataset.language = isEnglish ? "en" : "zh";
      card.append(
        el("h4", "", (isEnglish ? "英语优先 · " : "中文辅助 · ") + pack.name),
        el(
          "p",
          "muted",
          Math.round(Number(pack.bytes || 0) / 1e6) +
            " MB · " +
            (pack.voices || []).length +
            " 个音色 · 离线神经网络语音（端侧推理）" +
            (isEnglish ? "；含英式、美式多口音" : ""),
        ),
      );
      const row = el("div", "row wrap");
      const download = button(
        pack.installed
          ? "已安装 · 重新校验"
          : "下载离线声音包 (" +
              Math.round(Number(pack.bytes || 0) / 1e6) +
              " MB)",
        () => {
          stop();
          invoke(
            pack.installed ? "activateEmbeddedVoice" : "downloadOfflineVoice",
            pack.id,
          );
        },
        "primary",
      );
      download.disabled = !!s.busy || !s.engineAvailable;
      row.append(
        download,
        button("来源、署名与许可", () => license(pack)),
      );
      if (pack.installed) {
        const first = (pack.voices || [])[0];
        const verify = button("校验并启用", () => {
          stop();
          invoke(
            "chooseOfflineVoice",
            String(first.lang).split("-")[0],
            first.id,
          );
        });
        verify.disabled = !!s.busy;
        row.append(verify);
        const remove = button("删除声音包", () => {
          stop();
          invoke("removeOfflineVoicePack", pack.id);
        });
        remove.disabled = !!s.busy;
        row.append(remove);
      }
      card.append(row);
      const voices = el("div", "voice-previews");
      for (const voice of pack.voices || []) {
        const item = el("div", "row between");
        item.append(el("span", "", voiceName(voice)));
        const preview = button("试听", () => {
          stop();
          invoke("previewOfflineVoice", voice.id);
        });
        preview.setAttribute("aria-label", "试听 " + voice.name);
        preview.disabled = !pack.ready || !!s.busy;
        item.append(preview);
        voices.append(item);
      }
      card.append(voices);
      list.append(card);
    }
  }
  function update(raw) {
    let s = raw;
    try {
      if (typeof raw === "string") s = JSON.parse(raw);
    } catch (_) {
      error("声音状态格式错误");
      return;
    }
    if (!s || typeof s !== "object") return;
    last = s;
    if (!host || !host.isConnected || typeof host.querySelector !== "function")
      return;
    host.querySelector(".voice-message").textContent = !s.engineAvailable
      ? "离线语音引擎不可用；系统朗读仍可使用。" + (s.engineError || "")
      : s.message ||
        "英语优先：可选设备已安装的英式/美式系统音色，或启用内置英语 8 档；中文辅助。";
    const progress = host.querySelector(".voice-progress");
    progress.hidden = !s.busy;
    progress.max = Number(s.totalBytes) || 1;
    progress.value = Number(s.downloadedBytes) || 0;
    host.querySelector(".voice-cancel").disabled = !s.busy;
    const key = JSON.stringify([
      s.engineAvailable,
      s.busy,
      s.selectedEn,
      s.selectedZh,
      s.fallback,
      s.packs,
    ]);
    if (signature !== key) {
      signature = key;
      controls(s);
      cards(s);
    }
  }
  function mount(parent, integration) {
    hooks = integration;
    signature = "";
    host = el("section", "card offline-voice-settings");
    if (!host.style) host.style = {};
    host.style.display =
      integration.settings.speechProvider === "agent" ? "block" : "none";
    host.append(
      el("h3", "", "离线 Agent 语音包（Sherpa-ONNX VITS）"),
      el(
        "p",
        "muted card-intro",
        "纯端侧离线运行，无需网络。点击“下载”或“启用”对应离线包；未下载时将自动使用手机系统自带 TTS。",
      ),
      el("p", "notice voice-message", "正在读取声音状态…"),
    );
    const progress = el("progress", "voice-progress");
    progress.hidden = true;
    host.append(progress);
    host.append(el("div", "voice-choices"), el("div", "voice-packs"));
    const row = el("div", "row wrap");
    row.append(
      button("刷新声音状态", refresh),
      button("导入语音 ZIP 包", () => {
        stop();
        invoke("importOfflineVoicePack");
      }),
      button(
        "取消声音配置",
        () => invoke("cancelOfflineVoiceDownload"),
        "pill voice-cancel",
      ),
    );
    const details = el("details", "more");
    details.append(
      el("summary", "", "说明与更多"),
      row,
      el(
        "p",
        "muted",
        "没有可用系统英语音色时，可启用 APK 自带英语包。内置包无需联网，首次启用复制到应用私有空间，逐文件 SHA-256 校验并合成自检后才可使用；第一次自检可能需要几秒。固定发音词表并非万能：生词、特殊符号和混合语言可能被明确拒绝，请切换已安装的系统声音；不会故意静默跳过生词。仅勾选失败备用时才尝试系统离线音色，没有则提示，不自动使用联网系统声音。中文包仍可单独启用；中文轻量包为 8kHz，英文包为 22.05kHz。离线包不进入书库备份，删除不会影响书籍、词典或翻译模型。",
      ),
    );
    host.append(details);
    parent.append(host);
    if (last) update(last);
    refresh();
  }
  function previewResult(profile, failure) {
    error(
      failure ? "试听失败：" + failure : "试听完成，可在上方选择这个声音。",
    );
  }
  window.LumaOfflineVoices = {
    mount,
    mountSystemVoiceControls,
    systemVoiceResult,
    update,
    reply,
    error,
    previewResult,
    refresh,
  };
})();
