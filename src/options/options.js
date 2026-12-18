(() => {
  "use strict";

  const compat = globalThis.FEDNOTES_COMPAT;
  const shared = globalThis.FEDNOTES_SHARED;
  const i18n = globalThis.FEDERICA_I18N;

  const languageSelect = document.getElementById("languageSelect");
  const contentSelectorInput = document.getElementById("contentSelectorInput");
  const nextSelectorInput = document.getElementById("nextSelectorInput");
  const saveBtn = document.getElementById("saveBtn");
  const savedMsg = document.getElementById("savedMsg");

  const backupHeading = document.getElementById("backupHeading");
  const backupHint = document.getElementById("backupHint");
  const exportBackupBtn = document.getElementById("exportBackupBtn");
  const importBackupBtn = document.getElementById("importBackupBtn");
  const importBackupFileInput = document.getElementById("importBackupFileInput");
  const backupStatusText = document.getElementById("backupStatusText");

  const aboutCard = document.getElementById("aboutCard");
  const aboutHeading = document.getElementById("aboutHeading");
  const aboutHint = document.getElementById("aboutHint");
  const optionsGithubBtn = document.getElementById("optionsGithubBtn");
  const optionsPrivacyBtn = document.getElementById("optionsPrivacyBtn");

  let currentLang = "tr";

  function t(key, params = {}) {
    const dict = (i18n && (i18n[currentLang] || i18n.tr)) || {};
    let str = dict[key] || key;
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(`{${k}}`, String(v));
    }
    return str;
  }

  function applyTranslations(lang) {
    currentLang = lang === "it" ? "it" : lang === "en" ? "en" : "tr";
    document.documentElement.lang = currentLang;
    document.title = t("optionsTitle");
    document.getElementById("optionsTitle").textContent = t("optionsTitle");
    document.getElementById("languageLabel").textContent = t("optionsLanguageLabel");
    document.getElementById("selectorsHeading").textContent = t("optionsSelectorsHeading");
    document.getElementById("selectorsHint").textContent = t("optionsSelectorsHint");
    document.getElementById("contentSelectorLabel").textContent = t("optionsContentSelectorLabel");
    contentSelectorInput.placeholder = t("optionsContentSelectorPlaceholder");
    document.getElementById("nextSelectorLabel").textContent = t("optionsNextSelectorLabel");
    nextSelectorInput.placeholder = t("optionsNextSelectorPlaceholder");
    saveBtn.textContent = t("optionsSaveBtn");
    savedMsg.textContent = t("optionsSavedMsg");

    backupHeading.textContent = t("backupHeading");
    backupHint.textContent = t("backupHint");
    exportBackupBtn.textContent = t("exportBackupBtn");
    importBackupBtn.textContent = t("importBackupBtn");

    aboutHeading.textContent = t("aboutHeading");
    aboutHint.textContent = t("aboutHint");
    optionsGithubBtn.textContent = t("openGithubBtn");
    optionsPrivacyBtn.textContent = t("openPrivacyBtn");
  }

  function updateAboutLinks() {
    const cfg = (shared && shared.FEDNOTES_CONFIG) || {};
    const isConfigured = (url) => Boolean(shared && shared.isConfiguredUrl(url));
    const hasGithub = isConfigured(cfg.GITHUB_REPO_URL);
    const hasPrivacy = isConfigured(cfg.PRIVACY_POLICY_URL);
    optionsGithubBtn.classList.toggle("hidden", !hasGithub);
    optionsPrivacyBtn.classList.toggle("hidden", !hasPrivacy);
    aboutCard.classList.toggle("hidden", !hasGithub && !hasPrivacy);
  }

  function showBackupStatus(message, isError = false) {
    backupStatusText.textContent = message;
    backupStatusText.classList.remove("hidden", "success", "error");
    backupStatusText.classList.add(isError ? "error" : "success");
  }

  function isValidBackupSchema(parsed) {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
    if (parsed.app && parsed.app !== "fednotes-collector") return false;
    if (!Array.isArray(parsed.courses)) return false;
    return parsed.courses.every(
      (c) =>
        c &&
        typeof c === "object" &&
        !Array.isArray(c) &&
        typeof c.id === "string" &&
        c.id.trim().length > 0 &&
        Array.isArray(c.sections)
    );
  }

  function buildBackupFilename() {
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    return `fednotes-backup-${yyyy}-${mm}-${dd}.json`;
  }

  languageSelect.addEventListener("change", () => {
    applyTranslations(languageSelect.value);
  });

  saveBtn.addEventListener("click", async () => {
    try {
      await compat.sendMessage({
        type: "SAVE_SETTINGS",
        settings: {
          language: languageSelect.value,
          contentSelector: contentSelectorInput.value,
          nextSelector: nextSelectorInput.value
        }
      });
      savedMsg.textContent = t("optionsSavedMsg");
      savedMsg.classList.remove("hidden");
      setTimeout(() => savedMsg.classList.add("hidden"), 2200);
    } catch {
      // Ignore transient messaging error
    }
  });

  exportBackupBtn.addEventListener("click", async () => {
    try {
      exportBackupBtn.disabled = true;
      const res = await compat.sendMessage({ type: "EXPORT_BACKUP" });
      if (res && res.ok === false) {
        showBackupStatus(t("errUnexpected"), true);
        return;
      }
      const backup = res && res.backup ? res.backup : res;
      if (!backup || !Array.isArray(backup.courses)) {
        showBackupStatus(t("errUnexpected"), true);
        return;
      }

      const jsonText = JSON.stringify(backup, null, 2);
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = buildBackupFilename();
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);

      showBackupStatus(t("backupExportedMsg", { n: backup.courses.length }), false);
    } catch {
      showBackupStatus(t("errUnexpected"), true);
    } finally {
      exportBackupBtn.disabled = false;
    }
  });

  importBackupBtn.addEventListener("click", () => {
    importBackupFileInput.click();
  });

  importBackupFileInput.addEventListener("change", async () => {
    const file = importBackupFileInput.files && importBackupFileInput.files[0];
    importBackupFileInput.value = "";
    if (!file) return;

    try {
      importBackupBtn.disabled = true;
      const rawText = await file.text();
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        showBackupStatus(t("backupInvalidError"), true);
        return;
      }

      if (!isValidBackupSchema(parsed)) {
        showBackupStatus(t("backupInvalidError"), true);
        return;
      }

      const res = await compat.sendMessage({
        type: "IMPORT_BACKUP",
        backup: parsed
      });

      if (!res || res.ok === false) {
        showBackupStatus(t("backupInvalidError"), true);
        return;
      }

      const added = Number(res.added) || 0;
      const merged = Number(res.merged) || 0;
      showBackupStatus(t("backupImportedMsg", { added, merged }), false);
    } catch {
      showBackupStatus(t("backupInvalidError"), true);
    } finally {
      importBackupBtn.disabled = false;
    }
  });

  optionsGithubBtn.addEventListener("click", () => {
    const url = shared && shared.FEDNOTES_CONFIG && shared.FEDNOTES_CONFIG.GITHUB_REPO_URL;
    if (shared && shared.isConfiguredUrl(url)) compat.tabsCreate({ url });
  });

  optionsPrivacyBtn.addEventListener("click", () => {
    const url = shared && shared.FEDNOTES_CONFIG && shared.FEDNOTES_CONFIG.PRIVACY_POLICY_URL;
    if (shared && shared.isConfiguredUrl(url)) compat.tabsCreate({ url });
  });

  async function init() {
    const state = await compat.sendMessage({ type: "GET_STATE" });
    const settings = (state && state.settings) || {
      language: "tr",
      contentSelector: "",
      nextSelector: ""
    };
    const rawLang = settings.language;
    languageSelect.value = rawLang === "it" ? "it" : rawLang === "en" ? "en" : "tr";
    contentSelectorInput.value = settings.contentSelector || "";
    nextSelectorInput.value = settings.nextSelector || "";
    applyTranslations(languageSelect.value);
    updateAboutLinks();
  }

  init();
})();
