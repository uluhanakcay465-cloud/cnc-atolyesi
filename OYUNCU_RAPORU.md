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

## 12. Oyuncu testi 2. tur: 10 bot, 1000 gün (v105, kod değiştirilmedi)

Yöntem: 10 bot sırayla, sıfırdan, 1000 gün (batan bot orada durur), tohum 101-110, hızlı vm modu. Botlar uyarıları/defteri makul dikkate alır, yeni oyuncu botu bazen görmezden gelir. Oyun hatası (konsol/istisna) 10 botta da 0. Bu bölüm yalnız ölçüm ve öneridir; oyun kodu bu turda değişmedi.

### 12.1 Tek tablo

| Bot | Sanayi/Dökümhane | Gece | Sonuç | Kasa 100/300/500/750/1000 (bin ₺) | Değer 100→1000 (M ₺) | Sıra (300 firma) | Makine 100→1000 |
|---|---|---|---|---|---|---|---|
| Yeni, Konya | 375 | - (soru gelmedi) | 1000 gün yaşadı | 15/80/174/107/2149 | 0,8→21,2 | 297→65 | 2→14 |
| Yeni, Bursa | 249 | 256 | yaşadı | 23/33/176/115/221 | 2,3→4,7 | 232→218 | 3→11 |
| Yeni, İzmir* | 239 | 246 | yaşadı | 48/205/391/180/623 | 1,1→9,7 | 258→89 | 2→14 |
| Hırslı, Bursa | 190 | yok | **battı g451** | 34/190/266/-/- | 1,4→11,8 | 258→101 | 2→12 |
| Hırslı, İstanbul | 295 | yok | **battı g541** | 33/105/88/53/- | 0,7→3,4 | 298→202 | 2→8 |
| Hırslı, Ankara | 276 | 283 | **battı g451** | 5/111/39/-/- | 0→2,5 | 301→218 | 1→5 |
| Temkinli, Konya | 259 | 266 | **battı g841** | 19/91/405/64/58 | 0,2→4,9, sonra 0 | 301→203→301 | 1→8 |
| Temkinli, İstanbul | 207 | 214 | yaşadı | 43/139/698/946/1113 | 1,1→11,5 | 265→135 | 2→12 |
| Dökümhane yolu (Bursa) | 339 | 346 | **battı g571** | 21/60/148/90/- | 0,4→2,0 | 301→240 | 2→4 |
| Robot/seri (İstanbul) | 175 | 182 | **battı g301** | 41/38/-/-/- | 2,4→1,9 | 220→232 | 4→4 |

*İzmir ve (ilk robot koşusundaki) Kocaeli oyunda `secilebilir:false`; bot iç başlatmayla koştu, gerçek oyuncu bu şehirlerle başlayamaz. Kocaeli'li robot koşusu g151'de battı, tabloya İstanbul'lusu girdi.
Aşama günleri: Anadolu Tezgâh, OSB ve şube hiçbir botta açılmadı (gün 1000'e kadar). "Fabrika müdürü" aşaması yalnız Konya ve İzmir yeni botlarda (g905 ve g983) ve temkinli İstanbul'da (g593) geldi.

### 12.2 Batma: 5/10 (hırslı 3/3, temkinli 1/2, dökümhane 1/1, robot 1/1, yeni 0/3)

Batmaların hepsi aynı kalıp: **sanayi + gece vardiyası sonrası 175-590 gün içinde, "üst üste 2 maaş günü ödenemedi"**. Gece vardiyası kurulunca (bot soruya g+7'de "evet" der) 4-5 makineli atölyenin kadrosu 4-5 kişiden 10-12 kişiye çıkıyor.

| Bot | Batış anı gider/ay | Maaş+kira | Makine / kişi | Not |
|---|---|---|---|---|
| Hırslı Bursa | 170k | 148,7k + 21,3k | 13 / 15 | yatırım kredisi haciz uyarısı, para -9k |
| Hırslı İstanbul | 139k | 118,6k + 20,4k | 8 / 9 | para -45k, 47 geciken sipariş |
| Hırslı Ankara | 178k | 165k + 12,3k | 5 / 12 | gün 300'de borç 272k, 5 makineye 12 kişi |
| Temkinli Konya | 178k | 169k + 8,4k | 8 / 18 | çok kişi, parça başı kâr düşük (hurda 6,7k) |
| Dökümhane | 138k | 133,6k + 4,9k | 4 / 10 | İSG denetim cezaları toplam 264k, para -61k |
| Robot/seri | 155k | 139,5k + 15,7k | 4 / 10 | 4 makineye 10 kişi, kredi taksidi ödenemedi |

Kasa akışı (ledger, batan botlarda): tahsil edilen çekler + teslimler geliri; en büyük gider kalemi `yeniGun` (maaş/kira) 0,7-1,0M, ikincisi parça maliyeti 0,35-1,0M, ardından yatırım ödemeleri (hırslı Bursa 664k), İSG denetim cezaları (dökümhane 264k) ve altyapı/sanayi genişletme (hırslı Bursa 585k).

### 12.3 Pencere, uyarı, bildirim

- Günde ortalama kritik uyarı 0,03-0,12; olay (modal) 0,03-0,08; pencere açık gün oranı %6-17. Yani oyun çoğu gün sessiz. Bu iyi bir şey ama 300-700. günlerde etkileşim az, oyuncu "izliyor" hissine kayabilir.
- Okunmamış bildirim 1000. günde (veya batışta): 16-34 (yeni botlar), 18-33 (diğerleri), **robot/seri 61/100**. Limit 100'e hiçbir botta ulaşmadı ama robot/seri botunda 300 günde 61 birikti. Uyarı olmayan bildirimler de "okunmamış" sayılıyor mu belirsiz (okunmamış = uyarı sayısına eşit çıktı: hepsi uyarı).
- Olay türleri 1000 günde: proje 18-20, toplu zam 17-21, "eksi" (kasa eksiye düştü) 7-23 (hırslı İstanbul 23), servis 3-7, denetim sonucu 1-3, haciz 1.

### 12.4 Atölye sağlığı

| Bot | Çalışan makine % | Boş makine % | Boşta operatör (ort.) | "Operatör yok" % | Talaş taşma günü | Talaş ziyanı | Çelişki |
|---|---|---|---|---|---|---|---|
| Yeni Konya | 75 | 16 | %17 | 0,8 | 399 | 241k | 3 |
| Yeni Bursa | 53 | 39 | %38 | 0,5 | 449 | 306k | 2 |
| Yeni İzmir | 58 | 34 | %34 | 0,2 | 370 | 179k | 0 |
| Hırslı Bursa | 74 | 16 | %9 | 1,2 | 100 | 40k | 0 |
| Hırslı İstanbul | 57 | 24 | %10 | 2,3 | 292 | 327k | 0 |
| Hırslı Ankara | 52 | 36 | %25 | 1,4 | 30 | 5k | 0 |
| Temkinli Konya | 47 | 45 | %36 | 0,3 | 185 | 45k | 0 |
| Temkinli İstanbul | 61 | 31 | %29 | 0,2 | 249 | 108k | 0 |
| Dökümhane | 56 | 29 | %26 | 1,8 | 284 | 319k | 0 |
| Robot/seri | 48 | 37 | %39 | 2,2 | 118 | 142k | 0 |

Makine doluluğu ortalama %47-75; "boş" makine yüzdesi %16-45. Boşta personel (yeni botlarda %17-38) gece vardiyası sonrası belirgin: kadro büyüyor, makine sayısı büyümüyor. Talaş taşması her botta 30-449 gün sürdü; ziyan 5k-327k (yeni Bursa 306k). Hırslı Bursa'da talaş kutusu doluluğu %112 görüldü.

### 12.5 Kolay ve sıkıcı dönemler

- **Çok kolay:** yeni Konya g905 fabrika müdürü sonrası kasa 2,1M, şirket değeri 21M (g1000), temkinli İstanbul g750-1000 kasa 0,9-1,1M durup duruyor. Para birikiyor ama harcanacak yeni hedef az (ISO, ilk 50, AR-GE "tezgâhını tasarla" 1000 günde hâlâ kilitli).
- **Sıkıcı/durağan:** yeni Bursa g300-500 4 makine, sıra 223→226 (200 gün değişmedi); gece vardiyası sonrası yeni Bursa ve temkinli botlar 4-6 makinede 150-400 gün takıldı. Bu dönemde pencere ve olay neredeyse yok.
- **Bunalma:** yeni/hırslı botlarda sanayiye geçişten sonraki ilk 150 günde kasa 40-110k ile gider 130-180k arasında; "eksi" olayı 7-23 kez.

### 12.6 Performans (headless vm, hızlı mod)

- Günlük hesaplama ortalaması: ilk 50 günde 3-12 ms/gün, 1000. günlere yakın en kötü **37 ms/gün** (yeni Konya, 14 makine/16 kişi); diğerleri 4-25 ms/gün. Telefonda 3-5 kat yavaş varsayılsa ≈ 0,1-0,2 sn/gün, sorun değil.
- Kayıt boyutu (JSON): 138 KB (g150) → 190-223 KB (g1000). Artış doğrusala yakın, yavaş; localStorage sınırı (5 MB) için güvenli. Bildirim ve defter sınırları işe yarıyor.

### 12.7 Önceki rapora göre

Düzelenler:
- Yeni oyuncu botu 3/3 1000 gün yaşadı (tur 1-3'te dükkân aşamasında batma 2/7 idi). İSG/kalite dükkânda kapalı olduğu için ilk 250 günde baskı yok.
- Sanayiye geçişten sonraki ilk 90 günde batma yok (burada 10 botta 0).
- Hata sayısı 0, konsol temiz, gece sihirbazı 6 botta sorunsuz kuruldu, "Operatör yok" %0,2-2,3 (eski turda %5+ seviyeleri görülüyordu).
- Fire kaynaklı batma görülmedi; İSG ilk denetimde ceza yerine süre işe yaradı (denetim sonuç olayı 1-3).

Kötüleşenler / yeni:
- **Gece vardiyası sihirbazı sonrası gider patlaması:** 4-5 makineli atölye 10-12 kişiyle gece kuruluyor, gider 3-6 katına çıkıyor, ek kazanç tahmini gerçekleşmiyor (makine sayısı sabit, doluluk %47-61).
- Sanayi sonrası batma hırslı botta 3/3 (tur 2: 1/3), ama uzun horizon (451-541 gün) ve gece vardiyası yeni etken.
- Talaş taşması tüm botlarda var (önceki raporda ayrı sorun değildi).

### 12.8 Kalan en önemli 10 şikayet (önem sırasıyla)

1. **Gece vardiyası gider şoku.** Gece vardiyası kuruluşu gideri 3-6 katına çıkarıyor (22k→130-170k/ay). Öneri: sihirbaz özetinde "kasanın kaç ayı gideri karşılar" ve "gerçek gelir/gider" göstersin; runway < 3 ay ise kurma düğmesi uyarı vermesin değil engelleyip nedenini söylesin; ek kazanç tahmini yerine makine doluluğuna bağlı sınır.
2. **Sanayi sonrası borç tuzağı.** Hırslı/temkinli botlar 190-290k borçla batıyor (haciz uyarısı → batış 2 maaş günü içinde). Öneri: kredi taksiti ödenemeyince önce makine/krediyi yeniden yapılandırma teklifi, maaş gününe 7 gün kala "kasa yetmeyecek" uyarısı.
3. **Büyüme duraksıyor.** Gece vardiyası sonrası makine sayısı 4-5'te 150-400 gün takılıyor (kâr tüm gece kadrosuna gidiyor). Öneri: gece kadrosu makine sayısına göre kademeli (yalnız dolu makineler), boşta personel için "ödünç ver / izin" seçeneği.
4. **Boşta personel ve boş makine.** Doluluk %47-61, boşta operatör %17-39. Öneri: Ofis'te "bu ay boşta ödenen maaş" kartı ve "fazla personeli azalt" tek dokunuş.
5. **Talaş taşması her botta.** 30-449 gün, ziyan 5k-327k. Öneri: kutu %80'de kritik uyarı, otomatik boşaltma sözleşmesi, taşma varsa defterde tek satır özet.
6. **"Kasa eksiye düştü" olayı çok sık** (hırslı İstanbul 23 kez). Öneri: günlük özet tek olay, 3. günden sonra susturma.
7. **Ortada sessizlik / hedefsizlik.** Pencere açık gün %6-17; 300-700. günlerde anlatı yok. Öneri: her ~60 günde bir "dönemsel hedef" olayı (yeni müşteri, ihale, sertifika önerisi).
8. **Para birikip harcanmıyor.** Yeni Konya g1000 kasa 2,1M, temkinli İstanbul 1,1M. Öneri: Anadolu Tezgâh, OSB, şube erişimi gerçekten ulaşılabilir ve görünür olsun (1000 günde hiçbiri açılmadı).
9. **Bildirim birikmesi** (robot/seri 61/100 okunmamış). Öneri: aynı türden uyarıları grupla, sınır 100'den önce "tümünü okundu say" düğmesi.
10. **İSG denetim cezaları dökümhane yolunda ağır** (264k toplam). Öneri: denetim öncesi bir hafta ön uyarı, ceza tavanı ciroya bağlı olsun.

### 12.9 Bulunan hatalar / şüpheli davranışlar (ayrı liste)

- **Seçilemez şehirler iç başlatmayla koşulabiliyor** (İzmir, Kocaeli); oyun arayüzünden değil, bot kaynaklı. Hata sayılmaz ama ürün kararı olarak not.
- Temkinli Konya: batmadan önce g750'de değer 0 / sıra 301 görünüyor (eksi net değer) ama oyun g841'e kadar devam ediyor. Net değer ≤0 olunca uyarı/erken sonlandırma yok.
- Yeni Bursa: g481 civarı talaş taşması (taşma 233 gün, ziyan 212k), `bosPers` 5/10, okunmamış bildirim 49-67: sorumlu bunları fark etmiyor/uyarmıyor.
- Yeni Konya: 3 "çelişik" kayıt (aynı kişi/vardiya çelişkisi), kök neden araştırılmadı.
- Robot/seri botunda "Yatırım kredisi taksiti ödenemedi" uyarısı aynı gün 3 kez üst üste (tekrarlayan bildirim, gruplanmalı).
- `opyok` örnekleri (operatör atanmamış makine) hırslı İstanbul ve yeni Konya'da 4-10 gözlendi; gece açıkken atama gecikmesi olabilir.

### 12.10 Sınırlar

Botlar gerçek oyuncu değil: gece sorusuna yeni %45, temkinli %60, hırslı %85 "evet" veriyor; gerçek oyuncu hayır diyebilir ve batmama oranı yükselir. Her profilden 1-3 koşu var, istatistiksel güç yok. Süre telefon değil masaüstü vm ölçümü. Telefonda (iPhone/Safari) test edilmedi.

## 13. Düzeltme turu 4: gece vardiyası şartları, orta oyun temposu, talaş (v107)

Aynı 10 bot, aynı tohumlar (101-110), 1000 gün. "Eski" = bölüm 12 (v105); "Yeni" = bu tur. Bot ayarı: gece sorusuna "evet" olasılığı bu sefer düşürüldü ve bazı botlar "hayır" der (yeni Konya %30, yeni Bursa %50, temkinli Konya %25; diğerleri eskisi gibi). Botun fabrika müdürü/şube/OSB kapıları eski oyun eşiklerine göre ayarlıydı (müdür için kasa 800k ve yeni botta 14 makine, şube için 6,5M, OSB için 28M); yeni eşiklere göre indirildi (müdür 300k ve 6 makine, şube 3,5M ve 8 makine, OSB 14M). Bu, sonucu botun hesabıyla da etkiler; aşağıdaki müdür/şube günleri bu yüzden "ortalama oyuncu ilk imkânda alır" varsayımıdır.

### 13.1 Ne değişti

1. **Gece vardiyası sadece şartlar varsa:** en az 8 makine, son 30 günde makine doluluğu %80+, bekleyen iş kuyruğu var, kasada 3 aylık ek gece gideri. Şart yoksa soru çıkmaz; Ofis'te düğme pasif ve "Şu an erken: ... gerekli" yazar. Kurulum penceresi gece kaç makinenin dolu çalışacağını bekleyen işe göre hesaplar ("bekleyen iş 2: gece ort. 3,5 makine, günde ~28 makine-saat"), net (kazanç − ek maaş) negatifse kırmızı uyarı verir. 12 makineden küçük tesiste ayrı gece sorumlusu aranmaz; en kıdemli gece operatörü vardiya amiri olur (maaşı +%10, sorumlu gece zammı almaz). Gece açıkken günlük takip yapılır; son 30 gün net zararda ise "Gece vardiyasını kapatalım mı?" penceresi çıkar (30 günde bir).
2. **Orta oyun:** fabrika müdürü 8 yerine 5 makineyle açılır; şube kasa şartı 5M → 2,5M; OSB kasa 25M → 12M, makine 20 → 14, arsa 6M → 3M, bina 12M → 7M; Anadolu Tezgâh sıralama şartı ilk 50 → ilk 100. Yeni `js/donem.js`: sanayi/dökümhane aşamasında 22-34 günde bir sektör haberi (3-5 ek teklif), rakip hamlesi (haber), fuar daveti (tek karar penceresi, ücret 15k + makine başına 3k, 5-7 teklif; 120 gün aralıklı), 60 günde 8+ basamak yükselişte sıralama ödülü. Pencere yükü tek yeni modal tipiyle sınırlı.
3. **Talaş:** sanayi/dökümhaneye geçince hurdacı anlaşması otomatik açılır ve büyük konteyner (₺6.000) otomatik sipariş edilir (kasa en az ₺12.000 olunca; eski kayıtlarda da bir kez çalışır). Müdür yoksa stajyer, yedek operatör, o da yoksa çalışan bir operatör kovayı %70'te boşaltır.

### 13.2 Önceki tura göre (10 bot, 1000 gün)

| Bot | Eski sonuç | Yeni sonuç | Eski değer → yeni (M ₺) | Eski sıra → yeni | Sanayi sonrası talaş taşma günü (eski → yeni) | Çalışan makine % (eski → yeni) | Fabrika müdürü günü (yeni) |
|---|---|---|---|---|---|---|---|
| Yeni Konya | yaşadı | yaşadı | 21,2 → 21,0 | 65 → 80 | 265 → 0 | 75 → 74 | 648 |
| Yeni Bursa | yaşadı | yaşadı | 4,7 → 39,5 | 218 → 34 | 361 → 0 | 53 → 77 | 408 |
| Yeni İzmir* | yaşadı | yaşadı | 9,7 → 34,9 | 89 → 28 | 346 → 0 | 58 → 78 | 525 |
| Hırslı Bursa | battı g451 | battı g361 | 11,8 → 5,1 | 101 → 173 | 84 → 0 | 74 → 73 | 264 |
| Hırslı İstanbul | battı g541 | **yaşadı** (2 şube g797) | 3,4 → 41,6 | 202 → 41 | 158 → 0 | 57 → 77 | 508 |
| Hırslı Ankara | battı g451 | battı g481 | 2,5 → 3,1 | 218 → 211 | 13 → 0 | 52 → 44 | yok |
| Temkinli Konya | battı g841 | **yaşadı** | 0 → 27,5 | 301 → 106 | 176 → 0 | 47 → 77 | 523 |
| Temkinli İstanbul | yaşadı | yaşadı | 11,5 → 8,6 | 135 → 167 | 207 → 0 | 61 → 68 | 366 |
| Dökümhane | battı g571 | **yaşadı** | 2,0 → 10,2 | 240 → 162 | 131 → 0 | 56 → 75 | 964 |
| Robot/seri | battı g301 | battı g391 | 1,9 → 3,9 | 232 → 182 | 56 → 0 | 48 → 59 | yok |

*İzmir oyunda seçilemez şehir; bot iç başlatmayla koştu (bölüm 12'deki not geçerli).

| Genel ölçü (10 bot) | Eski (v105) | Yeni (v107) |
|---|---|---|
| Batma | 5/10 | **3/10** (hepsi hırslı/robot bot, kredi borçlu: g361, g391, g481) |
| 1000 günü tamamlayan botlarda ort. değer | 12,2M (5 bot) | 26,9M (7 bot) |
| Gece vardiyası kuran bot | 6/10 (sanayiden ~7 gün sonra) | 0/10 (şartlar hiçbir botta sağlanmadı) |
| Sanayi sonrası talaş taşma günü (toplam) | 1.787 gün | **0** |
| Sanayi öncesi (dükkân) talaş taşması | 7-148 gün | aynı (değişmedi) |
| Fabrika müdürü alan bot | 3/10 (g593-983) | 8/10 (ortalama ≈ g520; en erken g264, en geç g964) |
| Şube açan bot | 0/10 | 1/10 (hırslı İstanbul g797; 2 şube) |
| OSB / Anadolu Tezgâh | 0/10 | 0/10 |
| Pencere açık gün oranı | %6-17 | %8-16 (yük artmadı) |
| Okunmamış bildirim (1000. gün veya batış) | 16-61 | 9-37 |
| Günlük hesaplama süresi (14-28 makine, LEDGER'siz ölçüm) | - | 15 ms/gün (14 makine), en çok 30 ms/gün (28 makine); kayıt 190-285 KB |

Not: bölüm 12'deki performans sayıları (37-130 ms/gün) paraEkle izleme modu (LEDGER) açıkken ölçüldüğü için şişkindi; izlemesiz ölçümde 14 makinede ~15 ms/gün.

### 13.3 Değerlendirme

- **Gece vardiyası artık batırmıyor** ama hiçbir botta açılmadı: botların ortalama gündüz doluluğu %59-78 (eşik %80). Bu hedeflenen davranış, ama gece vardiyası oyunda neredeyse hiç görülmeyebilir. İsterseniz eşik %75'e çekilebilir; kurulum tek test ile doğrulandı (9 makine, doluluk %87, bekleyen iş var: soru çıkar, net hesabı görünür).
- **Hedefler:** sanayi ~200 (botlar 175-375, ortanca ~250) değişmedi. Fabrika müdürü ~350 hedefi: 8 botta alındı, ortanca ≈ g510 (hedeften geç; makine sayısı 300. günde hâlâ 4-5). Şube/OSB ~500-700 ve Anadolu Tezgâh ~800-1000 yakalanmadı: yalnız bir bot şube açtı (g797). Nedeni eşiklerden çok **makine büyümesi**: botlar 300-500. günlerde 4 → 9 makine. Sanayi aşamasındaki talep/kâr büyümesi bu turda değiştirilmedi.
- **Kalan batmalar** gece vardiyasından değil: üçü de kredi kullanan hırslı bot (borç 90-290k, kasa eksi, haciz uyarısı sonrası 2 maaş günü ödenemiyor).
- **Dükkân aşamasında talaş taşması** sürüyor (yeni Konya 132 gün, Bursa 85, dökümhane yolu 148 gün). Bu turda yalnız sanayi sonrası istendi; dükkân için ayrı iş.
- **Doğrulama:** vm planı (küçük/büyük tesis, amir maaşı +%10 → 8.250/6.000, 30 günlük zarar sonrası kapatma önerisi), 390 ve 360 px ekranda erken mesajı, kurulum özeti, fuar daveti ve kapatma önerisi pencereleri (taşma 0, konsol temiz); telefonda denenmedi.

## 14. Düzeltme turu 5: makine büyümesi, geri ödeme süresi, kredi güvenliği (v108)

Aynı 10 bot, aynı tohumlar, 1000 gün. "Eski" = bölüm 13 (v107); "Yeni" = bu tur. Bot da güncellendi: makine alma aralığı hırslıda 10, diğerlerinde 15 gün; makine, geri ödeme ≤ 8 ay ve kasa rezervi korunuyorsa yatırım kredisiyle de alınır (yeni botta yalnız sanayiden sonra); "yeni makine alalım" önerisini %75 kabul eder; yapılandırma teklifini %85 kabul eder; gece vardiyası eşiği %75.

### 14.1 Ne değişti

1. **Gece vardiyası doluluk eşiği %75.**
2. **Makine büyümesi.** Ölçüm: tek bir 3 eksen (Formosa, ₺48.000) için hesaplanan geri ödeme ~2-3 ay çıktı (mevcut ortalama makine geliri x kâr payı %54 x yeni makine %75 etkisi − operatör maaşı − bakım; ilk operatör maaşı yatırıma eklendi). Hedef 4-6 aydı; yani makine fiyatı değil başka bir şey büyümeyi kısıyordu ve fiyat/kâr dengesine dokunulmadı. Asıl tavanlar: dükkânda en fazla 4 makine yeri (→ 6 yapıldı) ve büyüme kararı için ₺150.000 kasa şartı (→ ₺120.000). Ayrıca:
   - Mağaza'da her makinede "Tahmini geri ödeme: ~X ay (iş kuyruğuna göre) · ikinci el ~Y ay" satırı (`js/yatirim.js`, `geriOdemeBilgi`).
   - İş kuyruğunda 2+ bekleyen iş ve makine doluluğu %80+ ise (30 günde bir, müdür yoksa "Babanın defteri") "Yeni makine alalım" penceresi: kasadan veya yatırım kredisiyle (aylık taksit yazar). Geri ödeme 8 aydan uzunsa öneri çıkmaz.
3. **Kredi güvenliği.** Toplam aylık taksit, taksit öncesi aylık net kârın (son 90 günlük gelir x %54 − maaş/kira) %50'sini geçemez; geçen tutarda kredi alınamaz ve nedeni söylenir. Kredi kartında "aylık net kâr", "taksit / aylık kâr %X · risk" (yeşil <%30, sarı %30-50, kırmızı >%50 çekilemez) gösterilir. Taksit ödenemeyince (ilk kaçırmada) banka "vadeyi uzat" teklif eder: kalan borç ×1,5 vadeye yayılır, faiz ×1,15 olur, taksit düşer; kredi başına en çok 2 kez; haciz uyarısında ve açık kredi listesinde de düğme var. Haciz son çare olarak duruyor.

### 14.2 Önceki tura göre (10 bot, 1000 gün)

| Bot | Eski sonuç | Yeni sonuç | Makine 300/600/1000 (eski) | Makine 300/600/1000 (yeni) | Değer M ₺ (eski → yeni) | Sanayi günü (eski → yeni) | Müdür günü (yeni) |
|---|---|---|---|---|---|---|---|
| Yeni Konya | yaşadı | yaşadı | 4/9/14 | 6/13/14 | 21,0 → 36,1 | 380 → 300 | 420 |
| Yeni Bursa | yaşadı | yaşadı | 4/11/14 | 8/14/14 | 39,5 → 45,0 | 250 → 240 | 290 |
| Yeni İzmir* | yaşadı | yaşadı | 4/11/14 | 6/14/14 | 34,9 → 40,6 | 240 → 210 | 270 |
| Hırslı Bursa | battı g351 | battı g531 | 7/9/9 | 6/12/12 | 5,1 → 11,2 | 190 → 270 | 350 |
| Hırslı İstanbul | yaşadı | yaşadı | 4/13/28 | 9/19/27 | 41,6 → 36,9 | 300 → 170 | 210 |
| Hırslı Ankara | battı g471 | battı g561 | 4/8/8 | 6/11/11 | 3,1 → 4,7 | 280 → 330 | 410 |
| Temkinli Konya | yaşadı | yaşadı | 4/10/18 | 6/12/27 | 27,5 → 25,5 | 260 → 150 | 440 |
| Temkinli İstanbul | yaşadı | yaşadı | 4/8/12 | 3/5/8 | 8,6 → 1,7 | 210 → 150 | 630 |
| Dökümhane | yaşadı | yaşadı | 4/4/5 | 5/6/6 | 10,2 → 3,1 | 340 → 280 | 390 |
| Robot/seri | battı g381 | battı g471 | 5/9/9 | 6/9/9 | 3,9 → 6,0 | 180 → 290 | 380 |

*İzmir oyunda seçilemez şehir (iç başlatmayla koştu).

| Genel ölçü | Eski (v107) | Yeni (v108) | Hedef |
|---|---|---|---|
| Ortalama makine, 300. gün | 4,4 | **6,1** (3-9) | 8-10 |
| Ortalama makine, 600. gün | 9,2 | **11,5** (5-19) | 15-20 |
| Batma | 3/10 | 3/10 (hepsi hırslı/robot; batış günleri 351/381/471 → 471/531/561) | azalsın |
| 1000 günü bitirenlerde ort. değer | 26,2M | 27,0M | - |
| Fabrika müdürü günü (ortanca) | ~510 | **~385** | ~350 |
| Şube açan bot | 1/10 | 2/10 (g630, g870) | g500-700 |
| Pencere açık gün oranı | %8-16 | %9-18 | ≤%20 |
| Makine önerisi penceresi görülen bot | - | 5/10 (kabul %75) | - |
| Yapılandırma teklifi kabul (3 bot, toplam) | - | 19 kez | - |

### 14.3 Değerlendirme (dürüst)

- **Makine hedefi tutmadı:** 300. günde ortalama 6 (hedef 8-10), 600. günde 11-12 (hedef 15-20). İki bot (hırslı İstanbul 9/19, yeni Bursa 8/14) hedefe yaklaştı; temkinli İstanbul ve dökümhane botu geride (3-6). Gerçek tavan sanayi geçişi: ilk büyük sıçrama (4→8-12 yer) sanayiden sonra oluyor ve botlar sanayiye 150-330. günde geçiyor. Dükkân 6 yere çıkınca öncesi iyileşti, sonrası bot ve kasa tarafından sınırlı.
- **Batma azalmadı** (3/10) ama 80-180 gün ertelendi; üçü de kredi borçlu hırslı/robot bot. Güvenlik kuralı yeni krediyi kâra göre kısıyor ama kârı hesaplayan formül (gelir×%54 − maaş) fire, kalite cezası ve hızlı büyümedeki gecikmiş çekleri hesaba katmıyor; bu yüzden kural gevşek kalıyor. Batışlar kredi taksidinden değil, "maaş gününde kasa yok" ile oluyor. Daha sıkı olması için kâr payı %45'e çekilebilir ya da maaş gününe kadar vadesi gelen çekler hesaba katılabilir.
- **Dalgalanma:** temkinli İstanbul (8,6M → 1,7M) ve dökümhane (10,2M → 3,1M) kötüleşti; bot rastgelelik akışı değiştiği için aynı tohum aynı oyunu vermiyor, tek koşuda küçük örnek.
- **Doğrulama:** vm testleri (geri ödeme 2-8 ay, taksit sınırı, yapılandırma 23→35 vade / taksit düşer, haciz uyarısında düğme), 390 ve 360 px ekranda mağaza satırı, kredi kartı, makine önerisi ve yapılandırma pencereleri (taşma 0, konsol temiz); telefonda denenmedi.

## 15. Düzeltme turu 6: kredi kuralı sıkılaştı, maaş günü nakit emniyeti (v109)

Aynı 10 bot, aynı tohumlar, 1000 gün. "Eski" = bölüm 14 (v108); "Yeni" = bu tur. Bot, maaş günü uyarısı penceresine rastgele cevap verir (%60 çek kırdır, %20 kısa vadeli kredi, %20 peşin ağırlığı).

### 15.1 Ne değişti
1. **Kredi:** kâr payı %54 → %45. Ayrıca kredi alınırken "kasa + maaş gününe kadar vadesi gelecek çekler (+ işletme kredisinde çekilen nakit) ≥ maaş + kira + mevcut taksitler + yeni taksit" şartı aranır; sağlanmıyorsa kredi verilmez ve nedeni yazılır.
2. **Maaş günü emniyeti:**
   - Maaşa 10 gün kala kasa + vadesi gelecek çekler maaş + kira + taksiti karşılamıyorsa tek pencere: "Çek kırdır" (açık kapanana kadar en kısa vadeli çekler), "Kısa vadeli kredi (6 ay)", "Peşin iş ağırlığını artır" (30 gün).
   - Ayarlar > "Otomatik nakit koruma" (varsayılan açık): maaşa 3 gün kala hâlâ eksik varsa en kısa vadeli çekleri kendiliğinden kırdırır; fabrika müdürü varsa onun adına kayda yazılır, yoksa uyarı bildirimi olur.
   - Bekleyen çek toplamı aylık giderin 3 katını geçince (ya da "peşin ağırlığı" seçilince) sorumlu/müdür çekli işi yalnız vade ≤ 30 gün ve kâr kuralı +10 puan ise kabul eder; peşin işler değişmeden kabul edilir.

### 15.2 Önceki tura göre (10 bot, 1000 gün)

| Bot | Eski sonuç | Yeni sonuç | Makine 300/600/1000 (eski → yeni) | Değer M ₺ (eski → yeni) | Maaş uyarısı pencereleri (cevap) |
|---|---|---|---|---|---|
| Yeni Konya | yaşadı | yaşadı | 6/13/14 → 6/12/14 | 36,1 → 24,1 | - |
| Yeni Bursa | yaşadı | yaşadı | 8/14/14 → 10/14/14 | 45,0 → 34,6 | - |
| Yeni İzmir* | yaşadı | yaşadı | 6/14/14 → 6/13/14 | 40,6 → 34,4 | - |
| Hırslı Bursa | battı g531 | **yaşadı** | 6/12/12 → 8/19/27 | 11,2 → 31,4 | 1 (peşin) |
| Hırslı İstanbul | yaşadı | yaşadı | 9/19/27 → 9/20/20 | 36,9 → 40,1 | 2 (kredi, çek) |
| Hırslı Ankara | battı g561 | battı g531 | 6/11/11 → 6/9/9 | 4,7 → 3,1 | 4 (peşin, kredi, peşin, çek) |
| Temkinli Konya | yaşadı | yaşadı | 6/12/27 → 6/12/23 | 25,5 → 25,5 | - |
| Temkinli İstanbul | yaşadı | yaşadı | 3/5/8 → 3/5/14 | 1,7 → 13,1 | 1 (çek) |
| Dökümhane | yaşadı | yaşadı | 5/6/6 → 5/6/6 | 3,1 → 1,4 | - |
| Robot/seri | battı g471 | **yaşadı** | 6/9/9 → 7/19/27 | 6,0 → 35,4 | 1 (çek) |

*İzmir oyunda seçilemez şehir.

| Genel ölçü | Eski (v108) | Yeni (v109) |
|---|---|---|
| Batma | 3/10 | **1/10** (hırslı Ankara, g531) |
| Ortalama makine 300. / 600. gün | 6,1 / 11,5 | **6,6 / 12,9** (hedef 8-10 / 15-20) |
| "Kasa eksiye düştü" olayları (batan/zorlanan botlar) | 5 / 10 / 33 / 34 | 1 / 2 / 19 / 0 |
| Fabrika müdürü günü (ortanca, 9 bot) | ~385 | ~320 |
| Şube açan bot | 2/10 | 3/10 (g720-900) |
| Pencere açık gün oranı | %9-18 | %8-13 |

### 15.3 Değerlendirme (dürüst)
- **Batma 3 → 1.** Düzelen iki bot (hırslı Bursa, robot/seri) maaş uyarısı penceresiyle ya da otomatik çek kırdırmayla maaş günü krizini atlattı; ama "yeni" sonuçlar tek koşu ve bot rastgeleliği değiştiği için tek tek botlar arasındaki farklar (örn. yeni Konya 36 → 24M, dökümhane 3,1 → 1,4M) gürültüdür. Sıkılaşan kredi kuralının bedeli de yeni botlarda biraz daha yavaş büyüme olabilir; net etkisi bu örnekle ayrıştırılamıyor.
- **Makine hedefleri hâlâ tutmadı** (300. gün 6-7; 600. gün 13). İyileşme küçük; sanayi geçişi ve kasa tarafı belirleyici.
- **Hırslı Ankara** hâlâ batıyor: 4 maaş uyarısı penceresi gördü, kredi + peşin + çek denendi, ama 19 kez "kasa eksiye düştü" olayı yaşadı ve çözüm yetmedi. Kök neden bu botun düşük doluluk (%44) ve kâr eksikliği; emniyet bunu geciktirir ama çözmez.
- **Doğrulama:** vm testi (10 gün kala pencere, 3 gün kala otomatik kırdırma, kapalıyken kırdırmama, çek ağırlığı filtresi, kredi nakit şartı), 390 ve 360 px'te pencere (taşma 0, konsol temiz), Ayarlar kartı. Ayarlar sayfasında 1 taşan öğe ölçüldü; yedek/kayıt metin alanı (2464 px), bu turdan önce de var, düzeltilmedi. Telefonda denenmedi.
