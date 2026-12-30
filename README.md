# AnlıkÇeviri

İngilizce yazıları ve konuşmaları ekranda **anında Türkçeye çeviren**, tamamen ücretsiz bir web sitesi ve tarayıcı eklentisi.

- **Site:** https://anlikceviri-4r5g.vercel.app
- **Eklenti:** AnlıkÇeviri Lens (Chrome / Edge)

---

## Neler yapar?

### Web sitesi
| Özellik | Açıklama |
|---|---|
| Canlı çeviri | Ekranı paylaşır, ekrandaki İngilizce yazıları okuyup üstüne Türkçe çeviriyi yazar |
| Tek seferlik / küçük kare | Ekranın bir anını ya da seçilen bir bölümünü çevirir |
| Foto / ekran görüntüsü çevir | Yüklenen resimdeki yazıyı okuyup çevirir |
| PDF çevir | PDF'in sayfalarını paragraf paragraf Türkçeye çevirir, `.txt` indirir, yazdırır |
| Dosya seç | Foto, video, ses veya PDF seçilir; tür otomatik anlaşılır |
| Canlı ses çevir | Sekme sesini dinleyip konuşmayı yazıya çevirir ve Türkçeleştirir |
| Kamerayla çevir (Lens) | Telefon kamerasıyla görülen yazıyı çevirir |

Telefonda butonlar sadeleşir: **Foto / Video Çek-Seç Çevir**, **Dosya Çevir**, **Kamerayla Çevir (Lens)**.

### Tarayıcı eklentisi (AnlıkÇeviri Lens)
- Sayfadaki İngilizce yazıları bulundukları yerde Türkçeye çevirir.
- Resim ve video içindeki yazıları okuyup çevirir.
- **Videolarda altyazı çevirisi:**
  - Videoda altyazı varsa onu çevirir.
  - Altyazı yoksa **sesi dinler**, yazıya döker ve Türkçe altyazı olarak videonun üstünde gösterir.
- PDF çevirisi: eklenti simgesine sağ tıkla → **PDF çevir (AnlıkÇeviri)**.

---

## Nasıl çalışır?

### Konuşmayı tanıma (videoda altyazı yoksa)
Eklenti sırayla şunları dener, ilk çalışanı kullanır:

1. **WhisperLive sunucusu** (isteğe bağlı, bilgisayarda `localhost:9090`). Çalışıyorsa kullanılır.
2. **Chrome'un cihaz-içi konuşma tanıması** (Web Speech API). En hızlısı budur; canlı, ücretsiz ve ses bilgisayardan çıkmaz. İlk kullanımda küçük bir dil paketi iner.
3. **Tarayıcıdaki Whisper** (`whisper-tiny.en`, WebGPU/WASM). Yedek yöntemdir; yavaş olabilir, yalnızca İngilizce anlar. İlk seferde yaklaşık 40 MB model iner.

Hiçbir yöntem için cmd penceresi açmak gerekmez.

### Çeviri
Sırayla:
1. Chrome / Edge'in **cihaz-içi Translator API**'si (ücretsiz, sınırsız, çevrimdışı)
2. **MyMemory** (ücretsiz, günlük limiti var; kendi e-postanı `MM_EPOSTA` ayarına yazarsan limit artar)

Cümle daha bitmeden çeviri arka planda hazırlanır, böylece altyazı sesle birlikte gelir.

### Resimdeki yazı
Resim ve video karelerindeki yazı **Tesseract.js** ile (OCR) okunur.

---

## Kurulum

### Siteyi kullanmak
Tarayıcıdan siteyi aç. Kurulum gerekmez.

### Eklentiyi kurmak (Chrome / Edge)
1. Eklenti dosyalarını bir klasöre çıkar (içinde `manifest.json` doğrudan görünmeli).
2. `chrome://extensions` (Edge'de `edge://extensions`) sayfasını aç.
3. Sağ üstten **Geliştirici modu**nu aç.
4. **Paketlenmemiş öğe yükle** (Load unpacked) düğmesine bas ve klasörü seç.
5. Eklentiyi güncellediğinde kartındaki **yenile** düğmesine bas ve açık sayfaları **F5** ile yenile.

### Siteyi yayınlamak (GitHub + Vercel)
1. Site dosyalarını GitHub deposuna yükle (**Add file → Upload files → Commit changes**).
2. Vercel depoya bağlıysa 1-2 dakikada kendiliğinden yayınlar.
3. Eklentinin tarayıcıdaki Whisper yedeği `whisper-motor.html` ve `ses-cevir.js` dosyalarına ihtiyaç duyar; ikisi de sitede olmalıdır.

---

## Sınırlar
- Konuşma tanıma **İngilizce** içindir.
- Taranmış (resim halindeki) PDF'ler çevrilemez; PDF'te seçilebilir metin olmalıdır.
- Netflix gibi korumalı (DRM) videolarda ses ve görüntü alınamayabilir.
- Tarayıcıdaki Whisper yedeği yavaş bilgisayarlarda gecikebilir.
- MyMemory'nin günlük çeviri limiti vardır.
- Chrome'un hızlı konuşma tanıması yeni Chrome sürümü ister (cihaz-içi tanıma ve dil paketi desteği olan sürüm). Yoksa Whisper yedeği devreye girer.

## Gizlilik
- Konuşma tanıma cihazın içinde çalışır; ses sunucuya gönderilmez.
- Çevrilecek **metin**, cihaz-içi çeviri kullanılamazsa çeviri servisine (MyMemory) gönderilebilir.
- Eklenti hesap veya kişisel veri toplamaz.
- Gizlilik sayfası: https://anlikceviri-4r5g.vercel.app/gizlilik.html

---

## Kullanılan açık kaynak projeler
| Proje | Lisans | Ne için |
|---|---|---|
| [pdf.js](https://github.com/mozilla/pdf.js) | Apache-2.0 | PDF okuma |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | Apache-2.0 | Resimdeki yazıyı okuma (OCR) |
| [Transformers.js](https://github.com/huggingface/transformers.js) | Apache-2.0 | Tarayıcıda Whisper çalıştırma |
| [Whisper](https://github.com/openai/whisper) | MIT | Konuşma tanıma modeli |
| [WhisperLive](https://github.com/collabora/WhisperLive) | MIT | İsteğe bağlı yerel konuşma tanıma sunucusu |

## Sorun giderme
| Belirti | Çözüm |
|---|---|
| "Extension context invalidated" | Eklentiyi yeniledin ama sayfayı yenilemedin: sayfayı **F5** ile yenile |
| Altyazı çıkmıyor, chip'te "model iniyor" yazıyor | İlk kullanımdır; model/dil paketi inene kadar bekle |
| Eklenti sürümü eski görünüyor | Dosyaları eklentinin **Ayrıntılar → Kaynak** satırında yazan klasöre kopyala, sonra yenile |
| Site'de yeni butonlar yok | Dosyaların GitHub'a yüklendiğini ve Vercel'de son yayının **Ready** olduğunu kontrol et |

---

Ders projesi olarak geliştirilmiştir. Tüm özellikler ücretsizdir.
