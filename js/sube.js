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
  'kurallar', 'siparisler', 'stok', 'kova', 'yer', 'kovaSeviye', 'konteynerHazirGun', 'temizlik', 'mesai', 'hurdaci', 'sanayi', 'dokum', 'proje',
  'projeTeklif', 'dokulenBirikim', 'subeYer', 'montajlar', 'mudurAdaylari'];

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
  for (const k of SUBE_ALANLAR) S[k] = c[k];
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
  if (S && S.subeler && (alan === 'parca' || alan === 'hurda')) { const m = subeMuh(); if (m) m[alan]++; }
};
function subeDoluluk() {
  if (!S.subeler) return;
  const m = subeMuh(); if (!m) return;
  for (const x of S.makineler) {
    if (S.gun < x.kurulumGunu) continue;
    m.dolT++;
    const o = x.siparisId ? aktifSiparis(x.siparisId) : null;
    if (o && o.programli && !x.arizaTur) m.dolS++;
  }
}
// Bir tesisin aylık sabit gideri: personel + sorumlu + CAM + stajyer + kira (+ ana tesiste dökümhane/kalıphane)
const subeSiteGider = () => S.personel.reduce((t, p) => t + maasEf(p), 0) + sorumluMaasEf() + camciMaasToplam() + stajyerMaas() + dokumMaas() + yonetimMaas() + kira();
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
  if (S.iflas || S.saat >= mesaiBitisSaati()) return;
  subeDoluluk();
  mesaiSaati();
}
function subeGunluk() {
  moralGunluk(); stajGunluk(); sorumluGunluk(); yonetimGunluk(); personelOlaylari(); zeminGunluk(); makineTeslimGunluk();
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
    _saatAna();
    if (!S.iflas) {
      const yeniGun = S.gun !== gun0;
      for (const b of S.subeler.liste) {
        if (b.id === 'ana') continue;
        subeGec(b.id);
        const n0 = S.olaylar.length;
        try {
          if (!yeniGun) { const s1 = S.saat; S.saat = saat0; try { subeUretim(); } finally { S.saat = s1; } }
          else subeGunluk();
        } catch (e) { if (typeof console !== 'undefined') console.error('şube hatası', b.id, e); }
        S.olaylar.splice(n0);                          // şube olayları ana kuyruğa karışmaz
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
  if (typeof yoldakiler === 'function') yoldakiler();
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
    hurdaci: { aktif: false, sonGel: 1 }, sanayi: null, dokum: null, proje: null, projeTeklif: null, dokulenBirikim: 0, subeYer: SUBE.kademeler[0].yer,
    montajlar: [], mudurAdaylari: [], patronGorev: null
  };
}
function subeleriBaslat() {
  if (S.subeler) return;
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
  if (!S.mudurAdaylari || !S.mudurAdaylari.length || S.gun % 10 === 0) S.mudurAdaylari = Array.from({ length: 2 }, mudurAdayUret);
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
  subeIcinde(sid, () => { S.subeYer = d.yer; });
  b.kademe = k;
  bildir(b.ad + ' şubesi genişledi: ' + d.yer + ' makine yerine kadar büyüyebilir.', 'iyi');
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
  if (!belgeGecerli('iso9001') || !belgeGecerli('as9100')) return 'ISO 9001 ve AS9100 gerekli';
  if (!K.kitap.savunma || S.gun < K.kitap.savunma.bitis) return 'Savunma el kitabı hazır değil (Kalite ve belgeler)';
  if (S.para < BELGELER.savunma.basvuru) return 'Ücret ' + tl(BELGELER.savunma.basvuru);
  return null;
}
function subeSavunmaBaslat(sid) {
  const e = subeSavunmaEngeli(sid);
  if (e) { toast(e, 'uyari'); return; }
  paraEkle(-BELGELER.savunma.basvuru);
  const tarih = S.gun + rastgeleTam(SUBE.savunmaGun[0], SUBE.savunmaGun[1]);
  S.kalite.subeDen.push({ tur: 'savunma', sube: sid, tarih });
  bildir(subeAd(sid) + ' savunma tesis denetimi ' + tarih + '. günde: kendi belgesini alması gerekir.', 'iyi');
  kaydet();
}
function subeDenetimleriYap() {
  const K = S.kalite;
  for (const d of K.subeDen.filter(x => x.tarih === S.gun)) {
    K.subeDen = K.subeDen.filter(x => x !== d);
    const b = subeBul(d.sube); if (!b) continue;
    if (d.tur === 'kapsam') {
      const h = kaliteHazirlik('iso9001');
      const skor = h.puan + kaliteDenetimEk() + rastgeleTam(-5, 5);
      const bulgu = bulguListesi(h, 0.6);
      if (skor >= SUBE.kapsamEsik) {
        K.kapsam[d.sube] = true;
        bildir(b.ad + ' şubesi kapsam genişletme denetimini geçti: ISO 9001 / IATF / AS9100 artık orada da geçerli.', 'iyi');
        kaliteSonucModal({ belge: 'iso9001', tur: 'kapsam', sonuc: 'gecti', puan: skor, bulgu, subeAd: b.ad });
      } else {
        K.bekle['kapsam@' + d.sube] = S.gun + 14;
        bildir(b.ad + ' kapsam genişletme denetimi kaldı. 14 gün sonra tekrar başvur.', 'kotu');
        kaliteSonucModal({ belge: 'iso9001', tur: 'kapsam', sonuc: 'kaldi', puan: skor, bulgu, subeAd: b.ad });
      }
    } else {
      const h = kaliteHazirlik('savunma');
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
    if (mudur) h += '<div class="butonlar"><button class="btn" data-act="mudurcikar" data-s="' + b.id + '">Müdürü çıkar</button></div>';
    else if ((C.mudurAdaylari || []).length) h += C.mudurAdaylari.map(a => '<div class="satir" style="flex-wrap:wrap"><span>' + a.ad + ' · CAM ' + a.cam + ' · ' + SORUMLU_KARAKTERLER[a.karakter].ad + '</span><button class="btn kucuk birincil" data-act="mudural" data-s="' + b.id + '" data-id="' + a.id + '">Al ' + tl(a.maas) + '</button></div>').join('');
    const kapsamE = subeKapsamEngeli(b.id), savE = subeSavunmaEngeli(b.id);
    h += '<div class="satir"><span>ISO/IATF/AS9100 kapsamı</span><b class="' + (K.kapsam[b.id] ? 'iyi' : 'kotu') + '">' + (K.kapsam[b.id] ? 'Geçerli' : 'Yok') + '</b></div>' +
      (K.kapsam[b.id] ? '' : '<button class="btn kucuk ' + (kapsamE ? 'pasif' : 'birincil') + '" data-act="subekapsam" data-s="' + b.id + '">' + (kapsamE || ('Kapsam genişletme denetimi ' + tl(KAPSAM_UCRET))) + '</button>') +
      '<div class="satir"><span>Savunma tesis belgesi</span><b class="' + (K.belge['savunma@' + b.id] && K.belge['savunma@' + b.id].durum === 'alindi' ? 'iyi' : '') + '">' + (K.belge['savunma@' + b.id] ? (K.belge['savunma@' + b.id].durum === 'alindi' ? 'Var' : 'Askıda') : 'Yok') + '</b></div>' +
      (K.belge['savunma@' + b.id] ? '' : '<button class="btn kucuk ' + (savE ? 'pasif' : '') + '" data-act="subesavunma" data-s="' + b.id + '">' + (savE || ('Savunma denetimi ' + tl(BELGELER.savunma.basvuru))) + '</button>');
  }
  h += '<div class="butonlar">' + (b.id === SUBE_CUR ? '<span class="et sari">Görüntüleniyor</span>' : '<button class="btn" data-act="subegor" data-id="' + b.id + '">Görüntüle</button>') +
    (A.patron !== b.id && !A.yol ? '<button class="btn" data-act="subepatron" data-id="' + b.id + '">Patron git (' + tl(SUBE.yolUcret) + ', 1 gün)</button>' : '') +
    (!ana && SUBE.kademeler[b.kademe + 1] ? '<button class="btn" data-act="subegenislet" data-s="' + b.id + '">' + SUBE.kademeler[b.kademe + 1].yer + ' yere genişlet ' + tlKisa(SUBE.kademeler[b.kademe + 1].ucret) + '</button>' : '') + '</div></div>';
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
  return h;
}
function subeSecModal() {
  const A = S.subeler;
  return A.liste.map(b => '<button class="secenek ' + (b.id === SUBE_CUR ? 'secili' : '') + '" data-act="subegor" data-id="' + b.id + '"><div><b>' + b.ad + (b.id === 'ana' ? ' (ana)' : '') + '</b><small>' + (A.patron === b.id ? 'Patron burada · ' : '') + subeVeri(b).makineler.length + ' makine, ' + subeVeri(b).personel.length + ' kişi</small></div></button>').join('');
}
function sehirYazi() {
  return subeVar() ? '<span class="sehir-yazi" data-act="subesec" style="cursor:pointer">· ' + sehir().ad + ' ▾</span>' : '<span class="sehir-yazi">· ' + sehir().ad + '</span>';
}
