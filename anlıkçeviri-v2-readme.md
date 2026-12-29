# AnlıkÇeviri v2

Ekrandaki İngilizce yazıları, gömülü video altyazılarını ve **canlı film/video seslerini** herhangi bir kurulum veya sunucu gerektirmeden doğrudan tarayıcının içinde Türkçeye çeviren web uygulaması.

## v2 Mimarisinde Neler Yeni?

* **Web Worker ile Sıfır Donma (`ses-worker.js`):** Whisper konuşma tanıma motoru ana ekrandan ayrılıp arka planda çalıştırılır. Video izlerken veya sayfada gezinirken arayüz hiç kasmaz.
* **Kayan Pencere / Sliding Window (`ses-canli-v2.js`):** Cümlenin bitmesi için 4–9 saniye beklemek yerine her **2 saniyede bir** son **5 saniyelik** sesi halka tampon (*ring buffer*) ile işleyerek gecikmesiz altyazı üretir.
* **Sinema Modu Alt Altyazı Bandı:** Çevirileri yalnızca alt alta liste halinde biriktirmek yerine, ekranın altında şeffaf ve bulanık cam efektli gerçek bir **Canlı Film Altyazısı** barı sunar.
* **Model Seçimi:** Hız öncelikli `whisper-tiny.en` (\~40 MB) ile daha yüksek doğruluk sunan `whisper-base.en` (\~75 MB) arasında tek tıkla geçiş yapılabilir.
* **Hibrit Çeviri & OCR:** Chrome'un yerleşik çevirisi varsa cihaz içinde çalışır; yoksa sırasıyla Google / MyMemory servislerini kullanıp sonuçları `localStorage` önbelleğinde saklar. Video altyazı şeridi ve ekran görüntüleri Tesseract.js ile okunur.

## Dosya Yapısı

* `index.html` — Kart tabanlı arayüz, Sinema Modu altyazı barı, Küçük Kare (PiP) ve OCR/çeviri akışı
* `ses-canli-v2.js` — Kayan pencere (*sliding window*) ve halka tampon ses yakalama modülü
* `ses-worker.js` — Transformers.js + Whisper Web Worker arka plan motoru
* `gizlilik.html` — Gizlilik ve yerel işleme bilgilendirmesi
* `sw.js` — `anlikceviri-v2` Service Worker önbellek yönetimi
* `manifest.webmanifest`, `icon.svg` — PWA yapılandırması ve uygulama ikonu
* `robots.txt`, `sitemap.xml` — Arama motoru yapılandırması

## Kurulum & Çalıştırma

Web Worker ve ES modülleri nedeniyle `index.html` dosyasını çift tıklayarak değil, yerel bir sunucu üzerinden (`python -m http.server` veya VS Code Live Server) ya da doğrudan GitHub Pages üzerinde açmanız gerekir.

## Kullanım Notları

* **Canlı Film Altyazısı:** Masaüstünde Chrome/Edge ile sekme paylaşırken **"Sekme sesini de paylaş"** kutusunu işaretleyin.
* **Gizlilik:** Görüntüler (OCR) ve ses verisi (Whisper) cihazınızdan çıkmaz. Ayrıntılar için `gizlilik.html` sayfasına göz atabilirsiniz.