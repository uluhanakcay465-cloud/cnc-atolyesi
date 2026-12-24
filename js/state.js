'use strict';
/* =====================================================================
   state.js — Oyun durumu (S), kayıt/yükleme ve küçük yardımcılar.
   ===================================================================== */

let S = null; // Oyunun bütün durumu burada tutulur

// ---- Rastgelelik yardımcıları ----
const rastgele = (a, b) => a + Math.random() * (b - a);
const rastgeleTam = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const sec = dizi => dizi[Math.floor(Math.random() * dizi.length)];
const sinirla = (x, a, b) => Math.max(a, Math.min(b, x));
const sansli = p => Math.random() < p;

// Ağırlıklı seçim
function agirlikliSec(dizi) {
  const toplam = dizi.reduce((t, x) => t + x.agirlik, 0);
  let r = Math.random() * toplam;
  for (const x of dizi) { r -= x.agirlik; if (r <= 0) return x; }
  return dizi[0];
}

// ---- Biçimlendirme ----
function tl(n) {
  const v = Math.round(n);
  return (v < 0 ? '-' : '') + '₺' + Math.abs(v).toLocaleString('tr-TR');
}
// Büyük tutarları kısaltır: ₺1,2 Mn, ₺12,5 Mn, ₺3,4 Mr (1 milyonun altı olduğu gibi)
function tlKisa(n) {
  const v = Math.round(n), a = Math.abs(v);
  if (a < 1e6) return tl(v);
  const [bol, ek] = a >= 1e9 ? [1e9, ' Mr'] : [1e6, ' Mn'];
  const x = Math.round(a / bol * 10) / 10;
  return (v < 0 ? '-' : '') + '₺' + x.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 1 }) + ek;
}
const saatYaz = h => String(h % 24).padStart(2, '0') + ':00';
const bas2 = ad => ad.split(/\s+/).map(k => k[0]).join('').slice(0, 2).toLocaleUpperCase('tr-TR');

function yeniId() { return S.sonId++; }

// ---- Boş durum iskeleti (içi game.js'te yeniOyunKur ile doldurulur) ----
function bosDurum() {
  return {
    surum: SURUM,
    atolyeAdi: 'Babadan Kalma Atölye',
    sehir: null,              // SEHIRLER anahtarı; eski kayıtlarda yoksa VARSAYILAN_SEHIR kabul edilir
    gun: 1, saat: AYAR.mesaiBas,
    para: AYAR.baslangicPara,
    itibar: 50,               // 0-100 (5 yıldız)
    hiz: 1,                   // 0 = durdur
    sonId: 1,
    patron: { enerji: 100, gorev: null },
    mesai: { acik: false, patron: false, gece: false, geceSorumlu: false, hsAcik: false },   // akşam mesaisi: açık mı, patron da kalıyor mu
    yerler: [],               // {id, makineId, gelen:{tip, ikinciEl, gun}}
    makineler: [],
    personel: [],
    adaylar: [], adayGunu: 0,
    stajyerler: [],           // aktif stajyerler
    stajAdaylari: [], stajAdayGunu: 0,
    sorumlu: null,            // vardiya sorumlusu: {id, ad, seviye, xp, karakter, cam, maas, gorev, log, dun}
    sorumluAdaylari: [], sorumluAdayGunu: 0,
    sorumlu2: null,           // ikinci vardiya sorumlusu (gece vardiyası açıkken): sorumlu ile aynı alanlar + kurallar
    vard: vardVarsayilan(),   // vardiya rotasyonu, haftalık sayaçlar, devir notu sayaçları
    hamza: null,              // Stajyer sorumlusu Hamza Yiğit (js/hamza.js)
    fm: null, fmAdaylari: [], fmAdayGunu: 0, yatirimBakiye: 0, yatirimBitis: 0,
    kalipSor: null, kalipSorAdaylari: [], pYetki: pYetkiVarsayilan(), kadro: { sonOneri: 0 },
    subeler: subeSifirla(),   // şubeler (js/sube.js); null = tek tesis
    kalite: kaliteVarsayilan(),   // belgeler, denetimler, kalite kadrosu (js/kalite.js)
    camcilar: [],             // CAM programcıları: {id, ad, cam, maas, gorev, vardiya:'gunduz'|'gece'}
    camciAdaylari: [],
    kurallar: Object.assign({}, SORUMLU_KURAL_VARSAYILAN),
    siparisler: { teklif: [], aktif: [] },
    cekler: [],               // {id, tutar, vade, musteri}
    bildirimler: [],          // {id, gun, saat, metin, tip, sev 0|1|2, okundu, grup?, n?, tutar?}
    stok: { ucuz: 3, pahali: 0 },
    borclar: [],              // {id, tur:'haci'|'kredi', ad, tutar, vade | taksit, kalanTaksit}
    haci: { verildi: false }, // Hacı Usta'nın yardımı oyun boyunca bir kez
    maasOdenemedi: 0,         // üst üste karşılanamayan maaş günü sayısı
    iflas: null,              // {gun, ...} doluysa atölye kapandı
    olaylar: [],              // ekranda açılacak olay pencereleri (sıra)
    eksiUyariGunu: 0,
    reklam: { tarih: '', sayac: {} },
    kova: 0,                  // kovadaki talaş (birim); kapasite için kovaKapasite()
    yer: 0,                   // yere dökülmüş talaş (birim)
    kovaSeviye: 0,            // 0 normal, 1 büyük kova, 2 talaş konteyneri
    konteynerHazirGun: 0,     // konteyner kurulumunun biteceği gün (0 = yok)
    temizlik: null,           // {kim:'patron'|personelId, saat}
    hurdaci: { aktif: false, sonGel: 1 },
    dokulenBirikim: 0, dokulenToastGun: 0,
    bugun: { gelir: 0, gider: 0 },
    istat: { kabul: 0, teslim: 0, hurda: 0, parca: 0, gecikme: 0 },
    defter: { gorulen: {}, notSayisi: 0 },
    musteriler: {},           // düzenli müşteriler: ad -> {teslim, memnun, hassas, kayip, kayipGun}
    proje: null,              // aktif büyük proje
    projeTeklif: null,        // bekleyen büyük proje teklifi
    projeSon: 0,              // son proje teklifi/bitişi (gün)
    buyume: { bekliyor: false, goruldu: false, secim: null, yapilan: [], ikinciAcik: false },   // büyüme kararı
    sanayi: null,             // Yol 1: {tasinmaBitis, trafo, kompresor, vinc}
    dokum: null,              // Yol 2: dökümhane
    dis: { musavir: false, temsilci: false },   // dış hizmetler (ofis kurmadan)
    say: { malzeme: [0, 0], ciro: [0, 0], cek: [0, 0] },   // [geçen ay, bu ay]: tahmini fayda hesabı için
    dag: { teklif: 0, israf: 0, gecikme: 0 },   // dağınıklık sayaçları (toplam)
    kur: KUR_BAZ, kurGecmis: [], kotuMusteri: {},
    ofis: null,               // Ofis bölümü: {kurulu, dep:{satinalma,satis,muhasebe}, ted, oto, bekleyen, ag, ay, rapor}
    sonZaman: 0,              // oyundan son çıkış (ms): kapalıyken ilerleme için
    ayarlar: { uyariEkranda: false, sessiz: false, kayDebug: false, akor: {} },   // oyuncu ayarları
    ogretici: null,           // yeni oyuncu öğreticisi (js/ogretici.js); eski kayıtlarda null = açılmaz
    ipucu: {},                // gösterilmiş ekran ipuçları
    toplamCiro: 0,            // oyun boyu toplam ciro (ayrı sayaç; kasadan türetilmez)
    basarim: typeof basarimVarsayilan === 'function' ? basarimVarsayilan() : null   // başarımlar (js/basarim.js)
  };
}

// ---- Kayıt ----
// Kayıt aralığı: oyun saatlik ilerlerken her saat tüm durumu yazmak büyük tesislerde (100 makine, ~300 KB) telefonu yorar; en sık 1,5 sn'de bir yazılır, bekleyen yazma zamanlayıcıyla yapılır.
const KAYIT_ARALIK = 1500;
let KAYIT_SON = 0, KAYIT_ZAMANLAYICI = 0;
function kaydetIptal() { if (KAYIT_ZAMANLAYICI) { clearTimeout(KAYIT_ZAMANLAYICI); KAYIT_ZAMANLAYICI = 0; } }
function kaydet(zorla) {
  if (SUBE_ICERDE) return;                         // şube simülasyonu sürerken yarım durum kaydedilmez
  if (!S || !S.sehir) return;                      // şehir seçilmeden (geçici durum) kaydetme
  const simdi = Date.now();
  if (!zorla && simdi - KAYIT_SON < KAYIT_ARALIK && simdi >= KAYIT_SON) {
    if (!KAYIT_ZAMANLAYICI) KAYIT_ZAMANLAYICI = setTimeout(() => { KAYIT_ZAMANLAYICI = 0; kaydet(true); }, KAYIT_ARALIK);
    return;
  }
  kaydetIptal(); KAYIT_SON = simdi;
  S.sonZaman = simdi;
  try { localStorage.setItem(KAYIT_ANAHTARI, JSON.stringify(S)); } catch (e) { /* kota dolu olabilir */ }
}

function yukle() {
  try {
    const ham = localStorage.getItem(KAYIT_ANAHTARI);
    if (!ham) return false;
    const v = JSON.parse(ham);
    if (!v || v.surum !== SURUM) return false;
    S = Object.assign(bosDurum(), v); // eksik alanlar varsayılanla dolsun
    if (!S.sehir) S.sehir = VARSAYILAN_SEHIR;   // şehri olmayan eski kayıtlar Konya sayılır
    S.kurallar = Object.assign({}, SORUMLU_KURAL_VARSAYILAN, S.kurallar);
    S.buyume = Object.assign({ bekliyor: false, goruldu: false, secim: null, yapilan: [], ikinciAcik: false }, S.buyume);   // yeni kurallar varsayılanla dolsun
    S.ayarlar = Object.assign({ uyariEkranda: false, sessiz: false, kayDebug: false, akor: {} }, S.ayarlar);
    if (v.toplamCiro === undefined) S.toplamCiro = (v.basarim && v.basarim.ciro) || 0;   // sayaç yoksa 0'dan başlar (v111-115 kayıtlarında sayılmış ciro varsa o taşınır)
    if (typeof tamirYukle === 'function') tamirYukle();      // onay bekleyen eski arızalar yeni tamir kuralına göre işlenir
    if (typeof basarimSessiz === 'function') {   // eski kayıt: hak edilmiş başarımlar sessizce açılır
      if (!v.basarim) basarimSessiz();
      else { S.basarim = Object.assign(basarimVarsayilan(), v.basarim, { ac: Object.assign({}, v.basarim.ac) }); delete S.basarim.ciro; }   // eski ciro alanı artık S.toplamCiro
    }
    if (!v.ipucu && typeof ipucuSessiz === 'function') { S.ipucu = {}; ipucuSessiz(); }   // eski kayıt: açık ekranların ipuçları sessizce görülmüş sayılır
    S.dis = Object.assign({ musavir: false, temsilci: false }, S.dis);
    S.vard = Object.assign(vardVarsayilan(), S.vard);
    S.pYetki = Object.assign(pYetkiVarsayilan(), S.pYetki);
    S.kadro = Object.assign({ sonOneri: 0 }, S.kadro);
    kaliteYukle();
    SUBE_CUR = S.subeler ? S.subeler.aktif : 'ana';
    if (S.camci) { S.camcilar = [Object.assign({ vardiya: 'gunduz' }, S.camci)]; S.camci = null; }
    if (!S.camcilar) S.camcilar = [];
    S.dag = Object.assign({ teklif: 0, israf: 0, gecikme: 0 }, S.dag);
    S.say = Object.assign({ malzeme: [0, 0], ciro: [0, 0], cek: [0, 0] }, S.say);
    if (S.ofis) ofisGuncelle();
    S.mesai = Object.assign({ acik: false, patron: false, gece: false, geceSorumlu: false }, S.mesai);
    for (const b of S.bildirimler) if (b.sev === undefined) { b.sev = b.tip === 'kotu' ? 2 : b.tip === 'uyari' ? 1 : 0; b.okundu = true; }   // eski kayıtlar: yeni seviye sistemi, eskiler okundu
    for (const p of S.personel) p.xp = Math.max(p.xp || 0, SEVIYE_XP[p.seviye] || 0);   // yeni tecrübe sistemine geçiş
    if (typeof hamzaKontrol === 'function') hamzaKontrol();   // eski kayıtta stajyer varsa Hamza Usta gelir
    return true;
  } catch (e) { return false; }
}

function kayitSil() {
  kaydetIptal();
  try { localStorage.removeItem(KAYIT_ANAHTARI); } catch (e) { /* yoksay */ }
}

// ---- Para ----
// Kapalıyken ilerleme sırasında olaylar rapora da yazılır
const CEVRIMDISI = { aktif: false, rapor: null };
function paraEkle(miktar) {
  S.para += miktar;
  if (miktar < 0) subeGiderYaz(-miktar);
  if (CEVRIMDISI.aktif) { if (miktar >= 0) CEVRIMDISI.rapor.gelir += miktar; else CEVRIMDISI.rapor.gider += -miktar; }
  if (S.para > (S.istat.maxPara || 0)) S.istat.maxPara = S.para;
  if (miktar >= 0) S.bugun.gelir += miktar; else S.bugun.gider += -miktar;
}

// ---- Bildirim sistemi ----
// Üç önem seviyesi:
//   0 BİLGİ    : sadece bildirim kutusuna düşer.
//   1 UYARI    : kutuya düşer + zilde turuncu rozet (ayardan açılırsa ekranda da çıkar).
//   2 KRİTİK   : kutuya düşer + ekranın ortasında uyarı penceresi (sırayla).
// bildir(metin, tip, seçenek): tip 'bilgi'|'iyi'|'uyari'|'kotu' varsayılan seviyeyi belirler;
// seçenek: sayı = seviye, ya da {sev, grup, tutar, ad, git:{sekme, makine}, popup:false}.
const BILDIRIM_SEV = { bilgi: 0, uyari: 1, kritik: 2 };
// Benzer olaylar günlük tek satırda birleşir: şablon(n, toplam tutar, ad)
const BILDIRIM_GRUPLAR = {
  teslim: (n, t) => 'Bugün ' + n + ' sipariş teslim edildi (' + tl(t) + ' kasaya girdi)',
  teslimcek: (n, t) => 'Bugün ' + n + ' sipariş çekle teslim edildi (' + tl(t) + ' çek)',
  cek: (n, t) => 'Bugün ' + n + ' çek tahsil edildi (' + tl(t) + ')',
  srteslim: (n, t, ad) => 'Sorumlu ' + ad + ' bugün ' + n + ' iş teslim etti (' + tl(t) + ')',
  sraldi: (n, t, ad) => ad + ' bugün ' + n + ' iş aldı (' + tl(t) + ')',
  sruc: (n, t, ad) => 'Sorumlu ' + ad + ' bugün ' + n + ' uç değiştirdi',
  uc: (n) => 'Bugün ' + n + ' uç değiştirildi'
};
const BILDIRIM_LIMIT = 100;

// Kritik uyarıdaki "Git" düğmesinin nereye gideceğini metinden tahmin eder
function bildirimGit(metin) {
  const m = metin.toLowerCase();
  if (/maaş|kasa|kredi|borç/.test(m)) return { sekme: 'ofis' };
  if (/istifa|bıkıp|rakip|kaza|yaralandı|hasta|ayrıl|işten/.test(m)) return { sekme: 'personel' };
  if (/sipariş|teslim|proje|iptal|müşteri/.test(m)) return { sekme: 'siparis' };
  return { sekme: 'atolye' };
}

// Ekranın ortasındaki kritik pencere: günde en çok bu kadar; fazlası sessizce kutuya düşer (zilde kırmızı sayı)
const KRITIK_GUNLUK = 1;
const KRITIK_ARA_GUN = 8;             // iki bilgi/uyarı penceresi arasında en az bu kadar gün (önemli olanlar hariç)
function kritikPencereHakki(sec) {
  if (sec.onemli) return true;                                   // iflas riski gibi: her zaman açılır
  if (S.ayarlar && S.ayarlar.sessiz) return false;               // Sessiz mod: yalnızca önemliler pencere olur
  const k = S.kritikSay = (S.kritikSay && S.kritikSay.gun === S.gun) ? S.kritikSay : { gun: S.gun, n: 0, son: (S.kritikSay && S.kritikSay.son) || -99 };
  if (k.n >= KRITIK_GUNLUK) return false;
  if (S.gun - k.son < KRITIK_ARA_GUN) return false;           // pencere yorgunluğu: son uyarı penceresinden sonra birkaç gün sessiz (bildirim kutusunda yine görünür)
  k.n++; k.son = S.gun;
  return true;
}
// Şubedeki olaylar: şube başına günde tek özet satırı (ayrıntı satırın altında)
function subeGunOzeti(metin, sev) {
  const ad = SUBE_CUR;
  let b = S.bildirimler.slice(0, 40).find(x => x.grup === 'subegun' && x.gun === S.gun && x.ad === ad);
  if (!b) { b = { id: yeniId(), gun: S.gun, saat: S.saat, metin: '', tip: 'uyari', sev: 1, okundu: false, grup: 'subegun', n: 0, tutar: 0, ad, sube: ad, ayrinti: [] }; S.bildirimler.unshift(b); }
  else { S.bildirimler.splice(S.bildirimler.indexOf(b), 1); S.bildirimler.unshift(b); b.okundu = false; }
  b.n++; b.saat = S.saat; if (sev > b.sev) b.sev = sev;
  if (b.ayrinti.length < 8) b.ayrinti.push(metin);
  b.metin = '[' + subeAd(ad) + '] Bugün ' + b.n + ' olay oldu. Ayrıntı altta.';
  if (S.bildirimler.length > BILDIRIM_LIMIT) S.bildirimler.length = BILDIRIM_LIMIT;
  return b;
}

function bildir(metin, tip = 'bilgi', secenek) {
  const subede = !!(S.subeler && SUBE_CUR !== 'ana');
  const sec = (typeof secenek === 'number') ? { sev: secenek } : (secenek && typeof secenek === 'object' ? secenek : {});
  let sev = sec.sev !== undefined ? sec.sev : (tip === 'kotu' ? 2 : tip === 'uyari' ? 1 : 0);
  let popup = sec.popup !== false;
  if (sec.sorumluCozer && typeof sorumluCozerMi === 'function' && sorumluCozerMi(sec.sorumluCozer)) { sev = 0; popup = false; }   // sorumlu halleder: yalnızca bilgi
  if (subede && !sec.onemli && sev >= 1 && !CEVRIMDISI.aktif) return subeGunOzeti(metin, sev);
  if (subede) metin = '[' + subeAd(SUBE_CUR) + '] ' + metin;
  if (CEVRIMDISI.aktif) CEVRIMDISI.rapor.olaylar.push({ metin, sev, grup: sec.grup });
  if (sec.grup && BILDIRIM_GRUPLAR[sec.grup]) {       // aynı günün benzer olayını tek satırda topla
    const var_ = S.bildirimler.slice(0, 40).find(b => b.grup === sec.grup && b.gun === S.gun && b.ad === sec.ad);
    if (var_) {
      var_.n++; var_.tutar += sec.tutar || 0; var_.saat = S.saat;
      var_.metin = BILDIRIM_GRUPLAR[sec.grup](var_.n, var_.tutar, var_.ad);
      S.bildirimler.splice(S.bildirimler.indexOf(var_), 1); S.bildirimler.unshift(var_);
      return var_;
    }
  }
  const b = { id: yeniId(), gun: S.gun, saat: S.saat, metin, tip, sev, okundu: sev === 0 || !popup };
  if (S.subeler) b.sube = SUBE_CUR;
  if (sec.grup) { b.grup = sec.grup; b.n = 1; b.tutar = sec.tutar || 0; b.ad = sec.ad; }
  S.bildirimler.unshift(b);
  if (S.bildirimler.length > BILDIRIM_LIMIT) S.bildirimler.length = BILDIRIM_LIMIT;
  const ekranda = !CEVRIMDISI.aktif && popup && (sev === 2 || (sev === 1 && S.ayarlar && S.ayarlar.uyariEkranda));
  if (ekranda && typeof kritikEkle === 'function' && kritikPencereHakki(sec)) kritikEkle(b, sec.git || bildirimGit(metin), sev);
  return b;
}

// Eski "üst bant" mesajı yok: kısa geri bildirimler sessizce bildirim kutusuna yazılır.
// Başarı mesajları atılır (ekran zaten değişiyor); reddedilen işlemler kutuda kalır.
function toast(metin, tip = 'bilgi') {
  if (tip === 'iyi' || tip === 'bilgi') return;
  const son_ = S.bildirimler[0];
  if (son_ && son_.metin === metin && son_.gun === S.gun) return;
  bildir(metin, tip, tip === 'kotu' ? 1 : 0);
}
