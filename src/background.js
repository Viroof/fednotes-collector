if (typeof importScripts === "function" && typeof globalThis.FEDNOTES_COMPAT === "undefined") {
  importScripts("./compat.js", "./shared.js");
}

/*
 * FedNotes Collector - event-driven Manifest V3 background controller.
 * Manages the storage.session crawl FSM, watchdog alarm, and single-writer storage queue.
 */
(function initFednotesBackground(root) {
  "use strict";

  const WATCHDOG_ALARM = "fednotes-crawl-watchdog";
  const WATCHDOG_DELAY_MINUTES = 0.5;
  const BADGE_COLOR = "#2563eb";

  function isSupportedFedericaUrl(url) {
    if (!url || typeof url !== "string") return false;
    try {
      const parsed = new URL(url);
      return (
        (parsed.protocol === "https:" || parsed.protocol === "http:") &&
        (parsed.hostname === "federica.eu" || parsed.hostname.endsWith(".federica.eu"))
      );
    } catch {
      return false;
    }
  }

  function createIdleCrawlState(patch = {}) {
    return {
      running: false,
      phase: "IDLE",
      stepToken: 0,
      sawLoading: false,
      tabId: null,
      courseId: null,
      courseTitle: "",
      isAppendMode: false,
      lockedCourseName: "",
      lockedLessonTitle: "",
      lockedUnitTitle: "",
      pagesCollected: 0,
      pendingSkippedVideos: 0,
      previousUrl: "",
      previousSignature: "",
      visitedSignatures: [],
      stopRequested: false,
      statusKey: "statusReady",
      statusParams: {},
      errorKey: "",
      errorDetail: "",
      ...patch
    };
  }

  function sanitizeSection(sec, now) {
    return {
      id: typeof sec.id === "string" && sec.id ? sec.id : `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: typeof sec.title === "string" ? sec.title : "",
      url: typeof sec.url === "string" ? sec.url : "",
      markdown: typeof sec.markdown === "string" ? sec.markdown : "",
      images: Array.isArray(sec.images)
        ? sec.images
            .filter((img) => img && typeof img.src === "string")
            .map((img) => ({ alt: typeof img.alt === "string" ? img.alt : "", src: img.src }))
        : [],
      hasVideo: Boolean(sec.hasVideo),
      interactiveCount: Number(sec.interactiveCount) || 0,
      signature: typeof sec.signature === "string" ? sec.signature : "",
      capturedAt: typeof sec.capturedAt === "string" ? sec.capturedAt : now
    };
  }

  function sanitizeCourse(raw, now) {
    const sections = Array.isArray(raw.sections) ? raw.sections.filter(Boolean).map((s) => sanitizeSection(s, now)) : [];
    return {
      id: String(raw.id),
      courseName: typeof raw.courseName === "string" ? raw.courseName.trim() : "",
      lessonTitle: typeof raw.lessonTitle === "string" ? raw.lessonTitle.trim() : "",
      title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : "Federica Course",
      createdAt: typeof raw.createdAt === "string" ? raw.createdAt : now,
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : now,
      skippedVideos: Math.max(0, Number(raw.skippedVideos) || 0),
      editedMarkdown: typeof raw.editedMarkdown === "string" ? raw.editedMarkdown : null,
      sections
    };
  }

  function createBackgroundController({ compat, shared } = {}) {
    const api = compat || root.FEDNOTES_COMPAT;
    const lib = shared || root.FEDNOTES_SHARED;
    if (!api) throw new Error("FEDNOTES_COMPAT is required");
    if (!lib) throw new Error("FEDNOTES_SHARED is required");

    let storageQueue = Promise.resolve();
    let crawlQueue = Promise.resolve();
    let stopFlag = false;
    let idCounter = 0;

    function generateCourseId() {
      idCounter += 1;
      return `course-${Date.now()}-${idCounter}`;
    }

    function detectDefaultLanguage() {
      try {
        const uiLang = String(api.getUILanguage() || "tr").toLowerCase();
        if (uiLang.startsWith("it")) return "it";
        if (uiLang.startsWith("tr")) return "tr";
        return "en";
      } catch {
        return "tr";
      }
    }

    function getDefaultSettings() {
      return {
        language: detectDefaultLanguage(),
        contentSelector: "",
        nextSelector: ""
      };
    }

    function enqueueStorageMutation(task) {
      const result = storageQueue.then(task, task);
      storageQueue = result.then(
        () => undefined,
        () => undefined
      );
      return result;
    }

    function enqueueCrawlTransition(task) {
      const result = crawlQueue.then(task, task);
      crawlQueue = result.then(
        () => undefined,
        () => undefined
      );
      return result;
    }

    function broadcast(type, payload) {
      api.sendMessage({ type, payload }).catch(() => {
        /* sidebar may be closed */
      });
    }

    async function loadCrawlState() {
      const data = await api.storageSessionGet("crawlState");
      if (data && data.crawlState && typeof data.crawlState === "object") {
        const merged = createIdleCrawlState(data.crawlState);
        merged.running = merged.phase !== "IDLE";
        merged.visitedSignatures = Array.isArray(merged.visitedSignatures) ? merged.visitedSignatures : [];
        return merged;
      }
      return createIdleCrawlState();
    }

    async function saveCrawlState(patch) {
      const current = await loadCrawlState();
      const next = { ...current, ...patch };
      next.running = next.phase !== "IDLE";
      await api.storageSessionSet({ crawlState: next });
      await api.setActionBadge(next.running ? String(next.pagesCollected || 0) : "", next.running ? BADGE_COLOR : undefined);
      broadcast("CRAWL_STATE_UPDATED", next);
      return next;
    }

    async function finishCrawl(patch = {}) {
      await api.alarmsClear(WATCHDOG_ALARM).catch(() => {});
      return saveCrawlState({
        phase: "IDLE",
        running: false,
        sawLoading: false,
        stopRequested: false,
        ...patch
      });
    }

    async function getStorageData() {
      const data = await api.storageLocalGet(["courses", "settings"]);
      return {
        courses: Array.isArray(data.courses) ? data.courses : [],
        settings: { ...getDefaultSettings(), ...(data.settings || {}) }
      };
    }

    async function saveCourses(courses) {
      await api.storageLocalSet({ courses });
      broadcast("COURSES_UPDATED", courses);
    }

    async function ensureContentScript(tabId) {
      try {
        await api.sendTabMessage(tabId, { type: "PING" }, { frameId: 0 });
      } catch {
        await api.executeContentScript(tabId, ["src/content.js"]);
      }
    }

    async function sendToTab(tabId, message) {
      await ensureContentScript(tabId);
      return api.sendTabMessage(tabId, message, { frameId: 0 });
    }

    function incrementSkippedVideosInCourse(courseId, delta = 1) {
      return enqueueStorageMutation(async () => {
        const { courses } = await getStorageData();
        const target = courses.find((c) => c.id === courseId);
        if (!target) return false;
        target.skippedVideos = (Number(target.skippedVideos) || 0) + delta;
        target.updatedAt = new Date().toISOString();
        await saveCourses(courses);
        return true;
      });
    }

    function upsertSection({
      courseId,
      isAppendMode = false,
      lockedUnitTitle = "",
      lockedCourseName = "",
      lockedLessonTitle = "",
      extracted,
      pendingSkippedVideos = 0
    }) {
      return enqueueStorageMutation(async () => {
        const { courses } = await getStorageData();
        const now = new Date().toISOString();
        let targetCourse = courseId ? courses.find((c) => c.id === courseId) : null;

        if (!targetCourse) {
          targetCourse = {
            id: courseId || generateCourseId(),
            courseName: (lockedCourseName || extracted.courseName || "").trim(),
            lessonTitle: (lockedLessonTitle || extracted.lessonTitle || "").trim(),
            title: (lockedUnitTitle || extracted.unitTitle || extracted.title || "Federica Course").trim(),
            createdAt: now,
            updatedAt: now,
            skippedVideos: Math.max(0, Number(pendingSkippedVideos) || 0),
            sections: [],
            editedMarkdown: null
          };
          courses.unshift(targetCourse);
        } else {
          if (!isAppendMode) {
            if (!targetCourse.courseName && (lockedCourseName || extracted.courseName)) {
              targetCourse.courseName = (lockedCourseName || extracted.courseName || "").trim();
            }
            if (!targetCourse.lessonTitle && (lockedLessonTitle || extracted.lessonTitle)) {
              targetCourse.lessonTitle = (lockedLessonTitle || extracted.lessonTitle || "").trim();
            }
          }
          if (pendingSkippedVideos > 0) {
            targetCourse.skippedVideos = (Number(targetCourse.skippedVideos) || 0) + pendingSkippedVideos;
          }
        }

        const alreadyExists = targetCourse.sections.some((s) => s.signature === extracted.signature);
        if (!alreadyExists && !extracted.isEmpty) {
          const newSection = {
            id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: extracted.title || "",
            url: extracted.url || "",
            markdown: extracted.markdown || "",
            images: Array.isArray(extracted.images) ? extracted.images : [],
            hasVideo: Boolean(extracted.hasVideo),
            interactiveCount: Number(extracted.interactiveCount) || 0,
            signature: extracted.signature || "",
            capturedAt: now
          };
          targetCourse.sections.push(newSection);

          if (typeof targetCourse.editedMarkdown === "string") {
            const formatted = lib.formatSectionMarkdown(newSection);
            if (targetCourse.editedMarkdown.trim() === "") {
              targetCourse.editedMarkdown = formatted;
            } else {
              targetCourse.editedMarkdown = `${targetCourse.editedMarkdown.trim()}\n\n---\n\n${formatted}`;
            }
          }

          targetCourse.updatedAt = now;
          await saveCourses(courses);
          return { added: true, course: targetCourse };
        }

        if (pendingSkippedVideos > 0) {
          targetCourse.updatedAt = now;
          await saveCourses(courses);
        }
        return { added: false, course: targetCourse };
      });
    }

    async function runExtractStep(expectedStepToken) {
      let state = await loadCrawlState();
      if (state.phase === "IDLE") return state;
      if (expectedStepToken !== undefined && state.stepToken !== expectedStepToken) {
        return state;
      }
      if (state.stopRequested || stopFlag) {
        return finishCrawl({
          statusKey: "statusStopped",
          statusParams: { n: state.pagesCollected }
        });
      }

      let tab;
      try {
        tab = await api.tabsGet(state.tabId);
      } catch {
        return finishCrawl({ statusKey: "statusTabClosed", statusParams: {} });
      }
      if (!tab) {
        return finishCrawl({ statusKey: "statusTabClosed", statusParams: {} });
      }
      if (!isSupportedFedericaUrl(tab.url)) {
        const hasPerm = await api.hasHostPermission();
        return finishCrawl({
          errorKey: hasPerm ? "errAuthLogin" : "errHostPermission",
          errorDetail: "",
          statusKey: "statusError",
          statusParams: {}
        });
      }

      state = await saveCrawlState({
        phase: "EXTRACTING",
        sawLoading: false,
        statusKey: "statusReading",
        statusParams: { n: state.pagesCollected + 1 }
      });

      try {
        const { settings } = await getStorageData();
        const extracted = await sendToTab(state.tabId, {
          type: "EXTRACT_PAGE",
          contentSelector: settings.contentSelector,
          highlight: true,
          lang: settings.language
        });

        state = await loadCrawlState();
        if (state.phase === "IDLE") return state;
        if (state.stopRequested || stopFlag) {
          return finishCrawl({
            statusKey: "statusStopped",
            statusParams: { n: state.pagesCollected }
          });
        }

        if (!extracted || extracted.pageType === "AUTH_LOGIN") {
          return finishCrawl({
            errorKey: "errAuthLogin",
            errorDetail: "",
            statusKey: "statusError",
            statusParams: {}
          });
        }

        if (extracted.signature && state.visitedSignatures.includes(extracted.signature)) {
          return finishCrawl({
            statusKey: "statusDoneNoChange",
            statusParams: { n: state.pagesCollected }
          });
        }

        const visitedSignatures = extracted.signature
          ? [...state.visitedSignatures, extracted.signature]
          : state.visitedSignatures.slice();

        let lockedUnitTitle = state.lockedUnitTitle;
        let lockedCourseName = state.lockedCourseName;
        let lockedLessonTitle = state.lockedLessonTitle;
        if (!state.isAppendMode) {
          if (!lockedUnitTitle) {
            lockedUnitTitle = (extracted.unitTitle || extracted.title || "Federica Course").trim();
          }
          if (!lockedCourseName && extracted.courseName) {
            lockedCourseName = extracted.courseName.trim();
          }
          if (!lockedLessonTitle && extracted.lessonTitle) {
            lockedLessonTitle = extracted.lessonTitle.trim();
          }
        }

        let pagesCollected = state.pagesCollected;
        let pendingSkippedVideos = state.pendingSkippedVideos || 0;
        let statusKeyAfterExtract = "statusLookingNext";

        if (extracted.pageType === "VIDEO_ONLY") {
          statusKeyAfterExtract = "statusVideoSkipped";
          const incrementedExisting =
            state.isAppendMode || pagesCollected > 0
              ? await incrementSkippedVideosInCourse(state.courseId, 1)
              : false;
          if (!incrementedExisting) {
            pendingSkippedVideos += 1;
          }
        } else if (!extracted.isEmpty) {
          const result = await upsertSection({
            courseId: state.courseId,
            isAppendMode: state.isAppendMode,
            lockedUnitTitle,
            lockedCourseName,
            lockedLessonTitle,
            extracted,
            pendingSkippedVideos
          });
          if (result.added) {
            pagesCollected += 1;
          }
          pendingSkippedVideos = 0;
        }

        state = await loadCrawlState();
        if (state.stopRequested || stopFlag) {
          return finishCrawl({
            pagesCollected,
            pendingSkippedVideos,
            courseTitle: lockedUnitTitle,
            lockedUnitTitle,
            lockedCourseName,
            lockedLessonTitle,
            visitedSignatures,
            statusKey: "statusStopped",
            statusParams: { n: pagesCollected }
          });
        }

        const nextStepToken = state.stepToken + 1;
        state = await saveCrawlState({
          phase: "WAITING_NEXT",
          stepToken: nextStepToken,
          sawLoading: false,
          courseTitle: lockedUnitTitle,
          lockedUnitTitle,
          lockedCourseName,
          lockedLessonTitle,
          pagesCollected,
          pendingSkippedVideos,
          visitedSignatures,
          previousUrl: extracted.url || tab.url || "",
          previousSignature: extracted.signature || "",
          statusKey: statusKeyAfterExtract,
          statusParams: { n: pagesCollected }
        });

        const clickResult = await sendToTab(state.tabId, {
          type: "CLICK_NEXT",
          nextSelector: settings.nextSelector,
          contentSelector: settings.contentSelector,
          previousSignature: extracted.signature || "",
          stepToken: nextStepToken
        });

        if (!clickResult || !clickResult.clicked) {
          if (pagesCollected === 0 && pendingSkippedVideos > 0) {
            return finishCrawl({
              statusKey: "statusDoneVideoOnly",
              statusParams: { n: pendingSkippedVideos }
            });
          }
          return finishCrawl({
            statusKey: "statusDoneEnd",
            statusParams: { n: pagesCollected }
          });
        }

        state = await saveCrawlState({
          statusKey: "statusWaitingNext",
          statusParams: { n: pagesCollected }
        });
        await api.alarmsCreate(WATCHDOG_ALARM, { delayInMinutes: WATCHDOG_DELAY_MINUTES });
        return state;
      } catch (err) {
        return finishCrawl({
          errorKey: "errUnexpected",
          errorDetail: err && err.message ? err.message : "",
          statusKey: "statusError",
          statusParams: {}
        });
      }
    }

    async function handleStartCrawl(message) {
      return enqueueCrawlTransition(async () => {
        const current = await loadCrawlState();
        if (current.phase !== "IDLE") {
          return { ok: false, reason: "ALREADY_RUNNING" };
        }

        const hasPerm = await api.hasHostPermission();
        if (!hasPerm) {
          await saveCrawlState({
            errorKey: "errHostPermission",
            errorDetail: "",
            statusKey: "statusReady",
            statusParams: {}
          });
          return {
            ok: false,
            reason: "HOST_PERMISSION_MISSING",
            code: "HOST_PERMISSION_MISSING",
            errorKey: "errHostPermission"
          };
        }

        const tabs = await api.tabsQuery({ active: true, lastFocusedWindow: true });
        const activeTab = Array.isArray(tabs) ? tabs[0] : null;
        if (!activeTab) {
          return { ok: false, reason: "NO_ACTIVE_TAB", errorKey: "errNotFederica" };
        }
        if (!isSupportedFedericaUrl(activeTab.url)) {
          await saveCrawlState({
            errorKey: "errNotFederica",
            errorDetail: "",
            statusKey: "statusReady",
            statusParams: {}
          });
          return { ok: false, reason: "NOT_FEDERICA_TAB", errorKey: "errNotFederica" };
        }

        const { courses } = await getStorageData();
        const existingCourse = message.targetCourseId
          ? courses.find((c) => c.id === message.targetCourseId)
          : null;
        const isAppendMode = Boolean(existingCourse);
        const courseId = existingCourse ? existingCourse.id : generateCourseId();
        const lockedUnitTitle = existingCourse
          ? existingCourse.title
          : String(message.courseTitle || "").trim();
        const lockedCourseName = existingCourse ? existingCourse.courseName || "" : "";
        const lockedLessonTitle = existingCourse ? existingCourse.lessonTitle || "" : "";
        const stepToken = (current.stepToken || 0) + 1;
        stopFlag = false;

        await saveCrawlState(
          createIdleCrawlState({
            phase: "EXTRACTING",
            running: true,
            stepToken,
            sawLoading: false,
            tabId: activeTab.id,
            courseId,
            courseTitle: lockedUnitTitle,
            isAppendMode,
            lockedCourseName,
            lockedLessonTitle,
            lockedUnitTitle,
            pagesCollected: 0,
            pendingSkippedVideos: 0,
            previousUrl: activeTab.url || "",
            previousSignature: "",
            visitedSignatures: [],
            stopRequested: false,
            statusKey: "statusStarting",
            statusParams: {},
            errorKey: "",
            errorDetail: ""
          })
        );

        try {
          const focusRes = await sendToTab(activeTab.id, {
            type: "EXIT_FOCUS_MODE",
            stepToken
          });
          if (focusRes && focusRes.exited) {
            await saveCrawlState({
              phase: "WAITING_FOCUS_EXIT",
              sawLoading: false,
              statusKey: "statusFocusExit",
              statusParams: {}
            });
            await api.alarmsCreate(WATCHDOG_ALARM, { delayInMinutes: WATCHDOG_DELAY_MINUTES });
            return { ok: true };
          }
        } catch (err) {
          await finishCrawl({
            errorKey: "errUnexpected",
            errorDetail: err && err.message ? err.message : "",
            statusKey: "statusError",
            statusParams: {}
          });
          return {
            ok: false,
            reason: "START_FAILED",
            errorKey: "errUnexpected",
            error: err && err.message ? err.message : ""
          };
        }

        await runExtractStep(stepToken);
        return { ok: true };
      });
    }

    async function handleStopCrawl() {
      stopFlag = true;
      return enqueueCrawlTransition(async () => {
        const state = await loadCrawlState();
        if (state.phase === "IDLE") {
          return { ok: true };
        }
        if (state.phase === "WAITING_FOCUS_EXIT" || state.phase === "WAITING_NEXT") {
          await finishCrawl({
            statusKey: "statusStopped",
            statusParams: { n: state.pagesCollected }
          });
          return { ok: true };
        }
        await saveCrawlState({
          stopRequested: true,
          statusKey: "statusStopping",
          statusParams: {}
        });
        return { ok: true };
      });
    }

    async function handleCaptureSinglePage(message) {
      const state = await loadCrawlState();
      if (state.phase !== "IDLE") {
        return { ok: false, reason: "ALREADY_RUNNING" };
      }

      const hasPerm = await api.hasHostPermission();
      if (!hasPerm) {
        await saveCrawlState({
          errorKey: "errHostPermission",
          errorDetail: "",
          statusKey: "statusReady",
          statusParams: {}
        });
        return {
          ok: false,
          reason: "HOST_PERMISSION_MISSING",
          code: "HOST_PERMISSION_MISSING",
          errorKey: "errHostPermission"
        };
      }

      const tabs = await api.tabsQuery({ active: true, lastFocusedWindow: true });
      const activeTab = Array.isArray(tabs) ? tabs[0] : null;
      if (!activeTab) {
        return { ok: false, reason: "NO_ACTIVE_TAB", errorKey: "errNotFederica" };
      }
      if (!isSupportedFedericaUrl(activeTab.url)) {
        await saveCrawlState({
          errorKey: "errNotFederica",
          errorDetail: "",
          statusKey: "statusReady",
          statusParams: {}
        });
        return { ok: false, reason: "NOT_FEDERICA_TAB", errorKey: "errNotFederica" };
      }

      try {
        const { settings } = await getStorageData();
        const extracted = await sendToTab(activeTab.id, {
          type: "EXTRACT_PAGE",
          contentSelector: settings.contentSelector,
          highlight: true,
          lang: settings.language
        });

        if (!extracted || extracted.pageType === "AUTH_LOGIN") {
          await saveCrawlState({
            errorKey: "errAuthLogin",
            errorDetail: "",
            statusKey: "statusError",
            statusParams: {}
          });
          return { ok: false, reason: "AUTH_LOGIN", errorKey: "errAuthLogin" };
        }

        if (extracted.pageType === "VIDEO_ONLY") {
          await saveCrawlState({
            errorKey: "",
            errorDetail: "",
            statusKey: "statusVideoSkipped",
            statusParams: {}
          });
          return {
            ok: true,
            skipped: true,
            reason: "VIDEO_ONLY",
            statusKey: "statusVideoSkipped",
            statusParams: {}
          };
        }

        if (extracted.isEmpty) {
          await saveCrawlState({
            errorKey: "errEmptyContent",
            errorDetail: "",
            statusKey: "statusReady",
            statusParams: {}
          });
          return { ok: false, reason: "EMPTY_CONTENT", errorKey: "errEmptyContent" };
        }

        const isAppendMode = Boolean(message.isAppendMode && message.courseId);
        const courseId = isAppendMode ? message.courseId : generateCourseId();
        const lockedUnitTitle = (message.courseTitle || extracted.unitTitle || extracted.title || "Federica Course").trim();

        const result = await upsertSection({
          courseId,
          isAppendMode,
          lockedUnitTitle,
          lockedCourseName: isAppendMode ? "" : (extracted.courseName || "").trim(),
          lockedLessonTitle: isAppendMode ? "" : (extracted.lessonTitle || "").trim(),
          extracted,
          pendingSkippedVideos: 0
        });

        const statusKey = result.added ? "statusSingleAdded" : "statusSingleDuplicate";
        const statusParams = { title: extracted.title || "" };
        await saveCrawlState({
          errorKey: "",
          errorDetail: "",
          statusKey,
          statusParams
        });
        return { ok: true, course: result.course, added: result.added, statusKey, statusParams };
      } catch (err) {
        await saveCrawlState({
          errorKey: "errUnexpected",
          errorDetail: err && err.message ? err.message : "",
          statusKey: "statusError",
          statusParams: {}
        });
        return {
          ok: false,
          reason: "CAPTURE_FAILED",
          errorKey: "errUnexpected",
          error: err && err.message ? err.message : ""
        };
      }
    }

    async function handleFocusExitSettled(message) {
      return enqueueCrawlTransition(async () => {
        const state = await loadCrawlState();
        if (state.phase !== "WAITING_FOCUS_EXIT") return { ok: false };
        if (message.stepToken !== undefined && message.stepToken !== state.stepToken) {
          return { ok: false };
        }
        await api.alarmsClear(WATCHDOG_ALARM).catch(() => {});
        await runExtractStep(state.stepToken);
        return { ok: true };
      });
    }

    async function handleNextPageSettled(message) {
      return enqueueCrawlTransition(async () => {
        const state = await loadCrawlState();
        if (state.phase !== "WAITING_NEXT") return { ok: false };
        if (message.stepToken !== undefined && message.stepToken !== state.stepToken) {
          return { ok: false };
        }
        if (message.signature && message.signature === state.previousSignature) {
          return { ok: false };
        }
        await api.alarmsClear(WATCHDOG_ALARM).catch(() => {});
        await runExtractStep(state.stepToken);
        return { ok: true };
      });
    }

    async function handleTabUpdated(tabId, changeInfo, tab) {
      return enqueueCrawlTransition(async () => {
        const state = await loadCrawlState();
        if (state.phase === "IDLE" || tabId !== state.tabId) return;

        if (changeInfo && changeInfo.status === "loading") {
          await saveCrawlState({ sawLoading: true });
          return;
        }

        if (!changeInfo || changeInfo.status !== "complete") return;

        let resolvedTab = tab;
        if (!resolvedTab || resolvedTab.url === undefined) {
          try {
            resolvedTab = await api.tabsGet(tabId);
          } catch {
            await finishCrawl({ statusKey: "statusTabClosed", statusParams: {} });
            return;
          }
        }

        const currentUrl = resolvedTab ? resolvedTab.url : undefined;
        if (!isSupportedFedericaUrl(currentUrl)) {
          const hasPerm = await api.hasHostPermission();
          await finishCrawl({
            errorKey: hasPerm ? "errAuthLogin" : "errHostPermission",
            errorDetail: "",
            statusKey: "statusError",
            statusParams: {}
          });
          return;
        }

        if (state.phase === "WAITING_FOCUS_EXIT") {
          await api.alarmsClear(WATCHDOG_ALARM).catch(() => {});
          await runExtractStep(state.stepToken);
          return;
        }

        if (state.phase === "WAITING_NEXT") {
          if (currentUrl !== state.previousUrl) {
            await api.alarmsClear(WATCHDOG_ALARM).catch(() => {});
            await runExtractStep(state.stepToken);
            return;
          }
          try {
            const { settings } = await getStorageData();
            const sig = await sendToTab(tabId, {
              type: "GET_SIGNATURE",
              contentSelector: settings.contentSelector,
              lang: settings.language
            });
            if (sig && sig.signature && (sig.signature !== state.previousSignature || state.sawLoading)) {
              await api.alarmsClear(WATCHDOG_ALARM).catch(() => {});
              await runExtractStep(state.stepToken);
            }
          } catch {
            /* content script may still be initializing; wait for alarm or next event */
          }
        }
      });
    }

    async function handleTabRemoved(closedTabId) {
      return enqueueCrawlTransition(async () => {
        const state = await loadCrawlState();
        if (state.phase !== "IDLE" && state.tabId === closedTabId) {
          await finishCrawl({ statusKey: "statusTabClosed", statusParams: {} });
        }
      });
    }

    async function handleAlarm(alarm) {
      if (!alarm || alarm.name !== WATCHDOG_ALARM) return;
      return enqueueCrawlTransition(async () => {
        const state = await loadCrawlState();
        if (state.phase === "IDLE") return;
        if (state.phase === "WAITING_FOCUS_EXIT") {
          await runExtractStep(state.stepToken);
          return;
        }
        if (state.phase === "WAITING_NEXT" || state.phase === "EXTRACTING") {
          await finishCrawl({
            statusKey: "statusDoneNoChange",
            statusParams: { n: state.pagesCollected }
          });
        }
      });
    }

    async function handleStartup() {
      await api.clearSessionFallback().catch(() => {});
      await api.storageSessionRemove("crawlState").catch(() => {});
      await api.alarmsClear(WATCHDOG_ALARM).catch(() => {});
      await api.setActionBadge("", "");
    }

    function handleInstalled() {
      api.setupSidePanel();
      api.setActionBadge("", "");
    }

    function handleMessage(message) {
      if (!message || !message.type) return undefined;

      switch (message.type) {
        case "GET_STATE":
          return Promise.all([loadCrawlState(), getStorageData(), api.hasHostPermission()]).then(
            ([crawlState, { courses, settings }, hasHostPermission]) => ({
              crawlState,
              courses,
              settings,
              hasHostPermission
            })
          );

        case "START_CRAWL":
          return handleStartCrawl(message);

        case "STOP_CRAWL":
          return handleStopCrawl();

        case "CAPTURE_SINGLE_PAGE":
          return handleCaptureSinglePage(message);

        case "FOCUS_EXIT_SETTLED":
          return handleFocusExitSettled(message);

        case "NEXT_PAGE_SETTLED":
          return handleNextPageSettled(message);

        case "UPDATE_COURSE_MARKDOWN":
          return enqueueStorageMutation(async () => {
            const { courses } = await getStorageData();
            const target = courses.find((c) => c.id === message.courseId);
            if (!target) return { ok: false };
            target.editedMarkdown = typeof message.markdown === "string" ? message.markdown : "";
            target.updatedAt = new Date().toISOString();
            await api.storageLocalSet({ courses });
            return { ok: true };
          });

        case "RESET_COURSE_MARKDOWN":
          return enqueueStorageMutation(async () => {
            const { courses } = await getStorageData();
            const target = courses.find((c) => c.id === message.courseId);
            if (!target) return { ok: false };
            target.editedMarkdown = null;
            target.updatedAt = new Date().toISOString();
            await saveCourses(courses);
            return { ok: true, course: target };
          });

        case "UPDATE_COURSE_META":
          return enqueueStorageMutation(async () => {
            const { courses } = await getStorageData();
            const target = courses.find((c) => c.id === message.courseId);
            if (!target) return { ok: false };
            if (typeof message.courseName === "string") {
              target.courseName = message.courseName.trim();
            }
            if (typeof message.lessonTitle === "string") {
              target.lessonTitle = message.lessonTitle.trim();
            }
            if (typeof message.title === "string" && message.title.trim()) {
              target.title = message.title.trim();
            }
            target.updatedAt = new Date().toISOString();
            await saveCourses(courses);
            return { ok: true, course: target };
          });

        case "OPEN_PRINT_VIEW":
          return api
            .storageLocalSet({
              printPayload: {
                title: message.title || "FedNotes Collector",
                markdown: message.markdown || "",
                language: message.language || "tr"
              }
            })
            .then(() => api.tabsCreate({ url: api.getURL("src/export/print.html") }))
            .then(() => ({ ok: true }));

        case "SAVE_SETTINGS":
          return enqueueStorageMutation(async () => {
            const { settings } = await getStorageData();
            const incoming = message.settings || {};
            const nextSettings = {
              language: ["tr", "en", "it"].includes(incoming.language) ? incoming.language : settings.language,
              contentSelector: String(incoming.contentSelector ?? settings.contentSelector).trim(),
              nextSelector: String(incoming.nextSelector ?? settings.nextSelector).trim()
            };
            await api.storageLocalSet({ settings: nextSettings });
            broadcast("SETTINGS_UPDATED", nextSettings);
            return { ok: true, settings: nextSettings };
          });

        case "DELETE_COURSE":
          return loadCrawlState().then((state) => {
            if (state.phase !== "IDLE") {
              return { ok: false, reason: "CRAWL_RUNNING" };
            }
            return enqueueStorageMutation(async () => {
              const { courses } = await getStorageData();
              const filtered = courses.filter((c) => c.id !== message.courseId);
              await saveCourses(filtered);
              return { ok: true };
            });
          });

        case "CLEAR_ALL_COURSES":
          return loadCrawlState().then((state) => {
            if (state.phase !== "IDLE") {
              return { ok: false, reason: "CRAWL_RUNNING" };
            }
            return enqueueStorageMutation(async () => {
              await saveCourses([]);
              return { ok: true };
            });
          });

        case "EXPORT_BACKUP":
          return enqueueStorageMutation(async () => {
            const { courses } = await getStorageData();
            return {
              ok: true,
              backup: {
                app: "fednotes-collector",
                version: "2.0.0",
                exportedAt: new Date().toISOString(),
                courses
              }
            };
          });

        case "IMPORT_BACKUP":
          return enqueueStorageMutation(async () => {
            const payload = message.backup;
            if (!payload || typeof payload !== "object" || !Array.isArray(payload.courses)) {
              return { ok: false, reason: "INVALID_BACKUP" };
            }
            if (payload.app && payload.app !== "fednotes-collector") {
              return { ok: false, reason: "INVALID_BACKUP" };
            }

            const { courses } = await getStorageData();
            const now = new Date().toISOString();
            let added = 0;
            let merged = 0;

            for (const rawCourse of payload.courses) {
              if (!rawCourse || typeof rawCourse !== "object" || !rawCourse.id || !Array.isArray(rawCourse.sections)) {
                continue;
              }
              const incoming = sanitizeCourse(rawCourse, now);
              const existing = courses.find((c) => c.id === incoming.id);
              if (!existing) {
                courses.push(incoming);
                added += 1;
                continue;
              }

              let changed = false;
              const existingSigs = new Set(
                (Array.isArray(existing.sections) ? existing.sections : [])
                  .map((s) => (s && s.signature) || "")
                  .filter(Boolean)
              );
              const existingIds = new Set(
                (Array.isArray(existing.sections) ? existing.sections : [])
                  .map((s) => (s && s.id) || "")
                  .filter(Boolean)
              );

              if (!Array.isArray(existing.sections)) {
                existing.sections = [];
              }

              for (const sec of incoming.sections) {
                const duplicate = sec.signature
                  ? existingSigs.has(sec.signature)
                  : existingIds.has(sec.id);
                if (!duplicate) {
                  existing.sections.push(sec);
                  if (sec.signature) existingSigs.add(sec.signature);
                  existingIds.add(sec.id);
                  changed = true;
                }
              }

              if (!existing.courseName && incoming.courseName) {
                existing.courseName = incoming.courseName;
                changed = true;
              }
              if (!existing.lessonTitle && incoming.lessonTitle) {
                existing.lessonTitle = incoming.lessonTitle;
                changed = true;
              }
              const nextSkipped = Math.max(Number(existing.skippedVideos) || 0, incoming.skippedVideos);
              if (nextSkipped !== (Number(existing.skippedVideos) || 0)) {
                existing.skippedVideos = nextSkipped;
                changed = true;
              }

              if (changed) {
                existing.updatedAt = now;
                merged += 1;
              }
            }

            await saveCourses(courses);
            return { ok: true, added, merged, total: courses.length };
          });

        default:
          return undefined;
      }
    }

    function registerListeners() {
      api.setupSidePanel();
      api.onInstalled(handleInstalled);
      api.onStartup(handleStartup);
      api.onMessage(handleMessage);
      api.tabsOnUpdated(handleTabUpdated);
      api.tabsOnRemoved(handleTabRemoved);
      api.alarmsOnAlarm(handleAlarm);
    }

    return {
      WATCHDOG_ALARM,
      isSupportedFedericaUrl,
      createIdleCrawlState,
      enqueueStorageMutation,
      enqueueCrawlTransition,
      loadCrawlState,
      saveCrawlState,
      finishCrawl,
      getStorageData,
      upsertSection,
      runExtractStep,
      handleMessage,
      handleTabUpdated,
      handleTabRemoved,
      handleAlarm,
      handleStartup,
      handleInstalled,
      registerListeners
    };
  }

  // Register extension listeners synchronously at top level when running in a browser background context
  if (typeof module === "undefined" && root.FEDNOTES_COMPAT && root.FEDNOTES_SHARED) {
    const controller = createBackgroundController({
      compat: root.FEDNOTES_COMPAT,
      shared: root.FEDNOTES_SHARED
    });
    controller.registerListeners();
    root.FEDNOTES_BACKGROUND = controller;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      WATCHDOG_ALARM,
      isSupportedFedericaUrl,
      createIdleCrawlState,
      createBackgroundController
    };
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
