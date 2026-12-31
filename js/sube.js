'use strict';
/* =====================================================================
   sube.js — Şubeler: başka şehirde ikinci/üçüncü tesis.
   Mimari: tesise bağlı alanlar (makineler, personel, siparişler, sorumlu, itibar...) S üzerinde
   "görünen" tesis için durur; diğer tesislerin alanları S.subeler.liste[i].ctx içinde saklanır.
   subeGec(id) iki tesisin alanlarını takas eder. Kasa, ofis, AR-GE, belgeler, zaman ortaktır.
   Zaman akışı (saatIlerlet): ana tesis çalıştırılır, sonra her şube kendi alanlarıyla sırayla simüle edilir.
   Sınırlar: şubelerde gece vardiyası, proje, dökümhane ve Sanayi Sitesi yoktur.
   ===================================================================== */

let SUBE_CUR = 'ana';          // şu an S içine yüklü olan tesis
let SUBE_ICERDE = false;       // saat adımı sürerken (yarım durum kaydedilmez)
let SUBE_HESAP = false;        // gider hesabı sırasında takas yeniden girmesin

function subeSifirla() { SUBE_CUR = 'ana'; return null; }

// Tesise bağlı alanlar (S üstünde)
const SUBE_ALANLAR = ['sehir', 'itibar', 'yerler', 'makineler', 'personel', 'adaylar', 'adayGunu', 'stajyerler', 'stajAdaylari', 'stajAdayGunu',
  'sorumlu', 'sorumlu2', 'sorumluAdaylari', 'sorumluAdayGunu', 'vard', 'kalipSor', 'kalipSorAdaylari', 'pYetki', 'kadro', 'camcilar', 'camciAdaylari',
  'kurallar', 'siparisler', 'stok', 'kova', 'yer', 'kovaSeviye', 'konteynerHazirGun', 'temizlik', 'mesai', 'hurdaci', 'sanayi', 'isg', 'dokum', 'proje',
  'projeTeklif', 'projeSon', 'dokulenBirikim', 'subeYer', 'montajlar', 'mudurAdaylari', 'yerOfis'];
const SUBE_ESKI_VARSAYILAN = { projeSon: 0 };      // eski kayıtlarda ctx içinde olmayan alanlar

const subeVar = () => !!(S && S.subeler && S.subeler.liste.length > 1);
const subeBul = id => S.subeler && S.subeler.liste.find(b => b.id === id);
const subeAd = id => { const b = subeBul(id); return b ? b.ad : id; };
const patronBurada = () => !S.subeler || S.subeler.patron === SUBE_CUR;
const subeVeri = b => b.id === SUBE_CUR ? S : b.ctx;              // tesisin alanları (S ya da saklanan)
const anaVeri = () => subeVeri(S.subeler.liste[0]);

function subeKaydetCtx(b) {
  const c = {};
  for (const k of SUBE_ALANLAR) c[k] = S[k];
  c.patronGorev = S.patron.gorev;
  b.ctx = c;
}
function subeYukleCtx(b) {
  const c = b.ctx;
  for (const k of SUBE_ALANLAR) S[k] = (k in c) ? c[k] : SUBE_ESKI_VARSAYILAN[k];
  S.patron.gorev = c.patronGorev || null;
  b.ctx = null;
}
function subeGec(id) {
  if (!S.subeler || id === SUBE_CUR) return;
  const eski = subeBul(SUBE_CUR), yeni = subeBul(id);
  if (!yeni || !yeni.ctx) return;
  subeKaydetCtx(eski); subeYukleCtx(yeni);
  S.subeler.aktif = id; SUBE_CUR = id;
}
function subeIcinde(id, fn) {
  if (!S.subeler || id === SUBE_CUR) return fn();
  const once = SUBE_CUR;
  subeGec(id);
  try { return fn(); } finally { subeGec(once); }
}

// ---- Muhasebe (şube şube) ----
const muhAy = () => ({ ciro: 0, gider: 0, maas: 0, parca: 0, hurda: 0, dolS: 0, dolT: 0 });
function subeMuh(id) { const b = subeBul(id || SUBE_CUR); return b ? b.muh.ay : null; }
function subeGiderYaz(t) { if (!S.subeler) return; const m = subeMuh(); if (m) m.gider += t; S.subeler.sonGider = t; }
function subeCiro(t) { if (!S.subeler) return; const m = subeMuh(); if (m) m.ciro += t; }
const _vardSay = vardSay;
vardSay = function (alan) {
  _vardSay(alan);
  if (S && S.subeler && (alan === 'parca' || alan === 'hurda')) { const b = subeBul(SUBE_CUR); if (b) { b.muh.ay[alan]++; b.cum = b.cum || { parca: 0, hurda: 0 }; b.cum[alan]++; } }
};
// Her tesisin kendi hurda oranı (üstel ortalama): denetim hazırlığı buna bakar
function subeHurdaGuncelle(b) {
  const c = b.cum || { parca: 0, hurda: 0 }, s = b.son || { parca: 0, hurda: 0 };
  const dp = c.parca - s.parca, dh = c.hurda - s.hurda;
  b.son = { parca: c.parca, hurda: c.hurda };
  if (b.hurdaOran === undefined) b.hurdaOran = 0.05;
  if (dp + dh > 0) b.hurdaOran = b.hurdaOran * 0.9 + 0.1 * (dh / (dp + dh));
}
function subeDoluluk(gece) {
  if (!S.subeler) return;
  const m = subeMuh(); if (!m) return;
  for (const x of S.makineler) {
    if (S.gun < x.kurulumGunu) continue;
    if (gece && !x.geceOperatorId) continue;
    m.dolT++;
    const o = x.siparisId ? aktifSiparis(x.siparisId) : null;
    if (o && o.programli && !x.arizaTur) m.dolS++;
  }
}
// Bir tesisin aylık sabit gideri: personel + sorumlu + CAM + stajyer + kira (+ ana tesiste dökümhane/kalıphane)
const subeSiteGider = () => S.personel.reduce((t, p) => t + maasEf(p), 0) + sorumluMaasEf() + camciMaasToplam() + stajyerMaas() + dokumMaas() + yonetimMaas() + yerOfisMaas() + kira();
function subeGiderEk() {
  if (!S || !S.subeler || SUBE_HESAP) return 0;
  SUBE_HESAP = true;
  try {
    let t = 0;
    for (const b of S.subeler.liste) if (b.id !== SUBE_CUR) t += subeIcinde(b.id, subeSiteGider);
    return t;
  } finally { SUBE_HESAP = false; }
}
const _ofisAyKapat = ofisAyKapat;
ofisAyKapat = function () {
  if (S.subeler) {
    SUBE_HESAP = true;
    try {
      const odenen = S.subeler.sonGider || 0;
      let digerler = 0;
      for (const b of S.subeler.liste) if (b.id !== 'ana') { const g = subeIcinde(b.id, subeSiteGider); b.muh.ay.maas = g; digerler += g; }
      const ana = S.subeler.liste[0];
      ana.muh.ay.gider = Math.max(0, ana.muh.ay.gider - odenen);        // maaş toplu ana tesisten çıktı, tesislere dağıt
      ana.muh.ay.maas = Math.max(0, odenen - digerler);
      for (const b of S.subeler.liste) { b.muh.gecen = b.muh.ay; b.muh.ay = muhAy(); }
    } finally { SUBE_HESAP = false; }
  }
  _ofisAyKapat();
};

// ---- Saat / gün akışı ----
function subeUretim() {
  if (S.iflas) return;
  if ((geceAcikMi() || isiksizGeceVar()) && geceSaatiMi()) { subeDoluluk(true); geceSaati(); }      // 22:00-06:00; 06:00-08:00 yalnız robot (geceSaati içinde)
  else if (S.saat < mesaiBitisSaati()) { subeDoluluk(false); mesaiSaati(); }
  else if (isiksizGeceVar()) { subeDoluluk(true); robotAksamSaati(); }                              // akşam saatleri (mesai bitişi-22): yalnız robot hücreleri
  robotIstatSaat();                                                                                 // tesisin robot çalışma kaydı (son 7/30 gün)
  makineKulSaat();
  { const s0 = S.saat; S.saat++; try { atamaSaat(); } finally { S.saat = s0; } }                   // ayar operatörü, robot işi dağıtımı, nöbetçi: şubede de ana tesisle aynı kurallar
  talasYonetSaat();
  if (S.saat + 1 === mesaiBitisSaati()) { vardiyaDevir('gunduz'); robotPaletGunSonu(); }            // paletler tam dolar, Cuma hafta sonu kontrolü
}
// Başka bir tesiste ışıksız üretim (robot + iş) varsa gün 24 saat sürer: akşam ve sabah robot saatleri o tesis için de işlenir
function subeIsiksizVar() {
  return !!(S.subeler && S.subeler.liste.some(b => b.id !== SUBE_CUR && b.ctx && argeVar('isikkapali') && b.ctx.makineler.some(m => m.robot && S.gun >= m.robot.kurGun && m.siparisId)));
}
// Ana tesiste gece kapalıyken bir şubede açıksa gün gece boyunca sürer
function subeGeceIstiyor() {
  return !!(S.subeler && S.subeler.liste.some(b => b.id !== SUBE_CUR && b.ctx && ((b.ctx.mesai && b.ctx.mesai.gece && b.ctx.sorumlu && b.ctx.makineler.some(m => m.geceOperatorId)) || (argeVar('isikkapali') && b.ctx.makineler.some(m => m.robot && S.gun >= m.robot.kurGun && m.siparisId)))));
}
// Olay penceresi başka tesisin olayıysa o tesise geç (karar o tesiste uygulanır)
// Karar penceresi başka tesisin olayıysa oyuncu bulunduğu tesiste KALIR: pencere o tesisin verisiyle çizilir ve karar o tesise uygulanır
// (şubeye ancak "X'e git" düğmesine basınca geçilir). fn, olayın tesisinde geçici olarak çalıştırılır.
let GORUNEN_SUBE = null;
function olayIcinde(fn) {
  const o = S.olaylar[0];
  if (!(UI.modal && UI.modal.olay) || !o || !o.sube || !S.subeler || o.sube === SUBE_CUR || !subeBul(o.sube)) return fn();
  GORUNEN_SUBE = SUBE_CUR;
  try { return subeIcinde(o.sube, fn); } finally { GORUNEN_SUBE = null; }
}
// Tesis adına yönelme eki: Bursa'ya, İzmir'e, Kocaeli'ye
function subeYone(ad) {
  const son = (ad.toLowerCase().match(/[aıoueöüi]/g) || ['a']).pop(), ince = 'eiöü'.includes(son), unlu = 'aıoueöüi'.includes(ad.toLowerCase().slice(-1));
  return ad + "'" + (unlu ? 'y' : '') + (ince ? 'e' : 'a');
}
// Başka tesislerde bekleyen okunmamış uyarı/kritik ve karar sayısı (üstteki tesis seçicide kırmızı nokta)
function subeBekleyen(id) {
  return S.olaylar.filter(o => (o.sube || SUBE_CUR) === id && o.tip !== 'teslim').length + S.bildirimler.filter(b => !b.okundu && b.sev >= 1 && (b.sube || 'ana') === id).length;
}
const digerSubeBekliyor = () => !!(S.subeler && S.subeler.liste.some(b => b.id !== SUBE_CUR && subeBekleyen(b.id) > 0));
function subeGunluk() {
  if (geceAcikMi()) vardiyaDevir('gece');
  subeHurdaGuncelle(subeBul(SUBE_CUR));
  moralGunluk(); stajGunluk(); sorumluGunluk(); yonetimGunluk(); yerelOfisGunluk(); otoStokGunluk(); personelOlaylari(); zeminGunluk(); makineTeslimGunluk();
  if (S.sanayi) { projeGunluk(); osbGunluk(); }
  gecikmeKontrol(); teklifleriYenile(false);
  if (S.gun - S.adayGunu >= AYAR.adayYenilemeGun) adaylariYenile();
  if (typeof montajGunluk === 'function') montajGunluk();
  mudurAdaylariYenile();
}
const _saatAna = saatIlerlet;
saatIlerlet = function () {
  if (!subeVar() || SUBE_ICERDE) return _saatAna();
  const gorunum = S.subeler.aktif;
  SUBE_ICERDE = true;
  try {
    subeGec('ana');
    const gun0 = S.gun, saat0 = S.saat;
    if (saat0 < mesaiBitisSaati()) subeDoluluk();
    const nA = S.olaylar.length;
    _saatAna();
    for (let i = nA; i < S.olaylar.length; i++) if (!S.olaylar[i].sube) S.olaylar[i].sube = 'ana';
    if (!S.iflas) {
      if (S.gun !== gun0) subeHurdaGuncelle(subeBul('ana'));
      const yeniGun = S.gun !== gun0;
      for (const b of S.subeler.liste) {
        if (b.id === 'ana') continue;
        subeGec(b.id);
        const n0 = S.olaylar.length;
        try {
          if (!yeniGun) { const s1 = S.saat; S.saat = saat0; try { subeUretim(); } finally { S.saat = s1; } }
          else subeGunluk();
        } catch (e) { if (typeof console !== 'undefined') console.error('şube hatası', b.id, e); }
        const yeniOlay = S.olaylar.splice(n0);         // şube olayları tesis etiketiyle kuyrukta kalır (reklam teklifi hariç)
        for (const ol of yeniOlay) if (ol.tip !== 'teslim') { ol.sube = ol.sube || b.id; S.olaylar.push(ol); }
      }
      subeGec('ana');
      if (yeniGun) subeGunSonu();
    }
  } finally { subeGec(gorunum); SUBE_ICERDE = false; }
  kaydet();
};
function subeGunSonu() {
  const A = S.subeler;
  if (A.yol && S.gun >= A.yol.varis) { A.patron = A.yol.hedef; bildir('Patron ' + subeAd(A.patron) + ' tesisine ulaştı.', 'iyi', false); A.yol = null; }
  yoldakiler();
  montajGunluk();                                        // ana tesiste biten montajlar
  if (typeof kopyaGunluk === 'function') kopyaGunluk();   // makine parkı kopyalama planları
  if (typeof gmGunluk === 'function') gmGunluk();        // genel müdür: denge, paket, bütçe, öneri
  if (typeof danGmGunluk === 'function') danGmGunluk();  // yatırım danışmanı önerilerini (ayar açıksa) genel müdür uygular
}

// ---- Açılma ----
const subeAcilisUcret = sid => Math.round(SUBE.acilis * (0.8 + 0.2 * SEHIRLER[sid].kiraCarpan) / 10000) * 10000;
function subeAcmaEngeli(sid) {
  const A = S.subeler;
  if (A && A.liste.length - 1 >= SUBE.max) return 'En fazla ' + SUBE.max + ' şube';
  if (A && A.liste.some(b => b.sehir === sid)) return 'Bu şehirde zaten tesis var';
  if (!SEHIRLER[sid] || SEHIRLER[sid].ad === undefined) return 'Şehir yok';
  const ana = A ? anaVeri() : S;
  if (ana.sehir === sid) return 'Ana tesis zaten bu şehirde';
  if (!(ana.sanayi || ana.dokum)) return 'Sanayi Sitesi ya da dökümhane aşaması gerekir';
  if (!belgeGecerli(SUBE.belge)) return 'ISO 9001 belgesi gerekir';
  if (ana.itibar < SUBE.itibar) return 'Ana tesiste itibar ' + SUBE.itibar + ' (4 yıldız) olmalı';
  if (S.para < SUBE.kasa) return 'Kasa en az ' + tl(SUBE.kasa) + ' olmalı';
  if (S.para < subeAcilisUcret(sid)) return 'Açılış ücreti ' + tl(subeAcilisUcret(sid));
  return null;
}
function subeCtxOlustur(sid) {
  const yer = () => ({ id: yeniId(), makineId: null, gelen: null });
  return {
    sehir: sid, itibar: SUBE.baslangicItibar, yerler: [yer(), yer(), yer(), yer()], makineler: [], personel: [], adaylar: [], adayGunu: 0,
    stajyerler: [], stajAdaylari: [], stajAdayGunu: 0, sorumlu: null, sorumlu2: null, sorumluAdaylari: [], sorumluAdayGunu: 0,
    vard: vardVarsayilan(), kalipSor: null, kalipSorAdaylari: [], pYetki: Object.assign(pYetkiVarsayilan(), { acik: false }), kadro: { sonOneri: 0, bekle: {}, kAdayGun: 0 },
    camcilar: [], camciAdaylari: [], kurallar: Object.assign({}, SORUMLU_KURAL_VARSAYILAN), siparisler: { teklif: [], aktif: [] }, stok: { ucuz: 3, pahali: 0 },
    kova: 0, yer: 0, kovaSeviye: 0, konteynerHazirGun: 0, temizlik: null, mesai: { acik: false, patron: false, gece: false, geceSorumlu: false },
    hurdaci: { aktif: false, sonGel: 1 }, sanayi: null, dokum: null, proje: null, projeTeklif: null, projeSon: S.gun, dokulenBirikim: 0, subeYer: SUBE.kademeler[0].yer,
    montajlar: [], mudurAdaylari: [], yerOfis: null, patronGorev: null
  };
}
function subeleriBaslat() {
  if (S.subeler) return;
  S.montajlar = S.montajlar || []; S.mudurAdaylari = S.mudurAdaylari || [];
  S.subeler = { aktif: 'ana', patron: 'ana', yol: null, yolda: [], sayac: 0, secim: null,
    liste: [{ id: 'ana', sehir: S.sehir, ad: SEHIRLER[S.sehir].ad, kademe: 0, ctx: null, muh: { ay: muhAy(), gecen: muhAy() } }] };
  SUBE_CUR = 'ana';
}
function subeAc(sid) {
  const e = subeAcmaEngeli(sid);
  if (e) { toast(e, 'uyari'); return; }
  const ucret = subeAcilisUcret(sid);
  subeleriBaslat();
  paraEkle(-ucret); subeMuh().gider -= ucret;          // yatırım şube giderine yazılmaz
  const id = 's' + (++S.subeler.sayac);
  S.subeler.liste.push({ id, sehir: sid, ad: SEHIRLER[sid].ad, kademe: 0, ctx: subeCtxOlustur(sid), muh: { ay: muhAy(), gecen: muhAy() } });
  subeIcinde(id, () => { teklifleriYenile(true); mudurAdaylariYenile(); });
  bildir(SEHIRLER[sid].ad + ' şubesi açıldı (' + tl(ucret) + '): kiralık atölye, ' + SUBE.kademeler[0].yer + ' makine yeri. Müdür ata, makine ve personel gönder.', 'iyi');
  S.subeler.ilkAcildi = true;
  kaydet();
}
function subeGor(id) {
  if (!subeBul(id)) return;
  subeGec(id); UI.secili = null; UI.modal = null;
  kaydet();
}
function patronGit(id) {
  const A = S.subeler;
  if (!A || !subeBul(id)) return;
  if (A.patron === id) { toast('Patron zaten orada.', 'uyari'); return; }
  if (A.yol) { toast('Patron yolda.', 'uyari'); return; }
  if (S.para < SUBE.yolUcret) { toast('Yol masrafı ' + tl(SUBE.yolUcret), 'uyari'); return; }
  paraEkle(-SUBE.yolUcret);
  A.yol = { hedef: id, varis: S.gun + 1 }; A.patron = null;
  S.mesai.patron = false;
  subeGor(id);
  bildir('Patron ' + subeAd(id) + ' tesisine yola çıktı: ertesi gün orada olacak.', 'bilgi');
  kaydet();
}

// ---- Şube müdürü ----
function mudurAdayUret() {
  const a = sorumluAdayUret();
  a.maas = Math.round(a.maas * SUBE.mudurMaasCarpan / 100) * 100;
  return a;
}
function mudurAdaylariYenile() {
  if (SUBE_CUR === 'ana' || S.sorumlu) { S.mudurAdaylari = []; return; }
  if (!S.mudurAdaylari || S.mudurAdaylari.length < 2 || S.gun % 7 === 0) S.mudurAdaylari = Array.from({ length: rastgeleTam(2, 3) }, mudurAdayUret);
}
function mudurAl(sid, aid) {
  subeIcinde(sid, () => {
    const a = (S.mudurAdaylari || []).find(x => x.id === aid);
    if (!a || S.sorumlu) return;
    S.sorumlu = { id: a.id, ad: a.ad, seviye: a.seviye, xp: SEVIYE_XP[a.seviye], karakter: a.karakter, cam: a.cam, maas: a.maas, gorev: null, log: [], dun: [], uyari: {}, mesaiAcan: false, unvan: 'Şube müdürü', mudur: true };
    S.mudurAdaylari = [];
    bildir('Şube müdürü ' + a.ad + ' işe başladı (' + SORUMLU_KARAKTERLER[a.karakter].ad + ', CAM ' + a.cam + '/5). Aylık ' + tl(a.maas) + '. Şubeyi vardiya sorumlusu kurallarıyla yürütür.', 'iyi');
  });
  kaydet();
}
function mudurCikar(sid) {
  subeIcinde(sid, () => {
    const sr = S.sorumlu; if (!sr) return;
    if (sr.gorev && sr.gorev.tip === 'program') bosYazici(sr.gorev);
    S.sorumlu = null; S.sorumlu2 = null;
    bildir('Şube müdürü ' + sr.ad + ' ayrıldı.', 'bilgi');
    mudurAdaylariYenile();
  });
  kaydet();
}
function subeGenislet(sid) {
  const b = subeBul(sid), k = b.kademe + 1, d = SUBE.kademeler[k];
  if (!d) return;
  if (S.para < d.ucret) { toast('Genişletme ücreti ' + tl(d.ucret), 'uyari'); return; }
  paraEkle(-d.ucret); subeMuh().gider -= d.ucret;
  subeIcinde(sid, () => {
    if (d.sanayi) {                                   // sanayi tesisi: ana tesisteki Sanayi Sitesi kuralları (20 yere kadar, bölümler, vinç, trafo)
      S.sanayi = { tasinmaBitis: S.gun, trafo: 0, kompresor: false, vinc: false, kademe: 0, bolumler: {} };
      S.subeYer = null;
      while (S.yerler.length < maxYer()) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
    } else S.subeYer = d.yer;
  });
  b.kademe = k;
  bildir(b.ad + (d.sanayi ? ' şubesi sanayi tesisine dönüştü: 8 yer, 12 ve 20 yere genişleyebilir; hassas işleme, 5 eksen ve köprülü tezgâh altyapıyla açılır (Mağaza > Altyapı).' : ' şubesi genişledi: ' + d.yer + ' makine yerine kadar büyüyebilir.'), 'iyi');
  kaydet();
}

// ---- Belgeler: kapsam genişletme ve tesis savunma belgesi ----
const KAPSAM_UCRET = 15000;
function subeKapsamEngeli(sid) {
  const K = S.kalite;
  if (K.kapsam[sid]) return 'Kapsam genişletildi';
  if (K.subeDen.some(d => d.sube === sid && d.tur === 'kapsam')) return 'Denetim bekleniyor';
  if (K.bekle['kapsam@' + sid] && S.gun < K.bekle['kapsam@' + sid]) return (K.bekle['kapsam@' + sid] - S.gun) + ' gün sonra tekrar';
  if (!belgeGecerli('iso9001')) return 'Önce ISO 9001 gerekli';
  if (S.para < KAPSAM_UCRET) return 'Ücret ' + tl(KAPSAM_UCRET);
  return null;
}
function subeKapsamBaslat(sid) {
  const e = subeKapsamEngeli(sid);
  if (e) { toast(e, 'uyari'); return; }
  paraEkle(-KAPSAM_UCRET);
  const tarih = S.gun + rastgeleTam(SUBE.kapsamGun[0], SUBE.kapsamGun[1]);
  S.kalite.subeDen.push({ tur: 'kapsam', sube: sid, tarih });
  bildir(subeAd(sid) + ' için kapsam genişletme denetimi ' + tarih + '. günde.', 'iyi');
  kaydet();
}
function subeSavunmaEngeli(sid) {
  const K = S.kalite, key = 'savunma@' + sid;
  if (K.belge[key]) return K.belge[key].durum === 'askida' ? 'Askıda' : 'Belge var';
  if (K.subeDen.some(d => d.sube === sid && d.tur === 'savunma')) return 'Denetim bekleniyor';
  if (K.bekle[key] && S.gun < K.bekle[key]) return (K.bekle[key] - S.gun) + ' gün sonra tekrar';
  if (!belgeGecerli('iso9001')) return 'ISO 9001 gerekli';
  if (!savLisansAktif()) return 'Önce firma lisansı (Ofis > Kalite)';
  { const bb = subeBul(sid); if (bb && !subeVeri(bb).sanayi) return 'Sanayi tesisi kademesi gerekir'; }
  if (S.para < BELGELER.savunma.basvuru + SAV.tesisUcret) return 'Ücret ' + tl(BELGELER.savunma.basvuru + SAV.tesisUcret);
  return null;
}
function subeSavunmaBaslat(sid) {
  const e = subeSavunmaEngeli(sid);
  if (e) { toast(e, 'uyari'); return; }
  paraEkle(-(BELGELER.savunma.basvuru + SAV.tesisUcret));
  const tarih = S.gun + SAV.tesisHazir + rastgeleTam(SUBE.savunmaGun[0], SUBE.savunmaGun[1]);
  S.kalite.subeDen.push({ tur: 'savunma', sube: sid, tarih });
  bildir(subeAd(sid) + ' Tesis Güvenlik Belgesi hazırlığı başladı (' + SAV.tesisHazir + ' gün); denetim ' + tarih + '. günde.', 'iyi');
  kaydet();
}
function subeDenetimleriYap() {
  const K = S.kalite;
  for (const d of K.subeDen.filter(x => x.tarih === S.gun)) {
    K.subeDen = K.subeDen.filter(x => x !== d);
    const b = subeBul(d.sube); if (!b) continue;
    if (d.tur === 'kapsam') {
      const h = subeIcinde(d.sube, () => kaliteHazirlik('iso9001'));   // tesisin kendi durumu
      const skor = h.puan + kaliteDenetimEk() + rastgeleTam(-5, 5);
      const bulgu = bulguListesi(h, 0.6);
      if (skor >= SUBE.kapsamEsik) {
        K.kapsam[d.sube] = true; K.kapsamSon[d.sube] = S.gun; delete K.kapsamUyari[d.sube];
        bildir(b.ad + ' şubesi kapsam genişletme denetimini geçti: ISO 9001 / IATF / AS9100 artık orada da geçerli.', 'iyi');
        kaliteSonucModal({ belge: 'iso9001', tur: 'kapsam', sonuc: 'gecti', puan: skor, bulgu, subeAd: b.ad });
      } else {
        K.bekle['kapsam@' + d.sube] = S.gun + 14;
        bildir(b.ad + ' kapsam genişletme denetimi kaldı. 14 gün sonra tekrar başvur.', 'kotu');
        kaliteSonucModal({ belge: 'iso9001', tur: 'kapsam', sonuc: 'kaldi', puan: skor, bulgu, subeAd: b.ad });
      }
    } else if (d.tur === 'gozetim') {
      const h = subeIcinde(d.sube, () => kaliteHazirlik('iso9001'));
      const skor = h.puan + kaliteDenetimEk() + rastgeleTam(-8, 8) - (K.bugunKaza ? 10 : 0);
      const bulgu = bulguListesi(h, 0.9), kritik = h.sartlar.filter(s => s.puan < 0.9).map(s => s.k);
      if (skor >= KALITE_GOZETIM_GECER) {
        K.kapsamSon[d.sube] = S.gun;
        bildir(b.ad + ' şubesi ISO gözetim denetimini geçti.', 'iyi');
        kaliteSonucModal({ belge: 'iso9001', tur: 'gozetim', sonuc: 'gecti', puan: skor, bulgu, subeAd: b.ad });
      } else if (skor >= KALITE_GOZETIM_ASKI) {
        K.kapsamUyari[d.sube] = { bitis: S.gun + KALITE_DUZELTME_GUN, kritik };
        bildir(b.ad + ' şubesi ISO gözetiminde uygunsuzluk: ' + KALITE_DUZELTME_GUN + ' gün içinde düzelt, yoksa kapsam askıya alınır.', 'uyari', 2);
        kaliteSonucModal({ belge: 'iso9001', tur: 'gozetim', sonuc: 'uyari', puan: skor, bulgu, subeAd: b.ad });
      } else {
        K.kapsam[d.sube] = false;
        bildir(b.ad + ' şubesinin ISO kapsamı askıya alındı! Kapsam denetimini yeniden al.', 'kotu');
        kaliteSonucModal({ belge: 'iso9001', tur: 'gozetim', sonuc: 'askida', puan: skor, bulgu, subeAd: b.ad });
      }
    } else {
      const h = subeIcinde(d.sube, () => kaliteHazirlik('savunma'));
      const skor = h.puan + kaliteDenetimEk() + rastgeleTam(-8, 8);
      const bulgu = bulguListesi(h, 0.9);
      if (skor >= KALITE_GECER) {
        K.belge['savunma@' + d.sube] = { durum: 'alindi', alis: S.gun, sonGozetim: S.gun };
        bildir(b.ad + ' şubesi Savunma Tesis Güvenlik Belgesi aldı.', 'iyi');
        kaliteSonucModal({ belge: 'savunma', tur: 'basvuru', sonuc: 'gecti', puan: skor, bulgu, subeAd: b.ad });
      } else {
        K.bekle['savunma@' + d.sube] = S.gun + 60;
        bildir(b.ad + ' savunma tesis denetimi kaldı. 60 gün sonra ücretle tekrar başvurabilirsin.', 'kotu');
        kaliteSonucModal({ belge: 'savunma', tur: 'basvuru', sonuc: 'kaldi', puan: skor, bulgu, subeAd: b.ad });
      }
    }
  }
}

// ---- Arayüz ----
const SUBE_KONTUR = 'M10 52 L30 36 L58 30 L80 24 L108 20 L150 24 L196 26 L240 30 L288 44 L292 62 L262 80 L226 90 L190 100 L150 108 L112 106 L78 104 L50 100 L28 96 L12 80 Z';
function subeHarita() {
  const A = S.subeler, secili = UI.subeSehir;
  const noktalar = Object.keys(SUBE_BILGI).map(id => {
    const b = SUBE_BILGI[id], tesis = A && A.liste.find(x => x.sehir === id), ana = A ? A.liste[0].sehir === id : S.sehir === id;
    const renk = ana ? '#f5b53a' : tesis ? '#4cc38a' : (secili === id ? '#ffffff' : '#7b8494');
    return '<g data-act="subesehir" data-id="' + id + '" style="cursor:pointer"><circle cx="' + b.x + '" cy="' + b.y + '" r="' + (ana || tesis ? 6 : 5) + '" fill="' + renk + '" stroke="#14161b" stroke-width="1.5"/>' +
      '<text x="' + b.x + '" y="' + (b.y - 9) + '" text-anchor="middle" font-size="8" fill="#d6dae2">' + SEHIRLER[id].ad + '</text></g>';
  }).join('');
  return '<svg viewBox="0 0 300 120" width="100%" style="display:block;background:#1a1d24;border-radius:10px" role="img" aria-label="Türkiye haritası"><path d="' + SUBE_KONTUR + '" fill="#262b35" stroke="#3c4452" stroke-width="1.5"/>' + noktalar + '</svg>';
}
function subeSehirKarti(id) {
  const sh = SEHIRLER[id], bi = SUBE_BILGI[id], e = subeAcmaEngeli(id);
  return '<div class="kart"><div class="kart-ust"><div><h3>' + sh.ad + ' · ' + sh.semt + '</h3><div class="alt">Uzmanlık: ' + bi.uzman + '</div></div><div class="fiyat" style="font-size:14px">' + tl(subeAcilisUcret(id)) + '</div></div>' +
    '<div class="satir"><span>Artı</span><b style="font-size:12px;text-align:right">' + bi.arti + '</b></div>' +
    '<div class="satir"><span>Eksi</span><b style="font-size:12px;text-align:right">' + bi.eksi + '</b></div>' +
    '<div class="satir"><span>Kira / maaş</span><b>x' + sh.kiraCarpan + ' / x' + sh.maasCarpan + '</b></div>' +
    '<div class="butonlar"><button class="btn ' + (e ? 'pasif' : 'birincil') + '" data-act="subeac" data-id="' + id + '">' + (e || 'Şube aç') + '</button></div></div>';
}
function subeTesisKarti(b) {
  const C = subeVeri(b), A = S.subeler, ana = b.id === 'ana';
  const sh = SEHIRLER[b.sehir], K = S.kalite;
  const mudur = C.sorumlu;
  let h = '<div class="kart ' + (b.id === SUBE_CUR ? 'vurgulu' : '') + '"><div class="kart-ust"><div><h3>' + b.ad + (ana ? ' (ana tesis)' : '') + '</h3><div class="alt">' + sh.semt + ' · ' + (ana ? (C.sanayi ? 'Sanayi Sitesi' : C.dokum ? 'Dökümhane' : 'Atölye') : SUBE.kademeler[b.kademe].ad) + '</div></div>' +
    '<span class="et ' + (A.patron === b.id ? 'iyi' : '') + '">' + (A.patron === b.id ? 'Patron burada' : (A.yol && A.yol.hedef === b.id ? 'Patron yolda' : 'Patron yok')) + '</span></div>' +
    '<div class="satir"><span>Makine / yer</span><b>' + C.makineler.length + ' / ' + (C.subeYer || (C.sanayi ? SANAYI_KADEMELER[C.sanayi.kademe || 0].yer : AYAR.maxYer)) + '</b></div>' +
    '<div class="satir"><span>Personel</span><b>' + C.personel.length + '</b></div>' +
    '<div class="satir"><span>İtibar</span><b>' + (C.itibar / 20).toFixed(1) + ' yıldız</b></div>';
  if (!ana) {
    h += '<div class="satir"><span>Müdür</span><b>' + (mudur ? mudur.ad + ' · ' + tl(mudur.maas) + '/ay' : 'Yok') + '</b></div>';
    if (!mudur) h += '<div class="bildirim s1"><span class="b-ik">' + ik(BILDIRIM_IKON[1]) + '</span><div><b>Müdür yok: personel morali düşüyor</b><div class="alt">Sen yokken şube sorumsuz kalır; moral ve istifa riski artar.</div></div></div>';
    if (mudur) h += '<div class="butonlar"><button class="btn" data-act="mudurcikar" data-s="' + b.id + '">Müdürü çıkar</button></div>';
    else if ((C.mudurAdaylari || []).length) h += '<div class="satir"><span>Müdür adayları: ' + C.mudurAdaylari.length + '</span><button class="btn kucuk birincil" data-act="isealimsube" data-s="' + b.id + '">İşe al ekranı</button></div>';
    const kapsamE = subeKapsamEngeli(b.id), savE = subeSavunmaEngeli(b.id);
    h += '<div class="satir"><span>ISO/IATF/AS9100 kapsamı</span><b class="' + (K.kapsam[b.id] ? 'iyi' : 'kotu') + '">' + (K.kapsam[b.id] ? 'Geçerli' : 'Yok') + '</b></div>' +
      (K.kapsam[b.id] ? '' : '<button class="btn kucuk ' + (kapsamE ? 'pasif' : 'birincil') + '" data-act="subekapsam" data-s="' + b.id + '">' + (kapsamE || ('Kapsam genişletme denetimi ' + tl(KAPSAM_UCRET))) + '</button>') +
      '<div class="satir"><span>Savunma tesis belgesi</span><b class="' + (K.belge['savunma@' + b.id] && K.belge['savunma@' + b.id].durum === 'alindi' ? 'iyi' : '') + '">' + (K.belge['savunma@' + b.id] ? (K.belge['savunma@' + b.id].durum === 'alindi' ? 'Var' : 'Askıda') : 'Yok') + '</b></div>' +
      (K.belge['savunma@' + b.id] ? '' : '<button class="btn kucuk ' + (savE ? 'pasif' : '') + '" data-act="subesavunma" data-s="' + b.id + '">' + (savE || ('Güvenlik belgesi ' + tl(BELGELER.savunma.basvuru + SAV.tesisUcret) + ' · ' + SAV.tesisHazir + ' gün')) + '</button>');
  }
  h += '<div class="butonlar">' + '<button class="btn" data-act="kopyaac" data-s="' + b.id + '">Başka şubenin makinelerini al</button>' + (b.id === SUBE_CUR ? '<span class="et sari">Görüntüleniyor</span>' : '<button class="btn" data-act="subegor" data-id="' + b.id + '">Görüntüle</button>') +
    (A.patron !== b.id && !A.yol ? '<button class="btn" data-act="subepatron" data-id="' + b.id + '">Patron git (' + tl(SUBE.yolUcret) + ', 1 gün)</button>' : '') +
    (!ana && SUBE.kademeler[b.kademe + 1] ? '<button class="btn" data-act="subegenislet" data-s="' + b.id + '">' + (SUBE.kademeler[b.kademe + 1].sanayi ? 'Sanayi tesisine dönüştür' : SUBE.kademeler[b.kademe + 1].yer + ' yere genişlet') + ' ' + tlKisa(SUBE.kademeler[b.kademe + 1].ucret) + '</button>' : '') + '</div></div>';
  return h;
}
function subeSayfaKarti() {
  const A = S.subeler, ana = A ? anaVeri() : S;
  const hazirMi = !!(ana.sanayi || ana.dokum);
  if (!A && !hazirMi && !(S.test && UI.testSube)) {
    return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Şubeler</h3><span class="et">Kilitli</span></div><div class="alt">Başka şehirde ikinci tesis: Sanayi Sitesi ya da dökümhane aşaması, ISO 9001 belgesi, ' + (SUBE.itibar / 20).toFixed(0) + ' yıldız itibar ve yaklaşık ' + tl(SUBE.kasa) + ' kasa gerekir.</div></div>';
  }
  let h = '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Şubeler</h3><span class="et ' + (A ? 'iyi' : '') + '">' + (A ? A.liste.length + ' tesis' : 'Hazır') + '</span></div>' +
    subeHarita() + '<div class="alt">Haritada şehre dokun: bilgi ve açılış. Sarı: ana tesis, yeşil: şube.</div>' +
    '<div class="alt">Şartlar: ' + (hazirMi ? '✓' : '✗') + ' Sanayi/Dökümhane · ' + (belgeGecerli(SUBE.belge) ? '✓' : '✗') + ' ISO 9001 · ' + (ana.itibar >= SUBE.itibar ? '✓' : '✗') + ' itibar ' + SUBE.itibar + ' · ' + (S.para >= SUBE.kasa ? '✓' : '✗') + ' kasa ' + tlKisa(SUBE.kasa) + '</div></div>';
  if (UI.subeSehir && SUBE_BILGI[UI.subeSehir]) {
    const mevcut = A && A.liste.find(x => x.sehir === UI.subeSehir);
    h += mevcut ? subeTesisKarti(mevcut) : (S.sehir === UI.subeSehir && !A ? '<div class="kart"><div class="alt">Ana tesisin burada.</div></div>' : subeSehirKarti(UI.subeSehir));
  }
  if (A) h += A.liste.filter(b => !(UI.subeSehir && b.sehir === UI.subeSehir)).map(subeTesisKarti).join('');
  if (A && typeof kopyaPlanKarti === 'function') h += kopyaPlanKarti();
  return h + subeAktarimKarti() + subeRaporKarti();
}
function subeSecModal() {
  const A = S.subeler;
  return A.liste.map(b => '<button class="secenek ' + (b.id === SUBE_CUR ? 'secili' : '') + '" data-act="subegor" data-id="' + b.id + '"><div><b>' + b.ad + (b.id === 'ana' ? ' (ana)' : '') + '</b><small>' + (A.patron === b.id ? 'Patron burada · ' : '') + subeVeri(b).makineler.length + ' makine, ' + subeVeri(b).personel.length + ' kişi</small></div></button>').join('');
}
function sehirYazi() {
  return subeVar() ? '<span class="sehir-yazi" data-act="subesec" style="cursor:pointer">· ' + sehir().ad + (digerSubeBekliyor() ? '<i class="nokta-k" aria-label="Başka şubede bekleyen var"></i>' : '') + ' ▾</span>' : '<span class="sehir-yazi">· ' + sehir().ad + '</span>';
}

// =====================================================================
// ŞUBELER ARASI İŞ, PERSONEL VE MAKİNE
// =====================================================================
function nakliyeGun(a, b) {
  const x = SUBE_BILGI[subeBul(a).sehir], y = SUBE_BILGI[subeBul(b).sehir];
  return Math.max(1, Math.round(Math.hypot(x.x - y.x, x.y - y.y) / 55));
}
const nakliyeUcret = (fiyat) => Math.round((SUBE.nakliyeTemel + fiyat * SUBE.nakliyeOran) / 100) * 100;
const digerSubeler = () => S.subeler.liste.filter(b => b.id !== SUBE_CUR);

function isAktarEngeli(o, hedef) {
  if (!o || o.makineId || o.projeId || o.paket || o.programli) return 'Makineye atanmış ya da özel iş aktarılamaz';
  const C = subeVeri(subeBul(hedef));
  if (!C.makineler.some(m => makineUygunIs(m, o))) return 'Hedefte uygun makine yok';
  if (o.sertifika && !subeIcinde(hedef, () => sertifikaAcik(o.kategori))) return 'Hedef tesiste bu iş için belge yok';
  if (S.para < nakliyeUcret(o.fiyat)) return 'Nakliye ' + tl(nakliyeUcret(o.fiyat));
  return null;
}
function isAktar(oid, hedef) {
  const o = S.siparisler.aktif.find(x => x.id === oid);
  const e = isAktarEngeli(o, hedef);
  if (e) { toast(e, 'uyari'); return; }
  const gun = nakliyeGun(SUBE_CUR, hedef), ucret = nakliyeUcret(o.fiyat);
  paraEkle(-ucret);
  S.siparisler.aktif = S.siparisler.aktif.filter(x => x.id !== oid);
  S.subeler.yolda.push({ tip: 'is', o, hedef, varis: S.gun + gun });
  bildir(o.musteri + ' işi ' + subeAd(hedef) + ' tesisine gönderildi (' + gun + ' gün, nakliye ' + tl(ucret) + ').', 'bilgi');
  kaydet();
}
function montajAyarla(oid, hedef) {
  const o = S.siparisler.aktif.find(x => x.id === oid);
  if (!o || o.projeId || o.paket) return;
  o.montaj = o.montaj === hedef ? null : hedef;
  toast(o.montaj ? 'Paket iş: işlenince ' + subeAd(hedef) + ' tesisinde montaj ve teslim.' : 'Paket iş kaldırıldı.', 'bilgi');
  kaydet();
}
function montajaGonder(o, m) {
  const hedef = subeBul(o.montaj);
  if (!hedef) { o.montaj = null; return false; }
  const gun = nakliyeGun(SUBE_CUR, hedef.id);
  paraEkle(-nakliyeUcret(o.fiyat));
  S.siparisler.aktif = S.siparisler.aktif.filter(x => x.id !== o.id);
  if (m) { m.siparisId = null; m.ilerleme = 0; }
  S.subeler.yolda.push({ tip: 'montaj', o, hedef: hedef.id, varis: S.gun + gun });
  bildir(o.musteri + ' parçaları işlendi, montaj için ' + hedef.ad + ' tesisine gidiyor.', 'iyi');
  return true;
}
function yoldakiler() {
  const A = S.subeler;
  if (!A || !A.yolda.length) return;
  const gelen = A.yolda.filter(y => S.gun >= y.varis);
  A.yolda = A.yolda.filter(y => S.gun < y.varis);
  for (const y of gelen) {
    if (!subeBul(y.hedef)) continue;
    subeIcinde(y.hedef, () => {
      if (y.tip === 'is') { S.siparisler.aktif.push(y.o); bildir(y.o.musteri + ' işi bu tesise ulaştı.', 'iyi'); }
      else { (S.montajlar = S.montajlar || []).push({ o: y.o, bitis: S.gun + SUBE.montajGun }); bildir(y.o.musteri + ' parçaları montaj için geldi (' + SUBE.montajGun + ' gün).', 'bilgi'); }
    });
  }
}
function montajGunluk() {
  const l = S.montajlar || [];
  if (!l.length) return;
  const biten = l.filter(j => S.gun >= j.bitis);
  S.montajlar = l.filter(j => S.gun < j.bitis);
  for (const j of biten) {
    const o = j.o; o.montaj = null;
    o.fiyat = Math.round(o.fiyat * SUBE.montajPrim / 10) * 10;
    teslimEt(o, null);
  }
}

// Personel taşıma: razı olabilir, ek ödeme isteyebilir ya da reddedebilir
function tasimaDurumu(p) {
  const puan = sadakatDeger(p) * 0.6 + moralDeger(p) * 0.4;
  if (puan >= 65) return { tip: 'razi', ucret: 0 };
  if (puan >= 45) return { tip: 'ucret', ucret: p.maas * 2 };
  return { tip: 'red', ucret: 0 };
}
function personelTasi(pid, hedef) {
  const p = personelBul(pid);
  if (!p || !subeBul(hedef) || hedef === SUBE_CUR) return;
  if (p.kursBitis) { toast(p.ad + ' kursta, şimdi taşınamaz.', 'uyari'); return; }
  const d = tasimaDurumu(p);
  if (d.tip === 'red') { toast(p.ad + ' taşınmak istemiyor.', 'uyari'); return; }
  if (S.para < d.ucret) { toast('Ek ödeme ' + tl(d.ucret), 'uyari'); return; }
  if (d.ucret) paraEkle(-d.ucret);
  S.personel = S.personel.filter(x => x.id !== pid);
  for (const m of S.makineler) { if (m.operatorId === pid) m.operatorId = null; if (m.geceOperatorId === pid) m.geceOperatorId = null; }
  for (const st of S.stajyerler) if (st.ustaId === pid) st.ustaId = null;
  p.moral = sinirla(moralDeger(p) - (d.tip === 'razi' ? 8 : 3), 0, 100); p.vardiya = 'gunduz'; p.vardiyaBas = S.gun;
  subeIcinde(hedef, () => { S.personel.push(p); });
  bildir(p.ad + ' ' + subeAd(hedef) + ' tesisine taşındı' + (d.ucret ? ' (ek ödeme ' + tl(d.ucret) + ')' : '') + '. Moral biraz düştü.', 'bilgi');
  kaydet();
}
// Makine taşıma: 3-5 gün
const makineTasimaUcret = m => Math.round(SUBE.makineUcret + 0.04 * ((makineDef(m).satin && makineDef(m).satin.yeni && makineDef(m).satin.yeni.fiyat) || 0));
function makineTasiEngeli(m, hedef) {
  if (!m || m.siparisId || m.arizaTur || S.gun < m.kurulumGunu) return 'Makine boş ve çalışır durumda olmalı';
  const C = subeVeri(subeBul(hedef));
  if (!C.yerler.some(y => !y.makineId && !y.gelen)) return 'Hedefte boş makine yeri yok';
  if (S.para < makineTasimaUcret(m)) return 'Taşıma ' + tl(makineTasimaUcret(m));
  return null;
}
function makineTasi(mid, hedef) {
  const m = makineBul(mid), e = makineTasiEngeli(m, hedef);
  if (e) { toast(e, 'uyari'); return; }
  paraEkle(-makineTasimaUcret(m));
  const gun = rastgeleTam(SUBE.makineGun[0], SUBE.makineGun[1]);
  S.makineler = S.makineler.filter(x => x.id !== mid);
  for (const y of S.yerler) if (y.makineId === mid) y.makineId = null;
  subeIcinde(hedef, () => { const y = S.yerler.find(q => !q.makineId && !q.gelen); y.gelen = { tasi: m, gun: S.gun + gun }; });
  bildir(m.ad + ' ' + subeAd(hedef) + ' tesisine taşınıyor (' + gun + ' gün).', 'bilgi');
  kaydet();
}

// ---- Aktarım arayüzü ----
function subeAktarimKarti() {
  if (!subeVar()) return '';
  const dig = digerSubeler();
  if (!UI.aktarHedef || !dig.some(b => b.id === UI.aktarHedef)) UI.aktarHedef = dig[0].id;
  const hedef = UI.aktarHedef, sek = UI.aktarSekme || 'is';
  let h = '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Aktarım · ' + subeAd(SUBE_CUR) + '</h3></div><div class="alt">Görüntülenen tesisten hedef tesise iş, makine ya da personel gönder.</div>' +
    '<div class="segment">' + dig.map(b => '<button data-act="aktarhedef" data-id="' + b.id + '" class="' + (b.id === hedef ? 'secili' : '') + '">' + b.ad + '</button>').join('') + '</div>' +
    '<div class="segment">' + [['is', 'İşler'], ['makine', 'Makine'], ['personel', 'Personel']].map(([k, a]) => '<button data-act="aktarsekme" data-s="' + k + '" class="' + (sek === k ? 'secili' : '') + '">' + a + '</button>').join('') + '</div>';
  h += '<div class="liste-sabit">';
  if (sek === 'is') {
    const l = S.siparisler.aktif.filter(o => !o.projeId && !o.paket && !o.programli).slice(0, 8);
    h += l.map(o => { const e = isAktarEngeli(o, hedef), g = nakliyeGun(SUBE_CUR, hedef);
      return '<div class="satir" style="flex-wrap:wrap"><span>' + o.parca + ' · ' + o.adet + ' adet · ' + tlKisa(o.fiyat) + '</span>' +
        '<div style="display:flex;gap:6px;flex:1 1 100%"><button class="btn kucuk ' + (e ? 'pasif' : 'birincil') + '" style="flex:1" data-act="isaktar" data-id="' + o.id + '">' + (e || ('Aktar · ' + g + ' gün · ' + tl(nakliyeUcret(o.fiyat)))) + '</button>' +
        '<button class="btn kucuk ' + (o.montaj === hedef ? 'birincil' : '') + '" style="flex:1" data-act="montajayar" data-id="' + o.id + '">' + (o.montaj === hedef ? 'Paket: montaj ' + subeAd(hedef) : 'Paket iş (montaj ' + subeAd(hedef) + ')') + '</button></div></div>'; }).join('') || '<div class="alt">Aktarılabilir iş yok (makineye atanmamış siparişler listelenir).</div>';
    const pk = S.siparisler.aktif.filter(o => o.montaj && o.makineId);
    if (pk.length) h += '<div class="alt">Paket işler: ' + pk.map(o => o.parca + ' → ' + subeAd(o.montaj)).join(', ') + '</div>';
  } else if (sek === 'makine') {
    h += S.makineler.filter(m => S.gun >= m.kurulumGunu).slice(0, 10).map(m => { const e = makineTasiEngeli(m, hedef);
      return '<div class="satir" style="flex-wrap:wrap"><span>' + kisaAd(m) + '</span><button class="btn kucuk ' + (e ? 'pasif' : '') + '" data-act="makinetasi" data-id="' + m.id + '">' + (e || ('Taşı · 3-5 gün · ' + tl(makineTasimaUcret(m)))) + '</button></div>'; }).join('') || '<div class="alt">Makine yok.</div>';
  } else {
    h += S.personel.slice(0, 12).map(p => { const d = tasimaDurumu(p);
      return '<div class="satir" style="flex-wrap:wrap"><span>' + p.ad + ' · ' + p.gorev + ' · sv.' + p.seviye + '</span><button class="btn kucuk ' + (d.tip === 'red' ? 'pasif' : '') + '" data-act="personeltasi" data-id="' + p.id + '">' +
        (d.tip === 'razi' ? 'Taşı (razı)' : d.tip === 'ucret' ? 'Taşı · ek ödeme ' + tl(d.ucret) : 'İstemiyor') + '</button></div>'; }).join('') || '<div class="alt">Personel yok.</div>';
  }
  h += '</div>';
  const yol = S.subeler.yolda;
  if (yol.length) h += '<div class="alt-baslik">Yolda</div>' + yol.map(y => '<div class="satir"><span>' + (y.tip === 'is' ? 'İş' : 'Montaj') + ': ' + y.o.musteri + ' → ' + subeAd(y.hedef) + '</span><b>' + Math.max(0, y.varis - S.gun) + ' gün</b></div>').join('');
  return h + '</div>';
}

// ---- Şube karşılaştırma raporu ----
function subeKar(b) { const m = b.muh.gecen.ciro || b.muh.gecen.gider || b.muh.gecen.maas ? b.muh.gecen : b.muh.ay; return m.ciro - m.gider - m.maas; }
// Tesisin aylık kâr-zarar kartı (kasa ortak; her tesisin gelir/maaş/kira/elektrik/net ayrı görünür)
// Gelir ve diğer gider: tesis muhasebesi (bu ay, ay yeni başladıysa geçen ay); maaş/kira/elektrik: tesisin güncel aylık yükü
function tesisKarZarar(b) {
  const ay = b.muh.ay, gec = b.muh.gecen, simdi = !!(ay.ciro || ay.gider);
  const m = simdi ? ay : ((gec.ciro || gec.gider) ? gec : ay);
  const y = subeIcinde(b.id, () => {
    const ana = b.id === 'ana';
    const maas = S.personel.reduce((t, p) => t + maasEf(p), 0) + sorumluMaasEf() + camciMaasToplam() + stajyerMaas() + dokumMaas() + yonetimMaas() + (ana ? ofisMaas() : yerOfisMaas());
    const elek = (typeof elektrikGider === 'function' ? elektrikGider() : 0) + (S.dokum ? Math.round((S.dokum.kwhAy || 0) * DOKUM_ELEKTRIK) : 0);
    return { maas, kira: ana ? kira() : kira() - ofisKira(), elek };
  });
  const diger = Math.max(0, Math.round(m.gider) - y.elek);
  return { gelir: Math.round(m.ciro), maas: Math.round(y.maas), kira: Math.round(y.kira), elek: y.elek, diger, net: Math.round(m.ciro) - Math.round(y.maas) - Math.round(y.kira) - y.elek - diger, donem: m === ay ? 'bu ay (sürüyor)' : 'geçen ay' };
}
function enIyiSube() {
  const A = S.subeler;
  return A.liste.filter(b => subeVeri(b).sorumlu).sort((a, b) => subeKar(b) - subeKar(a))[0] || null;
}
function subePrimVer(sid) {
  const b = subeBul(sid), C = subeVeri(b);
  if (!C.sorumlu) { toast('Önce müdür ata.', 'uyari'); return; }
  if (b.primGun && S.gun - b.primGun < 30) { toast('Prim ayda bir verilir.', 'uyari'); return; }
  if (S.para < SUBE.primUcret) { toast('Prim ' + tl(SUBE.primUcret), 'uyari'); return; }
  paraEkle(-SUBE.primUcret); b.primGun = S.gun;
  C.sorumlu.xp = (C.sorumlu.xp || 0) + 25;
  bildir(C.sorumlu.ad + ' (' + b.ad + ' müdürü) ' + tl(SUBE.primUcret) + ' prim aldı, motivasyonu yükseldi.', 'iyi');
  kaydet();
}
function subeRaporKarti() {
  if (!subeVar()) return '';
  const A = S.subeler, L = A.liste, en = enIyiSube();
  const tabl = (ad, f) => '<tr><td style="text-align:left;color:var(--soluk,#9aa3b2)">' + ad + '</td>' + L.map(b => '<td>' + f(b, subeVeri(b), (b.muh.gecen.ciro || b.muh.gecen.maas) ? b.muh.gecen : b.muh.ay) + '</td>').join('') + '</tr>';
  const dolu = m => m.dolT ? Math.round(m.dolS / m.dolT * 100) + '%' : '—';
  const hurda = m => (m.parca + m.hurda) ? (m.hurda / (m.parca + m.hurda) * 100).toFixed(1) + '%' : '—';
  const donem = L.some(b => b.muh.gecen.ciro || b.muh.gecen.maas) ? 'geçen ay' : 'bu ay';
  return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Şube karşılaştırma</h3><span class="et">' + donem + '</span></div>' +
    '<table style="width:100%;table-layout:fixed;font-size:11px;text-align:right;border-collapse:collapse"><thead><tr><th style="width:' + (L.length > 3 ? 26 : 34) + '%"></th>' + L.map(b => '<th style="overflow:hidden;text-overflow:ellipsis">' + b.ad + '</th>').join('') + '</tr></thead><tbody>' +
    tabl('Ciro', (b, C, m) => tlKisa(m.ciro)) + tabl('Net', (b, C, m) => tlKisa(m.ciro - m.gider - m.maas)) + tabl('Doluluk', (b, C, m) => dolu(m)) +
    tabl('Personel', (b, C) => C.personel.length) + tabl('Hurda', (b, C, m) => hurda(m)) + tabl('İtibar', (b, C) => (C.itibar / 20).toFixed(1)) + tabl('Müdür', (b, C) => C.sorumlu ? C.sorumlu.ad.split(' ')[0] : '—') +
    '</tbody></table><div class="alt">Net = ciro − gider − maaş/kira (makine alımları dahil).</div>' +
    (en ? '<div class="butonlar"><button class="btn birincil" data-act="subeprim" data-id="' + en.id + '">En iyi şube: ' + en.ad + ' müdürüne prim ' + tl(SUBE.primUcret) + '</button></div>' : '') + '</div>';
}

// Şube ISO gözetimi: kapsam yılda bir denetlenir (yarısı habersiz); uyarıda süre içinde düzelmezse kapsam askıya alınır
function subeGozetimPlanla() {
  const K = S.kalite;
  if (!S.subeler) return;
  for (const b of S.subeler.liste) {
    if (b.id === 'ana') continue;
    const u = K.kapsamUyari[b.id];
    if (u && S.gun >= u.bitis) {
      delete K.kapsamUyari[b.id];
      const h = subeIcinde(b.id, () => kaliteHazirlik('iso9001'));
      if (u.kritik.every(k => (h.sartlar.find(s => s.k === k) || { puan: 1 }).puan >= 0.9)) { K.kapsamSon[b.id] = S.gun; bildir(b.ad + ' ISO uyarısı kapandı.', 'iyi'); }
      else { K.kapsam[b.id] = false; bildir(b.ad + ' şubesinin ISO kapsamı uyarı süresinde düzelmediği için askıya alındı.', 'kotu'); }
    }
    if (K.kapsam[b.id] && !K.kapsamUyari[b.id] && !K.subeDen.some(d => d.sube === b.id) && S.gun - (K.kapsamSon[b.id] || 0) >= KALITE_GOZETIM_GUN) {
      const haberli = sansli(0.5);
      K.subeDen.push({ tur: 'gozetim', sube: b.id, tarih: S.gun + (haberli ? 7 : 1) });
      if (haberli) bildir(b.ad + ' şubesinin ISO gözetim denetimi ' + (S.gun + 7) + '. günde.', 'uyari');
    }
  }
}
