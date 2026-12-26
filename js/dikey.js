'use strict';
/* =====================================================================
   dikey.js — Geç oyun: dikey büyüme yatırımları, meslek vakfı ve hedefler (Ofis > Büyüme yatırımları)
   OSB'de büyük firma, işlerinde dışarıya hizmet verdirir (ısıl işlem, kaplama, ölçüm raporu): teslim tutarından kesilir.
   Kendi tesisini kurarsan kesinti biter, yeni iş türleri açılır. S.dikey = { cmm, isil, kaplama, bileme: kuruluş günü }, S.vakif = { gun, son }
   ===================================================================== */
const DIKEY = {
  cmm:     { ad: 'Ölçüm odası (CMM)', ucret: 2500000, gider: 25000, etki: 'Ölçüm raporu için dışarıya verilen iş biter (teslimde %2,5 kesinti). Hurda -%12, seri partilerde iade riski çok düşer. Ölçüm raporlu hassas işler açılır.' },
  isil:    { ad: 'Isıl işlem tesisi', ucret: 4500000, gider: 60000, etki: 'Çelik ve paslanmaz işlerde dışarıya verilen ısıl işlem biter (teslimde %4 kesinti). Sertleştirilmiş parça işleri açılır.' },
  kaplama: { ad: 'Kaplama tesisi', ucret: 3800000, gider: 50000, etki: 'Alüminyum ve çelik işlerde dış kaplama bedeli biter (teslimde %3 kesinti). Kaplamalı mil/gövde işleri açılır.' },
  bileme:  { ad: 'Takım bileme atölyesi', ucret: 1800000, gider: 20000, etki: 'Kesici uç alımı %40 ucuzlar, uç ömrü %10 uzar.' }
};
const DIS_HIZMET_ORAN = { isil: 0.04, kaplama: 0.03, cmm: 0.025 };      // OSB'de teslim tutarından kesilen dış hizmet payları
const VAKIF = { ucret: 6000000, yillik: 500000, itibar: 8, yilItibar: 2, yilGun: 365 };
const dikeyS = () => (S.dikey || (S.dikey = {}));
const dikeyVar = id => !!(S && S.dikey && S.dikey[id]);
const dikeyAcik = () => typeof osbAktif === 'function' && osbAktif();
const dikeyGider = () => (S && S.dikey && !subedeMi()) ? Object.keys(DIKEY).reduce((t, id) => t + (S.dikey[id] ? DIKEY[id].gider : 0), 0) + (S.vakif ? VAKIF.yillik / 12 : 0) : 0;
function disHizmetKes(tutar, o) {
  if (!dikeyAcik() || !o || o.projeId) return tutar;
  let oran = 0;
  if ((o.malzeme === 'celik' || o.malzeme === 'paslanmaz') && !dikeyVar('isil')) oran += DIS_HIZMET_ORAN.isil;
  if ((o.malzeme === 'aluminyum' || o.malzeme === 'celik') && !dikeyVar('kaplama')) oran += DIS_HIZMET_ORAN.kaplama;
  if ((o.kategori === 'hassas' || o.kategori === 'otomotiv' || o.kategori === 'savunma' || o.seri) && !dikeyVar('cmm')) oran += DIS_HIZMET_ORAN.cmm;
  if (!oran) return tutar;
  const kes = Math.round(tutar * oran / 10) * 10;
  const D = dikeyS(); D.dis = (D.dis || 0) + kes;
  return tutar - kes;
}
const dikeyYatirimDegeri = () => (S && S.dikey ? Object.keys(DIKEY).reduce((t, id) => t + (S.dikey[id] ? DIKEY[id].ucret : 0), 0) : 0);
function dikeyEngel(id) {
  if (!dikeyAcik()) return 'OSB gerekir.';
  if (dikeyVar(id)) return 'Kurulu';
  if (S.para < DIKEY[id].ucret) return 'Ücret ' + tl(DIKEY[id].ucret);
  return '';
}
function dikeyKur(id) {
  const e = dikeyEngel(id); if (e) { toast(e, 'uyari'); return; }
  paraEkle(-DIKEY[id].ucret); dikeyS()[id] = S.gun;
  bildir(DIKEY[id].ad + ' kuruldu (' + tl(DIKEY[id].ucret) + '). ' + DIKEY[id].etki, 'iyi');
  if (typeof ses === 'function') ses('basarim');
  kaydet();
}
function vakifEngel() {
  if (S.vakif) return 'Vakıf kuruldu';
  if (!dikeyAcik()) return 'OSB gerekir.';
  if (S.para < VAKIF.ucret) return 'Ücret ' + tl(VAKIF.ucret);
  return '';
}
function vakifKur() {
  const e = vakifEngel(); if (e) { toast(e, 'uyari'); return; }
  paraEkle(-VAKIF.ucret); S.vakif = { gun: S.gun, son: S.gun };
  S.itibar = sinirla(S.itibar + VAKIF.itibar, 0, 100);
  bildir('Meslek eğitim vakfı kuruldu. İtibar arttı; her yıl kalifiye mezun adaylar gelecek (yıllık bağış ' + tl(VAKIF.yillik) + ').', 'iyi');
  if (typeof ses === 'function') ses('basarim');
  kaydet();
}
// Günlük: vakıf yıllık bağışı, mezunlar ve itibar
function dikeyGunluk() {
  const V = S.vakif;
  if (!V || subedeMi()) return;
  if (S.gun - V.son < VAKIF.yilGun) return;
  V.son = S.gun;
  if (S.para >= VAKIF.yillik) paraEkle(-VAKIF.yillik);
  else { bildir('Vakıf bağışı ödenemedi; bu yıl mezun gelmedi.', 'uyari'); return; }
  S.itibar = sinirla(S.itibar + VAKIF.yilItibar, 0, 100);
  for (let i = 0; i < 2; i++) {
    const a = adayUret(); a.seviye = Math.max(3, a.seviye); a.vakif = true;
    a.maas = Math.round(SEVIYE_MAAS[a.seviye] * sehir().maasCarpan / 100) * 100;
    S.adaylar.unshift(a);
  }
  bildir('Vakıf okulundan 2 kalifiye mezun aday geldi (seviye 3+). İşe alım listesinin başında.', 'iyi');
}
// Hedefler: geç oyunun görünür yol haritası
function hedefListe() {
  const mk = S.makineler.length + (S.subeler ? S.subeler.liste.reduce((t, b) => t + (b.id === SUBE_CUR ? 0 : b.ctx.makineler.length), 0) : 0);
  const at = S.at || {}, kos = typeof atKosul === 'function' ? atKosul() : [];
  const dk = Object.keys(DIKEY).filter(dikeyVar).length;
  return [
    { ad: 'OSB fabrikasına geç', ok: dikeyAcik(), not: 'Arka hol, 22 makine (%75 dolu), ₺12M, ISO 9001' },
    { ad: '60 makine', ok: mk >= 60, not: mk + ' / 60' },
    { ad: 'Şube aç', ok: !!(S.subeler && S.subeler.liste.length > 1), not: 'Ofis > Şubeler' },
    { ad: 'Savunma lisansı', ok: typeof savunmaAcik === 'function' && savunmaAcik(), not: 'Ofis > Kalite' },
    { ad: 'Dikey tesisler', ok: dk >= 4, not: dk + ' / 4 (ölçüm, ısıl işlem, kaplama, bileme)' },
    { ad: 'Meslek vakfı', ok: !!S.vakif, not: tl(VAKIF.ucret) },
    { ad: 'Büyüme ve yardım yatırımları', ok: harcSay() >= 4, not: harcSay() + ' / 4 (fabrika, satış ofisi, sponsorluk, okul, showroom)' },
    { ad: 'Tezgâh bayi ağı', ok: atBayiSay() >= 5, not: atBayiSay() + ' / 5 bayi (Anadolu sonrası)' },
    { ad: 'Tezgâh ihracat bölgeleri', ok: atBolgeSay() >= 3, not: atBolgeSay() + ' / 3 bölge' },
    { ad: 'Anadolu Tezgâh: ' + (at.tamam ? 'tamam' : at.proje ? 'tezgâh projesi sürüyor' : at.marka ? 'marka alındı' : kos.filter(k => k.ok).length + '/' + kos.length + ' koşul'), ok: !!at.tamam, not: kos.filter(k => !k.ok).map(k => k.ad).join(', ') || (at.marka ? 'Proje aşamaları' : 'Marka ihalesi') }
  ];
}
function dikeyKarti() {
  const acik = dikeyAcik();
  let h = '<div class="alt">Büyük firma dışarıya ısıl işlem, kaplama ve ölçüm raporu yaptırır; bedel teslim tutarından kesilir (OSB). Kendi tesisin bunu bitirir ve yeni iş türleri açar.' + (S.dikey && S.dikey.dis ? ' Şimdiye kadar ödenen dış hizmet: ' + tl(S.dikey.dis) + '.' : '') + '</div>';
  for (const id of Object.keys(DIKEY)) {
    const d = DIKEY[id], var_ = dikeyVar(id), e = dikeyEngel(id);
    h += '<div class="satir"><span>' + d.ad + '</span><b>' + (var_ ? 'Kurulu' : tl(d.ucret)) + '</b></div><div class="alt">' + d.etki + (var_ ? '' : ' Gider ' + tl(d.gider) + '/ay.') + '</div>' +
      (var_ ? '' : '<button class="btn ' + (e ? 'pasif' : 'birincil') + '" data-act="dikeykur" data-d="' + id + '">' + (e || 'Kur') + '</button>');
  }
  const ve = vakifEngel();
  h += '<div class="satir"><span>Meslek eğitim vakfı</span><b>' + (S.vakif ? 'Kurulu' : tl(VAKIF.ucret)) + '</b></div><div class="alt">İtibar +' + VAKIF.itibar + ', her yıl +' + VAKIF.yilItibar + ' ve 2 kalifiye mezun aday. Yıllık bağış ' + tl(VAKIF.yillik) + '.</div>' +
    (S.vakif ? '' : '<button class="btn ' + (ve ? 'pasif' : 'birincil') + '" data-act="vakifkur">' + (ve || 'Vakıf kur') + '</button>');
  if (!acik) h = '<div class="alt kotu">OSB fabrikasına geçince açılır.</div>' + h;
  return h;
}
function hedefKarti() {
  const L = hedefListe();
  return '<div class="alt">Geç oyun yol haritası: ' + L.filter(x => x.ok).length + ' / ' + L.length + ' tamam.</div>' +
    L.map(x => '<div class="satir"><span>' + (x.ok ? '✓ ' : '○ ') + x.ad + '</span>' + (x.ok ? '' : '<b style="font-size:11px;color:var(--uyari)">' + x.not + '</b>') + '</div>').join('');
}
const DIKEY_EYLEM = {
  dikeykur: d => { dikeyKur(d.d); },
  vakifkur: () => { vakifKur(); }
};
// Dikey tesis iş türleri (yalnız ilgili tesis kuruluyken teklif gelir)
const DIKEY_PARCALAR = [
  { ad: 'Sertleştirilmiş dişli mili (ısıl işlemli)', kategori: 'genel', malzeme: 'celik', cycle: 0.8, fiyat: 640, mat: 120, prog: 3, adet: [20, 60], dikey: 'isil', musteriler: ['Fabrikatör Nuri', 'Hidrolikçi Recep'] },
  { ad: 'Kaplamalı hidrolik mil', kategori: 'hidrolik', malzeme: 'celik', cycle: 0.7, fiyat: 560, mat: 100, prog: 2.5, adet: [25, 70], dikey: 'kaplama', musteriler: ['Hidrolikçi Recep', 'Pompacı Orhan'] },
  { ad: 'Eloksallı alüminyum gövde', kategori: 'genel', malzeme: 'aluminyum', cycle: 0.9, fiyat: 600, mat: 110, prog: 3, adet: [20, 55], dikey: 'kaplama', musteriler: ['Fabrikatör Nuri', 'Elektro-Optik Ostim'] },
  { ad: 'Ölçüm raporlu hassas flanş', kategori: 'genel', malzeme: 'paslanmaz', cycle: 1.0, fiyat: 760, mat: 150, prog: 3, adet: [15, 45], dikey: 'cmm', musteriler: ['Fabrikatör Nuri', 'Pompacı Orhan'] }
].map(p => Object.assign({ minItibar: 0 }, p));
for (const p of DIKEY_PARCALAR) if (!PARCALAR.some(x => x.ad === p.ad)) PARCALAR.push(p);
