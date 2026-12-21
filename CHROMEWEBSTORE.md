# FedNotes Collector v2.0.0 — Mağaza Başvuru ve Yayın Rehberi (Chrome Web Store & Firefox AMO)

Bu doküman, **FedNotes Collector v2.0.0** eklentisini **Google Chrome Web Store** ve **Firefox Add-ons (AMO)** mağazalarına hatasız yüklemek için gereken tüm metinleri, izin gerekçelerini, gizlilik beyanlarını, ekran görüntüsü kontrol listesini ve yayın öncesi adımları içerir.

---

## 0. Yayın Durumu ve Doğrulanan Bağlantılar

İlk mağaza yüklemesi için gereken tüm canlı bağlantılar ve kalıcı kimlik ayarlandı (`src/shared.js` ve `manifest.json`):

| Sabit / Alan | Durum | Değer |
| :--- | :--- | :--- |
| `FEEDBACK_FORM_URL` | **Hazır** | `https://forms.gle/95izM9g4Vn3FUdSb6` (Varsayılan EN) |
| `FEEDBACK_FORM_URLS` | **Hazır** | IT: `https://forms.gle/D1AHRy6UAJ5wYrb4A`, EN: `https://forms.gle/95izM9g4Vn3FUdSb6`, TR: `https://forms.gle/rwPtWxGWoMkmsXam7` |
| `GITHUB_REPO_URL` | **Hazır** | `https://github.com/Viroof/fednotes-collector` |
| `PRIVACY_POLICY_URL` | **Hazır** | `https://viroof.github.io/fednotes-collector/privacy.html` |
| `gecko.id` (`manifest.json`) | **Kalıcı Kimlik** | `fednotes-collector@viroof.github.io` |
| `CHROME_STORE_REVIEW_URL` | **Onay sonrası** | Chrome Web Store listesi yayına alındığında oluşan inceleme sayfası adresi |
| `FIREFOX_AMO_REVIEW_URL` | **Onay sonrası** | Firefox AMO listesi yayına alındığında oluşan inceleme sayfası adresi |

> **Ölü Link Koruması:** Henüz boş (`""`) bırakılan herhangi bir bağlantı (örneğin ilk onaydan önce `CHROME_STORE_REVIEW_URL` veya `FIREFOX_AMO_REVIEW_URL`) eklenti arayüzünde otomatik olarak gizlenir; mağaza incelemesinde çalışmayan buton görünmez.

---

## 1. Mağaza Açıklamaları (Jargonsuz TR, EN & IT)

*Son Güncelleme: 2026-12-18 — Kilitlenen zaman tasarrufu kancası, Viroof öğrenci hikayesi, 3 maddelik sıfır risk garantisi ve resmi olmayan araç beyanı eklendi.*

### Kısa Açıklama (≤ 132 Karakter — Chrome Web Store Zorunlu Sınırı)

*   **English (121 characters — Also used in `manifest.json`):**
    ```text
    Stop copy-pasting page by page: turn full Federica units into NotebookLM, Notion or PDF notes in one click. Free & local.
    ```
*   **Italiano (129 caratteri):**
    ```text
    Basta copiare pagina per pagina: trasforma unità Federica in appunti per NotebookLM, Notion o PDF in un clic. Gratis e locale.
    ```
*   **Türkçe (127 karakter):**
    ```text
    Sayfa sayfa kopyalamayı bırak: Federica ünitelerini tek tıkla NotebookLM, Notion veya PDF notuna çevir. Ücretsiz ve yerel.
    ```

### Uzun Açıklama — English (CWS / AMO İngilizce Sekmesi — `Federica` 4 kez, ham URL yok)

```text
Stop clicking Next and copy-pasting page by page on Federica.
FedNotes Collector turns an entire multi-page Federica Web Learning unit into clean study notes for NotebookLM, Notion, Word (DOCX), or printable PDF with images in one click.

Built by a student (Viroof) — 100% free, ad-free, and open source.

What it does for you:
• Saves 10–15 minutes of manual copy-pasting per unit: automatically moves through text pages, skips video-only pages without stalling, and stops cleanly at the end.
• 3-Level Folder Tree & Instant Search: Notes are organized by Course > Lesson > Unit. Filter across all saved courses, lessons, units, and note text instantly.
• Preserves Accordions & Flags Interactive Activities: Collapsed accordion panels and tabs are extracted with their headings and text intact. Interactive exercises (matching, drag-and-drop, quizzes) are clearly marked with a clickable 🧩 callout linking straight back to the lesson.
• Ready for Every Study Workflow:
  – Copy All Markdown: Copy full formatted notes directly to your clipboard.
  – Copy for Notion & Download for NotebookLM (.md): Automatically removes login-broken course image links so notes import cleanly.
  – Word (DOCX) & Printable PDF: Export structured Word documents (headings, tables, nested lists) or printable PDFs with embedded course images.
  – One-Click PNG Image Copy: Copy course diagrams and illustrations straight from the image gallery.
• Built-In Study Prompts (EN / IT / TR): Prepend ready-to-use prompts (Summary, Exam Questions, Flashcards) to your copied or downloaded notes.
• JSON Backup & Transfer: Back up all your notes locally and move them seamlessly between Chrome and Firefox.

Zero-Risk Privacy Guarantee:
• Works ONLY on federica.eu pages — never sees your other tabs, emails, or browsing history.
• Zero servers, zero tracking, zero ads, no account required — your notes stay strictly on your own device.
• Full source code is open on GitHub (see the Website link).

Unofficial student-built tool — not affiliated with Federica Web Learning.
```

### Descrizione Lunga — Italiano (CWS / AMO İtalyanca Sekmesi — `Federica` 4 kez, ham URL yok)

```text
Basta cliccare "Avanti" e copiare pagina per pagina su Federica.
FedNotes Collector trasforma un'intera unità didattica Federica Web Learning in appunti ordinati per NotebookLM, Notion, Word (DOCX) o PDF stampabile con immagini in un solo clic.

Creato da uno studente (Viroof) — 100% gratuito, senza pubblicità e open source.

Cosa fa per te:
• Risparmia 10–15 minuti di copia-incolla manuale per ogni unità: legge automaticamente le pagine di testo, salta senza bloccarsi le pagine solo video e si ferma alla fine.
• Struttura a cartelle in 3 livelli e ricerca istantanea: gli appunti vengono organizzati per Corso > Lezione > Unità.
• Conserva fisarmoniche/schede e segnala le attività interattive: i pannelli espandibili vengono inclusi con titoli e testo completi, mentre esercizi e quiz ricevono un box 🧩 con link diretto alla lezione.
• Pronto per ogni strumento di studio:
  – Copia Markdown completo, Copia per Notion e NotebookLM (.md) senza link immagine interrotti.
  – Word (DOCX) strutturato (titoli, tabelle ed elenchi annidati) e PDF stampabile con immagini del corso.
  – Copia PNG con un clic per diagrammi e figure del corso.
• Prompt di studio integrati (IT / EN / TR): Riassunto, Domande d'esame e Flashcard pronti in cima agli appunti.
• Backup JSON locale tra Chrome e Firefox.

Garanzia Zero Rischi sulla Privacy:
• Funziona SOLO sulle pagine federica.eu — non accede mai ad altre schede, email o cronologia.
• Nessun server, nessun tracciamento, nessuna pubblicità e nessun account richiesto.
• Codice sorgente verificabile su GitHub (vedi link Sito web).

Strumento indipendente creato da studenti — non affiliato a Federica Web Learning.
```

### Uzun Açıklama — Türkçe (CWS / AMO Türkçe Sekmesi — `Federica` 4 kez, ham URL yok)

```text
Onlarca kez "Seç → Kopyala → İleri" yapmak yerine 1 tıkla tüm Federica ünitesini NotebookLM, Notion, Word (DOCX) veya görselli PDF notuna çevirin.

Federica dersi alan bir öğrenci (Viroof) tarafından geliştirildi — %100 ücretsiz, reklamsız ve açık kaynak.

Neler Kazandırır?
• Ünite Başına 10–15 Dakika Zaman Kazandırır: Ders ünitesinin ilk sayfasında "Otomatik Topla" butonuna basın; yazılı sayfaları kaydeder, yalnızca video içeren sayfalarda takılmadan ilerler ve ünite sonunda durur.
• 3 Katmanlı Klasör Ağacı ve Anlık Arama: Notlar "Kurs > Ders > Ünite" klasörlerinde düzenlenir ve tüm metinlerde saniyeler içinde arama yapılır.
• Gizli Bölümleri ve İnteraktif Etkinlikleri Kaçırmayın: Akordeon ve sekmelerdeki gizli metinler korunur; quiz ve sürükle-bırak etkinliklerinin yerine derse doğrudan dönen tıklanabilir bağlantı kutusu (🧩) eklenir.
• Her Çalışma Aracına Hazır Çıktı:
  – Tüm Markdown'ı Kopyala, Notion Kopyala ve NotebookLM (.md) (oturum hatası veren görsel linklerinden arındırılmış).
  – Yapılandırılmış Word (DOCX) (başlıklar, tablolar, iç içe listeler) ve gömülü görselli PDF çıktısı.
  – Görsel galerisinden tek tıkla PNG kopyalama.
• Hazır Çalışma Promptları (EN / IT / TR): Özet Çıkar, Sınav Soruları Üret ve Kavram Kartları Hazırla şablonları.
• JSON Yedekleme ve Taşıma: Notları cihazınıza yedekleyin ve Chrome/Firefox arasında taşıyın.

3 Maddelik Sıfır Risk Garantisi:
• Yalnızca federica.eu sayfalarında çalışır — diğer sekmelerinizi, e-postalarınızı veya tarama geçmişinizi görmez.
• Sunucu, analiz, reklam veya hesap zorunluluğu yoktur; tüm notlar yalnızca kendi cihazınızda kalır.
• Açık kaynak kodları GitHub'da incelenebilir (Web sitesi bağlantısına bakın).

Resmi olmayan bağımsız öğrenci aracıdır — Federica Web Learning ile resmi bir bağı yoktur.
```

---

## 2. Tek Amaç Beyanı (Single Purpose Statement)

Chrome Web Store **Privacy > Single purpose** alanına doğrudan yapıştırılabilir:

*   **English (Recommended for Chrome Web Store form):**
    ```text
    FedNotes Collector has a single purpose: to help students collect, organize, search, and locally export their written course notes from Federica Web Learning (federica.eu) inside the browser side panel.
    ```
*   **Türkçe:**
    ```text
    FedNotes Collector tek bir amaca sahiptir: öğrencilerin Federica Web Learning (federica.eu) üzerindeki yazılı ders notlarını tarayıcı yan panelinde yerel olarak toplamasına, düzenlemesine, aramasına ve dışa aktarmasına yardımcı olmak.
    ```

---

## 3. İzin Gerekçeleri (Permission Justifications)

Chrome Web Store **Privacy > Permission justification** alanları için her izin tek tek gerekçelendirilmiştir. Not: Eklenti genel `"tabs"` ve `"activeTab"` izinlerini **istemez**.

| İzin | Chrome Web Store Gerekçesi (EN — Forma Yapıştırmak İçin) | Türkçe Açıklama |
| :--- | :--- | :--- |
| **`storage`** | Used strictly to store the user's collected course notes (text, Federica section URLs, course image URLs), UI language preference, optional custom selectors, temporary crawl state, and a transient `printPayload` key (deleted immediately once the local PDF preview renders) locally on the user's device (`storage.local` and `storage.session`). Cloud sync (`storage.sync`) is not used. | Toplanan ders notlarını, dil ve özel seçici ayarlarını, geçici tarama durumunu ve yerel PDF önizleme sonrası anında silinen `printPayload` anahtarını yalnızca yerel cihazda (`storage.local` / `storage.session`) saklamak için kullanılır. |
| **`unlimitedStorage`** | Students collect dozens of multi-unit courses containing long written notes over a semester. `unlimitedStorage` prevents hitting Chrome's default 10 MB local storage limit so users never lose notes while studying. | Öğrencilerin dönem boyunca biriktirdiği çok sayıda ders notunun Chrome'un 10 MB yerel depolama sınırına takılmasını ve veri kaybını önler. |
| **`scripting`** | Used to inject only the bundled local content script (`src/content.js`) into the top frame (`frameIds: [0]`) of the active `federica.eu` course tab on demand when the user clicks Collect on a tab that was already open prior to extension installation or reload. No remote scripts or extra files are injected. | Eklenti yüklenmeden önce zaten açık olan `federica.eu` sekmelerinde kullanıcı toplama başlattığında yalnızca yerel içerik betiğini (`src/content.js`) üst çerçeveye (`frameIds: [0]`) eklemek için kullanılır. |
| **`alarms`** | Used as a 30-second watchdog timer during multi-page unit collection so the MV3 service worker reliably recovers or stops cleanly if a Federica page stalls or fails to finish loading. | Çok sayfalı ünite toplama sırasında bir Federica sayfası yüklenirken donarsa arka plan yöneticisinin 30 saniye içinde güvenli biçimde toparlanması veya durması için kullanılır. |
| **`clipboardWrite`** | Required because copying authenticated course images as PNG (`ClipboardItem`) first performs an asynchronous image fetch and canvas PNG conversion (`fetchImageAsPngBlob`), and copying edited notes first flushes pending local edits asynchronously (`flushPendingEdit`) — operations that can outlast Chrome's transient user activation window in the side panel. Also copies non-personal diagnostic version info (`FedNotes Collector v2.0.0 \| Browser \| Language`) in the Feedback tab on click. | PNG kopyalama öncesinde asenkron görsel indirme + canvas dönüştürme ve not kopyalama öncesinde asenkron kaydetme işlemi Chrome'un kısa kullanıcı etkileşim süresini aşabildiği için gereklidir; yalnızca buton tıklamasıyla çalışır. |
| **`sidePanel`** *(yalnızca Chrome)* | Displays the extension's note tree, search bar, export controls, and image gallery in Chrome's native side panel so students can keep their notes open while switching tabs to paste into Notion or NotebookLM. | Eklenti arayüzünü Chrome'un yerel yan panelinde göstermek ve kullanıcı Notion veya NotebookLM sekmesine geçtiğinde panelin açık kalmasını sağlamak için kullanılır. |
| **Host Permission: `*://*.federica.eu/*`** | Required solely to extract written lesson content, course hierarchy, and session-authenticated course images (`pluginfile.php`) from Federica Web Learning pages when the user initiates collection, PNG image copy, or local PDF export. No other websites are accessed. | Yalnızca kullanıcının başlattığı not toplama, PNG görsel kopyalama ve yerel PDF yazdırma işlemlerinde `federica.eu` sayfalarındaki yazılı içeriği, ders hiyerarşisini ve oturumlu ders görsellerini okumak için kullanılır. |

---

## 4. Uzak Kod Beyanı (Remote Code)

Chrome Web Store **Privacy > Are you using remote code?**:
*   Seçim: **No, I am not using Remote code.**
*   Gerekçe: Tüm JavaScript, HTML ve CSS dosyaları eklenti paketinin içine dahil edilmiştir. Harici CDN betiği, uzak API çağrısı, `eval()` veya dinamik kod yürütme kesinlikle yoktur.

---

## 5. Veri Kullanımı Beyan Tablosu (Chrome Web Store — `Website content` Kararı)

Chrome Web Store, *yalnızca cihazınızda yerel işlenen* web sayfası içeriğinin dahi beyan edilmesini isteyebilir. `docs/privacy.html` artık yerel okuma/saklama işlemini açıkça anlattığı için iki seçenek de tutarlıdır:

*   **Önerilen (En Düşük Red Riski):** **Data usage** altında yalnızca **`Website content`** kutusunu işaretleyin (diğer 8 kategori boş). Notion/Obsidian Web Clipper gibi yerel not eklentilerinin standardıdır.
*   **Alternatif:** Tüm 9 kategoriyi işaretsiz bırakırsanız, **Test instructions** kutusunda *"Zero bytes leave the user's device; Federica course text is read and stored strictly locally in `chrome.storage.local`"* notunu mutlaka ekleyin.

| Veri Kategorisi (Chrome Web Store) | Toplanıyor mu? | Açıklama |
| :--- | :---: | :--- |
| Personally identifiable information (Ad, e-posta, hesap kimliği vb.) | **No** | Hiçbir kişisel kimlik verisi okunmaz, toplanmaz veya iletilmez. |
| Health information | **No** | Toplanmaz. |
| Financial and payment information | **No** | Eklenti %100 ücretsizdir; ödeme veya abonelik yoktur. |
| Authentication information (Şifre, çerez, oturum anahtarı vb.) | **No** | Giriş bilgileri okunmaz veya saklanmaz; görseller yalnızca `*.federica.eu` adreslerinden tarayıcının kendi oturumuyla yerelde çekilir. |
| Personal communications | **No** | Toplanmaz. |
| Location | **No** | Toplanmaz. |
| Web history | **No** | Genel `tabs` veya `history` izni yoktur; tarama geçmişi izlenmez veya gönderilmez. |
| User activity (Tıklama, kaydırma, telemetri vb.) | **No** | Analitik veya kullanım izleme kodu yoktur. |
| Website content (Ders metinleri, görseller vb.) | **Yerel İşleme (İşaretleme Önerilir)** | Ders metinleri ve bağlantılar yalnızca cihaz içi `chrome.storage.local` alanına kaydedilir; hiçbir sunucuya gönderilmez. |

**Chrome Limited Use Sertifikasyon Kutucukları (3'ü de işaretlenir):**
*   [x] I do not sell or transfer user data to third parties, outside of the approved use cases.
*   [x] I do not use or transfer user data for purposes that are unrelated to the item's single purpose.
*   [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy Policy URL:** `https://viroof.github.io/fednotes-collector/privacy.html`

---

## 5B. İncelemeci Test Talimatları (Chrome Web Store — Test Instructions)

```text
This extension has no login of its own, and operates exclusively on Federica Web Learning (*.federica.eu/*) Moodle Book course pages. Zero bytes leave the user's device; all collected notes are stored strictly locally in chrome.storage.local.

How to test live extraction:
1. Open https://lms.federica.eu and sign in with a free Federica student account (or use the dedicated throwaway reviewer test account below if provided).
   [Optional — replace or remove this line before submitting:]
   Reviewer test email: <FREE_THROW_AWAY_FEDERICA_EMAIL>
   Reviewer test password: <FREE_THROW_AWAY_FEDERICA_PASSWORD>
   Sample unit URL: <DIRECT_MOD_BOOK_UNIT_URL>
2. Open any free MOOC course unit (URL matching /mod/book/view.php?id=...&chapterid=...).
3. Click the FedNotes Collector icon in the toolbar to open the side panel.
4. Click "Auto Collect (Next)" to collect the unit automatically (skips video-only pages and stops at the end) or "Add Current Page Only" for one chapter.
5. Select the saved unit in the Course > Lesson > Unit folder tree to test Search, Study Prompts, Copy All Markdown, Copy for Notion, NotebookLM (.md), Download DOCX (structured headings/tables/lists), Save as PDF (with embedded *.federica.eu images), and one-click PNG image copy.

Alternative offline preview (without logging in to Federica):
- Open the Options page (gear icon) and import a sample FedNotes JSON backup to inspect the folder tree, search, markdown editor, DOCX/PDF export, and feedback tab.
- A short silent demo walkthrough is also linked as the store listing's YouTube video.
```

---

## 6. Firefox AMO (Add-ons Mozilla) Özel Notları

*   **`data_collection_permissions`:** `manifest.json` içinde `browser_specific_settings.gecko.data_collection_permissions` alanı `{ "required": ["none"] }` olarak tanımlanmıştır (Mozilla'nın Kasım 2025 zorunlu veri toplama beyanına tam uyumludur).
*   **`strict_min_version`:** `"140.0"` olarak belirlenmiştir (`data_collection_permissions`, `storage.session`, `ClipboardItem` ve kurulumda `host_permissions` desteği bu sürümde doğal olarak bulunur).
*   **`gecko.id`:** Kalıcı kimlik **`fednotes-collector@viroof.github.io`** olarak ayarlanmıştır.
*   **Kaynak Kodu İncelemesi (AMO Source Code):** Projede bundler, transpiler, minifier veya harici çalışma zamanı kütüphanesi yoktur; `.zip` içindeki tüm dosyalar doğrudan okunabilir kaynak kodudur. Bu nedenle AMO yüklemesinde *"Does your add-on require source code submission?"* sorusuna **No** yanıtı verilebilir.
*   **Güvenlik & Linter:** Çalışma zamanı dosyalarında `0` adet `innerHTML` ataması bulunur; tüm dinamik DOM düğümleri `createElement` / `replaceChildren` ile oluşturulur ve bağlantılar `http:`/`https:` protokol filtresinden geçer.

---

## 7. Ekran Görüntüsü ve Görsel Varlık Kontrol Listesi

*   **Mağaza İkonu:** `icons/icon-128.png` (128×128 px PNG — derleme betiği ile hazır üretilir).
*   **Ekran Görüntüleri:** **1280×800 px** (PNG veya alfa kanalsız 24-bit JPEG; Chrome Web Store en az 1, en fazla 5 adet kabul eder).
*   **Gizlilik Kontrolü:** Ekran görüntülerinde gerçek öğrenci adı, e-posta adresi, öğrenci numarası veya kişisel tarayıcı yer imleri görünmediğinden emin olun (temiz bir tarayıcı profili kullanın).

Hazır görsel varlıklar (`docs/store-assets/`):
- [x] **1. Ana Görünüm ve 3 Katmanlı Klasör Ağacı (1280×800 PNG, telif blurlu):** `docs/store-assets/01-folder-tree.png`
- [x] **2. Otomatik Toplama ve Odak Modu Desteği (1280×800 PNG, telif blurlu):** `docs/store-assets/02-auto-collect.png`
- [x] **3. Hazır Çalışma Promptları & NotebookLM/Notion (1280×800 PNG, telif blurlu):** `docs/store-assets/03-ai-study-prompts.png`
- [x] **4. DOCX & Görselli PDF Dışa Aktarım (1280×800 PNG, telif blurlu):** `docs/store-assets/04-clean-pdf-docx-export.png`
- [x] **5. Açık Kaynak, Gizlilik & 3 Dil (1280×800 PNG):** `docs/store-assets/05-open-source-privacy.png`
- [x] **Küçük Tanıtım Kutucuğu (Small Promo Tile, 440×280 PNG, alpha kanalsız):** `docs/store-assets/promo-tile-440x280.png`
- [x] **YouTube Tanıtım Videosu:** Viroof YouTube kanalına yüklendi ve Chrome Web Store vitrinine URL olarak eklendi.

---

## 8. Paket Üretimi ve Mağaza Yükleme Adımları

### Adım 1: Paketleri Oluşturun ve Doğrulayın
```bash
node scripts/generate-icons.mjs
node scripts/build.mjs
node --test tests/run-tests.mjs
```
Bu komutlar aşağıdaki iki temiz dağıtım paketini üretir:
*   Chrome paketi: `dist/fednotes-collector-chrome-v2.0.0.zip`
*   Firefox paketi: `dist/fednotes-collector-firefox-v2.0.0.zip`

### Adım 2: Google Chrome Web Store Yükleme Adımları
1. [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) hesabınıza giriş yapın.
2. **Add new item** butonuna tıklayın ve **`dist/fednotes-collector-chrome-v2.0.0.zip`** dosyasını yükleyin.
3. **Store listing** sekmesinde:
   *   `_locales/` sayesinde açılan **English**, **Italiano** ve **Türkçe** sekmelerine Bölüm 1'deki ilgili açıklamaları ayrı ayrı yapıştırın (Keyword Spam önlenir).
   *   Kategori olarak **Education** (Eğitim) seçin.
   *   128×128 ikonu (`icons/icon-128.png`), 5 adet 1280×800 ekran görüntüsünü ve 440×280 tanıtım kutucuğunu (`docs/store-assets/promo-tile-440x280.png`) yükleyin.
   *   **Homepage URL:** `https://github.com/Viroof/fednotes-collector`
   *   **Support URL:** `https://github.com/Viroof/fednotes-collector/issues`
4. **Privacy practices** sekmesinde:
   *   Bölüm 2'deki **Single purpose** metnini yapıştırın.
   *   Bölüm 3'teki her izin gerekçesini ilgili kutuya yapıştırın.
   *   Bölüm 4'teki gibi **No, I am not using Remote code** seçin.
   *   Bölüm 5'e göre **Website content** kutusunu işaretleyin (önerilen) ve 3 Limited Use onay kutusunu işaretleyip `https://viroof.github.io/fednotes-collector/privacy.html` adresini girin.
   *   Bölüm 5B'deki **Test instructions** metnini yapıştırın.
5. **Save draft** → **Submit for review** ile incelemeye gönderin.

### Adım 3: Firefox Add-ons (AMO) Yükleme Adımları
1. `manifest.json` içindeki `gecko.id` değerinin `fednotes-collector@viroof.github.io` olduğunu doğrulayın.
2. [Firefox Add-on Developer Hub](https://addons.mozilla.org/developers/) sayfasına giriş yapın.
3. **Submit a New Add-on** → **On this site** (herkese açık mağaza listesi için) seçin.
4. **`dist/fednotes-collector-firefox-v2.0.0.zip`** dosyasını yükleyin ve otomatik doğrulamanın **0 hata / 0 uyarı** verdiğini kontrol edin.
5. Kaynak kod yükleme sorusuna **No** deyin (kod açık ve minify edilmemiştir).
6. Lisans olarak **MIT License**, kategori olarak **Other / Productivity** seçin; Bölüm 1'deki açıklamaları, 1280×800 ekran görüntülerini ve `https://viroof.github.io/fednotes-collector/privacy.html` adresini ekleyin.
7. İncelemeye gönderin. Onay sonrasında oluşan Chrome ve Firefox mağaza yorum URL'lerini bir sonraki küçük güncellemede `src/shared.js` içindeki `FEDNOTES_CONFIG` alanına ekleyebilirsiniz.
