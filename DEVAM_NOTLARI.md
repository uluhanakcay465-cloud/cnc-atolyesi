# CNC Atölyesi — Devam Notları

Telefon tarayıcısı için CNC atölye iş simülasyonu. Saf HTML/CSS/JS, framework ve build yok; `index.html` çift tıkla açılır.
Her şey Türkçe (arayüz, yorum, değişken adları). Emoji yok, satır içi SVG var. 390px dikey telefon düzeni.

## Çalışma kuralları
- Her özellik turundan sonra test (390 ve 360 px taşma kontrolü), sonra GitHub'a commit + push (`main`).
- Commit mesajı sonuna: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Kullanıcının e-postası özeldir; dış servislere gönderme. Sır içeren dosya commit etme.
- Yeni içerik veri olarak `js/data.js`'e eklenir (veri odaklı). Kayıt localStorage'a otomatik; yeni durum alanlarına `bosDurum()` içinde varsayılan ver, gerekirse `yukle()` içinde birleştir.

## Dosyalar (yükleme sırası)
`data.js` → `state.js` → `game.js` → `sorumlu.js` → `proje.js` → `buyume.js` → `dokum.js` → `ofis.js` → `yonetim.js` → `kalite.js` → `sube.js` → `test.js` → `ads.js` → `art.js` → `ui.js`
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

## Seed 202 batışı ve program bilgisi (son tur)
- Neden battı (y-bursa, seed 202, gün 91): Hacı Usta ilk 180 günde 31. günde 10.000 verdi; ilk borç ödenmeden ikinci teklif verilmiyordu (`haciErkenUygun`) ve 61. günde maaş ödenemedi; 91. günde borcun vadesi maaş gününe denk gelip kasayı boşalttı, üst üste 2. ödenememe = iflas. Taksit erteleme çıkmadı çünkü bot kredi almamıştı (yalnız kredisi olana teklif edilir). Düzeltme: ikinci Hacı teklifi birincisi ödenmeden de çıkar (en çok 2 kez, 180 gün); Hacı Usta borcu maaş gününe denk gelir ve ödeme sonrası kasa maaş+kira'ya yetmezse vadeyi 10 gün erteler (en çok 3 kez).
- "İlk 30 günde iş kabulü yavaşladı" iddiası: 36 tohum × 130 gün yeni-bursa, eski (b7f73b0) ve yeni kod: kabul g31 8,9±0,4 / 8,8±0,3, g61 22,2±1,1 / 22,3±1,0, g91 40,2±2,6 / 38,6±2,1; fark yok, batma 0/36. Önceki 11 tohumluk fark rastgele sapmaydı (ilk fark arşivle 1,5→1 saat olan bir programdan sonra tüm rastgele diziler kayıyor). Gerçek bir hata bulundu: arşivdeki program 0,5 saatlik işi 1 saate çıkarıyordu; artık `min(arşiv, normal)`. Alternatif yazıcılar (usta, büro) patron boşken ve iş 1 günden genç iken devreye girmez.
- Makine ve iş kartlarında `programBilgi(o)`: "Program yazılıyor: 2 saat kaldı (CAM: Selim)" (CAM/sorumlu/patron/usta/dış büro) ya da "Program sırası: 3. sırada (4 iş bekliyor)".

## Hafif animasyonlar ve arayüz düzeni (js/anim.js, style.css sonu)
- Yalnız transform/opacity. Ayar: `S.ayarlar.anim` (varsayılan açık, Ayarlar'da "Animasyonlar"). `animAcik()`: ayar açık + telefonda "hareketi azalt" kapalı + hız 2x'in altında; kapalıyken `<body class="anim-yok">` tüm animasyon/geçişleri durdurur (arayuzCiz her çağrıda `animGuncelle()`). Oyunda 4x yok, hız 1x/2x/3x: 2x ve 3x'te kapanır.
- Andon: `andonSinif(m)` yeşil çalışıyor / sarı bekliyor (program, operatör, uç, servis) / kırmızı arıza (2,2 sn'de yavaş yanıp söner) / gri boş. Makine kartında sol üstte nokta; liste görünümünde `.ld.a-*`. İş mili `.spin` 2,6 sn'de bir döner; talaş ve su damlası parçacıkları kaldırıldı (art.js `if (false) fx`); robot kolu SMIL animasyonu da kapanır.
- `animPara()`: kasanın altında 1 sn'lik "+₺X/−₺X" (en az 1.000 TL birikince, en sık 1,4 sn'de bir). `kutla(baslik, alt)`: tek seferlik altın ışık + kart (OSB, Anadolu ilk tezgâh); başarımda yalnız ışık. Kritik bildirim kutusu yukarıdan kayarak gelir. Gece (saat >= 22) atölye `.gece-ort` ile hafif kararır.
- Tasarım: style.css başında ortak değişkenler (--yz-*, --kart-*, --r-*, --on-vurgu, --sicak...); .kart/.obje/.mk/.bilgi/.bildirim/.satir/.sayfa bunları kullanır. JS içindeki satır içi stiller (yaklaşık 100 yer) henüz değişkene taşınmadı.
- Özet bantları: `ozetBant` (Atölye: çalışıyor/bekliyor/arıza/boş/bugün; Siparişler: aktif/teslimi ≤2 gün/teklif/boş makine; Personel: kişi/kadro/moral/maaş). Makine türü doluluğundaki uzun açıklama "Nasıl çalışır?" açılır başlığına alındı; atölye nesneleri (kapı, raf, CAM masası) küçüldü.

## CAM darboğazı (js/camx.js)
- Teşhis (10 bot × 2000 gün, r51): tekrar sipariş (aynı parça+müşteri) %90, CAM programcısı doluluğu %18, ort program 1,75 saat, kabul→atama bekleme 3 eksen 0,81 / 3+2 1,91 / 5 eksen 0,91 gün. Yani bot koşularında kuyruk CAM değil tezgâh yüzünden; yine de aşağıdaki araçlar eklendi.
- Program arşivi: `S.progArsiv[parca|müşteri]`, en çok 400 kayıt. Aynı parça+müşteri tekrar gelirse program 1 saatte yüklenir ve hatasızdır; teklif kartında "Program hazır" etiketi. Programcı/sorumlu/patron her programı bitirince arşive yazılır.
- CAM yazılımı (`S.camYaz`, `S.camLisansBit`): Temel / FrezePro Gelişmiş (%25 hızlı, 90k/yıl, en az 6 makine) / OtoCAM Otomasyon (%50 hızlı, tekrar eden parçada %30 daha hızlı, 240k/yıl, en az 12 makine). Lisans yıllık yenilenir; para yoksa Temel'e düşer.
- Usta operatör (seviye 4+) basit 3 eksen işini (program ≤1 saat) tezgâhta yazar, program süresi ×1,3 (`m.ustaProg`). Dış CAM bürosu: iş başına 1.200 + 900/saat, 24 saat (`m.buroProg`); yalnız programı yazacak kimse yoksa ya da kuyruk bir günü aşıyorsa kullanılır. İkisi de yalnızca `programSorumlu` kapalıyken sorumluIsAta1'de devreye girer; Ofis > CAM ve programlama'dan kapatılır.
- CAM programcısı seviyesi: `CAMCI_SURE_SEV` (1★ 1,6 ... 5★ 0,6). CAM kursu: 14.000 TL, 8 gün, +1 seviye, +%10 maaş.
- CAM kadrosu: `camGerekHesap`: 14 günden sonra günlük program saatinin EMA'sına göre (vardiya başına 6 saat), en çok makine/6; öncesinde makine/10. İş yükü %90 üstündeyse "CAM yükü yüksek" uyarısı (bildir + CAM kadrosu kartı).
- Sonuç (r53, 10×2000): ort program süresi 1,75→1,12 saat, camcı sayısı 2,4→1,1, doluluk %18→%11, bekleme 0,81/1,91/0,91 → 0,79/1,40/0,88; kuyruk ort 10,4→10,2. Batma 2/10 (y-bursa seed 202 gün 91, dokum); 20×600 t-istanbul 0/20; dokum profili eski kodla da 2/6 batıyor (kaotik), y-bursa seed 202 eski kodda geçiyor, 11/12 farklı tohum her iki kodda geçiyor.

## CAM programcısı kadro kuralı
- `S.camcilar` dizisi (eski `S.camci` yüklemede dizi olur). Her açık vardiyada gereken = ceil(makine/10) (`camGerek()`, `CAM_MAKINE_ORAN`). Programcının vardiyası var (`vardiya`), haftalık rotasyonda ekibiyle döner. Gece programcısı yoksa gece işleri gündüze kalır; gece sorumlusu programSorumlu kuralıyla yazarsa %40 yavaş. İki programcı aynı vardiyada boşta olanı seçerek yük paylaşır. İhtiyaç kartı ve `personelIhtiyaci` (tur 'cam') bu kuralı kullanır.

## Şubeler (js/sube.js)
- Mimari: tesise bağlı alanlar (`SUBE_ALANLAR`: makineler, personel, siparişler, sorumlu, itibar, şehir...) S üstünde "görünen" tesis için durur; diğer tesisler `S.subeler.liste[i].ctx` içinde. `subeGec(id)` takas eder, `subeIcinde(id, fn)` geçici girer. Kasa, ofis, AR-GE, belgeler, zaman ortak.
- `saatIlerlet` sarmalandı: ana tesis çalışır (global işler hep ana bağlamda), sonra her şube kendi bağlamında `subeUretim()` (saatlik) / `subeGunluk()` (günlük) çalışır. Şube olayları (`S.olaylar`) ana kuyruğa karışmaz; bildirimlere "[Şehir]" öneki eklenir. Kapalıyken ilerleme aynı sarmalayıcıdan geçtiği için şubeleri de ilerletir.
- Açılma: Sanayi/Dökümhane + ISO 9001 + itibar 80 + kasa 5 Mn (`SUBE` sabitleri). Şube: 4 makine yeri, kiralık atölye; 8 ve 12 yere genişler. Şube şehirleri: Ankara, Kocaeli, Eskişehir, İzmir, Kayseri (+ başlangıç şehirleri); `SUBE_BILGI` harita konumu ve kart metni.
- Şube müdürü = `S.sorumlu` (unvan 'Şube müdürü', maaş x1,5). Büyük kararlar: şubede `pYetki.acik=false` (müdür önerir, kararı patron verir); makine/proje alımı yalnız oyuncuda.
- Patron tek yerde: `patronBurada()`; `patronGit` 1 gün yolculuk + ₺1.500. Programı patron yalnız bulunduğu şubede yazar.
- Belgeler: ISO/IATF/AS9100 şirket geneli ama şube `kapsam` denetiminden geçer; savunma belgesi tesis başına (`'savunma@' + id`, `belgeSiteGecerli`).
- Aktarım: iş (nakliye süresi/ücreti, hedefte uygun makine ve belge şartı), paket iş (`o.montaj`: işlenir, montaj şubesinde +%12 ile teslim), makine (3-5 gün), personel (razı / ek ödeme / istemiyor, moral düşer).
- Rapor: Ofis > Şube karşılaştırma (ciro, net, doluluk, personel, hurda, itibar, müdür); en iyi şube müdürüne prim. Test menüsü: "Şube açma aşamasından başla".
- Tam fabrika: şubede gece vardiyası (`subeGeceIstiyor`: bir şubede gece açıksa ana tesis günü gece boyu sürdürür, ana makineleri gece operatörsüzse boşta kalır), 2 vardiya sorumlusu + rotasyon, CAM kadro kuralı, yedek operatör, kalıp projesi ve kalıphane sorumlusu (sanayi tesisinde) şube bağlamında çalışır. Şube 3. kademede "sanayi tesisi"ne dönüşür (`S.sanayi` ctx içinde: 8/12/20 yer, trafo, vinç, hassas bölüm, 5 eksen, köprülü).
- Olaylar: şubede üretilen olaylar `o.sube` etiketiyle kuyrukta kalır; pencere açılırken `subeOlayaGec` o şubeye geçer, karar o tesiste uygulanır (proje teklifi, personel onayı, kalıphane uyarısı, zam...). Ana tesis olayları da 'ana' ile etiketlenir.
- Personel yetkisi şubede varsayılan kapalı; müdür öneri sunar. Açılırsa sınır/bütçe aşımında patrona sorar.
- Denetim hazırlığı görüntülenen/denetlenen tesise bakar (zemin, personel eğitimi, tesise özel kaza günü `sonKazaS`, tesise özel hurda oranı `b.hurdaOran`). Ölçüm aletleri, izlenebilirlik, arşiv, kamera, güvenlik paketi hâlâ şirket geneli. ISO kapsamının yıllık gözetimi (`subeGozetimPlanla`): ≥65 geçer, 45-65 uyarı (30 gün), altı kapsam askıda.
- Sınırlar: savunma tesis belgesinin gözetimi yok; "net" makine alımlarını da giderden sayar; şube kalite kadrosu ortak.
- Program kütüphanesi (`progKutupCarpan`): aynı parçanın programı 90 gün içinde tekrar yazılırsa yarı sürede biter. Sorumlunun kâr şartı tezgâh türü boşalırken gevşer (`minKarEf`).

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

## Şube / CAM testleri
- 20 makine, iki vardiya, 30 gün, programı bekleyen makine-saati (5 koşu): kural uygun (2+2 CAM) 19, gece CAM yok 21, tek CAM 33 (toplam ~9600 makine-saati; fark küçük).
- Şube: vm testleri (açılma, müdür, 30 gün simülasyon, kaydet/yükle, patron yolculuğu, kapsam/savunma denetimi, iş/paket/makine/personel aktarımı, prim), 390/360 px taşma yok.

## Yapılacaklar / fikirler
- Şube savunma belgesi gözetimi, şube başına kalite kadrosu/ölçüm ekipmanı.
- Ankara 5 eksen testi (1x5 eksen + 8x3 eksen, belgeli) program kütüphanesi sonrası ~%14-17 boşta (hedef %15, koşular arası dalgalanma ±3).
- Anadolu Tezgâh önkoşulu robot + kaliteyon oldu; araştırma hâlâ kilitli.
- Kalite: danışmanlık/başvuru ücretleri ve ağırlıklar ilk tahmin; oyun içi denge testi yapılmadı.
- Gece vardiyasında dökümhane çalışmıyor (kullanıcı kararıyla sonraya bırakıldı).
- "Kendi tezgâhını tasarla" (Anadolu Tezgâh) araştırması kilitli; ileride açılacak hedef.
- Ofis botunun tahmin formülleri (`ofisFaydaTahmin`) simülasyonla kabaca ayarlı; yeni içerik eklenince yeniden doğrula.

## Kaydırma / bildirim sıklığı düzeltmesi (son tur)
- **Çizim:** `htmlYaz` artık `innerHTML` yerine DOM yaması yapar (`yamaCocuk`): değişmeyen düğümler, kaydırma konumu ve dokunuş korunur, yalnızca değişen satır/sayı güncellenir. Oyuncu dokunur/kaydırırsa (`UI.sonDokunma`, pointer/touch/wheel/scroll) son dokunuştan 2 sn sonrasına kadar `arayuzCiz()` yalnızca üst barı günceller. Oyuncu eylemleri `arayuzCiz(true)` ile hemen çizer. Sekme değişince eski sekmenin kaydırma konumu saklanır, geri gelince döner (`kaydirGec`, `UI.kay`).
- **Kritik pencere:** günde en çok `KRITIK_GUNLUK = 2` (state.js `kritikPencereHakki`); fazlası sessizce kutuya düşer, zilde okunmamış sayı kalır. `onemli:true` (iflas riski/kasa eksi/maaş yetmiyor) her zaman açılır. `sorumluCozer:'ariza'|'uc'` seçeneği: vardiya sorumlusu/müdür çözebiliyorsa BİLGİ (pencere yok). Şube olayları (`subeGunOzeti`): şube başına günde tek özet satırı, ayrıntı altında. **Sessiz mod** (Ofis > Ayarlar, `S.ayarlar.sessiz`): yalnızca `onemli` bildirimler ve `SESSIZ_OLAY` kararları (eksi, haci, proje, servis, personelonay) pencere olur; diğer karar pencereleri açılmadan geçilir (öneri reddedilmiş sayılır, kutuya bilgi yazılır).
- **Reklam:** "Sipariş teslim edildi, reklam izle" penceresi kalktı. Peşin teslimde `S.reklamTeslim` kaydı açılır; Siparişler sekmesinin üstünde kart ve bildirim kutusundaki teslim satırında "▶ 2x" düğmesi çıkar. 1 oyun günü geçerli, günlük hak (2) bitince hiç görünmez; sorumlu/müdür teslimlerinde de aynı.
- **Arıza:** `ARIZA_CARPAN = 0.3` (data.js) genel çarpan. Sorumlu bakımı artık her saat kontrol eder (olasılığa bağlı değil), `BAKIM_ONCE_GUN=3`, `BAKIM_ZORLA_GUN=1` (bakım günü gelince iş sürse de bakıma alır).
- Ölçümler: DEVAM_NOTLARI'nın sonuna değil commit mesajına ve sohbet raporuna bakın; 20 makine/30 gün: ortalama 1,4 arıza, sorumlu varken 0,3 pencere.

## iOS kaydırma düzeltmeleri + sürüm göstergesi
- **Sürüm:** `js/surum.js` (`OYUN_SURUM`) ve index.html'deki `?v=N` parametreleri her commit'te `.githooks/pre-commit` → `tools/surum.sh` ile otomatik güncellenir (N = commit sayısı + 1). Hook'un çalışması için bir kez `git config core.hooksPath .githooks` gerekir (bu klonda yapıldı). Ayarlar'ın altında "Sürüm N · tarih" ve "Güncellemeyi denetle" (sayfayı yeni parametreyle yeniden yükler).
- **iOS:** `#ekran` tek sabit kaydırma kapsayıcısı, hiç yeniden oluşturulmaz (içi yamalanır); `overflow-anchor:none` + elle çapa (`kaydirCapa/kaydirDuzelt`: yükseklik değişince görünen kart aynı yerde kalır); momentum sürerken (son kaydırma olayından 400 ms) scrollTop'a hiç yazılmaz; `-webkit-overflow-scrolling: touch`; kod içinde focus/scrollIntoView yok. touchend çift-dokunma koruması artık kaydırma hareketlerine karışmaz.
- **Kaydırma hata ayıklama:** Ayarlar'da anahtar (`S.ayarlar.kayDebug`). Köşede sekme, scrollTop/max, son ekran güncellemesinin sebebi ve ms'si; >100 px ani atlama 8 sn kırmızı + sebep (kod yazdı / ekran güncellemesi / parmak-momentum).

## Ofis akordiyonu + yükseklik sabitleme
- iPhone hata ayıklama kutusu: atlamayı çapa düzeltmesi yapıyordu; kaynak Ofis'te "Bugün sorumlu ne yaptı" kayıt listesinin (12 satır) ve Aktarım listesinin saatlik boy değiştirmesiydi.
- Düzeltme: kayıt kutuları `logKutusu` (6 satır sabit yükseklik, tek satır), Aktarım listesi `.liste-sabit` (260 px, içi kayar), "Dün: n işlem" satırı hep var. Ölçüm (48 oyun saati, tüm bölümler açık): saatlik boy değişimi yok; yalnızca olay kaynaklı (yeni çek, teslim) değişim kalır.
- Çapa düzeltmesi sayfa sonuna 300 px kala hiç çalışmaz.
- Ofis akordiyon: Kasa ve nakit, Vardiyalar, Departmanlar, Kalite ve belgeler, Şubeler (tesis varsa), Raporlar, Ayarlar. Varsayılan kapalı, durum `S.ayarlar.akor` içinde kayıtlı. Başlık 52 px sabit; içerik yalnızca açıkken çizilir. Sağ üstte dişli → Ayarlar penceresi. `akordiyon(sayfa, id, ...)` başka sayfalarda da kullanılabilir.
- Siparişler/Personel/Mağaza/Atölye 48 saatlik ölçüm: Personel/Mağaza/Atölye'de saatlik boy değişimi 0; Siparişler'de yalnızca yeni teklif/teslim olaylarında kart sayısı değişir.

## v38 iPhone geri bildirimi düzeltmeleri
- Hata ayıklama kutusu: sekme değişimi atlama sayılmaz. Kırmızı yalnızca **görünür kayma** (görünen ilk kart güncellemeden sonra ekranda >50 px yer değiştirdi, düzeltme sonrası kalan). scrollTop değişimi ayrı satırda, kırmızı yakmaz.
- Personel kartı sabit yapı: etiket satırları `min-height`, açıklama 3 satır yer ayrılmış, kurs bölümü her durumda düğme + 2 satırlık açıklama (durum yazısı değişir, boy değişmez). Ölçüm: kurs/hasta/rapor/gece/mesai/5 eksen durumlarında kart boyu 371 px sabit.
- Siparişler: kaydırma ve sonrası 2 sn kart ekleme/çıkarma zaten çizim durdurularak ertelenir (yalnızca üst bar). Biten/iptal iş kartı silinmez, gün sonuna kadar soluk "Tamamlandı" kartı (`aktifKartlari`, `.hayalet`); gün değişince toplu temizlenir. Teklifler listesi gün değişiminde yenilenir.

## Fabrika müdürü + mal varlığına göre banka kredisi
- **Fabrika müdürü** (`js/mudur.js`, `S.fm`): sanayi sitesi/dökümhane + en az 8 makinede aday çıkar (Personel > Fabrika müdürü). Maaş = seviye taban × 2,6. Teklif/pazarlık (`sorumluSiparis(sr, true)`) ve döküm teklifi yalnızca onda; vardiya sorumluları iş almaz (üretim, program, bakım, teslim, uç onlarda). Müdür yokken eski davranış. Kuralları `S.kurallar` (kâr, ödeme, vade). Personel kararları (işe alım, 5 eksen kursu, CAM, eksik vardiya sorumlusu) `kararVerici` üzerinden onda, patronun `pYetki` sınırları (toplam kişi, aylık bütçe) içinde; aşan karar `personelonay` penceresiyle patrona sorulur; işten çıkarma yalnızca öneri. Günlük: yedek operatörü kadro fazlası vardiyadan eksik vardiyaya kaydırır (`fmVardiyaDengele`), hafta başı rotasyon müdür adına loglanır, mesai kararı müdür adına. Ofis > Vardiyalar'da "Fabrika müdürü" kartı (sınırlar, bugün ne yaptı, aylık performans) ve yetki kartı. Şubelerde şube müdürü (`unvan 'Şube müdürü'`) aynı rolü `fabrikaMuduru()` ile üstlenir (şubedeki diğer sorumlu iş almaz).
- **Kadro kuralı:** vardiya başına makine + `ceil(makine/10)` yedek (10 makine iki vardiya = 22, 20 makine = 44). Eski +1 kuralı kalktı.
- **Kredi:** limit = (makineler×%70 fiyat + dökümhane ekipmanı + kasa + çekler − borçlar) × %40 × (itibar ≥80 +%20, ≥60 +%10; belge başına +%5, en çok 3). Faiz itibar ve belgeyle düşer (muhasebe indirimi de geçerli). İşletme (6-24 ay, %2,8) ve yatırım (12-48 ay, %1,8; bakiye yalnızca makine/makine yeri/dökümhane ekipmanında harcanır, 60 günde kullanılmazsa kasaya geçer). Miktar kaydırma çubuğuyla; birden çok kredi, toplam limiti aşamaz. Taksit ödenemezse %4 gecikme faizi eklenip borç birikir, 3 taksitte en değerli makineye haciz (değerinin %60'ına satılır, borçtan düşer). Taksit artık maaş/kiradan sonra ayrıca ödenir (`krediOde`); iflas sayacı yalnızca maaş+kira'ya bakar. Ofis > Kasa ve nakit kartında limit, kullanılan, müsait, aylık toplam taksit.
- Testler: FM 5 koşu (sanayi, 10 makine, iki vardiya, 30 gün): sorumlu kabul 0, müdür ~50 iş, personel kararları sınırda patrona soruluyor; müdürsüz 56 iş sorumluda. Şube müdürü 4 koşu hatasız. Kredi: erken oyun limit 10.000 ₺, 20 makineli fabrika limit ~1,1-1,3 Mn ₺; haciz 3 taksit ödenmeyince çalıştı.

## Müdür yetkisi, yatırım mahsubu, arıza üst sınırı, haciz uyarısı
- **Personel yetkisi (`S.pYetki.acik`)**: fabrika müdürü gidince (`fmCikar`) otomatik kapanır; yeni müdür (`fmAl`) kapalı başlar, patron Personel sekmesinden açar. Kapalıyken müdür yalnızca öneri yapar (`personelKararlari`).
- **Yatırım kredisi**: 60 günde kullanılmayan bakiye kasaya geçmez; `yatirimBakiyeMahsup()` yatırım kredisinin anaparasından düşer (taksit orantılı küçülür, tamamen kapanırsa borç silinir). Yalnızca borç yoksa artan kasaya gider.
- **Limit testi**: kredi çekmek tek başına limiti artırmaz (1,057 Mn sabit); kredili makine alım zincirinde limit düşer (1,057 → 1,051 → 1,045 → 1,038 → 1,032 Mn). Düzeltme gerekmedi; yoldaki makineler varlığa eklendi.
- **Arıza üst sınırı**: son 30 günde en çok `ceil(makine/6)` arıza (`arizaKota`, `S.arizaGunleri`). 20 makine/30 gün/20 koşu: sorumlu bakımla min 0, ort 0,60, max 2; oyuncu bakımıyla 0 / 0,45 / 1; sınırsız 0,60 / max 3. Not: önceki "ort 1,4+" ölçümleri test hatasıydı (sarmalayıcı üst üste biniyordu). Sınır nadiren devreye girer.
- **Haciz uyarısı**: 2. kaçırılan taksitte `hacizuyari` penceresi; oyuncu makine seçer (`b.hacizMakine`) veya borcu hemen öder; seçmezse en değerli makine gider. 390/360 px taşma yok.

## Stajyer sistemi büyüyen fabrikaya uyarlandı
- **Kontenjan** = `max(1, floor(makine/5))` (`stajKontenjan`, `STAJ_MAKINE_ORAN`); mezun bekleyenler sayılmaz. Eski sabit `STAJ_MAX` kalktı.
- **Fabrika müdürü** (personel yetkisi açıksa, `stajMudurYonetir`): günlük `fmStajYonet` boş kontenjanı en iyi adayla doldurur (dalgın/tembel yalnızca temizlik kadrosu için, aylık bütçe `pYetki` içinde); görev dağıtımı: stajyerlerin ~%40'ı (en zayıflar) temizlik/talaş, hevesli/meraklılar en kıdemli operatörün yanına (usta), kalanlar malzeme. Yetki açıkken oyuncudaki görev seçici gizlenir.
- **Mezun**: müdür önce yedek operatör olarak almayı önerir (yetki kapalıysa log + mezun penceresinde öneri satırı); yetki açık ve kadro/bütçe sınırı uygunsa kendisi alır (`fmMezun`), sınır doluysa patrona bırakır.
- **Okul protokolü** (`okul()`, `S.okul`): kurulum 5.000 ₺ + aylık 2.500 ₺ (`ekMaas` içinde `okulGider`). Dönem başına 3 + itibar/40 aday (korumasızda 1-2); okul itibarı günde +0,1, işe alınan mezun başına +6; hevesli/meraklı çıkma şansı %25 + itibar×%45 (+ rastgele paydan). Ölçüm (2000 aday): protokolsüz %48, itibar 0 %61, itibar 100 %84.
- **Personel > Stajyerler**: kontenjan, her stajyerin görevi ve kalan süresi özet kartta; okul kartı (itibar çubuğu, protokol düğmesi).
- Testler: kontenjan 4/5/12/20 makine = 1/1/2/4; müdür 20 makinede 4 stajyer aldı, görevler dağıldı; mezun yetki açıkken yedek operatör oldu, kapalıyken olay kaldı; 390/360 px taşma yok.

## Ek trafo ve enerji (Sanayi Sitesi, şubelerdeki sanayi tesisleri dahil; veri `S.sanayi`)
- **Kapasite** = ana trafo (SANAYI_TRAFO, 600 kW'a kadar) + biten ek trafolar. Ek trafo kademeleri `EK_TRAFO`: 250/400/630/1000 kVA = 200/320/504/800 kW (90k/140k/210k/320k ₺), en çok 6 adet, aynı anda tek süreç. Akış: başvuru (ücretin %10'u) → dağıtım şirketi onayı 5-10 gün → patron "Kurulumu başlat" (kalan %90) → kurulum 3-5 gün → devrede; süreç boyunca kapasite artmaz (`ekTrafoBasvur/ekTrafoKurulum/ekTrafoGunluk`). Arayüz: Mağaza > Elektrik kartı + "Ek trafo" penceresi (`UI.modal.tip='trafo'`).
- **Yük** (`kwKullanim`): makineler + yoldaki makineler + bölümler + kompresör (45 kW) + vinç (30 kW) + dökümhane (yardımcı + ocaklar + oto kalıp). Kapasite yetmezse makine alımı "Kapasite yetmiyor, ek trafo gerekli" der ve trafo penceresini açar. Atölye (altyapı satırı) ve Mağaza üstünde kullanılan/toplam kW çubuğu.
- **Kompanzasyon panosu** (60k ₺): yoksa ≥100 kW yükte aylık kW×22 ₺ reaktif ceza (`elektrikGider`, `ekMaas` içinde); varsa ceza yok ve dökümhane elektrik faturası %6,5 düşer. (Not: CNC tezgâhlarının elektriği oyunda ayrıca faturalanmıyordu; fatura yalnızca dökümhanede var.)
- **Jeneratör** (150k ₺): sanayi tesisinde saatlik %0,16 olasılıkla 2-6 saatlik elektrik kesintisi (≈ayda bir); jeneratör yoksa makineler ve dökümhane durur, varsa kesinti boyunca kW×1,1 ₺/saat yakıt harcanır (`elektrikSaat`, `elektrikYok`).
- **Güneş paneli**: kilitli kart (400k ₺, yakında).
- **Fabrika müdürü**: kapasite ≥%85 ve süreç yoksa 15 günde bir uygun kademeli ek trafo önerir (`fmTrafoOneri`, bildirim Mağaza'ya gider).
- Testler: başvuru 14k, onay gün sonra, kurulum 126k, kapasite kurulum bitince +320 kW; ceza 10,5k ₺/ay → panoyla 0; kesinti oranı ≈%2-3/gün; yakıt 2 saatte ~119 ₺ (6 makine); 390/360 px taşma yok.

## İş güvenliği (İSG) — `js/isg.js`, `S.isg` (tesis başına; şubede ayrı)
- **İSG puanı (%0-100)** = uygun maddelerin ağırlıklı kazanımı × 0,85 + ekip bonusu (OSGB +8, kadrolu uzman +12, hekim +3). Maddeler (`ISG_MADDELER`, Mağaza > İş güvenliği): KKD (kişi başı 1.400 ₺, 180 gün, personel sayısına göre kapsama), makine koruma kontrolü (yıllık), yangın tüpü, yangın algılama, ilk yardım dolabı, acil durum planı/tatbikat (yıllık), havalandırma/emme ve ısıya dayanıklı elbise (yalnızca dökümhane varken), vinç operatör belgesi (vinç varken), yer işaretleme/levha; ayrıca yıllık İSG eğitimi ve işe giriş oryantasyonu (personel bayrakları `p.isgEgit`, `p.isgOr`). Süresi dolan madde %20 sayılır.
- **Ekip** (Ofis > İş güvenliği): OSGB (5.000 ₺ + kişi başı 150 ₺/ay, her zaman), kadrolu uzman (30.000 ₺/ay, ≥8 makine, eğitim maliyeti yarıya iner, OSGB'nin yerine geçer), işyeri hekimi (18.000 ₺/ay, ≥15 personel). Giderler `ekMaas` içinde (`isgGider`). Ekip yoksa kaza ihtimali +%10.
- **Etkiler:** kaza ihtimali çarpanı `1,3 − 0,9×puan/100 (+0,1 ekipsiz)`, 0,35-1,5 arası (puan 0: x1,4, puan 97: x0,46; talaş kazası ve dökümhane kazası; dökümhanede hava/elbise yoksa ayrıca x1,5). Moral: puan ≥75 günde +0,4, <35 günde −0,5. Kalite belgesi "iş güvenliği" şartı (`kaliteSart('guv')`): İSG kullanılmaya başlandıysa 0,5×puan + 0,1 (paket) + kazasız süre; başlanmadıysa eski formül.
- **Denetim:** yılda bir (~365±30 gün; ilk 150-330 gün içinde) ya da kazadan sonra %50 olasılıkla 3-8 gün içinde (`isgKazaHaberi`, `kazaKaydi`'ndan). Puan ≥80 geçer (moral +3); altında eksik başına 6.000 ₺ idari para cezası (puan<50 iki kat, makine sayısıyla ölçeklenir, en çok 150.000 ₺); puan<50 ve dökümhane hava/elbise eksikse dökümhane 3 gün, puan<40 ve makine koruma eksikse hassas işleme bölümü 3 gün durdurulur. Sonuç penceresi `isgdenetim` olayı.
- **Fabrika müdürü** (personel yetkisi açıksa, `isgFmYonet`, günlük): KKD'yi süresine 14 gün kala/eksik kapsamada yeniler, oryantasyon ve eğitimi tamamlar; hepsi `pYetki` aylık bütçesinden düşer. Yetki kapalıysa yapmaz.
- **Görsel:** KKD ≥%60 kapsamada operatör/stajyer/CAM figürleri baret ve gözlükle; tüp/algılama varsa duvarda yangın tüpü, levha varsa uyarı ve acil çıkış levhası (`ART.isg`, `isgGorselGuncelle`).
- Testler: puan 0 → ekipmanla 68 → eğitimle 85 → OSGB 93 → uzman 97; KKD süresi dolunca 80; kaza ihtimali puan 97'de 0,00013 / puan 0'da 0,00037; puansız dökümhane denetimi 150k ceza + dökümhane durdu; tam İSG'de denetim geçti; FM KKD+eğitim aldı (yetki kapalıyken almadı); belge şartı 0,50 → 0,98; 390/360 px taşma yok. Not: İSG başlangıç puanı 0 olduğundan mevcut oyunlarda kaza ihtimali ilk başta ~%40 yüksektir (ekipman alınana kadar). Kadrolu uzman şimdilik Personel > Ofis sekmesinde değil, Ofis > İş güvenliği kartında yönetilir.

## Otomatik vardiya atamaları (`js/mudur.js` sonu: `vardiyaAta`, `vardiyaAtamaKarti`)
- **Kim atar:** fabrika müdürü (şubede şube müdürü); yoksa ilgili vardiyanın sorumlusu (gece için `geceSorumlu`). İkisi de yoksa ya da Personel > Talaşlı İmalat > "Vardiya atamaları" kartında "Otomatik" kapatılırsa (`S.vard.oto=false`) eski elle düzen aynen sürer.
- **Ne zaman:** her gün (`yonetimGunluk`, sürekli/yapışkan mod), gece vardiyasından 1 saat önce (21:00, `saatIlerlet`), hafta başı rotasyonunda ekip dönünce tam yeniden dağıtım (`haftaBasi`, "Ekip döner" açıksa), "Şimdi dağıt" düğmesi (tam).
- **Kurallar:** 5 eksen tezgâhına yalnız 5 eksen operatörü; köprülü/3+2/kalıp/proje/acil (son 2 gün)/eksen işi olan tezgâhlara zorluk puanıyla (`atamaZor`) en tecrübeliler, puanı düşük (basit seri) işlere en yeniler; gece yalnız işi olan makineye operatör konur, işsiz makinenin gece operatörü yedek kalır (gündüz her makine doldurulur); kalıpçılar yerinde kalır; stajyer zaten S.personel'de olmadığı için gece atanmaz. Yapışkan mod: üretimdeki ve uygun operatörler yerinde kalır, yalnız boş/uygunsuz/zor işte zayıf operatör düzeltilir.
- **Kilit:** tabloda isme dokununca atama kilitlenir (◆, `m.kilit` = operatör id listesi, rotasyonda kişiyle birlikte gider); otomatik atama kilitli kişiye dokunmaz. Elle atanan kişi kilitlenmedikçe sonraki günlük/gece dağıtımında boştaki makineden alınabilir.
- **Rapor/izin:** yerine adam koyma (`yerineAdam`) gece de aynen çalışır (testte gece operatörü raporlu → vardiya yedeği geçti).
- **Tablo:** makine × gündüz × gece; boş gündüz ve işli ama gece operatörsüz makine kırmızı "BOŞ" (+ satır vurgusu), gece kapalıysa "kapalı", işsizse "iş yok".
- Testler: 8 makine (3 eksen, köprülü, 5 eksen), köprülüye seviye 5, 5 eksen tezgâhına uzman, basit işe seviye 1, gece sadece işli 2 makine, kilit korundu, aynı kişi iki makinede yok, otomatik kapalı/müdürsüz → dokunmaz; t40/t300/t302/t200 regresyonları temiz; 390/360 px taşma yok.

## Şubeler arası bildirim/karar: şube otomatik değişmez
- **Hata:** `arayuzCiz` başka tesisin olayı gelince `subeOlayaGec` ile oyuncuyu o şubeye geçiriyordu. Kaldırıldı; hiçbir bildirim, kritik uyarı ya da kuyruktaki karar şube değiştirmez (kapalıyken biriken kararlar sırayla sorulurken de).
- **Karar penceresi:** başka tesisin olayı bulunulan ekranda açılır, başlık `[Bursa] Proje teklifi`. Pencere o tesisin verisiyle çizilir ve her düğme o tesiste uygulanır: `olayIcinde(fn)` (sube.js) geçici `subeIcinde(o.sube)` yapar; çizim (`modalCiz`), eylem dağıtımı (`dokunmaKur`) ve `modalKapat` bunun içinden geçer. Pencerede "Bursa'ya git" düğmesi (`olaygit`, `subeYone` ek uyumu: Bursa'ya, İzmir'e) yalnızca ona basınca geçiş yapar (`subeGor`).
- **Kritik uyarı:** kritik kutu bildirimin şubesini taşır (`b.sube`); başka şubedeyse başlıkta `[Ad]` ve düğme "Ad'a git"; `kritikgit` ancak basınca şubeyi değiştirir.
- **Bildirim kutusu:** her bildirim `sube` etiketi taşır (`bildir`, `subeGunOzeti`); kutuda "Bu şube / Tüm şubeler" (varsayılan Bu şube, `UI.bsube`) ve her satırda şube etiketi.
- **Kırmızı nokta:** üstteki şube seçicide ve şube listesinde, başka şubede okunmamış uyarı/kritik ya da bekleyen karar varsa (`subeBekleyen`, `digerSubeBekliyor`).
- Testler: İzmir'deyken Bursa olayı: pencere Bursa verisini gösterdi, zam kararı Bursa personeline uygulandı, görünür şube değişmedi; bekleyen sayacı/nokta doğru; 390/360 px taşma yok.

## Genel müdür (js/genelmudur.js)
- **Açılma:** en az 2 tesis (`subeVar()`) olunca Ofis > Genel müdür'den işe alınır (`gmAl`); adaylar `gmAdaylariYenile`; maaş en yüksek (`GM_MAAS_CARPAN`), `ekMaas` içinde `gmMaas()` (yalnız ana tesiste). Karakter: büyümeci / temkinli / maliyetçi (`GM_KARAKTERLER`; öneri ağırlıkları, maliyetçi aylık tasarruf + biraz moral düşüşü). Durum `S.gm` (şubeye göre değişmez, `SUBE_ALANLAR` dışında).
- **Günlük (`gmGunluk`, `subeGunSonu`'ndan):** `gmPatronsuz` (şubelerde program/bakım sorumlusu zorunlu, onay beklemez), `gmDenge` (kuyruk/boş makine dengesi, günde ≤2 `isAktar`, nakliye ≤%6 fiyat), `gmPaket` (işleme+montaj iki tesis; fiyat ≥60k, nakliye ≤%4), haftalık `gmOneriUret`. Aylık `gmAyDevri`: performans puanı (`gmPerfHesap`), kötüye uyarı, iyiye prim önerisi, bütçe dağıtımı (`gmDagit` → tesis `pYetki.butce`), ay sonu BİLGİ özeti.
- **Öneriler (yalnız öneri, "Uygula" patronda):** makine, trafo, şube, kredi, borç kapat, belge, yeni sektör, makine/personel taşıma, prim. Gerekçe + tahmini getiri; reddedilen 30 gün tekrarlanmaz. Personel/makine taşıma hiçbir zaman otomatik yapılmaz.
- **Yetki:** aylık şirket bütçesi (±50.000; %15 rezerv GM'de), iş aktarımı aç/kapa. Büyük kararlar daima patrona.
- **Ofis:** "Genel müdür" akordiyonu (aday/aktif kart, yetki, rapor: ciro/kâr/nakit/borç, tesis karşılaştırma, olaylar, öneriler).
- GM yokken eski davranış aynen. Testler: t450 (6 koşu x45 gün, hata 0, aktarım 1-5, bütçe dağıtımı, öneriler karaktere göre), t451 (paket, borç kapatma, yetki kapalı), 390/360 taşma yok, t40/t300/t302 hata 0.

## Makine parkı kopyalama (js/kopya.js)
- **Giriş:** Şubeler ekranında her tesis kartında ve Mağaza'da "Başka şubenin makinelerini al" (`kopyaac`, `kopyaAc(hedef, kaynak)`); modal tipi `kopya` (`kopyaModalIc`). Durum `UI.kopya` (hedef, kaynak, mod hepsi/yari/sec, adet); planlar `S.kopyalar` (kök durum, şubeye göre değişmez).
- **Liste/seçim:** kaynak makineler türe göre (`makineTur`: 3 eksen, Köprülü, 3+2, 5 eksen) sayılır; Hepsini al / Yarısını al (her türün yarısı, yukarı yuvarla) / Seçerek al (tür başına +/-). Mağazada satılmayan model (VM-600) aynı türün en ucuz satılık modeliyle karşılanır (`kopyaSatilik`). Hep sıfır makine.
- **Özet (`kopyaAnaliz`):** makine fiyatı, ön şartlar (şube atölye→büyütülmüş→sanayi tesisi, makine yeri açma, Yan bölme/Arka hol, ana trafo yükseltme, ek trafo, hassas bölüm, tavan vinci, kompresör) ve ücretleri, toplam, kasa+yatırım bakiyesi (yetmezse "Yatırım kredisi çek"), boş yer, kW gerek/kapasite, kadro (operatör+yedek, CAM, 5 eksen uzman) ve müdür yetkisi durumu. Aşılamaz engel (ana tesis sanayi değil, 20 yer sınırı, ek trafo sınırı) onayı kapatır. Ön şart varsa düğme "Ön şartları da ekle ve onayla".
- **Yürütme (`kopyaGunluk`, `subeGunSonu`'ndan; hedef tesiste `kopyaIsle`):** ön şart adımları sırayla (biri beklerken sonrakine geçmez; ek trafo başvuru→onay→kurulum otomatik); makineler `KOPYA_PARTI`=2 adetlik partiler, `KOPYA_ARALIK`=2 günde bir; şartı henüz olmayan makine atlanıp sıradaki denenir; kasa/şart yoksa 7 günde bir uyarı. Plan kartı + "Planı iptal et".
- **Operatör:** `kadroGerek`/`camGerek` yola çıkmış kopya makinelerini `KOPYA_ONCE_GUN`=3 gün önceden sayar (`kopyaGelen`), yetkisi açık müdür önceden işe alır; makine gelince (`makineTeslimGunluk` → `kopyaOperatorAta`) boştaki operatör atanır.
- **Genel müdür:** hedefte ≥3 iş kuyrukta+boş makine yok ve kaynak tesis kârlı (net>0, puan≥55) ise `kopya` önerisi ("İzmir'e Bursa parkının yarısı kadar makine alalım"); "Uygula" özet ekranını açar, onay patronda.
- **Sürüm:** `tools/surum.sh` artık max(önceki sürüm, commit sayısı)+1 yazar: her commit'te kesin artar.
- Testler: t500 (14 makine Konya→Bursa, 70 gün, hata 0, 16 makine+18 personel), t501/t502 (yarısı/seçerek; ek trafo zinciri; engel), t503 (GM önerisi), UI 390/360 taşma yok; t40/t300/t302/t450/t451/t200 hata yok.

## Kopyalama planı: ön şartlar paralel (güncelleme)
- Ön şartlar artık birbirini beklemez (`kopyaIsle`): her adım kendi şartı (yapı zinciri, kW payı) hazır olunca ilerler, günde 4 tura kadar zincirler. Sıra: genişletme/yer → trafo → **ek trafo başvurusu hemen** → kompresör → vinç → hassas bölüm.
- Makineler, bekleyen ön şartların kW'ını ayırdıktan sonra mevcut kapasiteye sığıyorsa trafo beklemeden sipariş edilir (`kopyaMakineEngeli(tip, p)`, `kopyaRezervKw`); sadece kapasiteyi aşanlar trafoyu bekler.
- Ölçüm (t504, ek trafo gerektiren 11-12 makinelik plan): ilk sipariş gün 11 → gün 1, tüm makineler gelene kadar gün 23 → gün 13 (kalan süre ek trafo onay+kurulum süresi).

## Seri üretim ve robot hücreleri (js/seri.js)
- **Seri iş:** 2.000–10.000 adet, düşük birim fiyat, haftalık/aylık partilerle teslim (`seriTeklifUret`, `SERI_PARCALAR`: otomotiv/beyaz eşya/hidrolik). Çıkma olasılığı `SERI_OLASILIK` + satış departmanı (`SERI_SATIS_EK`). `SERI_SOZLESME_ORAN` kadarı yıllık sözleşme (aylık yenilenen, `S.sozlesmeler`, 12 ay). Fikstür tek sefer para+süre (`fiksturBaslat`, `S.fikstur`), sonra çevrim ×`FIKSTUR_HIZ`; fikstürsüz program yüklenmez. Program kütüphanesi kullanılır. Parti stokta bekleyince makine boşa çıkar (`seriDurakla`).
- **Robot hücresi:** Mağaza'da makine başına (`robotKur`, ₺95.000, AR-GE "Robot kol", 8 kW, 2 gün kurulum). Operatörsüz; `kadroGerek`/`kadroMevcut` robot makineyi saymaz. 4 hücreye 1 "Robot Teknisyeni" (`ROBOT_GOREV`, vardiyalı; ayar/program/arıza kapsamı: `robotKapsamli`). Besleme paleti 200 ham parça (24k→400, 68k→1200 otomatik besleme); teknisyen ya da gündüz stajyeri doldurur, yoksa patron "Paleti doldur".
- **Işıksız üretim:** AR-GE "Işıksız üretim" sonrası robot makine gece personelsiz çalışır (`isiksizGeceVar`, `robotCalisma`), ek elektrik/bakım (`ISIKSIZ_KW_UCRET`, `ISIKSIZ_ASINMA`). Risk: gece uç kırığı fark edilmez, sabaha kadar hurda (`gizliUcKirigi`); "Takım kırılma sensörü / ölçüm probu" (₺16.000) makineyi durdurur ve bildirim yollar.
- **Kalite:** seri işte örnekleme ölçümü; AR-GE ölçüm odası (cmm) ya da kalibre ölçüm aleti yoksa hatalı parti/iade riski yüksek (`SERI_IADE_OLCUMSUZ` 0,14 / `OLCUMLU` 0,02).
- **Müdür:** fabrika/şube müdürü ve sorumlu seri işi önce robot makineye verir (`seriMakineSirala`), seri teklifleri otomatik kabul/fikstür (`seriOtoKabul`, `seriOnHazirlik`). Robot yokken büyük seri gelirse FM "Robot hücresi kuralım" bildirimi (`seriFmYonet`, 15 günde bir). Genel müdür robot hücreli tesise yıllık seri sözleşmeyi öneri olarak getirir (`sozlesme`).
- **Görsel:** robot makinede turuncu kol + sarı güvenlik çiti (`ART.robotSvg`), turuncu "R" rozeti; ışıksız çalışırken alan karanlık, yalnız ışık kulesi yanar (`karanlikSvg`).
- **Sınırlar:** ayrı "kalite kontrol teknisyeni" yok (ölçüm odası/kalibre alet kullanılır); robot teknisyeni aday havuzundan; FM robot önerisi yalnız ana tesiste; kopya analizi robot makineyi özel saymaz; iPhone'da denenmedi (başsız Edge).
- Testler: t510 A–F (45 gün, hata 0: robot+ışıksız, sensör durdurdu, sensörsüz 134 gizli hurda, ölçümsüz iade 2–3, araştırmasız gece üretimi yok), t520 (FM robot önerisi), t521 (GM sözleşme önerisi + uygula), UI 390/360 taşma 0 (teklif/aktif/atölye/sheet/mağaza/gece); t40/t300/t302/t450/t200/t500 hata yok.

## Seri/robot küçük eksikler (güncelleme)
- **Seri kalite koruması:** `seriKoruma()` 0–1 = Kalite bölümündeki ölçüm kalemi (`kaliteSart('olcum')`: kalibre alet 0,7 + AR-GE ölçüm odası + kalite teknisyeni bonusları) + kalite teknisyeni tek başına 0,35 (elle numune). İade riski ve hurda etkisi koruma ile doğrusal düşer (`SERI_IADE_OLCUMSUZ` 0,14 → `OLCUMLU` 0,02). Seri iş kartında durum yazısı (`seriKorumaYazi`). Ölçüm: 400 partide iade koruma yok 50, yalnız teknisyen 44, teknisyen+kalibre alet 9.
- **Şube müdürü robot önerisi:** `fmGunluk` şubede de `seriFmYonet` çağırır; bekleme süresi tesis başına (`S.seriOneriGunler`), bildirim `onemli` ile şube özetine düşmeden bildirim kutusuna gider.
- **Kopyalamada robot:** `kopyaKaynak` tür başına robot sayısını sayar; kaynakta robot varsa modalda "Robot hücreleriyle birlikte al" (`kopyaRobot`, `UI.kopya.robot`). Robot sayısı = alınan makine sayısı, türe göre kaynaktaki robotla sınırlı. Özet: robot ücreti, +kW, operatör kadrosu robot makinesiz, robot teknisyeni gerek/var. Plan `robotKalan`; sipariş anında makine+robot ücreti ödenir, kW payı ayrılır; makine gelince `robotKur(id, true)` (ödenmiş). Palet standart başlar, sensör kopyalanmaz.
- **Sözleşme önerisi reddi:** sebep müşteri denetimiydi (otomotiv sözleşmesi ≥₺60.000 ise IATF denetimi, hazırlık <65 ise teklif iptal + 30 gün kara liste). `seriKabulOn(t)` yan etkisiz önceden kontrol eder (belge, aktif iş sınırı, kara liste, denetim hazırlığı); GM kartında "Uygulanamaz: …" (kesin) ve "Risk: …" (sınırda) canlı gösterilir. Kesin engel varsa "Uygula" teklifi bozmadan toast ile durdurur; süresi dolmuş teklif öneriden düşer.
- **Düzeltme:** robot kurulum sürerken atanan operatör kurulum bitince serbest bırakılır (`robotHazirla`).
- Testler: t523 (kopya robot: 3 robot dahil +₺285.000, 40 günde 3 robot kuruldu, hata 0), t524 (koruma, şube önerisi, GM kartı), t510 A/F, t40/t300/t302/t450/t500/t520 hata yok; 390/360 taşma yok.

## Sıralama sistemi (js/siralama.js)
- **Rakipler:** sanal firmalar `S.sira.rakipler` (Türkiye 300, Avrupa 200; kısa alanlar: `v` değer, `r` ciro/değer oranı, `ih` ihracat oranı, `h` 12 aylık değer geçmişi, `c` karakter a/d/t/k, `e` 1 aktif/0 battı). Uydurma adlar (TR soyad/yer + sektör kelimesi; AB ülke başına soyad+ek + hukuki ek), benzersiz. Değerler log-normal (TR ortanca ~₺6 Mn, AB ~₺25 Mn). Her ay `siraAyDevri`: karakterli büyüme (atılgan/dengeli/temkinli/küçülen) + piyasa dalgası + durgunluk şoku; iflas (batan firma 1–3 ay sonra yerine yeni kurulan gelir, sayı ~sabit); oyuncunun değerine yakın (×0,5–1,6) rakipler +%0,3/ay hızlanır.
- **Haberler:** ayda en çok 2 BİLGİ (iflas, yeni fabrika, ihracata başlama, makine yatırımı, sözleşme, daralma, yeni kuruluş, durgunluk); yalnız ilk 100 ya da oyuncunun ±25 sırası içindeki firmalar. `S.sira.haberler` (40) + bildirim kutusu.
- **Şirket değeri** = `krediNetVarlik()` + 5 × yıllık kâr; yıllık kâr = son ≤12 aydaki net varlık değişimi (en az 6 aylık yıllıklandırma, uçlar sınırlı). Ciro/ihracat `ofisGelir` sarmalayıcısıyla (aylık toplam, son 12 ay yıllıklandırılır). Çalışan: tüm tesis personel+stajyer+CAM+sorumlu+ofis uzmanı+kalite kadrosu+FM/GM+patron. Büyüme: şirket değerinin yıllıklandırılmış değişimi (≥3 ay veri). Rakip çalışan = ciro/₺700k (yıllık %6 verim artışı).
- **Listeler:** Şirket değeri, Yıllık ciro, Büyüme, Çalışan, İhracat (yalnız ihracat yapanlar). Oyuncu başta en altta (başlangıç değeri ~₺26k → "Sıralamaya giremedi", 300. firma ~₺0,8 Mn); değeri 300. firmayı geçince listeye girer (kategori listelerine de ancak o zaman). Türkiye/Avrupa sekmesi; Avrupa ihracat teslimi ya da Türkiye ilk 50'de açılır (`abAcik`, kalıcı). Şehir filtresi (`<select>`, oyuncunun şehirleri üstte) şehir içi sıra verir. Ofis > Sıralama: kart, ilk 10, ±5 komşu, rozetler, haberler, ödüller.
- **Ödüller (her 12 oyun ayı = 360 gün, `siraYilSonu`):** `SIRA_ODULLER` (TR hızlı büyüyen 50, yılın ihracatçısı ilk 10, en büyük 10, en yüksek ciro 25; AB hızlı büyüyen 50, AB en büyük 100) → para (değerin %0,2–0,4'ü, 40k–1,5 Mn) + itibar +2…+5; tören penceresi (`sirayil`, `S.sira.toren`; "Son yıl töreni" düğmesiyle tekrar açılır). Rozetler `SIRA_ROZETLER`: İlk 100, İlk 10, Türkiye birincisi, Avrupa ilk 100, Avrupa birincisi (bir kez, bildirim).
- **Oyuna etkisi:** TR ilk 100 → teklif sayısı +1, ilk 10 → +2 (`siraTeklifEk`); parça seçiminde itibar eşiği +2/+4/+8 (`siraItibarEk`, büyük müşteri parçaları).
- **Genel müdür:** aylık özet bildirimi ve rapor kartı "Bu ay 3 sıra yükseldik (Türkiye 84.)" satırı (`siraDegisimYazi`).
- **Gerçek sıralamaya hazırlık:** oyun yalnız `siraKur/siraGunluk/siraDurum/siraListe/siraOyuncu` fonksiyonlarını kullanır; `SIRA_KAYNAK` arayüzü (`hazirla, aylikIlerlet, firmalar, oyuncuYolla, haber`) Firebase kaynağı için ayrılmıştır (şimdilik yalnız `SIRA_SANAL`, UI hâlâ doğrudan `siraAktif` kullanıyor — bağlanırken `SIRA_KAYNAK.firmalar`'a taşınacak).
- **Sınırlar:** değerler TL; bina/arsa/stok net varlığa girmez (`krediNetVarlik` ne sayıyorsa o); kâr tahmini net varlık değişiminden türetilir (yatırım ay içinde kârı düşürür); tören yıl sonu anındaki sıralamayı kullanır, listede ay ortası bir sıra farkı görülebilir; iPhone'da denenmedi.
- Testler: t530 (400 gün/19 ay, hata 0, 500 benzersiz ad, 299/199 aktif, haber/ödül/rozet akışı, kayıt ~140 KB), t531 (gerçek başlangıç: girmedi), UI 390/360 taşma 0 (ofis, ilk 10, komşular, Avrupa-ihracat, şehir, tören); t40/t300/t302/t450/t510 hata yok.

### Sıralama düzeltmeleri (güncelleme)
- **Değere yatırımlar girdi:** `siraYatirimDegeri()` = açılan ek makine yerleri + sanayi kademeleri (yan bölme/arka hol) + ana/ek trafolar + kompresör + vinç + hassas bölüm + şube bina genişletmeleri + robot hücreleri (palet yükseltmeleri, sensör dahil) + uç stoku; hepsi **bedel değerinde** (0,7 değer kaybı yok), şirket değerindeki net varlığa `krediNetVarlik()` ile birlikte eklenir. Dökümhane ekipmanı zaten `krediVarlik` içinde. Test (t532): vinç/kompresör/trafo/robot alınca net varlık değişimi 0 (para düşer, yatırım değeri o kadar eklenir). Bina/arsa satın alma sistemi oyunda olmadığından "bina" = genişletmeler. Sınır: açılış ücretleri (`SUBE.acilis`) ve ham madde stoku sayılmaz; makine yeri sayısında ilk 4 yer bedelsiz kabul edilir.
- **Avrupa sekmesi euro:** `siraEuro`/`siraPara` (oyundaki `S.kur`); kart ve satırlarda € büyük, altında TL küçük; çalışan ve büyüme aynı. Türkiye sekmesi TL.

## Oyuncu kodu ve hediye sistemi (js/hediye.js)
- **Oyuncu kodu:** `CNC-XXXXX` (alfabe `ABCDEFGHJKMNPQRSTUVWXYZ23456789`: 0/O, 1/I/L yok; `crypto.getRandomValues`). `S.oyuncuKodu` + ayrı localStorage anahtarı `cnc_oyuncu_kodu` (yeni oyunda da aynı kalır, değişmez). Ayarlar'ın en üstünde ve Sıralama kartında, yanında "Kopyala" (`hediyeKopyala`: clipboard, yoksa `execCommand`; 2 sn "Kopyalandı").
- **Hediye kutusu:** Ofis > Hediyeler (`S.hediye.kutu`, `alinan`, `kodlar`, `bekle`, `reklamEk`, `rozetler`). Yeni hediye gelince bildirim + boşta pencerede otomatik "Hediye geldi!" penceresi (kimden/neden/içerik, Al/Sonra; başlıkta SVG hediye ikonu, emoji yok). İçerik türleri: `para, itibar, uc, makine, robot, reklam, rozet`. Makine/robot uygulanamazsa (boş yer/makine yok, elektrik) hediye kutuda kalır ve neden yazılır. Reklam hakkı günlük sınırın üstüne eklenir ve önce günlük hak, sonra hediye hakkı harcanır. Rozetler Sıralama kartındaki rozetlerle birlikte gösterilir.
- **Hediye kodu:** Ayarlar ve Hediyeler'de alan. Kodlar düz metin değil: `HEDIYE_KODLARI[].ozet` = SHA-256(`cnc-atolyesi/hediye/v1:` + normal kod) (eşzamanlı JS uygulaması, Node `crypto` ile doğrulandı). Normalleştirme: büyük harf, Türkçe harf → ASCII, yalnız A-Z0-9 ("hoşgeldin " = HOSGELDIN). Bir oyuncuda bir kez (`S.hediye.kodlar[ozet]`), isteğe bağlı gerçek takvim `son` tarihi. Test kodu `HOSGELDIN` = ₺50.000. Yeni kod eklemek için özeti Node ile üretip listeye ekle (`hediyeOzet`).
- **Sunucuya hazırlık:** `HEDIYE_KAYNAK` arayüzü: `oyuncuHediyeleri(kod)`, `herkeseAcik()`, `kodDogrula(ozet)` (düz değer ya da Promise). Şimdilik `HEDIYE_YEREL` (oyun içi `HEDIYE_HERKESE` listesi, tarih penceresi gerçek takvim). `hediyeSenkron` günde bir (açılışta ve yeni günde) çağırır; ağ hatasında ertesi seferde yeniden dener. Aynı hediye kimliği `alinan`/kutuda varsa ikinci kez girmez ya da alınmaz.
- **Dikkat:** `HEDIYE_HERKESE` içinde örnek olarak "Yılbaşı hediyesi" (25–05 Ocak 2027 arası, ₺25.000 + uç paketi) var; istemiyorsan listeden sil.
- Testler: t540 (kod biçimi/kalıcılık/yasaklı harf, geçersiz/kısa/tekrar/süresi dolmuş kod, kutu, alma, çift almama, herkese açık hediye tekrar senkronu, makine+robot+reklam+rozet+uç+itibar, reklam hakkı tüketimi), UI 390/360 taşma 0 (Ayarlar, Hediyeler, pencere, hata mesajı, Sıralama kartı); t40/t450/t530 hata yok.

## Firma kimliği (js/firma.js)
- **Veri:** `S.firma = { ad, tur, renk, logo, kurGun, sonDegisim, holding }` (kök durum). Yoksa varsayılan "Akçay Hassas İşleme" (`FIRMA_VARSAYILAN`). `firmaAdi()` = ad + tür (ad zaten türle bitiyorsa tekrarlanmaz), `firmaTamAd()` = + `firmaUnvan()`: dükkân sade → sanayi sitesi " Ltd. Şti." → şube açılınca " A.Ş." → genel müdür varsa ve oyuncu "Holding olsun" derse " Holding". `S.atolyeAdi` hâlâ güncel tutulur (eski kod için).
- **Kurulum ekranı:** yeni oyunda şehir seçiminden sonra "Firmanın adı ne olacak?" (`firmaKurulumAc('yeni')`, oyun duraklı): ad (≤24), tür (Hassas İşleme/Makina/Kalıp/Metal/Sanayi), 6 renk, 6 logo (freze ucu, dişli, kalıp, şimşek, elmas, somun), "Öner" (rastgele Türk soyadı), canlı tabela önizlemesi. Eski kayıtta "Devam et"e basınca bir kez sorulur (`mod:'eski'`, "Böyle kalsın (Akçay Hassas İşleme)" düğmesi).
- **Görünür yerler:** açılış tabelası (`firmaTabelaSvg`: logo+ad+renk, unvan varsa alt satırda), üst bar (logo + renkli ad; şubede "· Şehir" `sehirYazi` ile), Sıralama kartı (tam ad, renk/logo; rozet çipleri firma renginde), yıl sonu töreni, genel müdür raporu, Ayarlar'ın en üstü (Firma satırı). "Babadan kalma" hikâye metinleri değişmedi.
- **Kurallar (`firmaAdKontrol`):** 2–24 karakter; yalnız harf/rakam/boşluk/`& . ' -`; yasaklı sözcük listesi (`FIRMA_YASAK`: kısa olanlar tam sözcük, uzunlar içinde geçerse); gerçek şirket/marka listesi (`FIRMA_MARKALAR`, ~110 ad; kısa olanlar tam sözcük — "Koçak", "Nazilli" geçer, "Koç", "BMW" geçmez); sanal rakip adlarıyla aynı olamaz (ve rakip üretimi oyuncunun adını almaz, `siraIsim`). İlk harf küçükse otomatik büyütülür. Sunucuya geçerken aynı kontrol sunucuda da tekrarlanmalı.
- **Ad değiştirme:** Ayarlar > "Adı / görünümü değiştir": yılda bir (360 gün, `sonDegisim`) ücretsiz, daha erken ₺100.000 (`FIRMA_DEGISIM_UCRET`); yalnız renk/logo değişimi her zaman ücretsiz ve sayacı sıfırlamaz.
- Sınırlar: yasaklı/marka listeleri kısa ve basit (sunucu tarafında genişletilmeli); logo tabelada yalnız açılış ekranında çizilir (oyun içi sahnelerde tabela yok). Testler: t550 (kurallar, unvan aşamaları, ad değiştirme bedava/ücretli/red, rakip çakışması), UI 390/360 taşma 0 (yeni, hatalı ad, eski kayıt, üst bar, değiştirme penceresi, Ayarlar, açılış tabelası).

## Anadolu Tezgâh — 1. parça: markayı geri al, ilk tezgâhı geliştir (js/anadolu.js, js/artat.js)
- **Hikâye/hedef:** Babanın VM-600'ünü yapan marka kapanmış. Defterde 120. günde not açılır ("Bir gün kendi tezgâhımızı yapacağız"; `DEFTER_NOTLARI`), aynı not Ofis > "Anadolu Tezgâh" kartının en üstünde hep durur (hedef ekranı). Prototip bitince defterin son sayfası (`atDefterEk`, `AT_NOT_SON`) eklenir.
- **Durum:** `S.at` (kök, tembel: `atS()`): `marka, cizim (eski çizimler), ihale, sonKayip, kazanan, proje, tamam, torenBekle, defterSon, protoBekle, atKontrol, ozet, model, depo`.
- **Kilit/koşullar (`atKosul`):** sanayi tesisi, geçerli ISO 9001, TR sıralaması ilk 50 (`siraTrSira()`), AR-GE "Kendi tezgâhını tasarla" (`anadolu`; artık kilitli değil: ₺120.000, 60 gün, önce robot + kalite yazılımı). Kart koşulları ✓/○ ve nedenleriyle gösterir.
- **İhale (`atIhaleAc/atTeklif/atVazgec`):** koşullar tamam olunca haber + ihale açılır (40 gün açık). Başlangıç ₺300.000, adım ₺50.000, 6 tur, sıralamanın en büyük 8 firmasından 2 rakip (gizli tavan ₺550k–1,15 Mn). Oyuncu +1/+2 adım verir; rakip tavanı yetmezse oyuncu kazanır, öderse marka + eski çizimler (kavram %40 kısalır, titreşim riski -%10). Kaybedince 360 gün sonra yeniden satışa çıkar.
- **Proje (`AT_ASAMALAR`, `S.at.proje`):** 7 aşama sırayla, her biri para+süre+şart: Kavram (AR-GE uzmanı + Proje tasarım; hız tasarım etkisiyle) → Gövde dökümü (kendi dökümhane ₺120k/12 gün %8 boşluk riski; dışarıdan ₺300k/20 gün %25; boşlukta +₺40k/120k ve süre %60 tekrar; döküm simülasyonu AR-GE'si riski %20 azaltır) → Hassas işleme (hassas bölüm + boşta 5 eksen tezgâh; süresince `m.atRezerve` ile normal işe, FM atamasına, teklif üretimine ve proje işlerine verilmez; arızalıysa durur) → Kontrol ünitesi (Nordtakt ₺350k/8 gün güvenilir; AT-Kontrol ₺250k/35 gün, `S.at.atKontrol=true` = 2. parça avantajı) → Montaj (yeni "Montaj hattı" bölümü ₺180k, `TESIS_BOLUMLERI.montaj`, ve **Montajcı** personeli: aday havuzuna gelir, `AT_MONTAJCI`; 1 kişi 1x, 2 kişi 1,6x, 3+ 2x) → Test (ölçüm odası = geçerli ölçüm kalibrasyonu; %35 titreşim riski, titreşim AR-GE/Nordtakt/çizimle düşer; revizyon +₺40k/6 gün) → CE denetimi (ISO hazırlık puanı ± rastgele, Nordtakt +4, revizyon -3, ≥60 geçer; kalırsa ₺40k/12 gün).
- **Tören:** son aşamada prototip `vm600yn` ("Anadolu Tezgâh VM-600 Yeni Nesil", `MAKINELER`, gorsel 'anadolu', mağazada yok) boş yere kurulur (yoksa kartta "Prototipi kur"), itibar +5; `torenBekle` ile pencere (`attoren`) açılır: eski VM-600 ve yeni tezgâh yan yana (`ART.atTorenSvg`), defterin son notu; kartta "Töreni yeniden gör".
- **Görseller (artat.js, `Object.assign(ART, …)`):** `atProtoSvg` (mavi kopya prototip), `atMontajSvg` (montaj hattı, 2. parçada kullanılacak), `atTorenSvg`, `atOnTezgah`.
- **Test menüsü:** "Anadolu Tezgâh aşamasından başla" (`atTestKur`: ₺30 Mn, ISO, AR-GE+tasarım uzmanı, hassas bölüm, 5 eksen tezgâh, ölçüm).
- **Test:** t600 (kayıp/yeniden ihale/kazanma, tam proje, rezervasyon), t601 (revizyon, CE kalma, gövde boşluğu, durma); ux s600 390/360 taşan 0. Not: yalnızca bir 5 eksen tezgâh ayrılır (hassas bölümdeki diğer makineler ayrılmaz).

## Anadolu Tezgâh — 2. parça: tezgâh üreticisi (js/anadolu2.js)
- **Modeller (`AT_MODELLER`):** VM-600 Yeni Nesil (prototip bitince), AT-1000 (3 eksen), AT-3+2, AT-5X; son üçü AR-GE "kendi" dalında (`at1000` → `at32` → `at5x`, `a.at:true`; ilk tezgâh bitmeden başlamaz; `argeEngeli` yamalı). `MAKINELER` içinde `at1000/at32/at5x` (gorsel 'anadolu', satin null). Maliyet/satış: 36k/58k, 58k/95k, 80k/125k, 150k/230k (piyasa: Formosa 48k, Takumi 3+2 120k, TX-5 260k).
- **Üretim hattı:** Ofis > "Tezgâh üretimi". Üretim emri (+1/+3, sıra en çok 12). Kapasite = montajcı × 2 (en çok 8). Zincir: Döküm (kendi dökümhane hazırsa 5 gün, değilse dışarıdan 9 gün ve maliyet +%25) → İşleme (hassas bölüm 5 gün, yoksa dışarıda 8) → Montaj (4 gün; hız montajcı sayısına göre 1/1,4/1,8/2x). Birim maliyeti hatta girerken kasadan düşer. AT-Kontrol seçildiyse maliyet -%12. Hattan inerken kusur olasılığı %10 (ölçüm odası -4, kalite teknisyeni -2, CMM AR-GE -3, AT-Kontrol -2 puan); kusurlu tezgâh stokta ayrı durur, maliyetin %25'iyle düzeltilir.
- **Satış:** (1) "Atölyeme kur": stoktaki tezgâhı maliyetine kendi boş yerine kurar (ana tesis). (2) Sipariş: `S.at.siparis`, sanal rakip firmalardan (sıralamadaki TR firmaları) 1–4 adetlik, 18–36 gün süreli; "Stoktan teslim et" anında ödenir, `ofisGelir('cnc')`. Sıklık ve fiyat marka itibarına bağlı. (3) Fuar (₺250k, dış ticaret uzmanı gerekir, 180 günde bir): 90 gün Avrupa (AB firmaları) euro siparişi gelir; teslimde günün kuruyla TL. (4) Marka itibarı `markaIt` 0–100: sağlam teslim +1 (ihracat +1,5), hızlı servis +2, geç servis -0,3/gün, tazminat -4, fuar +4.
- **Satış sonrası:** her satılan tezgâh 360 gün garantili (`S.at.satilan`), günlük arıza olasılığı 0,07% (kusurluysa 8x). Talep (`S.at.servis`) için kapasite = Servis Teknisyeni sayısı + servis noktası sayısı; ziyaret ₺5.000, 3 gün (şehirde servis noktası varsa 1 gün). 7 günden uzun bekleyen itibar kaybettirir, 20 günde ₺25.000 tazminat. Servis noktası ₺150k + ayda ₺10k (en yoğun 8 şehir, sıralamadaki firma dağılımından).
- **Personel:** Montajcı ve Servis Teknisyeni aday havuzuna gelir (genel "İşe al" akışı). Fabrika müdürü varsa eksik montajcı/servis teknisyenini kendisi alır (`atYonetim`, 5 günde bir). Genel müdür en çok 20 günde bir öneri verir (üretim emri, stok birikti, fuar, servis noktası, yeni model araştırma).
- **Rozetler ve liste:** "100. tezgâh satıldı", "Türkiye'nin en büyük tezgâh üreticisi" (yıllık ≥25 adet ve TR 1.), "Avrupa'da ilk 10 tezgâh üreticisi" (yıllık ihracat ≥10 ve AB ≤10); ödül para+itibar. "Tezgâh üreticileri" (12 TR + 15 AB sanal üretici, yıllık satış, her yıl ±büyür) Ofis > Sıralama kartının altında (`siraOfisKarti` sarıldı).
- **Müze:** Anadolu Tezgâh kartında (prototipten sonra). Parçalar (eski çizim şart) ₺55k toplam + usta ₺30k + 30 gün; baban VM-600'ü atölyede ve boşta olmalı (restorasyonda `atRezerve`). Bitince tezgâh atölyeden çıkar (giriş holünde sergilenir), itibar +2, personel moral +5 bir kerelik, sonra her ay +1 (kalıcı).
- **Görseller:** `atMontajSvg` (üretim kartı), `atMuzeSvg` (müze). **Test menüsü:** "Tezgâh üreticisi aşamasından başla" (`atTest2Kur`).
- **Testler:** t610 (üretim zinciri, kusur, kendine kurma, sipariş, fuar+euro, servis/tazminat, rozet, müze, model açılışı, 20 gün genel akış hata 0), t600/t601 (1. parça) yeniden geçti; ux s610 390/360 taşan 0.
- Sınırlar: tek ana tesiste üretim; satış sonrası arıza yalnızca servis kuyruğunda modellenir (müşteri tezgâhı oyun içinde çizilmez); rakip üretici listesi basit yıllık rastgele büyür; yalnızca bir 5 eksen tezgâh proje için ayrılır.

## Yayın uyumluluğu (js/yayin.js, data.js, ads.js)
- **YAYIN_MODU (data.js):** tek anahtar. `true` olunca: `TEST_MENUSU_ACIK=false` (test menüsü, TEST rozeti, `testHile` hileleri), "Kaydırma hata ayıklama" ayarı/kutusu kapanır, sahte reklam çalışmaz (`reklamSunulur()`), reklam düğmeleri ve "Bugünkü hak" satırları gizlenir (`body.yayin-modu` CSS; `REKLAM_GERCEK=true` olursa reklamlar geri gelir). Şu an `false` (geliştirme). **Mağazaya çıkarken `true` yap.**
- **Hesabımı ve verilerimi sil:** Ayarlar > Gizlilik ve veriler. İki adımlı onay penceresi → `hesapSil()`: önce `HESAP_KAYNAK.sil(oyuncuKodu)` (şimdilik yerel, `true`; sunucuya geçince Promise<bool> döndür), başarısızsa yerel kayıt durur ve hata gösterilir; başarılıysa `SIRA_KAYNAK.oyuncuSil` / `HEDIYE_KAYNAK.oyuncuSil` (boş kancalar) çağrılır, `YAYIN_ANAHTARLAR()` içindeki tüm localStorage anahtarları (kayıt, oyuncu kodu, reklam izni, rapor kuyruğu) silinir, oyun sıfırlanır (yeni oyun şehir seçimi). Yeni localStorage anahtarı eklersen `YAYIN_ANAHTARLAR`'a yaz.
- **Firma bildirme:** Sıralamadaki her rakip satırında "Bildir" (sebep: uygunsuz ad / hile şüphesi / diğer). Kayıt `S.raporlar` ({id, firma, bolge, sebep, gun, tarih, bildiren(oyuncu kodu), gonderildi}); aynı firma+sebep bir kez. `RAPOR_KAYNAK.gonder(rapor)` arayüzü (şimdilik false → kuyrukta kalır); her gün `raporGonder()` yeniden dener.
- **Bağlantılar:** `YAYIN_LINKLER {gizlilik, kvkk, iletisim, hesapSilme}` data.js'de, şimdilik boş ("Yakında" görünür). Doldurunca Ayarlar'da "Aç" bağlantısı olur.
- **Reklam izinleri (ads.js, yer tutucu):** `REKLAM_IZIN`, `reklamRizaGerekli/Iste` (Avrupa UMP/CMP), `reklamIzlemeGerekli/Iste` (iOS ATT), `reklamIzinleri()` ilk reklamdan önce sırayla çalışır; şimdi hepsi "gerekmiyor" döner. Gerçek AdMob bağlanırken burayı doldur.
- **Hediye güvenliği:** `hediyeIcerikGuvenli` (yayin.js): yalnız para/itibar/uc/makine/robot/reklam/rozet; fiyat/ödeme/premium/ürün alanı olan ya da bilinmeyen türlü içerik kutuya girmez (`hediyeKutuyaEkle`). Oyunda zaten uygulama içi satın alma yok; hiçbir kod ücretli bir şey açmaz.
- **Testler:** t620 (güvenlik süzgeci, rapor, hesap silme başarılı/başarısız, bağlantılar), t621 (YAYIN_MODU=true kopyasında test menüsü/hile/reklam kapalı), ux s620 (yayın modunda 390/360 taşan 0).

## Yayın öncesi kontrol listesi
- [ ] `YAYIN_MODU = true` yap, sürümü artır, yayın modunda tüm akışı bir kez elle dene.
- [ ] **Gizlilik politikası** yaz ve yayınla; adresini `YAYIN_LINKLER.gizlilik`'e yaz (mağaza formlarında da bu adres istenir).
- [ ] **KVKK aydınlatma metni** (veri sorumlusu, işlenen veri: oyuncu kodu/oyun kaydı/reklam kimliği, amaç, haklar, başvuru yolu) → `YAYIN_LINKLER.kvkk`.
- [ ] İletişim adresi/e-posta → `YAYIN_LINKLER.iletisim`.
- [ ] **Hesap silme web sayfası** (uygulama dışından da silme talebi; Google Play ve Apple zorunlu tutar) → `YAYIN_LINKLER.hesapSilme`; sunucu gelince `HESAP_KAYNAK.sil` ile bağla.
- [ ] **Mağaza veri formları:** Google Play "Veri güvenliği" ve Apple "App Privacy" (toplanan veri: oyuncu kodu, oyun kaydı, reklam kimliği/kullanım verisi; paylaşım: reklam ağı; silme yolu).
- [ ] **Gerçek AdMob:** hesap, uygulama/reklam birimi kimlikleri, `showRewardedAd` içine SDK, `REKLAM_GERCEK = true`; test kimlikleriyle dene, yayında test reklamı kalmasın.
- [ ] **Avrupa rıza penceresi (UMP/CMP)** ve **iOS izleme izni (ATT)**: `ads.js` yer tutucu adımlarını doldur; Info.plist kullanım açıklaması.
- [ ] **Apple ile giriş** (hesap/sunucu girişi eklenirse Apple kuralı gereği zorunlu) ve hesap silme akışına bağla.
- [ ] **Yaş derecelendirmesi** (IARC / Apple yaş anketi): şiddet yok, simüle kumar yok, reklam var, kullanıcı içeriği var (firma adı + bildirme) → buna göre cevapla.
- [ ] Kullanıcı içeriği: firma adı süzgeci + bildirme var; sunucu sıralamaya geçince `RAPOR_KAYNAK` ve yönetici inceleme sürecini kur.
- [ ] Hediye kodlarındaki test kodunu (`HOSGELDIN`) ve örnek "Yılbaşı hediyesi"ni yayın öncesi gözden geçir.

### Hesap silme onayı (güncelleme)
- 1. pencere: silinecekleri somut gösterir (firma adı, oyun günü, şirket değeri, tesis sayısı, rozet sayısı) + "Bu işlem geri alınamaz"; büyük öne çıkan "Vazgeç", küçük kırmızı "Devam et".
- 2. pencere: kutuya "SİL" (büyük/küçük harf, İ/I fark etmez) yazılmadan ve 5 sn geçmeden silme düğmesi kapalı (`hesapSilHazir`; düğme 250 ms'de bir güncellenir; eylem de aynı koşulu kontrol eder). Vazgeç büyük ve öndedir; pencere dışına dokunma iptal eder; geri tuşu (`popstate`) iptal eder. Test: t622; ux s630 390/360 taşan 0.

## Vardiya sayımı ve dengeleme düzeltmesi (yonetim.js, mudur.js)
- **Kök neden:** Haftalık rotasyon (`ekipDondur`) yalnızca iki vardiyası da dolu makineleri ve makinesiz yedekleri çeviriyordu; tek slotlu makinelerdeki operatörler yerinde kalıyordu. Ekip bütün olarak dönmediği için Pazartesi sayılar kayıyordu (31/14 → 21/25). Müdürün dengelemesi günde yalnız 1 kişi kaydırıyordu.
- **Sayım:** `kadroMevcut()` yalnız Operatör ve 5 eksen operatörünü, KAYITLI vardiyasına (`p.vardiya`) göre sayar (kalıpçı, robot teknisyeni, montajcı, servis sayılmaz). Mesaide olma, yerine geçme, makinede olup olmama etkilemez. Kayıtlı vardiyayı yalnız şu yerler değiştirir: manuel `vardiyaDegistir`, rotasyon, dengeleme.
- **Rotasyon:** önce `vardiyaDengele`, sonra bütün operatörler ve bütün makine slotları yer değiştirir (ekip bütün). Küçük vardiya büyüğün %60'ından azsa (örn. gece boş) o hafta ekipler dönmez ve bildirimde yazar.
- **Dengeleme:** `vardiyaDengeOneri()` (bir vardiyada fazla + diğerinde eksik → kaydırılacak kişi sayısı). Fabrika müdürü (ya da yetkisi açık sorumlu, ya da şube müdürü) günlük kendisi kaydırır; yetki yoksa Personel ihtiyacı kartında "Gündüzden N kişiyi geceye kaydır" düğmesi (`vardenge`) ve 7 günde bir öneri çıkar. Önce makinesiz yedekler, sonra en düşük seviye; kilitli atamalar korunur.
- **İşe alım:** yalnız şirket genelinde toplam eksik varsa ve vardiya dengesizliği yoksa (kadro eksiği kuralı).
- **İşten çıkarma önerisi:** toplam fazlalık (1 kişi tolerans) 7 gün kesintisiz sürmeden çıkmaz (`S.kadro.fazlaBas`); önerilen kişi sabittir (`S.kadro.fazlaKisi`: makinesiz operatör, en düşük seviye, en yeni).
- **Test (t700):** 20 makine, gerek 22/22; MOD fm/sor/acik × bozuk (37/9) / dengeli (22/22), 30 gün, her saat kayıtlı sayı. Dengeli başlangıçta sayı hiç değişmedi (22/22). Bozuk başlangıçta ilk gün 24/22'ye dengelendi; sonra yalnız Pazartesi günleri 24/22 ↔ 22/24 (toplam 46, 1 kişi fark). Hata 0. t40/t302/t450 hata 0. ux s700 390/360 taşan 0.

## 5 eksen operatörü atama kuralı (mudur.js `vardiyaAta`, yonetim.js)
- **Eski davranış:** Elle atamada 5 eksen tezgâhına yalnız 5 eksen operatörü; 5 eksen operatörü 3 eksene de atanabiliyordu. Otomatik atamada artan uzman operatörler genel havuza karışıp 3 eksene gidiyor ve "sabit" sayıldığı için 5 eksen tezgâha iş gelse bile geri dönmüyordu. 3+2 tezgâhta uzman önceliği yoktu.
- **Yeni sıra:** (1) işi olan 5 eksen tezgâh, (2) işi olan 3+2 tezgâh → 5 eksen operatörü; (3) normal operatörler kalan makineleri doldurur (önce işi olanlar); (4) normal operatör yetmeyen/raporlu-hasta-kursta olan işli makineye artan 5 eksen operatörü geçici gider (3 eksen, köprülü dahil); (5) kalanlar boş 5 eksen/3+2 tezgâhta bekler. "İş var" = `atamaOzelHazir` (işi var, arızalı/bakımda değil, proje için ayrılmamış).
- 5 eksen operatörü hiçbir atamada "sabit" sayılmaz (kilit hariç): her atamada yeniden yerleşir. Saatlik `uzmanGeriDon()`: 5 eksen/3+2'de işli ve operatörsüz tezgâh varsa ve o vardiyada 3 eksende çalışan/boşta uzman varsa hemen yeniden atama yapar (kendi makinesine döner). Uzun süre hasta/rapor/kursta olan normal operatörün makinesi de günlük atamada yeniden dağıtılır. Normal operatör 5 eksene atanamaz (değişmedi).
- **Vardiya atamaları tablosu:** 5 eksen operatörü 3 eksende/köprülüde ise adının yanında küçük "5X" etiketi. `uzmanTakip()` günlük sayar (`p.disiBas`); 7+ gün sürerse müdür/sorumlu 14 günde bir "5 eksen operatörü boşa harcanıyor, 5 eksen iş alalım ya da operatör azaltalım" önerir.
- **Kadro sayımı:** 5 eksen operatörü kendi vardiyasının sayısına dahil (değişmedi).
- Test: t710 (A tam iş; B normal raporlu; G uzmanlar 3 eksende kapatır → 5 eksen işi gelince geri döner, arızada tekrar 3 eksene; E normal operatör 5 eksene atanamaz; H 7+ gün öneri), t700/t40/t302/t450 hata 0, ux s710 390/360 taşan 0.

## Fazla personel ve tazminat (js/tazminat.js, sabitler data.js `TAZMINAT`)
- **Tüm işten çıkarmalar** (`personelcikar, sorumlucikar, camcicikar, dokumcikar, oficikar, fmcikar, gmcikar, kalipsorcikar, mudurcikar, kalitekadro`) artık `cikarAc([...])` ile onay penceresine gider; ham çıkarma fonksiyonları (`personelCikar` vb.) `tzHam` içinde, onaydan sonra çağrılır. Yeni bir çıkarma yolu eklenirse bunun üzerinden geçmeli.
- Kıdem: `iseGun` (personelOlustur'da damgalanır; diğer görevliler günlük `tzDamga` ile; eski kayıtlarda varsayılan 180 gün kıdem). 1 oyun yılı = 360 gün. İlk 60 gün deneme: tazminat/ihbar yok. Kıdem = yıl × aylık brüt maaş (maaş `KIDEM_TAVAN` ile sınırlı, küsurat orantılı, 1 yıldan azsa yok). İhbar: <0,5 yıl 2 hf, <1,5 yıl 4 hf, <3 yıl 6 hf, sonrası 8 hf. İzin: yıllık 14 gün × bu yıl dolan oran.
- İhbar seçimi: "peşin öde, hemen ayrılsın" ya da "ihbar süresince çalışsın" (kişi `ihbarGun` alır, morali 45'e iner, `S.tz.bekle`'ye girer, bitince kıdem+izin ödenip ayrılır; fazla/ihtiyaç sayımında artık sayılmaz).
- Etkiler: çıkarma başına kalan personelin morali -2 (en çok -8); bir ayda 10+ kişi çıkarılırsa itibar -2 ve 90 gün adaylar bir seviye düşebilir (`tzKotuAday`). Eğitme/kaydırma moral +.
- Robot sonrası fazla: `robotFazla()` = (mevcut - gerekli operatör) en çok robot sayısı × vardiya kadar. Personel ihtiyacı kartında "Robotlar nedeniyle N operatör fazla" + "Fazla personeli yönet" penceresi (toplu ve kişi kişi): robot teknisyeni kursu (12.000 ₺, 8 gün, sadece teknisyen ihtiyacı kadar), kaydırma (ihtiyacı olan şube; razı olmayabilir → `tasimaDurumu`; yoksa kalıphane/montaj hattında rol değiştirir), doğal azalma (`S.kadro.dogal`: operatör işe alımı donar, günlük %4 ayrılma, fazla bitince kalkar), işten çıkarma (tazminat özetiyle).
- Fabrika müdürü/sorumlu işten çıkarmayı ASLA yapmaz: yetki açık ve bütçe varsa kurs/kaydırma yapar (bütçeden düşer), yoksa 14 günde bir seçenek+maliyetle öneri yazar.
- Muhasebe: "Aylık giderler" kartında ayrı "Tazminat" başlığı (son 30 gün ödenen + ihbarda bekleyen); toplam satırına katılmaz (düzenli gider değil).
- Sınırlama: kaydırılan kişi kalıpçı/montajcı olur (seviye aynı kalır); yedek kadro seçeneği yok.
- Testler: scratchpad t800/t801/t802 (hesap, modal, ihbar, deneme, itibar, müdür yetkisi, doğal azalma), s800 (390/360 taşma yok).

## Robot kadrosu (js/robotkadro.js)
- `robotModu(m)`: robot hücresi sadece SERİ işte (ya da iş yokken) operatörsüz çalışır. Az adetli iş, kalıp işi, 5 eksen/3+2 makine ve köprülü tezgâhta robot devre dışı → operatör ister (`kadroGerek`, `vardiyaAta`, `makineSaat`, `makineDurum` hep `robotModu` kullanır; `robotMu` sadece "kurulu mu").
- Ayar operatörü: her vardiyada `ceil(robotModundaki makine / 3)` kişi (`p.ayar`, `ayarYenile` saatlik, boştakilerden/en düşük seviyeliden seçer). Ayar kapsamı olmayan robot gündüz başlayamaz ("Ayar operatörü yok").
- Köprülü tezgâha (kopru:true) robot kurulamaz; eski kayıtlarda varsa günlük `robotKadroGunluk` söker, ücreti iade eder.
- Durma sebebi: `robotNeden(m, gece)` (ayar yok, palet boş, gece kapalı + ışıksız yok, gece sorumlusu yok, gece robot teknisyeni yok/yetmiyor, gece ayar yok). Makine durumu, robot kartı, vardiya atamaları tablosu (kısa metin) gösterir.
- Palet: gündüz vardiyası biterken (`robotPaletGunSonu`) tam dolar; gece yetmeyecekse uyarı.
- Robot teknisyeni gece vardiyası da kadroda (`robotTeknGerek` gece/geceMevcut; müdür gece teknisyeni önerir/alır).
- `yetkiMax()` otomatik = `kadroToplamGerek()`: operatör+ayar+yedek, robot teknisyeni, CAM, kalıpçı, montaj/servis, kalite, ofis. Sınır karşılaştırması `kadroToplamMevcut()` ile (tüm roller).
- Testler: scratchpad t810 (20 robotlu 7 gün; MOD=ik|yok|gece OP= TK=), t811 (modlar, ponte), s810 (390/360).

### Robot kullanım oranı (ek)
- Ayar operatörü ataması (`ayarYenile`) yalnız vardiya ataması yapan müdür/sorumlu (otomatik açıkken) ya da "Fazla operatörlerden ayar operatörü ata" düğmesiyle yapılır; hasta/raporlu ayar operatörünün yerine hemen başkası atanır. Yetmezse normal kadro eksiği kuralıyla işe alınır (otomatik sınır artık rol bazlı eksiği engellemez; sadece elle girilen sınır tüm rolleri sayar).
- Seri işte program bir kez yazılır (`o.seriProg`); parti bitip makine boşalınca `robotIsDagit` (saatlik) programı hazır seri işi beklemeden boş robotlu makineye verir.
- Ayar operatörü paleti %20'nin altına inince makineyi durdurmadan doldurur.
- Palet geceye yetmiyorsa müdür/sorumlu üst palet önerir (`robotPaletOneri`, 7 günde bir).
- Testler: t810 (MOD=ik|yok|gece OP= TK= JOBS=), t812/t813 (gece açık, robot teknisyeni + ayar operatörü işe alımı uçtan uca).

### Ayar operatörü yedeği
- Yeni rol yok. Yedek kuralı artık robotlu makineleri de sayar: `yedekGerek(operatör isteyen makine + robot modundaki makine)` (`kadroGerek().yedek`). Ayar görevindeki operatör `yedekler()` içinde sayılmaz.
- Ayar operatörü hasta/raporlu/kursta/geç ise `ayarYenile` önce boştaki (makinesiz) operatörü ayar görevine alır; yedek yoksa makineden çekmez, kalan ayar operatörleri `AYAR_GENIS_ORAN`=5 robota kadar geçici kapsar (kapsam dışı kalan robotlar %10 yavaş, `AYAR_YAVASLAMA`). Yapısal eksikte (gerçekten az kişi) eskisi gibi makineden çeker, işe alım kuralı çalışır.
- Test: t814 (OP=12 yedekli, OP=8 yedeksiz).

## Kayıt dışa/içe aktarma ve inceleme aracı
- Ayarlar'da (YAYIN_MODU kapalıyken) "Kaydı dışa / içe aktar" (js/kayitaktar.js): dışa aktarma kaydı panoya kopyalar ve iPhone'da paylaş menüsüyle (Web Share, dosya) ya da .json indirme olarak verir. İçe aktarma: yapıştır ya da dosya seç → özet göster → onayla → mevcut kaydın yerine yazıp sayfayı yeniler. Biçim uyumsuzsa (`SURUM`) reddeder.
- `tools/kayit-incele.js`: `kayitlar/` içindeki (en yeni ya da verilen) kaydı Node'da yükler; robotlar, seri işler, ayar ihtiyacı, fazla operatör, atamayı yapan müdür/sorumlu, otomatik atama, kilitler, operatör adaylığı nedenleri, ayarYenile denemesi ve yonetimSaat hata kontrolü yazdırır. `kayitlar/*.json` .gitignore'da (kişisel veri).
- Not: ayar ataması yalnız atamayı yapan müdür/sorumlu VE "Otomatik atama" açıkken kendiliğinden çalışır; aksi halde Personel ihtiyacı kartındaki düğmeyle atanır.

## Gerçek kayıt incelemesi (gün 560): 5 eksen operatörü birikmesi ve ayar adayı (v69)
- Bulgu (kayit-incele ile): 9 tane 5 eksen tezgâh varken 61 "5 Eksen Operatörü", düz "Operatör" 0 kişi. Sebep: `personelIhtiyaci` kural 1 (5 eksen tezgâhın gündüz operatörü uzman değilse yeni uzman al / operatörü kursa gönder) mevcut uzman sayısına bakmıyordu; işi olmayan boş TX-5 tezgâhı tetiği sürekli açık tutuyor, her tur ya uzman alınıyor ya bir operatör kursla uzmana dönüşüyordu. `ayarYenile` yalnız görevi "Operatör" olanları seçtiği için aday kalmadı, fazla kişi (17) yığıldı.
- Düzeltme: `uzmanYeterli()` (yonetim.js): kayıtlı gündüz uzman + kurstaki sayısı kurulu 5 eksen tezgâh sayısına yetiyorsa kural 1 işe alım/kurs üretmez. Kural 2 (operatörsüz sıradan makine) de yalnız kadro sayısı eksikse (`km.gunduz < kg.gunduz`) operatör alır.
- Ayar adayı: `uzmanFazlaKume(v)` (robotkadro.js): vardiyadaki 5 eksen operatörlerinden tezgâh sayısını aşanlar (ayar görevlileri önce) "fazla uzman" sayılır ve düz operatör yoksa ayar operatörü olabilir (`ayarGorevUygun`); `ayarKisiler` uzmanı da sayar.
- Aynı kayıtla doğrulama (6 makine seri yapılınca): eski kod ayar 0/2 + 62. uzman önerisi; yeni kod gündüz 2/2, gece 2/2 ayar, işe alım önerisi yok.

## Gece ayar operatörü boşluğu (v70)
- Eski kayıtla (gün 560, v69 kodu) seri iş simülasyonu (2 teklif gerçek `siparisKabul` ile, 150 saat ilerletme): gündüz ayar ataması çalışıyor ama `ayarYenile` yalnız `yonetimSaat`'ten (normal mesai saatleri) çağrıldığı için seri iş akşam/gece kabul edilince gece ayar operatörü ertesi sabaha kadar atanmıyordu (g560 s24–g561 s9: gerekli 1/1, hazır 0/0) ve gece robotları ilk gece duruyordu.
- Düzeltme: `geceSaati()` içinde robot varsa `ayarYenile(); robotIsDagit();` çağrılır.
- Not: yeni seri iş makineye geçmeden önce fikstür/program (CAM) gerekir; bu gecikme ayar ile ilgili değildir.

## Atama sistemi baştan düzenlendi: tek modül js/atama.js (v71)
- Tüm atama mantığı `js/atama.js` içinde (index.html'de robotkadro.js'ten sonra; yeni JS dosyası adı yalnız harf olmalı: sürüm betiği). Eski yerlerinden kaldırıldı: mudur.js (vardiyaAta, kilit, oto), yonetim.js (uzmanGeriDon, vardiya denge, rotasyon/ekipDondur, yedek/yerineAdam, CAM kadro, yedekGerek, kalipciGerek), robotkadro.js (ayar operatörü, kapsam, robotIsDagit), seri.js (robot teknisyen kapsamı), data.js (CAM_MAKINE_ORAN).
- Kodun başında KURAL TABLOSU: `ATAMA_ORAN` (3 robotlu makineye 1 ayar, ayar eksikken 5'e kadar geçici, 4 robota 1 robot teknisyeni, 10 makineye 1 yedek, 10 makineye 1 CAM), `ATAMA_KURAL.rol` (rol x makine türü normal/3+2/5 eksen/köprülü/robot seri/robot seri değil), `ATAMA_KURAL.oncelik` (sıra). `atamaIzin(p,m)` vardiyaAta'da tablodan okur; sabitler (ROBOT_AYAR_ORAN, ROBOT_TEKNISYEN_ORAN, CAM_MAKINE_ORAN) tablodan türetilir.
- `atamaSaat()` her oyun saati (saatIlerlet, S.saat++ sonrası; gündüz, gece, mesai dışı): ayarYenile + robotIsDagit + uzmanGeriDon + `atamaKontrol()`.
- `atamaKontrol()` (S.atama kaydı: sorun/duzelt/cozumsuz, bugun, son[40]): (1) aynı kişi iki yerde / vardiyasına uymayan slot / robot modundaki makinede operatör, (2) ayar operatörü makinede ya da ihtiyaç yokken işaretli, ayar eksikse atar yoksa sebebini yazar, (3) robot teknisyeni/ayar kapsam haritası (`robotKapsamHaritasi`, p.bakar): kişi başı sınır aşımı, hiçbirine atanmamış, kapsamsız robot, (4) operatör isteyen işli boş makine varken aynı vardiyada boşta uygun kişi: vardiyaAta ile atar, atayamazsa nedenini yazar. Çözülemeyen aynı sorun günde bir kez yazılır.
- "Neden boş?": `atamaNeden(m, v)` {kisa, tam, ton}: İş yok, Operatör yok / 5 eksen yok, Bakımda, Arızalı, kapalı (gece), Robot (ayar kapsamında), Tekn. yetersiz, Oto. kapalı, Müdür yok, Atanıyor. Vardiya atamaları tablosunda hücre ve sorunlu satırda tam cümle (.atama-n); Personel sekmesinde yeni "Robot teknisyeni ve ayar kapsamı" kartı (`atamaRobotKarti`) ve tabloda "Tutarlılık kontrolü" satırı; robot makine sheet'inde bakan teknisyen/ayar adları.
- Bulunan gerçek hata (gerçek kayıt, gün 560): bir makine robot moduna geçince eski operatörü makinede hayalet kalıyordu; vardiyaAta robot modundaki makineleri atlayıp o kişiyi havuzda sayıyor, kişiyi başka makineye de atıyor, sonra "aynı kişi iki yerde" temizliği gerçek makineyi boşaltıyordu. Düzeltme: vardiyaAta robot modundaki makinenin slotunu temizler, kontrol de bunu yakalar.
- tools/kayit-incele.js: yeni 9. bölüm (atama kontrolü, çözülemeyen sebepler, sorunlu boş makineler).
- Test: t900 (CITY, KIND=10|20r, GUN): 4 şehir x 10 makine / 20 robot; gun7.js (gerçek kayıt 7 gün, eski/yeni karşılaştırma); UX s830 (390/360 taşan 0).

## Robotlar 7/24: ışıksız üretim, otomatik besleme, kardeş takım, nöbetçi teknisyen (v72)
- Gün uzunluğu: ışıksız üretim araştırması (AR-GE `isikkapali`) var ve robot modunda işli robot varsa gün 24 saat sürer (`gunSonuSaati()` = mesaiBas+24). Akşam (mesai bitişi-22) `robotAksamSaati()`, sabah 06-08 `geceSaati()` içinde yalnız robot hücreleri çalışır; insan vardiyaları değişmez. Işıksız yoksa eski davranış: robot yalnız o saatte vardiyada robot teknisyeni + ayar operatörü varsa çalışır (gece vardiyası açık olmak zorunda değil, ışıksızda). Mesai saatlerinde (08-17) robot yine ayar operatörü ister.
- Hafta sonu: oyunda hafta sonu tatili yoktur (insan vardiyaları 7 gün çalışır); hafta sonu normal gün sayıldı. Bu yüzden "Cuma uyarısı" yerine her gün mesai bitişinde mevcut palet uyarısı çalışır (gözetimsiz pencere: ışıksızda mesai bitişinden sabaha kadar).
- Palet: standart/büyük palet bitince robot durur ("Palet boş"); "Otomatik besleme" paleti %20'nin altına inince kendi dolar (gece/gözetimsiz dahil), `robotPaletGunSonu` otomatik beslemede uyarı vermez.
- Kardeş takım magazini (`m.robot.kardes`, 38.000 TL, robot başına, Mağaza ve robot kartında): gözetimsiz saatte uç ömrü <= %8 olunca makine yedek uca kendisi geçer (stoktan düşer, `kardesSay`). Yoksa robot durur ("Uç bitti, kardeş takım yok"); stokta uç yoksa "Uç stoğu yok". Gözetimli saatte ayar operatörü ucu değiştirir (o saat kaybolur).
- Sıkışma: gözetimsiz çalışan robotta saatlik `ROBOT_SIKISMA_OLASILIK` (kapsamsızsa x1.5). Gözetimli saatte teknisyen açar (1 saat); gözetimsizde nöbetçi gelene ya da gözetimli saate kadar durur.
- Nöbetçi robot teknisyeni (`S.nobet`, atama.js bölüm M): Mağaza'da robot teknisyeni seçilir, 900 TL/gün nöbet ücreti. Gözetimsiz saatte sıkışma / bitmiş uç / küçük arıza için 1-2 saatte müdahale (en çok 2 müdahale/saat); büyük arızaya bakmaz. Nöbetçi hasta/yoksa robot sabaha kadar durur. Müdür yetkisi açıksa (pYetki.acik + bütçe) nöbetçiyi kendisi atar (gece teknisyeni öncelikli), değilse 14 günde bir öneri yazar. `robotNobetSaat()` atamaSaat içinde.
- Göstergeler: her robot için günlük 24 saatlik kayıt (`m.rbIst`, kod: c çalıştı, a ayar, t teknisyen, p palet, u uç, s sıkışma, z arıza/bakım, i iş/seri yok, v vardiya/gözetim yok, d diğer; son 8 gün). Robot kartında "Son 7 gün çalışma oranı: %xx (168 saatin xx'i)" + durma sebepleri dökümü, "7/24 için Işıksız üretim araştırması gerekli" uyarısı; Atölye ekranında "Robotlu bölüm 7/24" satırı (`robotAtolyeSatiri`); Personel > robot kapsam kartında nöbetçi. Tamamlanmış günler sayılır.
- Elektrik/bakım: gözetimsiz saat başına ek elektrik ve aşınma (`robotHazirla`) mevcut mantıkla, artık akşam/sabah saatlerinde de işler.
- Sınırlar: şube (ikinci tesis) gece simülasyonu (`sube.js`) akşam/sabah robot saatlerini ayrıca işlemez; elektrik kesintisi tüm robotları aynı anda durdurur (ortalamada gürültü).
- Test: t910 (CFG=ik,oto,kar,nob,gece; GUN, WARM) 20 robot 14 gün; paralel çalıştırıp karşılaştırma. UX s840 (390/360 taşan 0).

## Robot sayısı ihtiyaca göre (v73)
- `robotkadro.js` sonundaki yeni bölüm. **Sınır:** `S.robotOran` (varsayılan %25, adım 5) → `robotLimit()` = max(1, floor(makine × oran)). Mağaza > Robot hücresi ve Ofis > Ayarlar'da +/− ile değişir (tesis başına, çünkü `S` tesise özgü). `robotKur` sınır dolunca reddeder; kopya planı (`odendi`) sınırı atlar; eski kayıtlardaki fazla robot sökülmez, sadece yenisi kurulamaz.
- **Uygunluk:** `robotKurEngeli` köprülü + 5 eksen (`makineDef.uzman`) engeller. `robotKadroGunluk` mevcut 5 eksen/köprü robotlarını tam iadeyle söker.
- **İhtiyaç:** `robotIhtiyac()` aktif seri işler (kalan adet / kalan gün), seri teklifler ve sözleşme şablonlarından 7/24 (ışıksız yoksa mesai saati) makine-eşdeğeri toplar, verim %80. `seriFmYonet` (müdür) sadece eksik kadar öneri yapar, fazla robot varsa "N robot yeterli, N+1. robot boşta kalır" der; genel müdür `tip:'robot'` önerisi (yalnız ihtiyaç > mevcut ve sınır uygunsa).
- **30 gün:** `m.rbAy=[{g,c}]` günlük çalışma saati; `robotAyOzet` ≥14 tamamlanmış gün olunca oran gösterir; <%30 ise "az kullanılıyor, sökülebilir" (kartta + 30 günde bir bildirim).
- **Robotu sök:** `robotSok` bedelin %50'si (hücre + palet yükseltmeleri + kardeş takım) iade; iki adımlı onay (`UI.sokOnay`). Başka makineye taşıma yapılmadı.
- Yerleştirme önceliği zaten `seriMakineSirala`'da (seri → robotlu, diğerleri robotsuz önce).
- Testler: scratchpad t920 (sınır/engel/ihtiyaç/sök/az kullanım), UX s850 390/360 temiz.

## Hafta sonu, şubelerde akşam/sabah robot saatleri (v74)
- **Hafta sonu** (game.js, `mesaiBitisSaati` artık güne bağlı; takvim `haftaGunu()` = (gün-1)%7, gün 1 Pazartesi): Pazar insan vardiyası yok, Cumartesi 08-13. `S.mesai.hsAcik` (Ofis > Vardiyalar > Hafta sonu kartı) açıksa Cmt 13:00 sonrası, Pazar ve hafta sonu geceleri 18:00'e kadar çalışılır: ücret `HS_UCRET_CARPANI`=2 (normal fazla mesai 1.5), her çalışılan hafta sonu günü moral `-HS_MORAL_DUSUS`=4 (`p.hsBugun`, `moralGunluk`). Tesis başına.
- İnsan geceleri: `insanGeceVar()`; Cmt/Paz gecesi yalnız hsAcik ile. `geceSaati` hafta sonu yalnız robot makinelerini çalıştırır. Gündüz durumu "Hafta sonu tatili".
- **Robotlar:** ışıksız üretimle 7/24 kurallarıyla (gözetimsiz) hafta sonu çalışır. Işıksız yoksa `robotNedenTemel` → `haftasonu` sebebi. Cuma mesai bitişinde (`robotPaletGunSonu` → `robotHaftaSonuKontrol`) müdür palet (Cmt 13:00-Pzt 08:00 = 43 saat), uç (kardeş takımsız), nöbetçi ve ışıksız durumunu denetler ve uyarır; her şey yolundaysa "Cuma kontrolü tamam" der. `robotGozetimsizSaat()` Cumartesi 43 saati sayar (palet-yetmez uyarısı).
- **Denge:** hafta sonu kaybı normal saatlere yedirilir (`haftaDenge`: gündüz ×1.27, gece ×1.4; fazla mesai/hafta sonu mesaisi saatlerinde ×1; gözetimsiz robot gecesinde ×1) → haftalık üretim 7 gün çalışan haftayla aynı. CAM programlama süreleri de aynı çarpanla. Kabul edilen normal işin teslimi `teslimSuresiAyarla` ile hafta sonu günleri kadar uzar (seri işler hariç). Ölçüm (insan makineleri, 6 hafta): hafta toplamı eski sürümün ~%95'i.
- Üst barda günün kısa adı (Pzt..Paz), hafta sonu "tatil" / "hafta sonu mesaisi" etiketi.
- **Şubeler** (sube.js `subeUretim`): akşam (mesai bitişi-22) robot saatleri (`robotAksamSaati`), 06-08 sabah robot saatleri, `robotIstatSaat`, `robotPaletGunSonu` ve `atamaSaat` (ayar operatörü/robot işi dağıtımı; eskiden şubelerde hiç çalışmıyordu) artık şubede de işlenir. `subeIsiksizVar()` ana tesiste robot yoksa bile gün 24 saat sürer.
- **t700 "fm bozuk":** hata değildi; test çıktısının başlığı (`MOD ORAN`) yani "fm modu, bozuk dağılım" senaryosu. Sonuç satırında hata 0, vardiya dağılımı 37/9'dan 24/22'ye bir günde dengeleniyor; haftalık rotasyonda 24/22 ↔ 22/24 gidip gelmesi tasarım (gerek 22/22, 46 operatör).
- **kayitlar/kayit.json** silinmemiş (324 KB, 22 Aralık 19:40); `gun7.js` testi göreli yolla çağrılınca bulamadı. Mutlak yolla çalışıyor.
- Testler (scratchpad): t930-t935 (hafta sonu, Cuma kontrolü, şube robotları, süre tablosu), UX s860 390/360.

## Tek işe alım ekranı (v75)
- Yeni dosya `js/isealim.js` (modal `UI.modal={tip:'isealim'}`, durum `UI.ia`). Personel ekranında yalnızca üstte "İşe al · N eksik" düğmesi kalır (`iaGirisDugmesi`); eski aday listeleri (Operatör/5 eksen/robot/kalıpçı/montajcı/servis, stajyer, döküm, ofis, CAM, kalite "İşe al" düğmeleri) kaldırıldı. Yönetim rolleri (müdür, vardiya sorumlusu, kalıphane sorumlusu, İSG, genel müdür) kendi bölümlerinde işe alınır.
- **Üst özet:** `iaEksikler()` yalnız eksik rolleri listeler (operatör gündüz/gece [ayar ihtiyacı dahil], CAM, 5 eksen, kalıpçı, robot teknisyeni, zorunlu döküm rolleri, uzmansız açık ofis departmanı); her satırda "Adayları gör" (rol + vardiya filtresi). Eksik yoksa "Kadro tam". "Eksikleri doldur" → `iaDoldurPlan` her eksik için en uygun adayı seçer, toplam aylık maliyeti onay panelinde gösterir, onayda `iaDoldurUygula`.
- **Filtreler** (yatay kaydırmalı çipler): rol (Tümü/Operatör/5 eksen/Ayar/Robot tekn./CAM/Kalıpçı/Montajcı/Servis/Kalite/Ofis/Stajyer/Döküm; yalnız ilgili olanlar), tesis (şube varsa; aday havuzu tesise bağlı, işe alım `subeIcinde` ile o tesiste yapılır), vardiya (işe alımda varsayılan), sıralama (en uygun = seviye/maaş, en ucuz, en tecrübeli). Varsayılan rol: ilk eksik rol. "Ayar" filtresi operatör adaylarını gösterir (ayar görevi sonradan atanır).
- **Kart:** sabit 80 px: ad, maaş, rol · seviye, en çok 2 etiket (özellik + "Gece uygun"/"Tecrübeli"/"Uygun fiyat"), roldeki en uygun adayda "Önerilen". **Ayrıntı:** alttan panel (tecrübe, maaş, başlama "Hemen", özellik, tesis, gündüz/gece, İşe al). Yenileme satırı "Yeni adaylar N gün sonra" + İK varsa "İK sayesinde +N aday". Müdür yetkisi açıksa "Müdür eksikleri kendisi dolduruyor (bütçe)" satırı.
- Gerçekte olmayanlar: "kaç günde başlar" bilgisi oyunda yok, hep "Hemen". Adayı başka tesise taşıma yok; tesis seçimi havuzu seçer.
- Test: scratchpad t940 (işe alım/doldur/şube), UX s870 390/360 (yatay çipler kaydırmalı olduğu için taşma raporunda "ia-chip" görünür, bilinçli).

## Yöneticiler işe alım ekranında (v76)
- `js/isealim.js`: ekranın üstünde "Adaylar | Yöneticiler" anahtarı (`UI.ia.grup`). Yöneticiler ayrı grup: normal listeye, rol sayılarına ve "Eksikleri doldur"a karışmaz. Roller: fabrika müdürü (`fmAl`), vardiya sorumlusu (+ikinci, `sorumluAl`), kalıphane sorumlusu (`kalipSorAl`), İSG uzmanı/OSGB/hekim (`isgEkipAyar`), kalite sorumlusu (`kaliteKadroAl('sorumlu')`), genel müdür (`gmAl`, yalnız ana tesis bağlamı), şube müdürü (`mudurAl`, şube bağlamında). Kalite mühendisi/teknisyeni normal "Kalite" rolünde kaldı.
- Açılma şartı yoksa `kilit` metinli soluk kart ("Genel müdür: en az 2 tesis gerekli (şu an 1)"); dokununca detayda şart + pasif düğme; listenin sonuna sıralanır, işe alınamaz.
- Eski bölümlerdeki yönetici işe alım düğmeleri kaldırıldı; yerine "İşe al ekranı" düğmesi (`iaYonDugme`, `isealim` + `data-g="yon"`): `sorumluAdayKartlari`, `fmBolumu`, `kalipSorKarti`, `gmAdayKartlari`, şube kartındaki müdür adayları (`isealimsube`), İSG ofis kartı (işe alınmamış ekip satırı), kalite sorumlusu kartı.
- Test: scratchpad t941 (grup ayrımı, her rolün işe alımı, şube müdürü, kilitler), UX s880 390/360.

## Stajyer sorumlusu Hamza Yiğit (v77)
- `js/hamza.js` (yeni; load sırası: isealim.js'ten önce). Sabit karakter, rastgele aday DEĞİL. Veri `S.hamza` (kökte; şubelerle ayrılmaz): `null` | `{durum:'teklif'}` | `{durum:'kadro', maas, moral, ise, zamSon, mesajSon, zamBekleyen, gunSon, gosterGun}`.
- Tetik `hamzaKontrol()`: `stajAl` (ilk stajyer), `okulProtokol`, günlük `stajGunluk`→`hamzaGunluk`, ve `yukle()` sonunda (eski kayıtta stajyer/protokol varsa sonraki açılışta). Pencere (`UI.modal tip 'hamza'`, arayuzCiz'de `hamzaModalGerek`): "Kadroya al" / "Sonra" (cevapsız kapatılırsa 3 gün sonra yine sorar).
- Etkiler (kadrodayken, tüm tesislerin stajyerlerine): tecrübe x1,3 (`hamzaXpCarpani`, stajyerSaat), acemilik olasılığı x0,6 (`hamzaHataCarpani`), mezun +1 seviye (`stajMezunSeviye`: modal, maaş, mezunKarar), okul itibarı x1,5 (günlük + mezun), hevesli/meraklı aday şansı +%15 (`stajOzellikSec`, protokolsüz de). Görev dağılımını kendisi yapar (`fmStajYonet`: Hamza varsa müdür yetkisinden bağımsız; alım yine müdürde). Stajyer kartında elle görev seçici Hamza varken gizli.
- Kalıcı: personel listesinde değil → çıkarılamaz/rakibe geçmez/emekli olmaz. Her 120 günde %10 zam ister (`hamzazam`); reddedilirse yalnız moral -8 (alt sınır 35), ayrılmaz. Maaşı (seviye 4 x şehir x 0,85) yalnız ana tesisten ödenir (`hamzaMaas` → `ekMaas`, gider kartında satır).
- Bildirim: 5+ günde bir (%50) "Hamza Usta: ..." sıcak mesajlar (stajyer adıyla); mezun olunca ayrıca. 
- Görünüm: `ART.hamza(px)` (art.js, sakallı iş tulumlu usta portresi), `hamzaKart()` Personel > Stajyerler başında ("Stajyer sorumlusu · Hamza Yiğit", "Efsane usta" rozeti `.hamza-rozet`). İşe alım ekranı Yöneticiler grubunda `iaHamza`: gelmeden kilitli kart (şart yazılı), teklifteyken "Özel karakter" adayı (hemen işe alım); şube bağlamında görünmez (ana tesiste kalır).
- Test: scratchpad t950 (işlevsel), UX s890 390/360.

## v79: s870 kesinleşti, Hamza haritada, hafta sonu robot kadrosu ücreti
- s870 'detay' adımı hatası kod hatası DEĞİL: `adayUret` sanayi sitesinde kalıpçı/5 eksen çıkarabildiği için 3 adayın hepsi operatör dışı olabiliyor (6 çalıştırmanın 2'sinde patladı). Test kurulumuna sabit Operatör adayı eklendi; düzeltmeden sonra 6/6 temiz.
- Atölye haritasında stajyer satırının başında hareketli küçük Hamza figürü (`.hamza-gez`, `ART.hamza(34)`; şubede yalnız stajyer varsa). `prefers-reduced-motion`'da durur.
- Hafta sonu mesaisi (2 kat) artık robot teknisyeni ve ayar operatörü için de işler: `robotKadroHsUcret()` (game.js, saatIlerlet içinde): robot hücresi varsa, hazır (hasta/kurs/ihbar dışı) ve o saatin vardiyasındaki kişiye saat başı maaş/AYLIK_CALISMA_SAATI x 2 yazılır, moral düşüşü (`hsBugun`) uygulanır. Makine başında zaten ücreti yazılan kişiye ikinci kez eklenmez (`ucretHs`). Sabah 06-08 saatlerinde insan olmadığı için ödenmez. Test: t960 (HS=1/0).

## Personel ekranı sadeleştirme (v80)
- `js/personel.js` (yeni): `personelSayfa()` baştan yazıldı (ui.js'teki eski kart yığını silindi; `psekme` sekmeleri kalktı). Sıra: tek satır özet + "İşe al" (`prOzet`) → 6 akordiyon (`akordiyon('personel', ...)`, varsayılan kapalı, durum `S.ayarlar.akor`'da) → "Personel listesi" (filtre çipleri bölüm/vardiya/rol + "Dikkat gerekenler" + isim arama + tek satırlık kişiler).
- Akordiyonlar eski bölümleri kullanır: Kadro (`ihtiyacKarti(true)`: yalnız eksik/fazla satırları, yetki kartı yok), Vardiya atamaları (`vardiyaAtamaKarti(true)`: otomatik düğmesi Ayarlar'a taşındı), Robot ve ayar (`atamaRobotKarti`), Yöneticiler (fmBolumu, sorumluBolumu, kalipSorKarti, GM satırı, kaliteKadroKarti), Stajyerler (Hamza kartı + stajOzet + okulKarti + stajKartlari), Ayarlar ve yetkiler (`yetkiKarti` + otomatik atama + rotasyon).
- Liste: `prKayitlar()` (personel, CAM, döküm ekibi, ofis uzmanları tek tip satır verisi), sorunlular (ihbar/rapor/hasta/kurs/geç/moral<30) başta ve tonlu; ilk açılışta en çok `PR_LIMIT`=10 satır ("Tümünü göster"). Arama kutusu listeyi doğrudan günceller (`#prListe`).
- Kişiye dokununca alttan panel (`UI.modal.tip='pdetay'`): bilgiler + vardiya değiştir, zam ver (%7, `zamKarar(id,'az')`), kursa gönder, işten çıkar; döküm/ofis kişileri için kendi işlemleri. "?" ile açılan açıklamalar (`prSoru`).
- Ölçüm (390px, 19 kişilik test atölyesi, tüm akordiyonlar kapalı): sayfa yüksekliği 9009px -> 1222px (ekran 647px: 13,9 -> 1,9 ekran). Test: scratchpad s900/s901.
- Not: Dökümhane/Ofis sekmeleri kalktı; `personeldokum`/`gitofispers` eylemleri artık listeyi o bölüme filtreler. "Kaydır" için ayrı bir eylem yok; vardiya kaydırma (`vardenge`) Kadro akordiyonunda, tek kişilik kaydırma "Geceye al/Gündüze al" ile.

## Fazla personel: tek hesap (v81)
- Hata: kart "13 fazla" derken pencere "fazla kalan yok" diyordu. Sebep: kart kadro farkından (`kadroMevcut` - `kadroGerek`), pencere ise yalnız `gorev === 'Operatör'` olan kişilerden sayıyordu; eski kayıtlarda fazlalar "5 Eksen Operatörü" (uzman birikmesi) olduğu için liste boş kalıyordu. `vardiyaDengele` de yalnız 'Operatör' kaydırıyordu.
- Çözüm (`js/tazminat.js`): `fazlaHesap()` tek kaynak (toplam = mevcut - gerekli, robot/diğer ayrımı, vardiya farkları, vardiya dengesi sonrası vardiya başına fazlalık). `robotFazla()` = `fazlaHesap().toplam`; `fazlaKisiler()` (= `robotFazlaKisiler`) sebep ne olursa olsun `kadroOperatorMu` kişileri döndürür (tezgâhsız önce, düşük seviye, en yeni). Kart (`robotFazlaKart`) ve pencere (`fazlaModalIc`) aynı sayıyı gösterir; eski "Fazla personel önerisi" bloğu (ihtiyacKarti) kaldırıldı.
- Pencere: 1) vardiya dengesi varsa önce o (`vardenge`; artık 5 eksen operatörlerini de kaydırır), 2) toplam fazlalık kalırsa toplu ve kişi başı seçenekler: diğer vardiyaya (`fazlavard`, yalnız orada eksik varsa), robot teknisyeni eğit (5 eksen kişi de olur), kalıphane/montaj/şubeye kaydır, işe alımı dondur, tazminatla çıkar. Satırda ad, rol, vardiya, seviye, kıdem, tahmini tazminat.
- Kadro kartı satırları artık ham fark gösterir (toplam ile aynı); uzun "Gerekli kadro" açıklaması tek satır + "?" (`prSoru`).
- Gerçek kayıt (kayitlar/kayit.json, gün 560): 20 makine, 61 uzman, gerekli 44 -> kart ve pencere 17 kişi fazla (önceden pencere 0). Test: scratchpad k1.js + s910.js.
- Not: ayar operatörü ihtiyacı zaten `kadroGerek` içinde sayıldığı için "ayar olarak eğit" ayrı seçenek değil; eğitim seçeneği robot teknisyenidir.
- Uyarı (test düzeneği): scratchpad'deki e11.mjs ve nt.mjs tek seferlik YAMA betikleridir (yonetim.js / DEVAM_NOTLARI'na ekler); test diye çalıştırılmamalı.

## İş–makine uyumu (v82)
- Kural tablosu `IS_UYUM` (js/atama.js): iş türü -> uygun makine türleri (tercih sırasıyla). 3 eksen iş: 3 eksen, köprü, 3+2, 5 eksen; 3+2 iş: 3+2, 5 eksen; 5 eksen iş: yalnız 5 eksen; köprü iş: yalnız köprü. `makineUygunIs` (game.js) bunu kullanır; robot dağıtımı, sorumlu iş atama, şube aktarma ve elle atama hep aynı kapıdan geçer. Elle atama reddinde sebep `isUyumMesaj` ile yazılır.
- Öncelik: `isMakineEsle` (sorumlu iş atama) tam uyumlu çifti önce seçer; 5 eksen makine ancak bekleyen 5 eksen/3+2 iş yoksa 3 eksen iş alır. Devam eden iş kesilmez, makine boşalınca sıradaki uygun iş (5 eksen önce) gelir.
- Maliyet: `IS_MAKINE_MALIYET` (eks3 0, köprü 0.05, 3+2 0.04, 5 eksen 0.08). Üst makinede yapılan normal iş için `parcaBitti` her parçada birim fiyatın farkı kadar ek gider yazar (`o.ustMal`); iş kartında "5 eksende yapılıyor · +%N maliyet" etiketi.
- Kuyruk: `turKuyruk` 3 eksen kuyruğu 5 günü aşınca fazlayı boş 3+2/5 eksen kapasiteye taşır (en fazla `TUR_TASMA_PAY`*5 gün); 5 eksen ve köprü işi asla taşmaz. `turSecim` teklif kabulünde kullanılır (`sorumlu.js`).
- Sınırlar: köprü "boyut uygunsa" için boyut modeli yok; her normal 3 eksen iş köprüye girebilir. Telefonda denenmedi; node + headless Edge (390/360) test edildi.

## Robot düzeni sadeleştirme (v83)
- Robotlu makine sınırı artık TESİS BAŞINA SABİT 2 (`ROBOT_SINIR_VARSAYILAN`, `robotLimit()` js/robotkadro.js; yüzde ayarı kalktı, `S.robotOran` artık okunmuyor). Oyuncu Ayarlar/Mağaza'daki −/+ ile değiştirir (`S.robotSabit`, 1-30).
- Toplu sökme `robotSinirinaIndir()`: en çok kullanılan N robot (son 30 gün çalışma saati, sonra aktif/seri iş, palet, kardeş takım) kalır, kalanlar sökülür; hücre + palet + otomatik besleme + kardeş takım bedelinin TAMAMI iade (`robotSokTamIade`). Tek tek sökme %50 aynı. Düğme "Robotları sınıra indir": Mağaza robot kartı (`robotLimitSatiri`) ve Personel > Robot ve ayar kapsamı. Sınırı aşan eski kayıtta açılışta modal (`robotsinir`) onay ister; "Sonra" 7 gün susturur (`S.robotSinirSor`).
- Sökülen makineler `robotModu` dışına çıkar, `vardiyaAtaTum(true)` hemen operatör atar (mevcut fazla operatörler, gerekirse 5 eksen uzmanları).
- Robot teknisyeni/ayar ihtiyacı sayıdan hesaplandığı için otomatik düşer. Gereğinden fazla teknisyen Fazla personel penceresinde "Fazla robot teknisyeni" bölümünde (`teknFazlaKisiler`) listelenir; "Hepsini operatöre döndür" (`tekndon`, `teknOperatoreDon`). Operatör fazlası hesabı (`fazlaHesap`) değişmedi.
- Gerçek kayıt (gün 560): 15 robot -> 2, iade ₺2.431.000 (13 robot), teknisyen ihtiyacı 4/4 -> 1/1 (8 teknisyen -> 6 fazla), 7 gün oynatıldı: işli makinede operatörsüz 0.
- Sınır: simülasyonda (node) siparişler az üretildiği için işli makine sayısı 9->3 düştü; operatörsüz iş ölçümü bu yüzden dar bir örnek. iPhone'da denenmedi.

## Makineler neden boş kalıyordu? (v84)
Gerçek kayıt (gün 560, 20 makine) incelendi. Teklif havuzu doluydu (16-20 teklif, ~6 yeni/gün, kâr %30 şartı ve çek/vade kuralı yalnız ~1/20'sini eledi, belgeler tamdı). Asıl darboğaz **iş atamasıydı**:
- `sorumluIsAta` her çağrıda yalnız TEK iş atıyordu (saatte olasılıkla 1) ve gece hiç çalışmıyordu: kabul edilen işler "atanmamış" birikti (sürekli ~8 iş), 10 makine boş ve uygunken CAM programcıları boştu. -> döngüyle boşta kalan her CAM programcısına iş atanır (`sorumluIsAta` -> `sorumluIsAta1`, en çok 8), gece CAM programcısı varsa gece de atanır.
- Operatör kuralı: yalnız 5 eksen operatörü kalmışsa, işsiz 3 eksen/köprülü tezgâhlar operatörsüz kalıyordu; operatörsüz tezgâha iş verilemediği (`makineMusait`) için sonsuz döngü. -> `vardiyaAta` adım 5: artan 5 eksen operatörleri işsiz sıradan tezgâhlara da geçici konur.
- Teklif sayısı makine sayısıyla artmıyordu. -> `tesisTeklifEk()` (game.js): 8 makineden sonra her 3 makineye +1 (20 makinede +4).
- Sorumlu/müdür saatte en çok 1 teklif alıyordu. -> `1 + makine/10` teklif (20 makinede 3); kapasite kuyruğu (`turKuyruk`) yine sınırlar.
Ölçüm (gerçek kayıt, robotlar sınıra indirilmiş, 8 gün): çalışan makine ~5 -> ~15,7; teslim 57 -> 87; üretilen parça 2292 -> 7234. Kalan boş: köprülü tezgâhlar (yalnız proje/köprü işi ve normal 3 eksen iş alır).

## Makine satma ve iş karışımı (v85)
- **Makine satma** (js/makinesat.js): makine kartında "Makineyi sat" (iki adımlı onay). Değer = alış fiyatı × (yeni %70, yıl başına -%5, en az %25) × bakım çarpanı (≤30 gün 1, ≤60 0,95, ≤120 0,88, sonrası 0,8; arızalıysa ×0,9) + yükseltme/robot/sensör bedelinin %50'si. Makinede iş (`siparisId`), restorasyon, kurulmamış, son makine ve piyasası olmayan (alış fiyatı yok) tezgâh satılamaz. Babanın VM-600'ü (`m.baba`; eski kayıtta ilk vm600) satılamaz, kartta müzeye notu çıkar.
- **Kullanım kaydı:** `makineKulSaat` (her saat, açık saatlerde) `m.kulAy` (son 31 gün çalıştı/açık saat); `makineKulSaat` ana tesis ve şubede çağrılır, `m.kulHs` `makineSaat`'te işaretlenir. 30 gün içinde ≥20 gün veri ve <%30 çalışma = az kullanılan. Fabrika müdürü ayda bir "satılabilir" bildirimi yapar (`makineSatOneriGunluk`), genel müdür öneri kartı çıkarır (`tip: 'makinesat'`, skor 2,2).
- **İş karışımı park'a uysun** (game.js `parcaAdaylari`/`parcaKarisimUygula`): iş grubu (3 eksen, 3+2, 5 eksen, köprülü) başına hedef pay = makine sayısı / grubun ortalama iş süresi (3 eksen payı = 3 eksen makine + yarım köprülü; 3+2 payı = 3+2 makine + 0,2 × 5 eksen). Eski `turAgirlik` kalktı. Yeni köprülü parçalar (Pres tablası, Kalıp ana bloğu, Şasi kiriş plakası: `kopru:true`, kategori kalıp) yalnız köprülü makine varsa gelir. Sektör ağı teklifleri hep 3 eksen olduğundan, 3 eksen payı hedefi aşınca (`karisimAsildi`, `S.karisim` sönümlü sayaç) ağ teklifi yerine parka uygun teklif üretilir. Satış/belge teklif ADEDİNİ artırır, oranı değiştirmez.
- Sınırlar: köprü kuyruğunu devam eden dev proje parçaları doldurduğu için köprülü teklifler çoğunlukla "kapasite dolu" notu alır (karar patronda); sektör ağı teklifleri park ağırlıklıysa azalır.

## Müze ve makine dağılımı tavsiyesi (v86) — js/muze.js
- **Müzeye koy:** babanın tezgâhının kartında (`muzeMakineBlok`) ve Anadolu müze kartında. Koşul: Sanayi Sitesi ya da tesiste başka 3 eksen tezgâh, makinede iş yok, son tezgâh değil (`muzeEngeli`). Seçenek: olduğu gibi (ücretsiz, durum `sergi`) ya da restore ederek (₺45.000, 5 gün, durum `surer` -> `bitti`). Sergideki tezgâh sonradan Atölye'deki Müze köşesi kartından restore edilebilir. Anadolu'daki 30 günlük parça+usta restorasyonu aynı durum makinesini kullanır (`muzeGunluk`, eski `atMuzeGunluk` kaldırıldı; müze Anadolu bitmeden de çalışır).
- Tezgâh listeden çıkar (satılamaz, çalıştırılamaz); yer boşalır. `makineOlustur` artık `baba:false` yazar; `makineBabaMi` eski kayıtta ilk vm600'ü (müzeye konmadıysa) baba sayar.
- Etkiler: sergi moral +0,15/gün, ziyarette itibar +0,5; restore edilmiş moral +0,4/gün, itibar +1, bir kerelik itibar +2 ve sadakat +5, ayda sadakat +1. Ziyaret = kalite denetimi, müşteri denetimi, İSG denetimi (10 günde bir). `muzeZiyaret`, `muzeMoral`.
- Arayüz: tören modalı (`tip:'muze'`, tur toren/defter/koy), "1987 – Babamın tezgâhı" plaketli ve defterli köşe (`ART.atMuzeSvg(bitti, plaket)`), Atölye'de Müze köşesi kartı, babanın defteri notu.
- **Makine dağılımı tavsiyesi:** `DAGILIM_ONERI` (3 eksen %60, 3+2 %15, 5 eksen %15, köprülü %10; `DAGILIM_SEHIR` küçük farklar). Mağaza makine kartında "Önerilen dağılım" satırı (5+ makinede önerilenden 15 puan fazlaysa uyarı), Atölye'de "Makine dağılımı" kartı (mevcut sayı, pay, son 30 gün doluluk). Yalnız bilgi; iş karışımı (`parcaKarisimUygula`) değişmedi.

## OSB fabrikası (v87–) — js/osb.js
Durum `S.sanayi.osb` (tesis başına; şubede de aynı kod). **Parça 1 (v87):** açılış (Sanayi Sitesi son kademe, 20 makine, ₺25M, ISO 9001) → inşaat 28 gün (arsa 6M + bina 12M) → bölüm bölüm taşıma (`osbBolumTasi`, makine 10–20 saat durur) → aktif: 30 yer; "Yeni hol" ile 40 (3,5M/14 gün) ve 60 (7,5M/21 gün). Kira çarpanı, aktif limit (34/46/68), teklif ek ve adet çarpanı OSB'ye özel.
**Parça 2 (v88):** Atölye'de bölüm sekmeleri (`osbAtolyeGovde`, `UI.osbSekme`, harita/liste). 7 bölüm: 3 eksen, hassas, köprülü, robot (makineli) + montaj, kalite, depo (işlevsel). Bölüm sorumlusu (`S.sanayi.osb.sor[bolum]`, fabrika müdürü şart, seviye 1–3, maaş 55/85/120 bin, `ekMaas` içinde): hurda −%8/seviye (3 eksen/hassas/köprülü, `hataOrani`), robot arızası −%7 (`robotArizaCarpan`), kalite cezası −%15 (`kaliteCezasi`), malzeme maliyeti −%3 (`malzemeMaliyeti`), montaj kapasitesi +1 (`atKapasite`). Test: scratchpad t1000/t1010.
**Parça 3 (v89):** OSB altyapısı (`OSB_ALT`, `S.sanayi.osb.alt`, Mağaza > "OSB altyapısı"): trafo merkezi (+1.200 kW, büyük kademe +1.200 kW daha; `kwKapasite`), merkezi soğutma+talaş (kova dolmaz, talaş otomatik satılır `talasEkle`; hurda −%3), kompresör merkezi (kompresör şartı + kW yarıya), forklift (malzeme −%2), yemekhane (moral +0,3/gün, kişi başı ₺3.000/ay), servis aracı (geç kalma ×0,3). Aylık giderler `ekMaas` → `osbAltGider`. Test: t1020.
**Parça 4–6 (v90): 60 makine, performans, test menüsü.**
- Test menüsü: "OSB fabrikasından başla" (`osbTestKur`, js/test.js): Sanayi Sitesi son kademe, 20 makine + operatör, ISO 9001, ₺40 Mn.
- `teklifTakviye()` (game.js): 20'den fazla makinede teklif havuzu saat 11 ve 14'te de doldurulur (belge kilitli / türü dolu teklifler sayılmaz). 60 makineli sentetik tesiste (6 CAM, sorumlu) öğlen çalışan makine 8 → 41-48 / 48 operatörlü, 10 günde işlenen parça 4.883 → 11.240. Not: 12 operatörsüz makine testte bilerek vardı.
- Performans (sentetik 100 makine = 60 ana + 2 şube × 20, 250 kişi): kayıt ~370 KB, `JSON.stringify` ~3 ms. Oyun günü hesabı node'da ~127 ms → ~55 ms (`turMakineleri` önbelleği `turGruplari`, `kaydet` en sık 1,5 sn'de bir yazar: `KAYIT_ARALIK`, `kaydet(true)` zorlar; `kayitSil`/içe aktarma bekleyen yazmayı iptal eder, gizlenme/pagehide zorlar). Atölye "Tümü + harita" 60 SVG kart yerine `.mini` karolar (`osbMiniHarita`): headless Edge'de 24 saatlik çizim 1090 ms → 103 ms. Gerçek telefon ölçülmedi (iPhone Safari bilinmiyor).

## "Operatör yok" kuralı, talaş yönetimi, dökümhane briketi (v91) — js/talas.js, js/atama.js sonu
- **Sebep (gerçek kayıt gün 560):** "OPERATÖR YOK" rozeti `aktifOperator(m)` boşsa çıkıyordu: gece/mesai dışı, serviste, işi olmayan ya da gün başında (08:00, atama bir saat sonra) boşta kişi varken bile. Gerçek eksik yalnız Ankara şubesinde 5 eksen uzmanı yokluğuydu (8 uzman tezgâh, 1 uzman; şubede personel yetkisi kapalı).
- Kural: boşta uygun kişi varsa durum "Operatör atanıyor" (`operatorYokDurum`), gün başında `atamaKontrol()` hemen çalışır; işi olmayan makine "İş yok"; rozet yalnız gerçek eksikte. Tek satır: Atölye ekranı üstü `operatorEksikSatiri()` ("2 makine için uygun operatör yok: 5 eksen uzmanı gerekli", yetki açıksa yöneticinin alacağı yazar).
- **Talaş:** şube Ankara'da kova 1.500/1.500 doluydu, müdür/konveyör/hurdacı yoktu → günde yüzlerce taşma. Yeni (`talasYonetSaat`, her saat, her tesis): OSB merkezi sistem varsa hiç dolmaz; konveyör (Mağaza, ₺60.000, kapasite x12, %85'te kendiliğinden); hurdacı sözleşmesi varsa kova %70'te çağrılır; fabrika/şube müdürü varsa kova %70'i geçince stajyer/yedek operatör boşaltır, mesai bitiminden önce %35 üstü akşam boşaltılır; son 14 günde 3+ gün taşarsa müdür (müdür yoksa oyuncuya bildirim) konteyner/konveyör/hurdacı önerir. Tüm boşaltmalar `kovaBosalt()` üzerinden.
- **Dökümhane:** "Talaş briket presi" (`DOKUM_BUYUK_EKIPMAN.briket`, ₺38.000): `kovaBosalt` talaşı dökümhaneye (aynı tesiste ya da nakliyeyle başka tesise, `briketHedef`) gönderir; `briketGunluk` günde 600 birim briketler; alüminyum/dökme demir ham parçada malzeme −%65 (`briketliMat`). Pirinç etkilenmez. Dökümhanede ayrı talaş/kum yığılması modellenmediği için "yere dökülme" orada yok (depo dolarsa fazlası hurdacıya satılır).
- Test: scratchpad t1040, in5/in6/in8 (gerçek kayıt 7 gün ÖNCE/SONRA).

## Oyuncu testi düzeltme turu 1 (v92–) — OYUNCU_RAPORU.md bulguları
- **Erken ekonomi:** `kucukIsletmeCarpan()` (data.js `KUCUK_ISLETME_CARPAN`): Sanayi öncesi makine sayısına göre sipariş fiyatı çarpanı (1 makine ×1,42 → 6 makine ×1,06, 7+ ve sanayide 1); `teklifUret` fiyatına girer. `yedekGerek(n)` n<3 için 0 (1–2 makinede "yedek operatör" istenmez). Pazarlık ek kazanç; babanın defteri (gün 8 notu) pazarlığı anlatır. Gider kalemleri ölçüldü: dükkânda yalnız maaş+kira (İSG/elektrik/kalite sanayi aşamasında devreye girer).
- **Hamza:** `HAMZA_YENIDEN_GUN=30`, `HAMZA_SORU_MAX=2` (ilk açılış + 30 gün sonra bir kez; sonra yalnız Stajyerler kartından `hamzaac`).
- **Zam talepleri:** `S.zamBekle` + `zamTalebi/zamTopluGun/zamTopluUygula` (game.js); maaş gününde yetkili sorumlu/müdür bütçe içinde %7 verir, kalanlar `zamtoplu` modalında (kişi başı Zam %15 / Biraz %7 / Reddet, toplu seçim, kapatınca ertelenir).
- **Pencere yükü:** `KRITIK_GUNLUK=1`, `KRITIK_ARA_GUN=8` (önemli olanlar hariç); geçilen İSG/gözetim/müşteri denetimi pencere açmaz (bildirimde); İSG yalnız üretim durdurunca; personel onayı en fazla 20 günde bir pencere.
- **Operatör yok çelişkisi:** gerçek neden: operatör hasta/raporlu/geç + sorumlu var + boşta kişi varken yerine koyma bir sonraki saat tikinde yapılıyor, o saat "Operatör hasta" yazıyordu (OSB'de 258 günde 11 gün). `makineDurum`: bu durumda "Yerine biri atanıyor".
- **Kalıp projesi:** `projeEngel()` (proje.js): en az `KALIPHANE_MIN_KALIPCI` (2) kalıpçı yoksa kabul/kısmen kabul engellenir, pencerede sebep yazar.
- Bot harness (scratchpad bot.js, LEDGER/CEL/TRACE/DBH/GIDER env'leri) repo dışında. Kalan: sanayi sitesine geçişte gider sıçraması (kira ×3, CAM maaşı) botları 4–10 makinede batırıyor (sonraki tur).

## Oyuncu testi düzeltme turu 2 (v100)
- buyume.js: `sanayiGiderOnizleme()` (S.sanayi geçici takılıp geri alınır), büyüme onay ekranında yeni aylık gider + "4 aylık nakit önerilir" (yetersizse kırmızı). `sanayiTesvik()`: ilk 3 maaş gününde kira %50/%35/%15 indirim (oyunda SGK kalemi yok, yalnızca kira). `tasinmaDestek()`: taşınmadan 60 gün ek teklif (+2) ve sipariş adedi (+%25), sönerek biter. `sanayiNakitUyari()`: 150 gün içinde kasa < 1,5 aylık gider ise 10 günde bir uyarı.
- İkinci el: mağaza metni, "Fire riski" aday etiketi + detay uyarısı (dikkatsiz), defter ipucu `fire-yuksek`, ilk 90 günde hata ihtimali x0,7→1 (`HATA_YUMUSAK_GUN`), dükkân İSG cezası tavanı 10.000 (`ISG_CEZA_DUKKAN`).
- Bot (scratchpad): `UYARI=0` uyarıyı yok sayar, `UYK` taşınma için gereken nakit katı (varsayılan 2,5).

## Dükkân sadeleştirme (v101)
- `dukkanMu()` (game.js) = `!S.sanayi && !S.dokum`. Dükkânda kapalı: `isgGunluk`, `isgMagazaKartlari`, `kaliteGunluk` (yalnız hurda sayacını günceller), `kaliteSaat`, `kaliteDenetimGunu`, Ofis İSG/Kalite kartları, Personel/İşe alım kalite-İSG kadrosu, `isgKazaHaberi` (kaza denetimi). Belge isteyen iş (`p.sertifika`) dükkânda teklif olarak üretilmez, eski sertifikalı teklifler yenilemede elenir.
- İş kazası dükkânda: ihtimal x0,5 (`DUKKAN_KAZA_CARPAN`), 1-2 gün rapor, ceza/denetim yok, kısa bildirim.
- Geçiş: `buyumeOnayla` -> `guvenlikAc()` (isg.js): `S.isg.hazirBitis = gün+90`, ilk denetim hazırlık sonrası 30-120 gün; defter bildirimi + ipucu `guvenlik-kalite`; `isgHazirlikIpucu` 3., 30., 60. günlerde öneri (müdür varsa onun ağzından). Hazırlıkta `isgDenetim` ve kaza denetimi yok.
- Eski kayıtlar: `S.isg` / `S.kalite` hiç silinmez; sanayide `hazirBitis` yoksa hiçbir şey değişmez. Dükkân kayıtlarındaki ekipman/belge geçişte geçerli kalır.
- Eski `ISG_CEZA_DUKKAN` tavanı kaldırıldı (sistem artık dükkânda kapalı).
- Bot: `isgBot()` hazırlık sürecinde OSGB/KKD/tüp/eğitim alır (`ISGBOT=0` kapatır).

## İlk İSG denetimi: süre (v102)
- `isgDenetim`: `S.isg.hazirBitis` olan (sanayi/dökümhaneye bu sürümden sonra geçen) kayıtlarda ilk denetim ceza yerine eksik listesi + `ISG_ILK_SURE_GUN` (30) gün süre verir (`I.sure`, modal `sonuc:'sure'`, Ofis İSG kartında geri sayım). Süre dolunca `I.sonraki = bitis` ile gelen denetim normal kurallarla işler (eksik sürüyorsa ceza). `I.ilkTamam` sonrası her şey normal. İlk denetimde puan >= 80 ya da hiç eksik yoksa süre verilmez, normal geçer.
- Eski sanayi kayıtları (`hazirBitis` yok) etkilenmez.

## Fikstür ve İSG denetim aralığı (v103)
- Seri.js: fikstür süresi 4 -> 2 gün; kalıpçı (kalıphane) varsa 1 gün ve %25 ucuz (`fiksturKalipci/fiksturSure/fiksturUcret`). Takımhane diye ayrı bir yapı oyunda yok, "kalıphane" = en az bir kalıpçı personel. Fikstür makineyi zaten meşgul etmez; fikstürsüz seri iş makineye atanmaz, makine başka uygun işi alır (sorumlu/robotIsDagit `seriFiksturEngeli` süzer).
- Asıl bekleme: fikstür yalnızca sorumlu varken ve kasa 3x ücretken başlıyordu. Şimdi `seriOnHazirlik` kabul anında ve her gün (`seriGunluk`) çalışır, eşik kasa >= 1,5x ücret.
- İSG: iki denetim arası en az 30 gün (`ISG_DENETIM_ARA_GUN`): kaza denetimi planı ve `isgGunluk` kontrolü.

## Fikstür bilgisi kabulden önce (v104)
- Fikstür otomatiği açık kalır. Seri teklif kartında `seriFiksturEtiket` ("Fikstür: ₺X, Y gün" / hazır / yapılıyor). Fikstürü olmayan seri teklifte "Kabul et" önce `serikabul` modalını açar (ücret, süre, kasa; kasa 1,5x ücretin altındaysa uyarı), `serikabulonay` kabul eder. Fikstürü hazır/yapılan parçada modal çıkmaz, doğrudan kabul.

## Gece vardiyası sihirbazı (v105)
- Yeni js/gece.js: `geceKurPlan` (gece geçici açılıp `kadroGerek/camGerek/robotTeknGerek` ile hesap; önce fazla/boştaki/5 eksen fazlası kaydırılır, yalnız eksik kadar kişi alınır; satırlar "Gerekli · Mevcut · Yeni"), `geceKur` (2 sorumlu, kaydırma, eksik kadar işe alım, otomatik atama/rotasyon/ekip dönüşü açık, dengeleme), `geceKapat` (tek düğme: gece personeli gündüze, fazlalar mevcut fazla personel akışında), `geceSoruGunluk` (geçişten 7 gün sonra bir kez `gecesoru` olayı; "Şimdi değil" -> 30 gün sonra bir kez daha, sonra sormaz; `S.geceSoru`), `vardiyaAyarKarti` (Ofis > Vardiyalar'ın ilk kartı: gece kur/kapat, otomatik atama, rotasyon, ekip döner, nöbetçi sorumlu, sorumlu kuralları).
- Aday havuzu 3-4 kişilik olduğu için sihirbaz havuz yetmezse yeni ilan çıkarıp (adayUret/uzman/robot) en uygun adayı seçer.
- Eski kayıtlar: gece açıksa soru yok; `S.isg.hazirBitis` olmayan (eski sanayi) kayıtlarda otomatik soru çıkmaz, Ofis'ten kurulur.
- Dağınık ayarlar kaldırıldı: otomatik atama düğmesi (mudur.js atama kartı, personel.js ayarlar), rotasyon/ekip döner (vardiya çizelgesi), eski gece kartı, sorumlu kartındaki Kurallar düğmesi.
- Fazla eleman kuralı: `iaEksikler` diğer vardiyadaki fazlayı düşer, "Eksikleri doldur" önce `vardiyaDengele` ile kaydırır, müdürün "operatörsüz makine" işe alımı vardiya dengesizliği varken beklemede.
- `S.gelir30`: son 30 günlük günlük gelir (ek kazanç tahmini için).

## Oyuncu testi 2. tur (rapor, kod yok)
10 bot x 1000 gün koşturuldu; sonuçlar OYUNCU_RAPORU.md bölüm 12. Ana bulgu: sanayi+gece vardiyası sonrası gider şoku, 5/10 batış. Kod değişmedi.

## v107: oyuncu raporu 2. tur düzeltmeleri
- gece.js: gece vardiyası şartları (`geceUygunluk`: 8 makine, %80 doluluk, bekleyen iş, 3 aylık kasa), gerçekçi kazanç/net (`P.net`, `geceSaat`), küçük tesis (<12 makine) vardiya amiri (`S.mesai.geceAmir`, +%10; `geceSorumlu()` amir varken gündüz sorumluyu döndürür, gece zammı almaz), 30 gün net zarar → `gecekapatsor` olayı (`geceGunluk`, `geceTakipSaat`, `S.geceTakip`).
- donem.js (yeni): orta oyun olayları (`donemGunluk`; sektör haberi, rakip, fuar daveti `donemfuar`, sıralama ödülü). yonetimGunluk'te çağrılır.
- talas.js: `talasOtoHazirlik` (sanayi/dökümhane: hurdacı + konteyner otomatik), müdürsüz boşaltma.
- Eşikler: FM_MIN_MAKINE 5, SUBE.kasa 2,5M, OSB PARA 12M/MIN_MAKINE 14/ARSA 3M/BINA 7M, AT_TR_ESIK 100.
- Test: bot 10x1000 gün, sonuç OYUNCU_RAPORU.md bölüm 13.

## v108: makine büyümesi ve kredi güvenliği
- js/yatirim.js (yeni): `geriOdemeBilgi/geriOdemeSatiri` (Mağaza satırı), `makineOneriGunluk` (`makineoneri` olayı), `aylikNetKar`, `krediGucMax/krediRisk` (taksit ≤ aylık net kârın %50'si; krediAl kontrol eder), `krediYapilandir` (`kredirestruct` olayı; krediOde ilk kaçırmada tetikler).
- gece.js eşik %75; `S.gelir30` 90 güne uzadı (gece sadece son 30'u kullanır). AYAR.maxYer 6, BUYUME_PARA 120k.
- Rapor: OYUNCU_RAPORU.md bölüm 14.

## v109: kredi kuralı + maaş günü nakit emniyeti
- yatirim.js: YAT_KAR_PAYI 0,45; `krediNakitYeter` (krediAl'da); `maasAcik`, `maasEmniyetGunluk` (game.js yeniGun'da çağrılır; `maasemniyet` olayı 10 gün kala, `maasCekKirdir('oto')` 3 gün kala), `S.ayarlar.nakitKoruma` (varsayılan açık), `cekAgir/cekAgirEngel` (sorumlu.js kuralaUyar).
- Rapor: OYUNCU_RAPORU.md bölüm 15.

## Öğretici, ekran ipuçları, Yardım (v110, aşama 1)
- `js/ogretici.js` (yeni): `S.ogretici` (null = eski kayıt, açılmaz; yeni oyunda `sehirsec` içinde `ogreticiBaslat()`). 5 adım: iş al, makineye ata, uç, operatör al, gün sonu/maaş. Adım tamamlanma `taban` (adım başı durum) ile ölçülür, tekrar gösterimde de çalışır. `#ogretici` (kart) ve `#ogrhalka` (vurgu halkası) index.html'de; halka hedef düğmenin konumuna `getBoundingClientRect` ile çizilir (DOM'a dokunmaz, htmlYaz'la çakışmaz). Hedef kartın altında kalırsa kart alta iner; modal açıkken yalnız ilgili modal tiplerinde görünür.
- Eylemler: `ogratla`, `ogrgec`, `ogrbitir`, `ogrtekrar` (Ayarlar/Yardım'da "Öğreticiyi tekrar göster"), `yardimac`, `ipucukapat`.
- Ekran ipuçları `IPUCLARI` (ofis, sanayi, dokum, robot, isg, belge, sube): `ipucuKart(id)` ekran içinde bir kez, "Anladım" ile kapanır; `S.ipucu`. Eski kayıtta `ipucuSessiz()` o an açık ekranları görülmüş sayar. Öğretici sürerken ipucu çıkmaz.
- Yardım: Ayarlar kartındaki "Yardım" düğmesi, `yardim` modalı, `YARDIM_KARTLARI` (9 kart).

## Teslim takvimi (v111, aşama 2)
- `js/takvim.js` (yeni): `UI.sekme = 'takvim'` sayfası (alt çubukta sekmesi yok, Ofis seçili görünür). Açılış: Ofis başlığındaki "Takvim" düğmesi ve üstteki "Maaşa N gün" rozeti (`takvimac`).
- `takvimOlaylar()`: 30 gün; teslimler (aktif iş, dökümhane işi, büyük proje), maaş günü (maaş+kira ve taksit; kasa + o güne kadar vadesi gelen çek yetmezse kırmızı), çek vadeleri, Hacı Usta borcu, İSG/belge/gözetim denetimi. Gecikmiş iş "Bugün" altında.
- `takvimTahmin(o)`: makine hızı (`makineHizi`) × operatör seviyesi × 0.9 verim, hafta içi 10 sa / Cumartesi 5 sa / Pazar yok (+ akşam mesaisi açıksa), kalan adet × cycle. Yeşil: bitiş < son gün, sarı: son gün / makine-operatör yok / sırada, kırmızı: gecikir. Seri işlerde parti teslimi olduğu için nötr. Doğruluk: 6 kayıt görüntüsünde işlerin çoğu ±1 gün (genelde 0 veya hafif kötümser); birkaç uç değer var (işin sonradan başka makineye geçmesi vb.).
- Satıra dokunma (`takvimgit`): teslim → Siparişler > Aktif işler, kart `id="is-<id>"` ile ortaya kaydırılır ve 3,5 sn vurgulanır; maaş/çek/borç → Ofis > Kasa ve nakit; denetim → İSG ya da Kalite akordiyonu açılır.

## Başarımlar (v111, aşama 3)
- `js/basarim.js` (yeni): `BASARIMLAR` (29 adet: sart(), odul {para}|{uc}, ilerleme()), `S.basarim = {ac:{id:gün}, ciro, seri}`. `basarimKontrol()` arayuzCiz içinden en sık 700 ms'de bir (yalnız ana tesiste, şube içinde değil). Ödül doğrudan `S.para`/`S.stok`a yazılır (gelir istatistiği ve kredi/gece hesaplarına karışmasın). Açılınca üstte kısa bant (`#basarimband`, pencere değil, sıralı 3,2 sn) + sev 0 bildirim.
- Sayaçlar: `basarimCiro` (ofisGelir içinde: tüm teslim/proje/döküm/tezgâh gelirleri), `basarimSeri` (teslimEt: gecikme sıfırlar; gecikmeKontrol: geciken iş seriyi sıfırlar).
- Eski kayıt: `basarimSessiz()` hak edilmişleri ödülsüz, bantsız açar; ciro tahmini = `istat.maxPara`, seri = gecikme 0 ise teslim sayısı. Ekran: Ayarlar > "Başarımlar (x/29)", `basarimlar` modalı (açılanlar renkli, kapalılar gri + nasıl açılır + güncel ilerleme).

## Takvim tahmini v2 ve toplam ciro sayacı (v116)
- Eski tahmin (yalnız makinedeki iş, hafta sonu çarpanı yok, tek gün) 3 hatadan sapıyordu: (1) üretim formülündeki `haftaDenge` (7/5 hafta sonu dengesi, ≈×1,27) hesaba katılmamıştı, (2) gece vardiyası / mesai / hafta sonu mesaisi saatleri yoktu, (3) atanmamış işler ve makinenin önündeki iş yoktu, arıza hiç düşünülmemişti. Ayrıca bitiş günü `ceil` ile bir gün geç yuvarlanıyordu.
- `uretimHizi(m,p,o,gece,yer)` game.js'e çıkarıldı (makineSaat ile takvim aynı formülü kullanır). `takvim.js`: `takvimSaatler` (gün gün etkin çalışma saati), `takvimPlan` (iyimser/kötümser iki senaryo, tüm filo: makinedeki işler, sonra atanmamış işler son güne göre uyumlu en erken boşalacak makineye; program yazma süresi), `takvimTahmin` → `gun:[ilk,son]`; aralık ≥1 gün ise "3-5 gün sonra" yazılır. Kötümser: verim 0,82; atanmamış işte bekleme = max(bekleme×1,8+2, son güne kalan sürenin yarısı) (sonradan gelen, son günü yakın işler öne geçer); arızada limit içi +2 gün, limit üstü/sorumlusuz +10 gün (patron onayı beklenir). Renk: kırmızı = iyimser bile son günü aşıyor, yeşil = kötümser bile yetişiyor, sarı = arası.
- `S.toplamCiro`: ayrı sayaç, `ofisGelir` içinde artar (tüm şubeler, teslim/proje/döküm/tezgâh). Ciro başarımları buna bakar. Eski kayıtta 0'dan başlar (kasadan tahmin yok); v111-115 kaydında `basarim.ciro` varsa o taşınır; açılmış başarımlar açık kalır.

## Arıza / tamir kuralı (v117)
- `js/tamir.js` (yeni). Eski "sorumlu limiti aşan tamir oyuncu onayı bekler" kuralı kalktı (Ayarlar'daki "Onaysız harcama sınırı" satırı da). Yeni: `arizaKarar(m)` (game.js `arizaUret` çağırır).
  - Tutar ≤ `TAMIR_OTO_LIMIT` (₺25.000): tamir kendiliğinden başlar, tutar kasadan düşer, bilgi bildirimi ("X arızalandı, tamir ₺7.100, 2 gün sürecek.").
  - Tutar > ₺25.000: kritik bildirim (sev 2, "Git" → karar modalı) + Atölye nav rozeti + atölye üstünde karar kartı. Modal: Tamir et / Makineyi sat. `m.arizaBekle` = karar son günü (+1 gün); süre dolarsa tamir otomatik başlar ve haber verilir.
  - Kasada para yoksa tamir yine başlar; tutar `S.borclar`a `tur:'servis'` olarak yazılır (vade 30 gün, `makineId`). Vadede `tamirGunluk` kasadan öder. Ofis > Kasa borç satırında, takvimde ve maaş günü emniyeti (`odenecekToplam` ← `servisBorcuVadeli`) ile aylık net kâr hesabında görünür.
  - Tamirdeki makine: `m.tamir={bitis,ad,ucret}`, `durSaat=TAMIR_DUR` (gün sonu temizliği atlar), durum 'servis'. Süre: küçük 1, büyük 2, >limit 3 gün. Takvimde "tamir biter" ve (karar bekliyorsa) "tamir kararı" satırı; teslim tahmini tamir bitişini hesaba katar (`takvimTamirGun`).
  - Aynı makine 30 günde 3. kez arızalanırsa `cokariza` olayı: Büyük bakım (×4 ücret, 3 gün, 120 gün boyunca arıza oranı ×0.4) / Sat / Devam.
  - Eski kayıt: `tamirYukle()` onay bekleyen/servisBitis'li makineleri yeni kurala göre işler, eski 'servis' olaylarını siler.
- Sayaçlar: `S.istat.tamirSay/tamirGun/ariza25/servisBorc`.
- Bot (10 bot × 1000 gün, `r7-`): 304 tamir, toplam 354 makine-günü → tamir başına ort. 1,16 gün; ₺25.000 üstü arıza toplam 1 (botlar karar vermeyince 1 günde otomatik başladı); servis borcu neredeyse hiç oluşmadı; `cokariza` hiç tetiklenmedi. 2 bot iflas (h-ankara g511, robot-seri g511): maaş/kira yükü kaynaklı, tamir ile ilgisi yok (servis borcu 0).

## Küçük arıza kuralı (v118)
- `tamir.js` `kucukOnarim(m, det)`: arıza tutarı ≤ ₺2.000 (`KUCUK_ARIZA_LIMIT`) ve onarabilecek biri varsa (vardiya sorumlusu ya da hazır ayar operatörü) arıza kendiliğinden onarılır: kasadan yalnız parça parası (%30), makine yarım gün (5 saat) durur, bildirim YOK. Tek iz: vardiya devir notunda "N küçük arızayı kendisi onardı" (`S.vard.devir[v].onarim`; devir notu sorumlu varken yazılır) ve `S.istat.kucukOnarim/kucukTutar`. Kasa parça parasına yetmezse ya da onarabilecek kimse yoksa normal tamir yoluna (bildirimli, tam ücret, 1 gün) düşer.
- Yeni sayaçlar: `istat.arizaSay/arizaTutar` (üretilen arıza), `istat.tamirTutar` (ödenen/borçlanılan tamir).
- Batma incelemesi (600 gün, hirsli/Ankara ve robot-seri/İstanbul, her sürüm için 20 tohum): ödenen tamir masrafı v116 ile v117'de aynı (~₺284k toplam); tamir masrafı aylık ~₺500-700, maaş+kira ₺80-110 bin → %1 altı. Batma Ankara'da v116 10/20, v117 17/20; robot-seri'de v116 8/20, v117 5/20 → toplam 18/40 ve 22/40 (fark anlamlı değil). "Hep yarım gün" deneyi (v117c) Ankara'yı düzeltmedi (15/20). Sonuç: tamirden değil, bot kasayı sıfıra yakın tutuyor, tohum kayınca sonuç rastgele dönüyor.

## Oyuncu koruması ve Ankara iş miktarı (v119)
- Teşhis (Ankara, 20 tohum, 600 gün): batanlarla batmayanlar arasında fark yok; ikisi de 6-7 makine/7 kişi, makine doluluğu %37 (İstanbul bot'u %46), gider/kâr oranı kritik eşikte. Gerçek nakit geliri (teslim + çek ≈ ayda 160-230 bin) malzeme (%40) + maaş/kira (%45) ile yenince kâr payı ince; bot boş makineye rağmen büyüyüp maaş yükünü kâra yaklaştırıyor. Ankara'ya özel kök neden: sanayi sitesine geçince savunma işleri belge ister ve havuzun yarısı (3,8/7,3 teklif) kilitli kalıyordu → kilitsiz teklif 3,5/gün (Bursa 6,3, İzmir 7,3). İşin fiyatı sorun değil (iş başına net/makine-günü Ankara 1.026, Bursa 1.110, Konya 883).
- Düzeltme: `teklifleriYenile` hedefi yalnız kilitsiz teklifle sayar; vitrinde en çok 3 kilitli iş kalır (`KILITLI_MAX`). Ankara kilitsiz teklif 3,5 → 7,3/gün (İzmir ile eşit).
- `js/koruma.js` (yeni): `aylikSabitGider()` (maaş + ek maaş + kira + taksit), `giderDurumu(ek)` (son 30 gün geliri, kâr = gelir × `YAT_KAR_PAYI`), `giderRiskli` (gider > kârın %80'i), `korumaGunluk()` (yeniGun; 30 günde en çok bir kez "Giderlerin gelirine yaklaştı…" uyarısı, sev 1 önemli), `giderOzet(ek)` ("Bu alımdan sonra aylık sabit gider / Son ay geliri / tahmini kâr").
- Ekranlar: işe alım aday detayı ve "Eksikleri doldur" onayında, mağaza makine kartında özet satırı; adayın maaşı kasadan fazlaysa (kasada 1 maaşlık para yoksa) "Yine de işe al" onayı (`iahire` → `hireOnay`); toplu doldurmada uyarı satırı. Not: sorumlu/müdürün otomatik işe alımı bu onaya takılmaz.
- Ayar operatörü/sorumlunun onardığı küçük arızalar "Mesai bitti" günlük özet bildirimine eklenir ("Bugün N küçük arıza X tarafından onarıldı (parça ₺…)"); vardiya devir notu da yazmaya devam eder.
- Bot sonuçları (600 gün, 20 tohum): Ankara batma 17/20 → 5/20 (teklif düzeltmesi) → 2/20 (bot uyarıya uyup gider kârın %80'ini geçince işe alım/makine almayı durdurunca); robot-seri 5/20 → 6/20 → 4/20 (düzeltme robot-seri'ye etki etmedi, gürültü içinde). 10 bot × 1000 gün: batma 1/10 (önce 3/10).

## Robot-seri teşhisi, maaş günü alım emniyeti (v120) ve boşluk analizi
- Robot-seri (İstanbul, hirsli bot, SERI=1) 20 tohum/600 gün 6/20 batıyordu. Seri tercihi yok (aynı bot, aynı şehir) kontrolü de 6/20 → sorun seriye özgü değil. Hiçbir koşuda robot aşamasına bile gelinmemişti. Batanların hepsinde aynı örüntü: kasada 200-500 bin varken makine/yer/altyapı/sanayi genişletme alımı (₺190-500 bin) maaş gününe günler kala kasayı sıfıra yaklaştırıyor, maaş+kira+taksit (₺150-220 bin) ödenemiyor. Gelir, doluluk, kredi ve robot sayısı batan/batmayan arasında ayırt edici değil.
- Düzeltme: `maasAlimEngeli(f)` (koruma.js): maaş gününe ≤ `MAAS_ALIM_GUN` (10) gün kala, alımdan sonra kasa + maaşa kadar vadesi gelen çekler < maaş+kira+taksit ise alım engellenir ("Maaş gününe N gün var… maaşa ₺X kısa kalır. Maaş gününden sonra tekrar dene."). Kapsam: makine, makine yeri, sanayi genişletme, altyapı, tesis bölümü. Kredi bakiyesiyle ödenen kısım kasadan düşmez. İşe alım bu engele takılmaz (onay sorulur).
- Sonuç (600 gün, 20 tohum): robot-seri 6/20 → 1/20, Ankara 5/20 → 1/20; 500. gün makine sayısı düşmedi (Ankara 11,4/11,4; robot-seri 9,8/10,8). 10 bot × 1000 gün: batma 1/10.
- Ankara doluluğu (yalnız ölçüm, düzeltme yok): saat ağırlıklı mesai doluluğu %67-70 (bot'un gün başı 08:00 anlık sayımı %46-49 veriyordu, yanıltıcı). Boş saatler (Ankara, 8 tohum/400 gün): %13,2 kuyrukta yalnız teslim bekleyen hazır seri parti var (atanmamış "iş" ama makine işi yok), %6,3 teklif var ama bot almadı, %3,8 atama gecikmesi, %2,4 program yazılıyor, %4,4 arıza/uç/bakım/servis, %3,0 operatör hasta/geç/yerine atanıyor, %0,3 iş-makine uyumsuzluğu.

## Maaş günü uyarısı + hazır seri parti ayrımı (v121)
- `maasAlimEngeli(f, devam)`: oyuncu dokunuşunda (`oyuncuAlim` sarmalayıcısı, ui.js: satinal, yeral, altyapi, genislet, bolumkur) engel yerine `maasuyari` penceresi açılır: kırmızı "Maaş gününe N gün var, maaşa ₺X kısa kalır." + Vazgeç / Yine de al (`maasyine` → `UI.maasAtla` ile alım tekrar çalışır). Bot, otomatik alım (genel müdür, makine önerisi) ve `UI.oyuncuAlim` olmayan her çağrı için engel + toast aynen kalır.
- `seriHazirBekler(o)` (seri.js): üretimi bitmiş, teslim gününü bekleyen, makineye bağlı olmayan seri parti. `gercekBekleyenIs()`, `makineyeGercekIs(m)`. Aktif işler listesinde ayrı "Teslime hazır (N)" bölümü; kart "Parti hazır (N adet), teslim gününü bekliyor"; Siparişler rozeti ve aktif iş sınırı (`siparisKabul`, `sorumluIsAta`) bunları saymaz; botun yük hesabı da saymaz.
- Makine kartı: gerçek iş yoksa "Boş, iş al" (dokununca Siparişler > Teklifler, `UI.bosMakine`); iş varsa "İş var, atanıyor". Teklifler: boş makineye uyan teklifler en üstte, yeşil çerçeve + "Boş makineye uygun" etiketi, üstte "N makine boş" satırı.
- Ölçüm (Ankara, 20 tohum, 400 gün, saat saat, mesai içi): çalışıyor %66,3 → %70,6. Aktif iş sınırının hazır partilerle dolması (%3,8-4,9 boş saat) da kalktı (%2,7). Kalan boşluk çoğunlukla "teklif var ama bot almadı" (%12,6).
- Bot 600 gün/20 tohum: Ankara batma 1/20 → 0/20, robot-seri 1/20 → 0/20; 500. gün makine 11,4→12,6 / 10,8→13,4; 10 bot × 1000 gün batma 0/10.

## Sabit yükseklik: üst bar, personel/işe alım ekranı (v122)
Telefonda "zıplama" şikâyeti ölçüldü (390 ve 360 px, headless Edge):
- **Asıl neden üst bar:** tarih satırı 1-3 satıra sarıyordu (ör. "· mesai dışı", "fazla mesai" eklenince), üst bar 129/135/152 px arasında oynuyordu (her gün 18:00 ve 08:00'de 17 px). Tüm ekranlar ve modalın üst kenarı kayıyordu. Düzeltme: `.ust-ad > span` her zaman 2 satır (clamp), `.rozetler` tek satır sabit 24 px (dar ekranda rozetler küçük).
- İşe alım penceresi `.ia-kutu` sabit %92 yükseklik (eskiden rol/aday sayısına göre 516-612 px).
- `.ia-chips.ia-iki`: işe alım (rol, vardiya/sırala, tesis) ve Personel filtre satırları 2 satır yer ayırır (76 px; Personel filtresinde 72 px), sığmazsa kendi içinde kayar.
- `giderOzet`: her zaman 3 satır (gider / gelir+kâr / uyarı), her biri 18 px, tek satır, rakamlar tabular.
- Aday paneli `.ia-detay` sabit yükseklik (min(500px, %80)), düğmeler alta yapışık. `iaYenileSatir` boş olsa da 17 px yer tutar. `.ia-ozet` min 88 px.
- Aday listesi saat başı yeniden çizilmiyor (yamaCocuk): aynı gün içinde 9 saatte 0 düğüm değişimi, yalnızca gün dönümünde aday yenilenince değişir.

## Stajyer alınamıyor teşhisi (v123)
- Lise stajyeri için tek engel **kontenjan** (`stajKontenjan` = makine/5, en az 1). Mevsim yalnızca üniversite stajyerini (Haz–Ağu) etkiler. Fazla personel kuralı ve gider uyarısı stajı engellemiyor (gider özeti yalnızca bilgi; kasada 1 maaş yoksa "Yine de işe al" onayı var).
- Hata: kontenjan doluyken "İşe al"a basınca `toast('uyari')` yalnızca zil bildirimine düşüyordu, ekranda hiçbir şey olmuyordu. Düzeltme: stajyer adayına `engel` (kontenjan dolu): kartta "Kontenjan dolu" etiketi, panelde kırmızı neden, düğme "İşe al · şu an alınamaz" (pasif). Tüm rollerde `engel` varsa düğme pasif.
- İşe al ekranında Stajyer rolünde "Kontenjan a/b · yeni adaylar N gün sonra"; Personel > Stajyerler > okul kartında kontenjan, sonraki aday yenilenmesi ve üniversite sezonu (şimdi yaz değilse "sonraki dönem N gün sonra").
- Aday paneli: içerik uzarsa panel kayar, düğme altta yapışık (sticky) kalır.

## Stajyer kontenjanı (v124)
- `stajKontenjanDetay()`: protokolsüz max(1, makine/5); protokollü max(3, makine/3); Hamza kadrodaysa +2. Satır: `stajKontenjanYazi()` ("8 makine / 3 = 2, protokol en az 3, Hamza +2 → 5"), Personel > Stajyerler (stajOzet + okul kartı), işe al engel metni, stajAl toast.
- Zaten var olan mekanikler: stajyer maaşı seviye-1 maaşının %30'u (üni %40); stajyer saatte %2 x özellik acemilik riski (yanlış malzeme/hurda/uç kırma, stajyer sayısıyla artar); "usta yanında" görevinde ustanın makinesi -%10; 6 ay sonra mezun olunca operatör (seviye tecrübeye göre, Hamza +1) alınabilir.
- Bot testi (bot7.js, STAJ=3, 12 bot x 600 gün): eski kural ort 1,3 stajyer / yeni 4,2; operatöre dönüşen bot başına 0,8 -> 2,8. Kontenjanı körlemesine dolduran bot (gider uyarısına bakmadan) yeni kuralda 1-2/12 batıyor ve makine sayısı 13 -> 9; gider uyarısına uyan bot 0/12, makine 13,2 -> 12,2.

## Stajyer faydası (v125)
- Acemilik riski saatte %1 (`STAJ_ACEMILIK`), Hamza varsa ayrıca x0,5 (`HAMZA_HATA`).
- Yardımcı işler: işbaşındaki (okulda/usta/CAM olmayan) her stajyer makine verimine +%3 x özellik etkisi, toplam en fazla +%15 (`stajyerYardimOrani`, `stajyerHizCarpani`). "Malzeme" görevinin eski %5'i kalktı.
- "Usta yanında" yavaşlaması yalnızca stajın ilk 60 günü (`STAJ_USTA_GUN`).
- Okul protokolü: stajyer maaşının %50'si karşılanır (`stajDestegi`, `stajyerMaas` net). Gider kartında brüt + "Staj desteği" satırı, Ofis > Kasa'da aylık destek satırı.
- Mezun operatör maaşı piyasa seviye maaşının %85'i (`stajMezunMaas`), sadakat 92, ilan beklemez (mezun penceresinden doğrudan işe alınır).
- Fabrika müdürü gider "riskli" iken stajyer almaz (`fmStajYonet`).
- Bot ölçümü (24 tohum, 600 gün, bot8.js): stajyersiz NV 3,32 milyon; eski kural 2,93 (-%12); yeni 3,46 (+%4, gelir90g +%10). Tohum başı sapma %33 olduğundan fark istatistiksel olarak anlamlı değil. Asıl yük Hamza Yiğit maaşı (₺6-8 bin/ay): botun Hamza'yı erken kabul ettiği her durumda stajyer net zararda; Hamza'sız stajyerli bot +%13 (NV 3,75 milyon). Bot Hamza'yı yalnızca 90 gün geliri >= 1,2 milyon ve gider riskli değilken kabul eder.

## Hamza Yiğit usta operatör (v126)
- Teklif yalnızca okul protokolü varken ve >= 3 stajyer (mezun olmayan) varken gelir (`hamzaTetikVar`). Mevcut `S.hamza` kayıtları aynen kalır.
- Hamza kabul edilince (ve eski kayıtlarda günlük kontrolde) `S.personel` içine `hamza:true` işaretli, maaşı 0 (maaşı yine `S.hamza.maas`'tan ödenir) Seviye 4 'dakik' operatör kaydı kurulur (`hamzaOperatorKur`). Kadroya operatör olarak sayılır, makineye normal atama motoruyla/elle atanır. İşten çıkarılamaz (`personelCikar`, `personelcikar` eylemi), moral/rakip teklifi/tecrübe/fazla personel önerisi dışında.
- Stajyer sayısı > 4 ise Hamza'nın makinesinde üretim x0,8 (`hamzaHizCarpani`).
- Hamza'lıyken stajyerlerin yardımcı iş verimi x1,35 (tavan +%20); usta yanındaki stajyer yarım yardım eder (`STAJ_USTA_YARDIM`).
- Bot: Hamza teklifini 90 gün geliri >= 1,2 milyon ve gider riskli değilken kabul eder (bot8.js varsayılanı).
- 48 tohum x 600 gün: stajyersiz NV 3,42 milyon; stajyerli Hamza'sız 3,62 (+%5,8, medyan -%0,2); Hamza'lı (geç kabul) 3,72 (+%8,9, medyan +%3,8); Hamza'yı hemen kabul eden bot 3,29 (-%3,7). Tohum başı sapma çok yüksek (%33+), farklar gürültüye yakın.

## Hamza teklif önerisi (v127)
- Teklif ekranı: son 90 gün geliri (`hamzaGelir90`) < ₺1,2 milyon ise sarı uyarı + "Şimdilik hayır"/"Yine de al"; eşik üstünde yeşil "Doğru zaman" + "Kadroya al". Eşik/bekleme: `HAMZA_GELIR_ESIK`, `HAMZA_HAYIR_GUN` (60).
- Yeniden sorma: teklif açılıp kabul edilmezse `hayirGun`; 60 gün sonra ya da gelir eşiği ilk kez geçilince (`esikSoru`) tekrar gelir. Eski `soru` üst sınırı (2) kalktı.

## Köprülü tezgâh düzenlemesi (v128)
- Teklif/aktif/proje kartlarında "Köprülü gerekir" etiketi; köprülü makine yoksa kabul düğmesi pasif ("Köprülü tezgâh yok") + kırmızı neden satırı. `kopruEngel(o)` (proje.js) hem `siparisKabul` hem `projeEngel` içinde: eski teklif kabul edilemez.
- Yeni proje türleri: "Büyük döküm kalıbı" (cycle 40-56), "Büyük alüminyum kalıp" (34-48), `kopru:true`; küçük/orta Döküm ve Alüminyum kalıp normal 3 eksen kaldı. Dev pres + Karoser + yeni ikisi `fiyatCarpan: KOPRU_PROJE_CARPAN` (1.25, data.js). Köprülü yoksa teklif edilmez (mevcut `ozel` süzgeci).
- Köprülü tezgâh 2 makine yeri kaplar (`KOPRU_YER`, `yerGerek`, `bosYerSayisi`, `yerIkinci` game.js): ikinci yer yolda iken `gelen.ikinci`, kurulunca aynı `makineId`; çizimde ikinci yer gizlenir; satışta iki yer de boşalır. Eski kayıtta tek yerde duran köprülü aynen kalır. Mağaza kartında "2 makine yeri kaplar", yer yetmezse düğme pasif + yazı.
- atama.js:47 yorumu düzeltildi (köprülü normal 3 eksen işi yapabilir, boyut kontrolü yok).
- Bot ölçümü (24 tohum x 600 gün): bot köprülüyü gün ~500'de alıyor, 600 günde 24 botta en çok 5 köprülü proje; x1.0/1.25/1.5 sonuçları aynı çıktı. Köprülü alan bot -%1 ile -%2,7 (gürültü içinde, öne geçmedi). Çarpan bot ile ayarlanamadı; çarpan 1.25 olarak kaldı.

## Hamza emekli usta (v129)
- Maaş x0,425 (HAMZA_MAAS_ORAN; Bursa'da ₺4.300). Eski kayıtta `H.emekli` bayrağı ile maaş bir kez min(eski, yeni)ye iner. Zam istemez (zamBekleyen hep false), moral sabit 100.
- Yalnız gündüz: `vardiyaOf` Hamza için hep gündüz; `makineSaat` Hamza gece/hafta sonu/fazla mesaide çalışmaz (yerine adam konur ya da makine durur).
- "Emekli usta" etiketi + hikâye satırı teklif ekranı, kart ve işe alım listesinde. Gelir eşiği 600 bin (HAMZA_GELIR_ESIK). Bot: HZMIN=600000, HIMM=1 hemen kabul.
- Bot 24x600: stajyersiz 3,32M; stajyerli Hamza'sız 3,69M (+%10,9, medyan +%3,8); Hamza'lı (eşikli) 3,62M (+%8,9, medyan +%9,6); Hamza hemen 3,51M (+%5,5, medyan +%3,9).

## Ses efektleri (v130)
- js/ses.js: Web Audio ile üretilen 9 efekt (tik, kasa, kabul, uc, ariza, kritik, maas, basarim, makine) + isteğe bağlı atölye uğultusu. Ayarlar ayrı localStorage anahtarında (`cnc_ses_v1`: efekt açık, seviye Düşük, uğultu kapalı). Ayarlar penceresinde açma/kapama, seviye (3), uğultu ve "Sesleri dene" listesi.
- Kurallar: aynı tür en fazla 1 sn'de 1 (tık 90 ms); 2x/4x hızda yalnız kritik (+ oyuncunun kendi tıkı); arka planda çalmaz (visibilitychange suspend); iOS için ilk dokunuşta resume.
- Kanca noktaları: ui.js pointerup (tik), kritikEkle, game.js (teslim, uç, arıza, maaş günü, kabul, makine alımı), proje.js, basarim.js.

## CNC torna (v131)
- Makineler: Kuzey Torna KT-250 (`kuzey250`, torna:1, ₺54k) ve Hanse Dreh HD-400C (`hanse400c`, torna:2 C eksenli/döner takımlı, ₺135k); yalnız Sanayi Sitesi (`sadece:'sanayi'`). Tür: `makineTur` -> 'torna' / 'tornac'; iş türü `isTur` aynı. IS_UYUM: torna işi torna+tornac'ta, döner takımlı iş yalnız tornac'ta; frezeler torna işi yapmaz (IS_UYUM.eks3 torna içermez).
- Rol: `TORNA_GOREV` 'Torna Operatörü'. Torna tezgâhında yalnız o; frezede çalışamaz (`opTornaUyum`: otomatik atama, elle atama, yerine adam, üretim kontrolü). Ayar operatörü ('Operatör' + p.ayar) robot hücresi için her ikisine bakar. Aday: sanayi + torna varken `adayUret`; müdür/sorumlu otomatik alım; Personel > işe al "Torna" süzgeci; "Torna: n eksik".
- İşler (PARCALAR, `torna: 1|2`, kategori 'genel'): mil, burç, pim, flanş, bağlantı, seri cıvata; C eksenli: frezeli mil, valf gövdesi, çapraz delikli flanş, dişli mili (fiyat ~x1,4 / x1,3). Yalnız ilgili torna kuruluyken teklif; kartta "Torna gerekir" / "Döner takımlı torna gerekir"; torna yoksa kabul düğmesi pasif ve `tornaEngel` kabulde de engeller. Park karışımı: 't','tc' grupları.
- Uç/arıza/bakım/takvim/robot genel kurallarla aynı (robotUygun torna için açık). Öğretici ipucu 'torna' + Yardım kartı "Torna". Eski kayıtlar etkilenmez (torna makinesi yoksa hiçbir şey gelmez).
- Bot (TORNA=1, TT=8, TO=0.12): 48 tohum x 600 gün, torna almayan 4,00M, alan 4,09M (+%2,3, medyan +%1,5). İlk fiyat ayarında (x1,3/x1,2) +%0,6 idi, +%8 daha artırıldı.

## Gece/fabrika müdürü/şube kopyası torna desteği (b56f36f)
- `gece.js` `geceKurPlan/geceKur`: gece torna operatörü ihtiyacı ayrı hesaplanır (`hire.torna`, `tornaGunduz`), `geceAdayCek` TORNA_GOREV dalı. `yonetim.js` fabrika müdürü kadro eksiğinde torna eksiğine `Torna Operatörü` alır. `kopya.js` torna kadro satırı ve `kopyaOperatorAta` torna makinesine torna operatörü atar. vm uçtan uca test (tornalı tesis + şube kopyası) geçti.

## Savunma Sanayi Tedarikçisi lisansı (v132, `js/savunma.js`)
- Durum `S.sav = {durum:'yok'|'aktif'|'askida', sonHata, sayi, yilSon, askiBitis, askiNeden, sonDenetim, aktifGun, eski}` (tembel oluşur, `sav()`). Eski kayıtta geçerli savunma belgesi varsa lisans otomatik aktif (`eski:true`, başarım verilmez).
- Şartlar (`savunmaSartlar`): Sanayi/OSB, ISO 9001, Tesis Güvenlik Belgesi (BELGELER.savunma: el kitabı 90 gün, `on:['iso9001']`; bot için arşiv/kamera/soruşturma da gerekir), kalite sorumlusu, 365 gün hatasız teslim (7+ gün geç teslim, %25+ hurda ya da gecikmeden iptal sayacı sıfırlar) + en az 20 teslim. Başvuru ₺150.000, yıllık gözetim ₺45.000 (ödenemezse askı).
- Askı (90 gün): savunma işinde 3+ gün geç ya da %15+ hurda, savunma siparişi iptali, belge/kadro kaybı, yıllık ücret, ~60 günde bir rastgele güvenlik denetimi (iş güvenliği puanı <%65 ise %45 ihlal). Askı bitince şartlar tamamsa kendiliğinden açılır.
- `sertifikaAcik('savunma')` lisans aktif değilse false (eski Ankara savunma işleri de lisansa bağlandı). Yeni işler (`SAV_PARCALAR`, `sav:true`): Namlu gövdesi (döner takımlı torna), Kovan seri işi (torna), Mekanizma parçası (5 eksen), Kule bağlantı parçası ve Zırhlı araç şasi parçası (köprülü); kurgusal müşteriler; yalnız lisans aktif + uygun makine varken teklif. Fiyat ~x1,9 (belge çarpanı dahil ~x2,2), `hataOrani` +%1,5, geç ceza %20/gün (alt sınır %30) ve itibar -10. Kabul için kalite sorumlusu (`savunmaEngel`, `tornaEngel` zincirinde).
- Gizlilik: stajyer yardımı savunma işinde yok (`stajyerHizCarpani`), 30 günden yeni personel savunma işinde çalışamaz (`savunmaOpEngel`: makineSaat + yerineAdam; Hamza muaf). Ankara'da lisanslıysa +2 teklif. Kartta "SAVUNMA · sıkı kural" etiketi, Ofis > Kalite sonunda lisans kartı, başarım "Savunma sanayi tedarikçisi oldun", ipucu + Yardım kartı.
- Bot (SAV=1 lisans alır, SAV=2 yalnız hazırlık; runst5 S0/S1/S2, DAYS=900): 24 tohum. 600 gün: hazırlık-only 3,56M, lisanslı 3,54M (alanlarda ort +%0,5, medyan +%6,6; ISO'suz S0 4,14M — hazırlık maliyeti -%14). 900 gün: S0 10,13M, hazırlık-only 9,50M, lisanslı 10,57M (alanlarda +%26, medyan +%25,5). Yani lisans ~700. günden sonra kendini öder; botlar en erken ~gün 400-590'da alabiliyor.
- Sınırlar: şubelerde lisans yok (ana tesiste). Personel kartında "Güvenlik soruşturması" yazısı yok (operatör engellenirse yerine adam ya da makine durur). Telefonda denenmedi.

## Güvenlik soruşturması düzeltmesi (v133)
- Personel satırı/detayında "Güvenlik soruşturması: N gün kaldı" ya da "Savunma işine uygun" (lisans yokken gizli); Personel süzgeci "Savunmaya uygun N" (`pfsav`).
- `makineUygunIs`: savunma işi yalnız gündüz (gece açıksa gece) operatörünün soruşturması bitmiş makineye konur; yoksa iş sırada bekler, makine normal iş alır (`isUyumMesaj` nedeni yazar). `vardiyaAta`: savunma işli makineler önce doldurulur (`cek`), yalnız soruşturması bitmiş kişi konur, bitmemişler normal işe; soruşturmadaki kişi savunma makinesinde `sabit` sayılmaz. Uygun kimse yoksa makine operatörsüz kalır.
- Teklif kartında "Uygun personel: N" (iş türüne uygun rol + soruşturması bitmiş).

## Savunma işi duraklatma (v134)
- `makineSaat` başında `savunmaDurakKontrol`: makinedeki savunma işinin operatörü yok/soruşturmada ise önce uygun biriyle takas (`savunmaOperatorTakas`), olmazsa vardiyada uygun kimse yoksa iş duraklar (`o.savDur`, adetler `o.iyi/hurda` ve parça ilerlemesi korunur, makine serbest kalır ve normal iş alır).
- Devam: `sorumluIsAta1` duraklatılmış işi öne alır, `programAta` programı yeniden yazmadan `savunmaDevamEt` ile sürdürür. Günlük `savunmaDurakGunluk`: hazır tezgâh yoksa normal işi (acil/proje/seri değilse) sıraya alıp tezgâhı savunma işine verir.
- Bildirim: duraklatınca uyarı "Savunma işi duraklatıldı: uygun operatör yok. Teslim tarihine N gün var."; teslime 5 gün kala (hâlâ duraklıysa) kritik. Takvimde sarı, 5 gün ve altı kırmızı; kartta "DURAKLATILDI" etiketi.

## Genel kontrol: 10 bot x 1000 gün (v134, kod değişmedi)
Aynı 10 yapılandırma/tohum (run10j.sh: y-konya, y-bursa, y-izmir, h-bursa, h-istanbul, h-ankara, t-konya, t-istanbul, dokum, robot-seri). `r11` = v121 sonucu (bot5), `r12` = aynı bot5 şimdiki kodda, `r13` = bot8 (stajyer + Hamza + torna + savunma lisansı) şimdiki kodda.

| Ölçüt | v121 (r11, bot5) | bot5 şimdi (r12) | bot8 şimdi (r13) |
|---|---|---|---|
| Batma | 0/10 | 1/10 (h-bursa, gün 541) | 0/10 |
| 600. gün makine (ort) | 12,9 | 13,8 | 14,9 |
| Son net varlık (NV, ort) | 7,83M | 8,44M | 10,80M |
| Son değer (sıralama değeri, ort) | 29,9M | 31,7M | 39,1M |
| Ortalama doluluk (çalışan saat payı) | %74,3 | %74,0 | %71,3 |
| Tamir günü (ort / makine-gün) | 29,7 / 16,3 | 28,0 / 15,0 | 29,4 / 15,6 |
| Stajyer | ölçülmedi (bot5 almıyor) | - | ort 6,3 stajyer, 15 mezun |
| Torna alan bot | 0 | 0 | 9/10 (ort 1,8 torna tezgâhı) |
| Savunma lisansı | - | - | 2 aktif (y-konya 116, h-bursa 276 savunma teslimi), 0 askıda, 8 almadı |
| Bot hatası / konsol (M.hatalar, kritik) | 0 | 0 | 0 |

- Batma: bot5 h-bursa (tohum 104) gün 541'de ödenemeyen 2 maaş günüyle battı (para ≈0, 12 makine). Git geçmişinde bisect: batma `5fb9890` (v126, Hamza/stajyer yardımı) ile başlıyor; v125 ve öncesi yaşıyor; bugünkü commitler (v131-v134) sonucu değiştirmiyor (4137a34..41fd108 hepsi aynı gün 541). Hamza teklifini kapatınca da batıyor, yani Hamza kabulü değil, v126'daki stajyer yardımı/hız değişimi bu tohumun yörüngesini kaydırıyor; bot5 kasayı sıfıra kadar harcayan eski bir bot, tek tohumluk yörünge duyarlılığı. Oyun hatası olarak değerlendirilmedi, v121 sonrası ilk 1000 günde 1/10.
- Doluluk bot8'de biraz düşük (%71,3): torna/köprülü/savunma ek tezgâhları ve iş türü ayrımı; NV +%38 olduğundan sorun sayılmadı.
- Savunma: 10 botun 8'i 1000 günde lisansı alamadı (ISO/savunma belgesi denetimi gecikiyor ya da 365 gün hatasız şartı); alan 2 botun savunma cirosu 9,0M ve 21,9M. y-konya'da bir askı yaşanıp (gec 7) lisans yeniden aktif oldu; `askiNeden` metni aktif durumda da eski nedeni gösteriyor (yalnız kart içinde, aktifken kullanılmıyor).
- Yükleme/uyumluluk: 16 eski kayıt (snap_*: anadolu, hirsli, osb, temkinli, yeni; gün 100-700) `yukle()` ile açıldı, 45 gün ilerletildi (saatIlerlet), hata yok, `S.sav` tembel oluştu. Tüm js dosyaları `node --check` temiz. CDP'de 390/360 px ekranlarda konsol hatası ve taşma görülmedi. Telefonda denenmedi.

## 10 bot x 2000 gün (bot8, r20; kod değişmedi, v134)
Bot8 (STAJ=3 HZMIN=600000 KALIP=1 TORNA=1 SAV=1) 10 yapılandırma/şehir, tohum 201-210, 10 süreç paralel. Bot araçlarına başarım sayacı, Anadolu aşaması, S anahtar boyutları eklendi (yalnız test aracı).
- İlerleme (hayattakiler): 250. gün 6,7 makine / NV 0,7M; 500: 12,3 / 2,4M; 1000: 17,9 / 11,2M; 1500: 22,3 (medyan 17) / 16,4M; 2000: 25,8 (medyan 17) / 25,7M (medyan 13,5M). Personel 8 → 18 → 37 → 53 → 70. Başarım ort. 12,9 → 19,0 → 21,8 → 22,6 → 22,8 (/30; ort. 21,2 batan dahil).
- Hedefler: batan 1/10 (t-istanbul, gün 151: ikinci maaş günü, 3 makine). OSB'ye geçen 6/10 (gün 921-1531), 60+ makine 1/10 (h-istanbul gün 1521, 63), şube kuran 3/10 (gün 601-721), savunma lisansı 4/10 (gün 394-435, hepsi 400 civarı), Anadolu Tezgâh 0/10 (bot AR-GE "Kendi tezgâhını tasarla"yı almıyor; ISO eksik botlar da engelli: bot sınırı).
- Durgunluk: y-konya (14 makine) son makine 581, son başarım 731; robot-seri 731; y-bursa 1401; dokum 1071; h-istanbul 1551; yalnız t-konya sonuna kadar yeni makine alıyor. OSB geçişi bot kasasını 9-10M azaltıyor ama makine sayısı ve gelir artmıyor (h-bursa 26 makine, NV 17,4M → 7,6M, sonra 500 günde 10,5M'ye toparlandı).
- Ekonomi: borç ~0 (hepsi); para birikiyor (y-konya 23M, robot-seri 34M, h-istanbul 82,6M). Aylık gelir/aylık gider 5-16 kat: geç oyunda gider baskısı yok.
- Teknik: kayıt boyutu 500/1000/1900. gün 210-365 / 190-330 / 240-494 KB (h-istanbul 241 → 329 → 494); `S.progKutup` (parça başı son program günü) h-istanbul'da 37 KB ve sınırsız büyüyor, `subeler`/`personel`/`makineler` makine sayısıyla; `bildirimler` 100'de sabit (BILDIRIM_LIMIT). Gün hesabı (10 süreç paralel, saf ms): 1-500. gün 6-9 ms, 1500-2000. gün 3-216 ms (h-istanbul 63 makine 216 ms/gün). Konsol/bot hatası 0.

## Aşama 1–3 (geç oyun canlandırma, devam ediyor)
- A1: progKutup 90 gün temizliği (kayıt -%3…6), lisans geri gelince askı nedeni silinir. t-istanbul batışı: 12 tohumda 1 (nakit akışı zamanlaması, İstanbul dengesi bozuk değil) -> denge değişmedi.
- A2 (js/ana.js): OSB'de 'Ana sanayi' yıllık seri sözleşmeler (x1,8 adet, x1,15 fiyat, 2 aksamada fesih), OSB teklif +%50, büyük işte +%15 fiyat, kira 1,9/2,4/3,3, trafo ucuzladı. r24 (10x2000): ana sözleşme 4/10 botta, ama OSB maliyeti 300 günde çıkmadı (6/7 OSB botundan yalnız t-konya toparladı); h-bursa 1561'de battı. HEDEF TUTMADI, ayar gerekir.
- A3 (js/dikey.js, ilk sürüm): CMM/ısıl işlem/kaplama/bileme tesisleri (OSB'de dış hizmet kesintisi bitirir, yeni iş türleri), meslek vakfı (itibar + yıllık 2 kalifiye aday), Ofis > 'Hedefler ve yatırımlar' kartı. vm testi geçti; telefon/390px testi YOK; bot bu yatırımları henüz almıyor; ihracat Avrupa ve Anadolu botu yapılmadı.

## OSB teşhisi ve tasarım düzeltmesi (r24 -> r31)
**Teşhis (r24, OSB'ye geçen 7 bot, geçiş öncesi 300 gün vs sonrası):**
- Maliyetin neredeyse tamamı tek seferlik: arsa+bina ₺10M (+ trafo ₺6,6M, taşınma ~₺0,3M). Kira aylık yalnız ~₺32 bin, taşınma durması (1-2 gün/makine) ihmal edilir, ana sanayi cezası yok.
- Net varlık (NV) hesabında OSB binası hiç sayılmıyordu: `siraYatirimDegeri` diğer tüm yatırımları bedeliyle sayıyor, OSB'yi saymıyordu. Yani NV geçişte ₺7-9M "kaybolup" geri gelmiyordu; bu bir ölçüm hatasıydı.
- Y-botları (hedefMakine 14) OSB'ye geçince geçişte 14, 450 gün sonra yine 14 makine: kapasite boş, getiri yok. Giderler 250 bin -> 580 bin/ay.
- Geçişte makine: y 14, h-bursa 26 -> 35, h-ankara 18 -> 27, t-konya 26 -> 38.
**Yapılanlar:** OSB şartı 22 makine + %75 doluluk (30 gün, `geceDoluluk`), ekranda "Henüz erken"; Sanayi arka hol 20 -> 24 yer (yoksa 22 makineye ulaşılamıyordu; eski kayıtlara yeni yerler otomatik eklenir); bina 7M -> 5M; kira kullanılan makineye göre (0,9 + 0,035 x makine, en az 22); trafo kademeli (600 kW x3: 1,4M/1,4M/1,6M); OSB ve dikey tesisler net varlıkta bedeliyle sayılır; kademeli taşınma zaten vardı (eski atölye inşaat süresince çalışır, bölüm bölüm taşınır). Bot: OSB'de yeni kapasiteyi doldurur, sanayi ek trafo başvurusu, AR-GE zinciri (yhi, robot, cmm, kaliteyon, anadolu), dikey tesis ve vakıf alımı, Anadolu için tasarım departmanı + montaj.
**Not:** Bot kuralları sanayide "ek trafo" başvurusu yapmadığı için ~19 makinede takılıyordu (bot kaynaklı).

### r32 sonucu (10 bot x 2000 gün, A2 düzeltmesi + A3 ilk sürüm)
- Batma 1/10 (t-istanbul gün 151, OSB'den bağımsız erken oyun nakit zamanlaması; OSB kaynaklı batma 0).
- OSB'ye geçen 2 bot (h-bursa 1391, t-konya 1041; y-botları artık 22 makine şartını geçemiyor): NV'de geçiş maliyeti 300 gün içinde çıktı (h-bursa 30,8 -> 36,4M, t-konya 18,9 -> 30,3M; bina artık NV'de sayıldığı için "geçiş anı" düşüşü yok). Bina sayılmadan (r28): 4 OSB botundan yalnız h-istanbul 300 günde, t-konya ~450 günde toparlıyordu.
- Anadolu Tezgâh: 3 bot tamamladı (h-istanbul 801, h-bursa 881, h-ankara 1001). Bot takılma sebepleri: tasarım departmanı, montaj bölümü, ölçüm odası kalibrasyonu (oyun hatası değil).
- Son makine/son başarım 1200 sonrası: yalnız h-bursa ve t-konya. Anadolu'yu bitiren h-istanbul/h-ankara OSB'ye geçmeden 800-1000'de duruyor.
- Gelir/gider 1500-2000: 6,0-11,5x (hedef 2-4x tutmadı; Aşama 4 zorlukları bunu hedefliyor). Ana sanayi sözleşmesi OSB botlarında 2-3 adet.
- Telefon testi yok; CDP 390/360px: Hedefler ve yatırımlar kartı taşma yok, tesis satın alma çalışıyor.

## Aşama 4 + Tezgâh üreticisi (r34)
- js/zorluk.js: zorluk düzeyi = tesislerdeki toplam makine (20 ve altı 0, 50 -> 1). Hepsi önceden haber verilir: sektörel durgunluk (30 gün önce haber, 2-3 ay, teklifler %10-25 az, ilk en erken 500. gün), maaş zammı talebi (20 gün önce haber, 15 gün karar: tam/yarım/reddet; reddedersen moral -3 ve 4 ay transfer riski x2), rakip transferi (7 gün karşı teklif; sadakat 75+ olan reddeder), tek müşteri bağımlılığı uyarısı (%35+), ödeme gecikmesi (20 gün önce haber, alacak sigortası ile 15 güne iner), nadir konkordato (ölçek 0,6+, sigortayla zarar yok), büyük işletme vergisi (ciro x 0,15 x ölçek, aylık gidere eklenir). Savunma lisansı seviyeleri: 8 ve 24 teslimde seviye 2/3 (fiyat +%12/seviye, hurda eşiği -0,02, gözetim ücreti +%25/seviye, yıllık hacim 2 x seviye altında +%50, 60 gün önce uyarı).
- js/tezgah.js: bayi ağı (10 şehir, her biri sipariş sıklığı +%12, aylık ₺20k), yedek parça geliri (aylık, satılan tezgâh başına), ihracat bölgeleri (Ortadoğu, Balkanlar, Avrupa bayi ağı [ISO 9001 + fuar]), model zinciri AT-1000 -> AT-K köprülü -> 3+2 -> 5X, fuar yılda bir, ilk Anadolu Tezgâh (seri 001) müzeye girer (hikâye bildirimi). Anadolu aşamaları x4 süre, TR eşiği ilk 70, AR-GE "anadolu" 120 gün.
- Dikkat: aksiyon adı çakışması (eski `zamver` varmış); yeni aksiyonlar `zorzam`, `tzbayi`, `tzbolge`, `zkarsi`, `zbirak`, `zsigorta`.
- r34: batma 1/10 (t-istanbul 151, erken oyun). Anadolu ilk tamamlanma: h-istanbul 1121, h-ankara 1311 (hedef 1100-1400 tuttu); ikisi de 2000'e dek 10 bayi, 3 bölge, yedek parça (2-2,5M), zam/transfer olaylarıyla meşgul. Son makine/başarım 1200 sonrası: h-bursa, h-ankara, t-konya (h-istanbul değil). Gelir/gider 1500-2000: 4,6-10,4x (önce 6-11,5x); 2-4x hedefi TUTMADI.
- Testler: vm (tüm olaylar, bayi, yedek, müze), CDP 390/360 taşma yok. Telefonda denenmedi.

## Geç oyun harcama yerleri + erken oyun koruması (js/harcama.js, bot8 r35/r36)
- Gelir/gider 2-4 hedefinden vazgeçildi (rapor edilir, hedef değil). Yerine isteğe bağlı büyük harcamalar: Ofis > "Büyüme ve yardım" (`S.harc`): bölge fabrikası (2 adet, 18M/28M, min 30 makine, aylık fason geliri 14k x makine, teklif +%8), yurtdışı satış ofisi (ihracat sıklığı x1,6, dış ticaret uzmanı), Yıldızspor ve Çınartepe Meslek Lisesi sponsorlukları (itibar, lise: yıllık 2 aday), babanın adına teknik lise atölyesi (hikâye anı, başarım `babaokul`, yıllık 1 kalifiye aday), showroom/teknoloji merkezi (Anadolu tezgâh sipariş sıklığı x1,3). Giderler `ekMaas`'ta (`harcGider`), yatırım değeri sıralama NV'sinde (`harcYatirimDegeri`). Başarımlar: `babaokul`, `hayirsever` (4 yer).
- Erken koruma: ilk 180 gün, maaşa 5 gün kala kasa yetmiyorsa Hacı Usta teklif penceresi (`haciteklif`, eksik kadar, 90 gün vade, bir kez); "Gerek yok" ya da kapatmak teklifi bir daha getirmez; maaş gününde hâlâ yetmiyorsa ve teklif reddedilmediyse otomatik verilir (`haciErkenOdeme`). Eski 10k'lık eksiye düşme Hacı Usta'sı ayrı ve duruyor.
- r35/r36 (10 bot x 2000 gün, bot8 `harcBot` + teklif kabulü): batma 1/10 (t-istanbul gün 151: teklif 26. günde kullanıldı, ikinci/üçüncü açık sonra yatırım kredisi taksitleriyle batış; yani erken batış sürüyor). 7 bot en az bir harcama yeri kullandı (6 bot >=2). Fabrika: yalnız h-istanbul (1768. gün, fason 2,5M); satış ofisi h-istanbul 1066, h-ankara 1675; showroom h-istanbul 1065. Anadolu ilk tamam: 1071 / 1271 / 1521 (h-istanbul 1100 altı). Gelir/gider (1500-2000): 5,3-14,2 (hedef değil).
- Telefonda denenmedi. CDP 390/360: taşma yok, `harcal` ve `haciteklifkabul` çalışıyor.

## Erken batış düzeltmesi + ekonomi çalışmasının kapanışı (SON DURUM)
- Hacı Usta erken teklifi: ilk 180 günde en çok 2 kez; ikincisi ancak ilk borç ödendikten sonra (`borc.erken`); yalnız maaş+kira+mesai gerçekten ödenemeyecekse (kredi taksidi hesaba katılmaz, vadesi gelen çekler sayılır); teklif maaşa 1 gün kala (`erkenKorumaGunluk`, game.js `maasaKalan()===1`), reddedilmezse maaş gününde otomatik verilir. `S.haci.erkenSay`, `erkenRed`.
- Taksit erteleme (`taksiterteleme` penceresi, ilk 365 gün, bir kez, `S.ertele`): kasa maaş + taksiti karşılamıyorsa banka taksitleri 2 ay erteler, ertelenen taksitlere %5 faiz farkı kalan taksitlere eklenir (`b.ertele`, `krediOde` atlar, `taksitToplami` sayılmaz). Reddedilmezse maaş gününde otomatik.
- Kredi kartında ilk 180 gün uyarısı: "Yeni başlayan atölye için riskli: aylık taksit X, son ay kârın Y." (ui.js `krediKarti`, yalnız çekilebilir tutar varken görünür).
- bot8: `haciteklif` ve `taksiterteleme` kabul; `M.harcS.haci/ert`.
- t-istanbul profili 20 tohum x 600 gün (seed 208 + 401-419): batma 0/20. Koruma yalnız 3 tohumda Hacı (hiçbirinde 2.), 1 tohumda erteleme kullanıldı; yani çoğu tohum zaten sağlamdı. Karşılaştırma için korumasız taban koşu yapılmadı; seed 208 eskiden 151'de batıyordu, şimdi yaşıyor.
- 10 bot x 2000 gün (r37): batma 0/10. Anadolu ilk tamam 1071 (h-istanbul), 1521 (h-bursa), 1711 (h-ankara; 1100-1400 dışı). h-istanbul fabrika dahil 6 harcama yeri; 9 bot en az bir harcama yeri. Gelir/gider 5,3-14,2 (hedef değil). Bot hatası 0.
- Ekonomi çalışması KAPANDI: gelir/gider 2-4 hedefi bırakıldı; açık kalanlar: y-botlar (14 makine) geç oyunda durağan, Anadolu süresi bot yoluna göre 1071-1711 arası, fabrika yalnız bir botta denendi. Telefonda denenmedi.

## Savunma: şehre göre teklif + tesis tesis güvenlik belgesi (savunma.js, sube.js, harcama.js; bot8 r38-r41)
- Lisans firma geneli (`savLisansAktif`), Tesis Güvenlik Belgesi tesis bazlı (`savTesisBelge`; ana: `savunma`, şube: `savunma@id`); `savunmaAcik()` = ikisi birden. Eski kayıtlar: ana tesisin belgesi aynen geçerli. Belgesiz tesiste savunma teklifi kilitli görünür: "KİLİTLİ · Bu tesiste güvenlik belgesi yok"; kabul denemesi aynı mesajı verir.
- Şube belgesi: hazırlık 60 gün + denetim (5-9 gün), ücret 40.000 + 60.000 hazırlık; ISO 9001, firma lisansı ve şubede Sanayi tesisi kademesi gerekir; denetim kaliteHazirlik puanıyla (eğitim, soruşturma vb. her tesiste ayrı). Bölge fabrikası (harcama.js): aynı ücret/süre, denetim %85 geçer, belgeliyse fason geliri x1,25 (makinesi olmadığı için iş atanmaz).
- Şehir oranları (`SAV_SEHIR_ORAN`): Ankara 1,0 · Eskişehir 0,9 · İstanbul 0,7 · Konya 0,6 · Bursa 0,5 · Kocaeli 0,45 · İzmir 0,4 · Kayseri 0,35; ağırlık = 14 x oran x iş türü çarpanı; `savunmaTeklifEk` = round(2 x oran). 9 iş türü (`sehirTur`): Konya döküm/torna/namlu/kovan, Bursa+Kocaeli şasi/aks, İstanbul hassas/optik 5 eksen, Eskişehir+Kayseri hava aracı. Ana yükleniciler şehir başına hayali (`SAV_YUKLENICI`). Savunma işine uygun bayrağı olmayan parçalar (aks, hava aracı bağlantı) her tesiste çıkar.
- Not: eski kodda savunma ağırlığı şehirden bağımsızdı (ana tesiste her şehirde aynı); ayrım yalnız şubeler için yoktu. Şimdi Ankara dışı şehirlerde savunma payı eskisinden düşük.
- Güvenlik soruşturması ve stajyer yasağı kişi/iş bazlı olduğundan her tesiste zaten geçerli; duraklatma kontrolü (`savunmaDurakGunluk`) artık şubelerde de çalışır.
- Ofis > Kalite lisans kartı: "Tesis güvenlik belgeleri" satırları (ana, şubeler, bölge fabrikaları; durum, başvuru düğmesi). Şehir şehir ciro: `S.sav.sehirCiro/sehirSay` (teslimde tesisin şehrine yazılır).
- Bot sonuçları: bkz. rapor. Bot şubeleri küçük (4-8 makine), lisans bot koşularında çoğu zaman askıda (gecikmeli iptal / hurda) olduğundan şubelerde savunma cirosu ölçülemedi; mekanik vm testiyle doğrulandı (belgesiz kilit, belgeli kabul). Telefonda denenmedi.

## 5 eksen önceliği ve 3 eksen işlerinin 5 eksene kayması (atama.js: e5Oncelik, e5Kaydir, isMakineEsle; r47 önce, r50 sonra)
- Zaten vardı: iş-makine uyum hiyerarşisi (IS_UYUM: 3 eksen işi 3 eksen/3+2/5 eksen/köprülüde yapılır; köprülü ve torna işleri 5 eksene gitmez), tam uyum önceliği (`isMakineEsle`: 5 eksen işi önce 5 eksen tezgâha), üst makinede yapılan işe ek maliyet (`IS_MAKINE_MALIYET`: 5 eksen %8, 3+2 %4 parça fiyatı üzerinden; teslimde `ustMal`), 5 eksen operatörü kendi tezgâhında her işi yapar.
- Yeni: `e5Kaydir` (her saat, sorumlu varsa): operatörü hazır boş 5 eksen tezgâh ve sırada iş varken sorumlu olasılık beklemeden atar (5 eksen işi önce, yoksa teslimi yakın 3 eksen/3+2). `e5Oncelik`: teslimi 2 gün içindeki 5 eksen işi sırada, tüm 5 eksen tezgâhlar doluysa, orada çalışan 3 eksen/3+2 işi (teslimine en az 3 gün olan, savunma/proje/seri/robot hücresi olmayan) duraklatılır: yarım parça saklanır (`o.kesDur`), iş sıraya döner, boşalan tezgâhta program yeniden yazılmadan sürer (`e5Devam`, elle program yüklemede de). `isMakineEsle`: tam uyum yoksa 3 eksen tezgâhta yapılamayan 3+2 iş, teslimi en çok 3 gün geç olsa da öne alınır.
- Etiketler (ui.js): aktif işte "5 eksende işleniyor · +%8 maliyet"; teklif kartında kuyruk taşarsa "5 eksende işlenecek"; duraklatılan işte "Duraklatıldı: teslimi yakın 5 eksen işine yer açıldı…".
- İstatistik: `S.istat.bekToplam/bekSay` (kabulden ilk atamaya bekleme, tür bazında; `o.kabulGun`, `o.atamaGun`), `S.istat.e5Kes` (kesme sayısı). Gece vardiyası: `e5Kaydir` gece sorumlusuyla çalışır; robot hücrelerinde boş makine ataması aynı, ancak robot makinedeki iş kesilmez.
- Ölçüm (10 bot x 2000 gün, öğlen örneklemesi, bot8 `e5Ornek`; E5OFF=1 eski davranış): 5 eksen doluluk %66,9 -> %73,1; operatörlü boş 5 eksen %12,7 -> %8,4; boş 5 eksen + sırada iş olan gün 2059 -> 866 (1 günden eski bekleyenle 1014 -> 480); kabulden atamaya bekleme 3 eksen 0,90 -> 0,86 gün, 5 eksen 0,92 -> 0,91, 3+2 1,80 -> 1,91; 1+ gün bekleyen 3 eksen işi 3,63 -> 3,69. Batma 0, bot hatası 0. Kesme (duraklatma) yalnız 1-2 botta tetiklendi (r49: t-konya 44).
- Sınırlar: kural sorumlusuz oynarken oyuncunun elle atamasına karışmaz; y-bursa gibi botlarda 5 eksen hiç kullanılmadı (bot 5 eksen operatörü/atamasını yapmıyor). Telefonda denenmedi.

## Geç oyun nakit koruması (js/nakit.js; dökümhane teşhisi, d0/d1/d3 ve r55)
- Teşhis (dokum profili, 12 tohum 701-712 x 2000 gün): 5/12 batıyor. Hepsinde ölümden 36-95 gün önce İSG denetimi cezası (sabit 150.000 TL, "üretim durduruldu: dökümhane") var; bot İSG'ye yatırım yapmıyor. Kriz yılı, konkordato, haciz, büyük yatırım, yeni borç yok. Bot 6 makine / 12-19 kişi ile kronik ince marjda (aylık gider 150-215k, maaş günlerinde kasa 0-60k). Hayatta kalan tohumlar da aynı cezayı yedi ama kasada 250k+ tampon vardı. Ceza tutarı kasıtlı olarak değiştirilmedi (yumuşatma önerisi kullanıcıya bırakıldı).
- Sistem (gün >= 180, nakit koruma açıkken): `nakitGunluk` 30 günlük net akış ortalamasından maaş günü kasa tahmini çıkarır; maaşa <= 30 gün kala açık varsa 25 gün arayla "Nakit sıkışıyor" olayı (öneri listesi: çek kırdır, kısa vadeli 6 ay işletme kredisi, yatırım ertele 30 gün, peşin iş ağırlığı, taksit ertele, son çare makine sat).
- Maaş günü `nakitMaasKurtar` (ödemeden önce): çek kırdırma -> kısa kredi -> yatırım/işe alım dondurma (30 gün) -> yalnız iflasa bir adım kala (S.maasOdenemedi >= 1) acil makine satışı; önce boştaki, yetmezse işli tezgâhlar (iş duraklatılıp kuyruğa döner, ilerleme korunur; babanın tezgâhı satılmaz).
- Ölçüm: dokum 12 tohum batma 5/12 -> 3/12 (701, 706, 712 hâlâ batıyor; üçünde de 5 makine satıldı, yalnız baba tezgâhı kaldı, açık 62-226k: tüm basamaklar tükendi). 10 bot x 2000 gün (r55): 9/10, dokum 1531 -> 1771. Kredi basamağı hiç işlemedi: kredi, aylık net kâr oranına bağlı geri ödeme gücü sınırına takılıyor (ince marjlı firmaya banka vermiyor).
- Sınırlar: telefonda denenmedi; 390/360 px modal taşma yok (headless Edge). Kalan batışların kökü İSG cezası + ince marj.

## Dökümhane düzeltmeleri: İSG denetim akışı + dökümhane ekonomisi/kampüsü (d4-d6, r56)
- **Asıl bulgu:** bot dökümhaneyi hiç çalıştırmıyordu (ekipman 1 Mn kasa şartı, ekip alımı `adaylar` nesnesine `.length` baktığı için hiç işlemiyordu; `isgBot` yalnız `S.sanayi` için çalışıyordu). Önceki "dökümhane batışı" aslında dükkân + boş dökümhane kirası + İSG cezasıydı. Bot düzeltildi (ocak/ekipman toplamı karşılanınca hepsi, sonra ekip, ocak2, otokalıp, kampüs; teklifleri marja göre sıraya alır; İSG hava/elbise/alg/vinç dahil).
- **İSG denetimi (isg.js):** eksik var ve puan >= 30 ise önce uyarı + 30 gün düzeltme süresi (ceza yok); süre sonunda kontrol: eksik sürerse ceza (puan < 50 ise x1,5), düzeltildiyse "geçti". Puan < 30 ağır ihlal: doğrudan ceza. Ceza = eksik x 5.000 x `isgCezaOlcek()` (personel/12, 0,35-4); tavan = personel x 3.500 (en az 15.000, en çok 150.000). Üretim durdurma yalnız ihlalli bölümde (dökümhane: hava/elbise < %50 ve puan < 50; hassas bölüm: makine koruma) ve eksik giderilince kalkar (`isgDurdurmaKontrol`, günlük). Sabit 3 günlük durdurma kalktı.
- **İSG risk puanı** (`isgRisk()`, Ofis > İş güvenliği, düşük <= 30 / orta <= 55 / yüksek): (100-puan) x 0,8 + taban (dökümhane 32, diğer 6) + uzman/hizmet yoksa 8. Dökümhanede taban yüksek: tam yatırımla ancak "orta"ya iner (~%38). Risk denetim aralığını (`isgDenetimAra`: 365 x (1,4 - risk/100)) ve kaza sonrası denetim olasılığını belirler.
- **Dökümhane ekonomisi (data.js):** döküm birim fiyatı x1,3 (`DOKUM_FIYAT_CARPAN`), paket primi 1,15 -> 1,35, teklif sayısı [3,5] / ikinci ocakla [4,6], sıra 4 / 6, ocak2 38 kW, otokalıp 20 kW, elektrik kademeleri 4000/8000 kWh -> 12000/24000 kWh ve çarpanlar 1,0/1,25/1,5 (eskisi 1,0/1,4/1,9: 800 günde elektrik 693k, döküm gelirinin 2 katı).
- **Neden 6 makinede kalıyordu:** dökümhane yolunda Sanayi Sitesi yok, `maxYer` hep 6, aktif iş limiti 6. Yeni **dökümhane kampüsü** (`DOKUM_KAMPUS`, Atölye > Dökümhane > "Atölye alanı"): Yan hangar 12 yer (140k, kira x1,35, aktif 12, +3 teklif, adet x1,25), Kampüs 20 yer (380k, kira x1,8, aktif 20, +7 teklif, adet x1,5). Sanayi Sitesi'ne geçince sanayi kademeleri geçerli.
- kalite.js: şube denetim kayıtları (`K.subeDen`, belgesiz) ve `savunma@şube` belge anahtarları `kaliteDenetimYap` / gözetim planında hata veriyordu (2 uzun koşuda bot durdu); korundu.
- Ölçüm (dokum profili 12 tohum x 2000 gün): önce 5/12 batma, nakit koruma sonrası 3/12 (d3); şimdi (d6) 0/12 batma, 1000. günde makine 23-24 (12/12 >= 15). 10 bot x 2000 gün (r56): 10/10; dokum botu 1000. günde 24 makine / 6,5 Mn (diğer botlar 14-27 makine, 2,6-18 Mn: aşırı cazip değil). Nakit koruma hiç devreye girmedi.
- Sınırlar: bot dökümhane paket/dış iş seçiminde yalnız tahmini marj >= %22; telefonda denenmedi (390/360 px Ofis İSG kartı ve kampüs kartı headless Edge'de taşmıyor).

## Tesis ofisi: şube/merkez ofisi, yerel ve merkez departmanlar, tesis kâr-zarar (r57)
- **Hata teşhisi:** başka tesise geçince Ofis ekranı çökmüyordu (2 şubeli kayıtta tüm akordiyonlar açıkken `ofisSayfa` hatasız çizildi; bu yüzden "açılmıyor" kısmı üretilemedi). Gerçek sorun: Ofis tamamen tek (merkez) `S.ofis` üzerine kurulu, tesisten habersizdi; şubede ana tesisin departmanları/kasa kartları görünüyor, şubede dükkân sayıldığı için (`dukkanMu()`) İSG/kalite kartları sessizce kayboluyordu. Ofis artık tesis farkında.
- **Modelde:** teklif havuzu, aktif işler, makine, personel zaten tesis başına (`SUBE_ALANLAR`, ctx takası); eski kayıttaki şube işleri zaten kendi tesisinin ctx'inde, taşıma gerekmedi. Eklenen alan: `yerOfis` (şube ctx'inde yerel departmanlar), eski kayıtta yoksa tembel oluşur (`yerOfis()`); silinmiş ctx ile 2 şubeli kayıt denendi.
- **Yerel departmanlar** (`OFIS_YEREL`: satış, satın alma, İK): ana tesiste `S.ofis`, şubede `S.yerOfis`; `depKonteyner(id)` hangisinin geçerli olduğunu seçer. Etkiler (`satisTeklifEk`, `ofisIndirim`, `ikEtki` vb.) tesis bağlamında hesaplandığı için şube kendi teklif havuzunu kendi uzmanıyla etkiler. Şubede açılış ücreti %50 (`OFIS_SUBE_UCRET_ORAN`), uzman maaşı tesis giderine (`subeSiteGider` + `yerOfisMaas`); xp/aday yenileme `yerelOfisGunluk` (subeGunluk içinde). Şube müdürü (`S.sorumlu.mudur`) yoksa yerel etki x0,6 (`OFIS_MUDURSUZ_VERIM`).
- **Merkez departmanları** (muhasebe, AR-GE, tasarım, dış ticaret, genel müdür, kasa): şube ofisinde "Merkez" etiketiyle salt okunur satırlar; "Merkeze geç" düğmesi (`subegor ana`) tek dokunuş. Şubede merkez departmanı açma/işe alma engellenir. `ofisMaas()` yalnız `S.ofis`'ten okur (şubenin yerel maaşı merkeze binmez).
- **Ofis ekranı:** üstte büyük başlık ("Merkez ofisi" / "İzmir şubesi ofisi", MERKEZ/ŞUBE etiketi, ortak kasa); akordiyonlar: "<tesis>: kâr-zarar" (gelir, maaş, kira, elektrik, diğer, net: `tesisKarZarar`), "Tesisler" karşılaştırma tablosu + tesis ofisine geç düğmeleri, şubede "Yerel departmanlar" (satış, satın alma, İK, kalite özeti, şube müdürü) ve "Merkez departmanları". Şubede kasa/kredi/AR-GE vb. büyük kartlar yok (merkezde). Tek tesisli oyunda ekran eskisi gibi.
- Kâr-zarar: gelir ve diğer gider tesis muhasebesinden (bu ay, ay yeni başladıysa geçen ay), maaş/kira/elektrik tesisin güncel aylık yükü (elektrik = reaktif ceza + dökümhane kWh faturası). "Diğer gider" makine/departman yatırımlarını da içerir (mevcut şube raporuyla aynı tanım).
- Ölçüm: 10 bot x 2000 gün (r57) 10/10, hata 0 (5 botta şube açıldı). 2 şubeli kayıtta (Bursa + İstanbul + Konya) 390 ve 360 px'te yatay taşma yok (headless Edge). Telefonda denenmedi. Sınırlar: şube ofisinde tedarikçi/otomatik stok/sektör ağı ayarı yok (merkez `S.ofis` ortak); kalite için ayrı yerel departman yok, kapsam ve hurda oranı özeti var.

## Şubede Ofis açılmıyor hatası, hata günlüğü, vardiya kısayolu
- **Kök neden** (kullanıcının kaydı `kayitlar/kayit.json`, gün 560, Bursa + Ankara şubesi sanayi tesisi): şubeye geçince `hedefListe()` (dikey.js) ve `harcMakine()` (harcama.js) makine sayısını `b.id === 'ana' ? 0 : b.ctx.makineler` ile topluyordu; ana tesis görüntülenirken doğru, şube görüntülenirken görüntülenen şubenin `ctx`'i null olduğu için `Cannot read properties of null (reading 'makineler')` ile Ofis çiziminde çöküyordu. Önceki testlerde şube dükkân sayıldığı için (`dukkanMu()`) o kartlar çizilmiyordu, bilgisayarda bu yüzden tekrarlanmadı. Düzeltme: `b.id === SUBE_CUR ? 0 : ...` (makine sayısı da doğru toplanıyor).
- **Ekran koruması:** `arayuzCiz` içinde sekme çizimi try/catch; hata olursa "Ofis açılamadı: <mesaj>" kartı (Hata günlüğünü kopyala, Merkeze geç, Ayarlar, Atölye düğmeleri) ve hata günlüğüne yazılır. Tüm sekmeler için geçerli.
- **Hata günlüğü** (`js/hata.js`, ilk yüklenen betiklerden): `window.onerror` + `unhandledrejection` + yakalanan çizim hataları, localStorage `cnc_hata_gunlugu` (oyun kaydından bağımsız), son 20 kayıt, art arda aynı hata sayaçla birleşir; kayıt: tarih, ekran/modal, tesis, gün, mesaj, kısa yığın. Ayarlar > Hata günlüğü: son 8 kayıt + Kopyala (clipboard, yedek: execCommand) + Temizle. Ayarlar'a Ofis kartında ve ayarlar modalından erişilir.
- **Vardiya kısayolu:** `vardiyaKisayol()` (gece.js): Atölye özet bandının altında ve Personel ekranında "Vardiya ayarları · gece açık/kapalı" düğmesi; Personel > Ayarlar ve yetkiler içinde de var. `vardiyaac` modal (`vardiyaayar`) vardiya/gece vardiyası kartını Ofis dışından açar. (Kullanıcının kaydında Ankara şubesinde gece kurulamamasının ikinci nedeni: "doluluk verisi için en az 20 gün çalışma gerekli" şartı; kart bunu gösteriyor.)
- Test: kullanıcı kaydında ana ve s1; sentetik 4 tesisli kayıtta (ana + 3 şube) tüm sekmeler ve Ofis akordiyonları her tesiste hatasız; zorla fırlatılan hata fallback + günlük + kopya metnini üretti. 390 px'te taşma yok.

## OSB'ye geçiş kolaylaştırma (kiralık fabrika, taksitli arsa, teşvik, yol haritası)
- **Şartlar** (`OSB` sabitleri, osb.js): kendi fabrika 18 makine + ₺7 Mn kasa, kiralık 16 makine + ₺2,5 Mn; doluluk %70; ISO 9001 ve Sanayi son kademe aynı. `osbSartlar()` artık `kendi`, `kiralik`, `tamam` döner.
- **Kiralık hazır fabrika** (`osbBasla('kiralik')`): ₺1,2 Mn depozito, 7 gün hazırlık, sonra bölüm bölüm taşınma. Kira x1,5 (`osbKiraEk`), hol (40/60 yer) alınamaz, gayrimenkul değeri 0. `osbKendiyeGec(taksit)`: bina + arsa ilk ödemesi (depozito mahsup), 28 gün inşaat süresince kira sürer, bitince `O.kiralik=false` (kira x1, taşınma ₺150k).
- **Taksitli arsa** (`osbBasla('kendi', true)`): bina + %25 arsa peşinatı (₺5,75 Mn), kalan 24 ay (%10 vade farkı) `S.borclar` içinde `osbArsa:true` işaretli işletme kredisi satırı olarak.
- **Yatırım Teşvik Belgesi** (`S.sanayi.osbTesvik`): ücretsiz, başvurudan 30 gün sonra onay; OSB başlangıcından 600 gün boyunca makine alımı -%15 (`makineFiyat(d, ikinciEl)`: game.js, ui.js, yatirim.js, bot) ve yatırım kredisi faizi x0,85 (`krediFaizOran`). Teşvik durumu Ofis kartında.
- **Yol haritası kartı** (Ofis > Departmanlar, Sanayi Sitesi varken): 5 adım ✓/○ + ilerleme çubuğu, eksik adım için tek cümle, teşvik başvuru düğmesi, şartlar tamamsa 3 karar düğmesi (Kiralık / Kendi taksitli / Kendi peşin) + onay metni. Kiralık aktifken "Kendi fabrikanı yap" düğmeleri.
- **Ölçüm** (10 bot x 2000 gün, r57 önce / r58 sonra): OSB'ye geçen bot 5 -> 5 (diğer 5 bot Sanayi'ye hiç gelmiyor), geçiş günü 927-1617 -> 611-835, hepsi önce kiralık sonra 899-1392'de kendi fabrikaya geçti; batan 0 -> 0; geçişten 300 gün sonra 4 botta 27-29 makine ve ₺4,6-7,9 Mn kasa. Geçiş anında kasa düşük (₺59k-1,5 Mn): bot kiralıkta ₺3 Mn eşiğinde geçiyor. Telefonda denenmedi; 390 ve 360 px'te taşma yok.
- **OSB düzeltmesi:** "Kendi taksitli" kasa şartı = ilk ödeme (bina + %25 arsa peşinatı) + 3 aylık sabit gider (`osbTaksitSart()`, `osbSartlar().taksit`); butonların altında gereken tutar yazar. Kiralık/taksitli onay ekranında geçiş sonrası kasa (ilk ödeme + tüm taşınma düşülür; `osbGecisSonrasi`) 2 aylık giderin altındaysa sarı uyarı ve "Yine de geç" düğmesi. Bot: ilk ödeme + taşınma sonrası en az 2 aylık gider kalıyorsa geçer. Ölçüm r59 (10 bot x 2000 gün): batan 0; geçiş sonrası 150 günde en düşük kasa 5 botta ₺8k, ₺36k, ₺77k, ₺1,56 Mn, ₺2,04 Mn (geçişten sonraki harcamalar yedeği eritiyor); +300 günde 27-29 makine.
- **OSB sonrası ilk 3 ay:** OSB'ye geçişin (başlangıç) ilk 120 günü boyunca yol haritası/OSB kartında (inşaat, taşınma, aktif) "İlk 3 ay: kasada en az 2 aylık gider tut; makine alırken gider özetine bak" önerisi (kural değil). Bot: OSB başladıktan sonra 120 gün, alımdan sonra kasa 2 aylık giderin altına düşecekse makine almaz. Ölçüm r60 (10 bot x 2000): batan 0; geçişten sonraki 150 günde en düşük kasa ₺3k (h-bursa), ₺8k (t-istanbul), ₺617k, ₺1,56 Mn, ₺2,04 Mn. Rapor edilen dip bazı botlarda hâlâ sıfıra yakın: h-bursa gün 647 08:00'de ~₺1,1 Mn tek seferlik çıkış (muhtemelen vadesi gelen çek/ödeme; makine alımı değil), korumanın yakalamadığı çıkışlar var.
- **Planlı ödemeler ve 60 günlük yedek:** h-bursa gün 647'deki ₺1,4 Mn çıkış planlı bir ödeme değil, botun makine altyapısı için aldığı OSB trafo merkeziydi (`osbAltAl('trafo1')`); botun makine korumasını atlıyordu. Düzeltme: botta `osbAltAl` de aynı 120 günlük yedek kuralına bağlandı. Yeni (nakit.js): `planliOdemeler(gün)` (maaş günleri + Hacı/servis borç vadeleri), `planliEkOdeme(60)` (taksit x maaş günü + borç vadeleri), `nakitPlanUyari()` (günlük): 250 bin üstü her planlı ödeme için 7 gün önceden tek seferlik bildirim ("N gün sonra ₺X ... var"). `nakitTahmin()` artık maaş gününe kadar vadesi gelen Hacı Usta borcunu da sayıyor (önceden sadece servis borcu vardı; Hacı Takvim'de görünüyordu ama nakit tahmininde yoktu). `osbYedek()` = 2 aylık gider + 60 günde vadesi gelen ödemeler: OSB geçiş uyarısı (oyuncu) ve bot kuralları bunu kullanır. Çekler gelir olduğu için ödeme sayılmaz. r61: batan 0; geçişten sonra en düşük kasa ₺617k-₺2,1 Mn.

## Zaman ayarı: 2 dk = 1 gün, çevrimdışı 15 gün
- **Önceki hız:** 1x'te adım aralığı 1 sn, bir gün ~9,5 adım (gece vardiyasında daha çok) = gerçek ~10 sn/gün. **Yeni:** `GUN_GERCEK_MS = 120000`; adım aralığı = 120 sn / önceki günün adım sayısı (`S.adimOnce`, 4-40 arası, ilk gün 10 varsayılır) / hız (`adimAraligi()` game.js). 1x = 2 dk/gün, 2x = 1 dk, 3x = 40 sn. Gece vardiyası olan kayıtta adım sayısı artar ama gün süresi aynı kalır. Botlar `saatIlerlet()`'i doğrudan çağırdığı için etkilenmez.
- **Çevrimdışı:** `OFFLINE_SANIYE_SAAT = 5` (2 dk = 24 oyun saati = 1 gün), `OFFLINE_MAX_SAAT = 360` (30 dk = 15 gün). Hesap `cevrimdisiBaslat / cevrimdisiAdim(bütçe ms) / cevrimdisiBitir` olarak parçalı; `cevrimdisiIlerle(sn)` hepsini eşzamanlı çalıştırır (botlar/testler). UI: `cevrimdisiYurut` (ui.js) ilk 1,5 sn içinde bitirir, uzarsa "Hesaplanıyor..." çubuğu (40 ms'lik parçalarla, ekran donmaz). Hesap sürerken arka plana alınırsa yarım durum kaydedilmez.
- **Perf:** `personelBul` kimlik->indeks haritasıyla hızlandırıldı (çevrimdışı hesabın %55'i buradaydı): kullanıcının çok şubeli kaydı 2,46 sn -> 1,14 sn (PC, node).
- **Karar bekleyen teklifler:** çevrimdışı sırasında maaş zammı talebi (`Z.zam`), rakip transferi (`Z.tr`) ve proje teklifi süresi dolmaz; dönünce kalan süre korunur (offline'da yeni doğanlar tam süreyle başlar). Maaş günü, Hacı Usta, taksit erteleme, nakit koruma, tamir kendiliğinden başlama aynen işler. `siparisKabul`: çevrimdışıyken sorumlu/müdür (`kararVerici`) yoksa yeni iş kabul edilmez.
- **"Sen yokken" ekranı:** tek ekran özet (süre/gün sayısı, kasa önce-sonra ve net, gelir/gider, teslim/geciken, arıza/tamir biten, işe alınan/ayrılan, kritik olay sayısı + ilk 2 kritik olay) ve "Detaylar" düğmesi (üretim, kabul edilen iş, kırık uç, tüm kritik olaylar, teslimler, önemli olaylar, yönetim notu). 390 px'te taşma yok.
- Ölçüm: bkz. final raporu (10 bot x 2000 gün, 19'ar kez 15 gün çevrimdışı: 285 gün; batan 0).

## Offline personel koruması + gün süresi ayarı
- Offline (CEVRIMDISI.aktif) iken `moralGunluk`: moral düşüşü yarıya iner (`offYarim`), bıkıp ayrılma ve rakip teklifi ihtimali ×0.5; müdürsüz şubede (`subeMudursuz`) offline boyunca en çok 1 istifa (`offIstifaIzin/offIstifaYaz`). Rapor: `r.istifalar [{ad,sube,neden}]`, `r.cikarilan` (yönetimin işten çıkardığı, `personelCikar`). "Sen yokken" özetinde "İstifa nedeni" satırı, Detaylar'da liste. Şube tesis kartında müdür yoksa "Müdür yok: personel morali düşüyor" uyarısı.
- Gün süresi: `S.ayarlar.gunDk` (1|2, varsayılan 2), Ayarlar'da "Gün süresi (1x hız)"; ilk `GUN_OGRETICI`=30 gün otomatik 1 dk (`gunSuresiMs()` game.js). Offline sınırı bundan bağımsız 15 gün.

## Yönetim ve işten çıkarma (offline / ₺50 bin kuralı)
- Kodda yönetimin kendi başına işten çıkardığı bir yol YOK: `personelCikar` yalnız oyuncu onaylı `tzHam` ve doğal azalma (`robotFazlaGunluk`, kendi isteğiyle ayrılma) tarafından çağrılır. Fabrika müdürü fazlaları eğitir/kaydırır/önerir.
- Offline: `personelCikar` no-op, doğal azalma durur. Öneri üretilirse (`offFazlaYaz`) rapor `r.fazla {n, ids, adlar, tutar}` taşır; "Sen yokken" özetinde "Yönetimin önerisi: N kişi fazla, çıkarılsın mı?" + Onayla (tazminat penceresini açar, `fazlaonayla`) / Şimdilik kalsın (14 gün sormaz, `fazlakalsin`). Başka tesisin önerisi `r.fazlaDiger` satırı.
- Online: yönetim kaynaklı çıkarmada tazminat > `TAZMINAT.YONETIM_ONAY` (₺50 bin) ise `yonetimCikarSor` olay penceresi `fazlaonay` (aynı iki düğme).
- Düzeltme: "Sen yokken" ayrılan sayısı artık tüm tesisleri kapsar (`tumPersonel`); başka şubeye kaydırılanlar `r.kaydirilan` olarak ayrı gösterilir (önceden ayrılan sanılıyordu).

## Anadolu Tezgâh yolu netleştirme
- Aşama kartı/bildirimde süre artık gerçek (`atGercek` = tablodaki gün x `AT_SURE_CARPAN`). Denge değişmedi.
- Ofis > Anadolu Tezgâh: "Tüm yol" kartı (`atYolHtml`): 4 şart + önkoşullar (AR-GE zinciri, departmanlar, ISO/ölçüm), ihale, 7 aşama ve aşama yatırımları (hassas bölüm, 5 eksen tezgâh, montaj hattı, ölçüm odası); ✓ tamam, ▶ sıradaki, toplam maliyet/süre aralığı (tahmin).
- Babanın 120. gün notu tıklanabilir (`DEFTER_NOTLARI[].git`, `defterbolum`); "Bu hedefi takip et" (`S.at.takip`, `attakip`) -> üst barda "Anadolu: 2/4 şart / aşama 3/7 / ihale açık" rozeti (`atTakipOzet`, `atgit`); mesai rozeti de açıksa rozet satırı 2. satıra geçer (`.rozetler.cok`).
- "Normal gidişte 3-5. yıl" metni bot verisiyle değiştirildi: 10 bottan 3'ü ulaştı; şartlar 720/745/927. gün, prototip 1012/1044/1239. gün (koşuldan prototipe 292-312 gün).
- Üst bar sabit yükseklik: rozet satırı hiç sarmaz (`.rozetler` 24 px, `overflow-x:auto`, kaydırma çubuğu gizli, rozetler `flex:none`). Mesai+Anadolu birlikte ya da (biri açık ve çek >= 100) iken kısa biçim: "5.0 · 222 · 5 gün · 22:00 · [fabrika ikonu] 2/4"; yine sığmazsa yatay kayar. `.rozetler.cok` kaldırıldı.

## Kalite departmanı (js/kalitedep.js)
- Yalnız sanayi/dökümhane ve şubeler (`kdAktif()`); dükkân aynı kaldı. Durum `S.kalite.kd` (oda, cihaz{alis,kal}, atla, log (30 gün), bugun, top (toplam), harcanan, mig, v). Eski kayıt: ilk `kdS()` çağrısında taşınır (eski ölçüm kalibrasyonu varsa temel set; AR-GE cmm / OSB CMM / savunma belgesi varsa oda + CMM).
- NOT: sabit adı `KDEP` (ui.js'te zaten `KD` var; vm testleri ui.js'i yüklemez, çakışma yalnız tarayıcıda görülür).
- Kalite odası (₺120 bin, makine yeri tutmaz), 15 cihaz (temel/orta/ileri), kalibrasyon 360 gün, süresi geçen cihaz sayılmaz; CMM ve 3D tarayıcı oda ister. Savunma işi CMM, kalıp/proje yüzey pürüzlülük ister (`kaliteIsEngeli`, `kopruEngel` üzerinden kabulü engeller). Anadolu test aşaması oda + CMM ister (`kdAnadoluEngel`).
- Kadro: `KALITE_KADRO` + mudur (kontrol kapasitesi x1,15) ve raporcu (ana sanayi/savunma/ihracat/medikal teslimde rapor; yoksa fiyat %7-12 kırılır, itibar -1). Kontrol kapasitesi yetmezse üretim %15'e kadar yavaşlar; "Kadro yetmezse kontrol atlansın" seçeneği yavaşlamayı kaldırır, hatalı parça kaçışı artar.
- Etki: hurda çarpanı en çok %22 düşer; kaçan hatalı parça müşteriye gider (`o.kacak`): şikâyet (itibar -1) veya iade (masraf + itibar). Ofis > Kalite kartı: son 30 gün hurda, kaçak, iade/şikâyet, ölçülen parça, kapasite, rapor, kalite puanı. Şubede temel kontrol vardır, ileri cihaz etkisi x0,7.
- Bot: `kdBot` (temel set, yüzey, oda, CMM; savunma yolunda CMM önce). 10 bot x 2000 gün (r66, OFFLINE_HER=100): 10/10 hayatta. Hurda ort. %2,41 -> %1,93; kalite yatırımı bot başına ~₺0,45-2,6 Mn; net varlık ort. 44,5 -> 59,0 Mn (bot başına çok dalgalı, RNG kayıyor, kesin kazanç sayılmamalı).
- Ders: ilk denemede (r65) bot savunma başvurusunu CMM almadan yaptı, 6/10 battı; bot düzeltildi. Oyuncu için de savunma lisansından önce CMM şartı Ofis > Kalite'de görünür.

## Kalite ayarı, savunma/Anadolu şartı, açılış testi
- `kdAzalma(kat)`: hata azalması seviyeye göre: temel set tam %15, + orta set tam %25, + ileri set tam %40 (`KDEP.AZ_TEMEL/AZ_ORTA/HURDA_AZALMA`); iş türüne uymayan cihaz yarım ağırlık; şubede x0,7; kontrol kapasitesiyle (0,4+0,6k) çarpılır. Hurda çarpanı ve kaçış oranı (taban %10) aynı eğriyi kullanır (tam kurulumda kaçış %6). vm testi: temel -%15 / orta -%25 / tam -%40 tüm kategorilerde.
- Savunma lisansı başvurusu artık "Kalite odası + CMM (geçerli kalibrasyon)" şartını ister (`savunmaSartlar`, kart listesinde ve pasif düğme nedeninde görünür). Anadolu "Tüm yol" kartında Şartlar altında oda ve CMM satırları (maliyetli), test aşamasında da oda + CMM ayrı satır.
- Açılış testi: `tools/acilis-testi.mjs` (pre-commit kancasında, atlamak için `SKIP_ACILIS=1`; yalnız statik: `--hafif`). 1) tüm js dosyalarında üst düzey ad çakışması (const/let/class çakışması ve fonksiyon-fonksiyon), 2) headless Edge: kayıtsız açılış, `tools/test-kayit.json` ile tüm sekmeler, alt sekmeler, tüm Ofis akordiyonları; konsol hatası ya da "açılamadı" ekranı varsa commit durur. Süre ~6 sn. Edge yoksa yalnız statik kontrol.

## Kaçış oranı düzeltmesi
- `kdKacisOran`: kalitesizde %10 (`KACIS`), tam kurulumda %1 (`KACIS_TAM`), arası `kdAzalma/HURDA_AZALMA` x kontrol kapasitesine göre doğrusal. Seri iş ve proje işleri hiç kaçırmaz.
- Bot: `KDSEV=yok|temel|temely|orta|tam` ortam değişkeni cihaz setini her gün zorlar (kadro normal alınır). Tablo (10 bot x 2000 gün, 10 bin parça başına): yok iade 7,9 / şikâyet 12,6; temel 5,6 / 9,5; temel+yüzey 4,0 / 6,8; orta 2,8 / 4,7; tam 0,7 / 1,4. Kaçış (hatalı parçanın müşteriye giden payı): %5,7 / 5,2 / 5,0 / 3,6 / 1,1.
- Dikkat: yok ve temel seviyede botların 8/10 ve 6/10'u battı; temel + yüzey cihazında 10/10 hayatta. Neden: kalıp/proje işleri yüzey pürüzlülük cihazı istiyor (orta seviye cihaz), yoksa kalıp işi alınamıyor. Oyunda ilk kalıp işinden önce yüzey cihazı (₺38 bin) görünür olmalı.

## Yüzey cihazı temel sette, kalıp şartı yumuşak
- `yuzey` artık temel seviye (temel paket ₺48 bin, 8 cihaz). Kalıp/proje işlerinde cihaz şartı YUMUŞAK (`KD_YUMUSAK`): yoksa iş kabul edilir; teklif kartında ve proje penceresinde "Yüzey cihazı yok: iade riski yüksek" uyarısı, teslimde fiyat %5 düşük (`kdTeslim` / proje partisinde `kdParti`), kaçış oranı x2 (proje işleri de kaçırabilir), kaçan parçada iade ihtimali %85. Savunma CMM şartı SERT (`KD_SART`), Anadolu oda + CMM sert.
- `kdIade(o)` iade/şikâyet mantığı ayrı fonksiyon. Bot `KDSEV` deneyinde satın alma fonksiyonları no-op (aksi halde ISO yolu her gün paketi yeniden alıp zorlama siliyordu: ilk 'yok' koşusu bu yüzden battı, bot hatasıydı).
- Tablo (r8*, 10 bot x 2000 gün, cihazlar bedava zorlanmış): yok 10/10 hayatta, kaçış %8,1, iade 7,2 / şikâyet 11,0 (10 bin parça); temel %5,5, 4,4 / 7,6; orta %3,6, 2,7 / 4,6; tam %1,1, 0,7 / 1,3. Net varlık ort. (Mn): 32,3 / 33,5 / 33,1 / 56,6.

## Kalitenin ara seviyelerde getirisi
- Kalite puanı (`kdPuan`, günde bir hesaplanır): cihaz seviyesi (kdAzalma/0,40) 40 + kontrol kapasitesi 25 + hurda 20 + iade 15. Teklif havuzu `kdTalepCarpan` (puan <=45: x0,85 ... 90: x1,15; `teklifleriYenile`) ve teklif fiyatı `kdFiyatCarpan` (45: x1 ... 90: x1,08; `teklifUret`).
- Şikâyet/iade müşteri puanı (`kdMusteriSikayet`, `S.musteriler[ad].sik`): şikâyet +1, iade +2 (memnuniyet -4/puan), 30 günde 1 düşer; yakın zamanda (30 gün) şikâyet eden müşteri `musteriSec`te %70 elenir (az iş verir); puan 5'e ulaşırsa müşteri kaybedilir (`kayip`, 75 gün sonra geri dönebilir).
- İade masrafı = parça bedeli + yeniden işleme (parçanın %60'ı) + nakliye (₺500 + ₺100/parça); bildirimde dökümü yazar.
- Bot: `KDMAX=yok|temel|orta|tam` ile satın alma seviyesi sınırlanır (cihazlar ve kadro gerçekten satın alınır). Ders: `RAPOR_KES` satırı yorum içine kaymıştı (vm testleri yakalamadı, bot yakaladı).
- Tablo (20 bot x 2000 gün; C/D tohum setleri): yok puan 33 / net varlık 25,9 Mn; temel 52 / 29,8; orta 69 / 33,2; tam 77 / 67,2 (yatırım 0 / 0,10 / 0,31 / 1,47 Mn). Sıralama ort. ve medyanda monoton ama yok-temel-orta farkları standart hata içinde (±2,6-4,5), tam net ayrışıyor (savunma/CMM yolu dahil).

## Kadro ölçekleme ve oyun akışı testi
- Ek kadro (data.js, `toplam: true`: tüm tesislerin toplam makinesine bakar, `once`: önceki rol şart): teknisyen2/3/4 (25/50/75 makine), raporcu2 (50 makine). Yalnız kontrol kapasitesi ekler (hurda/denetim/kitap etkisi yok, aksi halde çarpanlar üst üste biner). Teknisyen kapasitesi 20 makine. Kalite müdürü tek. Bot `kdBot` ek rolleri alır. 55+ makineli botlarda kontrol kapasitesi 0,65-0,84 -> 1,00, kalite puanı 73-85 -> 84-93 (tam seviye, 10 bot x 2000 gün, hepsi hayatta).
- `tools/akis-testi.mjs` (vm, tarayıcı yok, ~0,3 sn): test kaydıyla 30 gün; her gün başı ilk 3 uygun teklif kabul, 3. gün aktif işlere zorla `kacak=2` (iade), 8. gün bir makineye arıza; kontrol: 30 gün ilerledi, iş kabul, teslim, maaş günü, tamir, iade/şikâyet, kalite parça sayımı, atılan hata ve hata günlüğü boş. Pre-commit'te açılış testiyle paralel koşar (toplam ~6-7 sn, sınır 20 sn). Atlamak: `SKIP_ACILIS=1`.

## Yönetici işe alım ekranı (aday havuzları, terfi, arama firması)
- Teşhis: havuzlar bozuk değildi ama küçüktü (1-2 aday), 10/15/20 günde bir yenileniyordu, havuz boşken ekranda hiçbir şey çıkmıyordu; kalite müdürünün aday havuzu hiç yoktu (Adaylar > Kalite'de tek aday, anında alım).
- Tüm yönetici havuzları (fabrika müdürü, genel müdür, vardiya sorumlusu, kalıp sorumlusu, şube müdürü) 7 günde bir yenilenir, her zaman 2-3 aday. Havuz boşsa "Şu an aday yok. Yeni adaylar N gün sonra".
- Kalite müdürü havuzu (`js/yonaday.js`, `yaMudurAdaylari`): 2-3 aday, Yöneticiler sekmesinde. Kalite sekmesindeki müdür kartı oraya yönlendirir.
- İçeriden terfi (`YA` sabitleri): usta operatör (seviye>=3, >=60 gün) -> vardiya sorumlusu, son kalite teknisyeni -> kalite müdürü, CAM'ci (>=3) -> tasarım sorumlusu (tasarım departmanı açık, uzman boşsa). Maaş x1,25 (kalite müdüründe en az x1,5), moral +15, sadakat +20, ekip morali +3; yerine yeni eleman gerekir.
- Eleman arama firması: ücret ~1,5x maaş, 5 gün sonra rol havuzuna seviye>=4 iki aday; ihtiyaç ortadan kalkarsa iade (`S.yonArama`).
- Kartlarda seviye, deneyim (yıl), maaş; terfide şimdiki/terfi sonrası maaş.
- Kısıt: vardiya sorumlusu/kalite müdürü nesnelerinin moral sistemi yok; terfideki moral/sadakat alan olarak saklanır, fiilen yalnız ekip morali +3 uygulanır.

## İş bölme, boş makineye otomatik iş alma, boşta kalma sebebi (`js/isbol.js`)
- Teşhis (kullanıcı kaydı, 20 makine, vardiya sorumlusu var, mesai içi makine-saat): çalışıyor ~%62-66, "iş var ama sırada" ~%19 (asıl kayıp: 4 CAM programcısı yetişemiyor, sorumlunun `programSorumlu` kuralı kapalı), program bekliyor ~%9, teklif var ama kabul edilmemiş ~%8, uç/arıza/servis ~%1,3, operatör yok <%1, iş-makine uyumsuzluğu ~%0.
- İş bölme: ortak sipariş modeli. Ana makinede program bitince ek boş makineler (`m.ortakIs`, ana makinede `m.ortakAna`) aynı siparişe yazar (`m.siparisId` aynı), ek makineye program kopyası 1 saat (`Program kopyalanıyor`). Tek sipariş, tek teslim. Sınır: en çok 4 makine, kalan iş >=16 makine-saat (otomatik) ya da >=8 (elle), proje/savunma/paket/duraklatılmış işler bölünmez. Ek makineler yeni bekleyen uygun iş çıkınca ya da iş bitince/duraklayınca bırakılır (`ibTemizle`, her saat), bırakılan makineye 2 gün yeniden kopya yapılmaz. Sorumlu varsa otomatik (`S.ayarlar.otoBol`), yoksa iş kartında "Böl" düğmesi.
- DERS: ilk sürümde teslim/duraklatma ortak makineden tetiklenince ana makinenin `siparisId` bağı kalıyordu, makine sonsuza kadar "dolu" kalıp 4 bot battı. `ortakAna` + `ibTemizle` ile çözüldü; akış testi artık hiçbir makinenin silinmiş siparişe bağlı kalmadığını da kontrol eder.
- Otomatik iş alma (`otoIsAlSaat`, günde 2 kez 08:00/12:00; `S.ayarlar.otoIsAl`, varsayılan açık; satış uzmanı ya da gündüz sorumlusu/müdür varsa): yalnız boş ve bekleyen işi olmayan makineye uyan, tahmini kâr >= eşik (varsayılan %25, Ofis > Satış'ta ±5), acil olmayan, vade <= 60 gün, tür kuyruğu dolu olmayan, teslim süresi içinde yetişecek (makine günü <= süre x 0,7), aktif iş limitinin altında teklifler. Bildirim: "Otomatik iş alma: ...". Ayar Ofis > Departmanlar > Satış kartında (ofis kurulu değilse görünmez, varsayılan çalışır).
- Makine kartı: `makineDurum().sebep/sebepUzun` (Boş: operatör yok / iş sırada / N teklif var / iş uymuyor / teklif yok); `ad` ('Boş, iş al') eski kodlar için aynı.
- Ölçüm (kullanıcı kaydı, 6 koşu x 90 gün, vm): çalışıyor %61,8 -> %64,5; "teklif var kabul yok" %8,1 -> ~%4; servis (kopya saatleri) %1,3 -> %2,9; "iş sırada" ~%19 -> ~%18 (CAM kapasitesi, değişmedi). 10 bot x 2000 gün (OFFLINE_HER=100): ikisi de 10/10 hayatta; ortalama doluluk %73,1 -> %75,2 ama bot yörüngeleri tohum başına çok farklılaşıyor (kesin kazanç sayılmamalı).

## CAM yetişmiyor teşhisi ve öneri kartı
- Makine kartı: uygun iş sırada ve tüm CAM programcıları meşgulse "CAM yetişmiyor · N iş" (uzun: "Program bekliyor: CAM yetişmiyor (sırada N iş)"). `bosSebep` (isbol.js).
- Gerçek darboğaz ölçüsü `camBekSay/camBekOran` (S.camYuk.bk/bt/bkE): mesai saatinde, uygun işi bekleyip tüm programcılar meşgul olduğu için başlayamayan makine payı (günlük EMA). Eski `camYukOran` (yazılan saat / kapasite) bu kayıtta %33-38 gösteriyordu, yani darboğazı yakalamıyordu. Öneri kartı (`camOneriKarti`, Ofis üstü): `camYukOran > %90` ya da `camBekOran > %10` (>=8 makine). Üç düğme tek dokunuşla CAM'ci işe alma (İşe al > CAM), Ofis > CAM ve programlama (yazılım), Personel (sorumlu programlama). Bildirim de aynı üç öneriyi yazar. Bekleme oranı >%10 iken `camGerekHesap` +1 programcı ister (`camFazla` kilidi kalkar).
- Düzeltme: boştaki CAM programcısına bekleyen iş artık sorumlunun şansına bırakılmadan (sorumlu programdayken de) hemen atanır (`sorumluSaatIc`).
- `programSorumlu` varsayılanı zaten true (data.js `SORUMLU_KURAL_VARSAYILAN`, ilk sürümden beri); kullanıcı kaydında kapalıydı (oyuncu ayarı), otomatik açılmadı.
- Düzeltme (ölçüm): önceki "iş var ama sırada %19" tablosu seri partisi hazır bekleyen işleri de sayıyordu; doğru sınıflama ile ~%8,5 (CAM dolu ~%5-6, atama gecikmesi ~%3).
- Senaryolar (kullanıcı kaydı, 4 koşu x 120 gün): taban %64-66 çalışıyor; sorumlu programlama açık %63 (atama düzeltmesinden önce %55: sorumlu programdayken CAM'ci bekliyordu); +2 CAM'ci: CAM dolu %5,0 -> %3,8; Gelişmiş/Otomasyon yazılım: program bekleme %7,6 -> %4,8; üçü birden %67-69, CAM dolu ~%1. Fark gürültü sınırında (±2): kayıpların kalanı kapasite kuralı (teklif var kabul yok %13-19) ve uç/servis.
