# CNC Atölyesi — Devam Notları

Telefon tarayıcısı için CNC atölye iş simülasyonu. Saf HTML/CSS/JS, framework ve build yok; `index.html` çift tıkla açılır.
Her şey Türkçe (arayüz, yorum, değişken adları). Emoji yok, satır içi SVG var. 390px dikey telefon düzeni.

## Çalışma kuralları
- Her özellik turundan sonra test (390 ve 360 px taşma kontrolü), sonra GitHub'a commit + push (`main`).
- Commit mesajı sonuna: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Kullanıcının e-postası özeldir; dış servislere gönderme. Sır içeren dosya commit etme.
- Yeni içerik veri olarak `js/data.js`'e eklenir (veri odaklı). Kayıt localStorage'a otomatik; yeni durum alanlarına `bosDurum()` içinde varsayılan ver, gerekirse `yukle()` içinde birleştir.

## Dosyalar (yükleme sırası)
`data.js` → `state.js` → `game.js` → `sorumlu.js` → `proje.js` → `buyume.js` → `dokum.js` → `ofis.js` → `yonetim.js` → `kalite.js` → `test.js` → `ads.js` → `art.js` → `ui.js`
- `game.js`: zaman, üretim, sipariş, para, personel, yeniGun. `sorumlu.js`: vardiya sorumlusu, CAM programcısı. `proje.js`: büyük kalıp projeleri. `buyume.js`: sanayi sitesi (Yol 1). `dokum.js`: dökümhane (Yol 2).
- `ofis.js`: ofis bölümü ve 7 departman (aşağıda) + ofis arayüz parçaları. `ui.js`: sayfalar, `EYLEMLER` (data-act işleyicileri). `art.js`: SVG çizimler.

## Ofis sistemi (özet)
- Büyüme kararından sonra Ofis sekmesinde "Ofis bölümü kur" (₺90.000, aylık kira +₺2.500). Departmanlar tek tek açılır, içine uzman işe alınır (Personel > Ofis).
- Departmanlar: Satın alma, Satış, Muhasebe (1. parça); AR-GE (en çok 3 uzman), Proje tasarım, Dış ticaret, İK (2. parça).
- Tüm sayısal etkiler `data.js`'te: `OFIS_DEPARTMANLARI`, `OFIS_ETKI`, `ARGE_ARASTIRMALAR`, `SERTIFIKALAR`, `DIS_ULKELER`, `TEDARIKCILER`, `SEKTOR_AGLARI`, `DIS_HIZMET`, `DAGINIK`, `SATIS_OLCEK`.
- Dış hizmet (ofis gerekmez): mali müşavir, serbest satış temsilcisi; ilgili departman uzmanı gelince biter (`S.dis`).
- Toplu alım + depo (malzeme stoğu `S.ofis.mstok`), tedarikçi seçimi, otomatik uç stoğu.
- Karşılıksız çek riski (tüm oyuncular için; muhasebe azaltır ve uyarır), müşteri riski isimden deterministik.
- Tahmini fayda: her kapalı departmanda "tahmini aylık fayda / maliyet" (`ofisFaydaTahmin`, `S.say` aylık sayaçlarından). Fayda maliyeti çıkarmıyorsa "erken olabilir" uyarısı.
- Dağınıklık: 12+ makinede ilgili departman yoksa ceza. Satış yok → teklifler kaçar; Satın alma yok → malzeme israfı; Muhasebe yok → planlama gecikmesi (`daginiklik()`, `DAGINIK`). Dış hizmet cezanın yarısını bırakır.
- Satışın ek teklif sayısı işletme büyüklüğüyle ölçeklenir (`satisOlcek`, 4 makine ~×0.5, 20 makine ×2.5).
- Dış ticaret: euro ihracat siparişleri (`o.ihr`, `o.kur0`), teslim günkü kur (`S.kur`), nakliye süresi sonra çek olarak (`o.nakliye`), gecikme cezası yüksek.
- Muhasebe uzmanı: nakit akış (60 gün) ve ay sonu raporu; müşavir bunları vermez.

- `yonetim.js`: vardiya sorumluları (2 kişi, haftalık rotasyon, devir notu, prim), kalıphane ve dökümhane sorumlusu, tür bazlı kapasite (5 eksen kuyruğu), sorumlunun personel kararları (yetki/bütçe/onay), kadro kuralı (makine+1 / açık vardiya), yedek operatör, yerine adam koyma. `kalite.js`: belgeler, hazırlık, denetim, kalite kadrosu.

## Yönetim sistemi (özet)
- Kadro: `S.sorumlu` + `S.sorumlu2` (gece açıkken), her sorumlunun kendi `kurallar`ı (`K()`). `S.vard`: rotasyon (`haftaBasi` Pazartesi), sayaçlar. Kalıphane sorumlusu (≥2 kalıpçı): proje gecikme uyarısı, tesviye/deneme aşaması. Dökümhane sorumlusu = yükseltilen döküm ustası.
- Kapasite: makine türü (3 / 3+2 / 5 eksen) başına 5 günlük kuyruk sınırı (`TUR_KUYRUK_GUN`); sorumlu dolu türden sipariş almaz, teklifte not düşer; Siparişler üstünde tür doluluk kartı.
- Personel kararları: `personelKararlari()` günde en çok 1 karar; yetki kapalıysa sadece öneri, sınır/bütçe aşımında patron onayı (`personelonay` olayı). İşten çıkarma sadece oyuncu (`fazlaPersonelOnerisi`).
- Kadro kuralı: açık vardiya başına makine+1 kişi. Yedek operatör vardiyayı %3-5 hızlandırır; `yerineAdam` 5 kademeli (yedek, boştaki, öteki vardiyadan mesaiyle, kalıpçı/tecrübeli, sorumlu). Test anahtarı `YONETIM_YERINE`.

## Kalite ve belgeler (özet)
- Veri: `BELGELER` (ISO 9001, IATF 16949, AS9100, Savunma; savunma için ISO+AS9100 şart) ve `KALITE_*` sabitleri `data.js` sonunda. Durum `S.kalite`.
- Hazırlık puanı = şartların ağırlıklı toplamı (el kitabı, ölçüm, izlenebilirlik, eğitim, iş güvenliği, düzen, hurda; savunmada arşiv/kamera/soruşturma) + kadro/danışmanlık/AR-GE bonusu. Başvuru, denetim 7-14 gün sonra saat 15'te değerlendirilir; denetçi atölyede görünür, üretim x0.9. 80 ve üstü geçti, 60-79 küçük uygunsuzluk (30 gün düzeltme, şartlar %90 olunca belge otomatik), 60 altı kaldı (90 gün bekleme). Gözetim yılda bir (yarısı habersiz): 65+ geçer, 45-65 uyarı, 45 altı askıya alma; askıda iken o kategorinin teklifi gelmez. Müşteri denetimi: ilk 60.000 TL üstü otomotiv/savunma/medikal siparişte anında.
- Kadro: kalite sorumlusu (Ofis gerekmez), mühendis (4+ makine), kontrol teknisyeni (8+ makine). Personel > Ofis > Kalite. Ofis sayfasında "Kalite ve belgeler".
- AR-GE'den sertifika araştırmaları kaldırıldı (eski kayıttaki iso9001/otosert/havasert belgeye çevrilir, yarım kalan araştırma iade edilir). Yeni: `kaliteyon`, `izlenebilir`.

## Test düzeneği (kullanıcının bilgisayarında, repo dışı)
Scratchpad klasöründe: `cdp.mjs` (başsız Edge ile ekran testi; her koşuda farklı port kullan, sonra `edge-prof-` içeren Edge süreçlerini kapat), `t40.mjs` (genel regresyon), `t70/t71.mjs` (ofis ekranları), `nsofis3.mjs` (3 yıllık düğüm simülasyonu; `OMOD=none|akilli|tum|dis|liste`, `OSET`, `FILL=1`, `UZUN=gün`), `obot.js` (ofis botu + kapasite dolduran bot), `bot.js/gbot.js/sbot.js/dbot.js` (oyuncu botları). Bu dosyalar repoda yok; gerekirse yeniden yazılır.
`testSenaryoKur('karar'|'sanayi'|'dokum', 'konya')` (`js/test.js`) hızlı durum kurar.

## Denge durumu
Aşağıdaki "Son denge testi" bölümüne bak (her turda güncellenir).

## Son denge testi (Ofis, 3 oyun yılı)
Otomatik oyuncu sanayi sitesinde 20 makineyi doldurur (kapasite botu), CAM programcısı tutar. Kasa artışı (milyon ₺), koşu sayısı 10-14, oynaklık yüksek:

| | Ofissiz | Seçerek (tahmine göre) | 7 departman |
|---|---|---|---|
| Konya 1. yıl | 1,49 | 1,81 | 1,91 |
| Konya 3. yıl sonu | 12,4 | 22,9 | 21,1 |
| İstanbul 1. yıl | 1,37 | 1,71 | 2,62 |
| İstanbul 3. yıl sonu | 10,0 | 16,7 | 21,2 |

Küçük dökümhane (4 makine, 1 yıl, en çok 24 koşu): ofissiz 1,21 / seçerek 1,26-1,30 / dış hizmet 1,26-1,37 (Konya, Bursa). Yani zarar yok. Tüm departmanları birden açmak küçük dökümhanede zarar ettirir (1 yıl: -0,7 milyon).
Kapasite botu dolu fabrikayı simüle ettiği için bu sonuçlar, atölyenin boş makineli hâlinden daha iyimser. İflas sayıları botun agresif yatırımı yüzünden her kolda yüksek (14 koşuda 3-7).
Önceki testte (kapasite botu yokken, makineler %44 boş) yeni dört departman ilk yıl maliyetini çıkaramıyordu; fark dağınıklık cezası, 20 makineyi doldurma ve ölçekli Satış etkisinden geldi.

## Yönetim + Kalite testleri (son tur)
- 5 eksen kapasitesi (1x5 eksen + 8x3 eksen, 30 gün): 3 eksen boşta oranı Konya %6, İstanbul %8-9, **Ankara ~%18 (hedef %15 tutmadı; tek CAM programcısı darboğaz)**. Eski kodda %79-89.
- Operatörsüz makine-saati (8 makine, 30 gün): sistem kapalı %6,5 (82 saat), sorumlu + yedek ile 0.
- Kalite: vm testleri (başvuru, geçti, gözetim, askıya alma, müşteri denetimi, eski kayıt göçü), 390/360 px taşma yok.

## Yapılacaklar / fikirler
- Anadolu Tezgâh önkoşulu robot + kaliteyon oldu; araştırma hâlâ kilitli.
- Kalite: danışmanlık/başvuru ücretleri ve ağırlıklar ilk tahmin; oyun içi denge testi yapılmadı.
- Gece vardiyasında dökümhane çalışmıyor (kullanıcı kararıyla sonraya bırakıldı).
- "Kendi tezgâhını tasarla" (Anadolu Tezgâh) araştırması kilitli; ileride açılacak hedef.
- Ofis botunun tahmin formülleri (`ofisFaydaTahmin`) simülasyonla kabaca ayarlı; yeni içerik eklenince yeniden doğrula.
