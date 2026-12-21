# FedNotes Collector (v2.0.0)

**Federica Web Learning (`federica.eu`) üzerindeki çok sayfalı ders kitaplarını tek tıkla düzenli çalışma notlarına dönüştüren; %100 ücretsiz, reklamsız, sunucusuz ve açık kaynaklı (MIT) Chrome & Firefox Manifest V3 tarayıcı eklentisi.**

> **English Summary:** *FedNotes Collector v2.0.0* is a 100% free, ad-free, zero-dependency, open-source (MIT) Manifest V3 browser extension for **Chrome 120+** and **Firefox 140+** built from a single codebase. Operating exclusively on `*.federica.eu/*`, it automatically collects multi-page Federica course units into a 3-level `Course > Lesson > Unit` folder tree with instant search, skips video-only pages without stalling, extracts collapsed accordions, flags interactive exercises with clickable `🧩` callouts, and exports locally to Markdown, Notion, NotebookLM (`.md`), Word (DOCX), printable PDF with images, one-click PNG image copy, and portable JSON backups—with zero servers, zero analytics, and zero `innerHTML`. — *Author: Viroof*

---

## Özellikler

*   **3 Katmanlı Klasör Ağacı ve Anlık Arama:** Konum çubuğundan (Odak Modu açıkken üst çubuk veya sol kurs menüsünden) `Kurs > Ders > Ünite` hiyerarşisini otomatik çıkarır; tüm kayıtlı notlarda anlık, büyük/küçük harf duyarsız arama ve ünite bazlı `🎬` (video) / `🧩` (interaktif etkinlik) rozetleri sunar. Kurs ve ders adları istenirse elle düzenlenebilir.
*   **Kesintiye Dayanıklı Otomatik Toplama:** Chrome'un 30 saniyelik arka plan uykusunda bile uzun üniteleri kesmeden tamamlar; döngüsel `Next` bağlantılarında veya Federica oturumu kapandığında güvenli şekilde durur.
*   **Salt Video Sayfalarını Hızlı Atlama:** Yalnızca Vimeo oynatıcısı içeren (`1. Videolecture` gibi) sayfaları takılmadan (< 2 sn) atlar; video + yazılı metin içeren karışık sayfalarda tüm metni korur.
*   **İnteraktif Etkinlik Uyarı Kutuları (`🧩`) ve Akordeon Çıkarma:** Kapalı akordeon, sekme ve `<details>` bloklarının başlık ve içeriklerini notlara aktarır; H5P, SCORM, Genially, LearningApps ve sürükle-bırak etkinliklerinin yerine doğrudan ilgili Federica sayfasına giden tıklanabilir `> 🧩` uyarı kutusu ekler; çerez ve erişilebilirlik katmanlarını temizler.
*   **Çoklu Dışa Aktarım Seçenekleri:**
    *   **Tüm Markdown'ı Kopyala:** Orijinal ders yapısını ve bağlantılarını koruyan tam Markdown çıktısı.
    *   **Notion Kopyala & NotebookLM (`.md`):** Oturum gerektiren bozuk `pluginfile.php` görsel linklerini seçili dile göre `[Image: ...]` / `[Immagine: ...]` / `[Görsel: ...]` yer tutucularına dönüştürerek temiz aktarım sağlar.
    *   **DOCX İndir:** Gerçek Word tabloları, iç içe listeler ve güvenli bağlantılarla tamamen çevrimdışı yapılandırılmış `.docx` üretir (görseller yalnızca PDF çıktısında gömülür).
    *   **PDF Kaydet:** Oturum çerezli `*.federica.eu` ders görsellerini, tabloları ve `🧩` kutularını koruyan yazdırma/PDF görünümü açar.
    *   **Tek Tıkla PNG Görsel Kopyalama:** Görsel galerisinden ders diyagramlarını ve şekillerini doğrudan PNG olarak panoya kopyalar.
*   **Hazır Çalışma Promptları (EN / IT / TR):** *Özet Çıkar*, *Sınav Soruları Üret* ve *Kavram Kartları Hazırla* promptlarını Markdown, Notion ve NotebookLM çıktılarının en üstüne tek tıkla ekler.
*   **JSON Yedekleme ve Geriye Dönük Uyumluluk:** Ayarlar sayfasından tüm notları `.json` olarak yedekleyip Chrome ↔ Firefox arasında kayıpsız taşıyabilirsiniz. Eski `v1.0.0` notları `"Diğer / Eski Notlar" > "Genel"` klasöründe otomatik korunur.
*   **Sunucusuz Geri Bildirim Sekmesi:** Kişisel veri ve ders adı içermeyen tek tıkla teknik bilgi kopyalama (`FedNotes Collector v2.0.0 | Tarayıcı | Dil`) ve yalnızca kullanıcı tıkladığında açılan isteğe bağlı form/mağaza bağlantıları.
*   **Üç Dil Desteği (EN / IT / TR):** Arayüz, mağaza meta verileri (`_locales/`), çalışma promptları ve interaktif uyarı kutuları **İngilizce**, **İtalyanca** ve **Türkçe** desteklidir.

---

## Mimari Özeti

Proje, hiçbir harici çalışma zamanı kütüphanesi veya bundler gerektirmeyen **sıfır bağımlılıklı tek bir Manifest V3 kod tabanı** olarak tasarlanmıştır:

*   **Tek Kod Tabanı → Çift Tarayıcı (MV3):** Kök `manifest.json` tek doğruluk kaynağıdır. `scripts/build.mjs`, buradan **Chrome 120+** (`sidePanel` + `service_worker`) ve **Firefox 140+** (`sidebar_action` + `background.scripts` + `data_collection_permissions`) paketlerini ve temiz `.zip` arşivlerini üretir.
*   **Çapraz Tarayıcı Uyumluluk Katmanı (`src/compat.js`):** Chrome ve Firefox MV3 API farklarını (`storage.session`, `frameId: 0` mesajlaşma, senkron `requestHostPermission`, `moz-extension://` marka tespiti) tek arayüzde soyutlar.
*   **Paylaşılan Çekirdek (`src/shared.js`):** Harici bağlantı yapılandırmasını (`FEDNOTES_CONFIG`), `*.federica.eu` URL doğrulamasını (`isFedericaUrl`), Markdown biçimlendirmeyi, `pluginfile.php` yer tutucu dönüşümünü ve EN/IT/TR çalışma promptlarını merkezileştirir.
*   **Olay Güdümlü Durum Makinesi (`src/background.js`):** Kesintisiz `while` döngüsü yerine `storage.session` üzerinde saklanan `IDLE | WAITING_FOCUS_EXIT | EXTRACTING | WAITING_NEXT` durum makinesi, 30 saniyelik `alarms` donma bekçisi, `visitedSignatures` döngü koruması ve yazma yarışlarını engelleyen tek yazıcı depolama kuyruğu (`enqueueStorageMutation`) kullanır.
*   **Bağımsız Sayfa Okuyucusu (`src/content.js`):** Hiçbir ek dosyaya bağımlı olmadan 6 aşamalı deterministik çıkarma hattı çalıştırır (`AUTH_LOGIN`, `VIDEO_ONLY`, `INTERACTIVE_ONLY`, `MIXED`, `PROSE`), kaydırmada kopmayan `outline` tarama vurgusu uygular ve yalnızca bölüm içi (`chapterid`) `Next` bağlantılarını izler.
*   **Güvenli DOM ve Sıfır `innerHTML`:** Tüm çalışma zamanı dosyalarında `innerHTML` kullanımı **0**'dır (derleme adımında otomatik denetlenir); PDF ve DOCX üreticisi yalnızca `http:` ve `https:` bağlantı protokollerine izin verir.

---

## Gizlilik İlkeleri

*   **Sıfır Sunucu & Sıfır İzleme:** Hiçbir kişisel veri, ders notu veya tarama geçmişi cihaz dışına gönderilmez; analitik, reklam veya telemetri yoktur.
*   **Bulut Eşitleme Yok:** `storage.sync` kullanılmaz; tüm veriler yalnızca yerel `storage.local` ve geçici `storage.session` alanlarında tutulur.
*   **Minimum İzin İlkesi:** Genel `tabs` ve `activeTab` izinleri istenmez; yalnızca `*://*.federica.eu/*` üzerinde çalışır ve Firefox manifestinde `data_collection_permissions: { required: ["none"] }` beyan edilir.
*   **Tam Kullanıcı Kontrolü:** Tüm notlar tek tıkla (*"Tümünü Sil"*) silinebilir veya JSON olarak dışa aktarılabilir. Ayrıntılar için bkz. [docs/privacy.html](docs/privacy.html).

---

## Adım Adım Kurulum Rehberi (Teknik Bilgi Gerektirmez)

Paketi ilk kez kaynak koddan kuruyorsanız önce terminalde bir kez paket oluşturma komutunu çalıştırın (bilgisayarınızda [Node.js](https://nodejs.org) kurulu olmalıdır):

```bash
node scripts/generate-icons.mjs && node scripts/build.mjs
```

Ardından kullandığınız tarayıcıya göre aşağıdaki adımları izleyin:

### Google Chrome (Chrome 120+)
1. **Chrome'u açın** ve adres çubuğuna şunu yazıp **Enter**'a basın:
   ```text
   chrome://extensions
   ```
2. Sağ üst köşedeki **"Geliştirici modu"** (Developer mode) anahtarını açın.
3. Sol üstte beliren **"Paketlenmemiş öğe yükle"** (Load unpacked) butonuna tıklayın.
4. Açılan pencerede proje klasörünün içindeki **`dist/chrome`** klasörünü seçip onaylayın.
5. Chrome araç çubuğunun sağ üstündeki eklentiler (yapboz) ikonundan **FedNotes Collector**'a tıklayarak yan paneli açın (isterseniz sabitleyin).

### Mozilla Firefox (Firefox 140+)
1. **Firefox'u açın** ve adres çubuğuna şunu yazıp **Enter**'a basın:
   ```text
   about:debugging
   ```
2. Sol menüden **"Bu Firefox"** (This Firefox) seçeneğine tıklayın.
3. **"Geçici Eklenti Yükle..."** (Load Temporary Add-on...) butonuna tıklayın.
4. Açılan pencerede **`dist/firefox/manifest.json`** dosyasını (veya doğrudan proje kökündeki **`manifest.json`** dosyasını) seçip **"Aç"** deyin.
5. Sol tarafta **FedNotes Collector** yan paneli açılır. Kapanırsa araç çubuğundaki eklenti ikonuna tıklayarak tekrar açabilirsiniz.

> **Not (Firefox Geçici Kurulum):** `about:debugging` üzerinden yüklenen geçici eklentiler Firefox tamamen kapatılıp açıldığında güvenlik gereği kaldırılır. Notlarınızı kaybetmemek için Ayarlar sayfasındaki **JSON Yedekle** özelliğini kullanabilir veya kalıcı kullanım için Firefox Add-ons (AMO) paketini tercih edebilirsiniz.

---

## Nasıl Kullanılır?

1. **Federica** (`federica.eu` / `lms.federica.eu`) hesabınıza giriş yapın ve toplamak istediğiniz bir ünitenin **ilk sayfasını** açın.
2. **FedNotes Collector** yan panelini açın:
   *   İsterseniz **"Yeni Not Oluştur"** veya mevcut bir nota devam etmek için **"Kayıtlı Nota Devam Et"** modunu seçin.
   *   Ünitenin tüm yazılı sayfalarını otomatik toplamak için **"Otomatik Topla (Next)"** butonuna, yalnızca açık sayfayı eklemek için **"Sadece Bu Sayfayı Ekle"** butonuna tıklayın.
3. Eklenti yazılı sayfaları ve kapalı akordeonları kaydeder, yalnızca video içeren sayfalarda takılmadan ilerler, etkileşimli alıştırmalar için tıklanabilir `🧩` bağlantısı ekler ve ünite sonunda kendiliğinden durur. İstediğiniz an **"Durdur"** butonuna basabilirsiniz.
4. Sol/üst klasör ağacında (`Kurs > Ders > Ünite`) arama yapın, ünitenizi seçin ve gerekirse metni ya da kurs/ders adını düzenleyin.
5. İsterseniz üstten bir **Çalışma Promptu** seçin ve çıktınızı alın:
   *   **Tüm Markdown'ı Kopyala** veya **Notion Kopyala** ile panoya alıp doğrudan yapıştırın.
   *   **NotebookLM (`.md`)**, **DOCX İndir** veya **PDF Kaydet** ile dosya olarak kaydedin.
   *   Görsel galerisindeki **Resmi Kopyala** butonuyla ders diyagramlarını PNG olarak kopyalayın.
6. Yan paneldeki **Ayarlar** (⚙️) sayfasından arayüz dilini (EN/IT/TR) değiştirebilir, özel CSS seçici tanımlayabilir veya tüm notlarınızı **JSON** olarak yedekleyip geri yükleyebilirsiniz.

---

## Proje Yapısı

```text
federica-notes-addon/
├── manifest.json               # Kök MV3 manifest (tek doğruluk kaynağı, Firefox 140+ uyumlu)
├── LICENSE                     # MIT Lisansı (Copyright (c) 2026 Viroof)
├── README.md                   # Proje dokümantasyonu ve kurulum rehberi
├── CHROMEWEBSTORE.md           # Chrome Web Store & Firefox AMO başvuru rehberi
├── _locales/                   # Resmi mağaza çoklu dil mesajları (en, it, tr)
│   ├── en/messages.json
│   ├── it/messages.json
│   └── tr/messages.json
├── docs/
│   ├── privacy.html            # Bağımsız üç dilli (EN/IT/TR) gizlilik politikası
│   └── designs/
│       └── fednotes-v2.md      # v2.0 mimari tasarım dokümanı
├── icons/
│   ├── icon.svg                # Kaynak vektör ikon (dağıtıma dahil edilmez)
│   ├── icon-16.png             # 16×16 PNG araç çubuğu ikonu
│   ├── icon-48.png             # 48×48 PNG yan panel ve yönetim ikonu
│   └── icon-128.png            # 128×128 PNG mağaza ikonu
├── scripts/
│   ├── generate-icons.mjs      # Sıfır bağımlılıklı PNG ikon üreticisi
│   └── build.mjs               # Chrome & Firefox MV3 derleme, denetim ve ZIP paketleme
├── tests/
│   ├── dom-shim.mjs            # Çevrimdışı sıfır bağımlılıklı test DOM simülatörü
│   └── run-tests.mjs           # Uçtan uca fikstür, durum makinesi ve paket testleri
└── src/
    ├── compat.js               # Chrome / Firefox MV3 API uyumluluk katmanı
    ├── shared.js               # FEDNOTES_CONFIG, Markdown, görsel temizliği ve çalışma promptları
    ├── i18n.js                 # EN / IT / TR dil sözlüğü
    ├── background.js           # Olay güdümlü durum makinesi ve tek yazıcı depolama kuyruğu
    ├── content.js              # Bağımsız 6 aşamalı Federica sayfa okuyucusu
    ├── sidebar/                # Yan panel arayüzü (sidebar.html, sidebar.css, sidebar.js)
    ├── options/                # Ayarlar ve JSON yedekleme sayfası (options.html, options.css, options.js)
    └── export/                 # Çevrimdışı DOCX dönüştürücü ve güvenli PDF yazdırma (exporter.js, print.html, print.js)
```

---

## Geliştirme, Derleme ve Test Komutları

Gereksinim: **Node.js 18+** (ek paket kurulumu / `npm install` gerekmez).

```bash
# 1. 16x16, 48x48 ve 128x128 PNG ikonları üret
node scripts/generate-icons.mjs

# 2. Chrome & Firefox MV3 paketlerini oluştur ve statik denetimleri çalıştır
#    (dist/chrome, dist/firefox ve sürüm .zip arşivleri üretilir)
node scripts/build.mjs

# 3. Tüm otomatik testleri çalıştır (DOM çıkarma, durum makinesi, DOCX/PDF, ZIP doğrulama)
node --test tests/run-tests.mjs
```

Mağaza yayını (Chrome Web Store ve Firefox AMO) için ayrıntılı başvuru metinleri, izin gerekçeleri ve kontrol listesi için [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md) dosyasına bakın.

---

## Lisans

Bu proje **MIT Lisansı** ile lisanslanmıştır. Ayrıntılar için [LICENSE](LICENSE) dosyasına bakın.

Copyright (c) 2026 **Viroof**
