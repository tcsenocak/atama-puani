<p align="center"><img src="docs/icon.png" width="96" alt="Atama Puanı"></p>

# Atama Puanı

> Esra Hanım'ın Hayrına Geliştirilip Tüm İnsanlığın Kullanımına Açılmıştır.

Akademik yükseltme başvuruları için puan hesaplayıcı. Çalışmalarınızı bir kez girersiniz; uygulama hem **Atatürk Üniversitesi atama puanını** hem **ÜAK doçentlik puanını** kendi ölçütleriyle hesaplar, kalan puanı ve eksik koşulları gösterir.

![Atatürk Üniversitesi özeti](docs/ozet-ataturk.png)

## Neleri hesaplar

| Panel | Kapsam | Kaynak |
|---|---|---|
| Atatürk Üniversitesi | Doçent ve Profesör kadroları · Mühendislik ve Sağlık Bilimleri temel alanları | Öğretim Üyeliği Kadrolarına Başvuru İçin Gerekli Koşullar ve Uygulama Esasları (10.07.2025), EK-1 ve EK-2 |
| ÜAK Doçentlik | Mühendislik (Tablo 9) ve Sağlık Bilimleri (Tablo 10) | Üniversitelerarası Kurul Başkanlığı doçentlik başvuru şartları |

- **Doçent adayı / profesör adayı:** ÜAK Doçentlik paneli yalnızca doçent adaylarında açılır; profesör adayı zaten doçent olduğundan yalnızca Atatürk Üniversitesi panelini görür.
- **ÜAK genel şartları:** doktora / uzmanlık unvanı ve en az 55 yabancı dil puanı da denetlenir.
- **Dosya hazırlama (ÜAK):** özgeçmiş, öğrenim ve dil belgeleri ile her eserin belgeleri yüklenir; eksikler kontrol listesinde görünür. DBS'ye eser eser yüklemek için her eserin künye sayfası ve belgeleri tek PDF'te birleştirilir (tek tek ya da hepsi bir zip içinde). İstenirse kapak, içindekiler, asgari şartlar özeti ve puan dökümüyle tek parça arşiv PDF'i de üretilir.
- **Atıf şablonu (ÜAK):** DOI'si girilmiş makalelere gelen atıflar OpenAlex'ten bulunur, adayın kendi atıfları ayıklanır, sayılan atıflar 5. maddeye yazılır ve atıf kaydının künyesine atıf yapan yayınların çizelgesi eklenir. Dergilerin endeks kapsamı otomatik belirlenemez; türler aday tarafından doğrulanır.
- **KVKK ve sorumluluk reddi:** kullanıcı eklenirken aydınlatma metni ve sorumluluk reddi onaylanır.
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

- **Dr. Öğr. Üyesi yeniden atama** (Atatürk Üniversitesi, toplam 120 puan) ve her kadro için **puan çizelgesi**: kayıtlar madde madde, yazar sayısı ve sıraya göre hesabıyla dökülür, Word (.docx) olarak indirilir. ORCID, Google Scholar ve AVESİS profil adresleri çizelgenin başlığına yazılır.

## İndirme ve kurulum

Hazır paketler [Releases](../../releases/latest) sayfasındadır.

**Windows:** `AtamaPuani-Kurulum-…-Windows.exe` dosyasını indirip çalıştırın. Kurulum sihirbazı masaüstü ve Başlat menüsü kısayolu oluşturur. Windows "bilinmeyen yayıncı" uyarısı verirse *Ek bilgi → Yine de çalıştır* deyin.

**macOS:** Apple Silicon (M1 ve sonrası) için `…-macOS-arm64.dmg`, Intel Mac için `…-macOS-x64.dmg`. Dosyayı açıp uygulamayı *Applications* klasörüne sürükleyin. Uygulama Apple tarafından onaylı (notarized) değildir; ilk açılışta uygulamaya sağ tıklayıp *Aç* deyin. "Hasarlı" uyarısı çıkarsa Terminal'de:

```
xattr -cr "/Applications/Atama Puanı.app"
```

**Kurulumsuz:** `Atama-Puani-tek-dosya.html` dosyasını tarayıcıda açmak yeterlidir.

Veriler yalnızca kullanılan bilgisayarda saklanır; makale aktarma dışında hiçbir yere veri gönderilmez.

## Sorumluluk reddi

Bu araç resmî bir kurum yazılımı değildir; ÜAK, YÖK ya da Atatürk Üniversitesi ile bağı yoktur. Puanlar ve oluşturulan dosyalar ön hesaplama ve düzenleme amaçlıdır. Bilgi, belge ve dosyaları kontrol etmek adayın sorumluluğundadır; hiçbir mesuliyet kabul edilmez.

## Geliştirme

Sunucu gerektirmeyen düz HTML/CSS/JS uygulamasıdır; masaüstü sürümü Electron kabuğunda çalışır.

| Dosya | İçerik |
|---|---|
| `data.js` | Atatürk Üniversitesi gösterge seti ve hedefleri |
| `uak.js` | ÜAK Tablo 9 ve Tablo 10 |
| `app.js` | Kullanıcılar, hesap motorları, ortak yayın eşlemesi, arayüz |
| `import.js` | Makale içe aktarma |
| `dosya.js` | ÜAK başvuru dosyası hazırlama ve PDF çıktısı |
| `pdf-lib.min.js` | PDF birleştirme kitaplığı ([pdf-lib](https://pdf-lib.js.org), MIT) |

```
npm install
npm start                 # masaüstü penceresinde çalıştır
node build.js             # tek dosyalık sürüm
node paket.js             # Windows paketi (dist/AtamaPuani)
npm run kurulum           # kurulum dosyası (kurulum/); sürüm etiketinde GitHub Actions ikisini de üretir
```

## Uyarı

Bu araç ön hesaplama içindir. Ölçüt metinlerinin açık olmadığı yerlerde yapılan yorumlar uygulamadaki "Hesaplama varsayımları" bölümünde yazılıdır. Resmî değerlendirmede ilgili komisyon, jüri ve ÜAK kararı esastır.

## Lisans

Kod [MIT lisansı](LICENSE) ile sunulur. Depodaki ölçüt belgeleri (PDF) ilgili kurumlara aittir; `pdf-lib` kendi MIT lisansıyla dağıtılır.
