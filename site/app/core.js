(function (root) {
  "use strict";
  const MAX_ENTRIES = 20000;
  const defaults = {
    version: 1,
    books: [],
    favorites: [],
    notes: [],
    bookmarks: [],
    lists: [],
    translationCache: {},
    settings: {
      theme: "cream",
      font: "Georgia",
      fontSize: 21,
      textColor: "#1E221E",
      background: "#F7F4EB",
      lineHeight: 1.9,
      margin: 24,
      brightness: 100,
      layout: "scroll",
      chapterMode: "seamless",
      autoSeconds: 20,
      ttsRate: 0.9,
      listenMode: "english",
      matchCase: false,
      lemma: true,
      keepScreenOn: false,
      paragraphSpacing: 1.5,
      darkBackground: "#1C1F1C",
      darkTextColor: "#E5E3D8",
      zhRate: 0.95,
      ttsPitch: 1.0,
      speechProvider: "system",
      aiVoice: "alloy",
      enVoice: "",
      zhVoice: "",
      autoSpeak: true,
      readLookup: true,
      highlightRead: true,
      highlightLearn: true,
      highlightListen: true,
      translationMode: "click",
      translationProvider: "local",
      wordAIProvider: "local",
      wordAIAuto: true,
      translationStyle: "faithful",
      translationCustomStyle: "",
      sourceLang: "auto",
      targetLang: "zh-CN",
      uiLang: "auto",
      popoverOpacity: 90,
      loopSentence: false,
      stopAtChapter: false,
      sleepMinutes: 0,
      pauseMs: 0,
      ai: {
        provider: "deepseek",
        baseURL: "https://api.deepseek.com/v1",
        model: "deepseek-chat",
        ttsModel: "tts-1",
        key: "",
      },
    },
    currentBookId: null,
  };
  const record = (x) =>
    x !== null && typeof x === "object" && !Array.isArray(x);
  const own = (x, k) => Object.prototype.hasOwnProperty.call(x, k);
  const str = (x, fallback = "") => (typeof x === "string" ? x : fallback);
  function finite(x, fallback, min, max) {
    const n =
      typeof x === "number" || (typeof x === "string" && x.trim())
        ? Number(x)
        : NaN;
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  }
  // Copy data, not prototypes. Unknown backup keys never become application configuration.
  function clean(x, depth = 0) {
    if (depth > 12) return null;
    if (x === null || typeof x === "string" || typeof x === "boolean") return x;
    if (typeof x === "number") return Number.isFinite(x) ? x : null;
    if (Array.isArray(x)) return x.map((v) => clean(v, depth + 1));
    if (!record(x)) return null;
    const out = {};
    for (const k of Object.keys(x)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype")
        continue;
      out[k] = clean(x[k], depth + 1);
    }
    return out;
  }
  function entriesOf(rows) {
    const out = [],
      seen = new Set();
    if (!Array.isArray(rows)) return out;
    for (const e of rows) {
      if (!record(e) || typeof e.word !== "string") continue;
      const word = e.word.trim(),
        key = word.toLowerCase();
      if (!word || seen.has(key)) continue;
      seen.add(key);
      const row = {
        word,
        translation: str(e.translation).trim(),
        usage: str(e.usage).trim(),
      };
      if (["text", "background", "underline"].includes(e.style))
        row.style = e.style;
      if (typeof e.color === "string" && /^#[\da-f]{6}$/i.test(e.color))
        row.color = e.color;
      out.push(row);
      if (out.length === MAX_ENTRIES) break;
    }
    return out;
  }
  function state(raw) {
    let x;
    try {
      x = typeof raw === "string" ? JSON.parse(raw) : clean(raw);
    } catch (e) {}
    if (!record(x)) x = {};
    const s = JSON.parse(JSON.stringify(defaults));
    const input = record(x.settings) ? x.settings : {};
    for (const k of [
      "fontSize",
      "lineHeight",
      "margin",
      "brightness",
      "autoSeconds",
      "ttsRate",
      "zhRate",
      "ttsPitch",
      "paragraphSpacing",
      "sleepMinutes",
      "pauseMs",
      "popoverOpacity",
    ]) {
      const bounds = {
        fontSize: [15, 34],
        lineHeight: [1.3, 2.6],
        margin: [12, 64],
        brightness: [10, 100],
        autoSeconds: [5, 300],
        ttsRate: [0.5, 1.8],
        zhRate: [0.5, 1.8],
        ttsPitch: [0.5, 1.8],
        paragraphSpacing: [0.5, 3],
        sleepMinutes: [0, 120],
        pauseMs: [0, 5000],
        popoverOpacity: [65, 100],
      }[k];
      s.settings[k] = finite(input[k], s.settings[k], bounds[0], bounds[1]);
    }
    for (const [k, values] of Object.entries({
      theme: ["cream", "parchment", "bamboo", "dark"],
      font: ["Georgia", "sans-serif", "monospace"],
      layout: ["scroll", "page"],
      chapterMode: ["seamless", "pull", "manual"],
      listenMode: ["english", "alternating"],
      speechProvider: ["system", "agent", "ai", "youdao"],
      aiVoice: ["alloy", "nova", "echo", "fable", "onyx", "shimmer"],
      translationMode: ["click", "auto", "cached"],
      translationProvider: ["local", "cloud"],
      wordAIProvider: ["local", "cloud", "off"],
      translationStyle: ["faithful", "concise", "literary", "literal"],
      sourceLang: [
        "auto",
        "en",
        "zh-CN",
        "zh-TW",
        "ja",
        "ko",
        "vi",
        "th",
        "id",
        "ms",
        "tl",
        "my",
        "km",
        "lo",
        "jv",
        "fr",
        "de",
        "es",
        "ru",
        "it",
        "pt",
        "ar",
        "nl",
        "pl",
        "sv",
        "cs",
        "uk",
        "el",
        "tr",
        "hi",
        "bn",
        "he",
        "fa",
        "fi",
        "da",
        "no",
        "la",
      ],
      targetLang: [
        "zh-CN",
        "zh-TW",
        "en",
        "ja",
        "ko",
        "vi",
        "th",
        "id",
        "ms",
        "tl",
        "my",
        "km",
        "lo",
        "jv",
        "fr",
        "de",
        "es",
        "ru",
        "it",
        "pt",
        "ar",
        "nl",
        "pl",
        "sv",
        "cs",
        "uk",
        "el",
        "tr",
        "hi",
        "bn",
        "he",
        "fa",
        "fi",
        "da",
        "no",
        "la",
      ],
      uiLang: [
        "auto",
        "zh",
        "zh-TW",
        "en",
        "ja",
        "ko",
        "vi",
        "th",
        "id",
        "ms",
        "tl",
        "my",
        "es",
        "fr",
        "de",
        "pt",
        "ru",
        "ar",
      ],
    })) {
      if (values.includes(input[k])) s.settings[k] = input[k];
    }
    for (const k of [
      "textColor",
      "background",
      "darkBackground",
      "darkTextColor",
    ])
      if (typeof input[k] === "string" && /^#[\da-f]{6}$/i.test(input[k]))
        s.settings[k] = input[k];
    for (const k of [
      "matchCase",
      "lemma",
      "keepScreenOn",
      "autoSpeak",
      "wordAIAuto",
      "readLookup",
      "highlightRead",
      "highlightLearn",
      "highlightListen",
      "loopSentence",
      "stopAtChapter",
    ])
      if (typeof input[k] === "boolean") s.settings[k] = input[k];
    for (const k of ["enVoice", "zhVoice"])
      if (typeof input[k] === "string") s.settings[k] = input[k].slice(0, 300);
    if (typeof input.translationCustomStyle === "string")
      s.settings.translationCustomStyle = input.translationCustomStyle.slice(
        0,
        400,
      );
    if (record(input.ai)) {
      for (const k of ["baseURL", "model", "key", "ttsModel", "provider"])
        if (typeof input.ai[k] === "string") s.settings.ai[k] = input.ai[k];
      if (s.settings.ai.baseURL && !/^https:\/\//i.test(s.settings.ai.baseURL))
        s.settings.ai.baseURL = defaults.settings.ai.baseURL;
    }
    // Preserve an existing explicitly configured cloud setup when upgrading old backups.
    if (
      !Object.prototype.hasOwnProperty.call(input, "translationProvider") &&
      s.settings.ai.key
    )
      s.settings.translationProvider = "cloud";
    if (Array.isArray(x.books))
      for (const b of x.books) {
        try {
          s.books.push(normalizeBook(b));
        } catch (e) {}
      }
    for (const k of ["favorites", "notes", "bookmarks"])
      if (Array.isArray(x[k]))
        s[k] = x[k].filter(record).map((v) => {
          const item = clean(v);
          for (const name of ["chapter", "sentence", "scroll"])
            if (own(item, name))
              item[name] = finite(item[name], 0, 0, Number.MAX_SAFE_INTEGER);
          return item;
        });
    if (Array.isArray(x.lists))
      s.lists = x.lists.filter(record).map((l, i) => ({
        id:
          typeof l.id === "string" || typeof l.id === "number"
            ? String(l.id)
            : "list-" + i,
        name: str(l.name, "我的词单"),
        kind: l.kind === "dictionary" ? "dictionary" : "study",
        color:
          typeof l.color === "string" && /^#[\da-f]{6}$/i.test(l.color)
            ? l.color
            : "#87915d",
        priority: finite(l.priority, 0, -1000000, 1000000),
        enabled: l.enabled !== false,
        style: ["text", "background", "underline"].includes(l.style)
          ? l.style
          : "text",
        entries: entriesOf(l.entries),
      }));
    if (record(x.translationCache)) {
      for (const k of Object.keys(x.translationCache))
        if (
          !["__proto__", "constructor", "prototype"].includes(k) &&
          typeof x.translationCache[k] === "string"
        )
          s.translationCache[k] = x.translationCache[k];
    }
    if (
      typeof x.currentBookId === "string" ||
      typeof x.currentBookId === "number"
    ) {
      const id = String(x.currentBookId);
      if (s.books.some((b) => b.id === id)) s.currentBookId = id;
    }
    return s;
  }
  function paragraphs(text) {
    return String(text == null ? "" : text)
      .split(/\r\n|[\n\r]/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  function sentences(text) {
    const result = [];
    for (const paragraph of paragraphs(text)) {
      let start = 0;
      for (let i = 0; i < paragraph.length; i++) {
        const c = paragraph[i];
        if (!/[.!?。！？]/.test(c)) continue;
        if (c === ".") {
          if (
            /\d/.test(paragraph[i - 1] || "") &&
            /\d/.test(paragraph[i + 1] || "")
          )
            continue;
          const prefix = paragraph.slice(Math.max(start, i - 32), i + 1);
          if (
            /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc)\.$/i.test(prefix) ||
            /\b(?:e\.g|i\.e)\.$/i.test(prefix) ||
            /\b[A-Za-z]\.$/.test(prefix)
          )
            continue;
        }
        let end = i + 1;
        while (
          end < paragraph.length &&
          /[.!?。！？"'”’)]/.test(paragraph[end])
        )
          end++;
        const part = paragraph.slice(start, end).trim();
        if (part) result.push(part);
        start = end;
        i = end - 1;
      }
      const tail = paragraph.slice(start).trim();
      if (tail) result.push(tail);
    }
    return result;
  }
  // Strict RFC-style quoted fields. A malformed row is discarded, not a phantom word.
  function csv(text, maxRows = Infinity, visit) {
    text = String(text == null ? "" : text);
    const rows = [];
    let row = [],
      cell = "",
      quoted = false,
      closed = false,
      bad = false;
    function finish() {
      row.push(cell);
      let more = true;
      if (!bad && row.some((x) => x.trim())) {
        if (visit) more = visit(row) !== false;
        else rows.push(row);
      }
      row = [];
      cell = "";
      closed = false;
      bad = false;
      return more;
    }
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            quoted = false;
            closed = true;
          }
        } else cell += c;
        continue;
      }
      if (c === '"') {
        if (!cell.trim() && !closed) {
          cell = "";
          quoted = true;
        } else bad = true;
      } else if (c === ",") {
        row.push(cell);
        cell = "";
        closed = false;
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        if (!finish() || rows.length >= maxRows) return rows;
      } else if (closed) {
        if (!/\s/.test(c)) bad = true;
      } else cell += c;
    }
    if (!quoted) {
      finish();
    }
    return rows;
  }
  function parseList(text) {
    const out = [],
      seen = new Set();
    let first = true,
      wi = 0,
      ti = 1,
      ui = 2,
      columns = 3;
    csv(
      String(text == null ? "" : text).replace(/^\uFEFF/, ""),
      Infinity,
      (r) => {
        if (first) {
          first = false;
          const header = r.map((x) => x.trim().toLowerCase());
          if (header.includes("word")) {
            wi = header.indexOf("word");
            ti = header.indexOf("translation");
            ui = header.indexOf("usage");
            columns = header.length;
            return;
          }
        }
        if (r.length > columns) return;
        const word = (r[wi] || "").trim(),
          key = word.toLowerCase();
        if (!word || seen.has(key)) return;
        seen.add(key);
        out.push({
          word,
          translation: (r[ti] || "").trim(),
          usage: (r[ui] || "").trim(),
        });
        return out.length < MAX_ENTRIES;
      },
    );
    return out;
  }
  const irregular = {
    went: "go",
    gone: "go",
    going: "go",
    doing: "do",
    being: "be",
    dying: "die",
    lying: "lie",
    tying: "tie",
    used: "use",
    tied: "tie",
    died: "die",
    was: "be",
    were: "be",
    been: "be",
    is: "be",
    are: "be",
    has: "have",
    had: "have",
    did: "do",
    done: "do",
    children: "child",
    men: "man",
    women: "woman",
    feet: "foot",
    mice: "mouse",
    better: "good",
    best: "good",
    bought: "buy",
    thought: "think",
    ran: "run",
    made: "make",
    gave: "give",
    given: "give",
    took: "take",
    taken: "take",
    wrote: "write",
    written: "write",
    saw: "see",
    seen: "see",
  };
  const invariant = new Set([
    "news",
    "series",
    "species",
    "means",
    "physics",
    "mathematics",
    "gas",
    "bus",
    "this",
    "his",
    "yes",
    "status",
    "analysis",
  ]);
  function candidates(word) {
    const w = String(word).toLowerCase(),
      out = [w];
    const add = (x) => {
      if (x && !out.includes(x)) out.push(x);
    };
    if (own(irregular, w)) {
      add(irregular[w]);
      return out;
    }
    if (invariant.has(w)) return out;
    if (/ies$/.test(w) && w.length > 4) add(w.slice(0, -3) + "y");
    else if (/ied$/.test(w) && w.length > 4) add(w.slice(0, -3) + "y");
    else if (/ing$/.test(w) && w.length > 5) {
      const b = w.slice(0, -3);
      if (/([b-df-hj-np-tv-z])\1$/.test(b)) add(b.slice(0, -1));
      else {
        if (
          /(?:mak|giv|tak|writ|driv|rid|lik|lov|mov|us|com|hav|liv|sav|clos|danc|hop|creat|chang)$/.test(
            b,
          )
        )
          add(b + "e");
        add(b);
      }
    } else if (/ed$/.test(w) && w.length > 4) {
      const b = w.slice(0, -2);
      if (/([b-df-hj-np-tv-z])\1$/.test(b)) add(b.slice(0, -1));
      else {
        if (/(?:at|iz|is|ov|us|lik|lov|liv|sav|clos|danc|hop|chang)$/.test(b))
          add(b + "e");
        add(b);
      }
    } else if (/(?:ches|shes|sses|xes|zes|oes)$/.test(w)) add(w.slice(0, -2));
    else if (/s$/.test(w) && !/(?:ss|us|is)$/.test(w) && w.length > 3)
      add(w.slice(0, -1));
    return out;
  }
  function lemma(w) {
    const c = candidates(w);
    return c.length > 1 ? c[1] : c[0];
  }
  let matchVersion = 0;
  const matchCache = new WeakMap();
  // Call after in-place entry edits; reference/length and list-config changes are detected automatically.
  function invalidateMatches() {
    matchVersion++;
  }
  const isWord = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);
  function config(lists, settings) {
    return {
      version: matchVersion,
      matchCase: !!settings.matchCase,
      lemma: settings.lemma !== false,
      lists: lists.map((l) =>
        record(l)
          ? [
              l,
              l.entries,
              Array.isArray(l.entries) ? l.entries.length : 0,
              l.enabled,
              l.priority,
              l.color,
            ]
          : [l],
      ),
    };
  }
  function sameConfig(a, b) {
    return (
      a.version === b.version &&
      a.matchCase === b.matchCase &&
      a.lemma === b.lemma &&
      a.lists.length === b.lists.length &&
      a.lists.every(
        (row, i) =>
          row.length === b.lists[i].length &&
          row.every((v, j) => Object.is(v, b.lists[i][j])),
      )
    );
  }
  function compile(lists, signature) {
    const trie = { next: new Map(), hits: [] },
      forms = new Map();
    let order = 0;
    lists.forEach((list, li) => {
      if (
        !record(list) ||
        list.enabled === false ||
        !Array.isArray(list.entries)
      )
        return;
      const priority = finite(
        list.priority,
        0,
        -Number.MAX_VALUE,
        Number.MAX_VALUE,
      );
      for (const entry of list.entries.slice(0, MAX_ENTRIES)) {
        if (
          !record(entry) ||
          typeof entry.word !== "string" ||
          !entry.word.trim()
        )
          continue;
        const word = entry.word.trim().replace(/\s+/g, " "),
          key = signature.matchCase ? word : word.toLowerCase(),
          hit = { entry, list, priority, li, order: order++ };
        let node = trie;
        for (const char of key) {
          if (!node.next.has(char))
            node.next.set(char, { next: new Map(), hits: [] });
          node = node.next.get(char);
        }
        node.hits.push(hit);
        if (signature.lemma && !signature.matchCase && /^[a-z]+$/i.test(word)) {
          const base = lemma(word);
          if (!forms.has(base)) forms.set(base, []);
          forms.get(base).push(hit);
        }
      }
    });
    return { signature, trie, forms };
  }
  function matches(text, lists, settings) {
    text = String(text == null ? "" : text);
    lists = Array.isArray(lists) ? lists : [];
    settings = record(settings) ? settings : {};
    const signature = config(lists, settings);
    let index = matchCache.get(lists);
    if (!index || !sameConfig(index.signature, signature)) {
      index = compile(lists, signature);
      matchCache.set(lists, index);
    }
    const hits = [];
    for (let start = 0; start < text.length; start++) {
      if (isWord(text[start - 1])) continue;
      let node = index.trie,
        end = start;
      while (end < text.length) {
        let ch = text[end],
          next = end + 1;
        if (/\s/.test(ch)) {
          ch = " ";
          while (next < text.length && /\s/.test(text[next])) next++;
        } else if (!signature.matchCase) ch = ch.toLowerCase();
        node = node.next.get(ch);
        if (!node) break;
        end = next;
        if (node.hits.length && !isWord(text[end]))
          for (const hit of node.hits) hits.push({ ...hit, start, end });
      }
    }
    if (signature.lemma && !signature.matchCase) {
      const re = /[A-Za-z]+(?:['’\-][A-Za-z]+)*/g;
      let m;
      while ((m = re.exec(text))) {
        if (
          isWord(text[m.index - 1]) ||
          isWord(text[m.index + m[0].length]) ||
          !/^[a-z]+$/i.test(m[0])
        )
          continue;
        const seen = new Set();
        for (const candidate of candidates(m[0])) {
          for (const hit of index.forms.get(candidate) || []) {
            if (seen.has(hit)) continue;
            seen.add(hit);
            hits.push({ ...hit, start: m.index, end: m.index + m[0].length });
          }
        }
      }
    }
    hits.sort(
      (a, b) =>
        b.priority - a.priority ||
        b.end - b.start - (a.end - a.start) ||
        a.li - b.li ||
        a.order - b.order ||
        a.start - b.start,
    );
    const out = [],
      occupied = new Uint8Array(text.length);
    for (const hit of hits) {
      let overlap = false;
      for (let i = hit.start; i < hit.end; i++)
        if (occupied[i]) {
          overlap = true;
          break;
        }
      if (overlap) continue;
      occupied.fill(1, hit.start, hit.end);
      out.push({
        start: hit.start,
        end: hit.end,
        entry: hit.entry,
        list: hit.list,
      });
    }
    return out.sort((a, b) => a.start - b.start);
  }
  function normalizeBook(b) {
    if (!record(b) || !Array.isArray(b.chapters)) throw Error("没有可读章节");
    const chapters = b.chapters
      .filter((c) => record(c) && typeof c.text === "string")
      .map((c) => ({ title: str(c.title, "正文") || "正文", text: c.text }));
    if (!chapters.length) throw Error("没有可读章节");
    const p = record(b.position) ? b.position : {};
    const chapter = Math.floor(finite(p.chapter, 0, 0, chapters.length - 1));
    const sentenceCount = sentences(chapters[chapter].text).length;
    const norm = {
      id:
        typeof b.id === "string" || typeof b.id === "number"
          ? String(b.id)
          : String(Date.now()),
      title: str(b.title, "未命名书籍") || "未命名书籍",
      importedAt: finite(b.importedAt, Date.now(), 0, Number.MAX_SAFE_INTEGER),
      chapters,
      position: {
        chapter,
        scroll: finite(p.scroll, 0, 0, Number.MAX_SAFE_INTEGER),
        sentence: Math.floor(
          finite(p.sentence, 0, 0, Math.max(0, sentenceCount - 1)),
        ),
        fraction: finite(p.fraction, 0, 0, 1),
      },
    };
    if (typeof b.cover === "string" && b.cover.startsWith("data:image/")) {
      norm.cover = b.cover;
    }
    return norm;
  }
  const SOURCE_LANGUAGES = [
    ["auto", "自动识别 · Auto"],
    ["en", "English · 英语"],
    ["zh-CN", "中文 (简体) · Simplified"],
    ["zh-TW", "中文 (繁體) · Traditional"],
    ["ja", "日本語 · 日语"],
    ["ko", "한국어 · 韩语"],
    ["vi", "Tiếng Việt · 越南语"],
    ["th", "ไทย · 泰语"],
    ["id", "Bahasa Indonesia · 印尼语"],
    ["ms", "Bahasa Melayu · 马来语"],
    ["tl", "Filipino / Tagalog · 菲律宾语"],
    ["my", "မြန်မာဘာသာ · 缅甸语"],
    ["km", "ភាសាខ្មែរ · 高棉语"],
    ["lo", "ພາສາລາວ · 老挝语"],
    ["jv", "Basa Jawa · 爪哇语"],
    ["es", "Español · 西班牙语"],
    ["fr", "Français · 法语"],
    ["de", "Deutsch · 德语"],
    ["pt", "Português · 葡萄牙语"],
    ["ru", "Русский · 俄语"],
    ["it", "Italiano · 意大利语"],
    ["ar", "العربية · 阿拉伯语"],
    ["nl", "Nederlands · 荷兰语"],
    ["pl", "Polski · 波兰语"],
    ["sv", "Svenska · 瑞典语"],
    ["cs", "Čeština · 捷克语"],
    ["uk", "Українська · 乌克兰语"],
    ["el", "Ελληνικά · 希腊语"],
    ["tr", "Türkçe · 土耳其语"],
    ["hi", "हिन्दी · 印地语"],
    ["bn", "বাংলা · 孟加拉语"],
    ["he", "עברית · 希伯来语"],
    ["fa", "فارسی · 波斯语"],
    ["fi", "Suomi · 芬兰语"],
    ["da", "Dansk · 丹麦语"],
    ["no", "Norsk · 挪威语"],
    ["la", "Latina · 拉丁语"],
  ];
  const TARGET_LANGUAGES = SOURCE_LANGUAGES.slice(1);
  function detectLanguage(text, preferred, contextText) {
    const s = String(text || "");
    const ctx = String(contextText || "");
    if (/[\u3040-\u30FF\u31F0-\u31FF]/.test(s)) return "ja";
    if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(s)) return "ko";
    if (/[\u0400-\u052F]/.test(s)) return preferred === "uk" ? "uk" : "ru";
    if (/[\u0600-\u06FF]/.test(s)) return preferred === "fa" ? "fa" : "ar";
    if (/[\u0590-\u05FF]/.test(s)) return "he";
    if (/[\u0370-\u03FF]/.test(s)) return "el";
    if (/[\u0900-\u097F]/.test(s)) return "hi";
    if (/[\u0980-\u09FF]/.test(s)) return "bn";
    if (/[\u0E00-\u0E7F]/.test(s)) return "th";
    if (/[\u0E80-\u0EFF]/.test(s)) return "lo";
    if (/[\u1000-\u109F]/.test(s)) return "my";
    if (/[\u1780-\u17FF]/.test(s)) return "km";
    if (/[\u4E00-\u9FFF]/.test(s)) {
      if (preferred === "ja" || preferred === "ko") return preferred;
      if (/[\u3040-\u30FF\u31F0-\u31FF]/.test(ctx)) return "ja";
      if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(ctx)) return "ko";
      return preferred === "zh-TW" ? "zh-TW" : "zh-CN";
    }
    if (preferred && preferred !== "auto") return preferred;
    const sample = s + " " + ctx;
    if (/[ăâđêôơưĂÂĐÊÔƠƯ\u1EA0-\u1EF9]/.test(sample)) return "vi";
    if (/[äöüßÄÖÜ]/.test(sample)) return "de";
    if (/[ñÑ¿¡]/.test(sample)) return "es";
    if (/[çœæéèêëàâùûôïî]/i.test(sample)) return "fr";
    return "en";
  }
  function ttsLocale(code, accent) {
    const map = {
      en: accent === "uk" ? "en-GB" : "en-US",
      ja: "ja-JP",
      ko: "ko-KR",
      vi: "vi-VN",
      th: "th-TH",
      id: "id-ID",
      ms: "ms-MY",
      tl: "fil-PH",
      my: "my-MM",
      km: "km-KH",
      lo: "lo-LA",
      jv: "jv-ID",
      fr: "fr-FR",
      de: "de-DE",
      es: "es-ES",
      ru: "ru-RU",
      it: "it-IT",
      pt: "pt-PT",
      la: "la",
      ar: "ar-SA",
      nl: "nl-NL",
      pl: "pl-PL",
      sv: "sv-SE",
      cs: "cs-CZ",
      uk: "uk-UA",
      el: "el-GR",
      hi: "hi-IN",
      bn: "bn-BD",
      he: "he-IL",
      fa: "fa-IR",
      fi: "fi-FI",
      da: "da-DK",
      no: "nb-NO",
      tr: "tr-TR",
      "zh-CN": "zh-CN",
      "zh-TW": "zh-TW",
    };
    return map[code] || (accent === "uk" ? "en-GB" : "en-US");
  }
  const api = {
    state,
    sentences,
    paragraphs,
    csv,
    parseList,
    lemma,
    matches,
    invalidateMatches,
    normalizeBook,
    SOURCE_LANGUAGES,
    TARGET_LANGUAGES,
    detectLanguage,
    ttsLocale,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ReaderCore = api;
})(typeof window !== "undefined" ? window : globalThis);
