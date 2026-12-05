<p align="center"><img src="docs/icon.png" width="96" alt="Atama Puanı"></p>

# Atama Puanı

Akademik yükseltme başvuruları için puan hesaplayıcı. Çalışmalarınızı bir kez girersiniz; uygulama hem **Atatürk Üniversitesi atama puanını** hem **ÜAK doçentlik puanını** kendi ölçütleriyle hesaplar, kalan puanı ve eksik koşulları gösterir.

![Atatürk Üniversitesi özeti](docs/ozet-ataturk.png)

## Neleri hesaplar

| Panel | Kapsam | Kaynak |
|---|---|---|
| Atatürk Üniversitesi | Doçent ve Profesör kadroları · Mühendislik ve Sağlık Bilimleri temel alanları | Öğretim Üyeliği Kadrolarına Başvuru İçin Gerekli Koşullar ve Uygulama Esasları (10.07.2025), EK-1 ve EK-2 |
| ÜAK Doçentlik | Mühendislik (Tablo 9) ve Sağlık Bilimleri (Tablo 10) | Üniversitelerarası Kurul Başkanlığı doçentlik başvuru şartları |

- **Çok kullanıcılı:** aynı bilgisayarda birden fazla kişi (örneğin eşler) ayrı ayrı kayıt tutar.
- **Ortak yayınlar:** makale, bildiri, kitap ve patent bir panelde girilince öteki panelde de görünür; başlık, tarih ve yazar sayısı birlikte değişir, puanı her panel kendi kuralıyla hesaplar.
- **Tarih ayrımı:** Atatürk Üniversitesi Profesör kadrosunda doçentlik, Doçent kadrosunda doktora tarihinden önceki çalışmalar sayılmaz. ÜAK'ta doktora öncesi çalışmalar toplam 100 puana girer, 90 puana ve "unvandan sonra" aranan şartlara girmez.
- **Makale aktarma:** ORCID, DOI listesi, BibTeX, RIS, Web of Science ve Google Scholar dışa aktarım dosyaları. Çeyrek (Q) bilgisi lisanslı veri olduğu için elle seçilir.
- Yazar payı, tavanlar, proje şartı (BAP sınırı, yurt dışı araştırma indirimi), yabancı dil ek şartı ve 5 yıllık bekleme süresi denetlenir.
- Her kayda kanıtlayıcı belge eklenebilir; yedek dosyası kayıtları ve belgeleri birlikte taşır.
- Ölçüt belgeleri uygulamanın içinden açılır.

![ÜAK doçentlik özeti](docs/ozet-uak.png)
![Makale bölümü](docs/makale.png)
![Kullanıcılar](docs/kullanicilar.png)

## İndirme ve kurulum

Hazır paketler [Releases](../../releases/latest) sayfasındadır.

**Windows:** `AtamaPuani-Windows-x64.zip` dosyasını bir klasöre açın, `AtamaPuani.exe` dosyasını çalıştırın.

**macOS:** Apple Silicon (M1 ve sonrası) için `AtamaPuani-macOS-arm64.zip`, Intel Mac için `AtamaPuani-macOS-x64.zip`. Zip'i açıp `Atama Puani.app` dosyasını Uygulamalar klasörüne taşıyın. Paket imzasız olduğu için ilk açılışta uygulamaya sağ tıklayıp **Aç** deyin. "Hasarlı" uyarısı çıkarsa Terminal'de şunu çalıştırın:

```
xattr -cr "/Applications/Atama Puani.app"
```

**Kurulumsuz:** `Atama-Puani-tek-dosya.html` dosyasını tarayıcıda açmak yeterlidir.

Veriler yalnızca kullanılan bilgisayarda saklanır; makale aktarma dışında hiçbir yere veri gönderilmez.

## Geliştirme

Sunucu gerektirmeyen düz HTML/CSS/JS uygulamasıdır; masaüstü sürümü Electron kabuğunda çalışır.

| Dosya | İçerik |
|---|---|
| `data.js` | Atatürk Üniversitesi gösterge seti ve hedefleri |
| `uak.js` | ÜAK Tablo 9 ve Tablo 10 |
| `app.js` | Kullanıcılar, hesap motorları, ortak yayın eşlemesi, arayüz |
| `import.js` | Makale içe aktarma |

```
npm install
npm start                 # masaüstü penceresinde çalıştır
node build.js             # tek dosyalık sürüm
node paket.js             # Windows paketi (dist/AtamaPuani)
python paket-mac.py <electron darwin zip klasörü>   # macOS paketleri ve Windows zip'i (release/)
```

## Uyarı

Bu araç ön hesaplama içindir. Ölçüt metinlerinin açık olmadığı yerlerde yapılan yorumlar uygulamadaki "Hesaplama varsayımları" bölümünde yazılıdır. Resmî değerlendirmede ilgili komisyon, jüri ve ÜAK kararı esastır.
