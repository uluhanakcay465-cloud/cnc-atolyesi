'use strict';
/* =====================================================================
   data.js — Oyunun bütün VERİSİ burada.
   Yeni makine / personel / parça / uç eklemek = sadece buraya veri eklemek.
   ===================================================================== */

// =====================================================================
// DENGE AYARLARI — oyunun hissini buradan değiştir
// =====================================================================
// Uç ömrü: NORMAL (ucuz) bir ucun yaklaşık kaç parça dayanacağı (malzemeye göre).
// (Hepsi 3,5 katına çıkarıldı: normal tempoda çelikte ~1 hafta, alüminyumda ~2-3 hafta.)
// Malzemeler listesinde "omurParca" olarak kullanılır. Küçük sayı = uç daha çabuk biter.
const UC_OMUR_ALUMINYUM = 525;
const UC_OMUR_PIRINC    = 385;
const UC_OMUR_DOKUM     = 175;
const UC_OMUR_CELIK     = 210;
const UC_OMUR_PASLANMAZ = 123;
// Pahalı uç, ucuz uca göre kaç kat dayanır
const PAHALI_UC_CARPANI = 2;
// Operatör seviyesi başına aşınma azalması (seviye 1 taban; seviye 3 = 2 x %5 = %10 az aşınma)
const SEVIYE_ASINMA_AZALMA = 0.05;
// Uç ömrü bu %'nin altına inince hata ihtimali YAVAŞ artar, KRİTİK % altında belirgin artar
const UC_UYARI_ESIGI = 25;     // % (yavaş artış başlar)
const UC_UYARI_EK_HATA = 0.04; // kritik eşikte ulaşılan ek hata ihtimali
const UC_KRITIK_ESIGI = 10;    // % (belirgin artış başlar)
const UC_KRITIK_EK_HATA = 0.30; // uç %0'da eklenen en yüksek hata ihtimali

// Bakım aralığı (gün)
const BAKIM_ARALIK_ESKI = 25;  // Anadolu VM-600 (babadan kalma)
const BAKIM_ARALIK_YENI = 40;  // yeni makineler
// Bakım günü geçtikten sonra, GEÇEN HER GÜN için eklenen ihtimaller
const ARIZA_GUNLUK_ARTIS = 0.002; // saatlik arıza ihtimaline eklenir (gün başına)
const HATA_GUNLUK_ARTIS = 0.01;   // hatalı parça ihtimaline eklenir (gün başına)
const HATA_GECIKME_TAVAN = 0.12;  // bakım gecikmesinden gelen hata ihtimali üst sınırı

// Üretim: referans makine hızı (teslim süresi hesabında kullanılır)
const REFERANS_HIZ = 0.8;
// Talaş kovası: her işlenen parça kovayı kaç % doldurur (iyi parça / hurda parça)
const KOVA_IYI_PARCA = 0.5;         // talaş birimi / iyi parça
const KOVA_HURDA_PARCA = 1.2;       // talaş birimi / hatalı parça (AYAR.kovaKgFiyat: birim fiyatı)

// ---- Talaş sistemi: kova dolunca makine DURMAZ, talaş yere dökülür (ziyan olur) ----
const KOVA_KAPASITE_TEMEL = 300;    // başlangıç kova kapasitesi (birim)
const KOVA_BUYUK_CARPAN = 2;        // Büyük kova: kapasite x2
const KOVA_BUYUK_FIYAT = 1500;
const KONTEYNER_CARPAN = 5;         // Talaş konteyneri: kapasite x5
const KONTEYNER_FIYAT = 6000;
const KONTEYNER_KURULUM_GUN = 1;    // satın alındıktan kaç gün sonra devreye girer
const YER_TAM_KIRLI = 300;          // yerde bu kadar talaş = kirlilik %100
const YER_MAX = 600;                // yerdeki talaş en çok bu kadar birikir
const TALAS_ZIYAN_BILDIRIM = 100;   // birikmiş ziyan bu TL'yi geçince bildirim yaz
const KIRLI_MORAL_DUSUS = 8;        // kirlilik %100'de günlük moral kaybı (kirlilikle orantılı)
const KIRLI_BAKIM_HIZ = 0.3;        // kirlilik %100'de bakım sayacı günde ek bu kadar gün ilerler
const DUKKAN_KAZA_CARPAN = 0.5;      // dükkân aşamasında iş kazası daha nadir ve hafif
const KAZA_TEMEL = 0.0003;          // çalışan operatör başına saatlik iş kazası ihtimali (temiz zemin)
const KAZA_KIRLI = 0.004;           // kirlilik %100'de eklenen saatlik ihtimal
const RAPOR_GUN = [1, 2];           // iş kazasında rapor süresi (gün)
const TEMIZLIK_ENERJI = 3;          // patron temizlik yaparsa harcadığı enerji
// Hurdacı anlaşması: haftalık ücret karşılığı hurdacı kovayı boşaltır, hurdayı biraz düşük fiyata alır
const HURDACI_UCRET = 300;
const HURDACI_GUN = 7;
const HURDACI_FIYAT_CARPANI = 0.8;

// Genel sipariş fiyat çarpanı (1 = olduğu gibi; kasa çok hızlı artıyorsa düşür)
const GENEL_FIYAT_CARPANI = 0.86;
// Küçük işletme desteği: az makineli dükkânda siparişler daha iyi fiyatlanır (yerel esnaf/komşu atölye işleri), pazarlık yapmadan da kâr edilebilsin.
// Makine sayısı arttıkça kademeli sönümlenir; 7+ makinede 1 (etkisiz).
const KUCUK_ISLETME_CARPAN = [1, 1.42, 1.37, 1.30, 1.22, 1.13, 1.06];   // [makine sayısı] 1..6
const kucukIsletmeCarpan = () => { const n = (typeof S !== 'undefined' && S.makineler) ? S.makineler.filter(m => !m.atRezerve).length : 7; return (S && S.sanayi) ? 1 : (KUCUK_ISLETME_CARPAN[Math.max(1, n)] || 1); };

// Acil siparişler: çıkma ihtimali, fiyat çarpanı (süre çok sıkı olur, mesai işe yarar)
const ACIL_OLASILIK = 0.25;
const ACIL_FIYAT_CARPANI = 1.25;

// Akşam mesaisi
const MESAI_BITIS = 22;             // mesai açıkken çalışma bu saate kadar uzar
const MESAI_UCRET_CARPANI = 1.5;    // saatlik maaşın kaç katı
const AYLIK_CALISMA_SAATI = 225;    // saatlik maaş = aylık maaş / bu sayı
const MESAI_EK_HATA = 0.03;         // mesai saatlerinde hatalı parça ihtimaline eklenir
const PATRON_MESAI_ENERJI = 4;      // patron da kalırsa mesai saati başına enerji kaybı

// Moral (personel başına, 0-100)
const MORAL_ASIRI_MESAI_GUN = 3;    // üst üste bu günden FAZLA mesai = moral düşer
const MORAL_DUSUS = 12;             // aşırı mesai yapılan her gün düşen moral
const MORAL_TOPARLANMA_GUN = 2;     // bu kadar gün mesaisiz geçince moral toparlanır
const MORAL_TOPARLANMA = 20;        // toparlanma günü başına artış
const MORAL_IYI = 60;               // bu değer ve üstü: "İyi"
const MORAL_YORGUN = 30;            // bu değer ve üstü: "Yorgun", altı: "Bıkkın"
const MORAL_OLAY_ESIK = 70;         // bunun altında geç kalma/hastalık ihtimali artmaya başlar
const MORAL_OLAY_MAX_CARPAN = 3;    // moral 0 iken geç kalma/hastalık ihtimali çarpanı

// ---- Affedici başlangıç: ödeme şekli, erken uyarı, çek kırdırma, borç, kredi, iflas ----
// Peşin / 30 / 60 / 90 gün çek ağırlıkları (ilk günlerde). Normal ağırlıklar ODEMELER içinde.
const ODEME_AGIRLIK_ERKEN = [75, 18, 6, 1];
const ERKEN_ODEME_GUN = 30;          // bu güne kadar erken ağırlıklar geçerli
const ODEME_GECIS_GUN = 60;          // sonraki bu kadar günde normale doğru yavaşça geçilir
const MAAS_UYARI_GUN = 5;            // maaşa bu kadar gün kala kasa yetmiyorsa defter uyarır
// Çek kırdırma kesintisi: vadeye kalan güne göre (gun: bu güne kadar, oran: kesinti)
const CEK_KESINTI = [{ gun: 30, oran: 0.10 }, { gun: 60, oran: 0.125 }, { gun: 9999, oran: 0.15 }];
// Hacı Usta (eski dost): kasa ilk kez eksiye düşünce BİR KEZ faizsiz borç verir
const HACI_TUTAR = 10000;
const HACI_GUN = 60;                 // kaç gün sonra geri ödenir
// Banka kredisi: limit = net varlık x %40 (itibar ve belgelerle artar). Taksit = tutar x (1 + aylıkFaiz x ay) / ay, her maaş gününde ödenir
const KREDI_TURLERI = {
  isletme: { ad: 'İşletme kredisi', vade: [6, 12, 18, 24], faiz: 0.028, aciklama: 'Genel amaçlı: kasaya girer, istediğin gibi harca.' },
  yatirim: { ad: 'Yatırım kredisi', vade: [12, 24, 36, 48], faiz: 0.018, aciklama: 'Daha ucuz ama sadece makine, makine yeri ve dökümhane ekipmanı alımında harcanır (60 gün kullanılmazsa kasaya geçer).' }
};
const KREDI_LIMIT_ORAN = 0.40, KREDI_MIN = 5000;
const KREDI_GECIKME_FAIZ = 0.04;     // kaçırılan taksite aylık gecikme faizi
const KREDI_HACIZ_TAKSIT = 3;        // bu kadar taksit ödenmezse banka makineye haciz koyar
const KREDI_HACIZ_DEGER = 0.6;       // haczedilen makine değerinin bu kadarına satılır
const KREDI_YATIRIM_GUN = 60;
const MAKINE_DEGER_ORAN = 0.7;       // makine varlık değeri = yeni fiyat x bu
// İflas: üst üste bu kadar maaş gününde ödeme karşılanamazsa atölye kapanır
const ISLAS_ARDISIK_MAAS = 2;

// ---- Ödüllü reklam (sahte). Haklar GERÇEK takvim gününde sıfırlanır ----
const REKLAM_LIMIT = { uc: 3, para: 2, acil: 1, cift: 2 };   // günlük hak
const REKLAM_PARA = 1500;            // Ofis ödülü (atölye büyüdükçe artar)
const REKLAM_ACIL_PARA = 3000;       // kasa eksideyken acil ödül
const REKLAM_SURE = 5;               // sahte reklam geri sayımı (sn)

// ---- Takvim (oyunda 1 ay = 30 gün) ----
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const TAKVIM_BASLANGIC_AY = 2;      // oyun Mart'ta başlar (0 = Ocak)
const YAZ_AYLARI = [5, 6, 7];       // Haziran, Temmuz, Ağustos: üniversite stajyeri çıkabilir

// ---- Stajyer sistemi ----
const STAJ_HAFTA = 5;               // staj haftası: 5 oyun günü
const STAJ_OKUL_GUN = 2;            // bunun son 2 günü okulda (haftada 3 gün atölye)
const STAJ_UCRET_LISE = 0.30;       // normal operatör maaşının %30'u
const STAJ_UCRET_UNI = 0.40;
const STAJ_SURE_LISE = 180;         // 6 ay
const STAJ_SURE_UNI = [30, 60];     // 1-2 ay
const STAJ_MAKINE_ORAN = 5;         // kontenjan: her 5 makineye 1 stajyer (en az 1)
const STAJ_MAKINE_ORAN_PROTOKOL = 3, STAJ_PROTOKOL_MIN = 3;   // okul protokolü: her 3 makineye 1, en az 3
const STAJ_HAMZA_EK = 2;            // Hamza Yiğit stajyer sorumlusu olarak çalışıyorsa +2
const OKUL_KURULUM = 5000;          // meslek lisesiyle iş birliği protokolü: kurulum + aylık destek
const OKUL_AYLIK = 2500;
const OKUL_ITIBAR_GUN = 0.1;        // protokol sürerken günlük okul itibarı (100 üzerinden)
const OKUL_ITIBAR_MEZUN = 6;        // işe alınan her mezun için
const OKUL_ADAY_TABAN = 3;          // protokolde dönem başına aday (itibar/40 kadar ek)
const OKUL_IYI_TABAN = 0.25, OKUL_IYI_ITIBAR = 0.45;   // hevesli/meraklı çıkma şansı = taban + itibar x bu
const STAJ_ADAY_YENILE_GUN = 15;
const STAJ_TEMIZLIK_HIZ = 40;       // temizlik görevinde saatte süpürülen talaş (birim)
const STAJ_KOVA_ESIK = 0.8;         // temizlik görevi: kova bu doluluğa gelince boşaltıp satar
const STAJ_MALZEME_HIZ = 1.05;      // malzeme/çapak görevi: operatör üretimi +%5
const STAJ_USTA_YAVASLAMA = 0.9;    // usta yanında: ustanın üretimi -%10
const STAJ_XP_NORMAL = 0.5;         // çalışılan saat başına tecrübe (operatör saatte 1 kazanır; usta yanında: STAJ_XP_USTA)
const STAJ_XP_USTA = 1.5;
const STAJ_ACEMILIK = 0.01;         // saatlik acemilik ihtimali (özellik çarpanıyla); Hamza varsa ayrıca yarısı
const STAJ_USTA_GUN = 60;           // "usta yanında" yavaşlaması yalnızca ilk 2 ay
const STAJ_YARDIM = 0.03, STAJ_YARDIM_MAX = 0.15;   // yardımcı işler: stajyer başına makine verimi +%3, en fazla +%15
const STAJ_USTA_YARDIM = 0.5;      // usta yanındaki stajyer yardımcı işlerin yarısını yapar
const STAJ_DESTEK = 0.5;            // okul protokolü: devlet stajyer maaşının %50'sini karşılar
const STAJ_MEZUN_INDIRIM = 0.85;    // mezun operatör piyasadan %15 ucuz
const STAJ_UNI_CAM = 0.85;          // üniversite stajyeri: CAM programlama süresi -%15
const STAJ_UNI_OLASILIK = 0.15;     // yaz aylarında günlük başvuru ihtimali
// Seviye ve tecrübe: operatör çalıştığı her saat 1 tecrübe kazanır. Tempo yüksekse seviye 2 ~2 ay, 3 ~6 ay, 5 ~2 yıl.
const SEVIYE_XP = [0, 0, 480, 1440, 3200, 5760];   // seviyeye ulaşmak için toplam tecrübe (indeks = seviye)
// Zam talebi (seviye atlayınca)
const ZAM_TAM = 0.15, ZAM_AZ = 0.07;
const ZAM_RED_MORAL = 15, ZAM_RED_SADAKAT = 20;   // reddedilince düşüş
const ZAM_VER_SADAKAT = 8, ZAM_AZ_SADAKAT = 0;
const SADAKAT_RAKIP_ESIK = 40;      // sadakat bunun altındaysa rakip atölye teklif edebilir
const SADAKAT_RAKIP_OLASILIK = 0.02;// günlük ihtimal = (eşik - sadakat)/eşik x bu
const SADAKAT_TOPARLANMA = 0.15;    // moralli çalışanın sadakati günde bu kadar yükselir
// Vardiya sorumlusu ve CAM programcısı
const SORUMLU_MIN_MAKINE = 2, SORUMLU_MIN_PERSONEL = 3;   // "Vardiya sorumlusu al" bu kadar makine ve personelle (stajyer hariç) açılır
const SORUMLU_MAAS_CARPAN = 1.5;    // operatör maaşının ~1,5 katı
const SORUMLU_ADAY_GUN = 7;         // adaylar bu kadar günde bir yenilenir (her yönetici rolünde en az 2-3 aday)
const SORUMLU_UC_ESIK = 20;         // uç bu yüzdenin altına inince sorumlu değiştirir
const SORUMLU_ENERJI_CARPAN = 0.6;  // sorumlu varken patron enerjisi %40 daha yavaş düşer
const SORUMLU_LOG_MAX = 40;
const SORUMLU_HATA = [0, 0.22, 0.14, 0.08, 0.04, 0.015];       // seviyeye göre kötü karar ihtimali (tur başına)
const CAM_SURE = [0, 1.8, 1.45, 1.2, 1.0, 0.85];                // CAM becerisine göre program süresi çarpanı
const CAM_HATA = [0, 0.30, 0.20, 0.12, 0.06, 0.02];             // CAM becerisine göre program hatası (ilk parça hurda)
const CAMCI_MAAS_CARPAN = 1.2;      // CAM programcısı maaşı = SEVIYE_MAAS[CAM becerisi] x bu
const CAMCI_SURE_CARPAN = 0.85, CAMCI_HATA_CARPAN = 0.7;        // uzman CAM programcısı daha hızlı, daha az hatalı
const SORUMLU_CAMCILI_BONUS = 0.25, SORUMLU_CAMCILI_HATA = 0.75; // CAM programcısı varsa sorumlu yönetime odaklanır
// YAYIN MODU: mağazaya çıkarken true yap. Test menüsü, hileler, hata ayıklama kutusu ve sahte reklamlar tamamen kapanır.
const YAYIN_MODU = false;
// Gizli test menüsü (açılışta oyun adına 5 kez hızlı dokun). YAYIN_MODU = true olunca kapanır.
const TEST_MENUSU_ACIK = !YAYIN_MODU;
// Gerçek reklam (AdMob) bağlanınca true yap. Yayın modunda gerçek reklam yoksa reklam düğmeleri gizlenir.
const REKLAM_GERCEK = false;
// Yasal bağlantılar (şimdilik boş = "Yakında"). Yayından önce gerçek adresleri yaz.
const YAYIN_LINKLER = {
  gizlilik: '',     // Gizlilik politikası sayfası
  kvkk: '',         // KVKK aydınlatma metni sayfası
  iletisim: '',     // İletişim sayfası / mailto:
  hesapSilme: ''    // Hesap silme web sayfası (mağaza formları için gerekli)
};

// ---- Gece vardiyası (22:00 - 06:00) ----
const GECE_BASLANGIC = 22;           // saat 22'de gece vardiyası başlar
const GECE_BITIS = 30;               // 30 = ertesi gün 06:00 (S.saat gece boyunca 22..29 sayılır)
const GECE_MAAS_CARPAN = 1.25;       // gece çalışanın maaşına %25 zam
const GECE_EK_HATA = 0.025;          // geceleri hatalı parça ihtimaline eklenir
const GECE_ASINMA = 1.2;             // geceleri uç aşınması (kırılma) %20 hızlı
const GECE_ROTASYON_GUN = 7;         // bu kadar gün aynı vardiyada kalan gece çalışanının morali düşmeye başlar
const GECE_MORAL_DUSUS = 1.5;        // günlük moral kaybı (vardiya değişimi sayacı sıfırlar)

// ---- Oyun kapalıyken ilerleme ----
const GUN_OGRETICI = 30;          // ilk 30 oyun günü otomatik 1 dakika (öğretici dönemi)
const GUN_GERCEK_MS = 120000;        // 1x hızda gerçek 2 dakika = 1 oyun günü (2x ve 3x buna göre çarpılır)
const OFFLINE_MAX_SAAT = 360;        // en fazla 15 oyun günü (gerçek 30 dakika)
const OFFLINE_SANIYE_SAAT = 5;       // gerçek 5 saniye = 1 oyun saati (2 dakika = 1 gün)
const OFFLINE_MIN_SN = 60;           // bundan kısa süren ayrılmalarda ilerleme/rapor yok (oyun duraklatılmışken kapatılırsa hiç ilerleme olmaz)

const SORUMLU_KURAL_VARSAYILAN = { minKar: 30, odeme: 'cek', vade: 60, acil: false, kovaStajyer: false, mesai: false, programSorumlu: true, bakimSorumlu: true, harcamaLimit: 2000, dokumSorumlu: true };
// Arızalar: küçük arızayı sorumlu çözer, büyüğü servis gerektirir (ücret = onarım ücreti x çarpan)
const ARIZALAR = {
  kucuk: ['Alarm hatası', 'Hava basıncı düşüklüğü', 'Kapı sensörü arızası', 'Soğutma sıvısı seviye alarmı'],
  buyuk: ['fener mili rulmanı', 'soğutma pompası', 'eksen motoru sürücüsü', 'hidrolik ünite']
};
const ARIZA_BUYUK_OLASILIK = 0.15;
const ARIZA_CARPAN = 0.3;                // genel arıza ihtimali çarpanı (bakımı zamanında yapılan makine yılda ~1-2 kez bozulur)
const ARIZA_KUCUK_UCRET = 0.4;             // küçük arıza servis ücreti = onarım ücreti x bu
const ARIZA_BUYUK_UCRET = [3, 6];          // büyük arıza servis ücreti = onarım ücreti x (bu aralık)
const ARIZA_COZME_SAAT = [0, 2, 2, 1.5, 1, 0.5];            // sorumlunun küçük arızayı çözme süresi (seviyeye göre)
const ARIZA_COZEMEME = [0, 0.35, 0.25, 0.15, 0.08, 0.03];  // çözemeyip servisi çağırma ihtimali
const UCUZ_SERVIS_UCRET = 0.55, UCUZ_SERVIS_GUN = 2, UCUZ_SERVIS_BASARISIZ = 0.3;
const BAKIM_ONCE_GUN = 3;                  // bakım gününe bu kadar kala sorumlu uygun anı kollar
const BAKIM_ZORLA_GUN = 1;                // bu kadar gecikirse makine doluyken bile bakıma alır
const HARCAMA_LIMIT_ADIM = 500, HARCAMA_LIMIT_MAX = 10000;
// hata: kötü karar çarpanı, tur: saatte karar turu ihtimali (hız), islem: tur başına kaç kez karar verir
const SORUMLU_KARAKTERLER = {
  titiz:      { ad: 'Titiz',      aciklama: 'Yavaş ama neredeyse hiç hata yapmaz.',         hata: 0.35, tur: 0.5, islem: 1, pazarlik: 0, ariza: 0.9, fark: 0 },
  pazarlikci: { ad: 'Pazarlıkçı', aciklama: 'Müşteriden fiyat koparır, pazarlıkta başarılı.', hata: 1,    tur: 0.7, islem: 1, pazarlik: 0.25, ariza: 1, fark: 1 },
  aceleci:    { ad: 'Aceleci',    aciklama: 'Çok hızlı, ama sık yanlış karar verir.',        hata: 1.6,  tur: 1,   islem: 2, pazarlik: 0, ariza: 1, fark: 0 },
  gevsek:     { ad: 'Gevşek',     aciklama: 'Ağır davranır, ara sıra işi savsaklar.',        hata: 1.2,  tur: 0.4, islem: 1, pazarlik: 0, ariza: 1.08, fark: 3 }
};
const SADAKAT_ILK = 80;             // Mehmet
const SADAKAT_MEZUN = 92;           // mezun stajyer
const SADAKAT_AYRILMA = 0.03;       // bıkkın çalışan günlük ayrılma ihtimali = (1 - sadakat/100) x bu

// Stajyer özellikleri: hata = acemilik çarpanı, ogren = tecrübe çarpanı, etki = görev etkisi
const STAJYER_OZELLIKLERI = {
  hevesli: { ad: 'Hevesli', aciklama: 'Çok hevesli, az acemilik yapar, çabuk öğrenir.', hata: 0.7, ogren: 1.2, etki: 1,   personel: 'dakik' },
  dalgin:  { ad: 'Dalgın',  aciklama: 'Aklı hep başka yerde, sık acemilik yapar.',     hata: 2.2, ogren: 1,   etki: 1,   personel: 'dikkatsiz' },
  merakli: { ad: 'Meraklı', aciklama: 'Her şeyi sorar, çok hızlı öğrenir.',            hata: 1,   ogren: 1.5, etki: 1,   personel: 'usta' },
  tembel:  { ad: 'Tembel',  aciklama: 'Yavaş, işi savsaklar.',                         hata: 1.2, ogren: 0.7, etki: 0.5, personel: 'tembel' }
};
const STAJ_GOREVLERI = {
  temizlik: { ad: 'Temizlik ve talaş', aciklama: 'Kovayı boşaltır, yerdeki talaşı otomatik temizler.' },
  malzeme:  { ad: 'Malzeme ve çapak',  aciklama: 'Malzeme taşır, çapak alır, parça yıkar/paketler, uç hazırlar (yardımcı işler).' },
  usta:     { ad: 'Usta yanında',      aciklama: 'Bir operatörü izler: hızlı tecrübe kazanır, ilk 2 ay ustanın üretimi %10 yavaşlar.' },
  cam:      { ad: 'CAM yardımcısı',    aciklama: 'Programlamada yardım eder: CAM yazma süresi %15 kısalır.' }
};
const STAJ_BOLUM = { lise: 'Meslek lisesi · Makine ve metal', universite: 'Makine mühendisliği (yaz stajı)' };
// Acemilik mesajları ({ad}, {dogru}, {yanlis} yer tutucuları)
const STAJ_MESAJLARI = {
  malzeme: [
    'Stajyer {ad} {dogru} yerine {yanlis} getirdi.',
    '{ad} rafı karıştırdı: {dogru} diye {yanlis} getirdi.',
    '{ad} "bu hangi malzeme usta?" diye sorarken yanlış malzemeyi yükledi.'
  ],
  dusme: [
    'Stajyer {ad} parçayı yere düşürdü. Hurda oldu.',
    '{ad} "kaygan çıktı usta" dedi, parça yerde.',
    '{ad} parçayı çapaklarken elinden kaçırdı. Gümm!'
  ],
  uc: [
    '{ad} "ucu biraz sıkayım" derken kırdı.',
    '{ad} ucu parmağıyla yokladı. Tık. Uç kırıldı.',
    'Stajyer {ad} makineyi "biraz hızlandırdı", uç dayanamadı.'
  ],
  bos: [
    '{ad} rafı karıştırdı, neyse ki işe yetişti.',
    '{ad} süpürgeyle kavga etti, süpürge kazandı.'
  ]
};
// =====================================================================

const SURUM = 1;
const KAYIT_ANAHTARI = 'cnc_atolyesi_kayit_v1';

// ---- Genel ayarlar ----
const AYAR = {
  baslangicPara: 12000,
  mesaiBas: 8,            // 08:00
  mesaiBit: 18,           // 18:00 (gece makineler durur)
  kira: 3500,             // aylık kira
  odemeDongusu: 30,       // her 30 günde bir maaş + kira
  maxAktifSiparis: 6,
  maxYer: 6,              // atölyedeki en fazla makine yeri
  yerFiyati: 6000,        // yeni makine yeri
  teklifOmru: 3,          // teklif kaç gün ekranda kalır
  minTeklif: 3,
  maxTeklif: 5,
  kovaKgFiyat: 7,         // kovanın her %1'i kaç TL eder
  gecikmeIptalGun: 6,     // bu kadar gün geciken sipariş iptal olur
  teslimatGun: 2,         // satın alınan makine kaç günde gelir
  devreyeAlmaGun: 1,      // kurulumdan sonra devreye alma süresi
  adayYenilemeGun: 4,
  bildirimLimit: 100
};

// ---- Malzemeler (omurParca: ucuz ucun o malzemede dayanacağı parça sayısı) ----
const MATERYALLER = {
  celik:     { ad: 'Çelik',        omurParca: UC_OMUR_CELIK },
  aluminyum: { ad: 'Alüminyum',    omurParca: UC_OMUR_ALUMINYUM },
  pirinc:    { ad: 'Pirinç',       omurParca: UC_OMUR_PIRINC },
  dokum:     { ad: 'Dökme demir',  omurParca: UC_OMUR_DOKUM },
  paslanmaz: { ad: 'Paslanmaz',    omurParca: UC_OMUR_PASLANMAZ }
};

// ---- Freze uçları (omur: ucuz uca göre kaç kat dayanır) ----
const UCLAR = {
  ucuz:   { ad: 'Ucuz freze ucu',   fiyat: 120, omur: 1,   aciklama: 'Hızlı aşınır, kırılma riski yüksek.' },
  pahali: { ad: 'Pahalı freze ucu', fiyat: 380, omur: PAHALI_UC_CARPANI, aciklama: 'Çok daha uzun ömürlü, az değişim.' }
};

// ---- Makineler ----
// hiz: saatte tamamlanan "iş saati" çarpanı, hassasiyet: mm, arizaTaban: saatlik arıza ihtimali
// satin: null ise mağazada satılmaz. Yeni eksen türleri (köprülü, 5 eksen) ileride buraya eklenir.
const MAKINELER = {
  vm600: {
    ad: 'Anadolu VM-600', gorsel: 'eski', eksen: 3, yil: 1987, aciklama: 'Babanın tezgâhı',
    hiz: 0.8, hassasiyet: 0.050, arizaTaban: 0.004, kw: 7,
    bakimAralik: BAKIM_ARALIK_ESKI, bakimUcret: 350, onarimUcret: 900,
    yukseltUcret: 3500, maxYukselt: 3,
    satin: null
  },
  // Kendi tezgâhımız (Anadolu Tezgâh projesi): mağazada satılmaz, proje bitince prototip gelir
  vm600yn: {
    ad: 'Anadolu Tezgâh VM-600 Yeni Nesil', gorsel: 'anadolu', eksen: 3, yil: 2027, aciklama: 'Kendi tezgâhımız',
    hiz: 1.3, hassasiyet: 0.012, arizaTaban: 0.0013, kw: 15,
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 450, onarimUcret: 1300,
    yukseltUcret: 6000, maxYukselt: 3,
    satin: null
  },
  at1000: {
    ad: 'Anadolu Tezgâh AT-1000', gorsel: 'anadolu', eksen: 3, yil: 2028, aciklama: 'Büyük tablalı yerli 3 eksen',
    hiz: 1.5, hassasiyet: 0.010, arizaTaban: 0.0012, kw: 28,
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 700, onarimUcret: 2000,
    yukseltUcret: 8000, maxYukselt: 3, satin: null
  },
  at32: {
    ad: 'Anadolu Tezgâh AT-3+2', gorsel: 'anadolu', eksen: '3+2', eksenSeviye: 1, yil: 2029, aciklama: 'Yerli 3+2 eksen',
    hiz: 1.65, hassasiyet: 0.008, arizaTaban: 0.0014, kw: 30, bolum: 'hassas', sadece: 'sanayi', hataEk: -0.02,
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 900, onarimUcret: 2600,
    yukseltUcret: 9000, maxYukselt: 3, satin: null
  },
  at5x: {
    ad: 'Anadolu Tezgâh AT-5X', gorsel: 'anadolu', eksen: 5, eksenSeviye: 2, yil: 2030, aciklama: 'Yerli beş eksen',
    hiz: 1.55, hassasiyet: 0.005, arizaTaban: 0.0018, kw: 45, bolum: 'hassas', sadece: 'sanayi', uzman: true, hataEk: -0.025,
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 1400, onarimUcret: 4400,
    yukseltUcret: 14000, maxYukselt: 3, satin: null
  },
  formosa850: {
    ad: 'Formosa VMC 850', gorsel: 'modern', eksen: 3, yil: 2019, aciklama: 'Tayvan işi dikey işleme merkezi',
    hiz: 1.25, hassasiyet: 0.015, arizaTaban: 0.0015, kw: 18,
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 500, onarimUcret: 1500,
    yukseltUcret: 6000, maxYukselt: 3,
    satin: {
      yeni:    { fiyat: 48000 },
      ikinciEl: { fiyat: 26000, yil: 2011, arizaCarpan: 3, hassasiyetCarpan: 1.8, hizCarpan: 0.9 }
    }
  },
  // ---- CNC torna (Sanayi Sitesi'nde açılır): mil, flanş, burç, pim gibi dönel parçalar. torna: 1 = torna, 2 = C eksenli/döner takımlı torna (hem normal torna işini hem döner takım işini yapar) ----
  kuzey250: {
    ad: 'Kuzey Torna KT-250', gorsel: 'torna', eksen: 2, yil: 2023, aciklama: 'CNC torna: mil, burç, pim, flanş',
    hiz: 1.2, hassasiyet: 0.012, arizaTaban: 0.0014, kw: 15, torna: 1, sadece: 'sanayi',
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 450, onarimUcret: 1500,
    yukseltUcret: 6000, maxYukselt: 3,
    satin: { yeni: { fiyat: 54000 } }
  },
  hanse400c: {
    ad: 'Hanse Dreh HD-400C', gorsel: 'torna', eksen: '2+C', yil: 2024, aciklama: 'C eksenli, döner takımlı torna: tek bağlamada tornalama + frezeleme',
    hiz: 1.4, hassasiyet: 0.007, arizaTaban: 0.0016, kw: 28, torna: 2, sadece: 'sanayi', hataEk: -0.015,
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 800, onarimUcret: 3000,
    yukseltUcret: 10000, maxYukselt: 3,
    satin: { yeni: { fiyat: 135000 } }
  },
  // Köprülü tezgâh: sadece Sanayi Sitesi'nde, tavan vinci şart. Dev kalıp projeleri bunun üstünde çalışır.
  ponte3020: {
    ad: 'Ponte BR 3020', gorsel: 'kopru', eksen: 3, yil: 2023, aciklama: 'Köprülü tezgâh: büyük parça ve kalıp blokları',
    hiz: 1.0, hassasiyet: 0.020, arizaTaban: 0.002, kw: 55, kopru: true, vinc: true, sadece: 'sanayi',
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 1200, onarimUcret: 3600,
    yukseltUcret: 9000, maxYukselt: 2,
    satin: { yeni: { fiyat: 140000 } }
  },
  // ---- Hassas işleme bölümü makineleri (sadece Sanayi Sitesi, "Hassas işleme bölümü" şart) ----
  // eksenSeviye: 0 = 3 eksen, 1 = 3+2 eksen, 2 = 5 eksen. Sipariş eksenGerek <= makine eksenSeviye ise işlenir.
  // uzman: 5 eksen operatörü şart. hataEk: hatalı parça ihtimaline eklenir (negatif = daha az fire).
  takumi32: {
    ad: 'Takumi Seiki TS-32', gorsel: 'hassas', eksen: '3+2', eksenSeviye: 1, yil: 2024, aciklama: 'Açılı yüzeyler: tek bağlamada çok yüzey',
    hiz: 1.7, hassasiyet: 0.008, arizaTaban: 0.0015, kw: 30, bolum: 'hassas', sadece: 'sanayi', hataEk: -0.02,
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 900, onarimUcret: 2800,
    yukseltUcret: 9000, maxYukselt: 3,
    satin: { yeni: { fiyat: 120000 } }
  },
  takumi5: {
    ad: 'Takumi Seiki TX-5', gorsel: 'hassas', eksen: 5, eksenSeviye: 2, yil: 2024, aciklama: 'Beş eksen: karmaşık yüzeyler, havacılık ve medikal',
    hiz: 1.5, hassasiyet: 0.005, arizaTaban: 0.002, kw: 45, bolum: 'hassas', sadece: 'sanayi', uzman: true, hataEk: -0.025,
    bakimAralik: BAKIM_ARALIK_YENI, bakimUcret: 1500, onarimUcret: 4800,
    yukseltUcret: 14000, maxYukselt: 3,
    satin: { yeni: { fiyat: 260000 } }
  },
  krone5: {
    ad: 'Krone Präzision KP-5X', gorsel: 'hassas', eksen: 5, eksenSeviye: 2, yil: 2025, aciklama: 'Alman işi beş eksen: en hızlı, en hassas, en pahalı',
    hiz: 1.8, hassasiyet: 0.003, arizaTaban: 0.0012, kw: 62, bolum: 'hassas', sadece: 'sanayi', uzman: true, hataEk: -0.035,
    bakimAralik: BAKIM_ARALIK_YENI + 10, bakimUcret: 2200, onarimUcret: 7000,
    yukseltUcret: 20000, maxYukselt: 3,
    satin: { yeni: { fiyat: 380000 } }
  }
};

// ---- Personel özellikleri ----
// hiz: çalışma hızı çarpanı, hata: hata ihtimaline eklenen, gec/hasta: olay ihtimal çarpanı
const OZELLIKLER = {
  dakik:     { ad: 'Dakik',      aciklama: 'Asla geç kalmaz, işini düzgün yapar.', hiz: 1.05, hata: 0,      gec: 0,   hasta: 1 },
  usta:      { ad: 'Usta eller', aciklama: 'Az hata yapar, parçaları temiz çıkarır.', hiz: 1,    hata: -0.025, gec: 1,   hasta: 1 },
  dikkatsiz: { ad: 'Dikkatsiz',  aciklama: 'Daha çok hatalı parça çıkarır.',       hiz: 1,    hata: 0.08,   gec: 1,   hasta: 1 },
  tembel:    { ad: 'Tembel',     aciklama: 'Yavaş çalışır, sık geç kalır.',        hiz: 0.85, hata: 0.01,   gec: 2.2, hasta: 1.3 }
};

// ---- Aday isimleri ve ilk personel ----
const ISIMLER = ['Kemal', 'Yusuf', 'Selim', 'Ramazan', 'Osman', 'Hakan', 'Murat', 'Emre', 'Burak', 'İbrahim', 'Cengiz', 'Volkan', 'Tuncay', 'Mustafa'];
const ILK_PERSONEL = [
  { ad: 'Mehmet', gorev: 'Operatör', maas: 5500, seviye: 1, ozellik: 'dakik', sadakat: 80 }
];
const SEVIYE_MAAS = { 1: 5200, 2: 6600, 3: 8200, 4: 10000, 5: 12500 }; // aday maaşı taban değerleri
const MAX_SEVIYE = 5;

// ---- Müşteriler ----
const MUSTERILER = [
  'Traktörcü Hasan', 'Tamirci Ali', 'Kaportacı Veli', 'Hidrolikçi Recep', 'Pompacı Orhan',
  'Değirmenci Fikret', 'Ziraat Aletleri Yaşar', 'Makine İmalat Kemal', 'Torna Salih Usta',
  'Fabrikatör Nuri', 'Dökümcü Bayram', 'Kalıpçı Cemal'
];

// ---- Parça şablonları ----
// cycle: tek parçanın işleme süresi (saat, hız 1 için), fiyat: parça başı, mat: parça başı malzeme maliyeti,
// prog: CAM programı yazma süresi (saat; 0.5 = 30 dk), adet: [min,max], minItibar: bu itibar altında gelmez
const PARCALAR = [
  // --- Tarım ---
  { ad: 'Traktör burcu',        kategori: 'tarim',     malzeme: 'celik',     cycle: 0.23, fiyat: 42,  mat: 14,  prog: 0.5,  adet: [60, 160], minItibar: 0,  musteriler: ['Traktörcü Hasan', 'Tamirci Ali', 'Ziraat Aletleri Yaşar'] },
  { ad: 'Biçerdöver mili',      kategori: 'tarim',     malzeme: 'celik',     cycle: 0.5,  fiyat: 85,  mat: 28,  prog: 1,    adet: [40, 100], minItibar: 0,  musteriler: ['Ziraat Aletleri Yaşar', 'Traktörcü Hasan'] },
  { ad: 'Yatak kovanı',         kategori: 'tarim',     malzeme: 'dokum',     cycle: 0.5,  fiyat: 98,  mat: 30,  prog: 1.5,  adet: [30, 90],  minItibar: 0,  musteriler: ['Dökümcü Bayram', 'Değirmenci Fikret', 'Traktörcü Hasan'] },
  // --- Genel sanayi ---
  { ad: 'Flanş',                kategori: 'genel',     malzeme: 'celik',     cycle: 0.27, fiyat: 52,  mat: 18,  prog: 0.75, adet: [50, 140], minItibar: 0,  musteriler: ['Pompacı Orhan', 'Kaportacı Veli', 'Makine İmalat Kemal'] },
  { ad: 'Alüminyum kapak',      kategori: 'genel',     malzeme: 'aluminyum', cycle: 0.25, fiyat: 46,  mat: 14,  prog: 0.75, adet: [60, 150], minItibar: 0,  musteriler: ['Kaportacı Veli', 'Tamirci Ali', 'Torna Salih Usta'] },
  { ad: 'Pirinç dişli',         kategori: 'genel',     malzeme: 'pirinc',    cycle: 0.8,  fiyat: 150, mat: 45,  prog: 2,    adet: [20, 60],  minItibar: 0,  musteriler: ['Değirmenci Fikret', 'Torna Salih Usta', 'Makine İmalat Kemal'] },
  { ad: 'Paslanmaz bağlantı',   kategori: 'genel',     malzeme: 'paslanmaz', cycle: 1.0,  fiyat: 230, mat: 80,  prog: 3,    adet: [12, 35],  minItibar: 55, musteriler: ['Fabrikatör Nuri', 'Pompacı Orhan', 'Kalıpçı Cemal'] },
  // --- Hidrolik ---
  { ad: 'Hidrolik manifold',    kategori: 'hidrolik',  malzeme: 'aluminyum', cycle: 1.2,  fiyat: 285, mat: 100, prog: 3,    adet: [10, 30],  minItibar: 40, musteriler: ['Hidrolikçi Recep', 'Fabrikatör Nuri'] },
  // --- Otomotiv ve kalıp (Bursa, İstanbul) ---
  { ad: 'Motor braketi',        kategori: 'otomotiv',  malzeme: 'aluminyum', cycle: 0.3,  fiyat: 70,  mat: 20,  prog: 1,    adet: [60, 160], minItibar: 0,  musteriler: ['Kaportacı Veli', 'Fabrikatör Nuri'] },
  { ad: 'Aks mili',             kategori: 'otomotiv',  malzeme: 'celik',     cycle: 0.6,  fiyat: 120, mat: 35,  prog: 1.5,  adet: [40, 100], minItibar: 0,  musteriler: ['Kaportacı Veli', 'Fabrikatör Nuri'] },
  { ad: 'Kalıp plakası',        kategori: 'kalip',     malzeme: 'celik',     cycle: 1.4,  fiyat: 360, mat: 110, prog: 3,    adet: [8, 25],   minItibar: 35, musteriler: ['Kalıpçı Cemal', 'Fabrikatör Nuri'] },
  // --- Savunma ve havacılık (Ankara): sertifika ister, en kazançlı ---
  { ad: 'Havacılık braketi',    kategori: 'savunma',   malzeme: 'aluminyum', cycle: 0.9,  fiyat: 260, mat: 70,  prog: 3,    adet: [10, 40],  minItibar: 0,  sertifika: true, musteriler: ['Fabrikatör Nuri'] },
  { ad: 'Optik gövde',          kategori: 'savunma',   malzeme: 'aluminyum', cycle: 1.1,  fiyat: 330, mat: 85,  prog: 3,    adet: [8, 30],   minItibar: 0,  sertifika: true, musteriler: ['Fabrikatör Nuri'] },
  { ad: 'Savunma bağlantı gövdesi', kategori: 'savunma', malzeme: 'paslanmaz', cycle: 1.3, fiyat: 420, mat: 120, prog: 3,   adet: [6, 20],   minItibar: 40, sertifika: true, musteriler: ['Fabrikatör Nuri'] },
  // --- Hassas işler: sadece Sanayi Sitesi'nde, ilgili eksen makinesi kuruluysa gelir (eksenGerek: 1 = 3+2, 2 = 5 eksen) ---
  { ad: 'Açılı hidrolik blok',  kategori: 'hassas', malzeme: 'aluminyum', cycle: 1.0, fiyat: 390,  mat: 110, prog: 3, adet: [12, 36], minItibar: 40, eksenGerek: 1, musteriler: ['Hidrolikçi Recep', 'Fabrikatör Nuri', 'Pompacı Orhan'] },
  { ad: 'Pompa gövdesi (3+2)',  kategori: 'hassas', malzeme: 'paslanmaz', cycle: 1.5, fiyat: 620,  mat: 190, prog: 4, adet: [8, 24],  minItibar: 45, eksenGerek: 1, musteriler: ['Pompacı Orhan', 'Fabrikatör Nuri'] },
  { ad: 'Kalıp insert (3+2)',   kategori: 'hassas', malzeme: 'celik',     cycle: 1.8, fiyat: 640,  mat: 170, prog: 4, adet: [6, 20],  minItibar: 45, eksenGerek: 1, musteriler: ['Kalıpçı Cemal', 'Fabrikatör Nuri'] },
  { ad: 'Türbin kanat rotoru',  kategori: 'hassas', malzeme: 'aluminyum', cycle: 2.4, fiyat: 1500, mat: 340, prog: 6, adet: [6, 18],  minItibar: 0,  eksenGerek: 2, sertifika: true, musteriler: ['Fabrikatör Nuri'] },
  { ad: 'Medikal implant gövdesi', kategori: 'hassas', malzeme: 'paslanmaz', cycle: 1.7, fiyat: 1250, mat: 300, prog: 5, adet: [10, 30], minItibar: 50, eksenGerek: 2, musteriler: ['Fabrikatör Nuri', 'Kalıpçı Cemal'] },
  { ad: 'Havacılık yapısal bağlantı', kategori: 'hassas', malzeme: 'paslanmaz', cycle: 2.2, fiyat: 1600, mat: 420, prog: 6, adet: [6, 16], minItibar: 0, eksenGerek: 2, sertifika: true, musteriler: ['Fabrikatör Nuri'] },
  // --- Torna işleri (torna: 1) ve döner takımlı torna işleri (torna: 2): yalnız torna tezgâhı kuruluysa gelir ---
  { ad: 'Basamaklı mil',        kategori: 'genel', malzeme: 'celik',     cycle: 0.35, fiyat: 116,  mat: 24, prog: 1,   adet: [40, 120],  minItibar: 0,  torna: 1, musteriler: ['Pompacı Orhan', 'Makine İmalat Kemal', 'Değirmenci Fikret'] },
  { ad: 'Pirinç burç',          kategori: 'genel', malzeme: 'pirinc',    cycle: 0.22, fiyat: 75,  mat: 18, prog: 0.75, adet: [80, 200], minItibar: 0,  torna: 1, musteriler: ['Tamirci Ali', 'Torna Salih Usta', 'Makine İmalat Kemal'] },
  { ad: 'Sertleştirilmiş pim',  kategori: 'genel', malzeme: 'celik',     cycle: 0.15, fiyat: 52,  mat: 10, prog: 0.75, adet: [150, 400], minItibar: 0, torna: 1, musteriler: ['Kaportacı Veli', 'Makine İmalat Kemal'] },
  { ad: 'Torna flanşı',         kategori: 'genel', malzeme: 'celik',     cycle: 0.3,  fiyat: 99,  mat: 24, prog: 1,   adet: [50, 140],  minItibar: 0,  torna: 1, musteriler: ['Pompacı Orhan', 'Kaportacı Veli', 'Makine İmalat Kemal'] },
  { ad: 'Paslanmaz bağlantı parçası', kategori: 'genel', malzeme: 'paslanmaz', cycle: 0.55, fiyat: 191, mat: 48, prog: 2, adet: [20, 60], minItibar: 30, torna: 1, musteriler: ['Fabrikatör Nuri', 'Pompacı Orhan'] },
  { ad: 'Seri torna işi (cıvata)', kategori: 'genel', malzeme: 'celik',  cycle: 0.1,  fiyat: 33,  mat: 6,  prog: 0.75, adet: [400, 1000], minItibar: 20, torna: 1, musteriler: ['Makine İmalat Kemal', 'Fabrikatör Nuri'] },
  { ad: 'Frezeli mil (kama yuvalı)', kategori: 'genel', malzeme: 'celik',  cycle: 0.6,  fiyat: 266, mat: 55, prog: 2,   adet: [20, 70],   minItibar: 25, torna: 2, musteriler: ['Makine İmalat Kemal', 'Fabrikatör Nuri'] },
  { ad: 'Hidrolik valf gövdesi', kategori: 'genel', malzeme: 'paslanmaz', cycle: 0.9, fiyat: 417, mat: 95, prog: 3,   adet: [15, 45],   minItibar: 35, torna: 2, musteriler: ['Hidrolikçi Recep', 'Fabrikatör Nuri'] },
  { ad: 'Çapraz delikli flanş',  kategori: 'genel', malzeme: 'pirinc',   cycle: 0.7,  fiyat: 311, mat: 70, prog: 2.5, adet: [20, 60],   minItibar: 30, torna: 2, musteriler: ['Pompacı Orhan', 'Hidrolikçi Recep'] },
  { ad: 'Dişli mili (döner takımlı)', kategori: 'genel', malzeme: 'celik', cycle: 1.1, fiyat: 525, mat: 120, prog: 3, adet: [10, 35],   minItibar: 40, torna: 2, musteriler: ['Fabrikatör Nuri', 'Değirmenci Fikret'] },
  // --- Büyük parça ve kalıp blokları (v85): yalnız köprülü tezgâhta yapılır, köprülü makine sayısıyla orantılı gelir ---
  { ad: 'Pres tablası (büyük)', kategori: 'kalip', malzeme: 'celik', cycle: 6.0, fiyat: 2600, mat: 800, prog: 5, adet: [6, 14], minItibar: 30, kopru: true, musteriler: ['Kalıpçı Cemal', 'Fabrikatör Nuri'] },
  { ad: 'Kalıp ana bloğu',      kategori: 'kalip', malzeme: 'celik', cycle: 7.5, fiyat: 3300, mat: 1000, prog: 6, adet: [5, 12], minItibar: 35, kopru: true, musteriler: ['Kalıpçı Cemal', 'Fabrikatör Nuri'] },
  { ad: 'Şasi kiriş plakası',   kategori: 'kalip', malzeme: 'celik', cycle: 5.0, fiyat: 2200, mat: 650, prog: 4, adet: [8, 18], minItibar: 25, kopru: true, musteriler: ['Kalıpçı Cemal', 'Fabrikatör Nuri'] },
];

// (Artık kullanılmıyor: sertifikalı işler Kalite bölümündeki belgelerle açılır)
const SERTIFIKA_ITIBAR = 65;
const MIN_KILITSIZ_TEKLIF = 2;   // her zaman en az bu kadar kilitsiz teklif görünür

// ---- Şehirler ----
// Yeni şehir eklemek = buraya bir kayıt eklemek (Kocaeli, Eskişehir, İzmir, Kayseri ileride; şube sistemi için).
// secilebilir: false ise oyun başında seçim ekranında görünmez (ileride şube şehirleri için).
// kiraCarpan/maasCarpan: kira ve maaş çarpanı, fiyatCarpan: sipariş fiyatları, teklifEk: günlük ek teklif sayısı,
// pazarlik: pazarlık kabul ihtimaline eklenir (negatif = zor), itibarBonus: vaktinde tesliminde ek itibar,
// malzemeHata: malzemeye göre hatalı parça ihtimaline eklenir, kaliteCeza: kategoriye göre hatalı parça başına
// ceza (parça fiyatının oranı), parcaAgirlik: kategori ağırlıkları (0 = hiç gelmez), musteriler: kategoriye göre.
const SEHIRLER = {
  istanbul: {
    ad: 'İstanbul', semt: 'İkitelli', secilebilir: true,
    artilar: ['Sipariş çok ve çeşitli (günde 5-7 teklif)', 'Büyük şehir: fiyatlar %5 yüksek'],
    eksiler: ['Kira %40, maaşlar %20 pahalı', 'Rakip çok: pazarlık zor'],
    kiraCarpan: 1.4, maasCarpan: 1.2, fiyatCarpan: 1.05, teklifEk: 2, pazarlik: -0.2, itibarBonus: 0,
    baslangicParaCarpan: 1, baslangicItibar: 50, malzemeHata: {}, kaliteCeza: {},
    parcaAgirlik: { genel: 2, hidrolik: 2.5, tarim: 0.5, otomotiv: 3, kalip: 3, savunma: 0 },
    musteriler: {
      genel: ['Bağcılar Makine', 'İkitelli Yedek Parça', 'Esenyurt Pompa', 'Tamirci Ali'],
      hidrolik: ['Tuzla Hidrolik', 'Pendik Otomasyon'],
      tarim: ['Silivri Çiftlik Aletleri'],
      otomotiv: ['Gebze Yan Sanayi', 'Sultanbeyli Oto'],
      kalip: ['Esenyurt Kalıp', 'Dudullu Kalıpçılık']
    }
  },
  bursa: {
    ad: 'Bursa', semt: 'Nilüfer', secilebilir: true,
    artilar: ['Otomotiv ve kalıp işleri bol ve kazançlı', 'Kira ve maaşlar normal'],
    eksiler: ['Otomotiv müşterisi kalitede sıkı: hatalı parçada yüksek ceza (parça fiyatının %70\'i)'],
    kiraCarpan: 1, maasCarpan: 1, fiyatCarpan: 1, teklifEk: 0, pazarlik: 0, itibarBonus: 0,
    baslangicParaCarpan: 1, baslangicItibar: 50, malzemeHata: {}, kaliteCeza: { otomotiv: 0.7, kalip: 0.7 },
    parcaAgirlik: { otomotiv: 4, kalip: 3, genel: 1, hidrolik: 1, tarim: 0.5, savunma: 0 },
    musteriler: {
      otomotiv: ['Nilüfer Oto Yan Sanayi', 'Osmangazi Fren Sistemleri', 'Mudanya Aks Sanayi', 'Organize Tedarikçi Murat'],
      kalip: ['Nilüfer Kalıp', 'Kalıpçı Cemal', 'Demirtaş Kalıp'],
      genel: ['Bursa Makine Ayhan', 'Tamirci Ali'],
      hidrolik: ['Hidrolikçi Recep'],
      tarim: ['Karacabey Ziraat']
    }
  },
  konya: {
    ad: 'Konya', semt: 'Karatay', secilebilir: true,
    artilar: ['Kira ve maaşlar %25 ucuz', 'Esnaf sadık: pazarlık kolay, itibar çabuk artar', 'Tarım makinesi parçaları çok'],
    eksiler: ['İşler biraz düşük kârlı (fiyatlar %4 düşük)', 'Döküm parçalarda boşluk çıkma ihtimali yüksek'],
    kiraCarpan: 0.75, maasCarpan: 0.75, fiyatCarpan: 0.96, teklifEk: 0, pazarlik: 0.1, itibarBonus: 1,
    baslangicParaCarpan: 1, baslangicItibar: 55, malzemeHata: { dokum: 0.10 }, kaliteCeza: {},
    parcaAgirlik: { tarim: 4, genel: 1.5, hidrolik: 0.3, otomotiv: 0, kalip: 0, savunma: 0 },
    musteriler: {
      tarim: ['Traktörcü Hasan', 'Ziraat Aletleri Yaşar', 'Karatay Pulluk', 'Çumra Biçerdöver'],
      genel: ['Tamirci Ali', 'Pompacı Orhan', 'Torna Salih Usta', 'Değirmenci Fikret'],
      hidrolik: ['Hidrolikçi Recep']
    }
  },
  ankara: {
    ad: 'Ankara', semt: 'Ostim', secilebilir: true,
    artilar: ['Savunma ve havacılık işleri en kazançlı', 'Günde bir teklif fazla (Ostim yan sanayisi)'],
    eksiler: ['Başta çoğu iş sertifika ister: kilitli görünür (Kalite bölümünden belge alınca açılır)', 'Başlangıç en zor: az para, düşük itibar'],
    kiraCarpan: 1.1, maasCarpan: 1.1, fiyatCarpan: 1, teklifEk: 1, pazarlik: 0, itibarBonus: 0,
    baslangicParaCarpan: 0.85, baslangicItibar: 45, malzemeHata: {}, kaliteCeza: {},
    kategoriFiyat: { savunma: 0.85 },
    parcaAgirlik: { savunma: 4, genel: 2, hidrolik: 1, kalip: 0.5, otomotiv: 0.5, tarim: 0.2 },
    musteriler: {
      savunma: ['Ostim Savunma Sistemleri', 'Havacılık Alt Yüklenicisi', 'Elektro-Optik Ostim'],
      genel: ['Ostim Makine Ali', 'Fabrikatör Nuri'],
      hidrolik: ['Ostim Hidrolik'],
      kalip: ['Ostim Kalıp'],
      otomotiv: ['Sincan Yan Sanayi'],
      tarim: ['Polatlı Tarım']
    }
  },
  // --- Şube şehirleri (oyuna başlangıç olarak seçilemez) ---
  kocaeli: {
    ad: 'Kocaeli', semt: 'Gebze OSB', secilebilir: false,
    artilar: ['Büyük OSB: otomotiv yan sanayi siparişleri bol', 'Günde bir teklif fazla'],
    eksiler: ['Kira %25, maaşlar %15 pahalı', 'Otomotiv müşterisi kalitede sıkı: hatalı parçada yüksek ceza'],
    kiraCarpan: 1.25, maasCarpan: 1.15, fiyatCarpan: 1.03, teklifEk: 1, pazarlik: -0.1, itibarBonus: 0,
    baslangicParaCarpan: 1, baslangicItibar: 50, malzemeHata: {}, kaliteCeza: { otomotiv: 0.5, kalip: 0.5 },
    parcaAgirlik: { otomotiv: 5, kalip: 2, genel: 1.5, hidrolik: 1, tarim: 0.2, savunma: 0 },
    musteriler: {
      otomotiv: ['Gebze Fren Sanayi', 'Dilovası Aks Yan Sanayi', 'Kocaeli Süspansiyon', 'Çayırova Oto Parça'],
      kalip: ['Gebze Kalıp', 'Darıca Kalıpçılık'],
      genel: ['Gebze Makine', 'Tamirci Ali'],
      hidrolik: ['Dilovası Hidrolik'],
      tarim: ['Karamürsel Tarım']
    }
  },
  eskisehir: {
    ad: 'Eskişehir', semt: 'Organize Sanayi', secilebilir: false,
    artilar: ['Havacılık ve raylı sistem alt yüklenicileri', 'Kira ve maaşlar %10 ucuz'],
    eksiler: ['Havacılık işleri belge ister', 'Sipariş sayısı orta'],
    kiraCarpan: 0.9, maasCarpan: 0.9, fiyatCarpan: 1, teklifEk: 0, pazarlik: 0, itibarBonus: 0,
    baslangicParaCarpan: 1, baslangicItibar: 50, malzemeHata: {}, kaliteCeza: {},
    kategoriFiyat: { savunma: 0.9 },
    parcaAgirlik: { savunma: 2.5, genel: 2, hidrolik: 2, otomotiv: 0.5, kalip: 0.5, tarim: 0.5 },
    musteriler: {
      savunma: ['Eskişehir Havacılık Alt Yüklenici', 'Motor Bakım Merkezi'],
      genel: ['Raylı Sistem Yan Sanayi', 'Vagon Parçacı Kemal', 'Tamirci Ali'],
      hidrolik: ['Eskişehir Hidrolik', 'Lokomotif Servis'],
      otomotiv: ['Odunpazarı Oto'], kalip: ['Eskişehir Kalıp'], tarim: ['Çifteler Tarım']
    }
  },
  izmir: {
    ad: 'İzmir', semt: 'Kemalpaşa OSB', secilebilir: false,
    artilar: ['Makine ve gıda makineleri imalatçıları: düzenli, çeşitli iş', 'Fiyatlar %2 yüksek'],
    eksiler: ['Kira %15, maaşlar %10 pahalı', 'Savunma ve otomotiv işi az'],
    kiraCarpan: 1.15, maasCarpan: 1.1, fiyatCarpan: 1.02, teklifEk: 1, pazarlik: 0, itibarBonus: 0,
    baslangicParaCarpan: 1, baslangicItibar: 50, malzemeHata: {}, kaliteCeza: {},
    parcaAgirlik: { genel: 3, hidrolik: 3, tarim: 1.2, otomotiv: 0.8, kalip: 1, savunma: 0 },
    musteriler: {
      genel: ['Kemalpaşa Gıda Makinaları', 'Bornova Makine', 'Tamirci Ali', 'Ege Paketleme'],
      hidrolik: ['Ege Hidrolik', 'Aliağa Pompa'],
      tarim: ['Menemen Sulama'],
      otomotiv: ['Torbalı Yan Sanayi'], kalip: ['İzmir Kalıp']
    }
  },
  kayseri: {
    ad: 'Kayseri', semt: 'Organize Sanayi', secilebilir: false,
    artilar: ['Metal eşya ve mobilya makineleri: ucuz ve bol iş', 'Kira ve maaşlar %25-30 ucuz'],
    eksiler: ['Fiyatlar %5 düşük', 'Yüksek teknoloji işi yok'],
    kiraCarpan: 0.7, maasCarpan: 0.75, fiyatCarpan: 0.95, teklifEk: 0, pazarlik: 0.05, itibarBonus: 1,
    baslangicParaCarpan: 1, baslangicItibar: 50, malzemeHata: {}, kaliteCeza: {},
    parcaAgirlik: { genel: 3.5, hidrolik: 1, tarim: 1.5, otomotiv: 0.4, kalip: 0.4, savunma: 0 },
    musteriler: {
      genel: ['Kayseri Metal Eşya', 'Mobilya Aksesuarcı Sabri', 'Tamirci Ali', 'Melikgazi Çelik Kapı'],
      hidrolik: ['Hidrolikçi Recep'], tarim: ['Develi Tarım Aletleri'],
      otomotiv: ['Kayseri Oto Yedek'], kalip: ['Kayseri Kalıp']
    }
  }
};
const VARSAYILAN_SEHIR = 'konya';   // şehri olmayan eski kayıtlar bunu kabul eder

// ---- Ödeme şekilleri (carpan: vade uzadıkça fiyat biraz yüksek) ----
const ODEMELER = [
  { gun: 0,  ad: 'Peşin',      carpan: 1.00, agirlik: 40 },
  { gun: 30, ad: '30 gün çek', carpan: 1.06, agirlik: 30 },
  { gun: 60, ad: '60 gün çek', carpan: 1.12, agirlik: 20 },
  { gun: 90, ad: '90 gün çek', carpan: 1.18, agirlik: 10 }
];

// ---- Alt menü ----
const SEKMELER = [
  { id: 'atolye',   ad: 'Atölye',    ikon: 'fabrika' },
  { id: 'siparis',  ad: 'Siparişler', ikon: 'liste' },
  { id: 'personel', ad: 'Personel',  ikon: 'kisi' },
  { id: 'magaza',   ad: 'Mağaza',    ikon: 'sepet' },
  { id: 'ofis',     ad: 'Ofis',      ikon: 'cantasi' }
];

// ---- Babanın defteri: durum bazlı ipuçları (kosul true olan görünür) ----
const DEFTER_IPUCLARI = [
  { id: 'guvenlik-kalite', ad: 'İş güvenliği ve kalite', metin: "Artık büyük işletmesin oğlum: iş güvenliği ve kalite belgeleri seni bekliyor. İlk 90 gün denetim ve ceza yok, hazırlan. Önce İSG hizmeti (OSGB), KKD ve yangın tüpü; sonra eğitim ve oryantasyon. Kalite ve belgeler'den ISO 9001 hazırlığına başla; belgeler alındıkça büyük işler açılır.",
    kosul: S => !!S.isg && !!S.isg.hazirBitis && S.gun < S.isg.hazirBitis + 30 },
  { id: 'fire-yuksek', ad: 'Fire yüksek', metin: "Oğlum, çok parça hurdaya gidiyor. Önce ucu değiştir (uç %25'in altına düşmesin), sonra bakımı geciktirme. Operatör dikkatsizse eğit ya da tecrübeliyi o tezgâha koy. İkinci el makine de fireyi artırır: işi sağlam makineye ver.",
    kosul: S => S.gun <= 90 && S.istat.parca >= 25 && S.istat.hurda / Math.max(1, S.istat.parca) > 0.12 },
  { id: 'osb', ad: 'OSB fabrikası', metin: "Oğlum, sanayi sitesi artık sana dar geliyor. İşler büyüdü, kasan doldu, belgen de tamam. Organize Sanayi Bölgesi'nde kendi arsan, kendi fabrikan olsun; babanın hayaliydi. Ofis'ten kararını ver.",
    kosul: S => !!S.sanayi && !!S.sanayi.osbHaber && !S.sanayi.osb },
  { id: 'ilk-siparis', ad: 'İlk sipariş', metin: "Önce Siparişler'e bak oğlum. İlk siparişi kabul et; küçük iş de olsa kasaya girer.",
    kosul: S => S.istat.kabul === 0 },
  { id: 'program', ad: 'Program yükle', metin: "Siparişi aldın. Şimdi tezgâhı seç, 'Program yükle'ye bas. Program yazmadan tezgâh çalışmaz; CAM masası bana hep vakit alırdı.",
    kosul: S => S.siparisler.aktif.some(o => !o.programli && !o.makineId) },
  { id: 'bekle', ad: 'İşi izle', metin: "Program hazır olunca Mehmet parçaları tek tek işler. Hızı 2x, 3x yapıp izleyebilirsin. Hatalı parça hurdaya gider, malzeme boşa harcanır.",
    kosul: S => S.istat.teslim === 0 && S.siparisler.aktif.some(o => o.programli) },
  { id: 'uc', ad: 'Uç değiştir', metin: "Uç aşınınca değiştir. %25'in altında parça bozulur, %0'da uç kırılır ve tezgâh durur. Uçta tasarruf etme.",
    kosul: S => S.makineler.some(m => m.ucOmru < 45) },
  { id: 'teslim', ad: 'Teslim tarihi', metin: "Teslim gününü kaçırma. Müşteri unutmaz; ödeme düşer, itibar gider.",
    kosul: S => S.istat.teslim === 0 && S.siparisler.aktif.length > 0 },
  { id: 'cek', ad: 'Çekler', metin: "Çek vadesinde yatar. Ofis'ten bekleyen çekleri gör. Peşin iş az kazandırır ama nakit olur.",
    kosul: S => S.cekler.length > 0 },
  { id: 'bakim', ad: 'Bakım', metin: "Bakım gününü geçirme. Tezgâh yaşlı; bakımsız kalırsa arıza yapar, parça bozar.",
    kosul: S => S.makineler.some(m => bakimKalan(m) <= 2) },
  { id: 'maas', ad: 'Maaş günü', metin: "Her ayın 1'inde maaşlar ve kira ödenir. O gün kasada para olsun, borçla yatma.",
    kosul: S => S.gun >= 3 && S.gun <= 40 },
  { id: 'enerji', ad: 'Yorgunluk', metin: "Yorulunca hata yaparsın, yanlış fiyat verirsin. Enerjin %20'nin altına inmeden Ofis'ten eve git, dinlen.",
    kosul: S => S.patron.enerji < 45 },
  { id: 'bosyer', ad: 'Boş yer', metin: "Zemindeki boş yeri gördün mü? Mağaza'dan makine alırsan oraya kurulur. İşler büyüyünce lazım olur.",
    kosul: S => S.gun >= 3 && S.makineler.length < 2 },
  { id: 'maasuyari', ad: 'Maaş uyarısı', metin: "Maaşa para yetmeyecek, peşin iş al ya da çek kırdır.",
    kosul: S => typeof maasYetmiyor === 'function' && maasaKalan() <= MAAS_UYARI_GUN && S.gun > 1 && maasYetmiyor() },
  { id: 'mesai', ad: 'Akşam mesaisi', metin: "Teslim günü yaklaşıp iş yetişmiyorsa Ofis'ten akşam mesaisini aç. Ama çocukları üst üste yorma, bıkarlar.",
    kosul: S => S.siparisler.aktif.some(o => o.sonGun - S.gun <= 1) && !S.mesai.acik },
  { id: 'kova', ad: 'Talaş kovası', metin: "Talaş kovası dolunca talaş yere dökülür, para da boşa gider. Hurdacıya sat ya da hurdacıyla anlaş (Ofis).",
    kosul: S => S.kova >= 0.5 * kovaKapasite() },
  { id: 'talasyer', ad: 'Yerde talaş', metin: "Yerde talaş birikti. Temizlemezsen moral düşer, iş kazası olur, tezgâh çabuk yıpranır. Kovaya ya da yerdeki talaşa dokun, Temizle.",
    kosul: S => (S.yer || 0) >= 60 }
];

// ---- Babadan hatıra notları (gun: bu günden sonra açılır) ----
const DEFTER_NOTLARI = [
  { gun: 1,  metin: "Bu dükkân bana ekmek verdi, inşallah sana da verir. — Baban" },
  { gun: 120, git: 'anadolu', metin: "Bu VM-600'ü Anadolu Tezgâh yapmıştı. Markası kapandı ama ustaları hâlâ bu sokaklarda. Bir gün kendi tezgâhımızı yapacağız. — Baban" },
  { gun: 2,  metin: "Hasan'ın burçlarına iyi bak, yıllardır müşterimiz." },
  { gun: 3,  metin: "Ben de bu dükkâna çırak olarak girdim." },
  { gun: 4,  metin: "Uçta tasarruf eden, parçada kaybeder." },
  { gun: 6,  metin: "Mehmet'in elinde sabır var. Ona kıymet ver, giden usta geri gelmez." },
  { gun: 9,  metin: "Çek senettir ama ekmek değildir. Kasada nakit bulundur." },
  { gun: 12, metin: "Tezgâhı sev, sana küsmez. Bakımını aksatma." },
  { gun: 8,  metin: "Pazarlık ekmeğin üstündeki tereyağıdır: teklifteki fiyatla da kâr ederiz. Teklife dokunup 'Pazarlık yap' dersen %10-20 fazlasını koparabilirsin; tutmazsa eski fiyat geçer, ama ağzını sıkı tut, müşteriyi kırma. Yarın yine kapıdan girecek. — Baban" },
  { gun: 21, metin: "Yorgun elle program yazılmaz. Dinlenmek de işin parçası." },
  { gun: 27, metin: "Bir gün buradan büyük bir fabrika çıkar derdim. Sen yaparsın." }
];

// =====================================================================
// BÜYÜK KALIP PROJELERİ ve DÜZENLİ MÜŞTERİLER
// =====================================================================
const PROJE_ILK_GUN = 25;            // bu günden önce proje teklifi gelmez
const PROJE_MIN_MAKINE = 2;          // en az bu kadar kurulu makine
const PROJE_GUNLUK_OLASILIK = 0.04;  // teklif yokken günlük gelme ihtimali (~ayda 1)
const PROJE_ARA_GUN = 30;            // bir proje bittikten (ya da reddedilince) en az bu kadar gün sonra yenisi
const PROJE_TEKLIF_OMRU = 7;         // teklif kaç gün beklenir
const PROJE_SURELER = [90, 105, 120];
const PROJE_YUK = [0.45, 0.65];      // teslimde atölye makinelerinin ortalama bu kadarı projeye gider
const PROJE_ASINMA = 3;              // uzun kalıp parçası ucu normal parçanın bu kadar katı yıpratır (uç değişir ama parça kaybettirmez)
const PROJE_VERIM = 0.8;             // makinenin fiilen çalışma oranı (uç, arıza, program)
const PROJE_FIYAT_PRIM = 0.88;       // toplu iş iskontosu: saat başına normal işten biraz düşük, ama makine hep dolu + avans + itibar
const PROJE_SAAT_FIYAT = 257;        // makine-saati başına temel fiyat (Kalıp plakası: 360 / 1.4)
const PROJE_AVANS = 0.30;
const PROJE_ARA_ODEME = [{ esik: 0.25, oran: 0.15 }, { esik: 0.50, oran: 0.15 }, { esik: 0.75, oran: 0.15 }];   // kalan: sonunda
const PROJE_CEZA_GUNLUK = 0.003;     // gecikme: fiyatın günlük bu kadarı (son ödemeden kesilir)
const PROJE_CEZA_TAVAN = 0.25;       // toplam ceza fiyatın en çok bu kadarı
const PROJE_PAZARLIK_PARA = [0.08, 0.15];
const PROJE_PAZARLIK_SURE = [0.15, 0.25];
const PROJE_KISMEN_KABUL = 0.85;     // müşteri yarısına razı olma ihtimali
const PROJE_FASON_MALIYET = 0.6;     // fasoncuya verilen partinin fiyatının oranı
const PROJE_FASON_HATA = 0.12;       // fasoncu bir parçayı bozma ihtimali
const KOPRU_PROJE_CARPAN = 1.25;   // köprülü tezgâh isteyen dev projelerin ek fiyat çarpanı
const PROJE_TURLERI = [
  { parca: 'Enjeksiyon kalıbı', malzeme: 'celik',     cycle: [26, 36], matSaat: 75, prog: 4,
    musteriler: ['Marmara Plastik Sanayi', 'Anadolu Beyaz Eşya', 'Trakya Ambalaj'] },
  { parca: 'Pres kalıbı',       malzeme: 'celik',     cycle: [28, 38], matSaat: 75, prog: 4,
    musteriler: ['Ege Otomotiv Yan Sanayi', 'Anadolu Beyaz Eşya', 'Gebze Sac İşleme'] },
  { parca: 'Döküm kalıbı',      malzeme: 'dokum',     cycle: [22, 30], matSaat: 60, prog: 4,
    musteriler: ['Marmara Döküm Holding', 'Ege Otomotiv Yan Sanayi'] },
  { parca: 'Alüminyum kalıp',   malzeme: 'aluminyum', cycle: [18, 26], matSaat: 45, prog: 3,
    musteriler: ['Marmara Plastik Sanayi', 'Trakya Ambalaj', 'Kocaeli Aydınlatma'] },
  // Dev kalıplar: sadece köprülü tezgâhta işlenir (köprülü tezgâh yoksa teklif edilmez)
  { parca: 'Büyük döküm kalıbı', malzeme: 'dokum',    cycle: [40, 56], matSaat: 70, prog: 5, kopru: true, fiyatCarpan: KOPRU_PROJE_CARPAN,
    musteriler: ['Marmara Döküm Holding', 'Ege Otomotiv Yan Sanayi'] },
  { parca: 'Büyük alüminyum kalıp', malzeme: 'aluminyum', cycle: [34, 48], matSaat: 55, prog: 5, kopru: true, fiyatCarpan: KOPRU_PROJE_CARPAN,
    musteriler: ['Marmara Plastik Sanayi', 'Kocaeli Aydınlatma', 'Trakya Ambalaj'] },
  { parca: 'Dev pres kalıbı',   malzeme: 'celik',     cycle: [52, 70], matSaat: 80, prog: 6, kopru: true, fiyatCarpan: KOPRU_PROJE_CARPAN,
    musteriler: ['Bursa Otomotiv Presleri', 'Anadolu Beyaz Eşya', 'Gebze Sac İşleme'] },
  { parca: 'Karoser kalıp bloğu', malzeme: 'celik',   cycle: [60, 80], matSaat: 85, prog: 6, kopru: true, fiyatCarpan: KOPRU_PROJE_CARPAN,
    musteriler: ['Bursa Otomotiv Presleri', 'Ege Otomotiv Yan Sanayi'] },
  // 3+2 ve 5 eksen projeleri: eksen makinesi kuruluysa çıkar (fiyatCarpan: saat fiyatına ek çarpan)
  { parca: 'Hassas kalıp takımı (3+2)', malzeme: 'celik', cycle: [30, 42], matSaat: 80, prog: 5, eksen: 1, fiyatCarpan: 1.35,
    musteriler: ['Marmara Plastik Sanayi', 'Anadolu Beyaz Eşya', 'Kocaeli Aydınlatma'] },
  { parca: 'Havacılık yapısal kiti (5 eksen)', malzeme: 'paslanmaz', cycle: [34, 46], matSaat: 110, prog: 6, eksen: 2, fiyatCarpan: 1.7,
    musteriler: ['Havacılık Alt Yüklenicisi', 'Anadolu Savunma Sanayi'] },
  { parca: 'Medikal implant serisi (5 eksen)', malzeme: 'paslanmaz', cycle: [28, 38], matSaat: 100, prog: 5, eksen: 2, fiyatCarpan: 1.6,
    musteriler: ['Medikal Ortopedi A.Ş.', 'Ege Cerrahi Aletler'] }
];
// Düzenli müşteri: en az bu kadar teslim aldıysa. Memnuniyet 0-100.
const MUSTERI_DUZENLI_TESLIM = 2;
const MUSTERI_TESLIM_ARTIS = 4;      // her zamanında teslimde memnuniyet artışı (geç teslimde düşer)
const MUSTERI_GEC_DUSUS = 10;
const MUSTERI_KAYIP_ESIK = 15;       // memnuniyet bunun altına inince müşteri başka atölyeye geçer
const MUSTERI_UYARI_ESIK = 40;
const MUSTERI_TOPARLANMA = 1;        // proje yokken günlük
const MUSTERI_GERI_GUN = 75;         // kaybedilen müşteri bu kadar gün sonra geri dönebilir
const PROJE_MEMNUN_DUSUS = 1.5;      // proje atölyenin tamamını tutarsa müşteri başına günlük düşüş (yük oranıyla çarpılır)
const YENI_MUSTERILER = ['Kayseri Makine', 'Sakarya Fabrika', 'Eskişehir Atölye', 'Gaziantep Metal', 'Manisa Sanayi', 'Adana Parça'];
const PROJE_PROGRAM_DUZELTME_SAAT = 8;   // büyük kalıpta program hatası deneme kesiminde yakalanır; parça yerine bu kadar saat kaybedilir
const PROJE_KALITE_CEZA = 0.25;      // şehrin kalite cezası proje parçalarında bu oranda uygulanır

// =====================================================================
// BÜYÜME KARARI: Sanayi Sitesi ya da Dökümhane
// =====================================================================
const BUYUME_PARA = 120000;          // karar ekranı açılma şartı: kasa
const BUYUME_ITIBAR = 60;            // ve itibar (normal tempoda ~6 oyun ayı)
const BUYUME_MIN_GUN = 60;
const BUYUME_IKINCI_PARA = 600000;   // seçilmeyen yolun sonradan açılması
const BUYUME_IKINCI_ITIBAR = 80;
// ---- Yol 1: Sanayi Sitesi ----
const SANAYI_TASINMA_GUN = 3;        // taşınma: üretim bu kadar gün durur
const SANAYI_TASINMA_UCRET = 20000;
const HATA_YUMUSAK_GUN = 90;          // ilk bu kadar gün hatalı parça ihtimali hafif azaltılır (yeni oyuncu)
const SANAYI_NAKIT_AY = 4;            // önerilen nakit: yeni aylık giderin bu kadar katı
const SANAYI_TESVIK = [0.5, 0.35, 0.15];   // yeni yer teşviki: ilk 3 maaş gününde kira indirimi
const SANAYI_ISTEK_GUN = 60;          // taşınma sonrası bu kadar gün sönen iş desteği
const SANAYI_KIRA_CARPAN = 3.2;      // mevcut kiranın katı
const SANAYI_MAX_YER = 8;
// Kapasite kademeleri: kira çarpanı SANAYI_KIRA_CARPAN'ın üstüne biner. Kademe 0 = ilk taşınma.
const SANAYI_KADEMELER = [
  { ad: 'Ana salon',    yer: 8,  ucret: 0,      kira: 1 },
  { ad: 'Yan bölme',    yer: 12, ucret: 60000,  kira: 1.3,  buton: 'Yan bölmeyi kirala' },
  { ad: 'Arka hol',     yer: 24, ucret: 220000, kira: 1.8,  buton: 'Arka holü aç' }
];
// Makine yerlerinin bölümlere dağılımı (liste görünümü): [başlangıç yer no, ad]
// Kapasite büyüdükçe talep de büyür: aynı anda tutulabilecek iş sayısı ve günlük teklif sayısı (kademeye göre)
const SANAYI_AKTIF_LIMIT = [6, 12, 22], SANAYI_TEKLIF_EK = [0, 3, 8];
const SANAYI_ADET_CARPAN = [1, 1.25, 1.5];   // büyük tesis daha büyük siparişler çeker
const SANAYI_BOLUM_BASLIK = [[0, 'Ana salon'], [8, 'Yan bölme'], [12, 'Arka hol']];
// Hassas işleme bölümü: iklimlendirmeli ayrı alan (3+2 ve 5 eksen için şart). Yan bölme kiralanmış olmalı.
const SANAYI_HASSAS_UCRET = 90000, SANAYI_HASSAS_KW = 18, SANAYI_HASSAS_KIRA = 1.12, SANAYI_HASSAS_KADEME = 1;
// 5 eksen operatörü: normal operatörden pahalı, nadir
const UZMAN_GOREV = '5 Eksen Operatörü';
const TORNA_GOREV = 'Torna Operatörü';   // yalnız torna tezgâhında çalışır; frezede çalışamaz (frezeciler de tornada çalışamaz)
const TORNA_ADAY_OLASILIK = 0.3, TORNA_MAAS_CARPAN = 1.1;   // sanayi sitesinde, torna tezgâhı varken aday çıkma payı
// 5 eksen kursu: kendi operatörünü yetiştir (hassas işleme bölümü kurulu olmalı)
const UZMAN_KURS_GUN = 10, UZMAN_KURS_UCRET = 15000, UZMAN_KURS_MIN_SEVIYE = 2;
const UZMAN_MAAS_CARPAN = 1.75, UZMAN_ADAY_OLASILIK = 0.14, UZMAN_HIZ = 1.08;
// Hassas işler (3+2 ve 5 eksen) sipariş ağırlığı: şehre göre (Ankara havacılık, İstanbul/Bursa medikal-otomotiv)
const HASSAS_SEHIR_AGIRLIK = { ankara: 4, istanbul: 2.5, bursa: 2.5, konya: 1.6 };

// ---------------------------------------------------------------------
// İLERİDE EKLENECEK BÖLÜMLER VE DEPARTMANLAR (şimdilik sadece kayıt; hazir:false = oyunda görünmez)
// Yeni bölüm eklemek = buraya kayıt + S.sanayi.bolumler[id] = true yapan bir kurma fonksiyonu.
// ---------------------------------------------------------------------
const TESIS_BOLUMLERI = {
  hassas:   { ad: 'Hassas işleme bölümü', hazir: true,  ucret: SANAYI_HASSAS_UCRET, kw: SANAYI_HASSAS_KW, kira: SANAYI_HASSAS_KIRA, minKademe: SANAYI_HASSAS_KADEME },
  tesviye:  { ad: 'Kalıp tesviye hattı',  hazir: false },
  montaj:   { ad: 'Montaj hattı',         hazir: true, ucret: 180000, kw: 12, kira: 1.08, minKademe: 1 },
  seri:     { ad: 'Seri üretim hattı',    hazir: false }
};
// ---- Ofis bölümü ve departmanlar (büyüme kararından sonra) ----
const OFIS_KURULUM_UCRET = 90000;      // ofis bölümünü kurma yatırımı
const OFIS_KIRA_EK = 2500;             // ofis alanı: aylık ek kira
const OFIS_XP_GUN = 8;                 // uzmanın günlük tecrübesi (SEVIYE_XP ile seviye atlar)
const OFIS_ADAY_SEVIYE = [1, 1, 2, 2, 3];
const OFIS_ADAY_YENILE_GUN = 10;
const OFIS_KARAKTERLER = {
  hirsli:   { ad: 'Hırslı',   etki: 1.12, maas: 1.12, aciklama: 'Etkisi %12 güçlü, maaşını da ona göre ister.' },
  dengeli:  { ad: 'Dengeli',  etki: 1,    maas: 1,    aciklama: 'Standart etki, standart maaş.' },
  mutevazi: { ad: 'Mütevazı', etki: 0.92, maas: 0.88, aciklama: 'Etkisi biraz zayıf ama maaşı %12 ucuz.' }
};
const OFIS_DEPARTMANLARI = {
  satinalma: { ad: 'Satın alma', hazir: true, ucret: 35000, maasCarpan: 1.0,  rol: 'Satın alma uzmanı', ozet: 'Uç ve malzeme fiyatları %5-15 ucuzlar. Tedarikçi seçimi ve otomatik uç stoğu.' },
  satis:     { ad: 'Satış',      hazir: true, ucret: 45000, maasCarpan: 1.3, rol: 'Satış uzmanı',      ozet: 'Daha çok ve büyük teklif, daha iyi pazarlık, yeni sektör müşteri ağları.' },
  muhasebe:  { ad: 'Muhasebe',   hazir: true, ucret: 40000, maasCarpan: 1.1,  rol: 'Muhasebeci',        ozet: 'Aylık giderde tasarruf, ucuz kredi, ucuz çek bozdurma, nakit akış ve ay sonu raporu.' },
  arge:      { ad: 'AR-GE',          hazir: true, ucret: 25000, maasCarpan: 1.1, rol: 'AR-GE uzmanı',  ozet: 'Araştırma ağacı: hız, uç ömrü, ölçüm, otomasyon, döküm. En çok 3 uzman; çok ve kıdemli uzman araştırmayı hızlandırır.' },
  tasarim:   { ad: 'Proje tasarım',  hazir: true, ucret: 18000, maasCarpan: 1.0,  rol: 'Tasarım mühendisi', ozet: 'Kalıp projelerinde tasarım aşaması kısalır, revizyon ihtimali düşer; fikir getiren müşterilerin kârlı tasarım + üretim işleri açılır.' },
  disticaret:{ ad: 'Dış ticaret',    hazir: true, ucret: 28000, maasCarpan: 1.1,  rol: 'Dış ticaret uzmanı', ozet: 'Euro ile ödenen ihracat siparişleri. Nakliye, gümrük ve kur riski var; seviye arttıkça yeni ülkeler açılır.' },
  ik:        { ad: 'İnsan kaynakları', hazir: true, ucret: 15000, maasCarpan: 0.9, rol: 'İK uzmanı',      ozet: 'Daha çok ve kaliteli aday, moral ve sadakat yavaşça artar, istifa azalır, zam pazarlığında yardımcı olur.' }
};
// Departman etkileri (indeks = uzman seviyesi 0-5; karakter etkisiyle çarpılır)
const OFIS_ETKI = {
  satinalma: { indirim: [0, 0.05, 0.07, 0.09, 0.12, 0.15], min: 0.05, max: 0.15 },
  satis:     { teklifEk: [0, 1, 1, 1, 2, 2], adetEk: [0, 0.04, 0.06, 0.09, 0.12, 0.15], pazarlik: [0, 0.03, 0.05, 0.08, 0.10, 0.12], proje: [1, 1.15, 1.3, 1.5, 1.7, 2] },
  muhasebe:  { tasarruf: [0, 0.03, 0.036, 0.042, 0.05, 0.06], min: 0.03, max: 0.06, faiz: [0, 0.05, 0.08, 0.12, 0.16, 0.20], cek: [0, 0.10, 0.15, 0.20, 0.25, 0.30] }
};
// ---- Ofis 2. parça: AR-GE, Proje tasarım, Dış ticaret, İnsan kaynakları ----
const ARGE_MAX_UZMAN = 3;
const ARGE_DALLAR = [['isleme', 'İşleme'], ['otomasyon', 'Otomasyon'], ['kalite', 'Kalite'], ['dokum', 'Döküm'], ['kendi', 'Kendi ürün']];
// ucret: başlangıçta ödenir, sure: uzman-günü (uzman seviye 3 = günde 1,2 uzman-günü), on: ön koşul
const ARGE_ARASTIRMALAR = {
  yhi:        { dal: 'isleme',    ad: 'Yüksek hızlı işleme',     ucret: 45000,  sure: 30, on: [],            etki: 'Tüm tezgâhlar %10 hızlı çalışır.' },
  kaplama:    { dal: 'isleme',    ad: 'Kaplamalı uçlar',          ucret: 40000,  sure: 25, on: [],            etki: 'Uç ömrü %30 uzar.' },
  titresim:   { dal: 'isleme',    ad: 'Titreşim azaltma',         ucret: 55000,  sure: 35, on: ['kaplama'],   etki: 'Yüzey kalitesi artar: hata %15, kalite cezası %30 azalır.' },
  robot:      { dal: 'otomasyon', ad: 'Robot kol yükleme',        ucret: 80000,  sure: 45, on: ['yhi'],       etki: 'Parça yükleme otomatikleşir: %6 hız, hata %3 azalır.' },
  isikkapali: { dal: 'otomasyon', ad: 'Işıkları kapalı üretim',   ucret: 150000, sure: 70, on: ['robot'],     etki: 'Gece vardiyası vardiya sorumlusu olmadan da çalışır.' },
  cmm:        { dal: 'kalite',    ad: 'Ölçüm yöntemleri (CMM)',        ucret: 60000,  sure: 35, on: [],            etki: 'Hurda oranı %12 azalır.' },
  kaliteyon:  { dal: 'kalite',    ad: 'Kalite yönetim yazılımı', ucret: 40000, sure: 30, on: ['cmm'],  etki: 'Belge hazırlığı kolaylaşır: kalite el kitabı %30 kısa sürer, hazırlık +5 puan.' },
  izlenebilir:{ dal: 'kalite',    ad: 'Barkodlu izlenebilirlik', ucret: 35000, sure: 25, on: [],       etki: 'Parça izlenebilirlik sistemi %60 ucuz kurulur.' },
  dokumsim:   { dal: 'dokum',     ad: 'Döküm simülasyon yazılımı',ucret: 70000,  sure: 40, on: [], dokum: true, etki: 'Döküm hatası %20 azalır.' },
  alasim:     { dal: 'dokum',     ad: 'Yeni alaşımlar',           ucret: 90000,  sure: 50, on: ['dokumsim'], dokum: true, etki: 'Döküm satış fiyatı %8 yükselir.' },
  at1000:     { dal: 'kendi',     ad: 'AT-1000 (büyük 3 eksen)',  ucret: 350000, sure: 50, on: ['anadolu'], at: true, etki: 'Yeni model: Anadolu Tezgâh AT-1000 üretilebilir.' },
  at32:       { dal: 'kendi',     ad: 'AT-3+2',                   ucret: 450000, sure: 60, on: ['at1000'], at: true, etki: 'Yeni model: Anadolu Tezgâh AT-3+2 üretilebilir.' },
  at5x:       { dal: 'kendi',     ad: 'AT-5X (yerli 5 eksen)',    ucret: 800000, sure: 90, on: ['at32', 'titresim'], at: true, etki: 'Yeni model: Anadolu Tezgâh AT-5X üretilebilir.' },
  anadolu:    { dal: 'kendi',     ad: 'Kendi tezgâhını tasarla',  ucret: 120000, sure: 120, on: ['robot', 'kaliteyon'], etki: 'Anadolu Tezgâh hedefi: marka satışa çıkınca ihaleye girebilirsin, sonra kendi tezgâhını geliştirirsin.' }
};
const ARGE_UZMAN_HIZ = [0, 0.8, 1.0, 1.2, 1.4, 1.6];   // uzmanın günlük araştırma gücü (seviyeye göre)
const PROJE_TASARIM_GUN = 5, PROJE_REVIZYON_OLASILIK = 0.30, PROJE_REVIZYON_GUN = 3;   // kalıp projesi tasarım aşaması
const TASARIMLI_IS = { fiyat: 1.5, prog: 6, sure: 3, olasilik: [0, 0.12, 0.16, 0.20, 0.24, 0.28], revizyon: 0.30 };   // müşterinin sadece fikir getirdiği işler
const TASARIM_KAR_ORANI = 0.6;      // tasarımlı işin fiyat primindeki net kâr payı (raporda)
// Dış ticaret
const KUR_BAZ = 36, KUR_MIN = 28, KUR_MAX = 48;         // TL / EUR
const IHRACAT_CEZA_GUNLUK = 0.2, IHRACAT_CEZA_MIN = 0.3, IHRACAT_ITIBAR = 8;   // gecikmede yüksek ceza
const IHRACAT_KAR_ORANI = 0.15;
const DIS_ULKELER = {
  almanya: { ad: 'Almanya', minSeviye: 1, nakliye: 5, vade: 20, fiyat: 1.28, musteriler: ['Müller Maschinenbau', 'Schwarz Technik GmbH'] },
  italya:  { ad: 'İtalya',  minSeviye: 2, nakliye: 6, vade: 20, fiyat: 1.25, musteriler: ['Rossi Meccanica', 'Bianchi Srl'] },
  fransa:  { ad: 'Fransa',  minSeviye: 3, belge: 'iso9001', nakliye: 7, vade: 45, fiyat: 1.34, musteriler: ['Dupont Industrie', 'Atelier Moreau'] },
  hollanda:{ ad: 'Hollanda',minSeviye: 4, belge: 'iso9001', nakliye: 6, vade: 45, fiyat: 1.38, musteriler: ['Van Dijk Techniek'] },
  isvec:   { ad: 'İsveç',   minSeviye: 5, belge: 'iso9001', nakliye: 8, vade: 60, fiyat: 1.45, musteriler: ['Lindqvist Verkstad'] }
};
// Müşteri ödeme riski (karşılıksız çek): riskli müşteri ve normal müşteri; muhasebe azaltır
const CEK_RISK = { riskli: 0.10, normal: 0.008, riskliPay: 0.14 };
// Departman etkileri (devam)
Object.assign(OFIS_ETKI, {
  tasarim:    { hiz: [0, 0.15, 0.25, 0.35, 0.45, 0.55], rev: [0, 0.08, 0.14, 0.20, 0.26, 0.32] },
  disticaret: { ihracat: [0, 0.14, 0.20, 0.26, 0.32, 0.38], nakliye: [0, 0, 1, 1, 2, 2] },
  ik:         { aday: [0, 0, 1, 1, 2, 2], seviye: [0, 0.10, 0.15, 0.20, 0.28, 0.35], moral: [0, 0.06, 0.09, 0.12, 0.16, 0.20], sadakat: [0, 0.05, 0.08, 0.11, 0.15, 0.20], istifa: [0, 0.15, 0.25, 0.35, 0.45, 0.55], maas: [0, 0.02, 0.03, 0.04, 0.05, 0.06], zam: [0, 0.35, 0.45, 0.55, 0.65, 0.75] }
});
Object.assign(OFIS_ETKI.muhasebe, { cekRisk: [0, 0.2, 0.3, 0.4, 0.5, 0.6] });
// Dış hizmet: küçük işletmeler için departmansız seçenek
const DIS_HIZMET = {
  musavir:  { ad: 'Mali müşavir', ucret: 2500, seviye: 3, carpan: 0.5 },     // muhasebe etkisinin yarısı
  temsilci: { ad: 'Serbest satış temsilcisi', komisyon: 0.05, pay: 0.35, teklifEk: 1, adetEk: 0.04, pazarlik: 0.03 }
};
// Toplu alım ve depo
const TOPLU_ALIM_EK = 0.10;
const TOPLU_PARTILER = [10000, 25000, 60000];
const DEPO_SEVIYELERI = [{ kap: 0, ucret: 0, kira: 0 }, { kap: 30000, ucret: 15000, kira: 800 }, { kap: 80000, ucret: 35000, kira: 1800 }, { kap: 200000, ucret: 80000, kira: 3500 }];
// Dağınıklık: 12+ makineli işletmede ilgili departman yoksa ceza (makine 11'in üstüne 9 eklenince tam etki)
const DAGINIK = { baslangic: 11, tam: 9, teklif: 0.15, israf: 0.08, gecikme: 0.20, gecikmeSaat: 4, disHizmetKalan: 0.5 };
const SATIS_OLCEK = { min: 0.5, makine: 8, max: 2.5 };   // Satışın ek teklif sayısı işletme büyüklüğüyle ölçeklenir
// Tedarikçiler: fiyat çarpanı, geç getirme ihtimali (iş programlanınca), bekleme saati, uç siparişi teslim günü
const TEDARIKCILER = {
  ucuz:      { ad: 'Ucuz ama geç',      fiyat: 0.92, gecikme: 0.35, saat: [6, 10], teslim: 3, aciklama: 'Fiyat %8 ucuz. Üçte biri geç gelir, işi saatlerce bekletir.' },
  dengeli:   { ad: 'Dengeli',           fiyat: 1,    gecikme: 0.10, saat: [3, 6],  teslim: 2, aciklama: 'Normal fiyat, nadiren geç gelir.' },
  guvenilir: { ad: 'Pahalı ama güvenilir', fiyat: 1.06, gecikme: 0,  saat: [0, 0],  teslim: 1, aciklama: 'Fiyat %6 yüksek. Hiç gecikmez, ertesi gün teslim.' }
};
const OTO_STOK_VARSAYILAN = { acik: false, ucuz: { alt: 2, adet: 5 }, pahali: { alt: 0, adet: 2 } };
// Sektör müşteri ağları: Satış uzmanı seviyesi yetince açılır; açılınca tekliflerin bir kısmı bu sektörden gelir
const SEKTOR_AG_PAYI = 0.18;           // açık ağ başına, teklifin o sektörden gelme payı (toplam en çok %60)
const SATIS_KAR_ORANI = 0.25;          // satışın getirdiği ek ciroda tahmini net kâr payı (raporda)
const SEKTOR_AGLARI = {
  otomotiv: { ad: 'Otomotiv', ucret: 30000, gun: 10, minSeviye: 2, sertifika: false,
    musteriler: ['Yan Sanayici Oto', 'Tier-2 Tedarik A.Ş.', 'Turgut Otomotiv'],
    parcalar: [
      { ad: 'Süspansiyon kolu', kategori: 'otomotiv', malzeme: 'celik',     cycle: 0.55, fiyat: 150, mat: 42, prog: 1.5, adet: [60, 160] },
      { ad: 'Şanzıman kapağı',  kategori: 'otomotiv', malzeme: 'aluminyum', cycle: 0.45, fiyat: 128, mat: 36, prog: 1.5, adet: [60, 140] }
    ] },
  beyazesya: { ad: 'Beyaz eşya', ucret: 25000, gun: 8, minSeviye: 1, sertifika: false,
    musteriler: ['Arçoba Beyaz Eşya', 'Vestal Yan Sanayi'],
    parcalar: [
      { ad: 'Kompresör bloğu', kategori: 'beyazesya', malzeme: 'dokum',     cycle: 0.4,  fiyat: 92,  mat: 26, prog: 1,   adet: [100, 260] },
      { ad: 'Pompa gövdesi',   kategori: 'beyazesya', malzeme: 'aluminyum', cycle: 0.3,  fiyat: 78,  mat: 22, prog: 1,   adet: [100, 240] }
    ] },
  savunma: { ad: 'Savunma', ucret: 60000, gun: 15, minSeviye: 3, sertifika: true,
    musteriler: ['Savunma Sanayi Alt Yüklenici', 'Aselsun Tedarik'],
    parcalar: [
      { ad: 'Güdüm kanatçığı',  kategori: 'savunma', malzeme: 'aluminyum', cycle: 1.0, fiyat: 340, mat: 90,  prog: 3, adet: [10, 36] },
      { ad: 'Zırh bağlantı plakası', kategori: 'savunma', malzeme: 'paslanmaz', cycle: 1.4, fiyat: 470, mat: 130, prog: 3, adet: [6, 22] }
    ] },
  medikal: { ad: 'Medikal', ucret: 55000, gun: 15, minSeviye: 3, sertifika: true,
    musteriler: ['Ortopedi Medikal', 'Cerrahi Aletler Ltd.'],
    parcalar: [
      { ad: 'Cerrahi tutucu',   kategori: 'medikal', malzeme: 'paslanmaz', cycle: 1.1, fiyat: 360, mat: 95,  prog: 3, adet: [8, 28] },
      { ad: 'Ortopedi implant gövdesi', kategori: 'medikal', malzeme: 'paslanmaz', cycle: 1.5, fiyat: 520, mat: 150, prog: 3.5, adet: [5, 18] }
    ] }
};
// Ek trafo (kVA -> kW: cos φ 0,8). Başvuru -> dağıtım şirketi onayı -> kurulum; kapasiteler toplanır
const EK_TRAFO = [{ kva: 250, kw: 200, ucret: 90000 }, { kva: 400, kw: 320, ucret: 140000 }, { kva: 630, kw: 504, ucret: 210000 }, { kva: 1000, kw: 800, ucret: 320000 }];
const EK_TRAFO_MAX = 6, EK_TRAFO_BASVURU_ORAN = 0.1, EK_TRAFO_ONAY_GUN = [5, 10], EK_TRAFO_KURULUM_GUN = [3, 5];
const KOMPRESOR_KW = 45, VINC_KW = 30;                          // kurulu kompresör odası / tavan vinci elektrik yükü
const KOMP_PANO_UCRET = 60000, KOMP_INDIRIM = 0.065, REAKTIF_CEZA_KW = 22;   // kompanzasyon: dökümhane faturası -%6,5; yoksa aylık kW başına reaktif ceza
const REAKTIF_ESIK_KW = 100;
const JEN_UCRET = 150000, JEN_YAKIT_KW = 1.1;                    // jeneratör: kesintide kW başına saatlik yakıt (TL)
const KESINTI_SAAT_OLASILIK = 0.0016, KESINTI_SURE = [2, 6];     // sanayi tesisinde elektrik kesintisi (saat)
const GUNES_UCRET = 400000;                                      // çatı güneş paneli (şimdilik kilitli)
const SANAYI_TRAFO = [{ kw: 60, ucret: 0 }, { kw: 120, ucret: 30000 }, { kw: 220, ucret: 70000 }, { kw: 320, ucret: 110000 }, { kw: 440, ucret: 160000 }, { kw: 600, ucret: 230000 }];   // elektrik kapasitesi (kW) ve yükseltme ücreti
const SANAYI_KOMPRESOR_UCRET = 18000, SANAYI_KOMPRESOR_ESIK = 4;   // kompresör odası: 4'ten fazla makine için hava hattı
const SANAYI_VINC_UCRET = 35000;     // tavan vinci: köprülü tezgâh için şart
const SANAYI_PROJE_PRIM = 1.12;      // sanayi sitesinde kalıp projeleri daha kazançlı
const DEV_PROJE_ORAN = 0.45;         // köprülü tezgâh varsa dev kalıp projesi çıkma payı
const KALIPCI_MAAS_CARPAN = 1.45, KALIPCI_HIZ = 1.12, KALIPCI_HATA = -0.03;   // kalıpçı: kalıp işlerinde hızlı ve temiz
const KALIPCI_ADAY_OLASILIK = 0.45;

// ---- Yol 2: Dökümhane ----
const DOKUM_KURULUS_UCRET = 25000;   // yan bina, kum havuzu, zemin hazırlığı
const DOKUM_KIRA_CARPAN = 1.4;       // dökümhane binası kirayı bu kadar artırır
const DOKUM_EKIPMAN = {              // hepsi olmadan döküm başlamaz; seviye 2 = kaliteli ekipman
  ocak:    { ad: 'İndüksiyon ocağı', ucret: 45000, kw: 36, aciklama: 'Metali eritir. Kaliteli ocak gaz boşluğunu azaltır, daha az elektrik çeker.' },
  kum:     { ad: 'Kum kalıp hattı',  ucret: 24000, kw: 5,  aciklama: 'Kum kalıpları hazırlar. Kaliteli hat çatlak ve eksik dolumu azaltır.' },
  maca:    { ad: 'Maça tezgâhı',     ucret: 12000, kw: 1,  aciklama: 'İçi boş parçaların maçasını yapar.' },
  kumlama: { ad: 'Kumlama',          ucret: 9000,  kw: 2,  aciklama: 'Dökümü temizler. Kaliteli kumlama yüzeyi düzgün yapar.' }
};
// Dökümhane büyütme (isteğe bağlı, döküm için şart değil): ikinci ocak = ikinci hat, otomatik kalıp = hız + az fire
const DOKUM_BUYUK_EKIPMAN = {
  ocak2:    { ad: 'İkinci indüksiyon ocağı', ucret: 110000, kw: 38, once: 'ocak', max: 1, aciklama: 'İkinci döküm hattı: iki iş aynı anda dökülür, daha büyük siparişler gelir. Ek dökümcü (2 kişi daha) ister.' },
  otokalip: { ad: 'Otomatik kalıplama hattı', ucret: 160000, kw: 20, once: 'kum',  max: 1, aciklama: 'Kalıplar makineyle hazırlanır: hat %40 hızlanır, hatalı döküm azalır.' }
};
const DOKUM_OTOKALIP_HIZ = 1.25, DOKUM_OTOKALIP_HATA = 0.05;
const DOKUM_HAT2_DOKUMCU = 2;          // ikinci ocakla dökümcü kadrosu bu kadar artar
const DOKUM_KAZA_HAT2 = 1.4;           // iki hat çalışırken kaza riski çarpanı
const DOKUM_BUYUK_ADET = 1.3;          // ikinci ocakla gelen siparişlerin adet çarpanı (daha büyük döküm siparişleri)
const DOKUM_BUYUK_PRIM = 1.0;         // büyük siparişte birim fiyat çarpanı
const DOKUM_TEKLIF_SAYISI_BUYUK = [4, 6];
const DOKUM_SIRA_BUYUK = 6;            // döküm sırası kapasitesi (ikinci ocakla)
const DOKUM_YUKSELT_ORAN = 0.9;      // seviye 2 ücreti = ucret x bu
const DOKUM_YUKSELT_HATA = 0.02;     // her seviye-2 ekipman hatayı bu kadar azaltır
const DOKUM_OCAK_VERIM2 = 0.85;      // seviye-2 ocağın elektrik çarpanı
const DOKUM_ROLLER = {
  usta:    { ad: 'Döküm ustası', maas: 9000, zorunlu: true, max: 1 },
  dokumcu: { ad: 'Dökümcü',      maas: 6500, zorunlu: true, max: 2 },
  modelci: { ad: 'Modelci',      maas: 7500, zorunlu: false, max: 1 },
  macaci:  { ad: 'Maçacı',       maas: 7000, zorunlu: false, max: 1 }
};
const DOKUM_SEVIYE_XP = [0, 0, 600, 1800, 4000, 8000];   // operatörden yavaş: döküm hatasını öğrenmek zor
const DOKUM_HATA_TABAN = 0.32;       // ilk günlerdeki hatalı döküm oranı
const DOKUM_HATA_USTA = 0.04;        // döküm ustası seviyesi başına azalma
const DOKUM_HATA_DOKUMCU = 0.012;    // dökümcü seviyesi başına
const DOKUM_HATA_MODELCI = 0.05;     // modelci eksik dolumu azaltır
const DOKUM_HATA_MACACI = 0.04;      // maçacı gaz boşluğu / çatlağı azaltır
const DOKUM_HATA_MIN = 0.04;
const DOKUM_HATA_DAGILIM = { bosluk: 0.45, catlak: 0.25, eksik: 0.30 };
const DOKUM_HURDA_GERI = 0.4;        // hurda parça yeniden eritilir: malzeme bedelinin bu kadarı geri döner
const DOKUM_TEMEL_HIZ = 1.6;           // saatte döküm (parça), ekip ve malzemeyle çarpılır
const DOKUM_MALZEME = {
  dokme:     { ad: 'Dökme demir', ham: 'dokum',     hiz: 1.0, mat: 14, fiyat: [118, 150], adet: [40, 120], gun: [7, 14] },
  aluminyum: { ad: 'Alüminyum',   ham: 'aluminyum', hiz: 0.95, mat: 20, fiyat: [150, 190], adet: [40, 110], gun: [7, 14] },
  pirinc:    { ad: 'Pirinç',      ham: 'pirinc',    hiz: 0.8, mat: 38, fiyat: [250, 320], adet: [25, 80], gun: [8, 15] }
};
const DOKUM_PAKET_PRIM = 1.35;       // döküm + işleme paketi: iki ayrı işin toplamının bu katı
const DOKUM_FIYAT_CARPAN = 1.3;      // döküm parça birim fiyatı (elektrik ve ham madde payı yüksek, marj CNC'ye yaklaşsın)
// Dökümhane yolunda atölye büyümesi (Sanayi Sitesi'ne geçmeden): yer, aktif iş limiti, teklif ve adet çarpanı, kira
const DOKUM_KAMPUS = [
  { ad: 'Dükkân + dökümhane', yer: 6,  ucret: 0,      kira: 1,    aktif: 6,  teklifEk: 0, adet: 1 },
  { ad: 'Yan hangar',          yer: 12, ucret: 140000, kira: 1.35, aktif: 12, teklifEk: 3, adet: 1.25, buton: 'Yan hangarı kirala' },
  { ad: 'Dökümhane kampüsü',   yer: 20, ucret: 380000, kira: 1.8,  aktif: 20, teklifEk: 7, adet: 1.5,  buton: 'Kampüse genişle' }
];
const DOKUM_TEKLIF_OMRU = 4;
const DOKUM_TEKLIF_SAYISI = [3, 5];
const DOKUM_KIS_ADET = 30;           // kendi ham parça işi: parti büyüklüğü
const DOKUM_HAM_MAT_PAYI = 0.2;      // kendi dökümünle işlerken CNC siparişinin malzeme bedelinin kalan payı
const DOKUM_ELEKTRIK = 4.3;          // TL/kWh
const DOKUM_ELEKTRIK_KADEME = [{ kwh: 12000, carpan: 1.0 }, { kwh: 24000, carpan: 1.25 }, { kwh: Infinity, carpan: 1.5 }];   // aylık tüketime göre
const DOKUM_YARDIMCI_KW = 3;         // ocak dışı sabit tüketim (aydınlatma, fan)
const DOKUM_GUVENLIK = [
  { ad: 'Yok', ucret: 0, risk: 1 },
  { ad: 'Temel (kask, tulum, gözlük)', ucret: 6000, risk: 0.55 },
  { ad: 'Tam (havalandırma + yangın sistemi)', ucret: 18000, risk: 0.2 }
];
const DOKUM_KAZA_SAAT = 0.0035;      // güvenlik yokken dökümhane çalıştığı saat başına kaza ihtimali
const DOKUM_KAZA_RAPOR = [4, 8];
const DOKUM_KAZA_TAZMINAT = 5000;
const DOKUM_YANGIN_OLASILIK = 0.0004; // güvenlik yokken saatlik: ocak yanar
const DOKUM_YANGIN_ONARIM = 14000, DOKUM_YANGIN_GUN = 4;
const DOKUM_ADAY_YENILE_GUN = 20;

// =====================================================================
// KALİTE: belgeler, şartlar, denetim (js/kalite.js)
// =====================================================================
// agirlik: şartın hazırlık puanındaki payı (toplam 100). hurda: izin verilen hurda oranı.
const BELGELER = {
  iso9001: { ad: 'ISO 9001', kisa: 'ISO', kategoriler: ['genel', 'hidrolik', 'tarim'], fiyat: 1.10, basvuru: 12000, kitap: [8000, 10], hurda: 0.08, on: [],
    ozet: 'Genel, hidrolik ve tarım işlerinde fiyat %10 yüksek. Büyük müşteriler ister.',
    agirlik: { kitap: 20, olcum: 15, izle: 15, egitim: 15, guv: 10, duzen: 10, hurda: 15 } },
  iatf: { ad: 'IATF 16949', kisa: 'IATF', kategoriler: ['otomotiv'], fiyat: 1.12, basvuru: 20000, kitap: [12000, 14], hurda: 0.05, on: ['iso9001'],
    ozet: 'Otomotiv işlerinde fiyat %12 yüksek; büyük otomotiv müşterileri ister.',
    agirlik: { kitap: 20, olcum: 15, izle: 15, egitim: 15, guv: 10, duzen: 10, hurda: 15 } },
  as9100: { ad: 'AS9100', kisa: 'AS', kategoriler: ['medikal', 'hassas'], fiyat: 1.18, basvuru: 30000, kitap: [18000, 18], hurda: 0.04, on: ['iso9001'],
    ozet: 'Havacılık ve medikal işlerini açar; bu işlerde fiyat %18 yüksek.',
    agirlik: { kitap: 20, olcum: 15, izle: 15, egitim: 15, guv: 10, duzen: 10, hurda: 15 } },
  savunma: { ad: 'Savunma Tesis Güvenlik Belgesi', kisa: 'Savunma', kategoriler: ['savunma'], fiyat: 1.18, basvuru: 40000, kitap: [40000, 90], hurda: 0.04, on: ['iso9001'],
    ozet: 'Savunma işlerinin ilk şartı; fiyat %18 yüksek. ISO 9001 şart, el kitabı 90 gün sürer. İşler için ayrıca Savunma Sanayi Tedarikçisi lisansı gerekir.',
    agirlik: { kitap: 12, olcum: 10, izle: 10, egitim: 10, guv: 8, duzen: 5, hurda: 10, arsiv: 15, kamera: 10, sorus: 10 } }
};
const KALITE_SARTLAR = {   // ad, nasıl düzeltilir (kısa), bulgu cümlesi
  kitap:  { ad: 'Kalite el kitabı ve prosedürler', bulgu: 'Kalite el kitabı ve prosedürler eksik' },
  olcum:  { ad: 'Kalibrasyonlu ölçüm aletleri', bulgu: 'Kumpasların kalibrasyon kaydı yok' },
  izle:   { ad: 'Parça izlenebilirliği', bulgu: 'Parça izlenebilirlik kaydı tutulmuyor' },
  egitim: { ad: 'Personel kalite eğitimi', bulgu: 'Personelin kalite eğitimi eksik' },
  guv:    { ad: 'İş güvenliği', bulgu: 'İş güvenliği önlemleri yetersiz ya da yakın zamanda kaza var' },
  duzen:  { ad: 'Atölye düzeni ve temizlik', bulgu: 'Zeminde talaş birikintisi var' },
  hurda:  { ad: 'Hurda / reklamasyon oranı', bulgu: 'Hurda oranı belge için fazla yüksek' },
  arsiv:  { ad: 'Güvenlikli arşiv', bulgu: 'Çizim ve dokümanlar için kilitli arşiv yok' },
  kamera: { ad: 'Kamera ve giriş kontrolü', bulgu: 'Kamera ve giriş kontrol sistemi yok' },
  sorus:  { ad: 'Personel güvenlik soruşturması', bulgu: 'Personelin güvenlik soruşturması tamamlanmamış' }
};
const KALITE_FIYAT = { olcum: 18000, kalibre: 4000, izle: 22000, izleArge: 9000, guv: 12000, egitimKisi: 1500, arsiv: 30000, kamera: 20000, sorusKisi: 2500, temizlik: 0 };
const KALITE_KALIBRASYON_GUN = 180, KALITE_KAZA_GUN = 180, KALITE_SORUS_GUN = 7;
const KALITE_DENETIM_BEKLE = [7, 14], KALITE_DUZELTME_GUN = 30, KALITE_TEKRAR_GUN = 90, KALITE_GOZETIM_GUN = 365;
const KALITE_GECER = 80, KALITE_KUCUK = 60, KALITE_GOZETIM_GECER = 65, KALITE_GOZETIM_ASKI = 45;
const KALITE_MUSTERI_ESIK = 60000, KALITE_MUSTERI_GECER = 65;
const KALITE_DENETIM_HIZ = 0.9;     // denetçi atölyedeyken üretim hızı
const KALITE_KADRO = {
  sorumlu:  { ad: 'Kalite sorumlusu', maas: 14000, on: 0, hazir: 3, denetim: 2, hurda: 0.97, kitap: 0.85, aciklama: 'Belge hazırlığını yürütür; el kitabı daha kısa sürer, hurda azalır. Ofis kurulmadan da alınır.' },
  muhendis: { ad: 'Kalite mühendisi', maas: 26000, on: 4, hazir: 5, denetim: 4, hurda: 0.96, kitap: 0.9, aciklama: 'Hazırlık puanını ve denetim başarısını artırır. En az 4 makine ve kalite sorumlusu gerekir.' },
  teknisyen:{ ad: 'Kalite teknikeri (ölçüm teknisyeni)', maas: 12000, on: 8, hazir: 2, denetim: 2, hurda: 0.95, kitap: 1, aciklama: 'Ölçüm odasında çalışır; hatalı parçanın müşteriye gitmesini engeller (reklamasyon yarıya iner). En az 8 makine gerekir.' }
};
KALITE_KADRO.mudur = { ad: 'Kalite müdürü', maas: 34000, on: 8, hazir: 6, denetim: 5, hurda: 0.94, kitap: 0.85, aciklama: 'Departmanın verimini (kontrol kapasitesi %15) ve denetim puanını artırır; ISO ve savunma denetimlerinde etkilidir. Kalite sorumlusu gerekir.' };
KALITE_KADRO.raporcu = { ad: 'Kalite raporcusu', maas: 13000, on: 6, hazir: 2, denetim: 1, hurda: 1, kitap: 1, aciklama: 'İlk numune ve müşteri raporlarını hazırlar. Ana sanayi, savunma, ihracat ve medikal işler raporsuz teslim alınmaz ya da fiyat kırılır.' };
// Fabrika büyüdükçe kadro ölçeklenir: ek teknikerler her ~25 makinede, 2. raporcu 50 makinede (toplam makine sayısına göre; yalnız kontrol kapasitesi ekler)
['teknisyen2:25:2.', 'teknisyen3:50:3.', 'teknisyen4:75:4.'].forEach(s => { const [k, on, no] = s.split(':'); KALITE_KADRO[k] = { ad: 'Kalite teknikeri (' + no + ')', maas: 12000, on: +on, toplam: true, once: 'teknisyen' + (no === '2.' ? '' : String(+no[0] - 1)), hazir: 0, denetim: 0, hurda: 1, kitap: 1, aciklama: 'Ek kalite teknikeri: fabrika büyüdükçe kontrol kapasitesini artırır (her ~25 makineye bir tane).' }; });
KALITE_KADRO.raporcu2 = { ad: 'Kalite raporcusu (2.)', maas: 13000, on: 50, toplam: true, once: 'raporcu', hazir: 0, denetim: 0, hurda: 1, kitap: 1, aciklama: 'İkinci raporcu: 50 makinenin üstünde rapor yükünü paylaşır, kontrol kapasitesini artırır.' };
const KALITE_DANISMAN = { oran: 2.5, hazir: 10, kitapGun: 5 };   // ücret = belgenin başvuru ücreti × oran


// =====================================================================
// ŞUBELER (js/sube.js)
// =====================================================================
const SUBE = { kasa: 2500000, itibar: 80, acilis: 1200000, max: 3, baslangicItibar: 25, belge: 'iso9001',
  kademeler: [{ yer: 4, ad: 'Kiralık atölye' }, { yer: 8, ad: 'Büyütülmüş atölye', ucret: 900000 }, { yer: null, ad: 'Sanayi tesisi', ucret: 1600000, sanayi: true }],
  mudurMaasCarpan: 1.5, yolUcret: 1500, kapsamGun: [3, 5], kapsamEsik: 65, savunmaGun: [5, 9], primUcret: 10000,
  nakliyeTemel: 1500, nakliyeOran: 0.005, makineGun: [3, 5], makineUcret: 8000, tasimaPersonel: 1, montajGun: 2, montajPrim: 1.12 };
// Haritadaki yer (x, y: 0-300 x 0-130) ve şehrin şube kartı bilgisi
const SUBE_BILGI = {
  ankara:    { x: 128, y: 56, uzman: 'Savunma / havacılık', arti: 'Savunma işleri en kazançlı; Ostim', eksi: 'Savunma işi için ayrı tesis belgesi gerekir' },
  kocaeli:   { x: 80, y: 42, uzman: 'Otomotiv / büyük OSB', arti: 'Otomotiv siparişi bol, günde bir teklif fazla', eksi: 'Kira ve maaş pahalı; otomotiv müşterisi sıkı' },
  eskisehir: { x: 100, y: 60, uzman: 'Havacılık / raylı sistemler', arti: 'Raylı sistem ve havacılık alt yükleniciliği, ucuz kira', eksi: 'Havacılık işi belge ister' },
  izmir:     { x: 38, y: 80, uzman: 'Makine / gıda makineleri', arti: 'Çeşitli ve düzenli iş', eksi: 'Kira ve maaş biraz pahalı' },
  kayseri:   { x: 182, y: 78, uzman: 'Metal eşya (ucuz)', arti: 'Kira ve maaşlar çok ucuz', eksi: 'Fiyatlar düşük, ileri teknoloji yok' },
  istanbul:  { x: 62, y: 36, uzman: 'Genel imalat', arti: 'Çok ve çeşitli sipariş', eksi: 'Kira ve maaş pahalı, pazarlık zor' },
  bursa:     { x: 70, y: 56, uzman: 'Otomotiv / kalıp', arti: 'Otomotiv ve kalıp işleri bol', eksi: 'Otomotiv müşterisi kalitede sıkı' },
  konya:     { x: 124, y: 92, uzman: 'Tarım makinesi parçaları', arti: 'Ucuz kira ve maaş, sadık esnaf', eksi: 'Düşük kârlı işler' }
};

const PROG_KUTUP_GUN = 90, PROG_KUTUP_CARPAN = 0.5;   // program kütüphanesi: aynı parça tekrar gelince program süresi yarıya iner

// İşten çıkarma tazminatı ve robot sonrası fazla personel
const TAZMINAT = {
  YIL_GUN: 360, DENEME_GUN: 60,               // 1 oyun yılı = 360 gün; ilk 2 ay deneme süresi: tazminat/ihbar yok
  KIDEM_TAVAN: 45000,                         // kıdem tazminatında yıl başına en çok bu kadar brüt maaş esas alınır (yasal tavan benzeri)
  IHBAR: [[0.5, 2], [1.5, 4], [3, 6], [1e9, 8]],   // kıdem (yıl) altında -> ihbar haftası
  IZIN_YIL: 14, ESKI_KAYIT_GUN: 180,          // yıllık izin günü; eski kayıtlarda işe giriş bilinmiyorsa varsayılan kıdem
  MORAL_KISI: 2, MORAL_SINIR: 8, IHBAR_MORAL: 45,   // çıkarılan kişi başı kalanların moral kaybı (üst sınır) ve ihbardaki kişinin morali
  COK_CIKARMA: 10, ITIBAR: 2, ADAY_GUN: 90,   // bir ayda bu kadar çıkarma: itibar kaybı ve kötü aday dönemi
  KURS_UCRET: 12000, KURS_GUN: 8, DOGAL_ORAN: 0.04, YONETIM_ONAY: 50000   // yönetimin otomatik çıkarmasında bu tazminat tutarının üstü önce patrona sorulur; // robot teknisyeni kursu; doğal azalmada günlük ayrılma ihtimali
};
