(() => {
  "use strict";

  const compat = globalThis.FEDNOTES_COMPAT;
  const shared = globalThis.FEDNOTES_SHARED;
  const i18n = globalThis.FEDERICA_I18N;
  const exporter = globalThis.FedericaExporter || globalThis.FEDERICA_EXPORTER;

  const appTitleEl = document.getElementById("appTitle");
  const appSubtitleEl = document.getElementById("appSubtitle");
  const openOptionsBtn = document.getElementById("openOptionsBtn");

  const tabNotesBtn = document.getElementById("tabNotesBtn");
  const tabFeedbackBtn = document.getElementById("tabFeedbackBtn");
  const notesTabPanel = document.getElementById("notesTabPanel");
  const feedbackTabPanel = document.getElementById("feedbackTabPanel");

  const permissionBanner = document.getElementById("permissionBanner");
  const permissionBannerText = document.getElementById("permissionBannerText");
  const grantPermissionBtn = document.getElementById("grantPermissionBtn");

  const targetModeGroup = document.getElementById("targetModeGroup");
  const targetModeLabel = document.getElementById("targetModeLabel");
  const targetModeSelect = document.getElementById("targetModeSelect");
  const resumeCourseSelect = document.getElementById("resumeCourseSelect");
  const newCourseTitleGroup = document.getElementById("newCourseTitleGroup");
  const courseTitleLabel = document.getElementById("courseTitleLabel");
  const courseTitleInput = document.getElementById("courseTitleInput");
  const startBtn = document.getElementById("startBtn");
  const stopBtn = document.getElementById("stopBtn");
  const singleBtn = document.getElementById("singleBtn");
  const statusDot = document.getElementById("statusDot");
  const statusText = document.getElementById("statusText");
  const pageCountBadge = document.getElementById("pageCountBadge");
  const progressTrack = document.getElementById("progressTrack");
  const errorText = document.getElementById("errorText");

  const savedNotesTitle = document.getElementById("savedNotesTitle");
  const clearAllBtn = document.getElementById("clearAllBtn");
  const searchBoxGroup = document.getElementById("searchBoxGroup");
  const searchNotesInput = document.getElementById("searchNotesInput");
  const emptyState = document.getElementById("emptyState");
  const noSearchResults = document.getElementById("noSearchResults");
  const courseTree = document.getElementById("courseTree");

  const viewerSection = document.getElementById("viewerSection");
  const viewerTitle = document.getElementById("viewerTitle");
  const viewerMeta = document.getElementById("viewerMeta");
  const deleteCourseBtn = document.getElementById("deleteCourseBtn");

  const editCourseNameLabel = document.getElementById("editCourseNameLabel");
  const editCourseNameInput = document.getElementById("editCourseNameInput");
  const editLessonTitleLabel = document.getElementById("editLessonTitleLabel");
  const editLessonTitleInput = document.getElementById("editLessonTitleInput");
  const saveMetaBtn = document.getElementById("saveMetaBtn");
  const metaSavedMsg = document.getElementById("metaSavedMsg");

  const studyPromptLabel = document.getElementById("studyPromptLabel");
  const studyPromptSelect = document.getElementById("studyPromptSelect");

  const copyBtn = document.getElementById("copyBtn");
  const copyNotionBtn = document.getElementById("copyNotionBtn");
  const downloadNotebookLmBtn = document.getElementById("downloadNotebookLmBtn");
  const exportDocxBtn = document.getElementById("exportDocxBtn");
  const exportPdfBtn = document.getElementById("exportPdfBtn");
  const editorHint = document.getElementById("editorHint");
  const resetMarkdownBtn = document.getElementById("resetMarkdownBtn");
  const markdownPreview = document.getElementById("markdownPreview");

  const imagesSection = document.getElementById("imagesSection");
  const imagesTitle = document.getElementById("imagesTitle");
  const imagesHint = document.getElementById("imagesHint");
  const imagesList = document.getElementById("imagesList");

  const feedbackHeading = document.getElementById("feedbackHeading");
  const feedbackIntro = document.getElementById("feedbackIntro");
  const feedbackChecklistTitle = document.getElementById("feedbackChecklistTitle");
  const feedbackChecklist1 = document.getElementById("feedbackChecklist1");
  const feedbackChecklist2 = document.getElementById("feedbackChecklist2");
  const feedbackChecklist3 = document.getElementById("feedbackChecklist3");
  const copyDiagBtn = document.getElementById("copyDiagBtn");
  const diagFallbackGroup = document.getElementById("diagFallbackGroup");
  const diagFallbackLabel = document.getElementById("diagFallbackLabel");
  const diagFallbackBox = document.getElementById("diagFallbackBox");
  const openFeedbackFormBtn = document.getElementById("openFeedbackFormBtn");
  const openStoreReviewBtn = document.getElementById("openStoreReviewBtn");
  const openPrivacyBtn = document.getElementById("openPrivacyBtn");
  const openGithubBtn = document.getElementById("openGithubBtn");
  const feedbackPrivacyNote = document.getElementById("feedbackPrivacyNote");

  let currentLang = "tr";
  let courses = [];
  let selectedCourseId = null;
  let lastCrawlState = null;
  let hasHostPermission = true;
  let isRunning = false;
  let lastBadgeCount = 0;
  let confirmDeleteTimer = null;
  let confirmClearTimer = null;
  let pendingDeleteConfirm = false;
  let pendingClearConfirm = false;
  let editSaveTimer = null;
  let pendingEdit = null;
  let metaSavedTimer = null;
  let imageRenderGen = 0;
  let activeTab = "notes";
  let searchQuery = "";

  const collapsedCourses = new Set();
  const collapsedLessons = new Set();
  const activeObjectUrls = [];

  function t(key, params = {}) {
    const dict = (i18n && (i18n[currentLang] || i18n.tr)) || {};
    let str = dict[key] || key;
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(`{${k}}`, String(v));
    }
    return str;
  }

  function normalizeLang(lang) {
    if (shared && typeof shared.normalizeLanguage === "function") {
      return shared.normalizeLanguage(lang);
    }
    return lang === "it" ? "it" : lang === "en" ? "en" : "tr";
  }

  function createCollator() {
    return new Intl.Collator(currentLang, {
      numeric: true,
      sensitivity: "base"
    });
  }

  function formatDate(iso) {
    try {
      const locale = currentLang === "it" ? "it-IT" : currentLang === "en" ? "en-US" : "tr-TR";
      return new Date(iso).toLocaleString(locale, {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return "";
    }
  }

  function renderEmptyStateContent() {
    const before = document.createTextNode(t("emptyStateBefore"));
    const highlight = document.createElement("strong");
    highlight.textContent = t("emptyStateHighlight");
    const after = document.createTextNode(t("emptyStateAfter"));
    emptyState.replaceChildren(before, highlight, after);
  }

  function updatePermissionBanner() {
    const needsPerm =
      !hasHostPermission || (lastCrawlState && lastCrawlState.errorKey === "errHostPermission");
    permissionBanner.classList.toggle("hidden", !needsPerm);
    permissionBannerText.textContent = t("errHostPermission");
    grantPermissionBtn.textContent = t("grantPermissionBtn");
  }

  function updateFeedbackLinks() {
    const cfg = (shared && shared.FEDNOTES_CONFIG) || {};
    const isConfigured = (url) => Boolean(shared && shared.isConfiguredUrl(url));
    const feedbackUrl =
      shared && typeof shared.getFeedbackFormUrl === "function"
        ? shared.getFeedbackFormUrl(currentLang)
        : cfg.FEEDBACK_FORM_URL;

    openFeedbackFormBtn.classList.toggle("hidden", !isConfigured(feedbackUrl));

    const storeUrl = compat.isFirefox()
      ? cfg.FIREFOX_AMO_REVIEW_URL
      : cfg.CHROME_STORE_REVIEW_URL;
    openStoreReviewBtn.classList.toggle("hidden", !isConfigured(storeUrl));

    openPrivacyBtn.classList.toggle("hidden", !isConfigured(cfg.PRIVACY_POLICY_URL));
    openGithubBtn.classList.toggle("hidden", !isConfigured(cfg.GITHUB_REPO_URL));
  }

  function applyTranslations() {
    document.documentElement.lang = currentLang;
    appTitleEl.textContent = t("appTitle");
    appSubtitleEl.textContent = t("appSubtitle");
    openOptionsBtn.title = t("openSettingsTitle");
    openOptionsBtn.setAttribute("aria-label", t("openSettingsTitle"));

    tabNotesBtn.textContent = t("tabNotes");
    tabFeedbackBtn.textContent = t("tabFeedback");

    targetModeLabel.textContent = t("targetModeLabel");
    targetModeSelect.options[0].textContent = t("targetNewNote");
    targetModeSelect.options[1].textContent = t("targetAppendNote");
    courseTitleLabel.textContent = t("courseTitleLabel");
    courseTitleInput.placeholder = t("courseTitlePlaceholder");
    startBtn.textContent = t("startBtn");
    stopBtn.textContent = t("stopBtn");
    singleBtn.textContent = t("singleBtn");

    savedNotesTitle.textContent = t("savedNotesTitle");
    clearAllBtn.textContent = pendingClearConfirm ? t("clearAllConfirm") : t("clearAllBtn");
    searchNotesInput.placeholder = t("searchPlaceholder");
    noSearchResults.textContent = t("noSearchResults");
    renderEmptyStateContent();

    deleteCourseBtn.textContent = pendingDeleteConfirm
      ? t("deleteCourseConfirm")
      : t("deleteCourseBtn");
    editCourseNameLabel.textContent = t("editCourseNameLabel");
    editLessonTitleLabel.textContent = t("editLessonTitleLabel");
    saveMetaBtn.textContent = t("saveMetaBtn");

    studyPromptLabel.textContent = t("studyPromptLabel");
    studyPromptSelect.options[0].textContent = t("promptNone");
    studyPromptSelect.options[1].textContent = t("promptSummary");
    studyPromptSelect.options[2].textContent = t("promptExam");
    studyPromptSelect.options[3].textContent = t("promptFlashcards");

    copyBtn.textContent = t("copyBtn");
    copyNotionBtn.textContent = t("copyNotionBtn");
    downloadNotebookLmBtn.textContent = t("downloadNotebookLmBtn");
    exportDocxBtn.textContent = t("exportDocxBtn");
    exportPdfBtn.textContent = t("exportPdfBtn");
    editorHint.textContent = t("markdownEditableHint");
    resetMarkdownBtn.textContent = t("resetMarkdownBtn");
    imagesTitle.textContent = t("imagesTitle");
    imagesHint.textContent = t("imagesHint");

    feedbackHeading.textContent = t("feedbackHeading");
    feedbackIntro.textContent = t("feedbackIntro");
    feedbackChecklistTitle.textContent = t("feedbackChecklistTitle");
    feedbackChecklist1.textContent = t("feedbackChecklist1");
    feedbackChecklist2.textContent = t("feedbackChecklist2");
    feedbackChecklist3.textContent = t("feedbackChecklist3");
    copyDiagBtn.textContent = t("copyDiagBtn");
    diagFallbackLabel.textContent = t("diagFallbackLabel");
    openFeedbackFormBtn.textContent = t("openFeedbackFormBtn");
    openStoreReviewBtn.textContent = t("openStoreReviewBtn");
    openPrivacyBtn.textContent = t("openPrivacyBtn");
    openGithubBtn.textContent = t("openGithubBtn");
    feedbackPrivacyNote.textContent = t("feedbackPrivacyNote");

    updatePermissionBanner();
    updateFeedbackLinks();
    renderCrawlState(lastCrawlState);
    renderCourseTree();
  }

  function switchTab(nextTab) {
    activeTab = nextTab === "feedback" ? "feedback" : "notes";
    const isNotes = activeTab === "notes";
    tabNotesBtn.classList.toggle("active", isNotes);
    tabNotesBtn.setAttribute("aria-selected", String(isNotes));
    tabFeedbackBtn.classList.toggle("active", !isNotes);
    tabFeedbackBtn.setAttribute("aria-selected", String(!isNotes));
    notesTabPanel.classList.toggle("hidden", !isNotes);
    feedbackTabPanel.classList.toggle("hidden", isNotes);
  }

  function showError(message) {
    if (!message) {
      errorText.textContent = "";
      errorText.classList.add("hidden");
      return;
    }
    errorText.textContent = message;
    errorText.classList.remove("hidden");
  }

  function collectCourseImages(course) {
    const seen = new Set();
    const list = [];
    for (const sec of course.sections || []) {
      const imgs = Array.isArray(sec.images) ? sec.images : [];
      for (const img of imgs) {
        if (img && img.src && !seen.has(img.src)) {
          seen.add(img.src);
          const fallbackAlt =
            currentLang === "it" ? "Immagine" : currentLang === "en" ? "Image" : "Görsel";
          list.push({ alt: img.alt || fallbackAlt, src: img.src });
        }
      }
    }
    return list;
  }

  function clearThumbUrls() {
    while (activeObjectUrls.length > 0) {
      try {
        URL.revokeObjectURL(activeObjectUrls.pop());
      } catch {
        // Ignore revocation errors
      }
    }
  }

  function isFedericaImageUrl(url) {
    if (shared && typeof shared.isFedericaUrl === "function") {
      return shared.isFedericaUrl(url);
    }
    if (typeof url !== "string") return false;
    try {
      const parsed = new URL(url.trim());
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
      const host = parsed.hostname.toLowerCase();
      return host === "federica.eu" || host.endsWith(".federica.eu");
    } catch {
      return false;
    }
  }

  async function fetchImageAsPngBlob(url) {
    if (!isFedericaImageUrl(url)) {
      throw new Error("Non-Federica image URL blocked");
    }
    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const blob = await response.blob();
    if (blob.type === "image/png") {
      return blob;
    }
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return new Promise((resolve, reject) => {
      canvas.toBlob((pngBlob) => {
        if (pngBlob) resolve(pngBlob);
        else reject(new Error("PNG conversion failed"));
      }, "image/png");
    });
  }

  function renderImages(course) {
    imageRenderGen += 1;
    const myGen = imageRenderGen;
    clearThumbUrls();
    imagesList.replaceChildren();
    const images = collectCourseImages(course);

    if (images.length === 0) {
      imagesSection.classList.add("hidden");
      return;
    }

    imagesSection.classList.remove("hidden");

    for (const img of images) {
      const li = document.createElement("li");
      li.className = "image-item";

      const isAllowedFedericaImg = isFedericaImageUrl(img.src);
      const thumb = document.createElement("img");
      thumb.className = "image-thumb";
      thumb.alt = img.alt;
      if (isAllowedFedericaImg) {
        fetch(img.src, { credentials: "include" })
          .then((res) => (res.ok ? res.blob() : null))
          .then((blob) => {
            if (!blob || myGen !== imageRenderGen) return;
            const objUrl = URL.createObjectURL(blob);
            activeObjectUrls.push(objUrl);
            thumb.src = objUrl;
          })
          .catch(() => {});
      }

      const info = document.createElement("div");
      info.className = "image-info";
      const altEl = document.createElement("div");
      altEl.className = "image-alt";
      altEl.textContent = img.alt;
      altEl.title = img.src;
      info.appendChild(altEl);

      const actions = document.createElement("div");
      actions.className = "image-actions";

      const copyImgBtn = document.createElement("button");
      copyImgBtn.type = "button";
      copyImgBtn.className = "btn btn-secondary btn-small";
      copyImgBtn.textContent = t("copyImageBtn");
      if (!isAllowedFedericaImg) {
        copyImgBtn.disabled = true;
      } else {
        copyImgBtn.addEventListener("click", async () => {
          try {
            const pngBlob = await fetchImageAsPngBlob(img.src);
            await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
            copyImgBtn.textContent = t("imageCopiedBtn");
          } catch {
            copyImgBtn.textContent = t("imageCopyFailedBtn");
          }
          setTimeout(() => {
            copyImgBtn.textContent = t("copyImageBtn");
          }, 1800);
        });
      }

      const openImgBtn = document.createElement("button");
      openImgBtn.type = "button";
      openImgBtn.className = "btn btn-secondary btn-small";
      openImgBtn.textContent = t("openImageBtn");
      openImgBtn.addEventListener("click", () => {
        if (exporter && exporter.isSafeHttpUrl(img.src)) {
          compat.tabsCreate({ url: img.src });
        }
      });

      actions.appendChild(copyImgBtn);
      actions.appendChild(openImgBtn);

      li.appendChild(thumb);
      li.appendChild(info);
      li.appendChild(actions);
      imagesList.appendChild(li);
    }
  }

  async function flushPendingEdit() {
    if (editSaveTimer) {
      clearTimeout(editSaveTimer);
      editSaveTimer = null;
    }
    if (!pendingEdit) return;
    const { courseId, markdown } = pendingEdit;
    pendingEdit = null;

    const course = courses.find((c) => c.id === courseId);
    if (course) {
      course.editedMarkdown = markdown;
    }
    try {
      await compat.sendMessage({
        type: "UPDATE_COURSE_MARKDOWN",
        courseId,
        markdown
      });
      if (selectedCourseId === courseId) {
        resetMarkdownBtn.classList.remove("hidden");
        editorHint.textContent = t("markdownSavedMsg");
        editorHint.classList.add("saved");
        setTimeout(() => {
          editorHint.textContent = t("markdownEditableHint");
          editorHint.classList.remove("saved");
        }, 1500);
      }
    } catch {
      // Ignore transient save errors
    }
  }

  function updateTargetModeUI() {
    const hasCourses = courses.length > 0;
    targetModeGroup.classList.toggle("hidden", !hasCourses);

    if (!hasCourses) {
      targetModeSelect.value = "new";
    }

    const isAppend = hasCourses && targetModeSelect.value === "append";
    resumeCourseSelect.classList.toggle("hidden", !isAppend);
    newCourseTitleGroup.classList.toggle("hidden", isAppend);

    const prevSelected = resumeCourseSelect.value;
    const opts = courses.map((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      const prefix = c.courseName ? `${c.courseName} / ` : "";
      const secCount = Array.isArray(c.sections) ? c.sections.length : 0;
      opt.textContent = `${prefix}${c.title} (${secCount})`;
      return opt;
    });
    resumeCourseSelect.replaceChildren(...opts);

    if (prevSelected && courses.some((c) => c.id === prevSelected)) {
      resumeCourseSelect.value = prevSelected;
    } else if (selectedCourseId && courses.some((c) => c.id === selectedCourseId)) {
      resumeCourseSelect.value = selectedCourseId;
    }
  }

  function renderCrawlState(state) {
    if (!state) return;
    lastCrawlState = state;
    isRunning = Boolean(
      state.running || (state.phase && state.phase !== "IDLE")
    );

    statusText.textContent = t(state.statusKey || "statusReady", state.statusParams || {});
    statusDot.classList.toggle("running", isRunning);
    progressTrack.classList.toggle("hidden", !isRunning);

    const count = state.pagesCollected || 0;
    if (isRunning || count > 0) {
      pageCountBadge.textContent = String(count);
      pageCountBadge.classList.remove("hidden");
      if (count > lastBadgeCount) {
        pageCountBadge.classList.remove("pop");
        void pageCountBadge.offsetWidth;
        pageCountBadge.classList.add("pop");
      }
      lastBadgeCount = count;
    } else {
      pageCountBadge.classList.add("hidden");
      lastBadgeCount = 0;
    }

    startBtn.classList.toggle("hidden", isRunning);
    stopBtn.classList.toggle("hidden", !isRunning);
    singleBtn.disabled = isRunning;
    deleteCourseBtn.disabled = isRunning;
    clearAllBtn.disabled = isRunning;
    targetModeSelect.disabled = isRunning;
    resumeCourseSelect.disabled = isRunning;

    if (state.errorKey) {
      const baseErr = t(state.errorKey, state.errorParams || {});
      showError(state.errorDetail ? `${baseErr} (${state.errorDetail})` : baseErr);
      if (state.errorKey === "errHostPermission") {
        hasHostPermission = false;
      }
    } else {
      showError("");
    }

    updatePermissionBanner();

    if (!selectedCourseId && state.courseId && courses.some((c) => c.id === state.courseId)) {
      selectedCourseId = state.courseId;
      renderCourseTree();
    }
  }

  function createCountBadges(course) {
    const counts = shared.computeCourseCounts(course);
    const badges = [];
    if (counts.videoCount > 0) {
      const badge = document.createElement("span");
      badge.className = "meta-badge badge-video";
      badge.textContent = `🎬 ${counts.videoCount}`;
      badge.title = t("videoBadgeTitle", { n: counts.videoCount });
      badges.push(badge);
    }
    if (counts.interactiveCount > 0) {
      const badge = document.createElement("span");
      badge.className = "meta-badge badge-interactive";
      badge.textContent = `🧩 ${counts.interactiveCount}`;
      badge.title = t("interactiveBadgeTitle", { n: counts.interactiveCount });
      badges.push(badge);
    }
    return badges;
  }

  function courseMatchesSearch(course, needle) {
    if (!needle) return true;
    const courseLabel = (course.courseName || t("uncategorizedCourse")).toLowerCase();
    const lessonLabel = (course.lessonTitle || t("generalLesson")).toLowerCase();
    const unitLabel = String(course.title || "").toLowerCase();

    if (courseLabel.includes(needle) || lessonLabel.includes(needle) || unitLabel.includes(needle)) {
      return true;
    }
    if (typeof course.editedMarkdown === "string" && course.editedMarkdown.toLowerCase().includes(needle)) {
      return true;
    }
    for (const sec of course.sections || []) {
      if (
        (sec.title && sec.title.toLowerCase().includes(needle)) ||
        (sec.markdown && sec.markdown.toLowerCase().includes(needle))
      ) {
        return true;
      }
    }
    return false;
  }

  function renderViewer() {
    const course = courses.find((c) => c.id === selectedCourseId);
    if (!course) {
      viewerSection.classList.add("hidden");
      imageRenderGen += 1;
      clearThumbUrls();
      return;
    }

    viewerSection.classList.remove("hidden");
    viewerTitle.textContent = course.title;

    const metaNodes = [];
    const metaSpan = document.createElement("span");
    const secCount = Array.isArray(course.sections) ? course.sections.length : 0;
    metaSpan.textContent = `${t("sectionsCount", { n: secCount })} • ${t("lastUpdated", {
      date: formatDate(course.updatedAt)
    })}`;
    metaNodes.push(metaSpan, ...createCountBadges(course));
    viewerMeta.replaceChildren(...metaNodes);

    if (document.activeElement !== editCourseNameInput) {
      editCourseNameInput.value = course.courseName || "";
    }
    if (document.activeElement !== editLessonTitleInput) {
      editLessonTitleInput.value = course.lessonTitle || "";
    }

    if (document.activeElement !== markdownPreview && (!pendingEdit || pendingEdit.courseId !== course.id)) {
      markdownPreview.value = shared.buildCourseMarkdown(course);
    }
    resetMarkdownBtn.classList.toggle("hidden", typeof course.editedMarkdown !== "string");
    renderImages(course);
  }

  function renderCourseTree() {
    const hasCourses = courses.length > 0;
    emptyState.classList.toggle("hidden", hasCourses);
    clearAllBtn.classList.toggle("hidden", !hasCourses);
    searchBoxGroup.classList.toggle("hidden", !hasCourses);
    updateTargetModeUI();

    if (!selectedCourseId && hasCourses) {
      selectedCourseId = courses[0].id;
    } else if (selectedCourseId && !courses.some((c) => c.id === selectedCourseId)) {
      selectedCourseId = hasCourses ? courses[0].id : null;
    }

    if (!hasCourses) {
      noSearchResults.classList.add("hidden");
      courseTree.replaceChildren();
      renderViewer();
      return;
    }

    const needle = searchQuery.trim().toLowerCase();
    const filtered = needle ? courses.filter((c) => courseMatchesSearch(c, needle)) : courses;

    if (filtered.length === 0) {
      noSearchResults.classList.remove("hidden");
      courseTree.replaceChildren();
      renderViewer();
      return;
    }

    noSearchResults.classList.add("hidden");

    const uncategorizedLabel = t("uncategorizedCourse");
    const generalLabel = t("generalLesson");
    const collator = createCollator();

    // Build 3-level Map: courseName -> lessonTitle -> units[]
    const courseMap = new Map();
    for (const unit of filtered) {
      const cName = (unit.courseName || "").trim() || uncategorizedLabel;
      const lName = (unit.lessonTitle || "").trim() || generalLabel;
      if (!courseMap.has(cName)) {
        courseMap.set(cName, new Map());
      }
      const lessonMap = courseMap.get(cName);
      if (!lessonMap.has(lName)) {
        lessonMap.set(lName, []);
      }
      lessonMap.get(lName).push(unit);
    }

    const sortedCourseNames = Array.from(courseMap.keys()).sort((a, b) => {
      if (a === uncategorizedLabel && b !== uncategorizedLabel) return 1;
      if (b === uncategorizedLabel && a !== uncategorizedLabel) return -1;
      return collator.compare(a, b);
    });

    const treeNodes = [];

    for (const cName of sortedCourseNames) {
      const lessonMap = courseMap.get(cName);
      const totalUnitsInCourse = Array.from(lessonMap.values()).reduce(
        (sum, arr) => sum + arr.length,
        0
      );
      const isCourseCollapsed = !needle && collapsedCourses.has(cName);

      const courseGroupEl = document.createElement("div");
      courseGroupEl.className = "tree-course-group";

      const courseBtn = document.createElement("button");
      courseBtn.type = "button";
      courseBtn.className = "tree-folder-btn";
      courseBtn.setAttribute("aria-expanded", String(!isCourseCollapsed));

      const courseChevron = document.createElement("span");
      courseChevron.className = "tree-chevron";
      courseChevron.textContent = isCourseCollapsed ? "▸" : "▾";

      const courseIcon = document.createElement("span");
      courseIcon.className = "tree-folder-icon";
      courseIcon.textContent = "📁";

      const courseLabelEl = document.createElement("span");
      courseLabelEl.className = "tree-folder-label";
      courseLabelEl.textContent = cName;
      courseLabelEl.title = cName;

      const courseCountEl = document.createElement("span");
      courseCountEl.className = "tree-count-pill";
      courseCountEl.textContent = String(totalUnitsInCourse);

      courseBtn.append(courseChevron, courseIcon, courseLabelEl, courseCountEl);
      courseBtn.addEventListener("click", () => {
        if (collapsedCourses.has(cName)) {
          collapsedCourses.delete(cName);
        } else {
          collapsedCourses.add(cName);
        }
        renderCourseTree();
      });

      courseGroupEl.appendChild(courseBtn);

      if (!isCourseCollapsed) {
        const lessonListEl = document.createElement("div");
        lessonListEl.className = "tree-lesson-list";

        const sortedLessonNames = Array.from(lessonMap.keys()).sort((a, b) => {
          if (a === generalLabel && b !== generalLabel) return 1;
          if (b === generalLabel && a !== generalLabel) return -1;
          return collator.compare(a, b);
        });

        for (const lName of sortedLessonNames) {
          const units = lessonMap.get(lName).slice().sort((a, b) =>
            collator.compare(a.title || "", b.title || "")
          );
          const lessonKey = `${cName}\u0000${lName}`;
          const isLessonCollapsed = !needle && collapsedLessons.has(lessonKey);

          const lessonBtn = document.createElement("button");
          lessonBtn.type = "button";
          lessonBtn.className = "tree-folder-btn tree-lesson-btn";
          lessonBtn.setAttribute("aria-expanded", String(!isLessonCollapsed));

          const lessonChevron = document.createElement("span");
          lessonChevron.className = "tree-chevron";
          lessonChevron.textContent = isLessonCollapsed ? "▸" : "▾";

          const lessonIcon = document.createElement("span");
          lessonIcon.className = "tree-folder-icon";
          lessonIcon.textContent = "📂";

          const lessonLabelEl = document.createElement("span");
          lessonLabelEl.className = "tree-folder-label";
          lessonLabelEl.textContent = lName;
          lessonLabelEl.title = lName;

          const lessonCountEl = document.createElement("span");
          lessonCountEl.className = "tree-count-pill";
          lessonCountEl.textContent = String(units.length);

          lessonBtn.append(lessonChevron, lessonIcon, lessonLabelEl, lessonCountEl);
          lessonBtn.addEventListener("click", () => {
            if (collapsedLessons.has(lessonKey)) {
              collapsedLessons.delete(lessonKey);
            } else {
              collapsedLessons.add(lessonKey);
            }
            renderCourseTree();
          });

          lessonListEl.appendChild(lessonBtn);

          if (!isLessonCollapsed) {
            const unitUl = document.createElement("ul");
            unitUl.className = "tree-unit-list";

            for (const unit of units) {
              const li = document.createElement("li");
              li.className = `tree-unit-item${unit.id === selectedCourseId ? " active" : ""}`;

              const titleEl = document.createElement("div");
              titleEl.className = "tree-unit-title";
              titleEl.textContent = unit.title;

              const metaEl = document.createElement("div");
              metaEl.className = "tree-unit-meta";
              const secCount = Array.isArray(unit.sections) ? unit.sections.length : 0;
              const textMeta = document.createElement("span");
              textMeta.textContent = `${t("sectionsCount", { n: secCount })} • ${formatDate(
                unit.updatedAt
              )}`;
              metaEl.append(textMeta, ...createCountBadges(unit));

              li.append(titleEl, metaEl);
              li.addEventListener("click", async () => {
                if (unit.id === selectedCourseId) return;
                await flushPendingEdit();
                selectedCourseId = unit.id;
                pendingDeleteConfirm = false;
                deleteCourseBtn.textContent = t("deleteCourseBtn");
                renderCourseTree();
              });

              unitUl.appendChild(li);
            }

            lessonListEl.appendChild(unitUl);
          }
        }

        courseGroupEl.appendChild(lessonListEl);
      }

      treeNodes.push(courseGroupEl);
    }

    courseTree.replaceChildren(...treeNodes);
    renderViewer();
  }

  function getActiveExportMarkdown(scrubAuthImages) {
    const raw = markdownPreview.value || "";
    const promptKey = studyPromptSelect.value || "none";
    return shared.prepareExternalMarkdown(raw, {
      scrubAuthImages,
      promptKey,
      lang: currentLang
    });
  }

  function buildDiagnosticString() {
    const manifest = (compat.getManifest && compat.getManifest()) || {};
    const version = manifest.version || "2.0.0";
    const browserBrand = compat.getBrowserBrand ? compat.getBrowserBrand() : "Chrome";
    return `FedNotes Collector v${version} | ${browserBrand} | ${currentLang.toUpperCase()}`;
  }

  // --- Event Listeners ---

  tabNotesBtn.addEventListener("click", () => switchTab("notes"));
  tabFeedbackBtn.addEventListener("click", () => switchTab("feedback"));

  // Synchronous requestHostPermission with ZERO await before it!
  grantPermissionBtn.addEventListener("click", () => {
    const req = compat.requestHostPermission();
    Promise.resolve(req)
      .then((granted) => {
        hasHostPermission = Boolean(granted);
        if (granted && lastCrawlState && lastCrawlState.errorKey === "errHostPermission") {
          lastCrawlState = { ...lastCrawlState, errorKey: null };
          showError("");
        }
        updatePermissionBanner();
      })
      .catch(() => {
        hasHostPermission = false;
        updatePermissionBanner();
      });
  });

  openOptionsBtn.addEventListener("click", () => {
    compat.openOptionsPage();
  });

  targetModeSelect.addEventListener("change", updateTargetModeUI);

  searchNotesInput.addEventListener("input", () => {
    searchQuery = searchNotesInput.value || "";
    renderCourseTree();
  });

  startBtn.addEventListener("click", async () => {
    try {
      await flushPendingEdit();
      showError("");
      const isAppend = courses.length > 0 && targetModeSelect.value === "append";
      const targetCourseId = isAppend ? resumeCourseSelect.value : null;
      selectedCourseId = targetCourseId || null;
      lastBadgeCount = 0;

      const res = await compat.sendMessage({
        type: "START_CRAWL",
        courseTitle: isAppend ? "" : courseTitleInput.value,
        targetCourseId
      });

      if (res && res.ok === false) {
        if (res.errorKey === "errHostPermission" || res.code === "HOST_PERMISSION_MISSING") {
          hasHostPermission = false;
          updatePermissionBanner();
        }
        const msg = res.errorKey
          ? t(res.errorKey, res.errorParams || {})
          : res.error || t("errUnexpected");
        showError(msg);
      }
    } catch (err) {
      showError(`${t("errUnexpected")} (${(err && err.message) || ""})`);
    }
  });

  stopBtn.addEventListener("click", async () => {
    try {
      await compat.sendMessage({ type: "STOP_CRAWL" });
    } catch {
      // Ignore
    }
  });

  singleBtn.addEventListener("click", async () => {
    try {
      await flushPendingEdit();
      showError("");
      const isAppend = courses.length > 0 && targetModeSelect.value === "append";
      // CRITICAL: When "Create New Note" (isAppend = false), MUST pass courseId: null!
      const targetId = isAppend ? resumeCourseSelect.value : null;

      const res = await compat.sendMessage({
        type: "CAPTURE_SINGLE_PAGE",
        courseId: targetId,
        isAppendMode: isAppend,
        courseTitle: isAppend ? "" : courseTitleInput.value
      });

      if (res && res.ok === false) {
        if (res.errorKey === "errHostPermission" || res.code === "HOST_PERMISSION_MISSING") {
          hasHostPermission = false;
          updatePermissionBanner();
        }
        const msg = res.errorKey
          ? t(res.errorKey, res.errorParams || {})
          : res.error || t("errUnexpected");
        showError(msg);
        return;
      }

      if (res && res.course) {
        selectedCourseId = res.course.id;
        if (!courses.some((c) => c.id === res.course.id)) {
          courses = [res.course, ...courses];
        }
        renderCourseTree();
      }
      if (res && res.statusKey) {
        statusText.textContent = t(res.statusKey, res.statusParams || {});
      }
    } catch (err) {
      showError(`${t("errUnexpected")} (${(err && err.message) || ""})`);
    }
  });

  saveMetaBtn.addEventListener("click", async () => {
    if (!selectedCourseId) return;
    try {
      await compat.sendMessage({
        type: "UPDATE_COURSE_META",
        courseId: selectedCourseId,
        courseName: editCourseNameInput.value.trim(),
        lessonTitle: editLessonTitleInput.value.trim()
      });
      metaSavedMsg.textContent = t("metaSavedMsg");
      metaSavedMsg.classList.remove("hidden");
      clearTimeout(metaSavedTimer);
      metaSavedTimer = setTimeout(() => {
        metaSavedMsg.classList.add("hidden");
      }, 1800);
    } catch {
      showError(t("errUnexpected"));
    }
  });

  markdownPreview.addEventListener("input", () => {
    if (!selectedCourseId) return;
    const targetId = selectedCourseId;
    const nextText = markdownPreview.value;
    pendingEdit = { courseId: targetId, markdown: nextText };
    clearTimeout(editSaveTimer);
    editSaveTimer = setTimeout(() => {
      flushPendingEdit();
    }, 400);
  });

  markdownPreview.addEventListener("blur", () => {
    flushPendingEdit();
  });

  resetMarkdownBtn.addEventListener("click", async () => {
    if (!selectedCourseId) return;
    clearTimeout(editSaveTimer);
    editSaveTimer = null;
    pendingEdit = null;
    const res = await compat.sendMessage({
      type: "RESET_COURSE_MARKDOWN",
      courseId: selectedCourseId
    });
    if (res && res.course) {
      markdownPreview.value = shared.buildCourseMarkdown(res.course);
      resetMarkdownBtn.classList.add("hidden");
    }
  });

  copyBtn.addEventListener("click", async () => {
    await flushPendingEdit();
    const text = getActiveExportMarkdown(false);
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = t("copiedBtn");
    } catch {
      copyBtn.textContent = t("copyFailedBtn");
    }
    setTimeout(() => {
      copyBtn.textContent = t("copyBtn");
    }, 1800);
  });

  copyNotionBtn.addEventListener("click", async () => {
    await flushPendingEdit();
    const text = getActiveExportMarkdown(true);
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      copyNotionBtn.textContent = t("copiedBtn");
    } catch {
      copyNotionBtn.textContent = t("copyFailedBtn");
    }
    setTimeout(() => {
      copyNotionBtn.textContent = t("copyNotionBtn");
    }, 1800);
  });

  downloadNotebookLmBtn.addEventListener("click", async () => {
    await flushPendingEdit();
    const course = courses.find((c) => c.id === selectedCourseId);
    const text = getActiveExportMarkdown(true);
    if (!course || !text) return;

    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = shared.sanitizeFilename(course.title, "fednotes");
    a.href = url;
    a.download = `${safeName}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);

    downloadNotebookLmBtn.textContent = t("downloadedMsg");
    setTimeout(() => {
      downloadNotebookLmBtn.textContent = t("downloadNotebookLmBtn");
    }, 1800);
  });

  exportDocxBtn.addEventListener("click", async () => {
    await flushPendingEdit();
    const course = courses.find((c) => c.id === selectedCourseId);
    if (!course || !markdownPreview.value) return;
    const blob = exporter.buildDocxBlob(markdownPreview.value);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = shared.sanitizeFilename(course.title, "fednotes");
    a.href = url;
    a.download = `${safeName}.docx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  });

  exportPdfBtn.addEventListener("click", async () => {
    await flushPendingEdit();
    const course = courses.find((c) => c.id === selectedCourseId);
    if (!course || !markdownPreview.value) return;
    await compat.sendMessage({
      type: "OPEN_PRINT_VIEW",
      title: course.title,
      markdown: markdownPreview.value,
      language: currentLang
    });
  });

  deleteCourseBtn.addEventListener("click", async () => {
    if (isRunning || !selectedCourseId) return;
    if (!pendingDeleteConfirm) {
      pendingDeleteConfirm = true;
      deleteCourseBtn.textContent = t("deleteCourseConfirm");
      clearTimeout(confirmDeleteTimer);
      confirmDeleteTimer = setTimeout(() => {
        pendingDeleteConfirm = false;
        deleteCourseBtn.textContent = t("deleteCourseBtn");
      }, 3000);
      return;
    }
    pendingDeleteConfirm = false;
    clearTimeout(confirmDeleteTimer);
    clearTimeout(editSaveTimer);
    pendingEdit = null;
    deleteCourseBtn.textContent = t("deleteCourseBtn");
    await compat.sendMessage({
      type: "DELETE_COURSE",
      courseId: selectedCourseId
    });
  });

  clearAllBtn.addEventListener("click", async () => {
    if (isRunning) return;
    if (!pendingClearConfirm) {
      pendingClearConfirm = true;
      clearAllBtn.textContent = t("clearAllConfirm");
      clearTimeout(confirmClearTimer);
      confirmClearTimer = setTimeout(() => {
        pendingClearConfirm = false;
        clearAllBtn.textContent = t("clearAllBtn");
      }, 3000);
      return;
    }
    pendingClearConfirm = false;
    clearTimeout(confirmClearTimer);
    clearTimeout(editSaveTimer);
    pendingEdit = null;
    clearAllBtn.textContent = t("clearAllBtn");
    await compat.sendMessage({ type: "CLEAR_ALL_COURSES" });
  });

  copyDiagBtn.addEventListener("click", async () => {
    const diagText = buildDiagnosticString();
    try {
      await navigator.clipboard.writeText(diagText);
      diagFallbackGroup.classList.add("hidden");
      copyDiagBtn.textContent = t("diagCopiedMsg");
      setTimeout(() => {
        copyDiagBtn.textContent = t("copyDiagBtn");
      }, 1800);
    } catch {
      diagFallbackBox.value = diagText;
      diagFallbackGroup.classList.remove("hidden");
      diagFallbackBox.focus();
      diagFallbackBox.select();
    }
  });

  openFeedbackFormBtn.addEventListener("click", () => {
    const url =
      shared && typeof shared.getFeedbackFormUrl === "function"
        ? shared.getFeedbackFormUrl(currentLang)
        : shared.FEDNOTES_CONFIG.FEEDBACK_FORM_URL;
    if (shared.isConfiguredUrl(url)) compat.tabsCreate({ url });
  });

  openStoreReviewBtn.addEventListener("click", () => {
    const url = compat.isFirefox()
      ? shared.FEDNOTES_CONFIG.FIREFOX_AMO_REVIEW_URL
      : shared.FEDNOTES_CONFIG.CHROME_STORE_REVIEW_URL;
    if (shared.isConfiguredUrl(url)) compat.tabsCreate({ url });
  });

  openPrivacyBtn.addEventListener("click", () => {
    const url = shared.FEDNOTES_CONFIG.PRIVACY_POLICY_URL;
    if (shared.isConfiguredUrl(url)) compat.tabsCreate({ url });
  });

  openGithubBtn.addEventListener("click", () => {
    const url = shared.FEDNOTES_CONFIG.GITHUB_REPO_URL;
    if (shared.isConfiguredUrl(url)) compat.tabsCreate({ url });
  });

  window.addEventListener("beforeunload", () => {
    clearThumbUrls();
    flushPendingEdit();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushPendingEdit();
    }
  });

  compat.onMessage((message) => {
    if (!message || !message.type) return;
    if (message.type === "CRAWL_STATE_UPDATED") {
      renderCrawlState(message.payload);
    }
    if (message.type === "COURSES_UPDATED") {
      courses = Array.isArray(message.payload) ? message.payload : [];
      renderCourseTree();
    }
    if (message.type === "SETTINGS_UPDATED" && message.payload) {
      currentLang = normalizeLang(message.payload.language);
      applyTranslations();
    }
  });

  async function init() {
    try {
      const state = await compat.sendMessage({ type: "GET_STATE" });
      if (!state) return;
      currentLang = normalizeLang(state.settings && state.settings.language);
      courses = Array.isArray(state.courses) ? state.courses : [];
      lastCrawlState = state.crawlState || null;
      hasHostPermission =
        typeof state.hasHostPermission === "boolean" ? state.hasHostPermission : true;
      applyTranslations();
    } catch {
      applyTranslations();
    }
  }

  init();
})();
