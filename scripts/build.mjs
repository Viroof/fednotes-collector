#!/usr/bin/env node
/**
 * Zero-dependency dual-browser (Chrome & Firefox MV3) build, static audit,
 * and ZIP packaging script for FedNotes Collector.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateRawSync } from "node:zlib";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const REQUIRED_ICON_SIZES = [16, 48, 128];
const REQUIRED_ICON_PATHS = REQUIRED_ICON_SIZES.map((s) => `icons/icon-${s}.png`);

const FORBIDDEN_DOM_PATTERNS = [
  { label: ".innerHTML assignment", regex: /\.innerHTML\s*=/g },
  { label: ".outerHTML assignment", regex: /\.outerHTML\s*=/g },
  { label: "insertAdjacentHTML call", regex: /\binsertAdjacentHTML\s*\(/g },
  { label: "document.write call", regex: /\bdocument\.write(?:ln)?\s*\(/g },
];

const REGEX_PRECEDING_KEYWORDS = new Set([
  "return",
  "case",
  "throw",
  "in",
  "of",
  "typeof",
  "void",
  "delete",
  "new",
  "else",
  "do",
  "yield",
  "await",
  "instanceof",
]);

const REGEX_PRECEDING_CHARS = new Set([
  "(",
  "[",
  "{",
  ",",
  ";",
  ":",
  "=",
  "!",
  "?",
  "&",
  "|",
  "^",
  "~",
  "+",
  "-",
  "*",
  "%",
  "<",
  ">",
]);

// Precomputed IEEE 802.3 CRC32 lookup table
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Strips comments from JS or HTML source code while preserving line breaks
 * and avoiding false stripping inside strings, template literals, or regex literals.
 *
 * @param {string} source
 * @param {string} [extOrPath=".js"]
 * @returns {string}
 */
export function stripComments(source, extOrPath = ".js") {
  const lower = String(extOrPath || ".js").toLowerCase();
  if (
    lower === "html" ||
    lower === ".html" ||
    lower === "htm" ||
    lower === ".htm" ||
    lower.endsWith(".html") ||
    lower.endsWith(".htm")
  ) {
    return source.replace(/<!--[\s\S]*?-->/g, (match) => match.replace(/[^\n]/g, ""));
  }

  const len = source.length;
  let out = "";
  let i = 0;
  let canStartRegex = true;
  const templateBraceStack = [];

  while (i < len) {
    const ch = source[i];
    const next = i + 1 < len ? source[i + 1] : "";

    // Single-line comment
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < len && source[i] !== "\n") {
        i++;
      }
      continue;
    }

    // Block comment (preserve newlines for accurate line numbering)
    if (ch === "/" && next === "*") {
      out += " ";
      i += 2;
      while (i < len) {
        if (source[i] === "*" && i + 1 < len && source[i + 1] === "/") {
          i += 2;
          break;
        }
        if (source[i] === "\n") {
          out += "\n";
        }
        i++;
      }
      continue;
    }

    // Single or double quoted string literal
    if (ch === "'" || ch === '"') {
      const quote = ch;
      out += ch;
      i++;
      while (i < len) {
        const c = source[i];
        out += c;
        i++;
        if (c === "\\" && i < len) {
          out += source[i];
          i++;
          continue;
        }
        if (c === quote || c === "\n") {
          break;
        }
      }
      canStartRegex = false;
      continue;
    }

    // Template literal
    if (ch === "`") {
      out += ch;
      i++;
      i = scanTemplatePart(source, i, (chunk) => {
        out += chunk;
      }, templateBraceStack);
      canStartRegex = templateBraceStack.length > 0;
      continue;
    }

    // Closing brace that may resume an active template literal
    if (ch === "}" && templateBraceStack.length > 0) {
      const top = templateBraceStack[templateBraceStack.length - 1];
      if (top === 1) {
        templateBraceStack.pop();
        out += ch;
        i++;
        i = scanTemplatePart(source, i, (chunk) => {
          out += chunk;
        }, templateBraceStack);
        canStartRegex = templateBraceStack.length > 0;
        continue;
      }
      templateBraceStack[templateBraceStack.length - 1] = top - 1;
      out += ch;
      i++;
      canStartRegex = true;
      continue;
    }

    if (ch === "{" && templateBraceStack.length > 0) {
      templateBraceStack[templateBraceStack.length - 1] += 1;
      out += ch;
      i++;
      canStartRegex = true;
      continue;
    }

    // Regex literal
    if (ch === "/" && canStartRegex) {
      out += ch;
      i++;
      let inCharClass = false;
      while (i < len) {
        const c = source[i];
        out += c;
        i++;
        if (c === "\\" && i < len) {
          out += source[i];
          i++;
          continue;
        }
        if (c === "[") {
          inCharClass = true;
        } else if (c === "]") {
          inCharClass = false;
        } else if (c === "/" && !inCharClass) {
          while (i < len && /[a-z]/i.test(source[i])) {
            out += source[i];
            i++;
          }
          break;
        } else if (c === "\n") {
          break;
        }
      }
      canStartRegex = false;
      continue;
    }

    // Identifiers / keywords
    if (/[A-Za-z_$]/.test(ch)) {
      let start = i;
      i++;
      while (i < len && /[A-Za-z0-9_$]/.test(source[i])) {
        i++;
      }
      const ident = source.slice(start, i);
      out += ident;
      canStartRegex = REGEX_PRECEDING_KEYWORDS.has(ident);
      continue;
    }

    // Whitespace preserves previous canStartRegex state
    if (/\s/.test(ch)) {
      out += ch;
      i++;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      out += ch;
      i++;
      while (i < len && /[0-9a-fA-FxXoObBn._]/.test(source[i])) {
        out += source[i];
        i++;
      }
      canStartRegex = false;
      continue;
    }

    out += ch;
    i++;
    canStartRegex = REGEX_PRECEDING_CHARS.has(ch);
  }

  return out;
}

function scanTemplatePart(source, startIndex, emit, templateBraceStack) {
  const len = source.length;
  let i = startIndex;
  while (i < len) {
    const c = source[i];
    if (c === "\\" && i + 1 < len) {
      emit(c + source[i + 1]);
      i += 2;
      continue;
    }
    if (c === "`") {
      emit(c);
      i++;
      return i;
    }
    if (c === "$" && i + 1 < len && source[i + 1] === "{") {
      emit("${");
      i += 2;
      templateBraceStack.push(1);
      return i;
    }
    emit(c);
    i++;
  }
  return i;
}

/**
 * Validates PNG signature + IHDR chunk and returns pixel dimensions.
 *
 * @param {string|Buffer|Uint8Array} filePathOrBuffer
 * @returns {{ width: number, height: number }}
 */
export function readPngSize(filePathOrBuffer) {
  const buf =
    typeof filePathOrBuffer === "string"
      ? fs.readFileSync(filePathOrBuffer)
      : Buffer.from(filePathOrBuffer);

  if (buf.length < 24) {
    throw new Error(`Invalid PNG: file too small (${buf.length} bytes)`);
  }
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Invalid PNG: missing standard 8-byte PNG signature");
  }
  const ihdrLen = buf.readUInt32BE(8);
  const ihdrType = buf.toString("ascii", 12, 16);
  if (ihdrType !== "IHDR" || ihdrLen !== 13) {
    throw new Error(`Invalid PNG: expected 13-byte IHDR chunk, got ${ihdrType} (${ihdrLen} bytes)`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width === 0 || height === 0) {
    throw new Error(`Invalid PNG dimensions: ${width}x${height}`);
  }
  return { width, height };
}

/**
 * Derives a Chrome MV3 manifest from the Firefox MV3 source manifest.
 *
 * @param {object} firefoxManifest
 * @returns {object}
 */
export function deriveChromeManifest(firefoxManifest) {
  const chromeManifest = structuredClone(firefoxManifest);
  const defaultPanel = firefoxManifest?.sidebar_action?.default_panel;
  if (typeof defaultPanel !== "string" || defaultPanel.trim().length === 0) {
    throw new Error("Root manifest must define sidebar_action.default_panel to derive Chrome side_panel");
  }

  delete chromeManifest.sidebar_action;
  delete chromeManifest.browser_specific_settings;

  chromeManifest.background = {
    service_worker: "src/background.js",
  };

  const permissions = Array.isArray(chromeManifest.permissions)
    ? [...chromeManifest.permissions]
    : [];
  if (!permissions.includes("sidePanel")) {
    permissions.push("sidePanel");
  }
  chromeManifest.permissions = [...new Set(permissions)];

  chromeManifest.side_panel = {
    default_path: defaultPanel,
  };
  chromeManifest.minimum_chrome_version = "120";

  return chromeManifest;
}

/**
 * Parses a ZIP archive's Central Directory and returns its list of entry names.
 *
 * @param {string|Buffer|Uint8Array} zipPathOrBuffer
 * @returns {string[]}
 */
export function listZipEntries(zipPathOrBuffer) {
  const buf =
    typeof zipPathOrBuffer === "string"
      ? fs.readFileSync(zipPathOrBuffer)
      : Buffer.from(zipPathOrBuffer);

  if (buf.length < 22) {
    throw new Error("Invalid ZIP archive: smaller than minimum EOCD size (22 bytes)");
  }

  // Locate End of Central Directory record (0x06054b50) scanning backward
  const minPos = Math.max(0, buf.length - 65557);
  let eocdPos = -1;
  for (let pos = buf.length - 22; pos >= minPos; pos--) {
    if (buf.readUInt32LE(pos) === 0x06054b50) {
      const commentLen = buf.readUInt16LE(pos + 20);
      if (pos + 22 + commentLen === buf.length) {
        eocdPos = pos;
        break;
      }
    }
  }

  if (eocdPos === -1) {
    throw new Error("Invalid ZIP archive: End of Central Directory (EOCD) record not found");
  }

  const totalEntries = buf.readUInt16LE(eocdPos + 10);
  const cdSize = buf.readUInt32LE(eocdPos + 12);
  const cdOffset = buf.readUInt32LE(eocdPos + 16);

  if (cdOffset + cdSize > eocdPos) {
    throw new Error("Invalid ZIP archive: Central Directory extends past EOCD");
  }

  const entries = [];
  let offset = cdOffset;
  for (let idx = 0; idx < totalEntries; idx++) {
    if (offset + 46 > buf.length) {
      throw new Error(`Invalid ZIP archive: truncated Central Directory header at entry ${idx}`);
    }
    const sig = buf.readUInt32LE(offset);
    if (sig !== 0x02014b50) {
      throw new Error(
        `Invalid ZIP archive: unexpected Central Directory signature 0x${sig.toString(16)} at entry ${idx}`
      );
    }
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const nameStart = offset + 46;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > buf.length) {
      throw new Error(`Invalid ZIP archive: truncated filename at entry ${idx}`);
    }
    entries.push(buf.toString("utf8", nameStart, nameEnd));
    offset = nameEnd + extraLen + commentLen;
  }

  return entries;
}

/**
 * Pure-Node fallback ZIP writer (deflate/store, CRC32, forward-slash sorted paths).
 *
 * @param {string} sourceDir
 * @param {string[]} relFiles
 * @param {string} outZipPath
 */
export function writeNodeZip(sourceDir, relFiles, outZipPath) {
  const sorted = [...relFiles].sort();
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  // Deterministic DOS timestamp: 2026-12-14 00:00:00
  const dosTime = 0x0000;
  const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 14;

  for (const rel of sorted) {
    const normalizedName = rel.split(path.sep).join("/");
    const nameBuf = Buffer.from(normalizedName, "utf8");
    const rawData = fs.readFileSync(path.join(sourceDir, rel));
    const crc = crc32(rawData);

    const deflated = deflateRawSync(rawData, { level: 9 });
    const useDeflate = deflated.length < rawData.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? deflated : rawData;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(0x0314, 4); // Unix + spec 2.0
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 filename flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra length
    centralHeader.writeUInt16LE(0, 32); // comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0x81a40000, 38); // regular file 0644
    centralHeader.writeUInt32LE(localOffset, 42);

    centralParts.push(centralHeader, nameBuf);

    localOffset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(sorted.length, 8);
  eocd.writeUInt16LE(sorted.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(localOffset, 16);
  eocd.writeUInt16LE(0, 20);

  const archive = Buffer.concat([...localParts, centralDir, eocd]);
  fs.writeFileSync(outZipPath, archive);
}

function createZipArchive(sourceDir, relFiles, outZipPath) {
  const sorted = [...relFiles].map((f) => f.split(path.sep).join("/")).sort();
  fs.rmSync(outZipPath, { force: true });

  const zipResult = spawnSync("/usr/bin/zip", ["-X", "-r", "-q", outZipPath, ...sorted], {
    cwd: sourceDir,
    encoding: "utf8",
  });

  if (!zipResult.error && zipResult.status === 0 && fs.existsSync(outZipPath)) {
    return "system-zip";
  }

  writeNodeZip(sourceDir, sorted, outZipPath);
  return "node-zip";
}

function walkFiles(dir, baseDir = dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    // Exclude all dotfiles and dot-directories (including .DS_Store)
    if (entry.name.startsWith(".")) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, baseDir));
    } else if (entry.isFile()) {
      results.push(path.relative(baseDir, fullPath).split(path.sep).join("/"));
    }
  }
  return results;
}

function collectManifestFilePaths(manifest) {
  const paths = [];
  const addIconField = (val) => {
    if (typeof val === "string") {
      paths.push(val);
    } else if (val && typeof val === "object") {
      for (const v of Object.values(val)) {
        if (typeof v === "string") paths.push(v);
      }
    }
  };

  addIconField(manifest.icons);
  addIconField(manifest.action?.default_icon);
  addIconField(manifest.sidebar_action?.default_icon);

  if (typeof manifest.sidebar_action?.default_panel === "string") {
    paths.push(manifest.sidebar_action.default_panel);
  }
  if (typeof manifest.options_ui?.page === "string") {
    paths.push(manifest.options_ui.page);
  }
  if (Array.isArray(manifest.background?.scripts)) {
    for (const s of manifest.background.scripts) {
      if (typeof s === "string") paths.push(s);
    }
  }
  if (typeof manifest.background?.service_worker === "string") {
    paths.push(manifest.background.service_worker);
  }
  if (Array.isArray(manifest.content_scripts)) {
    for (const cs of manifest.content_scripts) {
      if (Array.isArray(cs?.js)) {
        for (const f of cs.js) {
          if (typeof f === "string") paths.push(f);
        }
      }
      if (Array.isArray(cs?.css)) {
        for (const f of cs.css) {
          if (typeof f === "string") paths.push(f);
        }
      }
    }
  }

  return [...new Set(paths)];
}

function validateManifestAndWorkspace(repoRoot, manifestPath) {
  const errors = [];

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest file not found: ${manifestPath}`);
  }

  let manifestRaw;
  let manifest;
  try {
    manifestRaw = fs.readFileSync(manifestPath, "utf8");
    manifest = JSON.parse(manifestRaw);
  } catch (err) {
    throw new Error(`Failed to parse manifest JSON (${manifestPath}): ${err.message}`);
  }

  // 1. manifest_version === 3
  if (manifest.manifest_version !== 3) {
    errors.push(`manifest_version must be 3 (got ${JSON.stringify(manifest.manifest_version)})`);
  }

  // 2. version present
  if (typeof manifest.version !== "string" || manifest.version.trim().length === 0) {
    errors.push("manifest.version must be a non-empty string");
  }

  // 3. description.length <= 132
  if (typeof manifest.description !== "string" || manifest.description.length === 0) {
    errors.push("manifest.description must be a non-empty string");
  } else if (manifest.description.length > 132) {
    errors.push(
      `manifest.description exceeds 132-character store limit (${manifest.description.length} chars)`
    );
  }

  // 3b. Validate _locales messages when default_locale is configured
  if (manifest.default_locale !== undefined) {
    if (typeof manifest.default_locale !== "string" || manifest.default_locale.trim().length === 0) {
      errors.push("manifest.default_locale must be a non-empty string");
    } else {
      for (const locale of ["en", "it", "tr"]) {
        const relMessages = `_locales/${locale}/messages.json`;
        const absMessages = path.join(repoRoot, relMessages);
        if (!fs.existsSync(absMessages) || !fs.statSync(absMessages).isFile()) {
          errors.push(`Required locale file missing: ${relMessages}`);
          continue;
        }
        try {
          const messages = JSON.parse(fs.readFileSync(absMessages, "utf8"));
          const appName = messages?.appName?.message;
          const appDesc = messages?.appDesc?.message;
          if (typeof appName !== "string" || appName.trim().length === 0) {
            errors.push(`${relMessages}: appName.message must be a non-empty string`);
          }
          if (typeof appDesc !== "string" || appDesc.trim().length === 0) {
            errors.push(`${relMessages}: appDesc.message must be a non-empty string`);
          } else if (appDesc.length > 132) {
            errors.push(
              `${relMessages}: appDesc.message exceeds 132-character store limit (${appDesc.length} chars)`
            );
          }
        } catch (err) {
          errors.push(`Failed to parse locale file ${relMessages}: ${err.message}`);
        }
      }
    }
  }

  // 4. Firefox gecko strict_min_version === "140.0"
  const gecko = manifest.browser_specific_settings?.gecko;
  if (gecko?.strict_min_version !== "140.0") {
    errors.push(
      `browser_specific_settings.gecko.strict_min_version must be "140.0" (got ${JSON.stringify(gecko?.strict_min_version)})`
    );
  }

  // 5. Firefox gecko data_collection_permissions.required deep-equals ["none"]
  const requiredPerms = gecko?.data_collection_permissions?.required;
  const isRequiredNone =
    Array.isArray(requiredPerms) && requiredPerms.length === 1 && requiredPerms[0] === "none";
  if (!isRequiredNone) {
    errors.push(
      `browser_specific_settings.gecko.data_collection_permissions.required must deep-equal ["none"] (got ${JSON.stringify(requiredPerms)})`
    );
  }

  // 6. sidebar_action.default_panel required for Chrome side_panel derivation
  if (typeof manifest.sidebar_action?.default_panel !== "string" || !manifest.sidebar_action.default_panel) {
    errors.push("manifest.sidebar_action.default_panel must be a non-empty string");
  }

  // 7. PNG icons exist and match exact IHDR dimensions
  for (const size of REQUIRED_ICON_SIZES) {
    const relIcon = `icons/icon-${size}.png`;
    const absIcon = path.join(repoRoot, relIcon);
    if (!fs.existsSync(absIcon)) {
      errors.push(`Required PNG icon missing: ${relIcon}`);
      continue;
    }
    try {
      const dims = readPngSize(absIcon);
      if (dims.width !== size || dims.height !== size) {
        errors.push(
          `PNG icon ${relIcon} has invalid IHDR dimensions ${dims.width}x${dims.height} (expected ${size}x${size})`
        );
      }
    } catch (err) {
      errors.push(`PNG icon ${relIcon} failed validation: ${err.message}`);
    }
  }

  // 8. Every file path referenced in manifest exists
  const referencedPaths = collectManifestFilePaths(manifest);
  for (const relPath of referencedPaths) {
    const resolved = path.resolve(repoRoot, relPath);
    const relCheck = path.relative(repoRoot, resolved);
    if (relCheck.startsWith("..") || path.isAbsolute(relCheck)) {
      errors.push(`Manifest references path outside repository root: ${relPath}`);
      continue;
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      errors.push(`Manifest references missing file: ${relPath}`);
    }
  }

  // 9. Static DOM sink audit across every .js and .html file under src/
  const srcDir = path.join(repoRoot, "src");
  if (!fs.existsSync(srcDir) || !fs.statSync(srcDir).isDirectory()) {
    errors.push("src/ directory is missing");
  } else {
    const srcFiles = walkFiles(srcDir, repoRoot);
    for (const relFile of srcFiles) {
      const ext = path.extname(relFile).toLowerCase();
      if (ext !== ".js" && ext !== ".mjs" && ext !== ".html") {
        continue;
      }
      const rawSource = fs.readFileSync(path.join(repoRoot, relFile), "utf8");
      const stripped = stripComments(rawSource, ext);
      for (const { label, regex } of FORBIDDEN_DOM_PATTERNS) {
        regex.lastIndex = 0;
        let match;
        while ((match = regex.exec(stripped)) !== null) {
          const lineNum = stripped.slice(0, match.index).split("\n").length;
          errors.push(`Forbidden ${label} found in ${relFile}:${lineNum}`);
        }
      }
    }
  }

  if (errors.length > 0) {
    const message = ["Build validation failed:", ...errors.map((e) => `  - ${e}`)].join("\n");
    throw new Error(message);
  }

  return { manifest, manifestRaw };
}

function assertArchiveClean(archivePath, targetLabel) {
  const entries = listZipEntries(archivePath);

  if (!entries.includes("manifest.json")) {
    throw new Error(`${targetLabel} archive is missing manifest.json at archive root`);
  }
  for (const iconPath of REQUIRED_ICON_PATHS) {
    if (!entries.includes(iconPath)) {
      throw new Error(`${targetLabel} archive is missing required icon: ${iconPath}`);
    }
  }

  const excludedPrefixes = ["docs/", "scripts/", "tests/", "dist/", "node_modules/"];
  const excludedExact = new Set(["README.md", "CHROMEWEBSTORE.md", "LICENSE", "icons/icon.svg"]);

  for (const entry of entries) {
    if (entry.startsWith("/") || entry.startsWith("./") || entry.includes("\\") || entry.includes("..")) {
      throw new Error(`${targetLabel} archive contains invalid entry path: ${entry}`);
    }
    const segments = entry.split("/");
    if (segments.some((seg) => seg.startsWith("."))) {
      throw new Error(`${targetLabel} archive contains excluded dotfile/dotdir: ${entry}`);
    }
    if (excludedExact.has(entry) || entry.endsWith("/icon.svg") || entry === "icon.svg") {
      throw new Error(`${targetLabel} archive contains excluded file: ${entry}`);
    }
    if (excludedPrefixes.some((prefix) => entry.startsWith(prefix))) {
      throw new Error(`${targetLabel} archive contains excluded directory entry: ${entry}`);
    }

    // Strict allowlist check: only manifest.json, icons/icon-{16,48,128}.png, _locales/**, and src/**
    const isAllowed =
      entry === "manifest.json" ||
      REQUIRED_ICON_PATHS.includes(entry) ||
      entry.startsWith("_locales/") ||
      entry.startsWith("src/");
    if (!isAllowed) {
      throw new Error(`${targetLabel} archive contains unexpected entry outside allowlist: ${entry}`);
    }
  }

  return entries;
}

function copyPackageFiles(repoRoot, targetDir, manifestContent) {
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, "manifest.json"), manifestContent, "utf8");

  const copiedFiles = ["manifest.json"];

  // Copy required PNG icons only (explicitly excludes icon.svg)
  for (const relIcon of REQUIRED_ICON_PATHS) {
    const srcPath = path.join(repoRoot, relIcon);
    const dstPath = path.join(targetDir, relIcon);
    fs.mkdirSync(path.dirname(dstPath), { recursive: true });
    fs.copyFileSync(srcPath, dstPath);
    copiedFiles.push(relIcon);
  }

  // Copy _locales/** when present (Chrome & Firefox WebExtension localization)
  const localesDir = path.join(repoRoot, "_locales");
  if (fs.existsSync(localesDir) && fs.statSync(localesDir).isDirectory()) {
    const localeFiles = walkFiles(localesDir, repoRoot);
    for (const relFile of localeFiles) {
      const srcPath = path.join(repoRoot, relFile);
      const dstPath = path.join(targetDir, relFile);
      fs.mkdirSync(path.dirname(dstPath), { recursive: true });
      fs.copyFileSync(srcPath, dstPath);
      copiedFiles.push(relFile);
    }
  }

  // Copy src/** (excluding dotfiles/.DS_Store)
  const srcFiles = walkFiles(path.join(repoRoot, "src"), repoRoot);
  for (const relFile of srcFiles) {
    const srcPath = path.join(repoRoot, relFile);
    const dstPath = path.join(targetDir, relFile);
    fs.mkdirSync(path.dirname(dstPath), { recursive: true });
    fs.copyFileSync(srcPath, dstPath);
    copiedFiles.push(relFile);
  }

  return copiedFiles.sort();
}

export function build({
  repoRoot,
  manifestPath = process.env.FEDNOTES_MANIFEST_PATH
    ? path.resolve(process.env.FEDNOTES_MANIFEST_PATH)
    : path.join(repoRoot, "manifest.json"),
} = {}) {
  const { manifest, manifestRaw } = validateManifestAndWorkspace(repoRoot, manifestPath);
  const chromeManifest = deriveChromeManifest(manifest);
  const chromeManifestRaw = `${JSON.stringify(chromeManifest, null, 2)}\n`;

  const distDir = path.join(repoRoot, "dist");
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  const firefoxDir = path.join(distDir, "firefox");
  const chromeDir = path.join(distDir, "chrome");

  const firefoxFiles = copyPackageFiles(repoRoot, firefoxDir, manifestRaw);
  const chromeFiles = copyPackageFiles(repoRoot, chromeDir, chromeManifestRaw);

  const version = manifest.version;
  const firefoxZipPath = path.join(distDir, `fednotes-collector-firefox-v${version}.zip`);
  const chromeZipPath = path.join(distDir, `fednotes-collector-chrome-v${version}.zip`);

  const firefoxZipTool = createZipArchive(firefoxDir, firefoxFiles, firefoxZipPath);
  const chromeZipTool = createZipArchive(chromeDir, chromeFiles, chromeZipPath);

  const firefoxEntries = assertArchiveClean(firefoxZipPath, "Firefox");
  const chromeEntries = assertArchiveClean(chromeZipPath, "Chrome");

  return {
    version,
    firefox: {
      dir: firefoxDir,
      zipPath: firefoxZipPath,
      zipTool: firefoxZipTool,
      entries: firefoxEntries,
      bytes: fs.statSync(firefoxZipPath).size,
    },
    chrome: {
      dir: chromeDir,
      zipPath: chromeZipPath,
      zipTool: chromeZipTool,
      entries: chromeEntries,
      bytes: fs.statSync(chromeZipPath).size,
    },
  };
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(scriptDir, "..");

  try {
    const result = build({ repoRoot });
    console.log(`FedNotes Collector v${result.version} build succeeded:`);
    console.log(
      `  - Firefox: ${path.relative(repoRoot, result.firefox.zipPath)} ` +
        `(${result.firefox.entries.length} files, ${result.firefox.bytes} bytes, via ${result.firefox.zipTool})`
    );
    console.log(
      `  - Chrome:  ${path.relative(repoRoot, result.chrome.zipPath)} ` +
        `(${result.chrome.entries.length} files, ${result.chrome.bytes} bytes, via ${result.chrome.zipTool})`
    );
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
