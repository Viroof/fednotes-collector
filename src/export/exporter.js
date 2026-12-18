(() => {
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
      let c = i;
      for (let k = 0; k < 8; k += 1) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function writeUint16LE(buf, offset, val) {
    buf[offset] = val & 0xff;
    buf[offset + 1] = (val >>> 8) & 0xff;
  }

  function writeUint32LE(buf, offset, val) {
    buf[offset] = val & 0xff;
    buf[offset + 1] = (val >>> 8) & 0xff;
    buf[offset + 2] = (val >>> 16) & 0xff;
    buf[offset + 3] = (val >>> 24) & 0xff;
  }

  function createZipStore(entries) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.name);
      const dataBytes =
        typeof entry.content === "string" ? encoder.encode(entry.content) : entry.content;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const localHeader = new Uint8Array(30 + nameBytes.length);
      writeUint32LE(localHeader, 0, 0x04034b50);
      writeUint16LE(localHeader, 4, 20);
      writeUint16LE(localHeader, 6, 0x0800);
      writeUint16LE(localHeader, 8, 0);
      writeUint16LE(localHeader, 10, 0);
      writeUint16LE(localHeader, 12, 0);
      writeUint32LE(localHeader, 14, crc);
      writeUint32LE(localHeader, 18, size);
      writeUint32LE(localHeader, 22, size);
      writeUint16LE(localHeader, 26, nameBytes.length);
      writeUint16LE(localHeader, 28, 0);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      const centralHeader = new Uint8Array(46 + nameBytes.length);
      writeUint32LE(centralHeader, 0, 0x02014b50);
      writeUint16LE(centralHeader, 4, 20);
      writeUint16LE(centralHeader, 6, 20);
      writeUint16LE(centralHeader, 8, 0x0800);
      writeUint16LE(centralHeader, 10, 0);
      writeUint16LE(centralHeader, 12, 0);
      writeUint16LE(centralHeader, 14, 0);
      writeUint32LE(centralHeader, 16, crc);
      writeUint32LE(centralHeader, 20, size);
      writeUint32LE(centralHeader, 24, size);
      writeUint16LE(centralHeader, 28, nameBytes.length);
      writeUint16LE(centralHeader, 30, 0);
      writeUint16LE(centralHeader, 32, 0);
      writeUint16LE(centralHeader, 34, 0);
      writeUint16LE(centralHeader, 36, 0);
      writeUint32LE(centralHeader, 38, 0);
      writeUint32LE(centralHeader, 42, offset);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + dataBytes.length;
    }

    const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
    const eocd = new Uint8Array(22);
    writeUint32LE(eocd, 0, 0x06054b50);
    writeUint16LE(eocd, 4, 0);
    writeUint16LE(eocd, 6, 0);
    writeUint16LE(eocd, 8, entries.length);
    writeUint16LE(eocd, 10, entries.length);
    writeUint32LE(eocd, 12, centralSize);
    writeUint32LE(eocd, 16, offset);
    writeUint16LE(eocd, 20, 0);

    const totalSize = offset + centralSize + eocd.length;
    const output = new Uint8Array(totalSize);
    let cursor = 0;
    for (const part of [...localParts, ...centralParts, eocd]) {
      output.set(part, cursor);
      cursor += part.length;
    }
    return output;
  }

  function escapeXml(str) {
    return String(str)
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function isSafeHttpUrl(url) {
    if (typeof url !== "string") return false;
    const trimmed = url.trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  function parseInlineTokens(text) {
    const source = String(text || "");
    const tokens = [];
    const regex =
      /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\))/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(source)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: "text", text: source.slice(lastIndex, match.index) });
      }
      const raw = match[0];
      if (raw.startsWith("**") && raw.endsWith("**")) {
        tokens.push({ type: "bold", text: raw.slice(2, -2) });
      } else if (raw.startsWith("*") && raw.endsWith("*")) {
        tokens.push({ type: "italic", text: raw.slice(1, -1) });
      } else if (raw.startsWith("`") && raw.endsWith("`")) {
        tokens.push({ type: "code", text: raw.slice(1, -1) });
      } else if (raw.startsWith("![")) {
        const inner = raw.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (inner) {
          const alt = inner[1];
          const url = inner[2].trim();
          tokens.push({
            type: "image",
            alt,
            url,
            safeUrl: isSafeHttpUrl(url) ? url : null
          });
        } else {
          tokens.push({ type: "text", text: raw });
        }
      } else if (raw.startsWith("[")) {
        const inner = raw.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (inner) {
          const label = inner[1];
          const url = inner[2].trim();
          tokens.push({
            type: "link",
            text: label,
            url,
            safeUrl: isSafeHttpUrl(url) ? url : null
          });
        } else {
          tokens.push({ type: "text", text: raw });
        }
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < source.length) {
      tokens.push({ type: "text", text: source.slice(lastIndex) });
    }
    return tokens;
  }

  function isTableSeparatorLine(line) {
    const trimmed = String(line || "").trim();
    if (!trimmed || !trimmed.includes("-")) return false;
    const stripped = trimmed.replace(/^\|/, "").replace(/\|$/, "");
    const parts = stripped.split("|").map((p) => p.trim());
    if (parts.length === 0) return false;
    return parts.every((p) => /^:?-{3,}:?$/.test(p));
  }

  function splitPipeRow(line) {
    let trimmed = String(line || "").trim();
    if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
    if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);

    const cells = [];
    let current = "";
    for (let i = 0; i < trimmed.length; i += 1) {
      if (trimmed[i] === "\\" && trimmed[i + 1] === "|") {
        current += "|";
        i += 1;
      } else if (trimmed[i] === "|") {
        cells.push(current.trim());
        current = "";
      } else {
        current += trimmed[i];
      }
    }
    cells.push(current.trim());
    return cells;
  }

  function parseTableAlignments(separatorLine) {
    return splitPipeRow(separatorLine).map((cell) => {
      const starts = cell.startsWith(":");
      const ends = cell.endsWith(":");
      if (starts && ends) return "center";
      if (ends) return "right";
      return "left";
    });
  }

  function measureIndent(rawLine) {
    let spaces = 0;
    for (let i = 0; i < rawLine.length; i += 1) {
      const ch = rawLine[i];
      if (ch === " ") spaces += 1;
      else if (ch === "\t") spaces += 2;
      else break;
    }
    return spaces;
  }

  function matchListLine(rawLine) {
    const indent = measureIndent(rawLine);
    const rest = rawLine.slice(rawLine.search(/\S|$/));
    const ul = rest.match(/^[-*+]\s+(.*)$/);
    if (ul) {
      return { indent, ordered: false, marker: "•", text: ul[1] };
    }
    const ol = rest.match(/^(\d+\.)\s+(.*)$/);
    if (ol) {
      return { indent, ordered: true, marker: ol[1], text: ol[2] };
    }
    return null;
  }

  function parseMarkdownBlocks(markdown) {
    const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
    const blocks = [];
    let i = 0;

    while (i < lines.length) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      // Fenced code block
      if (trimmed.startsWith("```")) {
        const language = trimmed.slice(3).trim();
        const codeLines = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length && lines[i].trim().startsWith("```")) {
          i += 1;
        }
        blocks.push({
          type: "code",
          language,
          text: codeLines.join("\n")
        });
        continue;
      }

      // Horizontal rule
      if (/^(?:---|\*\*\*|___)$/.test(trimmed)) {
        blocks.push({ type: "hr" });
        i += 1;
        continue;
      }

      // Heading
      const headingMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = headingMatch[2].trim();
        blocks.push({
          type: "heading",
          level,
          text,
          tokens: parseInlineTokens(text)
        });
        i += 1;
        continue;
      }

      // Pipe table
      if (
        trimmed.includes("|") &&
        i + 1 < lines.length &&
        isTableSeparatorLine(lines[i + 1])
      ) {
        const headerTexts = splitPipeRow(trimmed);
        const alignments = parseTableAlignments(lines[i + 1]);
        i += 2;
        const rawRows = [];
        while (i < lines.length) {
          const rowLine = lines[i].trim();
          if (!rowLine || !rowLine.includes("|")) break;
          rawRows.push(splitPipeRow(rowLine));
          i += 1;
        }
        const colCount = Math.max(
          headerTexts.length,
          alignments.length,
          ...rawRows.map((r) => r.length),
          1
        );
        const normAlignments = Array.from({ length: colCount }, (_, idx) => alignments[idx] || "left");
        const headers = Array.from({ length: colCount }, (_, idx) => {
          const cellText = headerTexts[idx] || "";
          return {
            text: cellText,
            tokens: parseInlineTokens(cellText),
            align: normAlignments[idx]
          };
        });
        const rows = rawRows.map((r) =>
          Array.from({ length: colCount }, (_, idx) => {
            const cellText = r[idx] || "";
            return {
              text: cellText,
              tokens: parseInlineTokens(cellText),
              align: normAlignments[idx]
            };
          })
        );
        blocks.push({
          type: "table",
          alignments: normAlignments,
          headers,
          rows
        });
        continue;
      }

      // Blockquote (group consecutive > lines)
      if (trimmed.startsWith(">")) {
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i += 1;
        }
        const fullText = quoteLines.join("\n").trim();
        const isInteractiveCallout = fullText.includes("🧩");
        blocks.push({
          type: "blockquote",
          isInteractiveCallout,
          text: fullText,
          lines: quoteLines,
          lineTokens: quoteLines.map((l) => parseInlineTokens(l)),
          tokens: parseInlineTokens(fullText)
        });
        continue;
      }

      // Lists (indent-aware nested ul/ol)
      const firstList = matchListLine(rawLine);
      if (firstList) {
        const items = [];
        const indentStack = [firstList.indent];
        const baseOrdered = firstList.ordered;

        while (i < lines.length) {
          const matched = matchListLine(lines[i]);
          if (!matched) break;
          // Start a new list block if top-level switches between ul and ol
          if (
            items.length > 0 &&
            matched.indent <= indentStack[0] &&
            matched.ordered !== baseOrdered
          ) {
            break;
          }

          let level = 0;
          if (matched.indent > indentStack[indentStack.length - 1]) {
            indentStack.push(matched.indent);
            level = indentStack.length - 1;
          } else {
            while (indentStack.length > 1 && matched.indent < indentStack[indentStack.length - 1]) {
              indentStack.pop();
            }
            if (matched.indent > indentStack[indentStack.length - 1]) {
              indentStack.push(matched.indent);
            }
            level = indentStack.length - 1;
          }

          items.push({
            text: matched.text,
            tokens: parseInlineTokens(matched.text),
            indent: matched.indent,
            level,
            ordered: matched.ordered,
            marker: matched.marker
          });
          i += 1;
        }

        blocks.push({
          type: "list",
          ordered: baseOrdered,
          items
        });
        continue;
      }

      // Paragraph
      blocks.push({
        type: "paragraph",
        text: trimmed,
        tokens: parseInlineTokens(trimmed)
      });
      i += 1;
    }

    return blocks;
  }

  function tokensToWordRuns(tokens, defaultBold = false) {
    if (!Array.isArray(tokens) || tokens.length === 0) {
      return "";
    }
    return tokens
      .map((tok) => {
        let text = "";
        let bold = defaultBold;
        let italic = false;
        let code = false;

        if (tok.type === "bold") {
          text = tok.text;
          bold = true;
        } else if (tok.type === "italic") {
          text = tok.text;
          italic = true;
        } else if (tok.type === "code") {
          text = tok.text;
          code = true;
        } else if (tok.type === "image") {
          const label = tok.alt || "Image";
          text = tok.safeUrl ? `[${label}: ${tok.safeUrl}]` : `[${label}]`;
          italic = true;
        } else if (tok.type === "link") {
          text = tok.safeUrl ? `${tok.text} (${tok.safeUrl})` : tok.text;
        } else {
          text = tok.text || "";
        }

        const props = [];
        if (code) props.push('<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>');
        if (bold) props.push("<w:b/>");
        if (italic) props.push("<w:i/>");
        const rPr = props.length ? `<w:rPr>${props.join("")}</w:rPr>` : "";
        return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
      })
      .join("");
  }

  function alignToWordJc(align) {
    if (align === "center") return "center";
    if (align === "right") return "right";
    return "left";
  }

  function buildTableWordXml(block) {
    const colCount = Math.max(block.headers.length, 1);
    const totalWidth = 9360;
    const colWidth = Math.max(600, Math.floor(totalWidth / colCount));

    const gridCols = Array.from(
      { length: colCount },
      () => `<w:gridCol w:w="${colWidth}"/>`
    ).join("");

    const tblPr = `<w:tblPr>
      <w:tblW w:w="${totalWidth}" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
      </w:tblBorders>
      <w:tblCellMar>
        <w:top w:w="80" w:type="dxa"/>
        <w:left w:w="120" w:type="dxa"/>
        <w:bottom w:w="80" w:type="dxa"/>
        <w:right w:w="120" w:type="dxa"/>
      </w:tblCellMar>
    </w:tblPr>`;

    const buildCell = (cell, isHeader) => {
      const jc = alignToWordJc(cell.align);
      const fill = isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="EFF6FF"/>' : "";
      const runs = tokensToWordRuns(cell.tokens, isHeader);
      return `<w:tc><w:tcPr><w:tcW w:w="${colWidth}" w:type="dxa"/>${fill}</w:tcPr><w:p><w:pPr><w:jc w:val="${jc}"/></w:pPr>${runs}</w:p></w:tc>`;
    };

    const headerRow = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${block.headers
      .map((cell) => buildCell(cell, true))
      .join("")}</w:tr>`;

    const dataRows = block.rows
      .map((row) => `<w:tr>${row.map((cell) => buildCell(cell, false)).join("")}</w:tr>`)
      .join("");

    return `<w:tbl>${tblPr}<w:tblGrid>${gridCols}</w:tblGrid>${headerRow}${dataRows}</w:tbl>`;
  }

  function markdownToWordXml(markdown) {
    const parsedBlocks = parseMarkdownBlocks(markdown);
    const xmlBlocks = [];

    for (const block of parsedBlocks) {
      if (block.type === "heading") {
        const level = Math.min(Math.max(block.level, 1), 4);
        xmlBlocks.push(
          `<w:p><w:pPr><w:pStyle w:val="Heading${level}"/></w:pPr>${tokensToWordRuns(block.tokens)}</w:p>`
        );
      } else if (block.type === "hr") {
        xmlBlocks.push(
          `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CBD5E1"/></w:pBdr></w:pPr></w:p>`
        );
      } else if (block.type === "code") {
        const codeLines = block.text.split("\n");
        for (const cl of codeLines) {
          xmlBlocks.push(
            `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/><w:ind w:left="240"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/></w:rPr><w:t xml:space="preserve">${escapeXml(
              cl
            )}</w:t></w:r></w:p>`
          );
        }
      } else if (block.type === "table") {
        xmlBlocks.push(buildTableWordXml(block));
      } else if (block.type === "blockquote") {
        const borderColor = block.isInteractiveCallout ? "7C3AED" : "3B82F6";
        const fillColor = block.isInteractiveCallout ? "F5F3FF" : "EFF6FF";
        const linesToRender = block.lineTokens && block.lineTokens.length > 0 ? block.lineTokens : [block.tokens];
        for (const lineToks of linesToRender) {
          xmlBlocks.push(
            `<w:p><w:pPr><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="${borderColor}"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="${fillColor}"/><w:ind w:left="240"/></w:pPr>${tokensToWordRuns(
              lineToks
            )}</w:p>`
          );
        }
      } else if (block.type === "list") {
        for (const item of block.items) {
          const leftTwips = 360 * (item.level + 1);
          const prefix = item.ordered ? `${item.marker} ` : "• ";
          const prefixRun = `<w:r><w:t xml:space="preserve">${escapeXml(prefix)}</w:t></w:r>`;
          xmlBlocks.push(
            `<w:p><w:pPr><w:ind w:left="${leftTwips}" w:hanging="240"/></w:pPr>${prefixRun}${tokensToWordRuns(
              item.tokens
            )}</w:p>`
          );
        }
      } else if (block.type === "paragraph") {
        xmlBlocks.push(`<w:p>${tokensToWordRuns(block.tokens)}</w:p>`);
      }
    }

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${xmlBlocks.join("\n    ")}
    <w:sectPr/>
  </w:body>
</w:document>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="36"/><w:szCs w:val="36"/><w:color w:val="1E3A8A"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="30"/><w:szCs w:val="30"/><w:color w:val="1E40AF"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading4">
    <w:name w:val="heading 4"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>
  </w:style>
</w:styles>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

    const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

    const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    return createZipStore([
      { name: "[Content_Types].xml", content: contentTypesXml },
      { name: "_rels/.rels", content: relsXml },
      { name: "word/_rels/document.xml.rels", content: docRelsXml },
      { name: "word/styles.xml", content: stylesXml },
      { name: "word/document.xml", content: documentXml }
    ]);
  }

  function buildDocxBlob(markdown) {
    const bytes = markdownToWordXml(markdown);
    return new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
  }

  const api = {
    isSafeHttpUrl,
    parseInlineTokens,
    parseMarkdownBlocks,
    markdownToWordXml,
    buildDocxBlob
  };

  globalThis.FedericaExporter = api;
  globalThis.FEDERICA_EXPORTER = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
