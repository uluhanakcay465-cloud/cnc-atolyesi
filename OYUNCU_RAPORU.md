# Oyuncu Testi Raporu (v91, bot ile)

Kod değiştirilmedi; yalnızca ölçüm ve gözlem. Test altyapısı oyun klasörünün dışında (bot betiği: scratchpad `bot.js`). Bu rapor **telefonda elle oynanarak yazılmadı**; iPhone/Safari'de bir şey denenmedi.

## 0. Yöntem ve sınırlar (önce bunu oku)

- Üç bot oyunun kendi fonksiyonlarını (siparisKabul, programBaslat, makineSatinAl, krediAl, buyumeOnayla vb.) çağırarak, her sabah rastgele "atlayan" (ilk turu kaçırabilen), pazarlığı bazen unutan, uç/bakımı geç yapan biçimde oynadı. Aynı tohumla tekrarlanabilir.
  - **Yeni oyuncu** (Konya, kredi yok, ipuçlarını izler), **Hırslı** (Bursa, kredi + çok makine + robot/şube/belge), **Temkinli** (İstanbul, yüksek nakit rezervi, yavaş büyüme).
- Üç tip de sıfırdan başlayıp **1000 güne ulaşamadı: hepsi iflas etti** (Yeni gün 211, Hırslı gün 541, Temkinli gün 511; tohum 21). Başka tohumlarda Yeni bot gün 121–481 arasında battı, bir tohumda 700'e kadar yaşadı. Bunun bir kısmı botun beceriksizliği (aşağıda ayrı belirttim), bir kısmı oyunun erken dönem darlığı.
- Bu yüzden **sonraki aşamalar sıfırdan oynanarak ölçülemedi**. Sanayi sitesi/şube/dökümhane/OSB/Anadolu için oyunun kendi test senaryolarından başlayan (`sanayi`, `sube`, `osb`, `anadolu`, `dokum`) Hırslı bot koşuları kullanıldı (~400 gün, gün 176'dan başlar, bol kasayla). Bu koşulardaki para/denge sayıları gerçek bir oyuncunun yaşayacağı **değildir**; yalnızca pencere/çelişki/performans ölçümü için anlamlı.
- Ekran görüntüleri 390 px genişlikte headless Edge'de alındı; her kayıtta 390 px'te yatay taşma **0** çıktı. Saat 100/300/500/1000 görüntülerinin hepsi alınamadı (1000 güne kimse ulaşmadı); mevcut kayıtlar: Hırslı gün 501, Temkinli gün ~300, OSB senaryosu gün ~477 (senaryo 300. gün).
- Tüm sayılar bot koşularından; "doğrulanmadı" yazanlar gerçek oyuncuda teyit edilmeli.

## 1. En çok şikâyet edilecek 10 konu (öncelik sırasıyla)

### 1. İlk 100–500 gün çok dar: tek makineyle net kâr yok denecek kadar az, büyüme kararına ulaşılamıyor
- **Ne oldu:** Konya'da 12.000 TL ile başlayan botta aylık ciro 25–32 bin, malzeme 9–19 bin, gider 6.750 (+ kadro kartı "2 gerekli, 1 var" deyince yedek operatörle ~4–5 bin daha). Net ≈ +5 bin/ay. 26 bin TL'lik ikinci el makine ~5 aylık kâr. Büyüme kararının kapısı (gün ≥60, kasa ≥150 bin, itibar ≥60) Yeni botta 400–700 günde bile açılmadı (kasa 10–40 bin arasında dolaştı).
- **Hangi gün / ne sıklıkta:** Her Yeni koşuda; günler 31–211 (Yeni), 131–331 (Hırslı iki makineyle ₺15–33 bin), Temkinli gün 131–231 kasa ₺−3 bin…+18 bin. 3 koşunun üçü de iflas (gün 211/511/541).
- **Oyuncuya etkisi:** İlk saatlerde "ne yapsam kazanmıyorum" duygusu; iflas = tüm oyun sıfır. Yeni oyuncu bunu "oyun haksız" diye okur.
- **Öneri:** Başlangıç kasasını/ilk sipariş marjını biraz artır veya yedek operatör ihtiyacını tek makinede gösterme; ilk 60 günde "ilk makineni ikiye katla" yolunu garantile (örn. ilk 3 ay düşük malzeme maliyetli teklifler); iflasa 20–30 gün kala net bir "kurtarma önerisi" (hurda sat, kredi, iş reddet) çıkar.

### 2. Pazarlık yapmayan oyuncu ölüyor (gizli zorunluluk)
- **Ne oldu:** Pazarlık %10–20 fiyat getiriyor; botlar pazarlığı unuttuklarında marj eriyip kasa tükeniyor. Oyun bunu hiçbir yerde "bu olmazsa batarsın" diye söylemiyor.
- **Sıklık:** Her koşuda erken dönemde belirleyici.
- **Etki:** Yeni oyuncu en önemli kaldıracı keşfedemeden batar.
- **Öneri:** İlk 3 teklifte pazarlık düğmesini vurgula (ipucu), kâr marjını teklif kartında göster ("bu işte net ₺x").

### 3. Hamza teklifi reddedilince 3 günde bir geri geliyor, "hayır" düğmesi yok
- **Ne oldu:** Pencere kapatılırsa `HAMZA_YENIDEN_GUN=3` ile yeniden açılıyor; sadece "kabul" düğmesi var. Sanayi senaryosunda 400 günde **133** "Hamza" penceresi sayıldı (osb koşusunda 7, anadolu'da 2: o senaryolarda Hamza zaten sorumlu olduğu için az).
- **Etki:** Hamza istemeyen oyuncu için 3 günde bir tekrar eden pencere; en can sıkıcı tekrar.
- **Öneri:** "Şimdilik hayır / bir daha sorma" düğmesi; hayır → en az 30 gün sessizlik.

### 4. Gün başına pencere/uyarı yükü büyük işletmede yüksek (özellikle zam ve personel onayı)
- **Ölçüm** (olay + kritik + modal, pencereli gün oranı, en kötü gün):
  - Hırslı (540 gün): 196 pencere, ort. 0,36/gün, günlerin %26'sı pencereli, en kötü gün **9** pencere.
  - OSB senaryosu (384 gün, 40 makine / 67 kişi): 371 pencere, ort. 0,97/gün, günlerin **%64'ü** pencereli, 102 günde ≥2 pencere. Olay dağılımı: **zam 68** (≈5,6 günde bir), personel onayı 24, İSG denetimi 21, denetim sonucu 14, servis 11.
  - Anadolu senaryosu: 215 pencere, günlerin %29'u pencereli.
- **Etki:** Büyük işletmede oyun "pencere kapatma" oyununa dönüşüyor; her zam isteği tek tek onay istiyor.
- **Öneri:** Zam taleplerini haftalık tek "Personel toplantısı" kartında topla; küçük zamları (≤%5) otomatik onay ayarı olsun; İSG/denetim sonuçları pencere yerine bildirim.

### 5. Bildirim zili şişiyor, okunmayan sayısı 28–36'ya çıkıyor
- **Ne oldu:** Gün 501 Hırslı'da 36, OSB senaryosunda 28 okunmamış bildirim; üst çubukta "38 çek" gibi rakamlar da var.
- **Etki:** Önemli ile önemsiz ayırt edilemiyor; oyuncu zili görmezden gelir ve gerçek sorunu kaçırır.
- **Öneri:** Önem sınıfı (kırmızı/gri), 7 günden eski olanları otomatik temizle, "hepsini okundu yap".

### 6. Talaş: bot "konveyör/hurdacı" kullanmayınca taşma günlerce sürüyor, zarar büyük
- **Ne oldu:** Sıfırdan Hırslı koşuda 541 günde **99** talaş taşma günü ve ₺36.071 "ziyan"; Temkinli'de 85 gün ve ₺56.235. Bot talaşı kendi başına (kova sat) yönetmeye çalıştı; v91'in konveyör/hurdacı/müdür özelliklerini kullanan bir bot yoktu (bot ona göre yazılmadı).
- **Doğrulama:** Gerçek oyuncunun öneri (3+ taşma gününde `talasOneri`) kartını görüp kullanacağı **doğrulanmadı**. OSB senaryosunda (merkezi talaş var) taşma 0 gün.
- **Öneri:** İlk taşmada "Talaş çözümü" kartı kalıcı ve görünür olsun; ziyanı (₺) üst çubukta ya da Atölye ekranında göster.

### 7. Kalıp/proje işi kalıpçı olmadan kabul edilebiliyor → 100+ gün gecikme, itibar çöküşü
- **Ne oldu:** Bir erken botta kalıpçısız kabul edilen proje 141 gün gecikmiş kaldı, itibar 0'a gitti. (Gerçek arayüzde kabulün engellenip engellenmediği **doğrulanmadı**; botun çağırdığı `siparisKabul` engellemedi.)
- **Etki:** Yeni oyuncu görünüşte masum bir teklifle oyunu bitirir.
- **Öneri:** Kabul anında "kalıpçın yok, bu iş teslim edilemez" uyarısı ve onay.

### 8. Seri (binlerce parça) iş: fikstür yapılmadan başlamıyor, teklif kartı bunu yeterince söylemiyor
- **Ne oldu:** Fikstür gerektiren seri siparişler kabul edilip hiç başlamadan aktif listede asılı kaldı, nakit (malzeme avansı) bağlandı.
- **Etki:** "İş var ama makine boş" çelişkisi: Hırslı koşuda 56 ölçümün 17'sinde en az 1 makine boş + bekleyen iş vardı; Temkinli 53'ün 11'inde. (Bir kısmı bot gecikmesi.)
- **Öneri:** Kabul anında "ön koşul: fikstür" rozeti; makinenin boş kartında "şu iş fikstür bekliyor" göstergesi.

### 9. Atölye ekranının ilk görünümü: dekor kartları makineleri aşağı itiyor (390 px)
- **Ne oldu:** Sanayi sitesinde üst çubuk + sahne şeridi + "Sanayi Sitesi" bilgi kartı + Kapı/Malzeme rafı/CAM masası üçlüsü + Harita/Liste sekmesi, ilk makine kartı çıplak ~560 px'in altında; ilk ekranda yalnızca 1–2 makine görünür. OSB senaryosunda üstte Talaşlı İmalat/Dökümhane bölüm sekmeleri de eklendi; sayfa uzunluğu 2.100–3.540 px (Anadolu senaryosu).
- **Etki:** Asıl iş (makine durumu) kaydırma gerektiriyor; "bugün ne yapmalıyım" sorusunun cevabı ilk ekranda yok. Görsel temiz ve dolu değil; taşma yok (0).
- **Öneri:** Kapı/Raf/CAM üçlüsünü tek satır küçük ikonlara indir veya katlanabilir yap; üstte "bugün yapılacaklar" tek satırı.

### 10. Para zamanla anlamsını yitiriyor (dengede tavan yok)
- **Ne oldu (senaryo koşuları, bol kasayla başlayan):** Şube senaryosu gün 576'da kasa ₺6,4 Mn, OSB'de ₺8,2 Mn (38 makine), Anadolu senaryosunda ₺32 Mn ve gün 176–576 arasında **hiç azalmadı**; harcanacak büyük hedef yok. Anadolu Tezgâh'ın "Türkiye ilk 50" şartı 400 günde bile sağlanmadı (engel olarak kaldı).
- **Bu bir senaryo yapaylığı mı?** Evet kısmen (kasa test menüsünden verildi). Ama sıfırdan gelen oyuncu da (Hırslı gün 399 sanayi) bu noktada kredi ve gider (₺78–91k/ay) ile sıkıştı, sonra OSB-benzeri aşamada nakit bollaşır; ikisi arası geçiş ölçülemedi.
- **Öneri:** Geç oyun için nakit "çukurları" (tesis yenileme, rekabet, vergi, itibar riski) veya prestij/koleksiyon hedefleri.

## 2. En eğlenceli ve en sıkıcı anlar

**Eğlenceli (botun verilerinden çıkarım; "eğlenceli" bir tahmin, ölçüm değil):**
- İlk ikinci makine alındığında günlük +₺7 bin'e çıkış (Hırslı gün ~501: `+₺7.148 bugün`), kasa hareketinin gözle görülmesi.
- Sanayi sitesine taşınma (gün 399) ve bölüm kurma: açıkça yeni bir "ekran"/kademe hissi.
- OSB/şube kurulumu: hızlı genişleme (gün 176 → 204 arası OSB açıldı; 20 → 38 makine ~140 günde).
- Yıl sonu töreni / sıralama kartı (gün ~365–500, modal:sira olayı).

**Sıkıcı:**
- Gün 1–120 (Konya): tek makine, tek karar ("hangi işi kabul edeyim"); botların günlerin ~%70'inde hiçbir pencere yoktu, kasa 6–15 bin arasında yatay.
- Zam/personel onay/İSG pencerelerinin tekrarı (bkz. #4).
- Anadolu senaryosunda 400 günde ₺30M kasa, "Türkiye ilk 50" şartı oluşmayana kadar yapılacak şey yok (uzun bekleme).
- Boş geçen saatler: makine durum dağılımında Hırslı'nın 2–4. makinelerinde "boş" 88–203 saat/100 gün (iş bekleme), Temkinli'de 191–203 saat/100 gün.

## 3. Aşama süreleri ve denge

| Aşama | Sıfırdan bot | Senaryo koşusu | Yorum |
|---|---|---|---|
| Dükkân (1–4 makine) | Yeni: 211 günde iflas; Temkinli: 4 makineye gün ~430; Hırslı: 4 makine gün ~381 | — | Çok dar; bkz. #1. Hırslı sanayiye ancak gün **399**'da geçti (kasa ₺101k, kredi sonrası borç ₺202k). |
| Sanayi sitesi | Hırslı: gün 399→541 arası 4→10 makine, **gün 541 iflas** (kasa −₺32k, borç ₺217k, gider ₺91k/ay, 99 talaş taşma günü, ₺36k ziyan) | Sanayi senaryosu: gün 176'dan 400 gün, 4→12 makine, hata yok | Kredi + aylık gider (₺78–91k) kasayı yeniden dar yaptı; botun yatırımı sığ rezervle yapması da payı var. |
| Dökümhane | — | Şube/anadolu senaryoları: dökümhane gün 177'de açık | Dökümhane tek başına 400 günde ₺1,19 Mn kasa, 4 makine; yan işkolu olarak sönük kaldı. |
| Şube | — | Sube senaryosu: ilk şube gün 463 | Şube açıldıktan sonra kasa ₺6 Mn'da kaldı; açılışta sıkıntı yok. |
| OSB | — | Gün 176'da inşaat, gün 204'te taşındı (28 gün) | Hızlı ve sorunsuz; 20 → 38 makine. Sonrası bol para (bkz. #10). |
| Anadolu Tezgâh | — | Anadolu koşulu 211'de açıldı, üretim şartı "Türkiye ilk 50" 400 günde sağlanmadı | Şart bot için ulaşılamaz kaldı; gerçek oyuncu için ulaşılabilirliği ölçülmedi. |

## 4. Çelişkiler ve tutarsızlıklar (ölçülen)

- **"Operatör yok" ↔ boşta operatör:** OSB senaryosunda 58 ölçümün 30'unda (özellikle gün 186–276) en az 1 makine "Operatör yok" görünürken atamaya uygun serbest personel vardı (1–3 makine, 40 makine içinde). Anadolu senaryosunda 27/58. Sıfırdan 3 koşuda **0**. Ölçüm sabah 10:00'daki anlık durumdu; geçici bir atama gecikmesi mi gerçek çelişki mi **doğrulanmadı**.
- **Makine boş ↔ bekleyen iş:** 17/56 (Hırslı), 11/53 (Temkinli), 31/58 (OSB), 36/58 (Anadolu) ölçümde en az bir makine boş ve kuyrukta iş var. Büyük kısmı fikstür/malzeme/uzman makine uyumu olabilir; tek tek incelenmedi.
- **Talaş:** sıfırdan botlarda 85–99 taşma günü (bkz. #6); OSB'de 0, şubede 4, Anadolu'da 7.
- **Kart ↔ modal farklı sayı:** bu testte üretilmedi, ölçülemedi.

## 5. Kullanılmayan / anlaşılmayan özellikler (botun hiç kullanmadığı → gerçek oyuncu da bulamayabilir)

- Pazarlık dışı fiyat kaldıraçları, fuar, reklam, müze: botlar sadece pazarlığı kullandı; müze/hediye/firma kimliği ekranları (bot kullanmadı) gözlenemedi.
- Talaş konveyörü, briket presi (dökümhane), hurdacı: sıfırdan botlar kullanmadı, ilk taşmada oyuncuyu buraya iten işaret yeterli mi bilinmiyor.
- Robot: Hırslı bot AR-GE sırasını (ofis → AR-GE → robot) izledi; "Kendi tezgâhını tasarla" AR-GE'si ve ISO 9001 bazı koşularda engel olarak kaldı (`atEngel`); oyuncu için hedefin görünürlüğü ölçülmedi.

## 6. Performans

| Durum | Gün başına hesap (node, bot modunda) | Kayıt boyutu |
|---|---|---|
| 1–4 makine, sıfırdan | ort. 1,6–2,8 ms/gün (en kötü gün 39 ms) | gün 1: ~5–6 KB → **gün 101: ~165 KB** (1 makineyle bile) → gün 501: ~182–195 KB |
| 20–40 makine (OSB senaryosu) | ort. 25 ms/gün, en kötü 77 ms | ~330–339 KB |
| 23 makine + Anadolu | ort. 11,6 ms/gün, en kötü 32 ms | ~280 KB |

Yorum: hesap süresi sorun değil (node'da); telefon tarayıcısında ölçülmedi. Dikkat çeken: **tek makineli dükkânda bile kayıt ilk 100 günde 5 KB'tan 165 KB'a çıkıyor** (büyük olasılıkla sipariş/teklif geçmişi), sonra yavaş büyüyor. 40 makinede 330 KB; localStorage ~5 MB sınırından uzak.

## 7. Bulunan hatalar / şüpheli davranışlar (kod değiştirilmedi)

1. **Hamza penceresi yeniden açılma döngüsü** (3 günde bir, "hayır" yok): 400 günde 133 kez. Kesin, tekrarlanabilir.
2. **Tek makine + uç stoğu bitince saatlerce "uç" durumunda kalma:** Yeni botta 700 saat bir makine `uç` durumundaydı (gün ~120–210). Kasa <₺20 bin olduğundan bot uç stoğu alamamıştı (bot kuralı), yani bu botun hatası olabilir; ama oyun oyuncuyu "uç stoğu bitti" ile açıkça yönlendiriyor mu **doğrulanmadı**.
3. **Kalıpçısız proje kabulü** → 141 gün gecikme (botun çağırdığı `siparisKabul` ile; arayüzde engel var mı kontrol edilmeli).
4. **Firma kimliği ekranı:** eski kayıtta (firma adı olmayan) "Firmanın adı ne olacak?" ekranı çıkıyor; botun yazdığı kayıtta bu bekleniyor; gerçek oyuncuda önemli değil (eski kayıt göçü).
5. **"Operatör yok" ile boşta personel çelişkisi** (bkz. #4 başlık), OSB/Anadolu senaryosunda ölçüldü; teyit gerek.
6. **Test senaryosu kayıtları** `Hamza zam` penceresiyle açılıyor (gün 477'de "Stajyer sorumlusu / Hamza Usta zam istiyor"): gerçek akışta da zam ile sorumluluk penceresi aynı anda gelebilir; ikisi çakışırsa sırası belirsiz (gözlenmedi).
7. Botların tamamı iflasla bittiği halde **iflas anında kurtarma/uyarı** davranışı ölçülmedi (haciz uyarısı 3 kez çıkmış: `hacizuyari`).

## 8. Özet

Oyun orta-geç aşamalarda (sanayi → OSB → Anadolu) teknik olarak sağlam çalışıyor: hata yok, hesap hızlı, taşma yok. Asıl risk **ilk 500 gün**: gelir/gider dengesi çok dar, pazarlık gizli zorunluluk, Hamza ve zam/onay pencereleri tekrarlı, bildirim yığılıyor, ve ilk ekran kalabalık. Geç oyunda ise para anlamsızlaşıyor. Bu rapordaki dengeye dair rakamlar botlara bağlıdır; gerçek oyuncularla (özellikle iPhone'da, ilk 100 gün) doğrulanmalı.

---

## 9. Düzeltme turu 1: önce / sonra (v92)

Aynı bot altyapısı. "Önce" = bu raporun ilk hali (v91), "sonra" = düzeltmeler sonrası. Botlar da iyileştirildi (uç stoğu ve operatör alımı artık düşük nakitte de yapılıyor, "dikkatsiz/tembel" aday tercih edilmiyor): bunlar oyun değil bot hatasıydı, karşılaştırma bunu içerir. Gerçek oyuncuda doğrulanmadı.

| Ölçüm | Önce | Sonra |
|---|---|---|
| Sıfırdan 365 gün, batma (tip başına) | Yeni 2/3, Hırslı 3/3, Temkinli 0/3 (9 koşu, tohum 11/22/33) | Yeni **2/7**, Hırslı 5/7, Temkinli 3/7 (21 koşu, tohum 11–77) |
| Büyüme kararına (Sanayi aşaması) ulaşan | **0/9** (kasa hiç 150 bin olmadı, max 22–82 bin) | Yeni 5/7 (ort. gün **208**, 169–267), Hırslı 6/7 (ort. **188**, 121–278), Temkinli 3/7 (ort. **173**, 109–262) |
| İlk ayın sonunda kasa (12 bin başlangıç) | 11–25 bin | çoğu koşuda 26–42 bin (en kötü 6 bin) |
| Sanayi'den önce batan | 5/9 | Yeni 2/7, Hırslı 1/7, Temkinli 1/7 |
| Sanayi'den sonra batan | – | Hırslı 4/7, Temkinli 2/7, Yeni 0/7 |
| Pencere çıkan gün oranı (OSB senaryosu, 400 gün) | %64 | **%17–21** (3 tohum); Şube senaryosu %11–13, Anadolu %16–19 |
| Hamza penceresi (400 gün) | 133 | **2** |
| Zam penceresi (OSB, 400 gün) | 68 | 0 tek tek; ayda bir toplu ekran (örnek 3–4 kişilik liste, 390 px'te taşma yok) |
| "Operatör yok/hasta" iken boşta uygun kişi (OSB, 258 gün öğlen ölçümü) | 11 gün | **0** (gerçek kayıt gün 560'tan 7 gün de 0) |
| Kalıpçısız kalıp projesi | kabul edilebiliyordu | kabul edilemez ("Bu proje en az 2 kalıpçı gerektirir (şu an 0)…") |

Ne yapıldı: sanayi öncesi küçük işletme fiyat desteği (1 makine ×1,42 → 6 makine ×1,06), 1–2 makinede yedek operatör şartı kalktı (kadro kartı "2 gerekli" demez), babanın defterine pazarlık ipucu (pazarlık ek kazanç), Hamza 30 gün sonra bir kez daha sorar sonra susar, zamlar aylık toplu ekran (yetkili müdür bütçe içinde kendisi verir), kritik uyarı penceresi en sık 8 günde bir (iflas riski gibi önemliler hariç), geçilen denetimler pencere açmaz, kalıp projesi kalıpçı şartı.

**Hâlâ açık (bir sonraki tur adayı):**
- Sanayi sitesine geçince gider sıçrıyor (kira ×3, CAM maaşı ~9,5 bin vb.): geçişten sonra 4–10 makinede botların yarısından fazlası 60–150 gün içinde batıyor (aylık gider 45–110 bin, kredi + büyük/uzun işlerde nakit bağlanması). Gerçek oyuncu bu eşiği daha dikkatli geçebilir; ama geçiş sonrası ilk 100 gün için bir "emniyet" (kira/CAM zorunluluğunu ertelemek, ilk 3 ay indirim) düşünülmeli.
- Seed varyansı yüksek: aynı politika farklı tohumda ya 342 bin kasaya çıkıyor ya 120. günde batıyor; 7 koşu ile oranlar ±%20 oynar.
- Kasa 150 bine yalnız büyüme yatırımına dokunmayan oyuncuda ulaşıyor; botlar sürekli makine aldığı için "nakit olarak 150 bin" ölçüsünde gün hep sonradır. Sanayi aşamasına geçiş günü (yukarıdaki tablo) daha anlamlı ölçüdür.
- Pencere oranı botların ISG/kalite ihmali yüzünden şişkin olabilir; gerçek oyuncuda daha düşük beklenir.

## 10. Düzeltme turu 2: sanayi geçiş emniyeti ve yeni oyuncu fire tuzağı (v100)

Sıfırdan 365 gün, tohumlar 11-77 (7'şer koşu). "Önce" = tur 1 sonu (v99).

| Ölçüm (7 koşu) | Önce (v99) | Sonra, bot uyarıyı yok sayar | Sonra, bot uyarıya uyar |
|---|---|---|---|
| Yeni: sanayi sonrası batma | 0/5 | 2/5 | 0/5 |
| Hırslı: sanayi sonrası batma | 4/6 | 1/3 | 1/3 |
| Temkinli: sanayi sonrası batma | 2/3 | 0/5 | 0/5 |
| Toplam batma (yeni / hırslı / temkinli) | 2 / 5 / 3 | 4 / 4 / 0 | 2 / 4 / 0 |
| Ort. sanayi günü (yeni / hırslı / temkinli) | 208 / 188 / 172 | 238 / 161 / 294 | 238 / 161 / 297 |

Notlar: örnek küçük (±%20). "Uyarıya uyan bot" büyüme ekranındaki önerilen nakdin 2,5 katını bekler ve taşındıktan sonra 120 gün 3 aylık gider yedeği tutar. Hırslı botun erken batışları (1 makineyle aylarca iş çıkaramama, krediyle erken makine alma) bot davranışından geliyor, oyun düzeltmesi gerektirmedi.
Bulgu: dükkân aşamasında İSG idari cezası 4 makineli atölyeye 60.000 TL'ye kadar çıkıyordu (denetim başına). Dükkân aşamasında tavan 10.000 TL oldu.

## 11. Düzeltme turu 3: dükkân aşamasını sadeleştirme (v101)

İSG ve kalite/belge sistemleri dükkânda kapalı; Sanayi Sitesi ya da Dökümhane'ye geçince açılıyor, 90 gün denetimsiz hazırlık süresi var. Yeni oyuncu botu, sıfırdan 365 gün, 7 koşu (tohum 11-77). "Önce" = v100.

| Ölçüm | Önce (v100) | Sonra (v101) |
|---|---|---|
| Dükkânda batma (sanayiye geçemeden) | 2/7 | 2/7 (aynı iki tohum, aynı günler) |
| Büyüme kararı günü (geçenlerin ort.) | 238 (5/7 geçti) | 201 (5/7 geçti; 136-266) |
| Sanayiye geçtikten sonra ilk 90 günde batma | 0/5 | 0/5 |
| Sanayi sonrası toplam batma (365 gün içinde) | 0/5 | 0/5 (bot hazırlık notlarına uyarak OSGB/KKD/tüp alırsa; uymazsa 2/5) |

Notlar: örnek küçük. Dükkân batışı değişmedi, yani bu iki batış İSG/kalite yüzünden değil (bot kaynaklı). Büyüme günü ort. 37 gün öne geldi (tohum sayısı az, yön işareti sayılmalı). Botun İSG davranışı (hazırlık ipuçlarına uyma) bu turda eklendi; "önce" koşusunda bot İSG'yi hiç yapmıyordu.
