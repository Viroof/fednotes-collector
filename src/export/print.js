(() => {
  "use strict";

  const activeObjectUrls = [];

  function revokeObjectUrls() {
    while (activeObjectUrls.length > 0) {
      try {
        URL.revokeObjectURL(activeObjectUrls.pop());
      } catch {
        // Ignore revocation errors during unload
      }
    }
  }

  function createFigureElement(token, doc) {
    const figure = doc.createElement("figure");
    figure.className = "md-figure";

    const img = doc.createElement("img");
    img.setAttribute("data-auth-src", token.safeUrl);
    img.setAttribute("alt", token.alt || "");
    figure.appendChild(img);

    if (token.alt) {
      const caption = doc.createElement("figcaption");
      caption.textContent = token.alt;
      figure.appendChild(caption);
    }

    return figure;
  }

  function appendInlineTokens(parent, tokens, doc) {
    if (!Array.isArray(tokens)) return;

    for (const tok of tokens) {
      if (!tok) continue;
      if (tok.type === "bold") {
        const strong = doc.createElement("strong");
        strong.textContent = tok.text || "";
        parent.appendChild(strong);
      } else if (tok.type === "italic") {
        const em = doc.createElement("em");
        em.textContent = tok.text || "";
        parent.appendChild(em);
      } else if (tok.type === "code") {
        const code = doc.createElement("code");
        code.textContent = tok.text || "";
        parent.appendChild(code);
      } else if (tok.type === "link") {
        if (tok.safeUrl) {
          const a = doc.createElement("a");
          a.setAttribute("href", tok.safeUrl);
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener noreferrer");
          a.textContent = tok.text || "";
          parent.appendChild(a);
        } else {
          parent.appendChild(doc.createTextNode(tok.text || ""));
        }
      } else if (tok.type === "image") {
        if (tok.safeUrl) {
          parent.appendChild(createFigureElement(tok, doc));
        } else {
          parent.appendChild(doc.createTextNode(`[${tok.alt || "Image"}]`));
        }
      } else {
        parent.appendChild(doc.createTextNode(tok.text || ""));
      }
    }
  }

  function buildListElement(block, doc) {
    const rootList = doc.createElement(block.ordered ? "ol" : "ul");
    const stack = [{ level: 0, listEl: rootList, lastLi: null }];

    for (const item of block.items || []) {
      const targetLevel = Math.max(0, Number(item.level) || 0);

      while (stack.length - 1 < targetLevel) {
        const top = stack[stack.length - 1];
        const nested = doc.createElement(item.ordered ? "ol" : "ul");
        if (top.lastLi) {
          top.lastLi.appendChild(nested);
        } else {
          top.listEl.appendChild(nested);
        }
        stack.push({ level: stack.length, listEl: nested, lastLi: null });
      }

      while (stack.length - 1 > targetLevel) {
        stack.pop();
      }

      const current = stack[stack.length - 1];
      const li = doc.createElement("li");
      appendInlineTokens(li, item.tokens, doc);
      current.listEl.appendChild(li);
      current.lastLi = li;
    }

    return rootList;
  }

  function buildTableElement(block, doc) {
    const table = doc.createElement("table");
    const thead = doc.createElement("thead");
    const headTr = doc.createElement("tr");

    for (const headerCell of block.headers || []) {
      const th = doc.createElement("th");
      if (headerCell.align && headerCell.align !== "left") {
        th.style.textAlign = headerCell.align;
      }
      appendInlineTokens(th, headerCell.tokens, doc);
      headTr.appendChild(th);
    }
    thead.appendChild(headTr);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    for (const row of block.rows || []) {
      const tr = doc.createElement("tr");
      for (const cell of row) {
        const td = doc.createElement("td");
        if (cell.align && cell.align !== "left") {
          td.style.textAlign = cell.align;
        }
        appendInlineTokens(td, cell.tokens, doc);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    return table;
  }

  function renderMarkdownToElement(container, markdown, exporter = globalThis.FedericaExporter, doc = document) {
    const blocks = exporter.parseMarkdownBlocks(markdown || "");
    const nodes = [];

    for (const block of blocks) {
      if (block.type === "heading") {
        const level = Math.min(Math.max(block.level || 1, 1), 6);
        const heading = doc.createElement(`h${level}`);
        appendInlineTokens(heading, block.tokens, doc);
        nodes.push(heading);
      } else if (block.type === "hr") {
        nodes.push(doc.createElement("hr"));
      } else if (block.type === "code") {
        const pre = doc.createElement("pre");
        const code = doc.createElement("code");
        code.textContent = block.text || "";
        pre.appendChild(code);
        nodes.push(pre);
      } else if (block.type === "blockquote") {
        const bq = doc.createElement("blockquote");
        if (block.isInteractiveCallout) {
          bq.className = "interactive-callout";
        }
        const lineTokensList =
          Array.isArray(block.lineTokens) && block.lineTokens.length > 0
            ? block.lineTokens
            : [block.tokens || []];
        for (const lineTokens of lineTokensList) {
          const p = doc.createElement("p");
          appendInlineTokens(p, lineTokens, doc);
          bq.appendChild(p);
        }
        nodes.push(bq);
      } else if (block.type === "table") {
        nodes.push(buildTableElement(block, doc));
      } else if (block.type === "list") {
        nodes.push(buildListElement(block, doc));
      } else if (block.type === "paragraph") {
        if (
          Array.isArray(block.tokens) &&
          block.tokens.length === 1 &&
          block.tokens[0].type === "image" &&
          block.tokens[0].safeUrl
        ) {
          nodes.push(createFigureElement(block.tokens[0], doc));
        } else {
          const p = doc.createElement("p");
          appendInlineTokens(p, block.tokens, doc);
          nodes.push(p);
        }
      }
    }

    container.replaceChildren(...nodes);
    return nodes;
  }

  function isFedericaImageUrl(src) {
    if (globalThis.FEDNOTES_SHARED && typeof globalThis.FEDNOTES_SHARED.isFedericaUrl === "function") {
      return globalThis.FEDNOTES_SHARED.isFedericaUrl(src);
    }
    if (typeof src !== "string") return false;
    try {
      const parsed = new URL(src.trim());
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
      const host = parsed.hostname.toLowerCase();
      return host === "federica.eu" || host.endsWith(".federica.eu");
    } catch {
      return false;
    }
  }

  async function loadAuthenticatedImages(contentEl) {
    const imgs = Array.from(contentEl.querySelectorAll("img[data-auth-src]"));
    await Promise.all(
      imgs.map(async (img) => {
        const src = img.getAttribute("data-auth-src");
        if (!src || !isFedericaImageUrl(src)) return;
        try {
          const res = await fetch(src, { credentials: "include" });
          if (!res.ok) return;
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          activeObjectUrls.push(objUrl);
          img.setAttribute("src", objUrl);
        } catch {
          // Leave broken image gracefully if unreachable
        }
      })
    );
  }

  async function initPrintPage(deps = {}) {
    const compat = deps.compat || globalThis.FEDNOTES_COMPAT;
    const exporter = deps.exporter || globalThis.FedericaExporter;
    const doc = deps.document || (typeof document !== "undefined" ? document : null);
    const win = deps.window || (typeof window !== "undefined" ? window : null);

    if (!doc || !compat || !exporter) return;

    const contentEl = doc.getElementById("content");
    const toolbarInfo = doc.getElementById("toolbarInfo");
    const printBtn = doc.getElementById("printBtn");
    if (!contentEl) return;

    if (printBtn && win) {
      printBtn.addEventListener("click", () => {
        win.print();
      });
    }

    if (win) {
      win.addEventListener("beforeunload", revokeObjectUrls);
    }

    const data = await compat.storageLocalGet("printPayload");
    const payload = data && data.printPayload;
    await compat.storageLocalRemove("printPayload");

    if (!payload) {
      contentEl.textContent = "No content to export.";
      return;
    }

    const lang = payload.language === "it" ? "it" : payload.language === "en" ? "en" : "tr";
    const printStrings = {
      tr: {
        btn: "PDF Olarak Kaydet / Yazdır",
        loading: "PDF için görseller yükleniyor...",
        ready: "Hazır! Açılan pencerede hedef olarak 'PDF olarak kaydet' seçin."
      },
      en: {
        btn: "Save as PDF / Print",
        loading: "Loading images for PDF...",
        ready: "Ready! Choose 'Save to PDF' in the print dialog."
      },
      it: {
        btn: "Salva come PDF / Stampa",
        loading: "Caricamento immagini per il PDF...",
        ready: "Pronto! Scegli 'Salva come PDF' nella finestra di stampa."
      }
    }[lang];

    doc.documentElement.lang = lang;
    doc.title = payload.title || "FedNotes Collector";
    if (printBtn) {
      printBtn.textContent = printStrings.btn;
    }
    if (toolbarInfo) {
      toolbarInfo.textContent = printStrings.loading;
    }

    renderMarkdownToElement(contentEl, payload.markdown || "", exporter, doc);
    await loadAuthenticatedImages(contentEl);

    if (toolbarInfo) {
      toolbarInfo.textContent = printStrings.ready;
    }

    if (win && typeof win.print === "function" && deps.autoPrint !== false) {
      setTimeout(() => {
        win.print();
      }, 250);
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      renderMarkdownToElement,
      loadAuthenticatedImages,
      initPrintPage,
      revokeObjectUrls
    };
  }

  if (typeof document !== "undefined" && document.getElementById("content")) {
    initPrintPage();
  }
})();
