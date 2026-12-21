/*
 * FedNotes Collector - shared constants, Markdown helpers and study prompts.
 * Loaded by the background worker and by every extension page.
 */
(function initFednotesShared(root) {
  "use strict";

  const FEDNOTES_CONFIG = Object.freeze({
    FEEDBACK_FORM_URL: "https://forms.gle/95izM9g4Vn3FUdSb6",
    FEEDBACK_FORM_URLS: Object.freeze({
      it: "https://forms.gle/D1AHRy6UAJ5wYrb4A",
      en: "https://forms.gle/95izM9g4Vn3FUdSb6",
      tr: "https://forms.gle/rwPtWxGWoMkmsXam7"
    }),
    CHROME_STORE_REVIEW_URL: "",
    FIREFOX_AMO_REVIEW_URL: "",
    GITHUB_REPO_URL: "https://github.com/Viroof/fednotes-collector",
    PRIVACY_POLICY_URL: "https://viroof.github.io/fednotes-collector/privacy.html"
  });

  function isConfiguredUrl(url) {
    return typeof url === "string" && /^https?:\/\//i.test(url.trim());
  }

  function isFedericaUrl(url) {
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

  function normalizeLanguage(lang) {
    if (lang === "it") return "it";
    if (lang === "en") return "en";
    return "tr";
  }

  function getFeedbackFormUrl(lang) {
    const normalized = normalizeLanguage(lang);
    const localized =
      FEDNOTES_CONFIG.FEEDBACK_FORM_URLS && FEDNOTES_CONFIG.FEEDBACK_FORM_URLS[normalized];
    if (isConfiguredUrl(localized)) return localized.trim();
    if (isConfiguredUrl(FEDNOTES_CONFIG.FEEDBACK_FORM_URL)) {
      return FEDNOTES_CONFIG.FEEDBACK_FORM_URL.trim();
    }
    return "";
  }

  const STUDY_PROMPTS = Object.freeze({
    none: Object.freeze({ tr: "", en: "", it: "" }),
    summary: Object.freeze({
      tr: "Aşağıdaki ders notlarını kullanarak yapılandırılmış bir özet çıkar. Ana başlıkları koru, her bölümün temel fikirlerini kısa maddeler halinde yaz, önemli kavramları kalın yaz ve sonunda 5 maddelik bir \"Akılda Kalacaklar\" listesi ekle. Yalnızca notlardaki bilgilere dayan.",
      en: "Using the course notes below, write a structured summary. Keep the main headings, list the key ideas of each section as short bullet points, bold the important concepts and finish with a 5-item \"Key Takeaways\" list. Rely only on the information in the notes.",
      it: "Utilizzando gli appunti del corso qui sotto, scrivi un riassunto strutturato. Mantieni i titoli principali, elenca le idee chiave di ogni sezione in brevi punti elenco, evidenzia in grassetto i concetti importanti e concludi con una lista di 5 \"Punti chiave\". Basati esclusivamente sulle informazioni presenti negli appunti."
    }),
    exam: Object.freeze({
      tr: "Aşağıdaki ders notlarına dayanarak sınav hazırlığı için sorular üret: 10 çoktan seçmeli soru (4 seçenekli, doğru cevap işaretli), 5 kısa cevaplı soru ve 2 açık uçlu yorum sorusu. Her sorunun ardından notlardaki ilgili bölüme dayanan kısa bir açıklama ekle.",
      en: "Based on the course notes below, generate exam practice questions: 10 multiple-choice questions (4 options, correct answer marked), 5 short-answer questions and 2 open-ended discussion questions. After each question add a brief explanation grounded in the relevant part of the notes.",
      it: "In base agli appunti del corso qui sotto, genera domande per esercitarti all'esame: 10 domande a risposta multipla (4 opzioni, risposta corretta indicata), 5 domande a risposta breve e 2 domande aperte di approfondimento. Dopo ogni domanda aggiungi una breve spiegazione basata sulla sezione pertinente degli appunti."
    }),
    flashcards: Object.freeze({
      tr: "Aşağıdaki ders notlarından tekrar çalışması için kavram kartları hazırla. Her kartı \"Ön yüz: kavram veya soru\" ve \"Arka yüz: kısa, net tanım veya cevap\" biçiminde yaz. Önemli tanımları, isimleri, tarihleri ve süreçleri kapsayan en az 20 kart oluştur.",
      en: "Create study flashcards from the course notes below. Write each card as \"Front: concept or question\" and \"Back: short, clear definition or answer\". Produce at least 20 cards covering the key definitions, names, dates and processes.",
      it: "Crea delle flashcard per il ripasso dagli appunti del corso qui sotto. Scrivi ogni scheda nel formato \"Fronte: concetto o domanda\" e \"Retro: definizione o risposta breve e chiara\". Produci almeno 20 schede che coprano definizioni, nomi, date e processi fondamentali."
    })
  });

  function formatSectionMarkdown(sec) {
    const section = sec || {};
    const trimmed = String(section.markdown || "").trim();
    const title = typeof section.title === "string" ? section.title.trim() : "";
    if (!title) return trimmed;
    const firstLine = trimmed.split("\n")[0] || "";
    const cleanTitle = title.toLowerCase();
    const cleanFirst = firstLine.replace(/^#+\s*/, "").trim().toLowerCase();
    if (cleanFirst === cleanTitle || (cleanFirst && cleanFirst.includes(cleanTitle))) {
      return trimmed;
    }
    return `## ${title}\n\n${trimmed}`;
  }

  function buildCourseMarkdown(course) {
    const c = course || {};
    if (typeof c.editedMarkdown === "string") {
      return c.editedMarkdown;
    }
    const sections = Array.isArray(c.sections) ? c.sections : [];
    const header = `# ${c.title || ""}`.trim();
    const parts = sections.map((sec) => formatSectionMarkdown(sec)).filter((p) => p);
    return `${header}\n\n${parts.join("\n\n---\n\n")}`.trim();
  }

  function sanitizeFilename(name, fallback = "fednotes") {
    const cleaned = String(name || "")
      .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, "-")
      .replace(/\s+/g, " ")
      .replace(/-{2,}/g, "-")
      .replace(/^[\s.\-]+|[\s.\-]+$/g, "")
      .slice(0, 120)
      .trim();
    return cleaned || fallback;
  }

  function computeCourseCounts(course) {
    const c = course || {};
    const sections = Array.isArray(c.sections) ? c.sections : [];
    const videoCount = (Number(c.skippedVideos) || 0) + sections.filter((s) => s && s.hasVideo).length;
    const interactiveCount = sections.reduce((sum, s) => sum + ((s && Number(s.interactiveCount)) || 0), 0);
    return { videoCount, interactiveCount };
  }

  const AUTH_IMAGE_REGEX = /(?:token)?pluginfile\.php/i;
  const IMAGE_MARKDOWN_REGEX = /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  const GENERIC_ALT_REGEX = /^(image|immagine|görsel|gorsel|img|picture|resim)$/i;

  function getStudyPrompt(promptKey, lang) {
    const entry = STUDY_PROMPTS[promptKey];
    if (!entry) return "";
    const language = normalizeLanguage(lang);
    return entry[language] || "";
  }

  function prepareExternalMarkdown(markdown, { scrubAuthImages = false, promptKey = "none", lang = "tr" } = {}) {
    const language = normalizeLanguage(lang);
    const label = language === "it" ? "Immagine" : language === "en" ? "Image" : "Görsel";
    let text = typeof markdown === "string" ? markdown : "";

    if (scrubAuthImages) {
      let counter = 0;
      text = text.replace(IMAGE_MARKDOWN_REGEX, (match, alt, url) => {
        if (!AUTH_IMAGE_REGEX.test(url)) return match;
        const cleanAlt = String(alt || "").replace(/\s+/g, " ").trim();
        if (!cleanAlt || GENERIC_ALT_REGEX.test(cleanAlt)) {
          counter += 1;
          return `[${label} ${counter}]`;
        }
        return `[${label}: ${cleanAlt}]`;
      });
    }

    const prompt = getStudyPrompt(promptKey, language);
    if (prompt) {
      text = `${prompt}\n\n---\n\n${text}`;
    }
    return text;
  }

  const shared = {
    FEDNOTES_CONFIG,
    isConfiguredUrl,
    isFedericaUrl,
    normalizeLanguage,
    getFeedbackFormUrl,
    STUDY_PROMPTS,
    getStudyPrompt,
    formatSectionMarkdown,
    buildCourseMarkdown,
    sanitizeFilename,
    computeCourseCounts,
    prepareExternalMarkdown
  };

  root.FEDNOTES_SHARED = shared;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = shared;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
