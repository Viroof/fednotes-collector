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

### Uzun Açıklama — English (Chrome Web Store / Firefox AMO Ana Liste)

```text
Stop clicking Next and copy-pasting page by page on Federica.
FedNotes Collector turns an entire multi-page Federica Web Learning unit into clean study notes for NotebookLM, Notion, Word (DOCX), or printable PDF with images in one click.

Built by a student (Viroof) — 100% free, ad-free, and open source.

What it does for you:
• Saves 10–15 minutes of manual copy-pasting per unit: automatically moves through text pages, skips video-only pages without stalling, and stops cleanly at the end.
• 3-Level Folder Tree & Instant Search: Notes are automatically organized by Course > Lesson > Unit. Filter across all saved courses, lessons, units, and note text instantly.
• Preserves Accordions & Flags Interactive Activities: Collapsed accordion panels and tabs are extracted with their headings and text intact. Interactive exercises (matching, drag-and-drop, quizzes) are clearly marked with a clickable 🧩 callout linking straight back to the lesson.
• Ready for Every Study Workflow:
  – Copy All Markdown: Copy full formatted notes directly to your clipboard.
  – Copy for Notion & Download for NotebookLM (.md): Automatically removes login-broken Federica image links so notes import cleanly into Notion and NotebookLM.
  – Word (DOCX) & Printable PDF with Images: Generate offline documents with proper tables, nested lists, and embedded course images.
  – One-Click PNG Image Copy: Copy course diagrams and illustrations straight from the image gallery.
• Built-In Study Prompts (EN / IT / TR): Prepend ready-to-use prompts (Summary, Exam Questions, Flashcards) to your copied or downloaded notes.
• JSON Backup & Transfer: Back up all your notes locally and move them seamlessly between Chrome and Firefox.

Zero-Risk Privacy Guarantee:
• Works ONLY on federica.eu pages — never sees your other tabs, emails, or browsing history.
• Zero servers, zero tracking, zero ads, no account required — your notes stay strictly on your own device.
• Full source code open for inspection on GitHub: https://github.com/Viroof/fednotes-collector

Unofficial student-built tool — not affiliated with Federica Web Learning.
```

### Descrizione Lunga — Italiano

```text
Basta cliccare "Avanti" e copiare pagina per pagina su Federica.
FedNotes Collector trasforma un'intera unità didattica di Federica Web Learning in appunti ordinati per NotebookLM, Notion, Word (DOCX) o PDF stampabile con immagini in un solo clic.

Creato da uno studente (Viroof) — 100% gratuito, senza pubblicità e open source.

Cosa fa per te:
• Risparmia 10–15 minuti di copia-incolla manuale per ogni unità: legge automaticamente le pagine di testo, salta senza bloccarsi le pagine solo video e si ferma in modo pulito alla fine.
• Struttura a cartelle in 3 livelli e ricerca istantanea: gli appunti vengono organizzati automaticamente per Corso > Lezione > Unità.
• Conserva fisarmoniche/schede e segnala le attività interattive: i pannelli espandibili vengono inclusi con titoli e testo completi, mentre esercizi e quiz ricevono un box 🧩 con link diretto alla lezione su Federica.
• Pronto per ogni strumento di studio:
  – Copia Markdown completo, Copia per Notion e NotebookLM (.md) senza link immagine interrotti.
  – Word (DOCX) e PDF stampabile con immagini, tabelle ed elenchi annidati.
  – Copia PNG con un clic per diagrammi e figure del corso.
• Prompt di studio integrati (IT / EN / TR): Riassunto, Domande d'esame e Flashcard pronti in cima agli appunti.
• Backup JSON locale tra Chrome e Firefox.

Garanzia Zero Rischi sulla Privacy:
• Funziona SOLO sulle pagine federica.eu — non accede mai ad altre schede, email o cronologia.
• Nessun server, nessun tracciamento, nessuna pubblicità e nessun account richiesto.
• Codice sorgente verificabile su GitHub: https://github.com/Viroof/fednotes-collector

Strumento indipendente creato da studenti — non affiliato a Federica Web Learning.
```

### Uzun Açıklama — Türkçe

```text
Onlarca kez "Seç → Kopyala → İleri" yapmak yerine 1 tıkla tüm Federica ünitesini NotebookLM, Notion, Word (DOCX) veya görselli PDF notuna çevirin.

Federica dersi alan bir öğrenci (Viroof) tarafından geliştirildi — %100 ücretsiz, reklamsız ve açık kaynak.

Neler Kazandırır?
• Ünite Başına 10–15 Dakika Zaman Kazandırır: Ders ünitesinin ilk sayfasında "Otomatik Topla" butonuna basın; yazılı sayfaları kaydeder, yalnızca video içeren sayfalarda takılmadan ilerler ve ünite sonunda durur.
• 3 Katmanlı Klasör Ağacı ve Anlık Arama: Notlar "Kurs > Ders > Ünite" klasörlerinde düzenlenir ve tüm metinlerde saniyeler içinde arama yapılır.
• Gizli Bölümleri ve İnteraktif Etkinlikleri Kaçırmayın: Akordeon ve sekmelerdeki gizli metinler korunur; quiz ve sürükle-bırak etkinliklerinin yerine derse doğrudan dönen tıklanabilir bağlantı kutusu (🧩) eklenir.
• Her Çalışma Aracına Hazır Çıktı:
  – Tüm Markdown'ı Kopyala, Notion Kopyala ve NotebookLM (.md) (oturum hatası veren görsel linklerinden arındırılmış).
  – Word (DOCX) ve Görselli PDF çıktısı.
  – Görsel galerisinden tek tıkla PNG kopyalama.
• Hazır Çalışma Promptları (EN / IT / TR): Özet Çıkar, Sınav Soruları Üret ve Kavram Kartları Hazırla şablonları.
• JSON Yedekleme ve Taşıma: Notları cihazınıza yedekleyin ve Chrome/Firefox arasında taşıyın.

3 Maddelik Sıfır Risk Garantisi:
• Yalnızca federica.eu sayfalarında çalışır — diğer sekmelerinizi, e-postalarınızı veya tarama geçmişinizi görmez.
• Sunucu, analiz, reklam veya hesap zorunluluğu yoktur; tüm notlar yalnızca kendi cihazınızda kalır.
• Açık kaynak kodları GitHub'da incelenebilir: https://github.com/Viroof/fednotes-collector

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
| **`storage`** | Used strictly to store the user's collected course notes, UI language preference, optional custom selectors, and temporary crawl state locally on the user's device (`storage.local` and `storage.session`). Cloud sync (`storage.sync`) is not used. | Toplanan ders notlarını, dil ve özel seçici ayarlarını ve geçici tarama durumunu yalnızca yerel cihazda (`storage.local` / `storage.session`) saklamak için kullanılır. |
| **`unlimitedStorage`** | Students collect dozens of multi-unit courses containing long written notes over a semester. `unlimitedStorage` prevents hitting Chrome's default 10 MB local storage limit so users never lose notes while studying. | Öğrencilerin dönem boyunca biriktirdiği çok sayıda ders notunun Chrome'un 10 MB yerel depolama sınırına takılmasını ve veri kaybını önler. |
| **`scripting`** | Used to inject the bundled local content script (`src/content.js`) into the active `federica.eu` course tab on demand when the user clicks Collect on a tab that was already open prior to extension installation or reload. No remote scripts are ever injected. | Eklenti yüklenmeden önce zaten açık olan `federica.eu` sekmelerinde kullanıcı toplama başlattığında yerel içerik betiğini (`src/content.js`) isteğe bağlı enjekte etmek için kullanılır. |
| **`alarms`** | Used as a 30-second watchdog timer during multi-page unit collection so the MV3 service worker reliably recovers or stops cleanly if a Federica page stalls or fails to finish loading. | Çok sayfalı ünite toplama sırasında bir Federica sayfası yüklenirken donarsa arka plan yöneticisinin 30 saniye içinde güvenli biçimde toparlanması veya durması için kullanılır. |
| **`clipboardWrite`** | Triggered exclusively on user button clicks to copy notes as Markdown or Notion-ready text, copy course images from the gallery as PNG images (`ClipboardItem`), and copy non-personal diagnostic version info (`FedNotes Collector v2.0.0 \| Browser \| Language`) in the Feedback tab. | Yalnızca kullanıcı ilgili kopyalama butonuna tıkladığında Markdown/Notion metnini, görsel galerisinden PNG resmi ve Geri Bildirim sekmesindeki kişisel veri içermeyen sürüm bilgisini panoya kopyalamak için kullanılır. |
| **`sidePanel`** *(yalnızca Chrome)* | Displays the extension's note tree, search bar, export controls, and image gallery in Chrome's native side panel so students can keep their notes open while switching tabs to paste into Notion or NotebookLM. | Eklenti arayüzünü Chrome'un yerel yan panelinde göstermek ve kullanıcı Notion veya NotebookLM sekmesine geçtiğinde panelin açık kalmasını sağlamak için kullanılır. |
| **Host Permission: `*://*.federica.eu/*`** | Required solely to extract written lesson content, course hierarchy, and session-authenticated course images (`pluginfile.php`) from Federica Web Learning pages when the user initiates collection, PNG image copy, or local PDF export. No other websites are accessed. | Yalnızca kullanıcının başlattığı not toplama, PNG görsel kopyalama ve yerel PDF yazdırma işlemlerinde `federica.eu` sayfalarındaki yazılı içeriği, ders hiyerarşisini ve oturumlu ders görsellerini okumak için kullanılır. |

---

## 4. Uzak Kod Beyanı (Remote Code)

Chrome Web Store **Privacy > Are you using remote code?**:
*   Seçim: **No, I am not using Remote code.**
*   Gerekçe: Tüm JavaScript, HTML ve CSS dosyaları eklenti paketinin içine dahil edilmiştir. Harici CDN betiği, uzak API çağrısı, `eval()` veya dinamik kod yürütme kesinlikle yoktur.

---

## 5. Veri Kullanımı Beyan Tablosu (Chrome Web Store — "No Data Collected")

Chrome Web Store **Privacy > Data usage** bölümünde tüm veri kategorileri işaretsiz (**Hayır / No**) bırakılır:

| Veri Kategorisi (Chrome Web Store) | Toplanıyor mu? | Açıklama |
| :--- | :---: | :--- |
| Personally identifiable information (Ad, e-posta, hesap kimliği vb.) | **No** | Hiçbir kişisel kimlik verisi okunmaz, toplanmaz veya iletilmez. |
| Health information | **No** | Toplanmaz. |
| Financial and payment information | **No** | Eklenti %100 ücretsizdir; ödeme veya abonelik yoktur. |
| Authentication information (Şifre, çerez, oturum anahtarı vb.) | **No** | Giriş bilgileri okunmaz veya saklanmaz; görseller tarayıcının kendi oturumuyla doğrudan `federica.eu`'dan yerelde çekilir. |
| Personal communications | **No** | Toplanmaz. |
| Location | **No** | Toplanmaz. |
| Web history | **No** | Genel `tabs` izni yoktur; tarama geçmişi izlenmez veya gönderilmez. |
| User activity (Tıklama, kaydırma, telemetri vb.) | **No** | Analitik veya kullanım izleme kodu yoktur. |
| Website content (Ders metinleri, görseller vb. sunucuya iletim) | **No** | Ders notları yalnızca kullanıcının kendi cihazındaki yerel depolamada kalır; hiçbir sunucuya gönderilmez. |

**Chrome Limited Use Sertifikasyon Kutucukları (3'ü de işaretlenir):**
*   [x] I do not sell or transfer user data to third parties, outside of the approved use cases.
*   [x] I do not use or transfer user data for purposes that are unrelated to the item's single purpose.
*   [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy Policy URL:** `https://viroof.github.io/fednotes-collector/privacy.html`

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

Önerilen 5 ekran görüntüsü:
- [ ] **1. Ana Görünüm ve 3 Katmanlı Klasör Ağacı (1280×800):** Sol tarafta açık bir Federica ders sayfası, sağ tarafta `Kurs > Ders > Ünite` klasör ağacı, `🎬` / `🧩` rozetleri ve arama çubuğu.
- [ ] **2. Otomatik Toplama ve Kaymasız Vurgu (1280×800):** Ders metni etrafında mavi tarama çerçevesi görünürken yan panelde aktif toplama durumu ve ilerleme rozeti.
- [ ] **3. Dışa Aktarım Seçenekleri ve Çalışma Promptları (1280×800):** Önizleme alanında Markdown metni, `Notion Kopyala`, `NotebookLM (.md)`, `DOCX İndir`, `PDF Kaydet` butonları ve seçili çalışma promptu.
- [ ] **4. Görsel Galerisi ve İnteraktif Uyarı Kutusu (1280×800):** Ders görsellerinin küçük resimleri + `Resmi Kopyala` (PNG) butonu ve `> 🧩 İnteraktif Etkinlik` bağlantısı.
- [ ] **5. Ayarlar (JSON Yedekleme) & Geri Bildirim Sekmesi (1280×800):** Dil seçimi (TR/EN/IT), JSON Yedekle/İçe Aktar veya Geri Bildirim sekmesinin sade görünümü.
- [ ] *(İsteğe bağlı — Chrome)* **Küçük Tanıtım Kutucuğu (Small Promo Tile):** 440×280 px PNG/JPEG.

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
   *   Kısa ve uzun açıklamaları Bölüm 1'den (TR ve/veya EN) yapıştırın.
   *   Kategori olarak **Education** (Eğitim) veya **Productivity** (Üretkenlik) seçin.
   *   128×128 ikonu (`icons/icon-128.png`) ve 1280×800 ekran görüntülerini yükleyin.
   *   Ana sayfa / Destek URL'si olarak `https://github.com/Viroof/fednotes-collector` adresini girin.
4. **Privacy practices** sekmesinde:
   *   Bölüm 2'deki **Single purpose** metnini yapıştırın.
   *   Bölüm 3'teki her izin gerekçesini ilgili kutuya yapıştırın.
   *   Bölüm 4'teki gibi **No, I am not using Remote code** seçin.
   *   Bölüm 5'teki gibi hiçbir veri kategorisini işaretlemeyin, 3 Limited Use onay kutusunu işaretleyin ve `https://viroof.github.io/fednotes-collector/privacy.html` adresini girin.
5. **Save draft** → **Submit for review** ile incelemeye gönderin.

### Adım 3: Firefox Add-ons (AMO) Yükleme Adımları
1. `manifest.json` içindeki `gecko.id` değerinin `fednotes-collector@viroof.github.io` olduğunu doğrulayın.
2. [Firefox Add-on Developer Hub](https://addons.mozilla.org/developers/) sayfasına giriş yapın.
3. **Submit a New Add-on** → **On this site** (herkese açık mağaza listesi için) seçin.
4. **`dist/fednotes-collector-firefox-v2.0.0.zip`** dosyasını yükleyin ve otomatik doğrulamanın **0 hata / 0 uyarı** verdiğini kontrol edin.
5. Kaynak kod yükleme sorusuna **No** deyin (kod açık ve minify edilmemiştir).
6. Lisans olarak **MIT License**, kategori olarak **Other / Productivity** seçin; Bölüm 1'deki açıklamaları, 1280×800 ekran görüntülerini ve `https://viroof.github.io/fednotes-collector/privacy.html` adresini ekleyin.
7. İncelemeye gönderin. Onay sonrasında oluşan Chrome ve Firefox mağaza yorum URL'lerini bir sonraki küçük güncellemede `src/shared.js` içindeki `FEDNOTES_CONFIG` alanına ekleyebilirsiniz.
