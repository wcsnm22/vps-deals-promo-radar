(function () {
  "use strict";
  const C = window.ReaderCore,
    $ = (id) => document.getElementById(id);
  const A = window.Android;
  function native(name, ...args) {
    try {
      if (A && typeof A[name] === "function") return A[name](...args);
      toast("此功能需要 Android 原生环境");
    } catch (e) {
      toast("操作失败：" + e.message);
    }
    return null;
  }
  let stored;
  try {
    stored = A ? A.loadState() : localStorage.getItem("luma-state");
  } catch (e) {}
  let S = C.state(stored),
    view = "library",
    mode = "read",
    collectionTab = "words",
    currentSentence = 0,
    selected = null;
  if (window.LumaI18n) {
    try {
      const parsed = stored ? JSON.parse(stored) : null;
      const hasTarget = !!(parsed && parsed.settings && parsed.settings.targetLang);
      if (!hasTarget) {
        S.settings.targetLang = window.LumaI18n.defaultTargetForSystem();
      }
    } catch (_) {}
    window.LumaI18n.setLang(S.settings.uiLang || "auto");
  }
  let autoTimer = null,
    saveTimer = null,
    scrollTimer = null,
    toastTimer = null,
    longTimer = null,
    longFired = false,
    translationVisible = new Set(),
    requestSeq = 0;
  const pending = new Map(),
    pairQueue = [],
    queuedPairs = new Set();
  let readingObserver = null,
    pairTranslationsActive = 0;
  let sleepTimer = null;
  let sheetGeneration = 0;
  const THEMES = {
    cream: {
      id: "cream",
      name: "素纸白",
      bg: "#F7F4EB",
      surface: "#FFFFFF",
      text: "#1E221E",
      muted: "#666A63",
      accent: "#87915D",
    },
    parchment: {
      id: "parchment",
      name: "古籍黄",
      bg: "#EDE4D3",
      surface: "#F5EFE3",
      text: "#3A3226",
      muted: "#7B7060",
      accent: "#7A5C38",
    },
    bamboo: {
      id: "bamboo",
      name: "竹青绿",
      bg: "#E3EAE4",
      surface: "#EEF3EF",
      text: "#232B24",
      muted: "#5C6B5E",
      accent: "#4E7254",
    },
    dark: {
      id: "dark",
      name: "深橄榄",
      bg: "#1C1F1C",
      surface: "#252925",
      text: "#E5E3D8",
      muted: "#8E928A",
      accent: "#9BA571",
    },
  };
  const THEME_ORDER = ["cream", "parchment", "bamboo", "dark"];
  function activeTheme() {
    if (THEMES[S.settings.theme]) return THEMES[S.settings.theme];
    return THEMES.cream;
  }
  function applyTheme(themeId) {
    const t = THEMES[themeId] || THEMES.cream;
    S.settings.theme = t.id;
    if (t.id === "dark") {
      S.settings.darkBackground = t.bg;
      S.settings.darkTextColor = t.text;
    } else {
      S.settings.background = t.bg;
      S.settings.textColor = t.text;
    }
    style();
    positionPopover();
    save();
  }
  let chromeVisible = false;
  let justClosedSheet = false;
  let shelfMode = "desk";
  let deskIndex = 0;
  let deskUserPicked = false;
  let pendingChapterSlide = null;
  const CHAPTER_MODE_LABELS = {
    seamless: "无缝衔接",
    pull: "上拉切章",
    manual: "手动换章",
  };
  function currentChapterMode() {
    const m = S.settings.chapterMode;
    return m === "pull" || m === "manual" ? m : "seamless";
  }
  function findCurrentSentenceEl() {
    const b = book();
    const ch = b ? b.position.chapter : 0;
    return (
      document.querySelector(
        '.sentence[data-chapter="' +
          ch +
          '"][data-index="' +
          currentSentence +
          '"]',
      ) ||
      document.querySelector('.sentence[data-index="' + currentSentence + '"]')
    );
  }
  function setReaderChrome(visible) {
    chromeVisible = !!visible;
    document.body.classList.toggle(
      "chrome-visible",
      view === "reader" && chromeVisible,
    );
  }
  let popupAnchor = null,
    popupObserver = null,
    activeWordRequest = null,
    localModelState = null,
    refreshWordAI = null;
  function cancelWordRequest() {
    const p = pending.get(activeWordRequest);
    if (p) {
      clearTimeout(p.timer);
      pending.delete(activeWordRequest);
      if (A && A.cancelRequest) A.cancelRequest(activeWordRequest);
    }
    activeWordRequest = null;
  }
  function resetAnchor() {
    cancelWordRequest();
    refreshWordAI = null;
    if (popupObserver) popupObserver.disconnect();
    popupObserver = null;
    if (popupAnchor && popupAnchor.classList)
      popupAnchor.classList.remove("word-selected");
    popupAnchor = null;
    $("overlay").classList.remove("anchored");
    $("sheet").removeAttribute("style");
    $("sheet").setAttribute("aria-modal", "true");
  }
  function positionPopover() {
    if (!popupAnchor || $("overlay").hidden) return;
    if (!popupAnchor.isConnected) {
      closeSheet();
      return;
    }
    const box = popupAnchor.getBoundingClientRect(),
      sheet = $("sheet"),
      viewport = window.visualViewport,
      width = viewport ? viewport.width : innerWidth,
      height = viewport ? viewport.height : innerHeight,
      offsetX = viewport ? viewport.offsetLeft : 0,
      offsetY = viewport ? viewport.offsetTop : 0;
    sheet.style.width = Math.min(322, width - 20) + "px";
    sheet.style.maxHeight = Math.min(420, Math.floor(height * 0.52)) + "px";
    const t = activeTheme(),
      alpha = Math.max(
        0.65,
        Math.min(1, (Number(S.settings.popoverOpacity) || 88) / 100),
      ),
      hex = t.surface,
      match = /^#([0-9a-f]{6})$/i.exec(hex);
    if (match) {
      const rgb = match[1].match(/../g).map((v) => parseInt(v, 16));
      sheet.style.backgroundColor = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
    }
    const actual = sheet.getBoundingClientRect(),
      below = offsetY + height - box.bottom,
      above = box.top - offsetY,
      top =
        below >= actual.height + 8 || below >= above
          ? box.bottom + 7
          : box.top - actual.height - 7;
    sheet.style.left =
      Math.max(
        offsetX + 8,
        Math.min(box.left, offsetX + width - actual.width - 8),
      ) + "px";
    sheet.style.top =
      Math.max(
        offsetY + 8,
        Math.min(top, offsetY + height - actual.height - 8),
      ) + "px";
  }
  function showAnchored(anchor) {
    const n = showSheet("");
    popupAnchor = anchor || findCurrentSentenceEl();
    if (!popupAnchor) return n;
    $("overlay").classList.add("anchored");
    $("sheet").setAttribute("aria-modal", "false");
    popupAnchor.classList.add("word-selected");
    if (typeof ResizeObserver !== "undefined") {
      popupObserver = new ResizeObserver(() =>
        requestAnimationFrame(positionPopover),
      );
      popupObserver.observe($("sheetContent"));
    }
    requestAnimationFrame(positionPopover);
    return n;
  }
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (
        popupAnchor &&
        !$("sheet").contains(e.target) &&
        !popupAnchor.contains(e.target)
      ) {
        justClosedSheet = true;
        setTimeout(() => {
          justClosedSheet = false;
        }, 320);
        closeSheet();
      }
    },
    { capture: true },
  );
  window.addEventListener("resize", positionPopover);
  if (window.visualViewport)
    window.visualViewport.addEventListener("resize", positionPopover);
  let speech = { kind: null, playing: false, phase: "en", generation: 0 };
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = String(text);
    return n;
  }
  function button(text, fn, cls = "secondary") {
    const n = el("button", cls, text);
    n.type = "button";
    n.onclick = fn;
    return n;
  }
  function add(parent, ...children) {
    children
      .filter((x) => x !== null && x !== undefined)
      .forEach((x) => parent.append(x));
    return parent;
  }
  function label(text, control) {
    const n = el("label", "field");
    add(n, el("span", "", text), control);
    return n;
  }
  function input(value, type = "text") {
    const n = el("input");
    n.type = type;
    n.value = value;
    return n;
  }
  function select(options, value, change) {
    const n = el("select");
    for (const [v, t] of options) {
      const o = el("option", "", t);
      o.value = v;
      n.append(o);
    }
    n.value = value;
    n.onchange = () => change(n.value);
    return n;
  }
  function detailsBlock(parent, summary, ...children) {
    const n = el("details", "more");
    n.append(el("summary", "", summary));
    add(n, ...children);
    parent.append(n);
    return n;
  }
  function toast(message) {
    if (message == null || message === "") return;
    let str = String(message).trim();
    if (
      !str ||
      str === "undefined" ||
      str === "null" ||
      str === "[object Object]"
    )
      return;
    if (
      str.startsWith('{"') ||
      str.startsWith("[{") ||
      /^[%A-Za-z0-9+/=]{120,}$/.test(str)
    )
      return;
    $("toast").textContent = window.LumaI18n ? window.LumaI18n.t(str) : str;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 3000);
  }
  function save(immediate = false) {
    clearTimeout(saveTimer);
    const run = () => {
      try {
        const json = JSON.stringify(S);
        if (A) A.saveState(json);
        else localStorage.setItem("luma-state", json);
      } catch (e) {
        toast("保存失败，请导出备份：" + e.message);
      }
    };
    if (immediate) run();
    else saveTimer = setTimeout(run, 180);
  }
  function book() {
    return S.books.find((b) => b.id === S.currentBookId);
  }
  function chapter() {
    const b = book();
    return b && b.chapters[b.position.chapter];
  }
  function allSentences() {
    const c = chapter();
    return c ? C.paragraphs(c.text).flatMap(C.sentences) : [];
  }
  function activeChapterScroll(r, b) {
    if (!r || !b) return 0;
    const sec = r.querySelector(
      '.chapter-section[data-chapter-index="' + b.position.chapter + '"]',
    );
    return sec ? Math.max(0, Math.round(r.scrollTop - sec.offsetTop)) : r.scrollTop;
  }
  function position() {
    const b = book();
    return b
      ? {
          bookId: b.id,
          bookTitle: b.title,
          chapter: b.position.chapter,
          chapterTitle: chapter().title,
          sentence: currentSentence,
          scroll: $("reading")
            ? activeChapterScroll($("reading"), b)
            : b.position.scroll || 0,
        }
      : {};
  }
  function remember() {
    const b = book(),
      r = $("reading");
    if (b && view === "reader" && r) {
      b.position.scroll = activeChapterScroll(r, b);
      b.position.sentence = currentSentence;
      save();
    }
  }
  function style() {
    const t = activeTheme();
    const dark = t.id === "dark";
    document.documentElement.dataset.theme = t.id;
    document.body.dataset.theme = t.id;
    document.body.classList.toggle("dark", dark);
    const presetBg = t.bg.toLowerCase();
    const savedBg = (
      dark ? S.settings.darkBackground : S.settings.background
    ) || t.bg;
    const isCustomBg =
      savedBg &&
      savedBg.toLowerCase() !== presetBg &&
      !Object.values(THEMES).some(
        (item) => item.bg.toLowerCase() === savedBg.toLowerCase(),
      );
    const effectiveBg = isCustomBg ? savedBg : t.bg;
    if (isCustomBg) {
      document.documentElement.style.setProperty("--bg", effectiveBg);
      document.body.style.setProperty("--bg", effectiveBg);
    } else {
      document.documentElement.style.removeProperty("--bg");
      document.body.style.removeProperty("--bg");
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", effectiveBg);
    document.documentElement.style.setProperty(
      "--paragraph-gap",
      (Number(S.settings.paragraphSpacing) || 1.5) + "em",
    );
    const r = $("reading");
    if (r) {
      r.style.fontFamily =
        S.settings.font === "Georgia"
          ? 'Georgia, "Songti SC", "Noto Serif SC", serif'
          : S.settings.font === "sans-serif"
            ? '-apple-system, BlinkMacSystemFont, "PingFang SC", "Segoe UI", sans-serif'
            : S.settings.font;
      r.style.fontSize = S.settings.fontSize + "px";
      r.style.lineHeight = S.settings.lineHeight;
      r.style.paddingLeft = S.settings.margin + "px";
      r.style.paddingRight = S.settings.margin + "px";
      const presetText = t.text.toLowerCase();
      const savedText = (
        dark ? S.settings.darkTextColor : S.settings.textColor
      ) || t.text;
      const isCustomText =
        savedText &&
        savedText.toLowerCase() !== presetText &&
        !Object.values(THEMES).some(
          (item) => item.text.toLowerCase() === savedText.toLowerCase(),
        );
      r.style.color = isCustomText ? savedText : t.text;
    }
  }
  function pauseAuto() {
    clearInterval(autoTimer);
    autoTimer = null;
    const b = $("autoButton");
    if (b) {
      b.classList.remove("active");
      const labelNode = b.querySelector("span:last-child");
      if (labelNode) labelNode.textContent = "自动翻页";
      else b.textContent = "自动翻页";
    }
  }
  function stopSpeech(notifyNative) {
    clearTimeout(sleepTimer);
    sleepTimer = null;
    speech = {
      kind: null,
      playing: false,
      phase: "en",
      generation: speech.generation + 1,
    };
    if (A && notifyNative !== false) native("stopSpeech");
    updatePlayer();
  }
  function pause() {
    pauseAuto();
    stopSpeech();
  }
  function interaction() {
    pauseAuto();
  }
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.target.closest("#autoButton")) pauseAuto();
    },
    { passive: true, capture: true },
  );
  function showSheet(title) {
    resetAnchor();
    pauseAuto();
    if (speech.playing) stopSpeech();
    sheetGeneration++;
    $("sheetContent").replaceChildren();
    if (title) $("sheetContent").append(el("h2", "", title));
    $("overlay").hidden = false;
    setTimeout(() => {
      $("closeSheet").focus({ preventScroll: true });
    }, 0);
    return $("sheetContent");
  }
  function closeSheet() {
    resetAnchor();
    $("overlay").hidden = true;
    sheetGeneration++;
  }
  $("closeSheet").onclick = closeSheet;
  $("overlay").addEventListener("click", (e) => {
    if (e.target === $("overlay")) closeSheet();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSheet();
  });
  $("brand").onclick = () => navigate("library");
  if ($("theme")) {
    $("theme").onclick = () => {
      applyTheme(S.settings.theme === "dark" ? "cream" : "dark");
    };
  }
  function createSearchSvg() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "17");
    svg.setAttribute("height", "17");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const c = document.createElementNS(ns, "circle");
    c.setAttribute("cx", "11");
    c.setAttribute("cy", "11");
    c.setAttribute("r", "7");
    const l = document.createElementNS(ns, "line");
    l.setAttribute("x1", "20");
    l.setAttribute("y1", "20");
    l.setAttribute("x2", "16.65");
    l.setAttribute("y2", "16.65");
    svg.append(c, l);
    return svg;
  }
  function shelfSearchSheet() {
    const n = showSheet("搜索书架");
    const q = input("");
    q.placeholder = "输入书名、作者或章节名称";
    const result = el("div", "search-results");
    add(n, label("快速查找本地书籍", q), result);
    function runSearch() {
      result.replaceChildren();
      const query = q.value.trim().toLowerCase();
      if (!S.books.length) {
        result.append(el("p", "muted", "书架暂无书籍，请先导入 EPUB 或 TXT。"));
        return;
      }
      const matches = !query
        ? S.books
        : S.books.filter(
            (b) =>
              b.title.toLowerCase().includes(query) ||
              (b.author && b.author.toLowerCase().includes(query)) ||
              b.chapters.some((c) => c.title.toLowerCase().includes(query)),
          );
      if (!matches.length) {
        result.append(el("p", "muted", "未找到匹配的书籍"));
        return;
      }
      matches.forEach((b) => {
        const item = button(
          "",
          () => {
            closeSheet();
            openBook(b.id);
          },
          "",
        );
        add(
          item,
          el("span", "", b.title),
          el(
            "small",
            "",
            (b.author ? b.author + " · " : "") +
              b.chapters.length +
              " 章 · 已读 " +
              progress(b) +
              "%",
          ),
        );
        result.append(item);
      });
    }
    q.oninput = runSearch;
    runSearch();
    q.focus();
  }
  if ($("shelfSearch")) $("shelfSearch").onclick = shelfSearchSheet;
  $("nav")
    .querySelectorAll("button")
    .forEach((b) => (b.onclick = () => navigate(b.dataset.view)));
  function navigate(next) {
    remember();
    pause();
    view = next;
    chromeVisible = false;
    closeSheet();
    render();
  }
  function render() {
    clearTimeout(scrollTimer);
    queuedPairs.clear();
    pairQueue.length = 0;
    pairTranslationsActive = 0;
    if (readingObserver) {
      readingObserver.disconnect();
      readingObserver = null;
    }
    document.body.classList.toggle("reader", view === "reader");
    setReaderChrome(view === "reader" ? chromeVisible : false);
    $("main").replaceChildren();
    $("nav")
      .querySelectorAll("button")
      .forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    const brand = $("brand");
    const appbarActions = $("appbarActions");
    if (view === "reader") {
      brand.replaceChildren(
        el("span", "reader-title", "‹ " + (book() ? book().title : "返回书架")),
      );
      if (appbarActions) {
        const searchBtn = button("", search, "circle-icon");
        searchBtn.setAttribute("aria-label", "搜索本书");
        searchBtn.append(createSearchSvg());
        const bmBtn = button("♧ 书签", addBookmark, "pill");
        appbarActions.replaceChildren(searchBtn, bmBtn);
      }
    } else {
      brand.replaceChildren(el("span", "brand-title", "lumeread"));
      if (appbarActions) {
        const searchBtn = button("", shelfSearchSheet, "circle-icon");
        searchBtn.id = "shelfSearch";
        searchBtn.setAttribute("aria-label", "搜索书架");
        searchBtn.append(createSearchSvg());
        appbarActions.replaceChildren(searchBtn);
      }
    }
    if (view === "library") library();
    else if (view === "reader") reader();
    else if (view === "collections") collections();
    else if (view === "lists") lists();
    else settings($("main"));
    style();
    if (window.LumaI18n) {
      window.LumaI18n.setLang(S.settings.uiLang || "auto");
    }
  }
  function empty(parent, mark, title, text, action) {
    const n = el("div", "empty");
    add(
      n,
      el("div", "empty-mark", mark),
      el("h3", "", title),
      el("p", "", text),
      action,
    );
    parent.append(n);
  }
  function library() {
    const books = S.books;
    const header = el("div", "desk-header");
    const headerLeft = el("div", "desk-header-left");
    const headerTitle = el(
      "h2",
      "",
      shelfMode === "desk" ? "在读书桌" : "全部书籍",
    );
    const counter = el(
      "span",
      "desk-counter",
      books.length
        ? shelfMode === "desk"
          ? "1 / " + books.length
          : books.length + " 本"
        : "0 本",
    );
    add(headerLeft, headerTitle, counter);
    const headerActions = el("div", "desk-header-actions");
    if (books.length) {
      headerActions.append(
        button(
          shelfMode === "desk" ? "平铺" : "书桌",
          () => {
            shelfMode = shelfMode === "desk" ? "grid" : "desk";
            render();
          },
          "pill",
        ),
      );
    }
    headerActions.append(button("＋ 导入", () => native("importBook"), "pill"));
    add(header, headerLeft, headerActions);
    $("main").append(header);

    if (!books.length) {
      const emptyDesk = el("section", "desk-empty");
      add(
        emptyDesk,
        el("div", "desk-empty-book", "＋"),
        el("h3", "", "书桌尚空"),
        el("p", "", "导入本地 EPUB 或 TXT 书籍，左右滑动切换在读书籍。"),
        button("＋ 导入书籍", () => native("importBook"), "primary"),
      );
      $("main").append(emptyDesk);
    } else if (shelfMode === "desk") {
      if (!deskUserPicked && S.currentBookId) {
        const curIdx = books.findIndex((b) => b.id === S.currentBookId);
        if (curIdx >= 0) deskIndex = curIdx;
      }
      deskIndex = Math.max(0, Math.min(deskIndex, books.length - 1));

      const stage = el("section", "desk-stage");
      stage.setAttribute("aria-label", "横向滑动切换书籍");
      const track = el("div", "desk-track");
      const cards = [];

      // 居中焦点信息面板（随滑动同步更新）
      const detail = el("section", "desk-detail");
      const statusBadge = el("span", "desk-status-badge", "");
      const detailTitle = el("h3", "desk-detail-title", "");
      const detailMeta = el("p", "desk-detail-meta", "");
      const detailProg = el("div", "desk-detail-progress");
      const progBar = el("div", "progress"),
        progFill = el("i");
      progBar.append(progFill);
      const progPct = el("span", "desk-detail-percent", "");
      add(detailProg, progBar, progPct);
      const detailActions = el("div", "desk-detail-actions");
      const readBtn = button("继续阅读", () => {
        const focused = books[deskIndex];
        if (focused) openBook(focused.id);
      }, "primary desk-read-btn");
      const detailMore = button("⋯", () => {
        const focused = books[deskIndex];
        if (focused) bookMenu(focused);
      }, "circle-icon");
      detailMore.setAttribute("aria-label", "更多操作");
      add(detailActions, readBtn, detailMore);
      add(
        detail,
        statusBadge,
        detailTitle,
        detailMeta,
        detailProg,
        detailActions,
      );

      // 底部迷你封面快速切换条（模仿蜗牛书桌底部切书器）
      const switcherWrap = el("div", "desk-switcher-wrap");
      const switcher = el("div", "desk-switcher");
      switcher.setAttribute("role", "tablist");
      switcher.setAttribute("aria-label", "快速切换书籍");
      const thumbs = [];

      function scrollToBook(idx, smooth = true) {
        const target = cards[idx];
        if (!target) return;
        const left =
          target.offsetLeft - (track.clientWidth - target.offsetWidth) / 2;
        track.scrollTo({
          left: Math.max(0, left),
          behavior: smooth ? "smooth" : "auto",
        });
      }

      function syncDetail(idx) {
        const b = books[idx];
        if (!b) return;
        const pct = progress(b);
        const curChapter = b.chapters && b.chapters[b.position.chapter];
        const isLast = b.id === S.currentBookId;
        counter.textContent = idx + 1 + " / " + books.length;
        statusBadge.textContent = isLast
          ? "正在阅读"
          : pct > 0
            ? "已读 " + pct + "%"
            : "待翻开";
        detailTitle.textContent = b.title;
        detailMeta.textContent =
          (b.author && String(b.author).trim() ? b.author + " · " : "") +
          "第 " +
          (b.position.chapter + 1) +
          " 章" +
          (curChapter && curChapter.title ? " · " + curChapter.title : "");
        progFill.style.width = pct + "%";
        progPct.textContent = pct + "%";
        readBtn.textContent = pct > 0 || isLast ? "继续阅读" : "开始阅读";
        cards.forEach((c, i) => c.classList.toggle("is-active", i === idx));
        thumbs.forEach((th, i) => {
          const active = i === idx;
          th.classList.toggle("active", active);
          th.setAttribute("aria-selected", String(active));
        });
        const activeThumb = thumbs[idx];
        if (activeThumb && typeof activeThumb.scrollIntoView === "function") {
          activeThumb.scrollIntoView({
            inline: "center",
            block: "nearest",
            behavior: "smooth",
          });
        }
      }

      books.forEach((b, idx) => {
        const card = el("article", "book desk-card");
        card.dataset.bookId = b.id;
        card.dataset.index = String(idx);
        const pct = progress(b);

        let pointerDownActive = null;
        const coverBtn = button(
          "",
          () => {
            const shouldOpen =
              pointerDownActive !== null ? pointerDownActive : idx === deskIndex;
            pointerDownActive = null;
            if (shouldOpen) {
              openBook(b.id);
            } else {
              deskUserPicked = true;
              deskIndex = idx;
              syncDetail(idx);
              scrollToBook(idx, true);
            }
          },
          "desk-cover-btn book-info",
        );
        coverBtn.addEventListener(
          "pointerdown",
          () => {
            pointerDownActive = idx === deskIndex;
          },
          { passive: true },
        );
        coverBtn.setAttribute("aria-label", "阅读 " + b.title);

        const cover = el("div", "desk-cover");
        if (
          b.cover &&
          typeof b.cover === "string" &&
          b.cover.startsWith("data:image/")
        ) {
          const img = el("img", "cover-img");
          img.src = b.cover;
          img.alt = b.title;
          img.loading = "lazy";
          cover.append(img);
          cover.classList.add("has-cover-image");
        } else {
          const center = el("div", "desk-cover-center");
          add(
            center,
            el("span", "desk-cover-glyph", b.title.slice(0, 1)),
            el("span", "desk-cover-title", b.title),
          );
          add(
            cover,
            el("span", "desk-cover-frame"),
            el("span", "desk-cover-tag", "lumeread"),
            center,
            el(
              "span",
              "desk-cover-foot",
              b.chapters.length + " 章 · " + pct + "%",
            ),
          );
        }
        coverBtn.append(cover);

        const moreBtn = button("⋯", () => bookMenu(b), "book-more");
        moreBtn.setAttribute("aria-label", "更多操作");
        add(card, coverBtn, moreBtn);
        track.append(card);
        cards.push(card);

        const thumb = el("button", "desk-thumb");
        thumb.type = "button";
        thumb.setAttribute("role", "tab");
        thumb.setAttribute("aria-label", b.title);
        thumb.title = b.title;
        if (
          b.cover &&
          typeof b.cover === "string" &&
          b.cover.startsWith("data:image/")
        ) {
          const img = el("img");
          img.src = b.cover;
          img.alt = b.title;
          thumb.append(img);
        } else {
          thumb.textContent = b.title.slice(0, 1);
        }
        thumb.onclick = () => {
          if (idx === deskIndex) {
            openBook(b.id);
          } else {
            deskUserPicked = true;
            deskIndex = idx;
            syncDetail(idx);
            scrollToBook(idx, true);
          }
        };
        switcher.append(thumb);
        thumbs.push(thumb);
      });

      stage.append(track);
      switcherWrap.append(switcher);
      add($("main"), stage, detail);
      if (books.length > 1) $("main").append(switcherWrap);

      let rafId = 0;
      function updateDeskCards() {
        rafId = 0;
        if (!track.isConnected || !cards.length) return;
        const center = track.scrollLeft + track.clientWidth / 2;
        const step = Math.max(120, (cards[0].offsetWidth || 200) + 14);
        let nearest = deskIndex;
        let bestDist = Infinity;
        cards.forEach((card, i) => {
          const cardCenter = card.offsetLeft + card.offsetWidth / 2;
          const dist = (cardCenter - center) / step;
          const absDist = Math.abs(dist);
          const focus = Math.max(0, 1 - absDist);
          card.style.setProperty("--focus", focus.toFixed(3));
          card.style.setProperty(
            "--offset",
            Math.max(-1.4, Math.min(1.4, dist)).toFixed(3),
          );
          if (absDist < bestDist) {
            bestDist = absDist;
            nearest = i;
          }
        });
        if (nearest !== deskIndex) {
          deskUserPicked = true;
          deskIndex = nearest;
          syncDetail(deskIndex);
        }
      }

      track.addEventListener(
        "scroll",
        () => {
          if (!rafId) rafId = requestAnimationFrame(updateDeskCards);
        },
        { passive: true },
      );

      stage.addEventListener(
        "wheel",
        (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && Math.abs(e.deltaY) > 8) {
            e.preventDefault();
            const next = Math.max(
              0,
              Math.min(books.length - 1, deskIndex + (e.deltaY > 0 ? 1 : -1)),
            );
            if (next !== deskIndex) {
              deskUserPicked = true;
              deskIndex = next;
              syncDetail(next);
              scrollToBook(next, true);
            }
          }
        },
        { passive: false },
      );

      syncDetail(deskIndex);
      requestAnimationFrame(() => {
        scrollToBook(deskIndex, false);
        updateDeskCards();
      });
    } else {
      const grid = el("div", "shelf-grid");
      for (const b of books) {
        const n = el("article", "book");
        const coverWrap = el("div", "cover-wrap");
        const coverBtn = button("", () => openBook(b.id), "cover-btn");
        coverBtn.setAttribute("aria-label", "阅读 " + b.title);
        const cover = el("div", "cover");
        if (
          b.cover &&
          typeof b.cover === "string" &&
          b.cover.startsWith("data:image/")
        ) {
          const img = el("img", "cover-img");
          img.src = b.cover;
          img.alt = b.title;
          img.loading = "lazy";
          cover.append(img);
          cover.classList.add("has-cover-image");
        } else {
          add(
            cover,
            el("span", "cover-glyph", b.title.slice(0, 1)),
            el("span", "cover-title-preview", b.title),
          );
        }
        coverBtn.append(cover);
        const moreBtn = button("⋯", () => bookMenu(b), "book-more");
        moreBtn.setAttribute("aria-label", "更多操作");
        add(coverWrap, coverBtn, moreBtn);

        const info = button("", () => openBook(b.id), "book-info");
        const authorLine =
          (b.author && String(b.author).trim()) ||
          b.chapters.length +
            " 章 · " +
            (b.position ? progress(b) + "%" : "未开始");
        const bar = el("div", "progress book-progress"),
          fill = el("i");
        fill.style.width = progress(b) + "%";
        bar.append(fill);
        add(
          info,
          el("h3", "", b.title),
          el("span", "book-author", authorLine),
          bar,
        );
        add(n, coverWrap, info);
        grid.append(n);
      }
      $("main").append(grid);
    }
    const sourcesSection = el("details", "card more book-sources-card");
    const sourcesSummary = el("summary", "", "公版书源 · 免费 EPUB / TXT");
    const sourcesIntro = el(
      "p",
      "muted card-intro",
      "lumeread 不内置受版权保护的书籍。可在以下公共领域平台下载 EPUB / TXT 后点击「＋ 导入」离线阅读：",
    );
    const sourceList = el("div", "book-source-list");
    const sources = [
      {
        name: "Project Gutenberg（古登堡计划）",
        desc: "收录超 7 万本免费公版英文电子书（EPUB / TXT）。",
        url: "https://www.gutenberg.org",
      },
      {
        name: "Standard Ebooks",
        desc: "现代精排公共版权电子书开源项目，提供高质量 EPUB。",
        url: "https://standardebooks.org",
      },
      {
        name: "Internet Archive（互联网档案馆）",
        desc: "开放版权与公共领域数字化图书典藏平台。",
        url: "https://archive.org",
      },
      {
        name: "LibriVox",
        desc: "公共领域免费有声书与对应文本，适合配合听读。",
        url: "https://librivox.org",
      },
    ];
    sources.forEach((s) => {
      const item = el("div", "book-source-item");
      const titleRow = el("div", "row between");
      titleRow.append(el("strong", "", s.name));
      const linkBtn = button(
        "访问官网",
        () => native("openSource", s.url),
        "pill",
      );
      titleRow.append(linkBtn);
      item.append(titleRow);
      item.append(el("p", "muted", s.desc));
      sourceList.append(item);
    });
    const sourcesMore = el("details", "more");
    sourcesMore.append(
      el("summary", "", "如何导入到 lumeread？"),
      el(
        "p",
        "muted",
        "下载 .epub 或 .txt 文件后，返回 lumeread 点击「＋ 导入」选择该文件即可，数据仅保存在本机。",
      ),
    );
    add(sourcesSection, sourcesSummary, sourcesIntro, sourceList, sourcesMore);
    $("main").append(sourcesSection);
  }
  function progress(b) {
    const p = b.position || { chapter: 0, scroll: 0 };
    return Math.min(
      100,
      Math.round(
        ((p.chapter + (p.fraction || 0)) / Math.max(1, b.chapters.length)) *
          100,
      ),
    );
  }
  function bookMenu(b) {
    const n = showSheet(b.title);
    add(
      n,
      button(
        "开始阅读",
        () => {
          closeSheet();
          openBook(b.id);
        },
        "primary",
      ),
      el(
        "p",
        "muted",
        b.chapters.length + " 个章节 · 进度 " + progress(b) + "%",
      ),
      button(
        "删除书籍",
        () => {
          if (confirm("删除这本书？收藏和笔记将保留原文。")) {
            S.books = S.books.filter((x) => x.id !== b.id);
            if (S.currentBookId === b.id) S.currentBookId = null;
            save();
            closeSheet();
            render();
          }
        },
        "danger",
      ),
    );
  }
  function openBook(id, loc) {
    remember();
    pause();
    const b = S.books.find((x) => x.id === id);
    if (!b) {
      toast("原书已删除，仍可查看保存的原文");
      return;
    }
    S.currentBookId = id;
    deskUserPicked = false;
    b.position = b.position || { chapter: 0, scroll: 0, sentence: 0 };
    if (loc) {
      b.position.chapter = Math.min(
        b.chapters.length - 1,
        Math.max(0, Number(loc.chapter) || 0),
      );
      b.position.scroll = Number(loc.scroll) || 0;
      b.position.sentence = Number(loc.sentence) || 0;
    }
    currentSentence = b.position.sentence || 0;
    translationVisible.clear();
    chromeVisible = false;
    view = "reader";
    closeSheet();
    render();
    save();
  }
  function reader() {
    const b = book();
    if (!b) {
      view = "library";
      render();
      return;
    }
    b.position = b.position || { chapter: 0, scroll: 0, sentence: 0 };
    b.position.chapter = Math.max(
      0,
      Math.min(b.position.chapter, b.chapters.length - 1),
    );
    const top = el("section", "reader-top"),
      topInner = el("div", "reader-top-inner"),
      tabs = el("div", "tabs");
    [
      ["read", "原文阅读"],
      ["learn", "双语学习"],
      ["listen", "沉浸听读"],
    ].forEach(([k, t]) =>
      tabs.append(
        button(
          t,
          () => {
            remember();
            pause();
            mode = k;
            translationVisible.clear();
            render();
          },
          mode === k ? "selected" : "",
        ),
      ),
    );
    topInner.append(tabs);
    if (mode === "learn") {
      topInner.append(
        button("译文选项", learningPreferences, "pill reader-top-extra"),
      );
    }
    if (!$("appbarActions")) {
      topInner.append(button("♧ 书签", addBookmark, "pill reader-top-extra"));
    }
    top.append(topInner);
    $("main").append(top);
    const r = el("article", "reading");
    r.id = "reading";
    r.setAttribute("aria-label", "英文原文");
    if (pendingChapterSlide) {
      r.classList.add(
        pendingChapterSlide === "prev"
          ? "chapter-slide-prev"
          : "chapter-slide-next",
      );
      pendingChapterSlide = null;
    }
    const chMode = currentChapterMode();
    const isScrollLayout = S.settings.layout !== "page";
    const loadedChapters = [];
    let lastLoadedChapter = b.position.chapter;
    let appendingChapter = false;

    const footerEl = el("div", "chapter-footer");

    if (
      mode === "learn" &&
      S.settings.translationMode === "auto" &&
      typeof IntersectionObserver !== "undefined"
    ) {
      readingObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries)
            if (entry.isIntersecting) {
              readingObserver.unobserve(entry.target);
              requestPairTranslation(entry.target);
            }
          if (!r.isConnected) readingObserver.disconnect();
        },
        { root: null, rootMargin: "150px" },
      );
    }

    function renderChapterSection(chIndex, isAppended) {
      const chData = b.chapters[chIndex];
      if (!chData) return null;
      const section = el(
        "section",
        "chapter-section" + (isAppended ? " chapter-appended" : ""),
      );
      section.dataset.chapterIndex = String(chIndex);
      if (isAppended) {
        section.append(
          el("div", "chapter-divider", "第 " + (chIndex + 1) + " 章"),
        );
      }
      section.append(el("h2", "chapter-heading", chData.title));
      let si = 0;
      const learningBlocks = [];
      C.paragraphs(chData.text).forEach((p) => {
        const para = el("p", "para"),
          sentences = C.sentences(p),
          pairs = [];
        sentences.forEach((text) => {
          const span = el("span", "sentence");
          span.dataset.chapter = String(chIndex);
          span.dataset.index = si;
          span.dataset.text = text;
          const sentMark = S.favorites.find(
            (f) =>
              f.type === "sentence" &&
              f.bookId === b.id &&
              f.chapter === chIndex &&
              f.text === text &&
              f.markStyle,
          );
          if (sentMark) {
            span.classList.add(
              "sentence-marked",
              "mark-" + sentMark.markStyle,
            );
            span.style.setProperty("--mark", sentMark.markColor || "#87915d");
          }
          tokenize(span, text);
          span.append(document.createTextNode(" "));
          bindSentence(span, si, text, chIndex);
          si++;
          if (mode === "learn") {
            const pair = el("span", "sentence-pair");
            pair.append(
              span,
              button(
                "译",
                () => requestPairTranslation(pair),
                "sentence-translate",
              ),
            );
            para.append(pair);
            pairs.push(pair);
            learningBlocks.push({
              para: pair,
              text,
              index: Number(span.dataset.index),
            });
          } else para.append(span);
        });
        if (mode === "learn") {
          const translateButton = button(
            "逐句翻译",
            () => translatePairs(pairs),
            "translate-toggle",
          );
          para.append(translateButton);
          if (S.settings.translationMode === "cached")
            for (const pair of pairs) {
              const span = pair.querySelector(".sentence"),
                value = getCachedTranslation(
                  translationCacheKey(span.dataset.text),
                );
              if (value) pair.append(el("span", "translation", value));
            }
        }
        section.append(para);
      });
      if (!si) section.append(el("p", "muted", "本章节没有可读文本"));
      if (footerEl.isConnected) r.insertBefore(section, footerEl);
      else r.append(section);
      loadedChapters.push({ index: chIndex, el: section });
      if (readingObserver && learningBlocks.length) {
        learningBlocks.forEach((item) => {
          if (!item.para.querySelector(".translation"))
            readingObserver.observe(item.para);
        });
        if (!isAppended) {
          learningBlocks.slice(0, 5).forEach((item) => {
            requestPairTranslation(item.para);
          });
        }
      }
      return section;
    }

    function refreshChapterFooter() {
      footerEl.replaceChildren();
      const hasNext = lastLoadedChapter + 1 < b.chapters.length;
      const nextCh = hasNext ? b.chapters[lastLoadedChapter + 1] : null;
      if (!hasNext) {
        const navRow = el("div", "chapter-end-nav");
        if (b.position.chapter > 0) {
          navRow.append(
            button(
              "‹ 上一章",
              () => changeChapter(b.position.chapter - 1, "prev"),
              "secondary",
            ),
          );
        } else {
          navRow.append(el("span"));
        }
        navRow.append(el("span", "chapter-end-label", "— 全书完 —"));
        navRow.append(el("span"));
        footerEl.append(navRow);
        return;
      }
      if (chMode === "seamless" && isScrollLayout) {
        const btn = button(
          "↓ 继续下滑衔接下一章",
          () => appendNextChapter(true),
          "chapter-footer-hint",
        );
        footerEl.append(
          btn,
          el("span", "chapter-footer-sub", nextCh.title),
        );
      } else if (chMode === "pull" && isScrollLayout) {
        const btn = button(
          "↑ 上拉进入下一章",
          () => changeChapter(b.position.chapter + 1, "next"),
          "chapter-footer-hint",
        );
        btn.id = "pullNextHint";
        footerEl.append(
          btn,
          el("span", "chapter-footer-sub", nextCh.title),
        );
      } else {
        const navRow = el("div", "chapter-end-nav");
        const prevChBtn = button(
          "‹ 上一章",
          () => changeChapter(b.position.chapter - 1, "prev"),
          "secondary",
        );
        prevChBtn.disabled = b.position.chapter <= 0;
        const nextChBtn = button(
          "下一章 ›",
          () => changeChapter(b.position.chapter + 1, "next"),
          "primary",
        );
        add(
          navRow,
          prevChBtn,
          el("span", "chapter-end-label", nextCh.title),
          nextChBtn,
        );
        footerEl.append(navRow);
      }
    }

    function appendNextChapter(scrollIntoView) {
      if (
        appendingChapter ||
        chMode !== "seamless" ||
        !isScrollLayout ||
        lastLoadedChapter + 1 >= b.chapters.length
      )
        return false;
      appendingChapter = true;
      lastLoadedChapter++;
      const appended = renderChapterSection(lastLoadedChapter, true);
      refreshChapterFooter();
      // Keep DOM memory bounded on long continuous reading sessions without scroll jump.
      while (loadedChapters.length > 5) {
        const oldest = loadedChapters[0];
        if (
          oldest &&
          oldest.el.offsetTop + oldest.el.offsetHeight < r.scrollTop - 200
        ) {
          const dropHeight = oldest.el.offsetHeight + 44;
          oldest.el.remove();
          loadedChapters.shift();
          r.scrollTop = Math.max(0, r.scrollTop - dropHeight);
        } else {
          break;
        }
      }
      if (scrollIntoView && appended) {
        appended.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      appendingChapter = false;
      return true;
    }

    renderChapterSection(b.position.chapter, false);
    r.append(footerEl);
    refreshChapterFooter();
    $("main").append(r);

    function syncActiveChapterFromScroll() {
      if (!r.isConnected) return;
      const probeY = r.scrollTop + Math.min(120, r.clientHeight * 0.25);
      let active = loadedChapters[0];
      for (const item of loadedChapters) {
        if (item.el.offsetTop <= probeY) active = item;
      }
      if (active) {
        const prevCh = b.position.chapter;
        b.position.chapter = active.index;
        const secScroll = Math.max(0, r.scrollTop - active.el.offsetTop);
        b.position.scroll = Math.round(secScroll);
        b.position.fraction = Math.max(
          0,
          Math.min(
            1,
            secScroll / Math.max(1, active.el.offsetHeight - r.clientHeight),
          ),
        );
        const visible = Array.from(
          active.el.querySelectorAll(".sentence"),
        ).find(
          (n) =>
            n.getBoundingClientRect().bottom >
            r.getBoundingClientRect().top + 20,
        );
        if (visible && !speech.playing)
          currentSentence = Number(visible.dataset.index);
        if (prevCh !== active.index && chMode !== "seamless") {
          refreshChapterFooter();
        }
      } else {
        b.position.scroll = r.scrollTop;
        b.position.fraction =
          r.scrollTop / Math.max(1, r.scrollHeight - r.clientHeight);
      }
      remember();
      updateProgress();
    }

    r.addEventListener("scroll", () => {
      if (
        chMode === "seamless" &&
        isScrollLayout &&
        r.scrollTop > 0 &&
        r.scrollTop + r.clientHeight >= r.scrollHeight - 280
      ) {
        appendNextChapter(false);
      }
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(syncActiveChapterFromScroll, 120);
    });

    // Short-chapter seamless swipe-up & Pull-to-next-chapter gesture
    if (isScrollLayout && (chMode === "seamless" || chMode === "pull")) {
      let edgeStartY = 0,
        edgeAtBottom = false,
        edgePullDy = 0,
        wheelCarry = 0,
        wheelTimer = null;
      r.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length !== 1) return;
          edgeStartY = e.touches[0].clientY;
          edgeAtBottom =
            r.scrollTop + r.clientHeight >= r.scrollHeight - 12;
          edgePullDy = 0;
        },
        { passive: true },
      );
      r.addEventListener(
        "touchmove",
        (e) => {
          if (!edgeAtBottom || e.touches.length !== 1) return;
          const dy = edgeStartY - e.touches[0].clientY;
          if (dy <= 0) {
            edgePullDy = 0;
            footerEl.style.transform = "";
            const hint = $("pullNextHint");
            if (hint) {
              hint.classList.remove("ready");
              hint.textContent = "↑ 上拉进入下一章";
            }
            return;
          }
          edgePullDy = dy;
          if (chMode === "pull" && b.position.chapter + 1 < b.chapters.length) {
            footerEl.style.transform =
              "translateY(" + -Math.min(24, Math.round(dy * 0.28)) + "px)";
            const hint = $("pullNextHint");
            if (hint) {
              const ready = dy >= 64;
              hint.classList.toggle("ready", ready);
              hint.textContent = ready
                ? "松手进入下一章"
                : "↑ 继续上拉进入下一章";
            }
          }
        },
        { passive: true },
      );
      r.addEventListener(
        "touchend",
        () => {
          footerEl.style.transform = "";
          const hint = $("pullNextHint");
          if (hint) {
            hint.classList.remove("ready");
            hint.textContent = "↑ 上拉进入下一章";
          }
          if (!edgeAtBottom) return;
          if (chMode === "seamless" && edgePullDy > 36) {
            appendNextChapter(false);
          } else if (
            chMode === "pull" &&
            edgePullDy >= 64 &&
            b.position.chapter + 1 < b.chapters.length
          ) {
            changeChapter(b.position.chapter + 1, "next");
          }
          edgeAtBottom = false;
          edgePullDy = 0;
        },
        { passive: true },
      );
      r.addEventListener(
        "wheel",
        (e) => {
          if (e.deltaY <= 0) return;
          const atBottom =
            r.scrollTop + r.clientHeight >= r.scrollHeight - 16;
          if (!atBottom) return;
          if (chMode === "seamless") {
            appendNextChapter(false);
          } else if (
            chMode === "pull" &&
            b.position.chapter + 1 < b.chapters.length
          ) {
            wheelCarry += e.deltaY;
            clearTimeout(wheelTimer);
            wheelTimer = setTimeout(() => {
              wheelCarry = 0;
            }, 450);
            if (wheelCarry >= 120) {
              wheelCarry = 0;
              changeChapter(b.position.chapter + 1, "next");
            }
          }
        },
        { passive: true },
      );
    }
    ["pointerdown", "wheel", "keydown"].forEach((t) =>
      r.addEventListener(t, interaction, { passive: true }),
    );
    let tapStartX = 0,
      tapStartY = 0,
      tapMoved = false;
    r.addEventListener(
      "pointerdown",
      (e) => {
        tapStartX = e.clientX;
        tapStartY = e.clientY;
        tapMoved = false;
      },
      { passive: true },
    );
    r.addEventListener(
      "pointermove",
      (e) => {
        if (
          Math.abs(e.clientX - tapStartX) > 10 ||
          Math.abs(e.clientY - tapStartY) > 10
        )
          tapMoved = true;
      },
      { passive: true },
    );
    r.addEventListener("click", (e) => {
      if (justClosedSheet || tapMoved || longFired) return;
      if (!$("overlay").hidden) return;
      if (
        window.getSelection &&
        window.getSelection().toString().trim().length > 0
      )
        return;
      if (e.target.closest("button, a, input, select, textarea")) return;
      const hitWord = e.target.closest("[data-word]");
      if (hitWord && !(mode === "read" && S.settings.readLookup === false))
        return;
      const rect = r.getBoundingClientRect();
      const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (relY >= 0.14 && relY <= 0.86 && relX >= 0.12 && relX <= 0.88) {
        setReaderChrome(!chromeVisible);
      } else if (chromeVisible) {
        setReaderChrome(false);
      }
    });
    if (S.settings.layout === "page" && mode !== "listen") {
      r.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          if (Math.abs(e.deltaY) > 5) turnPage(e.deltaY > 0 ? 1 : -1);
        },
        { passive: false },
      );
      let tx = 0,
        ty = 0;
      r.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length === 1) {
            tx = e.touches[0].clientX;
            ty = e.touches[0].clientY;
          }
        },
        { passive: true },
      );
      r.addEventListener(
        "touchmove",
        (e) => {
          if (e.touches.length === 1) e.preventDefault();
        },
        { passive: false },
      );
      r.addEventListener(
        "touchend",
        (e) => {
          if (!e.changedTouches.length) return;
          const dx = tx - e.changedTouches[0].clientX,
            dy = ty - e.changedTouches[0].clientY;
          if (Math.max(Math.abs(dx), Math.abs(dy)) > 45) {
            longFired = true;
            turnPage((Math.abs(dx) > Math.abs(dy) ? dx : dy) > 0 ? 1 : -1);
          }
        },
        { passive: true },
      );
    }
    const bottom = el("div", "reader-bottom");
    const bar = el("div", "dock-progress"),
      fill = el("i");
    fill.id = "readProgress";
    bar.append(fill);
    bottom.append(bar);
    const row = el("div", "dock-row");
    const prevBtn = button("‹", () => turnPage(-1), "dock-btn");
    prevBtn.setAttribute("aria-label", "上一页");
    const tocBtn = button("目录", toc, "dock-btn");
    add(row, prevBtn, tocBtn);
    const middle = el("div", "dock-center");
    const info = el("small");
    info.id = "progressText";
    middle.append(info);
    if (mode === "listen") {
      const listenBtn = button(
        S.settings.listenMode === "alternating" ? "英 / 中交替 ▾" : "全英文 ▾",
        listenSettings,
        "listen-label",
      );
      middle.append(listenBtn);
    }
    row.append(middle);
    if (mode === "listen") {
      const play = button("▶ 播放", toggleListen, "dock-btn dock-primary");
      play.id = "playButton";
      const aaBtn = button("Aa", appearance, "dock-btn");
      aaBtn.setAttribute("aria-label", "排版与纸色");
      add(row, play, aaBtn);
    } else {
      const aaBtn = button("Aa 排版", appearance, "dock-btn dock-primary");
      row.append(aaBtn);
    }
    const nextBtn = button("›", () => turnPage(1), "dock-btn");
    nextBtn.setAttribute("aria-label", "下一页");
    row.append(nextBtn);
    bottom.append(row);
    $("main").append(bottom);
    requestAnimationFrame(() => {
      r.scrollTop = b.position.scroll || 0;
      updateProgress();
      highlight(false);
    });
    style();
    if (window.LumaI18n) {
      window.LumaI18n.setLang(S.settings.uiLang || "auto");
    }
  }
  const segmenterCache = new Map();
  function wordSegmenter(lang) {
    if (typeof Intl === "undefined" || typeof Intl.Segmenter !== "function")
      return null;
    const key = lang || "ja";
    if (!segmenterCache.has(key)) {
      try {
        segmenterCache.set(key, new Intl.Segmenter(key, { granularity: "word" }));
      } catch (_) {
        segmenterCache.set(key, null);
      }
    }
    return segmenterCache.get(key);
  }
  function tokenize(parent, text) {
    const highlightsEnabled =
      mode === "read"
        ? S.settings.highlightRead !== false
        : mode === "learn"
          ? S.settings.highlightLearn !== false
          : S.settings.highlightListen !== false;
    const marks = highlightsEnabled ? C.matches(text, S.lists, S.settings) : [];
    const noSpaceScript =
      /[\u3040-\u30FF\u31F0-\u31FF\u4E00-\u9FFF\u3400-\u4DBF\u0E00-\u0EFF\u1000-\u109F\u1780-\u17FF]/;
    const preferredLang = S.settings.sourceLang || "auto";
    let pos = 0;
    function words(str) {
      if (!str) return;
      if (noSpaceScript.test(str)) {
        let segLang =
          preferredLang === "zh-CN" || preferredLang === "zh-TW"
            ? preferredLang
            : "ja";
        if (/[\u0E00-\u0E7F]/.test(str)) segLang = "th";
        else if (/[\u0E80-\u0EFF]/.test(str)) segLang = "lo";
        else if (/[\u1000-\u109F]/.test(str)) segLang = "my";
        else if (/[\u1780-\u17FF]/.test(str)) segLang = "km";
        const seg = wordSegmenter(segLang);
        if (seg) {
          for (const part of seg.segment(str)) {
            if (part.isWordLike && part.segment.trim()) {
              const w = el("span", "word", part.segment);
              w.dataset.word = part.segment;
              parent.append(w);
            } else {
              parent.append(document.createTextNode(part.segment));
            }
          }
          return;
        }
      }
      const re =
        /[\u30A0-\u30FF]+|[\u4E00-\u9FFF\u3400-\u4DBF]+|[\u3040-\u309F]+|[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu;
      let last = 0,
        m;
      while ((m = re.exec(str))) {
        if (m.index > last)
          parent.append(document.createTextNode(str.slice(last, m.index)));
        const w = el("span", "word", m[0]);
        w.dataset.word = m[0];
        parent.append(w);
        last = m.index + m[0].length;
      }
      if (last < str.length)
        parent.append(document.createTextNode(str.slice(last)));
    }
    for (const m of marks) {
      if (m.start > pos) words(text.slice(pos, m.start), pos);
      const markStyle = (m.entry && m.entry.style) || m.list.style || "text";
      const markColor = (m.entry && m.entry.color) || m.list.color || "#87915D";
      const n = el(
        "span",
        "word wordmark mark-" + markStyle,
        text.slice(m.start, m.end),
      );
      n.style.setProperty(
        "--mark",
        /^#[0-9a-f]{6}$/i.test(markColor) ? markColor : "#87915D",
      );
      n.dataset.word = text.slice(m.start, m.end);
      n.dataset.list = m.list.id;
      n.title = m.list.name;
      parent.append(n);
      pos = m.end;
    }
    if (pos < text.length) words(text.slice(pos), pos);
  }
  function bindSentence(n, index, text, chapterIdx) {
    let startX = 0,
      startY = 0;
    function syncChapter() {
      const b = book();
      if (b && typeof chapterIdx === "number") b.position.chapter = chapterIdx;
      currentSentence = index;
    }
    // Long-press anywhere in a sentence opens its action menu; tap a word to look it up.
    n.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      longFired = false;
      startX = e.clientX;
      startY = e.clientY;
      clearTimeout(longTimer);
      longTimer = setTimeout(() => {
        longFired = true;
        syncChapter();
        sentenceActions(text);
      }, 550);
    });
    n.addEventListener("pointermove", (e) => {
      if (
        Math.abs(e.clientX - startX) > 10 ||
        Math.abs(e.clientY - startY) > 10
      )
        clearTimeout(longTimer);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) =>
      n.addEventListener(t, () => clearTimeout(longTimer)),
    );
    n.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (!longFired) {
        syncChapter();
        sentenceActions(text);
        longFired = true;
      }
    });
    n.addEventListener("click", (e) => {
      if (longFired) {
        longFired = false;
        return;
      }
      const w = e.target.closest("[data-word]");
      syncChapter();
      if (w) {
        if (mode === "read" && S.settings.readLookup === false) return;
        lookup(w.dataset.word, text, w);
      } else if (mode === "listen") {
        stopSpeech();
        highlight(false);
      }
    });
  }
  function updateProgress() {
    const b = book();
    if (!b) return;
    const p = $("progressText"),
      f = $("readProgress");
    if (p)
      p.textContent =
        b.position.chapter +
        1 +
        " / " +
        b.chapters.length +
        " 章 · " +
        progress(b) +
        "%";
    if (f) f.style.width = progress(b) + "%";
  }
  function pruneChapterMemory() {
    queuedPairs.clear();
    pairQueue.length = 0;
    pairTranslationsActive = 0;
    memTransCache.clear();
    const keys = Object.keys(S.translationCache);
    if (keys.length > 200) {
      for (let i = 0; i < keys.length - 100; i++)
        delete S.translationCache[keys[i]];
    }
    if (A && typeof A.cleanMemory === "function") A.cleanMemory();
  }
  function changeChapter(index, direction) {
    const b = book();
    if (index < 0 || index >= b.chapters.length) {
      toast(index < 0 ? "已经是开篇" : "已到全书末尾");
      return false;
    }
    pendingChapterSlide =
      direction || (index > b.position.chapter ? "next" : "prev");
    pause();
    b.position = { chapter: index, scroll: 0, sentence: 0, fraction: 0 };
    currentSentence = 0;
    translationVisible.clear();
    pruneChapterMemory();
    save();
    render();
    return true;
  }
  function turnPage(dir, automatic = false) {
    if (!automatic) pause();
    const r = $("reading");
    if (!r) return false;
    if (dir > 0 && r.scrollTop + r.clientHeight >= r.scrollHeight - 8)
      return changeChapter(book().position.chapter + 1);
    if (dir < 0 && r.scrollTop < 8)
      return changeChapter(book().position.chapter - 1);
    r.scrollBy({ top: dir * r.clientHeight * 0.86, behavior: "smooth" });
    return true;
  }
  function toggleAuto() {
    if (autoTimer) {
      pauseAuto();
      return;
    }
    stopSpeech();
    if (!$("reading")) return;
    const seconds = Math.max(5, Number(S.settings.autoSeconds) || 20);
    autoTimer = setInterval(() => {
      const r = $("reading");
      if (!r) return pauseAuto();
      if (r.scrollTop + r.clientHeight >= r.scrollHeight - 8) {
        const idx = book().position.chapter + 1;
        if (idx >= book().chapters.length) {
          pauseAuto();
          toast("本书已读完");
        } else {
          changeChapter(idx);
          toggleAuto();
        }
      } else turnPage(1, true);
    }, seconds * 1000);
    const ab = $("autoButton");
    if (ab) {
      ab.classList.add("active");
      const labelNode = ab.querySelector("span:last-child");
      if (labelNode) labelNode.textContent = "暂停 · " + seconds + "s";
      else ab.textContent = "暂停 · " + seconds + "s";
    }
    toast("自动翻页已开启；触摸正文或打开工具会暂停");
  }
  function toc() {
    const n = showSheet("章节目录"),
      b = book();
    b.chapters.forEach((c, i) => {
      const row = button(
        (i + 1).toString().padStart(2, "0") + "  " + c.title,
        () => {
          closeSheet();
          changeChapter(i);
        },
        "setting-row",
      );
      row.style.width = "100%";
      row.style.textAlign = "left";
      if (i === b.position.chapter) row.style.color = "var(--accent)";
      n.append(row);
    });
  }
  function search() {
    const n = showSheet("在书中寻找"),
      q = input("");
    q.placeholder = "输入单词或句子";
    const result = el("div", "search-results");
    add(n, label("原文全文搜索", q), result);
    let timer;
    q.oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        result.replaceChildren();
        const query = q.value.trim().toLowerCase();
        if (query.length < 2) {
          result.append(el("p", "muted", "至少输入 2 个字符"));
          return;
        }
        let total = 0;
        book().chapters.forEach((c, ci) => {
          C.paragraphs(c.text)
            .flatMap(C.sentences)
            .forEach((s, si) => {
              if (s.toLowerCase().includes(query) && total < 100) {
                total++;
                const b = button(
                  "",
                  () => jump({ chapter: ci, sentence: si, scroll: 0 }),
                  "",
                );
                add(b, el("small", "", c.title), el("span", "", s));
                result.append(b);
              }
            });
        });
        result.prepend(
          el("p", "muted", "找到 " + total + " 条（最多显示 100 条）"),
        );
      }, 200);
    };
    q.focus();
  }
  function jump(loc) {
    openBook(S.currentBookId, loc);
    requestAnimationFrame(() => highlight(true));
  }
  function highlight(scroll) {
    const r = $("reading");
    if (!r) return;
    r.querySelectorAll(".sentence.current").forEach((n) =>
      n.classList.remove("current"),
    );
    const n = findCurrentSentenceEl();
    if (n) {
      if (mode === "listen") n.classList.add("current");
      if (scroll) n.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    book().position.sentence = currentSentence;
    save();
  }
  function addBookmark() {
    const loc = position();
    if (
      !S.bookmarks.some(
        (x) =>
          x.bookId === loc.bookId &&
          x.chapter === loc.chapter &&
          x.sentence === loc.sentence,
      )
    ) {
      S.bookmarks.unshift(
        Object.assign(
          {
            id: uid(),
            text: allSentences()[currentSentence] || chapter().title,
            createdAt: Date.now(),
          },
          loc,
        ),
      );
      save();
      toast("已添加书签");
    } else toast("这里已有书签");
  }
  function uid() {
    return (
      Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8)
    );
  }
  function context(text) {
    return JSON.stringify(
      Object.assign(position(), {
        sentence: text || allSentences()[currentSentence] || "",
        chapterText: chapter() ? chapter().text.slice(0, 1500) : "",
        translationStyle: S.settings.translationStyle || "faithful",
        translationCustomStyle: String(
          S.settings.translationCustomStyle || "",
        ).slice(0, 400),
        sourceLang: S.settings.sourceLang || "auto",
        targetLang: S.settings.targetLang || "zh-CN",
      }),
    );
  }
  function configured() {
    return !!(
      S.settings.ai.baseURL &&
      S.settings.ai.model &&
      S.settings.ai.key
    );
  }
  function ask(kind, text, ctx, cb) {
    const contextPayload =
      typeof ctx === "string" ? ctx : JSON.stringify(ctx || {});
    const local =
      (kind === "translate" && S.settings.translationProvider !== "cloud") ||
      (kind === "lookup" && S.settings.wordAIProvider === "local");
    if (kind === "lookup" && S.settings.wordAIProvider === "off") {
      cb(null, "语境AI已关闭，可在设置中开启");
      return null;
    }
    if (
      local &&
      (!A ||
        typeof A[kind === "lookup" ? "localLookup" : "localTranslate"] !==
          "function")
    ) {
      cb(null, "请更新支持本机模型的安卓版本，并到设置下载或导入模型。");
      return;
    }
    if (!local && !configured()) {
      cb(
        null,
        "尚未配置 AI。请在设置中填写服务地址、模型与 API Key；不会生成虚构译文。",
      );
      return;
    }
    if (!A) {
      cb(null, "AI 请求仅在 Android 应用中可用");
      return;
    }
    if (!local) save(true);
    const id = "ui-" + ++requestSeq + "-" + Date.now();
    const timer = setTimeout(
      () => {
        if (pending.has(id)) {
          pending.delete(id);
          if (A && A.cancelRequest) A.cancelRequest(id);
          cb(
            null,
            local
              ? "本机翻译超时，已请求取消；请缩短段落或选择更小模型，不会自动转交云端。"
              : "请求超时，已取消本机请求；服务端可能已产生用量，请检查网络和配置后重试",
          );
        }
      },
      kind === "lookup" ? 90000 : local ? 300000 : 60000,
    );
    pending.set(id, { cb, timer, kind, local });
    try {
      if (local)
        A[kind === "lookup" ? "localLookup" : "localTranslate"](
          id,
          text,
          contextPayload,
        );
      else A[kind](id, text, contextPayload);
    } catch (e) {
      clearTimeout(timer);
      pending.delete(id);
      cb(null, e.message);
    }
    return id;
  }
  function cancelPendingTranslations(message, localOnly) {
    if (!localOnly) {
      queuedPairs.clear();
      pairQueue.length = 0;
      pairTranslationsActive = 0;
    }
    for (const [id, p] of pending)
      if (["translate", "lookup"].includes(p.kind) && (!localOnly || p.local)) {
        clearTimeout(p.timer);
        pending.delete(id);
        if (A && typeof A.cancelRequest === "function") A.cancelRequest(id);
        p.cb(null, message);
      }
  }
  const memTransCache = new Map();
  function getCachedTranslation(key) {
    if (memTransCache.has(key)) return memTransCache.get(key);
    if (A && typeof A.getCachedTranslation === "function") {
      const diskVal = A.getCachedTranslation(key);
      if (diskVal) {
        memTransCache.set(key, diskVal);
        return diskVal;
      }
    }
    return S.translationCache ? S.translationCache[key] || "" : "";
  }
  function translationCacheKey(text) {
    const src = S.settings.sourceLang || "auto";
    const tgt = S.settings.targetLang || "zh-CN";
    const langSuffix =
      src === "auto" && tgt === "zh-CN" ? "" : "|" + src + ">" + tgt;
    return (
      "t:" +
      text +
      "|" +
      (S.settings.translationProvider || "local") +
      "|" +
      (S.settings.translationStyle || "faithful") +
      "|" +
      String(S.settings.translationCustomStyle || "").slice(0, 400) +
      langSuffix
    );
  }
  function translation(text, cb, bypassCache) {
    const key = translationCacheKey(text);
    if (!bypassCache) {
      const cached = getCachedTranslation(key);
      if (cached) {
        cb(cached, null);
        return;
      }
    }
    if (bypassCache) {
      memTransCache.delete(key);
      if (A && typeof A.removeCachedTranslation === "function") {
        A.removeCachedTranslation(key);
      }
      if (S.translationCache) delete S.translationCache[key];
    }
    ask("translate", text, context(text), (value, error) => {
      if (!error && value) {
        const str = String(value);
        memTransCache.set(key, str);
        if (memTransCache.size > 100) {
          const firstKey = memTransCache.keys().next().value;
          memTransCache.delete(firstKey);
        }
        if (A && typeof A.setCachedTranslation === "function") {
          A.setCachedTranslation(key, str);
        } else {
          S.translationCache[key] = str;
          save();
        }
      }
      cb(value, error);
    });
  }
  function translationStyleControls(parent) {
    const styles = [
      ["faithful", "忠实自然 · 默认"],
      ["concise", "简洁"],
      ["literary", "较有文采 · 不增删内容"],
      ["literal", "偏直译"],
    ];
    parent.append(
      label(
        "翻译风格",
        select(styles, S.settings.translationStyle || "faithful", (value) => {
          S.settings.translationStyle = value;
          save();
        }),
      ),
    );
    const custom = input(S.settings.translationCustomStyle || "");
    custom.maxLength = 400;
    custom.placeholder =
      "可选：短句说明偏好，例如更正式；不得要求添加原文没有的事实";
    custom.onchange = () => {
      S.settings.translationCustomStyle = custom.value.slice(0, 400);
      save();
    };
    parent.append(
      label("补充风格偏好（最多400字）", custom),
      el(
        "small",
        "muted",
        "风格仅调整措辞；应用要求模型保留事实、否定、时态与语气，不保证小模型始终遵循。",
      ),
    );
  }
  function updateLocalModelDemand() {
    if (A && typeof A.setLocalModelEnabled === "function")
      A.setLocalModelEnabled(
        S.settings.translationProvider === "local" ||
          S.settings.wordAIProvider === "local",
      );
  }
  function mountWordAI(parent) {
    const box = el("section", "card word-ai-settings");
    box.append(
      el("h3", "", "上下文单词解释"),
      el(
        "p",
        "muted card-intro",
        "离线词库释义优先；语境解释模型可单独选择，不会覆盖原词典。",
      ),
    );
    const selectProvider = select(
      [
        ["local", "本机模型 · 不联网"],
        ["cloud", "我明确选择的联网模型"],
        ["off", "关闭语境 AI，只看离线词库"],
      ],
      S.settings.wordAIProvider || "local",
      (v) => {
        cancelPendingTranslations("语境AI来源已切换。", false);
        S.settings.wordAIProvider = v;
        save(true);
        updateLocalModelDemand();
      },
    );
    box.append(label("单词语境AI来源", selectProvider));
    toggleRow(
      box,
      "离线释义后自动补语境",
      "仅当对应模型已就绪；联网源自动补充仅在你选择联网且配置后运行。",
      S.settings.wordAIAuto !== false,
      (v) => {
        S.settings.wordAIAuto = v;
        save();
      },
    );
    detailsBlock(
      box,
      "说明与更多",
      el(
        "p",
        "muted",
        "词语在当前句中的意思和搭配由你选择的模型另行生成，明确标注为参考，不会覆盖原词典。选择联网后查询会发送该单词及所在句，可能产生费用；本机失败绝不自动转云端。",
      ),
    );
    parent.append(box);
    updateLocalModelDemand();
  }
  function translationStyleCard() {
    const box = el("section", "card translation-style-settings");
    box.append(
      el("h3", "", "整句翻译风格"),
      el(
        "p",
        "muted card-intro",
        "仅针对整句与段落翻译生效；调整译文措辞风格偏好。",
      ),
    );
    translationStyleControls(box);
    return box;
  }
  function requestPairTranslation(pair) {
    if (
      !pair ||
      !pair.isConnected ||
      pair.querySelector(".translation") ||
      queuedPairs.has(pair)
    )
      return;
    queuedPairs.add(pair);
    pairQueue.push(pair);
    drainPairQueue();
  }
  function drainPairQueue() {
    while (pairTranslationsActive < 3 && pairQueue.length) {
      const pair = pairQueue.shift();
      if (!pair.isConnected) {
        queuedPairs.delete(pair);
        continue;
      }
      const source = pair.querySelector(".sentence"),
        text = source && source.dataset.text;
      if (!text || pair.querySelector(".translation")) {
        queuedPairs.delete(pair);
        continue;
      }
      const out = el("span", "translation"),
        valueNode = el("span", "translation-value", "正在翻译…"),
        actions = el("span", "translation-actions");
      out.append(valueNode, actions);
      pair.append(out);
      actions.append(
        button(
          "重译",
          () => {
            const k = translationCacheKey(text);
            memTransCache.delete(k);
            if (A && typeof A.removeCachedTranslation === "function") {
              A.removeCachedTranslation(k);
            }
            delete S.translationCache[k];
            queuedPairs.delete(pair);
            out.remove();
            requestPairTranslation(pair);
          },
          "pill",
        ),
        button(
          "编辑",
          () => {
            const sheet = showSheet("校订本句译文"),
              area = el("textarea");
            area.value =
              getCachedTranslation(translationCacheKey(text)) ||
              valueNode.textContent;
            add(
              sheet,
              el("div", "quote", text),
              label("本机译文", area),
              button(
                "保存校订",
                () => {
                  if (!area.value.trim()) return toast("译文不能为空");
                  const revised = area.value.trim();
                  const k = translationCacheKey(text);
                  memTransCache.set(k, revised);
                  if (A && typeof A.setCachedTranslation === "function") {
                    A.setCachedTranslation(k, revised);
                  } else {
                    S.translationCache[k] = revised;
                    save();
                  }
                  valueNode.textContent = revised;
                  closeSheet();
                },
                "primary",
              ),
            );
          },
          "pill",
        ),
      );
      pairTranslationsActive++;
      translation(text, (value, error) => {
        if (valueNode.isConnected)
          valueNode.textContent = error || value || "未返回译文";
        queuedPairs.delete(pair);
        pairTranslationsActive = Math.max(0, pairTranslationsActive - 1);
        drainPairQueue();
      });
    }
  }
  function translatePairs(pairs) {
    pauseAuto();
    for (const pair of pairs) requestPairTranslation(pair);
  }
  function learningPreferences() {
    const n = showSheet("双语学习设置");
    translationStyleControls(n);
    n.append(
      label(
        "译文显示",
        select(
          [
            ["click", "按需逐句翻译 · 默认"],
            ["auto", "自动逐句翻译"],
            ["cached", "只显示已有逐句缓存"],
          ],
          S.settings.translationMode || "click",
          (value) => {
            S.settings.translationMode = value;
            save();
          },
        ),
      ),
    );
    n.append(
      el(
        "p",
        "notice",
        "双语模式保持一句原文对应一句译文。自动模式将句子发给你明确选择的本机或联网模型；联网服务可能产生费用，翻译会缓存到本机。",
      ),
    );
    n.append(
      button(
        "应用",
        () => {
          remember();
          closeSheet();
          render();
        },
        "primary",
      ),
    );
  }
  function toggleTranslation(para, text, index) {
    pauseAuto();
    const existing = para.querySelector(".translation");
    if (existing) {
      existing.remove();
      para.querySelector(".translate-toggle").textContent = "显示段落译文";
      return;
    }
    const n = el("span", "translation"),
      output = el("span", "", "正在请求译文…"),
      actions = el("span", "translation-actions");
    n.append(output, actions);
    para.append(n);
    para.querySelector(".translate-toggle").textContent = "隐藏段落译文";
    const load = () => {
      output.textContent = "正在请求译文…";
      translation(text, (value, error) => {
        if (n.isConnected) output.textContent = error || value || "未返回译文";
      });
    };
    actions.append(
      button(
        "重译",
        () => {
          const k = translationCacheKey(text);
          memTransCache.delete(k);
          if (A && typeof A.removeCachedTranslation === "function") {
            A.removeCachedTranslation(k);
          }
          delete S.translationCache[k];
          load();
        },
        "pill",
      ),
      button(
        "编辑",
        () => {
          const sheet = showSheet("校订译文"),
            area = el("textarea");
          area.value = getCachedTranslation(translationCacheKey(text)) || "";
          add(
            sheet,
            el("div", "quote", text),
            label("本机译文", area),
            button(
              "保存校订",
              () => {
                if (!area.value.trim()) return toast("译文不能为空");
                const revised = area.value.trim();
                const k = translationCacheKey(text);
                memTransCache.set(k, revised);
                if (A && typeof A.setCachedTranslation === "function") {
                  A.setCachedTranslation(k, revised);
                } else {
                  S.translationCache[k] = revised;
                  save();
                }
                output.textContent = revised;
                closeSheet();
              },
              "primary",
            ),
          );
        },
        "pill",
      ),
    );
    load();
  }
  function getOrCreateVocabList() {
    let list = S.lists.find((l) => l.name === "生词本" && l.kind === "study");
    if (!list) {
      list = {
        id: "list-vocab-" + Date.now().toString(36),
        name: "生词本",
        kind: "study",
        color: "#87915d",
        priority: 10,
        enabled: true,
        style: "underline",
        entries: [],
      };
      S.lists.unshift(list);
    }
    return list;
  }
  function findWordInVocabList(word) {
    if (!word) return null;
    const list = S.lists.find((l) => l.name === "生词本" && l.kind === "study");
    if (!list) return null;
    const w = word.toLowerCase();
    const entry = (list.entries || []).find((e) => e.word.toLowerCase() === w);
    return entry ? { list, entry } : null;
  }
  function findWordInWordlists(word) {
    if (!word) return null;
    const w = word.toLowerCase();
    for (const list of S.lists) {
      if (list.enabled === false) continue;
      const entry = (list.entries || []).find(
        (e) => e.word.toLowerCase() === w,
      );
      if (entry) return { list, entry };
    }
    return null;
  }
  function manualEntry(word) {
    const lists = S.lists
      .slice()
      .sort((a, b) => (Number(b.priority) || 0) - (Number(a.priority) || 0));
    const key = word.toLowerCase();
    for (const list of lists) {
      const entry = list.entries.find(
        (e) =>
          e.translation &&
          (e.word.toLowerCase() === key ||
            (S.settings.lemma &&
              !/\s/.test(word) &&
              C.lemma(e.word) === C.lemma(word))),
      );
      if (entry)
        return {
          word,
          translation: entry.translation,
          usage: entry.usage,
          lemma: C.lemma(word),
          source: list.name,
          sourceType: "user-wordlist",
        };
    }
    return null;
  }
  function lookup(word, text, target) {
    stopSpeech();
    const n = showAnchored(target),
      spot = position();
    const wordLang = C.detectLanguage(
      word,
      S.settings.sourceLang || "auto",
      text,
    );
    const speakLocale = C.ttsLocale(wordLang, S.settings.enAccent);
    selected = { type: "word", text: word, context: text, position: spot };
    const head = el("div", "word-popup-heading");
    head.append(
      el("strong", "", word),
      button("◖))", () => speakManual(word, speakLocale), "pill word-popup-speak"),
    );
    const meaningActions = el("div", "word-popup-inline-actions");
    const sentenceTranslation = el("div", "word-popup-translation");
    const wordMarkConfig = el("div", "word-mark-config");
    wordMarkConfig.hidden = true;

    const translateSentenceBtn = button(
      "翻译整句",
      () => {
        requestSentenceTranslation(false);
      },
      "pill",
    );

    function requestSentenceTranslation(bypassCache) {
      sentenceTranslation.replaceChildren(
        el("small", "muted", bypassCache ? "正在重新翻译…" : "正在翻译整句…"),
      );
      const gen = sheetGeneration;
      translation(
        text,
        (value, error) => {
          if (gen === sheetGeneration) {
            const row = el("div", "word-popup-trans-content");
            row.append(el("p", "", error || value || "未返回译文"));
            if (!error && value) {
              const retryBtn = button(
                "↻ 重译",
                () => requestSentenceTranslation(true),
                "pill word-popup-retry",
              );
              row.append(retryBtn);
            }
            sentenceTranslation.replaceChildren(row);
          }
        },
        bypassCache,
      );
    }

    const vocabBtn = button("＋ 生词本", () => toggleVocab(), "pill");
    const markBtn = button(
      "✎ 标记",
      () => {
        wordMarkConfig.hidden = !wordMarkConfig.hidden;
      },
      "pill",
    );

    function updateWordMarksUi() {
      const inVocab = findWordInVocabList(word);
      if (inVocab) {
        vocabBtn.textContent = "✓ 生词本";
        vocabBtn.classList.add("active");
      } else {
        vocabBtn.textContent = "＋ 生词本";
        vocabBtn.classList.remove("active");
      }
      const match = findWordInWordlists(word);
      if (match) {
        const st =
          (match.entry && match.entry.style) || match.list.style || "underline";
        const stName =
          st === "underline" ? "下划线" : st === "background" ? "底色" : "文字";
        markBtn.textContent = "✎ " + stName;
        markBtn.classList.add("active");
      } else {
        markBtn.textContent = "✎ 标记";
        markBtn.classList.remove("active");
      }
    }

    function toggleVocab() {
      const inVocab = findWordInVocabList(word);
      const list = getOrCreateVocabList();
      if (inVocab) {
        list.entries = list.entries.filter(
          (e) => e.word.toLowerCase() !== word.toLowerCase(),
        );
        C.invalidateMatches();
        save();
        render();
        toast("已从生词本移除");
      } else {
        const trans = (entry && entry.translation) || "";
        list.entries.unshift({
          word,
          translation: trans,
          usage: "",
          style: "underline",
          color: "#87915d",
        });
        C.invalidateMatches();
        save();
        render();
        toast("已加入生词本（下划线标记）");
      }
      updateWordMarksUi();
    }

    function applyWordMark(st, col) {
      const match = findWordInWordlists(word);
      const list = match ? match.list : getOrCreateVocabList();
      let item = match ? match.entry : null;
      if (!item) {
        item = {
          word,
          translation: (entry && entry.translation) || "",
          usage: "",
          style: st || "underline",
          color: col || "#87915d",
        };
        list.entries.unshift(item);
      } else {
        if (st) item.style = st;
        if (col) item.color = col;
      }
      C.invalidateMatches();
      save();
      render();
      toast("已更新单词标记");
      updateWordMarksUi();
    }

    const wStyleRow = el("div", "mark-style-row");
    wStyleRow.append(el("small", "muted", "样式："));
    [
      ["underline", "下划线"],
      ["background", "底色"],
      ["text", "文字色"],
    ].forEach(([st, stLabel]) => {
      wStyleRow.append(button(stLabel, () => applyWordMark(st, null), "pill"));
    });

    const wColorRow = el("div", "mark-color-row");
    wColorRow.append(el("small", "muted", "颜色："));
    [
      ["#87915d", "苔绿"],
      ["#d99b26", "暖黄"],
      ["#d46b88", "樱粉"],
      ["#4a89dc", "雾蓝"],
      ["#8e44ad", "雅紫"],
    ].forEach(([col, colName]) => {
      const dot = el("button", "mark-color-dot");
      dot.style.background = col;
      dot.title = colName;
      dot.onclick = () => applyWordMark(null, col);
      wColorRow.append(dot);
    });

    const wClearBtn = button(
      "清除标记",
      () => {
        const match = findWordInWordlists(word);
        if (match) {
          match.list.entries = match.list.entries.filter(
            (e) => e.word.toLowerCase() !== word.toLowerCase(),
          );
          C.invalidateMatches();
          save();
          render();
          toast("已清除标记");
          updateWordMarksUi();
        }
        wordMarkConfig.hidden = true;
      },
      "pill",
    );

    add(wordMarkConfig, wStyleRow, wColorRow, wClearBtn);
    updateWordMarksUi();

    meaningActions.append(translateSentenceBtn, vocabBtn, markBtn);
    const meanings = el("div", "word-popup-definitions");
    meanings.setAttribute("role", "region");
    meanings.setAttribute("aria-label", "单词释义");
    const status = el("small", "word-popup-status", "正在查离线词库…"),
      phrases = el("section", "word-popup-phrases"),
      ai = el("section", "word-popup-ai"),
      actions = el("div", "word-popup-actions");
    add(
      actions,
      favoriteButton(selected, "单词"),
      button("复制", () => native("clipboard", word), "pill"),
    );
    if ((S.settings.wordAIProvider || "local") !== "off")
      actions.append(button("语境AI", () => loadAI(true), "pill"));
    actions.append(
      button(
        "AI设置",
        () => {
          closeSheet();
          navigate("settings");
        },
        "pill",
      ),
    );
    add(
      n,
      head,
      meaningActions,
      wordMarkConfig,
      sentenceTranslation,
      meanings,
      status,
      phrases,
      ai,
      actions,
    );
    const gen = sheetGeneration,
      baseKey = "d:" + word.toLowerCase() + "|" + text,
      provider = S.settings.wordAIProvider || "local",
      targetLang = S.settings.targetLang || "zh-CN",
      aiKey =
        baseKey +
        "|" +
        provider +
        (targetLang === "zh-CN" ? "" : "|" + targetLang);
    let entry = manualEntry(word),
      aiStarted = false,
      phrasesAsked = false;
    function showDefinition(data) {
      if (gen !== sheetGeneration || !data) return;
      entry = data;
      meanings.replaceChildren();
      if (data.phonetic) meanings.append(el("small", "muted", data.phonetic));
      const senses = String(data.translation || "")
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!senses.length)
        meanings.append(el("p", "notice", "离线词典暂无此词释义"));
      else
        for (const sense of senses)
          meanings.append(el("div", "dictionary-meaning", sense));
      if (data.usage)
        meanings.append(el("small", "muted", "词典标签：" + data.usage));
      if (data.sourceType === "wiktionary") {
        meanings.append(
          el(
            "small",
            "muted",
            (data.dictionaryName || "中文维基词典") + " · 离线 · CC BY-SA 4.0",
          ),
        );
        meanings.append(
          button("来源与许可", dictionaryDetails, "word-popup-source"),
        );
      } else if (data.sourceType === "user-wordlist")
        meanings.append(
          el("small", "muted", "自定义词库 · " + (data.source || "")),
        );
      selected.definition = data;
      const old = favoriteRecord(selected);
      if (old) {
        old.definition = data;
        save();
      }
      if (Array.isArray(data.phrases)) showPhrases(data.phrases);
    }
    function showPhrases(rows) {
      if (gen !== sheetGeneration || !Array.isArray(rows) || !rows.length)
        return;
      phrases.replaceChildren(el("strong", "", "相关短语 · 离线词库"));
      for (const p of rows.slice(0, 6)) {
        const row = el("div", "related-phrase");
        row.append(
          el("span", "related-phrase-en", p.phrase || ""),
          el("span", "related-phrase-zh", p.translation || ""),
        );
        if (p.source) row.append(el("small", "muted", "来源：" + p.source));
        phrases.append(row);
      }
    }
    function related() {
      if (phrasesAsked || !A || typeof A.offlinePhrases !== "function") return;
      phrasesAsked = true;
      const id = "phrases-" + ++requestSeq + "-" + Date.now(),
        timer = setTimeout(() => pending.delete(id), 20000);
      pending.set(id, {
        kind: "offline-phrases",
        timer,
        cb: (raw, error) => {
          if (gen !== sheetGeneration || error || !raw) return;
          try {
            showPhrases(typeof raw === "string" ? JSON.parse(raw) : raw);
          } catch (_) {}
        },
      });
      try {
        if (typeof A.offlinePhrasesLang === "function")
          A.offlinePhrasesLang(id, word, wordLang);
        else A.offlinePhrases(id, word);
      } catch (_) {
        clearTimeout(timer);
        pending.delete(id);
      }
    }
    function showAI(data) {
      if (gen !== sheetGeneration || !data) return;
      ai.replaceChildren(
        el("strong", "", "AI语境参考 · 非词典原文"),
        el("div", "dictionary-meaning", data.translation || ""),
      );
      if (data.usage) ai.append(el("p", "", data.usage));
      if (Array.isArray(data.phrases) && data.phrases.length) {
        ai.append(el("small", "muted", "AI生成搭配参考"));
        for (const p of data.phrases.slice(0, 2))
          ai.append(
            el("p", "", (p.phrase || "") + " · " + (p.translation || "")),
          );
      }
      if (data.example)
        ai.append(
          el("small", "muted", "AI 模型例句 · 不保证来自原文"),
          el("p", "", data.example),
        );
      if (data.exampleTranslation)
        ai.append(el("p", "muted", data.exampleTranslation));
    }
    function loadAI(manual) {
      if (aiStarted) return;
      if (manual && S.translationCache[aiKey]) delete S.translationCache[aiKey];
      if (provider === "off") {
        status.textContent = "语境AI已关闭";
        return;
      }
      if (provider === "cloud" && !configured()) {
        status.textContent = "请先配置联网服务；未发起请求";
        return;
      }
      if (!manual) {
        if (
          provider === "local" &&
          !(
            localModelState &&
            localModelState.ready &&
            localModelState.enabled &&
            !localModelState.busy
          )
        )
          return;
        if (provider === "cloud" && S.settings.wordAIAuto !== true) return;
      }
      aiStarted = true;
      status.textContent =
        provider === "local"
          ? "离线词义已显示；本机模型正在补充语境…"
          : "离线词义已显示；正在请求你选定的联网服务…";
      const cached = S.translationCache[aiKey];
      if (cached) {
        try {
          showAI(JSON.parse(cached));
          status.textContent = "离线词义 + 已缓存语境参考";
          aiStarted = false;
          return;
        } catch (_) {}
      }
      activeWordRequest = ask(
        "lookup",
        word,
        {
          sentence: text,
          sourceLang: wordLang,
          targetLang: S.settings.targetLang || "zh-CN",
        },
        (raw, error) => {
          activeWordRequest = null;
          aiStarted = false;
          if (gen !== sheetGeneration) return;
          if (error) {
            status.textContent = error;
            return;
          }
          let d = raw;
          try {
            if (typeof d === "string") d = JSON.parse(d);
          } catch (_) {
            status.textContent = "AI响应格式无效";
            return;
          }
          if (
            !d ||
            typeof d !== "object" ||
            Array.isArray(d) ||
            typeof d.translation !== "string"
          ) {
            status.textContent = "AI未返回有效词义";
            return;
          }
          d.sourceType = "ai";
          S.translationCache[aiKey] = JSON.stringify(d);
          save();
          showAI(d);
          status.textContent =
            "语境参考 · " + (provider === "local" ? "本机" : "联网");
        },
      );
    }
    refreshWordAI = () => {
      if (S.settings.wordAIAuto !== false) loadAI(false);
    };
    if (entry) {
      showDefinition(entry);
      status.textContent =
        entry.sourceType === "user-wordlist"
          ? "自定义离线释义"
          : "离线词典释义";
      related();
      if (S.settings.wordAIAuto !== false) loadAI(false);
    }
    const id = entry
      ? null
      : offlineLookup(
          word,
          (raw, error) => {
            if (gen !== sheetGeneration) return;
            let d = null;
            try {
              if (!error && raw)
                d = typeof raw === "string" ? JSON.parse(raw) : raw;
            } catch (_) {
              error = "离线词库响应格式无效";
            }
            if (d && typeof d === "object" && !Array.isArray(d) && d.missingPack) {
              const pack = d.missingPack;
              const mb = Math.max(
                1,
                Math.round(Number(pack.compressedBytes || 0) / 1e6),
              );
              status.textContent = "未安装" + (pack.name || "对应语种离线词典");
              const cta = el("div", "dict-missing-cta");
              cta.append(
                el(
                  "p",
                  "",
                  "尚未下载「" +
                    pack.name +
                    "」（约 " +
                    mb +
                    " MB，" +
                    Number(pack.entryCount || 0).toLocaleString() +
                    " 词条），下载后即可永久离线查词。",
                ),
              );
              const ctaRow = el("div", "row wrap");
              ctaRow.append(
                button(
                  "下载" + pack.name,
                  () => {
                    if (window.LumaOfflineDictionaries)
                      window.LumaOfflineDictionaries.downloadById(pack.id);
                  },
                  "primary",
                ),
                button(
                  "管理词典",
                  () => {
                    closeSheet();
                    navigate("settings");
                  },
                  "pill",
                ),
              );
              cta.append(ctaRow);
              meanings.replaceChildren(cta);
            } else if (d && typeof d === "object" && !Array.isArray(d)) {
              showDefinition(d);
              status.textContent = "离线释义已显示";
              related();
            } else if (!entry) {
              status.textContent = error || "离线词库暂未收录";
              meanings.replaceChildren(el("p", "notice", status.textContent));
              related();
            }
            if (S.settings.wordAIAuto !== false) loadAI(false);
          },
          wordLang,
        );
    if (S.settings.autoSpeak !== false) speakManual(word, speakLocale);
    return id;
  }
  function offlineLookup(word, cb, lang) {
    if (!A || typeof A.offlineLookup !== "function") {
      cb(null, "当前环境没有可用离线词库");
      return null;
    }
    const id = "offline-" + ++requestSeq + "-" + Date.now(),
      timer = setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          cb(null, "离线查询较慢，请稍后重试");
        }
      }, 30000);
    pending.set(id, { cb, timer, kind: "offline" });
    try {
      const tgt = S.settings.targetLang || "zh-CN";
      if (typeof A.offlineLookupPair === "function")
        A.offlineLookupPair(id, word, lang || S.settings.sourceLang || "auto", tgt);
      else if (typeof A.offlineLookupLang === "function")
        A.offlineLookupLang(id, word, lang || S.settings.sourceLang || "auto");
      else A.offlineLookup(id, word);
    } catch (_) {
      clearTimeout(timer);
      pending.delete(id);
      cb(null, "离线词库查询失败");
    }
    return id;
  }
  function favoriteRecord(item) {
    const p = item.position || position();
    return S.favorites.find(
      (f) =>
        f.type === item.type &&
        f.text === item.text &&
        f.bookId === p.bookId &&
        f.favorited !== false,
    );
  }
  function sentenceMarkRecord(item) {
    const p = item.position || position();
    return S.favorites.find(
      (f) =>
        f.type === "sentence" &&
        f.text === item.text &&
        f.bookId === p.bookId &&
        f.markStyle,
    );
  }
  function setSentenceMark(item, style, color) {
    const p = item.position || position();
    let rec = S.favorites.find(
      (f) =>
        f.type === "sentence" && f.text === item.text && f.bookId === p.bookId,
    );
    if (!rec) {
      rec = Object.assign(
        {
          id: uid(),
          createdAt: Date.now(),
          type: "sentence",
          text: item.text,
          context: item.context || item.text,
          definition: null,
          translation: item.translation || "",
          mastered: false,
          favorited: false,
          markStyle: style || "underline",
          markColor: color || "#87915d",
        },
        p,
      );
      S.favorites.unshift(rec);
    } else {
      rec.markStyle = style || rec.markStyle || "underline";
      if (color) rec.markColor = color;
    }
    save();
    const span = findCurrentSentenceEl();
    if (span) {
      span.classList.remove("mark-underline", "mark-background", "mark-wavy");
      span.classList.add("sentence-marked", "mark-" + rec.markStyle);
      span.style.setProperty("--mark", rec.markColor || "#87915d");
    }
  }
  function removeSentenceMark(item) {
    const p = item.position || position();
    const rec = S.favorites.find(
      (f) =>
        f.type === "sentence" && f.text === item.text && f.bookId === p.bookId,
    );
    if (rec) {
      rec.markStyle = null;
      rec.markColor = null;
      if (rec.favorited === false) {
        S.favorites = S.favorites.filter((f) => f.id !== rec.id);
      }
      save();
      const span = findCurrentSentenceEl();
      if (span) {
        span.classList.remove(
          "sentence-marked",
          "mark-underline",
          "mark-background",
          "mark-wavy",
        );
      }
    }
  }
  function favoriteButton(item, kind) {
    const node = button(
      "",
      () => {
        const existing = favoriteRecord(item);
        if (existing) {
          existing.favorited = false;
          if (!existing.markStyle) {
            S.favorites = S.favorites.filter((f) => f.id !== existing.id);
          }
          save();
          toast("已取消收藏");
        } else favorite(item);
        update();
      },
      "",
    );
    function update() {
      const rec = favoriteRecord(item);
      const isFav = rec && rec.favorited !== false;
      node.textContent = isFav ? "♥ 取消收藏" : "♡ 收藏" + kind;
      node.setAttribute("aria-pressed", String(!!isFav));
    }
    update();
    return node;
  }
  function favorite(item) {
    const p = item.position || position();
    const existing = S.favorites.find(
      (f) =>
        f.type === item.type && f.text === item.text && f.bookId === p.bookId,
    );
    if (existing) {
      if (existing.favorited === false) {
        existing.favorited = true;
        save();
        toast(
          item.type === "word"
            ? "单词已收藏，原文语境已保留"
            : "句子已收藏，阅读位置已保留",
        );
      } else {
        toast("已在收藏中");
      }
      return;
    }
    S.favorites.unshift(
      Object.assign(
        {
          id: uid(),
          createdAt: Date.now(),
          type: item.type,
          text: item.text,
          context: item.context || item.text,
          definition: item.definition || null,
          translation:
            item.translation ||
            S.translationCache[translationCacheKey(item.text)] ||
            "",
          mastered: false,
          favorited: true,
        },
        p,
      ),
    );
    save();
    toast(
      item.type === "word"
        ? "单词已收藏，原文语境已保留"
        : "句子已收藏，阅读位置已保留",
    );
  }
  function sentenceActions(text) {
    stopSpeech();
    selected = { type: "sentence", text, context: text, position: position() };
    const target = findCurrentSentenceEl();
    const n = showAnchored(target);
    const container = el("div", "sentence-translate-popup");
    const head = el("div", "sentence-popup-head");
    head.append(el("strong", "", "整句翻译"));

    // Muted low-brightness toolbar separating actions from translation
    const toolbar = el("div", "sentence-popup-toolbar");

    // 1. 收藏句子
    const favBtn = favoriteButton(selected, "句子");

    // 2. 标记句子
    let markTimer = null,
      markLongFired = false;
    const markBtn = button(
      "✎ 标记",
      () => {
        if (markLongFired) {
          markLongFired = false;
          return;
        }
        toggleSentenceMark();
      },
      "pill",
    );
    markBtn.title = "点击切换标记，长按展开配置样式与颜色";

    markBtn.addEventListener("pointerdown", (e) => {
      markLongFired = false;
      clearTimeout(markTimer);
      markTimer = setTimeout(() => {
        markLongFired = true;
        sentenceMarkConfig.hidden = !sentenceMarkConfig.hidden;
      }, 450);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((evt) =>
      markBtn.addEventListener(evt, () => clearTimeout(markTimer)),
    );

    // 3. 朗读句子
    const speakBtn = button("朗读", () => speakManual(text, "en-US"), "pill");

    // 4. 笔记功能
    const noteBtn = button(
      "写笔记",
      () => {
        closeSheet();
        note(text);
      },
      "pill",
    );

    // 5. 复制
    const copyBtn = button("复制", () => native("clipboard", text), "pill");

    // 6. 重新生成翻译 (本地/联网模型绕过缓存重译)
    const regenBtn = button(
      "↻ 重译",
      () => requestFullTranslation(true),
      "pill",
    );

    add(toolbar, favBtn, markBtn, speakBtn, noteBtn, copyBtn, regenBtn);

    const sentenceMarkConfig = el("div", "sentence-mark-config");
    sentenceMarkConfig.hidden = true;

    function updateSentenceMarkUi() {
      const rec = sentenceMarkRecord(selected);
      if (rec && rec.markStyle) {
        const stName =
          rec.markStyle === "underline"
            ? "下划线"
            : rec.markStyle === "background"
              ? "底色"
              : "波浪线";
        markBtn.textContent = "✎ " + stName;
        markBtn.classList.add("active");
      } else {
        markBtn.textContent = "✎ 标记";
        markBtn.classList.remove("active");
      }
    }

    function toggleSentenceMark() {
      const rec = sentenceMarkRecord(selected);
      if (rec && rec.markStyle) {
        removeSentenceMark(selected);
        toast("已清除句子标记");
      } else {
        setSentenceMark(selected, "underline", "#87915d");
        toast("已添加句子下划线标记");
      }
      updateSentenceMarkUi();
    }

    function applySentenceMark(st, col) {
      setSentenceMark(selected, st, col);
      toast("已更新句子标记");
      updateSentenceMarkUi();
    }

    const sStyleRow = el("div", "mark-style-row");
    sStyleRow.append(el("small", "muted", "样式："));
    [
      ["underline", "下划线"],
      ["background", "底色"],
      ["wavy", "波浪线"],
    ].forEach(([st, stLabel]) => {
      sStyleRow.append(
        button(stLabel, () => applySentenceMark(st, null), "pill"),
      );
    });

    const sColorRow = el("div", "mark-color-row");
    sColorRow.append(el("small", "muted", "颜色："));
    [
      ["#87915d", "苔绿"],
      ["#d99b26", "暖黄"],
      ["#d46b88", "樱粉"],
      ["#4a89dc", "雾蓝"],
      ["#8e44ad", "雅紫"],
    ].forEach(([col, colName]) => {
      const dot = el("button", "mark-color-dot");
      dot.style.background = col;
      dot.title = colName;
      dot.onclick = () => applySentenceMark(null, col);
      sColorRow.append(dot);
    });

    const sClearBtn = button(
      "清除标记",
      () => {
        removeSentenceMark(selected);
        toast("已清除句子标记");
        sentenceMarkConfig.hidden = true;
        updateSentenceMarkUi();
      },
      "pill",
    );

    add(sentenceMarkConfig, sStyleRow, sColorRow, sClearBtn);
    updateSentenceMarkUi();

    const status = el("div", "sentence-popup-status", "正在请求译文…");
    const result = el("div", "sentence-popup-result");
    add(container, head, toolbar, sentenceMarkConfig, status, result);
    n.replaceChildren(container);

    function requestFullTranslation(bypassCache) {
      status.textContent = bypassCache ? "正在重新生成译文…" : "正在请求译文…";
      if (!status.isConnected) container.insertBefore(status, result);
      result.replaceChildren();
      const gen = sheetGeneration;
      translation(
        text,
        (value, error) => {
          if (gen === sheetGeneration) {
            status.remove();
            result.replaceChildren(el("p", "", error || value || "未返回译文"));
            if (!error && value) {
              selected.translation = value;
              const saved = favoriteRecord(selected);
              if (saved) {
                saved.translation = value;
                save();
              }
            }
          }
        },
        bypassCache,
      );
    }

    requestFullTranslation(false);
  }
  function note(text) {
    const loc = position(),
      n = showSheet("写笔记"),
      area = el("textarea");
    area.placeholder = "写下理解、疑问，或者被触动的原因…";
    add(
      n,
      el("div", "quote", text),
      label("阅读笔记", area),
      button(
        "保存笔记",
        () => {
          if (!area.value.trim()) {
            toast("请先写一点内容");
            return;
          }
          S.notes.unshift(
            Object.assign(
              {
                id: uid(),
                text,
                body: area.value.trim(),
                createdAt: Date.now(),
              },
              loc,
            ),
          );
          save();
          closeSheet();
          toast("笔记已保存");
        },
        "primary",
      ),
    );
    area.focus();
  }
  function speakManual(text, lang) {
    stopSpeech();
    if (!A) return toast("系统朗读需要 Android 环境");
    speech = {
      kind: "manual",
      playing: false,
      phase: "en",
      generation: speech.generation + 1,
    };
    speech.utterance = native(
      "speak",
      text,
      lang || (S.settings.enAccent === "uk" ? "en-GB" : "en-US"),
      lang && lang.startsWith("zh")
        ? Number(S.settings.zhRate) || 0.95
        : Number(S.settings.ttsRate) || 0.9,
    );
  }
  function updatePlayer() {
    const b = $("playButton");
    if (b) b.textContent = speech.playing ? "Ⅱ 暂停" : "▶ 播放";
  }
  function toggleListen() {
    if (speech.playing) {
      stopSpeech();
      return;
    }
    startListen();
  }
  function startListen() {
    pauseAuto();
    stopSpeech();
    if (!A) return toast("系统朗读需要 Android 环境");
    const sentences = allSentences();
    if (!sentences.length) return;
    currentSentence = Math.max(
      0,
      Math.min(currentSentence, sentences.length - 1),
    );
    speech = {
      kind: "listen",
      playing: true,
      phase: "en",
      generation: speech.generation + 1,
    };
    if (Number(S.settings.sleepMinutes) > 0)
      sleepTimer = setTimeout(
        () => {
          stopSpeech();
          toast("定时听读已结束");
        },
        Math.min(120, Number(S.settings.sleepMinutes)) * 60000,
      );
    speakCurrent();
  }
  function speakCurrent() {
    if (!speech.playing || speech.kind !== "listen") return;
    const sentences = allSentences();
    if (currentSentence >= sentences.length) {
      const b = book();
      if (b.position.chapter + 1 >= b.chapters.length) {
        stopSpeech();
        toast("已听完全书");
        return;
      }
      if (S.settings.stopAtChapter) {
        stopSpeech();
        toast("本章听读结束");
        return;
      }
      b.position = { chapter: b.position.chapter + 1, scroll: 0, sentence: 0 };
      currentSentence = 0;
      save();
      render();
    }
    highlight(true);
    updatePlayer();
    const text = allSentences()[currentSentence];
    if (!text) {
      stopSpeech();
      return;
    }
    speech.phase = "en";
    const sLang = C.detectLanguage(text, S.settings.sourceLang || "auto");
    speech.utterance = native(
      "speak",
      text,
      C.ttsLocale(sLang, S.settings.enAccent),
      Number(S.settings.ttsRate) || 0.9,
    );
  }
  function speechDone(utterance) {
    if (utterance && utterance !== speech.utterance) return;
    if (speech.kind === "manual") {
      speech.kind = null;
      return;
    }
    if (speech.kind !== "listen" || !speech.playing) return;
    if (speech.phase === "waiting") return;
    if (S.settings.listenMode === "alternating" && speech.phase === "en") {
      speech.phase = "waiting";
      const gen = speech.generation,
        idx = currentSentence;
      translation(allSentences()[idx], (value, error) => {
        if (
          speech.kind !== "listen" ||
          !speech.playing ||
          speech.generation !== gen ||
          idx !== currentSentence
        )
          return;
        if (error || !value) {
          stopSpeech();
          toast(error || "译文为空，已暂停听读");
          return;
        }
        speech.phase = "zh";
        const tLocale = C.ttsLocale(
          S.settings.targetLang || "zh-CN",
          S.settings.enAccent,
        );
        speech.utterance = native(
          "speak",
          value,
          tLocale,
          Number(S.settings.zhRate) || 0.95,
        );
      });
    } else {
      if (!S.settings.loopSentence) currentSentence++;
      speech.phase = "waiting";
      const generation = speech.generation;
      const next = () => {
        if (
          speech.kind === "listen" &&
          speech.playing &&
          speech.generation === generation
        ) {
          speech.phase = "en";
          speakCurrent();
        }
      };
      const delay = Math.max(
        0,
        Math.min(5000, Number(S.settings.pauseMs) || 0),
      );
      if (delay) setTimeout(next, delay);
      else next();
    }
  }
  function listenSettings() {
    const n = showSheet("听读偏好");
    n.append(
      label(
        "朗读方式",
        select(
          [
            ["english", "全英文 · 只听原文"],
            ["alternating", "英语 / 中文逐句交替"],
          ],
          S.settings.listenMode,
          (v) => {
            S.settings.listenMode = v;
            save();
          },
        ),
      ),
    );
    n.append(
      el(
        "p",
        "notice",
        "中文交替会使用已缓存的译文，或请求你配置的 AI 服务。没有译文时明确暂停，不会以原文冒充中文。",
      ),
    );
    rateControl(n);
    voiceControls(n);
    toggleRow(
      n,
      "单句循环",
      "完整播放当前句后重复；英中交替会两种语言一起循环。",
      !!S.settings.loopSentence,
      (v) => {
        S.settings.loopSentence = v;
        save();
      },
    );
    toggleRow(
      n,
      "播完本章停止",
      "不自动进入下一章。",
      !!S.settings.stopAtChapter,
      (v) => {
        S.settings.stopAtChapter = v;
        save();
      },
    );
    n.append(
      label(
        "句间停顿",
        select(
          [
            ["0", "无停顿"],
            ["500", "0.5 秒"],
            ["1000", "1 秒"],
            ["2000", "2 秒"],
          ],
          String(S.settings.pauseMs || 0),
          (v) => {
            S.settings.pauseMs = Number(v);
            save();
          },
        ),
      ),
    );
    n.append(
      label(
        "定时停止",
        select(
          [
            ["0", "不定时"],
            ["5", "5 分钟"],
            ["15", "15 分钟"],
            ["30", "30 分钟"],
            ["60", "60 分钟"],
          ],
          String(S.settings.sleepMinutes || 0),
          (v) => {
            S.settings.sleepMinutes = Number(v);
            save();
          },
        ),
      ),
    );
    n.append(
      el(
        "p",
        "notice",
        "当前版本为前台听读，切换应用或锁屏会暂停。后台音频服务将在后续版本完善。",
      ),
    );
    n.append(
      button(
        "完成",
        () => {
          closeSheet();
          render();
        },
        "primary",
      ),
    );
  }
  function rateControl(parent) {
    for (const [key, title, fallback] of [
      ["ttsRate", "英语语速", 0.9],
      ["zhRate", "中文语速", 0.95],
    ]) {
      const value = Number(S.settings[key]) || fallback,
        range = input(value, "range");
      range.min = 0.5;
      range.max = 1.8;
      range.step = 0.05;
      const row = label(title + " · " + value + "×", range);
      range.oninput = () => {
        S.settings[key] = Number(range.value);
        row.firstChild.textContent = title + " · " + range.value + "×";
        save();
      };
      parent.append(row);
    }
  }
  function voiceControls(parent) {
    if (
      window.LumaOfflineVoices &&
      typeof window.LumaOfflineVoices.mountSystemVoiceControls === "function"
    ) {
      window.LumaOfflineVoices.mountSystemVoiceControls(parent, {
        settings: S.settings,
        save,
        stopSpeech,
        preview: (lang) =>
          speakManual(
            lang === "zh"
              ? "这是一段中文音色试听。"
              : "This is a preview of the selected English voice.",
            lang === "zh" ? "zh-CN" : lang || "en-US",
          ),
      });
      return;
    }
    let voices = [];
    try {
      if (A && A.voices) voices = JSON.parse(A.voices());
    } catch (e) {}
    for (const [key, language, title] of [
      ["enVoice", "en", "系统英语声音（仅系统源）"],
      ["zhVoice", "zh", "系统中文声音（仅系统源）"],
    ]) {
      const choices = [["", "自动选择 · 优先离线"]];
      voices
        .filter((v) => String(v.lang).startsWith(language))
        .forEach((v) =>
          choices.push([v.name, v.name + (v.network ? " · 联网" : " · 离线")]),
        );
      parent.append(
        label(
          title,
          select(choices, S.settings[key] || "", (value) => {
            S.settings[key] = value;
            save();
          }),
        ),
      );
    }
    if (!voices.length)
      parent.append(
        el(
          "p",
          "muted",
          "可选声音由系统语音引擎提供；安装语音包后重新打开此页。",
        ),
      );
  }
  function themeSwatchStrip(onSelect) {
    const grid = el("div", "theme-swatches");
    const buttons = [];
    function syncActive() {
      const current = activeTheme().id;
      buttons.forEach(([id, btn]) => {
        const isCurrent = id === current;
        btn.classList.toggle("active", isCurrent);
        btn.setAttribute("aria-pressed", String(isCurrent));
      });
    }
    THEME_ORDER.forEach((id) => {
      const t = THEMES[id];
      const btn = el("button", "theme-swatch");
      btn.type = "button";
      btn.dataset.themeChoice = id;
      const chip = el("span", "swatch-chip", "Aa");
      chip.style.background = t.bg;
      chip.style.color = t.text;
      btn.append(chip, el("span", "swatch-label", t.name));
      btn.onclick = () => {
        applyTheme(id);
        syncActive();
        if (onSelect) onSelect(id);
      };
      buttons.push([id, btn]);
      grid.append(btn);
    });
    syncActive();
    return grid;
  }
  function segmentedControl(options, currentValue, onChange) {
    const wrap = el("div", "segmented");
    wrap.setAttribute("role", "group");
    const items = [];
    function pickClosest(val) {
      const exactIdx = options.findIndex(([v]) => v === val);
      if (exactIdx >= 0) return exactIdx;
      let bestIdx = 0,
        bestDiff = Infinity;
      options.forEach(([v], idx) => {
        const diff = Math.abs(Number(v) - Number(val));
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = idx;
        }
      });
      return bestIdx;
    }
    let activeIdx = pickClosest(currentValue);
    function sync() {
      items.forEach((btn, idx) => {
        const isCurrent = idx === activeIdx;
        btn.classList.toggle("active", isCurrent);
        btn.setAttribute("aria-pressed", String(isCurrent));
      });
    }
    options.forEach(([val, text], idx) => {
      const btn = el("button", "", text);
      btn.type = "button";
      btn.dataset.value = String(val);
      btn.onclick = () => {
        activeIdx = idx;
        sync();
        onChange(val);
      };
      items.push(btn);
      wrap.append(btn);
    });
    sync();
    return wrap;
  }
  function appearance() {
    const n = showSheet("排版与外观");
    appearanceControls(n);
  }
  function appearanceControls(n) {
    // 1. 纸色：4 个带选中描边的色块
    const themeSec = el("div", "sheet-section");
    const themeHead = el("div", "sheet-section-head");
    const themeValue = el("strong", "", activeTheme().name);
    add(themeHead, el("span", "", "纸色主题"), themeValue);
    add(
      themeSec,
      themeHead,
      themeSwatchStrip((id) => {
        themeValue.textContent = (THEMES[id] || THEMES.cream).name;
      }),
    );
    n.append(themeSec);

    // 2. 字号：分段控制器（Segmented Control）
    const sizeSec = el("div", "sheet-section");
    const sizeHead = el("div", "sheet-section-head");
    const sizeValue = el("strong", "", S.settings.fontSize + "px");
    add(sizeHead, el("span", "", "字号"), sizeValue);
    add(
      sizeSec,
      sizeHead,
      segmentedControl(
        [
          [17, "小"],
          [19, "标准"],
          [21, "适中"],
          [24, "大"],
          [28, "特大"],
        ],
        S.settings.fontSize,
        (v) => {
          S.settings.fontSize = Number(v);
          sizeValue.textContent = S.settings.fontSize + "px";
          style();
          save();
        },
      ),
    );
    n.append(sizeSec);

    // 3. 行距：分段控制器（Segmented Control）
    const lhSec = el("div", "sheet-section");
    const lhHead = el("div", "sheet-section-head");
    const lhValue = el("strong", "", Number(S.settings.lineHeight).toFixed(1));
    add(lhHead, el("span", "", "行距"), lhValue);
    add(
      lhSec,
      lhHead,
      segmentedControl(
        [
          [1.5, "紧凑"],
          [1.7, "适中"],
          [1.9, "舒展"],
          [2.2, "宽松"],
        ],
        S.settings.lineHeight,
        (v) => {
          S.settings.lineHeight = Number(v);
          lhValue.textContent = Number(v).toFixed(1);
          style();
          save();
        },
      ),
    );
    n.append(lhSec);

    // 3.5 换章模式：分段控制器（无缝衔接 / 上拉切章 / 手动换章）
    const chModeSec = el("div", "sheet-section");
    const chModeHead = el("div", "sheet-section-head");
    const chModeVal = el(
      "strong",
      "",
      CHAPTER_MODE_LABELS[currentChapterMode()],
    );
    add(chModeHead, el("span", "", "换章模式"), chModeVal);
    add(
      chModeSec,
      chModeHead,
      segmentedControl(
        [
          ["seamless", "无缝衔接"],
          ["pull", "上拉切章"],
          ["manual", "手动换章"],
        ],
        currentChapterMode(),
        (v) => {
          S.settings.chapterMode = v;
          chModeVal.textContent = CHAPTER_MODE_LABELS[v] || "无缝衔接";
          save();
          if (view === "reader") {
            remember();
            render();
          }
          toast("换章模式：" + (CHAPTER_MODE_LABELS[v] || v));
        },
      ),
    );
    n.append(chModeSec);

    // 3.6 多语种原版书翻译方向
    const langSec = el("div", "sheet-section");
    const langHead = el("div", "sheet-section-head");
    add(langHead, el("span", "", "原版书语言与译文"), el("strong", "", "多语种互译"));
    langSec.append(langHead, languagePairControls());
    n.append(langSec);

    // 4. 目录 / 朗读 / 自动翻页快捷入口（阅读中显示）
    if (view === "reader" && book()) {
      const quick = el("div", "sheet-quick-actions");
      const tocQuick = el("button", "sheet-quick-btn");
      tocQuick.type = "button";
      add(tocQuick, el("span", "sheet-quick-icon", "☰"), el("span", "", "目录"));
      tocQuick.onclick = () => toc();

      const listenQuick = el("button", "sheet-quick-btn");
      listenQuick.type = "button";
      if (mode === "listen" && speech.playing)
        listenQuick.classList.add("active");
      add(
        listenQuick,
        el("span", "sheet-quick-icon", speech.playing ? "Ⅱ" : "▶"),
        el("span", "", speech.playing ? "暂停朗读" : "朗读"),
      );
      listenQuick.onclick = () => {
        closeSheet();
        if (mode !== "listen") {
          remember();
          pause();
          mode = "listen";
          translationVisible.clear();
          chromeVisible = true;
          render();
          startListen();
        } else {
          toggleListen();
        }
      };

      const autoQuick = el("button", "sheet-quick-btn");
      autoQuick.type = "button";
      autoQuick.id = "autoButton";
      if (autoTimer) autoQuick.classList.add("active");
      add(
        autoQuick,
        el("span", "sheet-quick-icon", "⇵"),
        el("span", "", autoTimer ? "暂停翻页" : "自动翻页"),
      );
      autoQuick.onclick = () => {
        closeSheet();
        toggleAuto();
      };

      add(quick, tocQuick, listenQuick, autoQuick);
      n.append(quick);
    }

    // 5. 更多高级排版选项（折叠收起，保持主抽屉清爽）
    const advanced = el("details", "more");
    advanced.append(el("summary", "", "更多排版与翻页选项"));
    advanced.append(
      label(
        "阅读字体",
        select(
          [
            ["Georgia", "衬线 · Georgia"],
            ["sans-serif", "无衬线 · System"],
            ["monospace", "等宽 · Monospace"],
          ],
          S.settings.font,
          (v) => {
            S.settings.font = v;
            style();
            save();
          },
        ),
      ),
    );
    [
      ["paragraphSpacing", "段落间距", 0.5, 3, 0.1, "em"],
      ["margin", "页边距", 12, 64, 2, "px"],
      ["popoverOpacity", "浮窗不透明度", 65, 100, 1, "%"],
    ].forEach(([key, t, min, max, step, unit]) => {
      const x = input(S.settings[key], "range");
      x.min = min;
      x.max = max;
      x.step = step;
      const l = label(t + " · " + S.settings[key] + unit, x);
      x.oninput = () => {
        S.settings[key] = Number(x.value);
        l.firstChild.textContent = t + " · " + x.value + unit;
        style();
        positionPopover();
        save();
      };
      advanced.append(l);
    });
    advanced.append(
      label(
        "阅读方式",
        select(
          [
            ["scroll", "连续滚动"],
            ["page", "手动翻页"],
          ],
          S.settings.layout,
          (v) => {
            S.settings.layout = v;
            save();
            toast(
              v === "page" ? "使用底部 ‹ / › 按钮逐屏翻页" : "连续滚动阅读",
            );
          },
        ),
      ),
    );
    const seconds = input(S.settings.autoSeconds, "number");
    seconds.min = 5;
    seconds.max = 300;
    seconds.onchange = () => {
      S.settings.autoSeconds = Math.max(
        5,
        Math.min(300, Number(seconds.value) || 20),
      );
      seconds.value = S.settings.autoSeconds;
      save();
    };
    advanced.append(label("自动翻页间隔（秒）", seconds));
    n.append(advanced);
  }
  function collections() {
    const head = el("div", "section-head");
    head.append(el("h2", "", "收藏与笔记"));
    $("main").append(head);
    const tabs = el("div", "tabs");
    [
      ["words", "单词"],
      ["sentences", "句子"],
      ["notes", "笔记"],
      ["bookmarks", "书签"],
    ].forEach(([k, t]) =>
      tabs.append(
        button(
          t,
          () => {
            collectionTab = k;
            render();
          },
          collectionTab === k ? "selected" : "",
        ),
      ),
    );
    $("main").append(tabs);
    let entries =
      collectionTab === "notes"
        ? S.notes
        : collectionTab === "bookmarks"
          ? S.bookmarks
          : S.favorites.filter(
              (x) =>
                x.type === (collectionTab === "words" ? "word" : "sentence") &&
                x.favorited !== false,
            );
    if (!entries.length) {
      empty(
        $("main"),
        "♡",
        "暂无收藏",
        "阅读时轻点单词或长按句子即可收藏、写笔记。",
      );
      return;
    }
    for (const item of entries) {
      const card = el("article", "card");
      add(
        card,
        el(
          "small",
          "",
          item.bookTitle + " · " + (item.chapterTitle || "原文位置"),
        ),
        el("div", "quote", item.text),
      );
      if (item.definition && item.definition.translation)
        card.append(el("p", "", item.definition.translation));
      if (item.context && item.context !== item.text)
        card.append(el("p", "muted", item.context));
      if (item.body) card.append(el("p", "", item.body));
      const row = el("div", "row wrap");
      add(
        row,
        button(
          "回到原文",
          () => {
            openBook(item.bookId, item);
            requestAnimationFrame(() => highlight(true));
          },
          "pill",
        ),
        button("朗读", () => speakManual(item.text, "en-US"), "pill"),
        button(
          "删除",
          () => {
            if (!confirm("删除这条记录？")) return;
            if (collectionTab === "notes")
              S.notes = S.notes.filter((x) => x.id !== item.id);
            else if (collectionTab === "bookmarks")
              S.bookmarks = S.bookmarks.filter((x) => x.id !== item.id);
            else S.favorites = S.favorites.filter((x) => x.id !== item.id);
            save();
            render();
          },
          "pill",
        ),
      );
      card.append(row);
      $("main").append(card);
    }
  }
  function vocabularyHelp() {
    const n = showSheet("自定义词库导入格式");
    add(
      n,
      el(
        "p",
        "",
        "自定义查词库：UTF-8 CSV，第一行为 word,translation,usage。释义不能为空；usage 可选，可写用法、来源和许可。",
      ),
      el(
        "pre",
        "license-text",
        "word,translation,usage\napple,苹果,你的用法或来源说明\nlook up,查阅,look up a word",
      ),
      el(
        "p",
        "notice",
        "仅有单词的 TXT 请使用高亮词单入口。自定义释义优先于内置词典，关闭高亮不会关闭查词；每文件最多 4 MiB / 20,000 条。导入前请确认拥有使用权，标注作者不能代替授权。词库保存在本机，不自动上传或分享。",
      ),
      button("选择查词库文件", () => native("importDictionary"), "primary"),
      button("选择高亮词单文件", () => native("importWordlist"), "secondary"),
    );
  }
  function lists() {
    const head = el("div", "section-head");
    add(
      head,
      el("h2", "", "词单与词库"),
      button("＋ 导入词单", () => native("importWordlist"), "pill"),
    );
    $("main").append(head);
    const intro = el("div", "card");
    add(
      intro,
      el("h3", "", "导入词单与词库"),
      el(
        "p",
        "muted",
        "查词库使用含中文释义的 CSV；TXT 每行一词可导入为高亮词单。每文件最多 20,000 条，导入后保存在本机。",
      ),
      button("＋ 导入自定义词库", () => native("importDictionary"), "primary"),
      button(
        "导入高亮词单（TXT / CSV）",
        () => native("importWordlist"),
        "secondary",
      ),
      button("查看导入格式", vocabularyHelp, "pill"),
    );
    $("main").append(intro);
    if (!S.lists.length)
      empty(
        $("main"),
        "▧",
        "暂无词单",
        "可导入自定义词单，或在阅读查词时点击“＋ 生词本”直接收录。",
      );
    for (const list of S.lists) {
      const card = el("div", "card"),
        head = el("div", "row between"),
        name = el("div", "row"),
        dot = el("i", "color-dot");
      dot.style.background = /^#[a-f0-9]{6}$/i.test(list.color)
        ? list.color
        : "#87915d";
      add(name, dot, el("h3", "", list.name));
      const check = input("", "checkbox");
      check.checked = list.enabled !== false;
      check.onchange = () => {
        list.enabled = check.checked;
        save();
      };
      add(head, name, check);
      add(
        card,
        head,
        el(
          "p",
          "muted",
          (list.entries || []).length +
            " 个词条 · 优先级 " +
            (list.priority || 0) +
            (list.kind === "dictionary"
              ? " · 自定义查词库（勾选框仅控制高亮）"
              : " · 高亮词单"),
        ),
        button("管理词单  →", () => listDetails(list), "pill"),
      );
      $("main").append(card);
    }
    const opts = el("div", "card");
    toggleRow(
      opts,
      "区分大小写",
      "启用时只匹配完全相同的大小写。",
      S.settings.matchCase,
      (v) => {
        S.settings.matchCase = v;
        save();
      },
    );
    toggleRow(
      opts,
      "基础词形匹配",
      "规则式匹配复数、过去式、进行式与常见不规则词；不是完整词形词典。",
      S.settings.lemma,
      (v) => {
        S.settings.lemma = v;
        save();
      },
    );
    $("main").append(opts);
  }
  function listDetails(list) {
    const n = showSheet("管理词单"),
      name = input(list.name),
      color = input(list.color || "#87915d", "color"),
      priority = input(list.priority || 0, "number");
    add(
      n,
      label("名称", name),
      label("标记颜色", color),
      label(
        "标记样式",
        select(
          [
            ["text", "文字颜色"],
            ["background", "背景底色"],
            ["underline", "下划线"],
          ],
          list.style || "text",
          (v) => {
            list.style = v;
          },
        ),
      ),
      label("优先级（数字越大越优先）", priority),
      button("编辑全部词条", () => editWordlist(list), "pill"),
    );
    const results = el("div");
    (list.entries || []).slice(0, 80).forEach((e) => {
      const d = el("div", "list-entry");
      add(
        d,
        el("strong", "", e.word),
        el("p", "muted", e.translation || "无手动释义"),
      );
      results.append(d);
    });
    add(
      n,
      button(
        "保存设置",
        () => {
          list.name = name.value.trim() || list.name;
          list.color = color.value;
          list.priority = Number(priority.value) || 0;
          save();
          closeSheet();
          render();
        },
        "primary",
      ),
      button(
        "删除词单",
        () => {
          if (confirm("删除此词单？")) {
            S.lists = S.lists.filter((x) => x.id !== list.id);
            save();
            closeSheet();
            render();
          }
        },
        "danger",
      ),
      el(
        "p",
        "notice",
        "重叠词条按词单优先级匹配，同一词单中长短语优先。仅预览前 80 个词条。",
      ),
      results,
    );
  }
  function editWordlist(list) {
    const n = showSheet("编辑词单 · " + list.name),
      area = el("textarea");
    const quote = (value) =>
      '"' + String(value || "").replace(/"/g, '""') + '"';
    area.value =
      "word,translation,usage\n" +
      list.entries
        .map((e) => [e.word, e.translation, e.usage].map(quote).join(","))
        .join("\n");
    area.style.minHeight = "260px";
    add(
      n,
      el(
        "p",
        "notice",
        "每行一条。支持 CSV 格式与纯单词；保存时去重，最多支持 100000 条。",
      ),
      area,
      button(
        "保存词条",
        () => {
          const entries = C.parseList(area.value);
          if (!entries.length) return toast("词单没有有效条目，请检查格式");
          list.entries = entries;
          C.invalidateMatches();
          save();
          closeSheet();
          render();
          toast("已保存 " + entries.length + " 个词条");
        },
        "primary",
      ),
    );
  }
  function toggleRow(parent, title, desc, value, fn) {
    const row = el("label", "setting-row"),
      text = el("div");
    add(text, el("span", "", title), el("small", "", desc));
    const cb = input("", "checkbox");
    cb.checked = value;
    cb.onchange = () => fn(cb.checked);
    add(row, text, cb);
    parent.append(row);
  }
  function dictionaryDetails() {
    const n = showSheet("离线词典 · 来源与许可");
    const body = el("div");
    body.append(el("p", "muted", "正在读取本机词典元数据…"));
    n.append(body);
    if (!A || typeof A.dictionaryInfo !== "function") {
      body.replaceChildren(
        el("p", "notice", "请安装带离线词典的安卓版本查看完整信息。"),
      );
      return;
    }
    const id = "dictinfo-" + ++requestSeq + "-" + Date.now();
    const timer = setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        body.replaceChildren(
          el("p", "notice", "读取词典元数据超时，请稍后重试。"),
        );
      }
    }, 20000);
    pending.set(id, {
      timer,
      kind: "dictinfo",
      cb: (raw, error) => {
        if (error) {
          body.replaceChildren(el("p", "notice", error));
          return;
        }
        let info = null;
        try {
          info = typeof raw === "string" ? JSON.parse(raw) : raw;
        } catch (e) {}
        if (!info || typeof info !== "object") {
          body.replaceChildren(el("p", "notice", "本地词典元数据无效。"));
          return;
        }
        body.replaceChildren(
          el("h3", "", "中文维基词典 · 英汉离线数据"),
          el(
            "p",
            "",
            "版本：" +
              info.dictionaryVersion +
              "\n英文词头／短语（含词形）：" +
              Number(info.entryCount).toLocaleString() +
              "\n义项记录：" +
              Number(info.senseCount).toLocaleString() +
              "\n数据快照：" +
              info.dumpDate,
          ),
          el(
            "p",
            "notice",
            "释义可完全离线查询，无需账号和 API Key。中文包含繁简体，词形、专业词和短语覆盖不完整；收录多不代表出版社权威词典。发音由设备系统语音提供，不是维基音频。",
          ),
          el("p", "", info.copyright || "中文维基词典贡献者"),
          el(
            "p",
            "",
            "数据许可：CC BY-SA 4.0；程序代码许可与词典数据分开适用。",
          ),
        );
        const links = el("div", "row wrap");
        add(
          links,
          button(
            "维基词典（联网）",
            () => native("openSource", info.sourceUrl),
            "pill",
          ),
          button(
            "提取来源（联网）",
            () => native("openSource", info.rawDataPage),
            "pill",
          ),
          button(
            "许可网页（联网）",
            () => native("openSource", info.licenseUrl),
            "pill",
          ),
        );
        body.append(links);
        for (const pair of [
          ["署名与整理说明", info.noticeText],
          [
            "数据处理修改",
            Array.isArray(info.modifications)
              ? info.modifications.join("\n")
              : "",
          ],
          ["完整 CC BY-SA 4.0 许可证（离线）", info.licenseText],
        ]) {
          const d = el("details", "license-details");
          add(
            d,
            el("summary", "", pair[0]),
            el("pre", "license-text", pair[1] || "未提供"),
          );
          body.append(d);
        }
      },
    });
    try {
      A.dictionaryInfo(id);
    } catch (e) {
      clearTimeout(timer);
      pending.delete(id);
      body.replaceChildren(el("p", "notice", "无法读取本机词典信息。"));
    }
  }
  function languagePairControls(onChanged) {
    const row = el("div", "lang-pair-bar");
    const srcSel = select(
      C.SOURCE_LANGUAGES,
      S.settings.sourceLang || "auto",
      (v) => {
        S.settings.sourceLang = v;
        save();
        if (onChanged) onChanged();
        if (window.LumaOfflineDictionaries && window.LumaOfflineDictionaries.syncPair)
          window.LumaOfflineDictionaries.syncPair();
        if (view === "reader") {
          remember();
          render();
        }
        toast("原文语种已切换");
      },
    );
    const tgtSel = select(
      C.TARGET_LANGUAGES,
      S.settings.targetLang || "zh-CN",
      (v) => {
        S.settings.targetLang = v;
        save();
        if (onChanged) onChanged();
        if (window.LumaOfflineDictionaries && window.LumaOfflineDictionaries.syncPair)
          window.LumaOfflineDictionaries.syncPair();
        toast("目标译文语种已切换");
      },
    );
    const swapBtn = button(
      "⇄",
      () => {
        const curSrc = S.settings.sourceLang || "auto";
        const curTgt = S.settings.targetLang || "zh-CN";
        if (curSrc === "auto") {
          toast("请先选择具体的原文语种后再互换");
          return;
        }
        S.settings.sourceLang = curTgt;
        S.settings.targetLang = curSrc;
        srcSel.value = curTgt;
        tgtSel.value = curSrc;
        save();
        if (onChanged) onChanged();
        if (window.LumaOfflineDictionaries && window.LumaOfflineDictionaries.syncPair)
          window.LumaOfflineDictionaries.syncPair();
        if (view === "reader") {
          remember();
          render();
        }
        toast("已互换原文与译文语种");
      },
      "pill lang-swap-btn",
    );
    swapBtn.title = "互换原文与译文语种";
    swapBtn.setAttribute("aria-label", "互换原文与译文语种");
    row.append(label("原文语言", srcSel), swapBtn, label("译文语言", tgtSel));
    return row;
  }
  function settings(parent) {
    const head = el("div", "section-head");
    head.append(el("h2", "", "设置"));
    parent.append(head);
    const uiLangCard = el("section", "card settings-ui-lang");
    add(
      uiLangCard,
      el("h3", "", "界面语言"),
      el(
        "p",
        "muted card-intro",
        "支持 17 种全球与东南亚常用界面语言，自动跟随系统或手动切换。",
      ),
    );
    const uiLangOptions =
      window.LumaI18n && window.LumaI18n.UI_LANG_OPTIONS
        ? window.LumaI18n.UI_LANG_OPTIONS
        : [
            ["auto", "跟随系统 · Auto"],
            ["zh", "中文 (简体)"],
            ["en", "English"],
          ];
    const uiLangSelect = select(
      uiLangOptions,
      S.settings.uiLang || "auto",
      (code) => {
        S.settings.uiLang = code;
        if (window.LumaI18n) window.LumaI18n.setLang(code);
        save();
        render();
        toast("界面语言已切换");
      },
    );
    uiLangSelect.className = "ui-lang-select";
    uiLangSelect.setAttribute("data-i18n-skip", "1");
    uiLangCard.append(label("显示语言", uiLangSelect));
    parent.append(uiLangCard);
    const dict = el("section", "card settings-dictionary");
    add(
      dict,
      el("h3", "", "阅读语言与离线词典"),
      el(
        "p",
        "muted card-intro",
        "支持 30 语种任意方向互译；选择原文与译文语言后，自动匹配对应离线词典按需下载。",
      ),
      languagePairControls(),
    );
    if (window.LumaOfflineDictionaries) {
      window.LumaOfflineDictionaries.mount(dict, {
        toast,
        showSheet,
        getSourceLang: () => S.settings.sourceLang || "auto",
        getTargetLang: () => S.settings.targetLang || "zh-CN",
      });
    }
    detailsBlock(
      dict,
      "更多词典选项与许可说明",
      el(
        "p",
        "muted",
        "支持中/英/日/韩/西等多目标语种离线维基词典（CC BY-SA 4.0），也可导入自定义 CSV/TXT 词库；离线释义优先显示，语境 AI 可在下方独立控制。",
      ),
      button("导入自定义词库", () => native("importDictionary"), "pill"),
      button("词典版本、署名与许可", dictionaryDetails, "pill"),
      button("导入格式与使用权说明", vocabularyHelp, "pill"),
    );
    parent.append(dict);
    mountWordAI(parent);
    if (window.LumaLocalModels)
      window.LumaLocalModels.mount(parent, {
        getProvider: () => S.settings.translationProvider,
        setProvider: (value) => {
          const provider = value === "cloud" ? "cloud" : "local";
          if (provider !== S.settings.translationProvider)
            cancelPendingTranslations(
              "翻译来源已切换，请重新请求译文。",
              false,
            );
          S.settings.translationProvider = provider;
          save(true);
          updateLocalModelDemand();
        },
        onStatus: (status) => {
          localModelState = status;
          if (refreshWordAI) refreshWordAI();
        },
        showSheet,
      });
    parent.append(translationStyleCard());
    const ai = el("section", "card settings-cloud-ai");
    add(
      ai,
      el("h3", "", "云端 AI · 可选"),
      el(
        "p",
        "muted card-intro",
        "仅在明确选择联网翻译或释义时使用，不会自动切换。",
      ),
    );
    const PRESET_PROVIDERS = [
      {
        id: "deepseek",
        name: "DeepSeek (深度求索)",
        baseURL: "https://api.deepseek.com/v1",
        model: "deepseek-chat",
        ttsModel: "tts-1",
      },
      {
        id: "mimo",
        name: "小米 MiMo",
        baseURL: "https://api.xiaomimimo.com/v1",
        model: "mimo-v2.6-flash",
        ttsModel: "tts-1",
      },
      {
        id: "glm",
        name: "智谱 GLM",
        baseURL: "https://open.bigmodel.cn/api/paas/v4",
        model: "glm-4-flash",
        ttsModel: "tts-1",
      },
      {
        id: "openai",
        name: "OpenAI",
        baseURL: "https://api.openai.com/v1",
        model: "gpt-4o-mini",
        ttsModel: "tts-1",
      },
      {
        id: "siliconflow",
        name: "硅基流动 (SiliconFlow)",
        baseURL: "https://api.siliconflow.cn/v1",
        model: "deepseek-ai/DeepSeek-V3",
        ttsModel: "fishaudio/fish-speech-1.5",
      },
      {
        id: "kimi",
        name: "月之暗面 Kimi (Moonshot)",
        baseURL: "https://api.moonshot.cn/v1",
        model: "moonshot-v1-8k",
        ttsModel: "tts-1",
      },
      {
        id: "custom",
        name: "⚙️ 自定义 (Custom)",
        baseURL: "",
        model: "",
        ttsModel: "tts-1",
      },
    ];

    let currentProviderId = S.settings.ai.provider || "";
    if (!currentProviderId) {
      const match = PRESET_PROVIDERS.find(
        (p) => p.id !== "custom" && p.baseURL === S.settings.ai.baseURL,
      );
      currentProviderId = match ? match.id : "custom";
    }

    const url = input(S.settings.ai.baseURL || "https://api.deepseek.com/v1"),
      model = input(S.settings.ai.model || "deepseek-chat"),
      key = input(S.settings.ai.key, "password"),
      ttsModel = input(S.settings.ai.ttsModel || "tts-1");
    url.placeholder = "https://api.deepseek.com/v1";
    model.placeholder = "deepseek-chat";
    key.placeholder = "填写你的 API Key";
    ttsModel.placeholder = "tts-1";
    url.autocomplete = "url";
    key.autocomplete = "off";

    const providerSelect = select(
      PRESET_PROVIDERS.map((p) => [p.id, p.name]),
      currentProviderId,
      (val) => {
        const p = PRESET_PROVIDERS.find((x) => x.id === val);
        if (p && p.id !== "custom") {
          url.value = p.baseURL;
          if (
            !model.value ||
            PRESET_PROVIDERS.some((x) => x.model === model.value)
          ) {
            model.value = p.model;
          }
          if (p.ttsModel) ttsModel.value = p.ttsModel;
        }
      },
    );

    url.oninput = () => {
      const match = PRESET_PROVIDERS.find(
        (p) => p.id !== "custom" && p.baseURL === url.value.trim(),
      );
      providerSelect.value = match ? match.id : "custom";
    };

    detailsBlock(
      ai,
      "填写云端 AI 配置",
      el(
        "p",
        "muted",
        "选择服务商预设可自动填充 Base URL 与默认模型；也可选择自定义填写任意兼容接口。",
      ),
      label("服务商预设", providerSelect),
      label("Base URL（HTTPS）", url),
      label("文本模型名称", model),
      label("语音模型名称（默认 tts-1）", ttsModel),
      label("API Key（不会随备份导出）", key),
      button(
        "保存 AI 配置",
        () => {
          if (url.value && !/^https:\/\//i.test(url.value.trim())) {
            toast("请使用 HTTPS 服务地址");
            return;
          }
          S.settings.ai = {
            provider: providerSelect.value,
            baseURL: url.value.trim().replace(/\/$/, ""),
            model: model.value.trim(),
            key: key.value.trim(),
            ttsModel: ttsModel.value.trim() || "tts-1",
          };
          save(true);
          toast("AI 配置已保存");
        },
        "primary",
      ),
    );
    parent.append(ai);
    const tts = el("section", "card settings-tts");
    add(
      tts,
      el("h3", "", "语音与朗读"),
      el(
        "p",
        "muted card-intro",
        "支持原生高保真发音、系统 TTS 音色魔改与云端 AI 朗读。",
      ),
    );
    rateControl(tts);
    voiceControls(tts);
    toggleRow(
      tts,
      "点词自动发音",
      "单击单词时立即播放；关闭后仍可点喇叭。",
      S.settings.autoSpeak !== false,
      (v) => {
        S.settings.autoSpeak = v;
        save();
      },
    );
    toggleRow(
      tts,
      "阅读时保持亮屏",
      "离开阅读页面时会自动恢复。",
      !!S.settings.keepScreenOn,
      (v) => {
        S.settings.keepScreenOn = v;
        native("setKeepScreenOn", view === "reader" && v);
        save();
      },
    );
    detailsBlock(
      tts,
      "说明与更多",
      el(
        "p",
        "muted",
        "英式 / 美式取决于设备已安装的语音包；系统换引擎或安装语音包后请重新打开此页。",
      ),
      button("系统语音设置", () => native("ttsSettings"), "pill"),
      button(
        "试听英语",
        () => speakManual("Every page is a new beginning.", "en-US"),
        "pill",
      ),
    );
    parent.append(tts);
    const read = el("section", "card settings-reading");
    const settingsChMode = el("div", "sheet-section");
    const settingsChModeHead = el("div", "sheet-section-head");
    const settingsChModeVal = el(
      "strong",
      "",
      CHAPTER_MODE_LABELS[currentChapterMode()],
    );
    add(settingsChModeHead, el("span", "", "换章模式"), settingsChModeVal);
    add(
      settingsChMode,
      settingsChModeHead,
      segmentedControl(
        [
          ["seamless", "无缝衔接"],
          ["pull", "上拉切章"],
          ["manual", "手动换章"],
        ],
        currentChapterMode(),
        (v) => {
          S.settings.chapterMode = v;
          settingsChModeVal.textContent = CHAPTER_MODE_LABELS[v] || "无缝衔接";
          save();
          toast("换章模式：" + (CHAPTER_MODE_LABELS[v] || v));
        },
      ),
    );
    add(
      read,
      el("h3", "", "阅读外观"),
      el(
        "p",
        "muted card-intro",
        "四套低眩光纸色主题实时切换，排版与换章方式集中调整。",
      ),
      themeSwatchStrip(),
      settingsChMode,
      button("字体、颜色与翻页设置", appearance, "primary"),
    );
    toggleRow(
      read,
      "纯阅读中允许点词",
      "关闭后点击原文不弹出词义，长按直接查整句翻译。",
      S.settings.readLookup !== false,
      (v) => {
        S.settings.readLookup = v;
        save();
      },
    );
    const popoverSlider = input(S.settings.popoverOpacity, "range");
    popoverSlider.min = 65;
    popoverSlider.max = 100;
    popoverSlider.step = 1;
    const popoverLabel = label(
      "浮窗不透明度 · " + S.settings.popoverOpacity + "%",
      popoverSlider,
    );
    popoverSlider.oninput = () => {
      S.settings.popoverOpacity = Number(popoverSlider.value);
      popoverLabel.firstChild.textContent =
        "浮窗不透明度 · " + popoverSlider.value + "%";
      save();
    };
    read.append(popoverLabel);
    for (const [key, title] of [
      ["highlightRead", "原文阅读高亮词单"],
      ["highlightLearn", "双语学习高亮词单"],
      ["highlightListen", "听读模式高亮词单"],
    ])
      toggleRow(
        read,
        title,
        "只显示已勾选的自定义词单。",
        S.settings[key] !== false,
        (v) => {
          S.settings[key] = v;
          save();
        },
      );
    parent.append(read);
    const data = el("section", "card settings-data");
    add(
      data,
      el("h3", "", "数据与备份"),
      el("p", "muted card-intro", "备份含原文与私人内容，请妥善保管。"),
      button(
        "导出完整备份",
        () => {
          remember();
          const copy = JSON.parse(JSON.stringify(S));
          copy.settings.ai.key = "";
          native("exportData", "LumaReader-backup.json", JSON.stringify(copy));
        },
        "primary",
      ),
    );
    detailsBlock(
      data,
      "说明与更多",
      el(
        "p",
        "muted",
        "导出包括书籍、阅读位置、词单、收藏与笔记，不包含 API Key。恢复备份会覆盖当前书架和记录，建议先导出。",
      ),
      button(
        "恢复备份",
        () => {
          if (confirm("导入备份将覆盖当前书架和记录。建议先导出备份。继续？"))
            native("importBackup");
        },
        "pill",
      ),
    );
    parent.append(data);
    const cache = el("section", "card settings-cache");
    const transCount =
      A && typeof A.getCachedTranslationCount === "function"
        ? A.getCachedTranslationCount()
        : Object.keys(S.translationCache).length;
    add(
      cache,
      el("h3", "", "离线翻译磁盘库"),
      el(
        "p",
        "muted card-intro",
        transCount +
          " 条离线译文已持久化存储在设备应用磁盘（SQLite）；复习时毫秒级直接调取，完全不消耗运行内存。",
      ),
    );
    detailsBlock(
      cache,
      "说明与更多",
      el(
        "p",
        "muted",
        "所有翻译结果在完成后自动存入应用磁盘，复习原句即时显示无需重复联网；清空后不影响书籍、词典或词单。",
      ),
      button(
        "清空翻译磁盘缓存",
        () => {
          if (confirm("确定清空全部已保存的离线译文磁盘缓存？")) {
            S.translationCache = {};
            memTransCache.clear();
            if (A && typeof A.clearCachedTranslations === "function") {
              A.clearCachedTranslations();
            }
            pruneChapterMemory();
            save();
            render();
            toast("已清空翻译磁盘缓存");
          }
        },
        "pill",
      ),
      button(
        "⚡ 立即释放运行内存",
        () => {
          pruneChapterMemory();
          toast("已深度释放运行内存与图形缓存");
        },
        "pill",
      ),
    );
    parent.append(cache);
    const privacy = el("section", "card settings-privacy");
    add(
      privacy,
      el("h3", "", "隐私与联网说明"),
      el(
        "p",
        "muted card-intro",
        "书籍、词单、收藏和笔记默认只在本机保存，不含统计或广告 SDK。",
      ),
    );
    detailsBlock(
      privacy,
      "完整说明",
      el(
        "p",
        "muted",
        "触发 AI 翻译或释义时，选中的文字及有限上下文会发送给你配置的服务商；请只导入有权使用的内容。系统语音是否联网取决于所选语音包。导出备份不含 API 密钥，但包含原文与个人笔记。",
      ),
    );
    parent.append(privacy);
    const about = el("p", "muted", "lumeread 0.8.2");
    about.style.textAlign = "center";
    about.style.margin = "28px 0 10px";
    about.style.fontSize = "12px";
    parent.append(about);
  }
  window.Native = {
    back() {
      if (!$("overlay").hidden) {
        closeSheet();
        return true;
      }
      if (view !== "library") {
        navigate("library");
        return true;
      }
      remember();
      save(true);
      return false;
    },
    pauseApp() {
      cancelPendingTranslations(
        "应用进入后台，本机翻译已请求暂停，请返回后重试。",
        true,
      );
      pruneChapterMemory();
      remember();
      pause();
      save(true);
      nativeQuietScreen(false);
    },
    trimMemory(level) {
      pruneChapterMemory();
    },
    bookImported(raw) {
      try {
        const b = C.normalizeBook(
          typeof raw === "string" ? JSON.parse(raw) : raw,
        );
        const idx = S.books.findIndex((x) => x.id === b.id);
        if (idx >= 0) S.books[idx] = b;
        else S.books.unshift(b);
        S.currentBookId = b.id;
        save(true);
        toast("《" + b.title + "》已加入书架");
        if (view === "library") render();
      } catch (e) {
        toast("书籍导入失败：" + e.message);
      }
    },
    wordlistImported(raw) {
      try {
        const w = typeof raw === "string" ? JSON.parse(raw) : raw;
        const dictionaryMode = w.mode === "dictionary";
        const parsed = C.parseList(w.text || "");
        const entries = dictionaryMode
          ? parsed.filter((e) => e.translation.trim())
          : parsed;
        if (!entries.length) {
          toast(
            dictionaryMode
              ? "未找到中文释义，请导入含 word、translation 列的 CSV；纯单词 TXT 请用高亮词单入口。"
              : "词单为空：请使用每行一词或标准 CSV",
          );
          return;
        }
        const imported = {
          id: uid(),
          name: String(w.name || (dictionaryMode ? "自定义词典" : "我的词单")),
          kind: dictionaryMode ? "dictionary" : "study",
          entries,
          enabled: !dictionaryMode,
          color: ["#84915c", "#c58b58", "#7d95b1", "#b58aa0"][
            S.lists.length % 4
          ],
          priority: dictionaryMode ? 1 : 0,
        };
        const candidate = Object.assign({}, S, {
          lists: [imported].concat(S.lists),
        });
        if (
          new TextEncoder().encode(JSON.stringify(candidate)).length >
          31 * 1024 * 1024
        ) {
          toast("导入后将接近本机数据上限，请先备份并移除部分书籍或词库。");
          return;
        }
        S.lists.unshift(imported);
        closeSheet();
        save(true);
        toast(
          (dictionaryMode ? "已导入自定义离线词库：" : "已导入 ") +
            entries.length +
            " 个词条" +
            (dictionaryMode ? "，默认不高亮" : ""),
        );
        if (view === "lists" || view === "reader") {
          remember();
          render();
        }
      } catch (e) {
        toast("词单导入失败：" + e.message);
      }
    },
    backupImported(raw) {
      try {
        const next = C.state(typeof raw === "string" ? JSON.parse(raw) : raw);
        next.books = next.books.map(C.normalizeBook);
        pause();
        cancelPendingTranslations("已恢复备份，旧翻译请求已取消。", false);
        S = next;
        updateLocalModelDemand();
        save(true);
        view = "library";
        closeSheet();
        render();
        toast("备份已恢复");
      } catch (e) {
        toast("备份格式无效：" + e.message);
      }
    },
    offlinePhrasesResult(id, value, error) {
      complete(id, value || "[]", error);
    },
    systemVoiceResult(id, value, error) {
      if (
        window.LumaOfflineVoices &&
        window.LumaOfflineVoices.systemVoiceResult
      )
        window.LumaOfflineVoices.systemVoiceResult(id, value, error);
    },
    offlineVoiceResult(id, value, error) {
      if (window.LumaOfflineVoices)
        window.LumaOfflineVoices.reply(id, value, error);
    },
    offlineVoiceStatus(value) {
      if (window.LumaOfflineVoices) window.LumaOfflineVoices.update(value);
    },
    offlineVoicePreviewResult(id, error) {
      if (window.LumaOfflineVoices)
        window.LumaOfflineVoices.previewResult(id, error);
    },
    offlineVoiceError(message) {
      if (window.LumaOfflineVoices) window.LumaOfflineVoices.error(message);
      toast(message);
    },
    voicePlaybackInterrupted() {
      stopSpeech(false);
    },
    localModelResult(id, value, error) {
      if (window.LumaLocalModels)
        window.LumaLocalModels.reply(id, value, error);
    },
    localModelStatus(value) {
      let status = value;
      try {
        if (typeof value === "string") status = JSON.parse(value);
      } catch (_) {}
      if (status && status.state === "testing")
        cancelPendingTranslations("正在配置模型，请完成后重新请求译文。", true);
      localModelState = status;
      if (window.LumaLocalModels) {
        window.LumaLocalModels.update(value);
        if (window.LumaLocalModels.notifyStatus)
          window.LumaLocalModels.notifyStatus(status);
      }
      if (status && status.ready && status.enabled && refreshWordAI)
        refreshWordAI();
    },
    localModelCancelled() {
      if (window.LumaLocalModels) window.LumaLocalModels.cancelled();
    },
    localModelError(message) {
      if (window.LumaLocalModels) window.LumaLocalModels.error(message);
      toast(message);
    },
    translationResult(id, value, error) {
      complete(id, value, error);
    },
    lookupResult(id, value, error) {
      complete(id, value, error);
    },
    offlineLookupResult(id, value, error) {
      complete(id, value || null, error);
    },
    dictionaryResult(id, value, error) {
      if (window.LumaOfflineDictionaries)
        window.LumaOfflineDictionaries.reply(id, value, error);
    },
    dictionaryStatus(value) {
      if (window.LumaOfflineDictionaries)
        window.LumaOfflineDictionaries.update(value);
    },
    dictionaryError(message) {
      if (window.LumaOfflineDictionaries)
        window.LumaOfflineDictionaries.error(message);
      toast(message);
    },
    dictionaryInfoResult(id, value, error) {
      complete(id, value || null, error);
    },
    speechDone,
    speechError(message, utterance) {
      if (utterance && utterance !== speech.utterance) return;
      stopSpeech();
      toast("朗读失败：" + message);
    },
    notice(message) {
      toast(String(message));
    },
  };
  function complete(id, value, error) {
    const p = pending.get(String(id));
    if (!p) return;
    clearTimeout(p.timer);
    pending.delete(String(id));
    p.cb(value, error || null);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      remember();
      pause();
      save(true);
      nativeQuietScreen(false);
    } else nativeQuietScreen(view === "reader" && !!S.settings.keepScreenOn);
  });
  function nativeQuietScreen(v) {
    if (A && A.setKeepScreenOn) A.setKeepScreenOn(v);
  }
  window.addEventListener("pagehide", () => {
    remember();
    pause();
    save(true);
  });
  const oldRender = render;
  render = function () {
    oldRender();
    nativeQuietScreen(view === "reader" && !!S.settings.keepScreenOn);
  };
  // Restore an already-installed local model on cold start, before Settings is opened.
  // Otherwise an upgraded install can claim "no model configured" until the user visits Settings.
  updateLocalModelDemand();
  render();
})();
