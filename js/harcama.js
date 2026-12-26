'use strict';
/* =====================================================================
   harcama.js — Geç oyun para harcama yerleri (isteğe bağlı, her biri ödül getirir) + erken oyun koruması
   S.harc = { fab:[{sehir,gun}], ihrofis, spor, lise, baba, show: kuruluş günü, son:{id:gün} }
   Hayali adlar. Erken koruma: ilk 180 günde maaş gününde kasa yetmezse Hacı Usta'dan bir kez faizsiz borç (90 gün vade).
   ===================================================================== */
const HARC = {
  fab:     { ad: 'Bölge fabrikası', ucret: [18000000, 28000000], gider: 250000, gelirMakine: 14000, tekOran: 0.08, itibar: 3, min: 30 },
  ihrofis: { ad: 'Yurtdışı satış ofisi', ucret: 1800000, gider: 70000, ihrCarpan: 1.6, itibar: 1 },
  spor:    { ad: 'Yıldızspor sponsorluğu', ucret: 150000, gider: 30000, itibar: 2, yilItibar: 1, min: 12 },
  lise:    { ad: 'Çınartepe Endüstri Meslek Lisesi sponsorluğu', ucret: 250000, gider: 40000, itibar: 2, yilItibar: 1, yilAday: 2, min: 18 },
  baba:    { ad: 'Babanın adına teknik lise atölyesi', ucret: 3500000, gider: 15000, itibar: 6, yilItibar: 1, yilAday: 1, min: 25 },
  show:    { ad: 'Showroom ve teknoloji merkezi', ucret: 7000000, gider: 90000, satisCarpan: 1.3, marka: 5 }
};
const HARC_SEHIRLER = ['Kocaeli', 'Bursa', 'Konya', 'Kayseri', 'Eskişehir', 'Gaziantep'];
const HARC_SIRA = ['fab', 'ihrofis', 'spor', 'lise', 'baba', 'show'];
const HARC_ETKI = {
  fab: 'Her ay fason üretim geliri (makine başına ' + '14.000 ₺' + '), teklif sayısı +%8, itibar +3.',
  ihrofis: 'İhracat siparişleri %60 daha sık gelir. Dış ticaret uzmanı gerekir.',
  spor: 'İtibar +2 ve her yıl +1. Mahallede adın anılır.',
  lise: 'İtibar +2, her yıl +1 ve 2 stajyer düzeyi aday (liseden mezun).',
  baba: 'İtibar +6, her yıl +1 ve 1 kalifiye aday. Hikâye anı ve başarım.',
  show: 'Anadolu Tezgâh sipariş sıklığı %30 artar, marka gücü +5. Anadolu Tezgâh gerekir.'
};
const harcS = () => (S.harc || (S.harc = { fab: [], son: {} }));
const harcVar = id => !!(S && S.harc && (id === 'fab' ? S.harc.fab.length : S.harc[id]));
const harcFabSay = () => (S && S.harc && S.harc.fab) ? S.harc.fab.length : 0;
const harcSay = () => HARC_SIRA.filter(harcVar).length;
const harcMakine = () => S.makineler.length + (S.subeler ? S.subeler.liste.reduce((t, b) => t + (b.id === 'ana' ? 0 : b.ctx.makineler.length), 0) : 0);
const harcUcret = id => id === 'fab' ? (HARC.fab.ucret[harcFabSay()] || 0) : HARC[id].ucret;
const harcGider = () => {
  if (!S || !S.harc || subedeMi()) return 0;
  let t = harcFabSay() * HARC.fab.gider;
  for (const id of ['ihrofis', 'spor', 'lise', 'baba', 'show']) if (S.harc[id]) t += HARC[id].gider;
  return t;
};
const harcTeklifCarpan = () => 1 + HARC.fab.tekOran * harcFabSay();
const harcIhrCarpan = () => harcVar('ihrofis') ? HARC.ihrofis.ihrCarpan : 1;
const harcSatisCarpan = () => harcVar('show') ? HARC.show.satisCarpan : 1;
const harcYatirimDegeri = () => {
  if (!S || !S.harc) return 0;
  let t = 0;
  for (let i = 0; i < harcFabSay(); i++) t += HARC.fab.ucret[i];
  for (const id of ['ihrofis', 'baba', 'show']) if (S.harc[id]) t += HARC[id].ucret;
  return t;
};
function harcEngel(id) {
  const H = HARC[id];
  if (id === 'fab') {
    if (harcFabSay() >= HARC.fab.ucret.length) return 'Tamam';
    if (harcMakine() < H.min) return 'En az ' + H.min + ' makine';
  } else {
    if (harcVar(id)) return 'Kurulu';
    if (H.min && harcMakine() < H.min) return 'En az ' + H.min + ' makine';
    if (id === 'ihrofis' && !ofisUzman('disticaret')) return 'Dış ticaret uzmanı gerekir';
    if (id === 'show' && !(S.at && S.at.tamam)) return 'Anadolu Tezgâh gerekir';
  }
  if (S.para < harcUcret(id)) return 'Ücret ' + tl(harcUcret(id));
  return '';
}
function harcAl(id) {
  const e = harcEngel(id); if (e) { toast(e, 'uyari'); return; }
  const H = HARC[id], u = harcUcret(id), D = harcS();
  paraEkle(-u);
  D.son = D.son || {};
  if (id === 'fab') {
    const sehir = HARC_SEHIRLER.find(s => !D.fab.some(f => f.sehir === s)) || HARC_SEHIRLER[0];
    D.fab.push({ sehir, gun: S.gun }); D.son['fab' + D.fab.length] = S.gun;
    S.itibar = sinirla(S.itibar + H.itibar, 0, 100);
    bildir(sehir + ' fabrikası açıldı (' + tl(u) + '). Aylık fason geliri gelecek, teklif sayısı artar. Aylık gider ' + tl(H.gider) + '.', 'iyi', { sev: 1 });
  } else {
    D[id] = S.gun; D.son[id] = S.gun;
    if (H.itibar) S.itibar = sinirla(S.itibar + H.itibar, 0, 100);
    if (id === 'show') { try { at2S().markaIt = sinirla(at2S().markaIt + H.marka, 0, 100); } catch (x) { } }
    if (id === 'baba') bildir('Babanın adını taşıyan teknik lise atölyesinin açılışını yaptın. Hamza Usta ilk öğrencilere eski VM-600\'ün rulmanını gösterip "Baban bunu elleriyle sardı" dedi. Atölye babanın adıyla anılacak.', 'iyi', { sev: 2, onemli: true });
    else bildir(H.ad + ' tamam (' + tl(u) + '). ' + HARC_ETKI[id], 'iyi', { sev: 1 });
  }
  if (typeof ses === 'function') ses('basarim');
  kaydet();
}
function harcAdayEkle(sev, lise) {
  const a = adayUret(); a.seviye = sev; a.maas = Math.round(SEVIYE_MAAS[a.seviye] * sehir().maasCarpan / 100) * 100;
  S.adaylar.unshift(a);
}
// Bölge fabrikasının Tesis Güvenlik Belgesi: hazırlık 60 gün, ücretli, denetimli; belgeliyse fason geliri artar
function harcFabGuvEngel(i) {
  const f = S.harc && S.harc.fab[i];
  if (!f) return 'Yok';
  if (f.guv && f.guv.durum === 'alindi') return 'Belge var';
  if (f.guv && f.guv.durum === 'hazirlik') return 'Hazırlık sürüyor';
  if (f.guvBekle && S.gun < f.guvBekle) return (f.guvBekle - S.gun) + ' gün sonra tekrar';
  if (!savLisansAktif()) return 'Önce firma lisansı';
  const u = BELGELER.savunma.basvuru + SAV.tesisUcret;
  if (S.para < u) return 'Ücret ' + tl(u);
  return '';
}
function harcFabGuvBasvur(i) {
  const e = harcFabGuvEngel(i); if (e) { toast(e, 'uyari'); return; }
  const f = S.harc.fab[i];
  paraEkle(-(BELGELER.savunma.basvuru + SAV.tesisUcret));
  f.guv = { durum: 'hazirlik', bitis: S.gun + SAV.tesisHazir + rastgeleTam(SUBE.savunmaGun[0], SUBE.savunmaGun[1]) };
  bildir(f.sehir + ' fabrikası Tesis Güvenlik Belgesi hazırlığı başladı (' + SAV.tesisHazir + ' gün); denetim ' + f.guv.bitis + '. günde.', 'iyi', { sev: 0 });
  kaydet();
}
function harcFabGuvGunluk() {
  for (const f of S.harc.fab) {
    if (!f.guv || f.guv.durum !== 'hazirlik' || S.gun < f.guv.bitis) continue;
    if (sansli(0.85)) { f.guv = { durum: 'alindi', alis: S.gun }; bildir(f.sehir + ' fabrikası Tesis Güvenlik Belgesini aldı. Fason işler savunma sözleşmeleriyle büyüyor.', 'iyi', { sev: 1 }); }
    else { f.guv = null; f.guvBekle = S.gun + 60; bildir(f.sehir + ' fabrikası güvenlik denetiminden geçemedi. 60 gün sonra ücretle tekrar başvurabilirsin.', 'kotu', { sev: 1 }); }
  }
}
function harcGunluk() {
  const D = S.harc;
  if (!D || subedeMi()) return;
  harcFabGuvGunluk();
  if (S.gun % 30 === 0 && D.fab.length) {
    const g = Math.round(D.fab.reduce((t, f) => t + HARC.fab.gelirMakine * S.makineler.length * ((f.guv && f.guv.durum === 'alindi' && savLisansAktif()) ? SAV.fabFason : 1), 0));
    if (g > 0) { paraEkle(g); ofisGelir('cnc', g); D.fason = (D.fason || 0) + g; D.fasonAy = g; }
  }
  D.son = D.son || {};
  for (const id of ['spor', 'lise', 'baba']) {
    if (!D[id] || S.gun - (D.son[id] || D[id]) < 365) continue;
    D.son[id] = S.gun;
    S.itibar = sinirla(S.itibar + HARC[id].yilItibar, 0, 100);
    if (HARC[id].yilAday) {
      for (let i = 0; i < HARC[id].yilAday; i++) harcAdayEkle(id === 'baba' ? 3 : 2, id);
      bildir(HARC[id].ad + ': bu yıl ' + HARC[id].yilAday + ' aday geldi.', 'iyi', { sev: 0 });
    }
  }
}
// ---- Erken oyun koruması: Hacı Usta (ilk 180 gün, en çok 2 kez) ve taksit erteleme (ilk 365 gün, 1 kez) ----
const HACI_ERKEN = { GUN: 180, VADE: 90, MAX: 2 };
const TAKSIT_ERTELE = { GUN: 365, AY: 2, FAIZ: 0.05 };
const haciErkenSay = () => (S.haci && (S.haci.erkenSay !== undefined ? S.haci.erkenSay : (S.haci.erken ? 1 : 0))) || 0;
const haciErkenUygun = () => !subedeMi() && !S.iflas && S.gun <= HACI_ERKEN.GUN && !(S.haci && S.haci.erkenRed) && haciErkenSay() < HACI_ERKEN.MAX && !S.borclar.some(b => b.tur === 'haci' && b.erken);
const odenecekGelecekCek = () => { const g = S.gun + maasaKalan(); return S.cekler.filter(c => c.vade <= g).reduce((t, c) => t + c.tutar, 0); };
function haciErkenEksik() {                // yalnız maaş + kira (+ mesai) ihtiyacı; kredi taksidi hariç
  return Math.max(0, Math.ceil((odenecekToplam() - taksitToplami() - S.para - odenecekGelecekCek()) / 1000) * 1000);
}
function haciErkenVer(eksik, otomatik) {
  S.haci = S.haci || {}; S.haci.erkenSay = haciErkenSay() + 1; S.haci.erken = S.gun;
  S.para += eksik;
  S.borclar.push({ id: yeniId(), tur: 'haci', erken: true, ad: 'Hacı Usta (faizsiz)', tutar: eksik, vade: S.gun + HACI_ERKEN.VADE });
  const ikinci = S.haci.erkenSay >= 2 ? ' Bu ikinci kez; üçüncüsü olmaz.' : '';
  bildir((otomatik ? 'Maaş günü kasa yetmeyince Hacı Usta kapıdaydı: ' + tl(eksik) + ' faizsiz borç bıraktı.' : 'Hacı Usta ' + tl(eksik) + ' faizsiz borç verdi.') + ' ' + HACI_ERKEN.VADE + ' gün sonra geri ödeyeceksin. "Baban zor günümde yanımdaydı oğlum."' + ikinci, 'iyi', { sev: 1, onemli: true });
}
const taksitErtelemeUygun = () => !subedeMi() && !S.iflas && S.gun <= TAKSIT_ERTELE.GUN && !(S.ertele && (S.ertele.gun || S.ertele.red)) && S.borclar.some(b => b.tur === 'kredi' && b.kalanTaksit > 0 && !(b.ertele > 0));
function taksitErtele() {
  S.ertele = { gun: S.gun };
  let ek = 0;
  for (const b of S.borclar.filter(x => x.tur === 'kredi' && x.kalanTaksit > 0 && !(x.ertele > 0))) {
    const e = Math.round(b.taksit * TAKSIT_ERTELE.AY * TAKSIT_ERTELE.FAIZ);
    b.taksit = Math.round((b.taksit * b.kalanTaksit + e) / b.kalanTaksit / 10) * 10; b.ertele = TAKSIT_ERTELE.AY; ek += e;
  }
  bildir('Banka kredi taksitlerini ' + TAKSIT_ERTELE.AY + ' ay erteledi. Küçük bir faiz farkı (toplam ' + tl(ek) + ') kalan taksitlere eklendi. Bu imkân bir kez.', 'iyi', { sev: 1, onemli: true });
}
function taksitErtelemeKabul() {
  S.olaylar = S.olaylar.filter(x => x.tip !== 'taksiterteleme');
  if (taksitErtelemeUygun()) taksitErtele();
}
function erkenKorumaGunluk() {             // maaşa 1 gün kala: gerçekten ödenemeyecekse teklifler
  if (subedeMi() || S.iflas) return;
  if (haciErkenUygun() && !S.olaylar.some(o => o.tip === 'haciteklif')) { const e = haciErkenEksik(); if (e > 0) S.olaylar.push({ tip: 'haciteklif', eksik: e, say: haciErkenSay() + 1 }); }
  if (taksitErtelemeUygun() && !S.olaylar.some(o => o.tip === 'taksiterteleme') && S.para + odenecekGelecekCek() < odenecekToplam()) S.olaylar.push({ tip: 'taksiterteleme', taksit: taksitToplami() });
}
function haciErkenKabul() {
  const o = S.olaylar.find(x => x.tip === 'haciteklif');
  const e = Math.max(o ? o.eksik : 0, haciErkenEksik());
  S.olaylar = S.olaylar.filter(x => x.tip !== 'haciteklif');
  if (haciErkenUygun() && e > 0) haciErkenVer(e, false);
}
function haciErkenOdeme(gerekli) {        // maaş günü, ödemeden hemen önce: teklif reddedilmediyse otomatik
  if (haciErkenUygun() && S.para < gerekli) haciErkenVer(Math.ceil((gerekli - S.para) / 1000) * 1000, true);
  if (taksitErtelemeUygun() && S.para < gerekli + taksitToplami()) taksitErtele();
}
function harcKarti() {
  const D = harcS();
  let h = '<div class="alt">İsteğe bağlı büyük harcamalar; her biri bir ödül getirir. Hepsi hayali kurum ve yerlerdir.</div>';
  for (const id of HARC_SIRA) {
    const H = HARC[id], e = harcEngel(id), var_ = id === 'fab' ? harcFabSay() >= HARC.fab.ucret.length : harcVar(id);
    const ad = id === 'fab' && harcFabSay() ? H.ad + ' (' + harcFabSay() + '/' + HARC.fab.ucret.length + ': ' + D.fab.map(f => f.sehir).join(', ') + ')' : H.ad;
    h += '<div class="satir"><span>' + (harcVar(id) ? '✓ ' : '○ ') + ad + '</span><b>' + (var_ ? 'Tamam' : tl(harcUcret(id))) + '</b></div><div class="alt">' + HARC_ETKI[id] + (var_ ? '' : ' Aylık gider ' + tl(H.gider) + '.') + '</div>' +
      (var_ ? '' : '<button class="btn kucuk ' + (e ? 'pasif' : 'birincil') + '" data-act="harcal" data-h="' + id + '">' + (e || 'Başlat') + '</button>');
  }
  if (D.fason) h += '<div class="satir"><span>Toplam fason geliri</span><b>' + tl(D.fason) + '</b></div>';
  return h;
}
const HARC_EYLEM = {
  harcal: d => { harcAl(d.h); },
  haciteklifkabul: () => { haciErkenKabul(); UI.modal = null; },
  taksitertelekabul: () => { taksitErtelemeKabul(); UI.modal = null; }
};
