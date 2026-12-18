/*
 * FedNotes Collector - self-contained Federica page reader, classifier & navigator.
 * Runs inside *.federica.eu/* (frame 0) with zero dependency on compat.js.
 */
(function initFednotesContent(root) {
  "use strict";

  const ELEMENT_NODE = 1;
  const TEXT_NODE = 3;

  const CONTENT_CANDIDATE_SELECTORS = [
    ".book_content",
    "#region-main .box.generalbox",
    "#region-main",
    ".xblock-student_view",
    ".vert-mod",
    ".seq_contents",
    ".course-content",
    ".lesson-content",
    ".unit-content",
    "[role='main']",
    "main",
    "article",
    "#main-content",
    ".content-wrapper"
  ];

  const VIDEO_DETECT_SELECTOR = [
    "iframe[src*='vimeo.com' i]",
    "video",
    ".video-js",
    ".mediaplugin",
    ".xblock-student_view-video"
  ].join(", ");

  const ACCORDION_EXCLUDE_SELECTOR = [
    ".modal",
    "[role='dialog']",
    "[aria-modal='true']",
    ".cookie",
    "[id*='cookie' i]",
    "[class*='cookie' i]",
    "[class*='consent' i]",
    "[id*='onetrust' i]",
    "[class*='onetrust' i]",
    "[id*='userway' i]",
    "[class*='userway' i]",
    ".navtop",
    ".navbottom"
  ].join(", ");

  const ACCORDION_TRIGGER_SELECTOR = [
    ".accordion-button",
    "[data-toggle='collapse']",
    "[data-bs-toggle='collapse']",
    "[role='tab']",
    "details > summary"
  ].join(", ");

  const ACCORDION_PANEL_SELECTOR = [
    ".collapse",
    ".accordion-body",
    ".accordion-collapse",
    ".tab-pane",
    "[role='tabpanel']",
    "details"
  ].join(", ");

  const INTERACTIVE_RULES = [
    { selector: ".h5p-iframe-wrapper", kind: "H5P" },
    { selector: ".h5p-placeholder", kind: "H5P" },
    { selector: "iframe[src*='h5p' i]", kind: "H5P" },
    { selector: "iframe[src*='scorm' i]", kind: "SCORM" },
    { selector: "iframe[src*='genial.ly' i]", kind: "Genially" },
    { selector: "iframe[src*='learningapps' i]", kind: "LearningApps" },
    { selector: "iframe[src*='wordwall' i]", kind: "Wordwall" },
    { selector: "iframe[src*='quizlet' i]", kind: "Quizlet" },
    { selector: ".mod_quiz", kind: "Quiz" },
    { selector: ".que", kind: "Quiz" },
    { selector: "[class*='dragdrop' i]", kind: "Drag & Drop" },
    { selector: "[class*='sortable' i]", kind: "Sortable" }
  ];

  const NOISE_SELECTORS = [
    "video",
    "audio",
    "iframe",
    "script",
    "style",
    "noscript",
    "svg",
    "canvas",
    "nav",
    "header",
    "footer",
    "aside",
    "button",
    "[role='button']",
    "[role='navigation']",
    "[role='dialog']",
    "[aria-modal='true']",
    "[aria-hidden='true']",
    ".sr-only",
    ".visually-hidden",
    ".modal",
    ".cookie",
    "[id*='cookie' i]",
    "[class*='cookie' i]",
    "[class*='consent' i]",
    "#onetrust-consent-sdk",
    "#onetrust-banner-sdk",
    "[id*='onetrust' i]",
    "[class*='onetrust' i]",
    "[id*='userway' i]",
    "[class*='userway' i]",
    ".uwy",
    "[id*='accessibility' i]",
    "[class*='accessibility' i]",
    ".a11y-widget",
    ".cc-window",
    ".cc-banner",
    ".fm-navbar",
    ".focusmode-header",
    ".edw-focus-bar",
    ".video",
    ".video-player",
    ".video-wrapper",
    ".vjs-tech",
    ".video-js",
    ".jwplayer",
    ".mediaplugin",
    ".xblock-student_view-video",
    ".sequence-nav",
    ".course-nav",
    ".navtop",
    ".navbottom",
    ".activity-navigation",
    ".book_toc",
    ".book_toc_numbered",
    ".block_book_toc",
    ".edw-toc",
    ".edw-drawer",
    ".drawer",
    ".drawer-right",
    "[data-region='right-hand-drawer']",
    "#theme_remui-drawers-courseindex",
    ".breadcrumb",
    ".breadcrumbs",
    ".pagination",
    ".sidebar",
    ".nav-actions",
    ".bookmark-button-wrapper",
    ".problem",
    ".mod_quiz",
    ".quiz-nav",
    ".que"
  ];

  const BOOK_CHAPTER_NEXT_SELECTORS = [
    ".navbottom a[href*='chapterid']",
    ".navtop a[href*='chapterid']",
    "#region-main a[href*='chapterid']",
    "a.booknext[href*='chapterid']"
  ];

  const NEXT_SELECTORS = [
    ".sequence-nav-button.button-next",
    "a[rel='next']",
    "button[rel='next']",
    ".button-next",
    ".next-button",
    ".btn-next",
    "[data-testid*='next']",
    "[aria-label*='next' i]",
    "[aria-label*='avanti' i]",
    "[aria-label*='sonraki' i]"
  ];

  const NEXT_CONTAINER_SELECTORS = [
    ".navbottom",
    ".navtop",
    ".sequence-nav",
    ".pagination",
    "#region-main"
  ];

  const IGNORED_CLICKABLE_ANCESTOR = [
    "[role='dialog']",
    "[aria-modal='true']",
    ".modal",
    ".cookie",
    "[id*='cookie' i]",
    "[class*='cookie' i]",
    "[class*='consent' i]",
    "[id*='onetrust' i]",
    "[class*='onetrust' i]",
    "[id*='userway' i]",
    "[class*='userway' i]",
    ".fm-navbar",
    ".focusmode-header",
    ".edw-focus-bar",
    "#page-header",
    ".activity-navigation",
    "header"
  ].join(", ");

  const NEXT_TEXT_REGEX = /^(next|avanti|sonraki|successivo|prossimo|continue|devam)(\s*[›»→>]*)?$/i;
  const PREV_TEXT_REGEX = /^(previous|prev|indietro|önceki|back)/i;
  const NAV_LINK_CLEAN_REGEX = /^(previous|prev|next|avanti|indietro|sonraki|önceki)(\s*[›»→←‹«<>]*)?$/i;

  let activeNextObserver = null;
  let activeNextSettleTimer = null;
  let activeNextTimeout = null;
  let activeFocusExitTimer = null;

  function getDoc() {
    return root.document || (typeof document !== "undefined" ? document : null);
  }

  function getWin() {
    return root.window || (typeof window !== "undefined" ? window : root);
  }

  function getLocation() {
    const win = getWin();
    if (win && win.location) return win.location;
    if (root.location) return root.location;
    return { href: "https://lms.federica.eu/", pathname: "/" };
  }

  function getExtApi() {
    return root.browser || root.chrome || null;
  }

  function sendRuntimeMessage(payload) {
    const api = getExtApi();
    if (!api || !api.runtime || typeof api.runtime.sendMessage !== "function") return;
    try {
      const maybePromise = api.runtime.sendMessage(payload);
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(() => {});
      }
    } catch {
      /* background unavailable */
    }
  }

  function isElement(node) {
    return Boolean(node && node.nodeType === ELEMENT_NODE);
  }

  function safeQuerySelector(selector, scope) {
    const base = scope || getDoc();
    if (!base || !selector || !selector.trim()) return null;
    try {
      return base.querySelector(selector.trim());
    } catch {
      return null;
    }
  }

  function safeQuerySelectorAll(selector, scope) {
    const base = scope || getDoc();
    if (!base || !selector || !selector.trim()) return [];
    try {
      return Array.from(base.querySelectorAll(selector.trim()));
    } catch {
      return [];
    }
  }

  function safeClosest(el, selector) {
    if (!isElement(el) || typeof el.closest !== "function") return null;
    try {
      return el.closest(selector);
    } catch {
      return null;
    }
  }

  function getStyle(el) {
    const win = getWin();
    const gcs = (win && win.getComputedStyle) || root.getComputedStyle;
    if (typeof gcs === "function") {
      try {
        return gcs(el) || {};
      } catch {
        return {};
      }
    }
    return el.style || {};
  }

  function isVisible(el) {
    if (!isElement(el)) return false;
    let cursor = el;
    while (isElement(cursor)) {
      if (cursor.hidden || (typeof cursor.getAttribute === "function" && cursor.getAttribute("hidden") !== null)) {
        return false;
      }
      const style = getStyle(cursor);
      if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
        return false;
      }
      cursor = cursor.parentNode;
    }
    if (typeof el.getBoundingClientRect === "function") {
      const rect = el.getBoundingClientRect();
      if (rect && (rect.width <= 0 || rect.height <= 0)) {
        return false;
      }
    }
    return true;
  }

  function isDisabled(el) {
    if (!isElement(el)) return true;
    if (el.disabled) return true;
    if (el.getAttribute("aria-disabled") === "true") return true;
    if (el.classList && (el.classList.contains("disabled") || el.classList.contains("is-disabled"))) {
      return true;
    }
    return false;
  }

  function readElementText(el) {
    if (!el) return "";
    const raw = typeof el.innerText === "string" && el.innerText.length > 0 ? el.innerText : el.textContent || "";
    return normalizeInlineText(raw).trim();
  }

  function normalizeInlineText(text) {
    return String(text || "").replace(/\s+/g, " ");
  }

  function resolveUrl(rawUrl) {
    if (!rawUrl) return "";
    try {
      return new URL(rawUrl, getLocation().href).href;
    } catch {
      return rawUrl;
    }
  }

  function ensureHighlightStyles() {
    const doc = getDoc();
    if (!doc || doc.getElementById("fednotes-scan-style")) return;
    const style = doc.createElement("style");
    style.id = "fednotes-scan-style";
    style.textContent = [
      "@keyframes fednotesScanOutline {",
      "  0% { outline-color: rgba(37, 99, 235, 0); }",
      "  25% { outline-color: rgba(37, 99, 235, 0.85); }",
      "  100% { outline-color: rgba(37, 99, 235, 0); }",
      "}",
      ".fednotes-scan-outline {",
      "  outline: 3px solid rgba(37, 99, 235, 0.85);",
      "  outline-offset: -3px;",
      "  border-radius: 6px;",
      "  animation: fednotesScanOutline 620ms ease-out forwards;",
      "}",
      "@media (prefers-reduced-motion: reduce) {",
      "  .fednotes-scan-outline {",
      "    animation: none;",
      "    outline-color: rgba(37, 99, 235, 0.55);",
      "  }",
      "}"
    ].join("\n");
    const host = doc.head || doc.documentElement || doc.body;
    if (host && typeof host.appendChild === "function") {
      host.appendChild(style);
    }
  }

  function triggerScanHighlight(target) {
    if (!isElement(target) || !target.classList) return;
    ensureHighlightStyles();
    target.classList.remove("fednotes-scan-outline");
    target.classList.add("fednotes-scan-outline");
    setTimeout(() => {
      try {
        target.classList.remove("fednotes-scan-outline");
      } catch {
        /* element removed */
      }
    }, 650);
  }

  function isFocusModeActive() {
    const doc = getDoc();
    if (!doc) return false;
    if (doc.body && doc.body.classList) {
      if (doc.body.classList.contains("focusmode") || doc.body.classList.contains("edw-focus-mode")) {
        return true;
      }
    }
    const bar = safeQuerySelector(".fm-navbar, .focusmode-header, .edw-focus-bar", doc);
    return Boolean(bar && isVisible(bar));
  }

  function exitFocusModeIfActive(stepToken) {
    if (!isFocusModeActive()) {
      return { wasActive: false, exited: false };
    }
    const exitSelectors = [
      "[data-action='close-focus-mode']",
      ".fm-navbar .close",
      ".close-focus-mode",
      "#focusmode-close",
      "button[title*='focus' i]",
      "a[title*='focus' i]",
      "button[aria-label*='focus' i]",
      ".btn-floating.btn-danger",
      "button.btn-danger.rounded-circle"
    ];
    for (const sel of exitSelectors) {
      const btn = safeQuerySelector(sel);
      if (btn && isVisible(btn) && !isDisabled(btn)) {
        if (activeFocusExitTimer) {
          clearTimeout(activeFocusExitTimer);
          activeFocusExitTimer = null;
        }
        btn.click();
        activeFocusExitTimer = setTimeout(() => {
          activeFocusExitTimer = null;
          sendRuntimeMessage({ type: "FOCUS_EXIT_SETTLED", stepToken });
        }, 800);
        return { wasActive: true, exited: true };
      }
    }
    return { wasActive: true, exited: false };
  }

  /* Stage 1: Session / Auth login check */
  function detectAuthLogin() {
    const loc = getLocation();
    const pathname = String(loc.pathname || "").toLowerCase();
    if (pathname.includes("/login")) {
      return true;
    }
    const hasVisibleBook = safeQuerySelectorAll(".book_content").some((el) => isVisible(el));
    if (hasVisibleBook) return false;
    const passwordInputs = safeQuerySelectorAll("input[type='password']");
    return passwordInputs.some((input) => isVisible(input));
  }

  /* Stage 2: Course > Lesson > Unit hierarchy extraction */
  function extractUnitTitleFallback() {
    const unitSelectors = [
      ".page-header-headings h1",
      "#page-header h1",
      ".course-content-header h1",
      "#region-main > h2",
      "#region-main > .h2"
    ];
    for (const sel of unitSelectors) {
      const el = safeQuerySelector(sel);
      if (el && readElementText(el)) {
        return readElementText(el);
      }
    }
    const doc = getDoc();
    return ((doc && doc.title) || "Federica Course")
      .replace(/\s*\|\s*LMS\s*Federica.*$/i, "")
      .trim();
  }

  function extractFromBreadcrumbContainer(container, requireVisible = false) {
    let courseName = "";
    let lessonTitle = "";
    let unitTitle = "";

    const links = safeQuerySelectorAll("a[href]", container);
    let courseLink = null;
    let bookLink = null;

    for (const link of links) {
      if (requireVisible && !isVisible(link)) continue;
      const href = String(link.getAttribute("href") || "");
      const text = readElementText(link);
      if (!text) continue;

      if (!courseLink && href.includes("/course/view.php") && !href.includes("#section-")) {
        courseLink = link;
        courseName = text;
        continue;
      }
      if (!lessonTitle && (href.includes("#section-") || href.includes("/course/section.php"))) {
        lessonTitle = text;
        continue;
      }
      if (!bookLink && href.includes("/mod/book/")) {
        bookLink = link;
        unitTitle = text;
      }
    }

    if (courseLink && !lessonTitle) {
      const items = safeQuerySelectorAll("li, .breadcrumb-item", container);
      const list = items.length > 0 ? items : links;
      const courseIdx = list.findIndex((item) => item === courseLink || isAncestorOf(item, courseLink));
      const bookIdx = bookLink
        ? list.findIndex((item) => item === bookLink || isAncestorOf(item, bookLink))
        : -1;
      if (courseIdx >= 0) {
        const endIdx = bookIdx > courseIdx ? bookIdx : list.length - 1;
        for (let i = courseIdx + 1; i < endIdx; i += 1) {
          if (requireVisible && !isVisible(list[i])) continue;
          const text = readElementText(list[i]);
          if (text && text !== courseName && text !== unitTitle) {
            lessonTitle = text;
            break;
          }
        }
      }
    }

    return { courseName, lessonTitle, unitTitle };
  }

  function extractFocusModeCourseName() {
    const bars = safeQuerySelectorAll(".fm-navbar, .edw-focus-bar, .focusmode-header");
    for (const bar of bars) {
      if (!isVisible(bar)) continue;
      const titleSelectors = [
        "a[href*='/course/view.php']",
        ".fm-course-title",
        ".fm-title",
        ".course-title",
        ".course-name",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        ".navbar-brand",
        ".title"
      ];
      for (const sel of titleSelectors) {
        const candidate = safeQuerySelector(sel, bar);
        if (!candidate) continue;
        if (safeClosest(candidate, "button, .close, .close-focus-mode")) continue;
        const text = readElementText(candidate);
        if (text && !NEXT_TEXT_REGEX.test(text) && !PREV_TEXT_REGEX.test(text)) {
          return text;
        }
      }
    }
    return "";
  }

  function extractCourseIndexLessonTitle() {
    const activeItems = safeQuerySelectorAll(
      "#theme_remui-drawers-courseindex .courseindex-item.active, .courseindex .courseindex-item.active"
    );
    for (const item of activeItems) {
      const section = safeClosest(item, ".courseindex-section");
      if (!section) continue;
      const titleSelectors = [
        ".courseindex-section-title",
        ".courseindex-section-header",
        ".courseindex-sectionname",
        ".sectionname",
        ".section-title",
        "[data-for='section_title']",
        ".courseindex-section-title a",
        "a.courseindex-link",
        "h3",
        "h4"
      ];
      for (const sel of titleSelectors) {
        const el = safeQuerySelector(sel, section);
        if (el && el !== item && !isAncestorOf(item, el)) {
          const text = readElementText(el);
          if (text) return text;
        }
      }
    }
    return "";
  }

  function extractHierarchy() {
    let courseName = "";
    let lessonTitle = "";
    let unitTitle = "";

    const breadcrumbContainers = safeQuerySelectorAll(".breadcrumb, nav[aria-label='Navigation bar'], .breadcrumbs");
    for (const container of breadcrumbContainers) {
      if (!isVisible(container)) continue;
      const found = extractFromBreadcrumbContainer(container, true);
      if (!courseName && found.courseName) courseName = found.courseName;
      if (!lessonTitle && found.lessonTitle) lessonTitle = found.lessonTitle;
      if (!unitTitle && found.unitTitle) unitTitle = found.unitTitle;
    }

    if (!courseName) {
      courseName = extractFocusModeCourseName();
    }
    if (!lessonTitle) {
      lessonTitle = extractCourseIndexLessonTitle();
    }

    // Secondary fallback to hidden breadcrumbs if Focus Mode fallbacks did not populate them
    if (!courseName || !lessonTitle || !unitTitle) {
      for (const container of breadcrumbContainers) {
        const found = extractFromBreadcrumbContainer(container, false);
        if (!courseName && found.courseName) courseName = found.courseName;
        if (!lessonTitle && found.lessonTitle) lessonTitle = found.lessonTitle;
        if (!unitTitle && found.unitTitle) unitTitle = found.unitTitle;
      }
    }

    if (!unitTitle) {
      unitTitle = extractUnitTitleFallback();
    }

    return { courseName, lessonTitle, unitTitle };
  }

  function extractUnitTitle() {
    return extractHierarchy().unitTitle;
  }

  /* Stage 3: Content root selection (visible .book_content always wins even if empty) */
  function findContentRoot(customSelector) {
    const customEl = safeQuerySelector(customSelector);
    if (customEl) return customEl;

    const bookContents = safeQuerySelectorAll(".book_content");
    for (const el of bookContents) {
      if (isVisible(el)) {
        return el;
      }
    }

    let bestEl = null;
    let bestScore = -1;
    for (const selector of CONTENT_CANDIDATE_SELECTORS) {
      if (selector === ".book_content") continue;
      const elements = safeQuerySelectorAll(selector);
      for (const el of elements) {
        if (!isVisible(el)) continue;
        const textLen = readElementText(el).length;
        if (textLen > bestScore) {
          bestScore = textLen;
          bestEl = el;
        }
      }
      if (bestEl && bestScore > 120) {
        return bestEl;
      }
    }

    const doc = getDoc();
    return bestEl || (doc ? doc.body || doc.documentElement : null);
  }

  /* Stage 4: Pre-pass on clone (video detection, accordion expansion, deduplicated interactive callouts) */
  function isAncestorOf(ancestor, node) {
    let cursor = node ? node.parentNode : null;
    while (cursor) {
      if (cursor === ancestor) return true;
      cursor = cursor.parentNode;
    }
    return false;
  }

  function expandAccordionsAndTabs(clone) {
    const doc = getDoc();
    if (!doc) return;

    const triggers = safeQuerySelectorAll(ACCORDION_TRIGGER_SELECTOR, clone);
    for (const trigger of triggers) {
      if (!trigger.parentNode) continue;
      if (safeClosest(trigger, ACCORDION_EXCLUDE_SELECTOR)) continue;
      const headingText = readElementText(trigger);
      if (!headingText) continue;

      const h4 = doc.createElement("h4");
      h4.textContent = headingText;

      const parent = trigger.parentNode;
      if (isElement(parent) && /^H[1-6]$/.test((parent.tagName || "").toUpperCase()) && parent.parentNode) {
        parent.parentNode.replaceChild(h4, parent);
      } else {
        parent.replaceChild(h4, trigger);
      }
    }

    const panels = safeQuerySelectorAll(ACCORDION_PANEL_SELECTOR, clone);
    for (const panel of panels) {
      if (safeClosest(panel, ACCORDION_EXCLUDE_SELECTOR)) continue;
      if (typeof panel.removeAttribute === "function") {
        panel.removeAttribute("aria-hidden");
        panel.removeAttribute("hidden");
      }
      if ((panel.tagName || "").toUpperCase() === "DETAILS" && typeof panel.setAttribute === "function") {
        panel.setAttribute("open", "");
      }
    }
  }

  function replaceInteractiveElements(clone, pageUrl, lang) {
    const doc = getDoc();
    if (!doc) return 0;

    const matched = [];
    const seenEls = new Set();

    for (const rule of INTERACTIVE_RULES) {
      const nodes = safeQuerySelectorAll(rule.selector, clone);
      for (const el of nodes) {
        if (seenEls.has(el)) continue;
        if (safeClosest(el, ACCORDION_EXCLUDE_SELECTOR)) continue;
        seenEls.add(el);
        matched.push({ el, kind: rule.kind });
      }
    }

    // Keep only outermost matched containers to avoid double counting nested iframes/wrappers
    const outermost = matched.filter(
      (entry) => !matched.some((other) => other.el !== entry.el && isAncestorOf(other.el, entry.el))
    );

    const isIt = lang === "it";
    const isEn = lang === "en";
    let interactiveCount = 0;

    for (const { el, kind } of outermost) {
      if (!el.parentNode) continue;
      interactiveCount += 1;

      const bq = doc.createElement("blockquote");
      bq.setAttribute("data-fednotes-interactive", "true");

      const p = doc.createElement("p");
      const strong = doc.createElement("strong");
      strong.textContent = isIt
        ? `Attività interattiva (${kind}):`
        : isEn
          ? `Interactive Activity (${kind}):`
          : `İnteraktif Etkinlik (${kind}):`;

      const link = doc.createElement("a");
      link.setAttribute("href", pageUrl);
      link.textContent = isIt ? "Apri su Federica" : isEn ? "Open on Federica" : "Federica'da Aç";

      p.appendChild(doc.createTextNode("🧩 "));
      p.appendChild(strong);
      p.appendChild(doc.createTextNode(" "));
      p.appendChild(link);
      bq.appendChild(p);

      el.parentNode.replaceChild(bq, el);
    }

    return interactiveCount;
  }

  /* Stage 5: Noise removal */
  function removeNoiseFromClone(clone) {
    for (const selector of NOISE_SELECTORS) {
      const matches = safeQuerySelectorAll(selector, clone);
      for (const node of matches) {
        if (node && typeof node.remove === "function") {
          node.remove();
        } else if (node && node.parentNode) {
          node.parentNode.removeChild(node);
        }
      }
    }

    for (const link of safeQuerySelectorAll("a", clone)) {
      if (safeClosest(link, "blockquote[data-fednotes-interactive='true']")) continue;
      const text = (link.textContent || "").trim();
      if (NAV_LINK_CLEAN_REGEX.test(text)) {
        if (typeof link.remove === "function") link.remove();
        else if (link.parentNode) link.parentNode.removeChild(link);
      }
    }
  }

  function convertTableToMarkdown(table, images) {
    const rows = safeQuerySelectorAll("tr", table);
    if (rows.length === 0) return "";

    const matrix = rows
      .map((row) => {
        const cells = safeQuerySelectorAll("th, td", row);
        return cells.map((cell) =>
          normalizeInlineText(convertChildren(cell, 0, images)).trim().replace(/\|/g, "\\|")
        );
      })
      .filter((r) => r.length > 0);

    if (matrix.length === 0) return "";

    const colCount = Math.max(...matrix.map((r) => r.length));
    const padRow = (row) => {
      const copy = [...row];
      while (copy.length < colCount) copy.push("");
      return `| ${copy.join(" | ")} |`;
    };

    const header = padRow(matrix[0]);
    const separator = `| ${Array(colCount).fill("---").join(" | ")} |`;
    const body = matrix.slice(1).map(padRow);

    return `\n\n${[header, separator, ...body].join("\n")}\n\n`;
  }

  function convertListToMarkdown(listEl, ordered, depth, images) {
    const children = Array.from(listEl.children || listEl.childNodes || []).filter(
      (c) => isElement(c) && (c.tagName || "").toUpperCase() === "LI"
    );
    const indent = "  ".repeat(depth);
    const lines = [];

    children.forEach((li, index) => {
      const marker = ordered ? `${index + 1}. ` : "- ";
      const nestedParts = [];
      let inlineContent = "";

      for (const child of Array.from(li.childNodes || [])) {
        const childTag = isElement(child) ? (child.tagName || "").toUpperCase() : "";
        if (childTag === "UL" || childTag === "OL") {
          nestedParts.push(convertListToMarkdown(child, childTag === "OL", depth + 1, images));
        } else {
          inlineContent += nodeToMarkdown(child, depth, images);
        }
      }

      const cleaned = inlineContent.replace(/\n+/g, " ").trim();
      if (cleaned || nestedParts.length > 0) {
        lines.push(`${indent}${marker}${cleaned}`);
      }
      for (const nested of nestedParts) {
        if (nested.trim()) lines.push(nested.replace(/^\n+|\n+$/g, ""));
      }
    });

    return depth === 0 ? `\n\n${lines.join("\n")}\n\n` : `\n${lines.join("\n")}`;
  }

  function convertChildren(node, depth = 0, images = []) {
    let result = "";
    for (const child of Array.from(node.childNodes || [])) {
      result += nodeToMarkdown(child, depth, images);
    }
    return result;
  }

  function nodeToMarkdown(node, depth = 0, images = []) {
    if (!node) return "";
    if (node.nodeType === TEXT_NODE) {
      return normalizeInlineText(node.textContent || "");
    }
    if (node.nodeType !== ELEMENT_NODE) {
      return "";
    }

    const tag = (node.tagName || "").toUpperCase();

    if (/^H[1-6]$/.test(tag)) {
      const level = parseInt(tag.slice(1), 10);
      const text = convertChildren(node, depth, images).trim();
      return text ? `\n\n${"#".repeat(level)} ${text}\n\n` : "";
    }

    switch (tag) {
      case "P": {
        const text = convertChildren(node, depth, images).trim();
        return text ? `\n\n${text}\n\n` : "";
      }
      case "BR":
        return "  \n";
      case "HR":
        return "\n\n---\n\n";
      case "STRONG":
      case "B": {
        const text = convertChildren(node, depth, images).trim();
        return text ? `**${text}**` : "";
      }
      case "EM":
      case "I": {
        const text = convertChildren(node, depth, images).trim();
        return text ? `*${text}*` : "";
      }
      case "CODE": {
        const text = (node.textContent || "").trim();
        return text ? `\`${text}\`` : "";
      }
      case "PRE": {
        const code = (node.textContent || "").trim();
        return code ? `\n\n\`\`\`\n${code}\n\`\`\`\n\n` : "";
      }
      case "BLOCKQUOTE": {
        const inner = convertChildren(node, depth, images).trim();
        if (!inner) return "";
        const quoted = inner
          .split("\n")
          .map((line) => `> ${line.trim()}`)
          .join("\n");
        return `\n\n${quoted}\n\n`;
      }
      case "UL":
        return convertListToMarkdown(node, false, depth, images);
      case "OL":
        return convertListToMarkdown(node, true, depth, images);
      case "A": {
        const href = resolveUrl(node.getAttribute("href"));
        const text = convertChildren(node, depth, images).trim();
        if (!href || /^javascript:/i.test(href)) return text;
        if (!text) return "";
        if (text === href) return href;
        return `[${text}](${href})`;
      }
      case "IMG": {
        const src = resolveUrl(node.getAttribute("src") || node.getAttribute("data-src"));
        if (!src || src.startsWith("data:image/gif")) return "";
        const w = parseInt(node.getAttribute("width") || "0", 10);
        const h = parseInt(node.getAttribute("height") || "0", 10);
        if (w > 0 && w < 24 && h > 0 && h < 24) return "";
        const alt = String(node.getAttribute("alt") || "").trim().replace(/[\[\]]/g, "");
        if (!images.some((img) => img.src === src)) {
          images.push({ alt, src });
        }
        return `\n\n![${alt}](${src})\n\n`;
      }
      case "TABLE":
        return convertTableToMarkdown(node, images);
      case "DIV":
      case "SECTION":
      case "ARTICLE":
      case "MAIN":
      case "FIGURE":
      case "FIGCAPTION":
      case "DETAILS": {
        const inner = convertChildren(node, depth, images);
        return inner.trim() ? `\n${inner}\n` : "";
      }
      default:
        return convertChildren(node, depth, images);
    }
  }

  function extractPageTitle(cleanedRoot, fallbackUnitTitle) {
    const heading = safeQuerySelector("h1, h2, h3", cleanedRoot);
    if (heading) {
      const text = readElementText(heading);
      if (text) return text;
    }
    return fallbackUnitTitle || extractUnitTitle();
  }

  function hashString(str) {
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i += 1) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  function buildSignature(title, text) {
    const loc = getLocation();
    const normalized = String(text || "").replace(/\s+/g, " ").trim();
    const payload = `${loc.href}::${title}::${normalized}`;
    return `${loc.pathname}#${hashString(payload)}`;
  }

  function computeProseLength(markdown) {
    const withoutCallouts = String(markdown || "").replace(/^>\s*🧩[^\n]*$/gm, "");
    const lines = withoutCallouts.split("\n");
    let skippedTitleHeading = false;
    const kept = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (!skippedTitleHeading && /^#{1,6}\s+/.test(trimmed)) {
        skippedTitleHeading = true;
        continue;
      }
      kept.push(trimmed);
    }
    return kept.join(" ").replace(/\s+/g, " ").trim().length;
  }

  function classifyPage({ isAuthLogin, hasVideo, interactiveCount, proseLength }) {
    if (isAuthLogin) return "AUTH_LOGIN";
    if (hasVideo && interactiveCount === 0 && proseLength < 30) return "VIDEO_ONLY";
    if (!hasVideo && interactiveCount > 0 && proseLength < 30) return "INTERACTIVE_ONLY";
    if (hasVideo && (proseLength >= 30 || interactiveCount > 0)) return "MIXED";
    return "PROSE";
  }

  function extractPage(customContentSelector, highlight = false, lang = "tr") {
    let selector = customContentSelector;
    let shouldHighlight = Boolean(highlight);
    let rawLang = lang;

    if (customContentSelector && typeof customContentSelector === "object") {
      selector = customContentSelector.contentSelector || "";
      shouldHighlight = Boolean(customContentSelector.highlight);
      rawLang = customContentSelector.lang;
    }
    const language = rawLang === "it" ? "it" : rawLang === "en" ? "en" : "tr";

    const pageUrl = getLocation().href;

    // Stage 1: Auth login check
    if (detectAuthLogin()) {
      const fallbackTitle = extractUnitTitleFallback();
      return {
        pageType: "AUTH_LOGIN",
        title: fallbackTitle,
        unitTitle: fallbackTitle,
        courseName: "",
        lessonTitle: "",
        url: pageUrl,
        markdown: "",
        images: [],
        hasVideo: false,
        interactiveCount: 0,
        proseLength: 0,
        signature: buildSignature("AUTH_LOGIN", pageUrl),
        isEmpty: true
      };
    }

    // Stage 2: Hierarchy extraction
    const { courseName, lessonTitle, unitTitle } = extractHierarchy();

    // Stage 3: Content root selection
    const contentRoot = findContentRoot(selector);
    if (!contentRoot) {
      return {
        pageType: "PROSE",
        title: unitTitle,
        unitTitle,
        courseName,
        lessonTitle,
        url: pageUrl,
        markdown: "",
        images: [],
        hasVideo: false,
        interactiveCount: 0,
        proseLength: 0,
        signature: buildSignature(unitTitle, ""),
        isEmpty: true
      };
    }

    // Stage 6 visual outline (applied non-destructively to live root before cloning)
    if (shouldHighlight) {
      triggerScanHighlight(contentRoot);
    }

    // Stage 4: Pre-pass on cloned root before noise removal
    const clone = contentRoot.cloneNode(true);
    const hasVideo = safeQuerySelectorAll(VIDEO_DETECT_SELECTOR, clone).length > 0;
    expandAccordionsAndTabs(clone);
    const interactiveCount = replaceInteractiveElements(clone, pageUrl, language);

    // Stage 5: Noise removal, Markdown conversion & classification
    removeNoiseFromClone(clone);
    const images = [];
    const rawMarkdown = nodeToMarkdown(clone, 0, images)
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    const title = extractPageTitle(clone, unitTitle);
    const proseLength = computeProseLength(rawMarkdown);
    const pageType = classifyPage({
      isAuthLogin: false,
      hasVideo,
      interactiveCount,
      proseLength
    });
    const isEmpty = !hasVideo && interactiveCount === 0 && proseLength < 15;
    const signature = buildSignature(title, `${pageType}::${rawMarkdown}`);

    return {
      pageType,
      title,
      unitTitle,
      courseName,
      lessonTitle,
      url: pageUrl,
      markdown: rawMarkdown,
      images,
      hasVideo,
      interactiveCount,
      proseLength,
      signature,
      isEmpty
    };
  }

  /* Stage 6: Chapter-level Next button lookup (never scrolls, excludes Focus Mode bar) */
  function findNextButton(customNextSelector) {
    const customEl = safeQuerySelector(customNextSelector);
    if (customEl && isVisible(customEl) && !isDisabled(customEl)) {
      return customEl;
    }

    // 1. Highest priority: Moodle Book chapter-level Next link
    for (const selector of BOOK_CHAPTER_NEXT_SELECTORS) {
      const candidates = safeQuerySelectorAll(selector);
      for (const el of candidates) {
        if (!isVisible(el) || isDisabled(el)) continue;
        if (safeClosest(el, IGNORED_CLICKABLE_ANCESTOR)) continue;
        const label = (
          readElementText(el) ||
          el.getAttribute("title") ||
          el.getAttribute("aria-label") ||
          ""
        ).trim();
        if (PREV_TEXT_REGEX.test(label)) continue;
        if (
          NEXT_TEXT_REGEX.test(label) ||
          /next|avanti|sonraki|successivo/i.test(label) ||
          (el.classList && el.classList.contains("booknext")) ||
          safeQuerySelector(".fa-chevron-right, .fa-arrow-right, .icon[title*='Next' i], img[alt*='Next' i]", el)
        ) {
          return el;
        }
      }
    }

    // 2. Standard LMS Next selectors outside Focus Mode / header bars
    for (const selector of NEXT_SELECTORS) {
      const candidates = safeQuerySelectorAll(selector);
      for (const el of candidates) {
        if (!isVisible(el) || isDisabled(el)) continue;
        if (safeClosest(el, IGNORED_CLICKABLE_ANCESTOR)) continue;
        return el;
      }
    }

    // 3. Scoped text fallback inside content/chapter navigation containers
    for (const containerSelector of NEXT_CONTAINER_SELECTORS) {
      const containers = safeQuerySelectorAll(containerSelector);
      for (const container of containers) {
        const clickables = safeQuerySelectorAll("a, button, [role='button']", container);
        for (const el of clickables) {
          if (!isVisible(el) || isDisabled(el)) continue;
          if (safeClosest(el, IGNORED_CLICKABLE_ANCESTOR)) continue;
          const text = (
            readElementText(el) ||
            el.getAttribute("aria-label") ||
            el.getAttribute("title") ||
            ""
          ).trim();
          if (NEXT_TEXT_REGEX.test(text)) {
            return el;
          }
        }
      }
    }

    return null;
  }

  function cleanupNextObserver() {
    if (activeNextObserver) {
      try {
        activeNextObserver.disconnect();
      } catch {
        /* ignore */
      }
      activeNextObserver = null;
    }
    if (activeNextSettleTimer) {
      clearTimeout(activeNextSettleTimer);
      activeNextSettleTimer = null;
    }
    if (activeNextTimeout) {
      clearTimeout(activeNextTimeout);
      activeNextTimeout = null;
    }
  }

  function startNextPageObserver({ contentSelector, previousSignature, stepToken }) {
    cleanupNextObserver();
    const doc = getDoc();
    const ObserverCtor = (getWin() && getWin().MutationObserver) || root.MutationObserver;
    if (!doc || typeof ObserverCtor !== "function") return;
    const observeTarget = doc.body || doc.documentElement;
    if (!observeTarget) return;

    const scheduleCheck = () => {
      if (activeNextSettleTimer) clearTimeout(activeNextSettleTimer);
      activeNextSettleTimer = setTimeout(() => {
        activeNextSettleTimer = null;
        try {
          const snapshot = extractPage(contentSelector, false);
          if (!snapshot || snapshot.signature === previousSignature) return;
          if (snapshot.isEmpty && snapshot.pageType === "PROSE") return;
          cleanupNextObserver();
          sendRuntimeMessage({
            type: "NEXT_PAGE_SETTLED",
            stepToken,
            signature: snapshot.signature
          });
        } catch {
          /* ignore transient DOM errors */
        }
      }, 300);
    };

    activeNextObserver = new ObserverCtor(() => {
      scheduleCheck();
    });

    try {
      activeNextObserver.observe(observeTarget, {
        childList: true,
        subtree: true,
        characterData: true
      });
    } catch {
      cleanupNextObserver();
      return;
    }

    activeNextTimeout = setTimeout(() => {
      cleanupNextObserver();
    }, 4000);
  }

  function handleContentMessage(message) {
    if (!message || !message.type) return undefined;

    if (message.type === "PING") {
      return { ok: true };
    }

    if (message.type === "EXIT_FOCUS_MODE") {
      return exitFocusModeIfActive(message.stepToken);
    }

    if (message.type === "EXTRACT_PAGE") {
      return extractPage(message.contentSelector, Boolean(message.highlight), message.lang || "tr");
    }

    if (message.type === "GET_SIGNATURE") {
      const extracted = extractPage(message.contentSelector, false, message.lang || "tr");
      return {
        signature: extracted.signature,
        url: extracted.url,
        title: extracted.title,
        pageType: extracted.pageType,
        isEmpty: extracted.isEmpty
      };
    }

    if (message.type === "CLICK_NEXT") {
      const btn = findNextButton(message.nextSelector);
      if (!btn) {
        return { clicked: false, reason: "NO_NEXT_BUTTON" };
      }
      startNextPageObserver({
        contentSelector: message.contentSelector || "",
        previousSignature: message.previousSignature || "",
        stepToken: message.stepToken
      });
      btn.click();
      return { clicked: true };
    }

    return undefined;
  }

  const extApi = getExtApi();
  if (extApi && extApi.runtime && extApi.runtime.onMessage && !root.__federicaNotesLoaded) {
    root.__federicaNotesLoaded = true;
    extApi.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || !message.type) return false;
      const result = handleContentMessage(message);
      if (result === undefined) return false;
      sendResponse(result);
      return false;
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      extractPage,
      extractHierarchy,
      extractUnitTitle,
      extractPageTitle,
      findContentRoot,
      findNextButton,
      isFocusModeActive,
      exitFocusModeIfActive,
      detectAuthLogin,
      classifyPage,
      computeProseLength,
      triggerScanHighlight,
      handleContentMessage,
      buildSignature,
      hashString,
      cleanupNextObserver
    };
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
