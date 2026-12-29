'use strict';
/* =====================================================================
   kalitedep.js — "Kalite departmanı": ölçüm odası, ölçüm cihazları, kadro ve etkileri.
   Mevcut kalite parçaları (js/kalite.js: belgeler, kalite sorumlusu, ölçüm aletleri) bu bölüme bağlanır.
   Durum: S.kalite.kd (kök düzeyde, tesislerle paylaşılır; tembel kurulur, eski kayıt ilk erişimde taşınır).
   Model:
   - Kapsam(kategori) = (taban + geçerli cihazların puanı) / hedef  (0-1)
   - Kontrol kapasitesi = kadro + taban / makine sayısı (0-1); yetersizse kontroller yavaşlar ya da (isteğe bağlı) atlanır
   - Hurda: hata oranı x kdHurdaCarpan; kaçak: hatalı parça kontrolden kaçar, müşteriye gider (iade / şikâyet / itibar)
   - Raporcu: ana sanayi, savunma, ihracat ve medikal işlerde rapor ister; yoksa fiyat kırılır
   ===================================================================== */

const KDEP = {
  ODA_UCRET: 120000,            // klimalı ölçüm odası (ayrı bölme, makine yeri kaplamaz)
  KAL_GUN: 360,                 // yıllık kalibrasyon
  TABAN: 4,                     // her tesiste operatörün elindeki temel kontrol (puan)
  TABAN_KAP: 8,                 // kadrosuz kontrol kapasitesi (makine sayısı)
  KACIS_TAM: 0.01,              // tam kalite kurulumunda kaçış oranı (%1); kurulum arttıkça taban değerden buna iner
  KACIS: 0.10,                  // hiç kontrol yokken hatalı parçanın müşteriye kaçma ihtimali
  HURDA_AZALMA: 0.40,           // tam kalite kurulumunda (oda + ileri cihazlar + tam kadro) hurda ve kaçak oranındaki azalma
  AZ_TEMEL: 0.15, AZ_ORTA: 0.25,   // yalnız temel set tam / orta set tam iken azalma (ileri set tamamlanınca HURDA_AZALMA)
  SUBE_CARPAN: 0.7,             // merkezdeki cihazların şubelere etkisi (numune merkeze gider)
  TEMEL_PAKET: 48000,           // temel cihazların tümü, yüzey pürüzlülük dahil (tek tek alınca ~60.700)
  PUAN_ALT: 45,                 // bu puanın altında fiyat avantajı yok, teklif havuzu en düşük
  SIKAYET_ESIK: 5, SIKAYET_AZALMA_GUN: 30, SIKAYET_BEKLE: 30,   // müşteri şikâyet puanı eşiği (şikâyet +1, iade +2), puan 30 günde 1 düşer, şikâyetten sonra 30 gün az iş verir
  YUM_FIYAT: 0.95,              // gerekli cihaz yoksa (kalıp/proje) teslim fiyatı %5 düşer
  YUM_KACIS: 2,                 // gerekli cihaz yoksa kaçış oranı çarpanı
  YUM_IADE: 0.85,               // gerekli cihaz yoksa kaçan parça iade ile sonuçlanma ihtimali
  YENIDEN_CARPAN: 0.6, NAKLIYE_SABIT: 500, NAKLIYE_PARCA: 100,   // iade masrafı = parça bedeli + yeniden işleme (parçanın %60'ı) + nakliye
  RAPOR_KES: { sav: 0.12, ana: 0.12, ihr: 0.07, tibbi: 0.07 },   // raporcu yoksa fiyat kırılması
  YAVASLAMA: 0.15               // kadro yetersizken (kontroller atlanmıyorsa) üretim hızı kaybı üst sınırı
};
// puan: kapsama katkı; kat: hangi iş türlerinde sayılır (null = hepsi); oda: ölçüm odası şart; kal: yıllık kalibrasyon ücreti
const KD_CIHAZ = {
  kumpas:     { ad: 'Kumpas seti', sv: 'temel', fiyat: 3000, kal: 600, puan: 2, kat: null },
  mikrometre: { ad: 'Mikrometre seti', sv: 'temel', fiyat: 4500, kal: 900, puan: 2, kat: null },
  komparator: { ad: 'Komparatör', sv: 'temel', fiyat: 2500, kal: 500, puan: 1.5, kat: null },
  mastar:     { ad: 'Mastarlar (tampon / çatal / diş)', sv: 'temel', fiyat: 3500, kal: 700, puan: 2, kat: null },
  yukmastar:  { ad: 'Yükseklik mastarı', sv: 'temel', fiyat: 2000, kal: 400, puan: 1, kat: null },
  aci:        { ad: 'Açı ölçer', sv: 'temel', fiyat: 1200, kal: 300, puan: 0.5, kat: null },
  mihengir:   { ad: 'Mihengir (granit tabla)', sv: 'temel', fiyat: 6000, kal: 1500, puan: 1, kat: null },
  yuzey:      { ad: 'Yüzey pürüzlülük cihazı', sv: 'temel', fiyat: 38000, kal: 6000, puan: 4, kat: ['kalip', 'otomotiv', 'hassas', 'medikal'], not: 'Kalıp işlerinin şartı' },
  sertlik:    { ad: 'Sertlik ölçüm cihazı', sv: 'orta', fiyat: 32000, kal: 5000, puan: 3, kat: ['savunma', 'otomotiv', 'hassas', 'medikal', 'hidrolik'] },
  projeksiyon:{ ad: 'Profil projeksiyon', sv: 'orta', fiyat: 85000, kal: 9000, puan: 4, kat: ['hassas', 'medikal', 'otomotiv', 'savunma'] },
  dyukseklik: { ad: 'Dijital yükseklik ölçer', sv: 'orta', fiyat: 48000, kal: 6000, puan: 2, kat: null },
  cmm:        { ad: 'CMM (köprü tipi)', sv: 'ileri', fiyat: 650000, kal: 60000, puan: 10, kat: ['hassas', 'medikal', 'savunma', 'otomotiv', 'kalip'], oda: true, not: 'Savunma ve Anadolu işlerinin şartı; klimalı oda şart' },
  kol:        { ad: 'Taşınabilir ölçüm kolu', sv: 'ileri', fiyat: 380000, kal: 38000, puan: 6, kat: null },
  tarayici:   { ad: '3D lazer tarayıcı', sv: 'ileri', fiyat: 520000, kal: 45000, puan: 6, kat: ['kalip', 'hassas', 'savunma', 'medikal'], oda: true },
  onayar:     { ad: 'Takım ön ayar cihazı', sv: 'ileri', fiyat: 220000, kal: 20000, puan: 3, kat: null }
};
const KD_SEVIYE = { temel: 'Temel', orta: 'Orta', ileri: 'İleri' };
const KD_TEMEL = Object.keys(KD_CIHAZ).filter(k => KD_CIHAZ[k].sv === 'temel');
// Kapsam hedefi (puan) ve iş şartı (bu cihaz olmadan teklif kabul edilmez)
const KD_HEDEF = { genel: 8, tarim: 8, hidrolik: 9, beyazesya: 10, otomotiv: 20, kalip: 20, hassas: 32, medikal: 32, savunma: 38 };
const KD_SART = { savunma: ['cmm'] };            // sert şart: cihaz yoksa iş kabul edilemez
const KD_YUMUSAK = { kalip: ['yuzey'] };         // yumuşak şart: iş kabul edilir, uyarı + fiyat kırılır + kaçak/iade riski artar
// Kadronun kontrol kapasitesi (makine) ve müdürün verim çarpanı
const KD_KAP = { sorumlu: 6, teknisyen: 20, teknisyen2: 20, teknisyen3: 20, teknisyen4: 20, muhendis: 8, mudur: 10, raporcu: 3, raporcu2: 3 };
// Kadro alımı için makine sayısı: ek roller (toplam: true) tüm tesislerin toplamına bakar
function kdKadroMakine(d) { return d && d.toplam ? kdMakine().tum : S.makineler.length; }
const KD_MUDUR_VERIM = 1.15;

function kdAktif() { return !!(S && S.kalite && (!dukkanMu() || SUBE_CUR !== 'ana')); }
function kdS() {
  const K = S.kalite; if (!K) return null;
  if (!K.kd) K.kd = { oda: null, cihaz: {}, atla: false, log: [], bugun: kdBugun(), harcanan: 0, mig: false, uyari: {}, v: 0 };
  const d = K.kd;
  if (!d.mig) {                                   // eski kayıt: ölçüm aletleri ve CMM yatırımı yeni sisteme taşınır
    d.mig = true; d.v = (d.v || 0) + 1;
    if (K.olcum > -9000) for (const id of KD_TEMEL) d.cihaz[id] = { alis: K.olcum, kal: K.olcum };
    const sav = !!(K.belge && K.belge.savunma);
    if ((typeof argeVar === 'function' && S.ofis && argeVar('cmm')) || (S.dikey && S.dikey.cmm) || sav) { d.oda = d.oda || { gun: S.gun }; if (!d.cihaz.cmm) d.cihaz.cmm = { alis: S.gun, kal: S.gun }; }
  }
  return d;
}
const kdBugun = () => ({ p: 0, h: 0, k: 0, o: 0, i: 0, s: 0, r: 0, rk: 0 });
const kdOdaVar = () => !!(kdS() && kdS().oda);
function kdGecerli(id) {
  const d = kdS(), c = d && d.cihaz[id], T = KD_CIHAZ[id];
  if (!c || !T) return false;
  if (T.oda && !d.oda) return false;
  return S.gun - c.kal < KDEP.KAL_GUN;              // kalibrasyonu geçen cihaz işe yaramaz
}
const kdKalanGun = id => { const c = kdS().cihaz[id]; return c ? KDEP.KAL_GUN - (S.gun - c.kal) : 0; };

// ---- Kapsam, kadro, kapasite ----
// Hesaplar gün/tesis/cihaz durumu değişene kadar önbellekten gelir (parça başına çağrılır)
let KD_ONB = { a: '', kap: {}, kon: 0 };
function kdOnb() {
  const d = kdS(), a = S.gun + '|' + SUBE_CUR + '|' + d.v + '|' + S.makineler.length + '|' + Object.keys(S.kalite.kadro).filter(k => S.kalite.kadro[k]).join();
  if (KD_ONB.a !== a) KD_ONB = { a, kap: {}, kon: 0 };
  return KD_ONB;
}
function kdKapsam(kat) {
  const ob = kdOnb(); if (ob.kap[kat] !== undefined) return ob.kap[kat];
  return (ob.kap[kat] = kdKapsamHesap(kat));
}
// Cihazların hata azaltması: her seviyenin kendi cihazları (iş türüne uygun olan tam, olmayan yarım ağırlık) tamamlandıkça pay alır:
// temel set tam -> %15, + orta set tam -> %25, + ileri set tam -> %40 (aradaki değerler orantılı)
function kdAzalma(kat) {
  const ob = kdOnb(), a = 'az' + kat; if (ob.kap[a] !== undefined) return ob.kap[a];
  const f = { temel: [0, 0], orta: [0, 0], ileri: [0, 0] }, E = KDEP, sb = SUBE_CUR !== 'ana' ? E.SUBE_CARPAN : 1;
  for (const id in KD_CIHAZ) {
    const T = KD_CIHAZ[id], w = (!T.kat || T.kat.indexOf(kat) >= 0) ? 1 : 0.5;
    f[T.sv][1] += T.puan * w; if (kdGecerli(id)) f[T.sv][0] += T.puan * w;
  }
  const r = s => f[s][1] ? f[s][0] / f[s][1] : 0;
  const v = (E.AZ_TEMEL * r('temel') + (E.AZ_ORTA - E.AZ_TEMEL) * r('orta') + (E.HURDA_AZALMA - E.AZ_ORTA) * r('ileri')) * sb;
  return (ob.kap[a] = v);
}
function kdKapsamHesap(kat) {
  const H = KD_HEDEF[kat] || KD_HEDEF.genel, sube = SUBE_CUR !== 'ana';
  let p = 0;
  for (const id in KD_CIHAZ) { const T = KD_CIHAZ[id]; if (T.kat && T.kat.indexOf(kat) < 0) continue; if (kdGecerli(id)) p += T.puan; }
  return sinirla((KDEP.TABAN + p * (sube ? KDEP.SUBE_CARPAN : 1)) / H, 0, 1);
}
function kdMakine() {
  const bu = S.makineler.length; let tum = bu;
  if (S.subeler) for (const b of S.subeler.liste) if (b.id !== SUBE_CUR && b.ctx && b.ctx.makineler) tum += b.ctx.makineler.length;
  return { bu, tum };
}
function kdKadroKap() {
  const K = S.kalite.kadro; let c = 0;
  for (const k in KD_KAP) if (K[k]) c += KD_KAP[k];
  return c * (K.mudur ? KD_MUDUR_VERIM : 1);
}
// Kontrol kapasitesi 0-1: kadro + taban kapasite, bu tesisin makine sayısına göre
function kdKontrolKap() {
  const ob = kdOnb(); if (ob.kon) return ob.kon;
  const m = kdMakine(), pay = m.tum ? m.bu / m.tum : 1;
  return (ob.kon = sinirla((KDEP.TABAN_KAP * pay + kdKadroKap() * pay) / Math.max(1, m.bu), 0.1, 1));
}
const kdAtla = () => !!(kdS() && kdS().atla);
// Etkili kontrol oranı: kadro yetersizken kontroller atlanıyorsa yarısı yapılır (üretim yavaşlamaz ama risk artar)
const kdKontrolEtkin = () => { const k = kdKontrolKap(); return (k < 1 && kdAtla()) ? k * 0.5 : k; };
function kdHizCarpan() { return (!kdAktif() || kdAtla()) ? 1 : 1 - KDEP.YAVASLAMA * (1 - kdKontrolKap()); }
function kdHurdaCarpan(o) {
  if (!kdAktif()) return 1;
  const kat = (o && o.kategori) || 'genel';
  return 1 - kdAzalma(kat) * (0.4 + 0.6 * kdKontrolEtkin());
}
function kdKacisOran(o) {
  const kat = (o && o.kategori) || 'genel';
  const u = sinirla(kdAzalma(kat) / KDEP.HURDA_AZALMA * (0.4 + 0.6 * kdKontrolEtkin()), 0, 1);   // 0 = kalitesiz, 1 = tam kurulum
  return KDEP.KACIS - (KDEP.KACIS - KDEP.KACIS_TAM) * u;
}

// ---- Parça ve teslim kancaları ----
function kdParcaSay(o, hatali, kacak) {
  if (!kdAktif()) return;
  const b = kdS().bugun;
  b.p++; if (hatali && !kacak) b.h++; if (kacak) b.k++;
  b.o += kdKapsam((o && o.kategori) || 'genel') * kdKontrolEtkin();
}
function kdKacakMi(o) {
  if (!kdAktif() || o.seri) return false;
  const ek = kdYumEksik(o);
  if (o.projeId && !ek) return false;
  if (!sansli(Math.min(0.4, kdKacisOran(o) * (ek ? KDEP.YUM_KACIS : 1)))) return false;
  o.kacak = (o.kacak || 0) + 1;
  return true;
}
const kdRaporGerek = o => !!(o && (o.sav || o.ana || o.ihr || o.kategori === 'medikal'));
function kdTeslim(o, tutar) {
  if (!kdAktif() || o.seri) return tutar;
  const d = kdS(), b = d.bugun;
  if (kdRaporGerek(o)) {
    if (kaliteKadroVar('raporcu')) b.r++;
    else {
      const kes = o.sav ? KDEP.RAPOR_KES.sav : o.ana ? KDEP.RAPOR_KES.ana : o.ihr ? KDEP.RAPOR_KES.ihr : KDEP.RAPOR_KES.tibbi;
      tutar = Math.round(tutar * (1 - kes) / 10) * 10; b.rk++;
      S.itibar = sinirla(S.itibar - 1, 0, 100);
      if (S.gun - (d.uyari.rapor || -999) >= 30) { d.uyari.rapor = S.gun; bildir(o.musteri + ' kalite raporu bulamadı: ödeme %' + Math.round(kes * 100) + ' kırıldı. Kalite raporcusu al (Ofis > Kalite).', 'uyari'); }
    }
  }
  if (kdYumEksik(o)) tutar = Math.round(tutar * KDEP.YUM_FIYAT / 10) * 10;
  kdIade(o);
  return tutar;
}
// Müşteriye kaçan hatalı parçalar: şikâyet ya da iade (masraf + itibar)
// Müşteri şikâyet puanı: şikâyette +1, iadede +2; yüksekse müşteri kaybedilir, yakın zamanda şikâyet eden az iş verir
function kdMusteriSikayet(ad, puan) {
  if (!ad || typeof musteriKayit !== 'function') return;
  const c = musteriKayit(ad);
  c.sik = (c.sik || 0) + puan; c.sikGun = S.gun; c.sikAzGun = c.sikAzGun || S.gun;
  c.memnun = sinirla(c.memnun - 4 * puan, 0, 100);
  if (c.sik >= KDEP.SIKAYET_ESIK && !c.kayip) {
    c.kayip = true; c.kayipGun = S.gun; c.sik = 0;
    kdS().bugun.mk = (kdS().bugun.mk || 0) + 1;
    bildir(ad + ' çok şikâyet etti ve seninle çalışmayı bıraktı.', 'kotu');
  }
}
function kdIade(o) {
  const d = kdS(), b = d.bugun;
  const n = o.kacak || 0;
  if (n > 0) {
    b.s++;
    const birim = o.fiyat / Math.max(1, o.adet);
    const parcaB = Math.round(birim * n), yenidenB = Math.round(birim * n * KDEP.YENIDEN_CARPAN), nakliyeB = Math.round(KDEP.NAKLIYE_SABIT + KDEP.NAKLIYE_PARCA * n);
    const ceza = parcaB + yenidenB + nakliyeB;
    kdMusteriSikayet(o.musteri, n >= 2 || kdYumEksik(o) ? 2 : 1);
    if (n >= 2 || sansli(kdYumEksik(o) ? KDEP.YUM_IADE : 0.5)) {
      paraEkle(-ceza); b.i++;
      S.itibar = sinirla(S.itibar - Math.min(4, 1 + n), 0, 100);
      bildir(o.musteri + ' ' + o.parca + ' işinde ' + n + ' hatalı parça buldu ve iade etti: iade masrafı ' + tl(ceza) + ' (parça ' + tl(parcaB) + ' + yeniden işleme ' + tl(yenidenB) + ' + nakliye ' + tl(nakliyeB) + '), itibar düştü. Kalite kontrolünü güçlendir.', 'kotu');
    } else {
      S.itibar = sinirla(S.itibar - 1, 0, 100);
      bildir(o.musteri + ' ' + o.parca + ' işinden hatalı parça şikâyeti geldi (' + n + ' adet).', 'uyari');
    }
  }
}
// Büyük proje partisi teslimi (proje.js projeParti): fiyat kırılması ve iade
function kdParti(o) {
  if (!kdAktif()) return;
  if (kdYumEksik(o)) { const kes = Math.round(o.fiyat * (1 - KDEP.YUM_FIYAT) / 10) * 10; paraEkle(-kes); kdS().bugun.rk++; bildir(o.musteri + ' ' + o.parca + ': ' + kdYumUyari(o) + ', ' + tl(kes) + ' fiyat kırıldı.', 'uyari', false); }
  kdIade(o);
}

// ---- Günlük: kayıt, kalibrasyon uyarıları, kadro uyarısı ----
function kdGunluk() {
  const d = kdS(); if (!d) return;
  if (S.gun % KDEP.SIKAYET_AZALMA_GUN === 0) for (const ad in S.musteriler) { const c = S.musteriler[ad]; if (c.sik > 0) c.sik--; }
  d.top = d.top || {}; for (const k in d.bugun) d.top[k] = (d.top[k] || 0) + d.bugun[k];
  d.log.push(Object.assign({ g: S.gun }, d.bugun)); d.bugun = kdBugun();
  while (d.log.length > 30) d.log.shift();
  if (!kdAktif()) return;
  for (const id in d.cihaz) {
    const k = kdKalanGun(id), T = KD_CIHAZ[id], bayrak = id + ':' + d.cihaz[id].kal;
    if (k <= 0 && d.uyari[bayrak] !== 'bitti') { d.uyari[bayrak] = 'bitti'; bildir(T.ad + ' kalibrasyon süresi doldu: artık işe yaramıyor. Kalite bölümünden kalibre et.', 'uyari', { sev: 1 }); }
    else if (k > 0 && k <= 14 && !d.uyari[bayrak]) { d.uyari[bayrak] = 'yakin'; bildir(T.ad + ' kalibrasyonu ' + k + ' gün sonra bitiyor.', 'uyari'); }
  }
  if (kdKontrolKap() < 0.7 && S.gun - (d.uyari.kadro || -999) >= 45) { d.uyari.kadro = S.gun; bildir('Kalite kadrosu yetersiz: kontroller ' + (d.atla ? 'atlanıyor, hatalı parça kaçışı artıyor' : 'yavaşlıyor') + '. Kalite teknikeri / müdürü al (Ofis > Kalite).', 'uyari'); }
}
// Kalite puanı (günde bir hesaplanır): teklif sayısı ve fiyatı bunu izler
function kdPuan() {
  const ob = kdOnb(); if (ob.puan === undefined) ob.puan = kdOzet().puan;
  return ob.puan;
}
const kdPuanOran = () => sinirla((kdPuan() - KDEP.PUAN_ALT) / (90 - KDEP.PUAN_ALT), 0, 1);   // 45 -> 0, 90 -> 1
// Teklif havuzu çarpanı: puan <= 45 -> x0,85, 90 -> x1,15
const kdTalepCarpan = () => kdAktif() ? 0.85 + 0.30 * kdPuanOran() : 1;
// Fiyat çarpanı: puan <= 45 -> x1, 90 -> x1,08
const kdFiyatCarpan = () => kdAktif() ? 1 + 0.08 * kdPuanOran() : 1;
function kdOzet() {
  const d = kdS(), L = d.log.concat([d.bugun]).slice(-30);
  const t = L.reduce((a, x) => { for (const k in x) if (k !== 'g') a[k] = (a[k] || 0) + x[k]; return a; }, {});
  const p = Math.max(1, t.p || 0);
  const hurda = (t.h || 0) / p, kacak = (t.k || 0) / p;
  // kalite puanı: cihaz seviyesi 40, kontrol kapasitesi 25, hurda 20, iade 15
  const katlar = {}; for (const o of S.siparisler.aktif) katlar[o.kategori || 'genel'] = 1;
  const ks = Object.keys(katlar); if (!ks.length) ks.push('genel');
  const kap = ks.reduce((a, k) => a + kdAzalma(k) / KDEP.HURDA_AZALMA, 0) / ks.length;   // cihaz seviyesi 0-1 (temel 0,375 / orta 0,625 / tam 1)
  const hp = sinirla(1 - hurda / 0.12, 0, 1), ip = sinirla(1 - (t.i || 0) / 4, 0, 1);
  const puan = Math.round(40 * kap + 25 * kdKontrolKap() + 20 * hp + 15 * ip);
  return { hurda, kacak, olculen: Math.round(t.o || 0), parca: t.p || 0, iade: t.i || 0, sikayet: t.s || 0, rapor: t.r || 0, raporsuz: t.rk || 0, puan, kap, kontrol: kdKontrolKap() };
}

// ---- İş şartı (savunma: CMM, kalıp: yüzey pürüzlülük) ----
// Yumuşak şart: eksik cihazın kodu ('' = tamam)
function kdYumEksik(o) {
  if (!o || !kdAktif()) return '';
  const kat = o.sav ? 'savunma' : (o.kategori === 'kalip' || o.projeId) ? 'kalip' : o.kategori;
  const g = KD_YUMUSAK[kat]; if (!g) return '';
  return g.find(id => !kdGecerli(id)) || '';
}
function kdYumUyari(o) {
  const e = kdYumEksik(o); if (!e) return '';
  return ({ yuzey: 'Yüzey' }[e] || KD_CIHAZ[e].ad) + ' cihazı yok: iade riski yüksek';
}
function kaliteIsEngeli(o) {
  if (!o || !kdAktif()) return '';
  const kat = o.sav ? 'savunma' : (o.kategori === 'kalip' || o.projeId) ? 'kalip' : o.kategori;
  const g = KD_SART[kat]; if (!g) return '';
  const eksik = g.filter(id => !kdGecerli(id));
  if (!eksik.length) return '';
  return 'Bu iş ' + KD_CIHAZ[eksik[0]].ad + ' ister' + (KD_CIHAZ[eksik[0]].oda && !kdOdaVar() ? ' (önce kalite odası)' : '') + '. Ofis > Kalite bölümünden al ya da kalibre et.';
}
function kdAnadoluEngel() {
  if (!kdOdaVar()) return 'Klimalı kalite odası gerekir (Ofis > Kalite)';
  if (!kdGecerli('cmm')) return 'CMM (köprü tipi) gerekir ve kalibrasyonu geçerli olmalı (Ofis > Kalite)';
  return '';
}

// ---- Satın alma / kalibrasyon ----
function kdOde(t) { if (!kaliteOde(t)) return false; kdS().harcanan += t; return true; }
function kdOdaKur() {
  const d = kdS(); if (d.oda) return;
  if (!kdOde(KDEP.ODA_UCRET)) return;
  d.oda = { gun: S.gun }; d.v++; bildir('Klimalı kalite odası kuruldu. CMM ve ileri cihazlar artık çalışabilir.', 'iyi');
}
function kdCihazAl(id) {
  const d = kdS(), T = KD_CIHAZ[id]; if (!T || d.cihaz[id]) return;
  if (T.oda && !d.oda) { toast('Önce klimalı kalite odası kur.', 'uyari'); return; }
  if (!kdOde(T.fiyat)) return;
  d.cihaz[id] = { alis: S.gun, kal: S.gun }; d.v++; bildir(T.ad + ' alındı.', 'iyi', false);
}
function kdKalibre(id, sessiz) {
  const d = kdS(), T = KD_CIHAZ[id]; if (!T || !d.cihaz[id]) return false;
  if (!kdOde(T.kal)) return false;
  d.cihaz[id].kal = S.gun; d.v++; if (!sessiz) toast(T.ad + ' kalibre edildi.', 'iyi'); return true;
}
function kdKalibreGerek(esik) { const d = kdS(); return Object.keys(d.cihaz).filter(id => kdKalanGun(id) <= (esik === undefined ? 30 : esik)); }
function kdKalibreHepsi(esik) {
  const L = kdKalibreGerek(esik), d = kdS(); if (!L.length) return 0;
  const top = L.reduce((t, id) => t + KD_CIHAZ[id].kal, 0);
  if (!kdOde(top)) return 0;
  for (const id of L) d.cihaz[id].kal = S.gun;
  d.v++; toast(L.length + ' cihaz kalibre edildi: ' + tl(top), 'iyi'); return L.length;
}
function kdTemelPaket() {
  const d = kdS(), eksik = KD_TEMEL.filter(id => !d.cihaz[id]); if (!eksik.length) return;
  const tam = eksik.length === KD_TEMEL.length, t = tam ? KDEP.TEMEL_PAKET : Math.round(eksik.reduce((a, id) => a + KD_CIHAZ[id].fiyat, 0) * 0.8);
  if (!kdOde(t)) return;
  for (const id of eksik) d.cihaz[id] = { alis: S.gun, kal: S.gun };
  d.v++; toast('Temel ölçüm seti alındı (' + eksik.length + ' cihaz).', 'iyi');
}
// Eski "Ölçüm aletleri" eylemleri (kaliteEylem 'olcum' / 'kalibre') yeni sisteme yönlenir
function kdEskiOlcum(kalibre) { if (kalibre) { const L = KD_TEMEL.filter(id => kdS().cihaz[id] && kdKalanGun(id) <= 30); if (L.length) { const t = L.reduce((a, id) => a + KD_CIHAZ[id].kal, 0); if (kdOde(t)) { for (const id of L) kdS().cihaz[id].kal = S.gun; kdS().v++; toast('Ölçüm aletleri kalibre edildi.', 'iyi'); } } else kdTemelPaket(); } else kdTemelPaket(); }
// Ölçüm şartı (ISO/AS/savunma hazırlığı): temel çekirdek cihazlar geçerliyse 0,7; AR-GE ve kadro ekler
function kdOlcumSart() {
  const d = kdS(), cek = ['kumpas', 'mikrometre', 'mastar'];
  const sahip = cek.some(id => d.cihaz[id]);
  if (!sahip) return argeVar('cmm') ? 0.2 : 0;
  if (!cek.every(kdGecerli)) return 0.2;
  return Math.min(1, 0.7 + (argeVar('cmm') ? 0.1 : 0) + (kdGecerli('cmm') ? 0.1 : 0) + (kaliteKadroVar('teknisyen') ? 0.15 : 0));
}
function kdTestKur() { const d = kdS(); for (const id of KD_TEMEL) d.cihaz[id] = { alis: S.gun, kal: S.gun }; d.oda = { gun: S.gun }; d.cihaz.cmm = { alis: S.gun, kal: S.gun }; d.v++; }

// ---- Arayüz ----
function kdCihazSatir(id) {
  const d = kdS(), T = KD_CIHAZ[id], c = d.cihaz[id], gec = kdGecerli(id);
  let durum, dugme;
  if (!c) { durum = 'Yok'; dugme = '<button class="btn kucuk ' + ((T.oda && !d.oda) || S.para < T.fiyat ? 'pasif' : 'birincil') + '" data-act="kdal" data-id="' + id + '">Al ' + tlKisa(T.fiyat) + '</button>'; }
  else if (!kdGecerli(id) && T.oda && !d.oda && kdKalanGun(id) > 0) { durum = 'Oda yok: çalışmıyor'; dugme = ''; }
  else if (!gec) { durum = '<b class="kotu">Kalibrasyon bitti</b>'; dugme = '<button class="btn kucuk birincil" data-act="kdkal" data-id="' + id + '">Kalibre ' + tlKisa(T.kal) + '</button>'; }
  else { const k = kdKalanGun(id); durum = '<span class="' + (k <= 30 ? 'kotu' : 'iyi') + '">Geçerli · ' + k + ' gün</span>'; dugme = k <= 60 ? '<button class="btn kucuk" data-act="kdkal" data-id="' + id + '">Kalibre ' + tlKisa(T.kal) + '</button>' : ''; }
  return '<div class="satir kd-sat"><span>' + (gec ? '<b class="iyi">✓</b> ' : '○ ') + T.ad + '<small class="alt" style="display:block">' + durum + (T.not ? ' · ' + T.not : '') + '</small></span>' + dugme + '</div>';
}
function kdKarti() {
  if (!kdAktif() || dukkanMu()) return '';
  const d = kdS(), o = kdOzet(), yuz = x => (x * 100).toFixed(1).replace('.', ',') + '%';
  const kalGer = kdKalibreGerek(30), kalUcret = kalGer.reduce((t, id) => t + KD_CIHAZ[id].kal, 0);
  const temelEksik = KD_TEMEL.filter(id => !d.cihaz[id]);
  let h = '<div class="kart bolum-ofis vurgulu"><div class="kart-ust"><div><h3>Kalite departmanı</h3><div class="alt">Ölçüm odası, cihazlar, kadro ve son 30 gün</div></div><span class="et ' + (o.puan >= 70 ? 'iyi' : o.puan < 45 ? 'kotu' : 'sari') + '">Puan ' + o.puan + '</span></div>' +
    '<div class="satir"><span>Hurda oranı</span><b>' + yuz(o.hurda) + '</b></div>' +
    '<div class="satir"><span>Kontrolden kaçan hatalı parça</span><b class="' + (o.kacak > 0.01 ? 'kotu' : '') + '">' + yuz(o.kacak) + '</b></div>' +
    '<div class="satir"><span>Müşteri iadesi / şikâyet</span><b class="' + (o.iade ? 'kotu' : '') + '">' + o.iade + ' / ' + o.sikayet + '</b></div>' +
    '<div class="satir"><span>Ölçülen parça</span><b>' + o.olculen + ' / ' + o.parca + '</b></div>' +
    '<div class="satir"><span>Kontrol kapasitesi</span><b class="' + (o.kontrol < 0.7 ? 'kotu' : o.kontrol < 1 ? 'sari' : 'iyi') + '">%' + Math.round(o.kontrol * 100) + '</b></div>' +
    '<div class="satir"><span>Raporlu / raporsuz teslim</span><b class="' + (o.raporsuz ? 'kotu' : '') + '">' + o.rapor + ' / ' + o.raporsuz + '</b></div>' +
    (o.kontrol < 1 ? '<div class="alt ' + (o.kontrol < 0.7 ? 'kotu' : '') + '">Kadro bu tesisin ' + kdMakine().bu + ' makinesine yetmiyor: ' + (d.atla ? 'kontroller atlanıyor (hatalı parça kaçışı artar).' : 'kontroller yavaşlıyor (üretim biraz yavaş).') + ' Kalite teknikeri ya da müdürü al.</div>' : '') +
    '<div class="butonlar"><button class="btn kucuk ' + (d.atla ? 'birincil' : '') + '" data-act="kdatla">' + (d.atla ? '✓ Kadro yetmezse kontrol atlansın' : 'Kadro yetmezse kontrol atlansın') + '</button></div>' +
    (SUBE_CUR !== 'ana' ? '<div class="alt">Bu şubede temel kontrol vardır; ileri cihazlar ve müdür merkezden hizmet verir (etki %' + Math.round(KDEP.SUBE_CARPAN * 100) + ').</div>' : '') + '</div>';
  h += '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Kalite odası</h3><span class="et ' + (d.oda ? 'iyi' : '') + '">' + (d.oda ? 'Kurulu' : 'Yok') + '</span></div><div class="alt">Klimalı ayrı bölme, makine yeri kaplamaz. CMM ve lazer tarayıcı odasız çalışmaz.</div>' +
    (d.oda ? '' : '<div class="butonlar"><button class="btn kucuk ' + (S.para < KDEP.ODA_UCRET ? 'pasif' : 'birincil') + '" data-act="kdoda">Kur ' + tl(KDEP.ODA_UCRET) + '</button></div>') + '</div>';
  h += '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Ölçüm cihazları</h3></div><div class="alt">Yıllık kalibrasyon gerekir; süresi geçen cihaz işe yaramaz. Küçük atölyede temel set yeter.</div>' +
    '<div class="butonlar">' + (temelEksik.length ? '<button class="btn kucuk birincil" data-act="kdtemel">Temel seti al ' + tl(temelEksik.length === KD_TEMEL.length ? KDEP.TEMEL_PAKET : Math.round(temelEksik.reduce((a, id) => a + KD_CIHAZ[id].fiyat, 0) * 0.8)) + '</button>' : '') +
    (kalGer.length ? '<button class="btn kucuk" data-act="kdkalhepsi">Kalibre et (' + kalGer.length + ') ' + tl(kalUcret) + '</button>' : '') + '</div>';
  for (const sv of ['temel', 'orta', 'ileri']) h += '<div class="alt-baslik">' + KD_SEVIYE[sv] + '</div>' + Object.keys(KD_CIHAZ).filter(id => KD_CIHAZ[id].sv === sv).map(kdCihazSatir).join('');
  h += '</div>';
  return h;
}
const KD_EYLEM = {
  kdoda: () => kdOdaKur(),
  kdal: d => kdCihazAl(d.id),
  kdkal: d => kdKalibre(d.id),
  kdkalhepsi: () => kdKalibreHepsi(30),
  kdtemel: () => kdTemelPaket(),
  kdatla: () => { const d = kdS(); d.atla = !d.atla; }
};
