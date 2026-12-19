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
const saatYaz = h => String(h).padStart(2, '0') + ':00';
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
    mesai: { acik: false, patron: false },   // akşam mesaisi: açık mı, patron da kalıyor mu
    yerler: [],               // {id, makineId, gelen:{tip, ikinciEl, gun}}
    makineler: [],
    personel: [],
    adaylar: [], adayGunu: 0,
    stajyerler: [],           // aktif stajyerler
    stajAdaylari: [], stajAdayGunu: 0,
    sorumlu: null,            // vardiya sorumlusu: {id, ad, seviye, xp, karakter, cam, maas, gorev, log, dun}
    sorumluAdaylari: [], sorumluAdayGunu: 0,
    camci: null,              // CAM programcısı: {id, ad, cam, maas, gorev}
    camciAdaylari: [],
    kurallar: Object.assign({}, SORUMLU_KURAL_VARSAYILAN),
    siparisler: { teklif: [], aktif: [] },
    cekler: [],               // {id, tutar, vade, musteri}
    bildirimler: [],          // {id, gun, saat, metin, tip, okundu}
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
    dokum: null               // Yol 2: dökümhane
  };
}

// ---- Kayıt ----
function kaydet() {
  if (!S || !S.sehir) return;                      // şehir seçilmeden (geçici durum) kaydetme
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
    for (const p of S.personel) p.xp = Math.max(p.xp || 0, SEVIYE_XP[p.seviye] || 0);   // yeni tecrübe sistemine geçiş
    return true;
  } catch (e) { return false; }
}

function kayitSil() {
  try { localStorage.removeItem(KAYIT_ANAHTARI); } catch (e) { /* yoksay */ }
}

// ---- Para ----
function paraEkle(miktar) {
  S.para += miktar;
  if (S.para > (S.istat.maxPara || 0)) S.istat.maxPara = S.para;
  if (miktar >= 0) S.bugun.gelir += miktar; else S.bugun.gider += -miktar;
}

// ---- Bildirim: kayda geçer + (önemliyse) ekranda kısa mesaj olur ----
// tip: bilgi | iyi | uyari | kotu
function bildir(metin, tip = 'bilgi', ekranda = true) {
  S.bildirimler.unshift({ id: yeniId(), gun: S.gun, saat: S.saat, metin, tip, okundu: false });
  if (S.bildirimler.length > AYAR.bildirimLimit) S.bildirimler.length = AYAR.bildirimLimit;
  if (ekranda && typeof toast === 'function') toast(metin, tip);
}
