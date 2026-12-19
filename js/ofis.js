'use strict';
/* =====================================================================
   ofis.js — Ofis bölümü ve departmanları (Satın alma, Satış, Muhasebe).
   Büyüme kararından sonra açılır. Etki tabloları data.js'te (OFIS_ETKI vb.).
   ===================================================================== */

const ofisAcilabilir = () => !!(S.sanayi || S.dokum);
const ofisKurulu = () => !!(S && S.ofis && S.ofis.kurulu);
const ofisKira = () => ofisKurulu() ? OFIS_KIRA_EK : 0;
const OFIS_DEP_SIRA = ['satinalma', 'satis', 'muhasebe'];

function ayBos() {
  return { cnc: 0, dokum: 0, paket: 0, satisEk: 0, sTasarruf: 0, mTasarruf: 0, cekTasarruf: 0, otoAlim: 0 };
}

function ofisDurumBos() {
  const dep = {};
  for (const id of OFIS_DEP_SIRA) dep[id] = { acik: false, uzman: null, adaylar: [], adayGun: 0 };
  return {
    kurulu: true, kurGun: S.gun, dep,
    ted: 'dengeli',                                  // tedarikçi seçimi (Satın alma uzmanı varken geçerli)
    oto: JSON.parse(JSON.stringify(OTO_STOK_VARSAYILAN)),
    bekleyen: [],                                    // otomatik stok siparişleri: {gun, tur, n}
    ag: {},                                          // sektör ağları: {id: {bitis, acik}}
    ay: ayBos(), rapor: null
  };
}

// Aktif uzman (departman açık ve içinde biri var) → uzman nesnesi, yoksa null
function ofisUzman(id) {
  const d = S && S.ofis && S.ofis.dep && S.ofis.dep[id];
  return d && d.acik && d.uzman ? d.uzman : null;
}
const ofisSeviye = id => { const u = ofisUzman(id); return u ? u.seviye : 0; };
const ofisEtkiCarpan = id => { const u = ofisUzman(id); return u ? OFIS_KARAKTERLER[u.karakter].etki : 0; };
const ofisMaas = () => !(S && S.ofis) ? 0 : OFIS_DEP_SIRA.reduce((t, id) => t + (ofisUzman(id) ? ofisUzman(id).maas : 0), 0);
const ofisUzmanSayisi = () => OFIS_DEP_SIRA.filter(id => ofisUzman(id)).length;

function ofisUzmanMaas(depId, seviye, karakter) {
  return Math.round(SEVIYE_MAAS[seviye] * OFIS_DEPARTMANLARI[depId].maasCarpan * OFIS_KARAKTERLER[karakter].maas * sehir().maasCarpan / 100) * 100;
}

// ---------------------------------------------------------------------
// Kurulum, departman açma, işe alım
// ---------------------------------------------------------------------
function ofisKur() {
  if (ofisKurulu()) return;
  if (!ofisAcilabilir()) { toast('Önce büyüme kararını ver (Sanayi sitesi ya da dökümhane).', 'uyari'); return; }
  if (S.para < OFIS_KURULUM_UCRET) { toast('Ofis kurulumu ' + tl(OFIS_KURULUM_UCRET) + '.', 'uyari'); return; }
  paraEkle(-OFIS_KURULUM_UCRET);
  S.ofis = ofisDurumBos();
  bildir('Ofis bölümü kuruldu. Departmanları Ofis ekranından açabilirsin. Ofis kirası aylık +' + tl(OFIS_KIRA_EK) + '.', 'iyi', { git: { sekme: 'ofis' } });
  kaydet();
}

function ofisDepAc(id) {
  const def = OFIS_DEPARTMANLARI[id];
  if (!ofisKurulu() || !def || !def.hazir || S.ofis.dep[id].acik) return;
  if (S.para < def.ucret) { toast(def.ad + ' departmanı ' + tl(def.ucret) + '.', 'uyari'); return; }
  paraEkle(-def.ucret);
  S.ofis.dep[id].acik = true;
  ofisAdaylariYenile(id);
  bildir(def.ad + ' departmanı açıldı. Personel > Ofis ekranından uzman işe al.', 'iyi', { git: { sekme: 'personel' } });
  kaydet();
}

function ofisAdayUret(depId) {
  const seviye = sec(OFIS_ADAY_SEVIYE), karakter = sec(Object.keys(OFIS_KARAKTERLER));
  return { id: yeniId(), ad: sec(ISIMLER), seviye, karakter, maas: ofisUzmanMaas(depId, seviye, karakter) };
}
function ofisAdaylariYenile(id) {
  const d = S.ofis.dep[id];
  d.adaylar = [ofisAdayUret(id), ofisAdayUret(id), ofisAdayUret(id)];
  d.adayGun = S.gun;
}

function ofisIseAl(depId, adayId) {
  const d = ofisKurulu() && S.ofis.dep[depId];
  if (!d || !d.acik || d.uzman) return;
  const a = d.adaylar.find(x => x.id === adayId);
  if (!a) return;
  d.uzman = { id: a.id, ad: a.ad, seviye: a.seviye, xp: SEVIYE_XP[a.seviye], karakter: a.karakter, maas: a.maas, basGun: S.gun };
  d.adaylar = [];
  bildir(a.ad + ' ' + OFIS_DEPARTMANLARI[depId].ad + ' departmanında işe başladı (' + OFIS_KARAKTERLER[a.karakter].ad + ', seviye ' + a.seviye + '). Aylık ' + tl(a.maas) + '.', 'iyi');
  kaydet();
}

function ofisCikar(depId) {
  const d = ofisKurulu() && S.ofis.dep[depId];
  if (!d || !d.uzman) return;
  bildir(d.uzman.ad + ' ' + OFIS_DEPARTMANLARI[depId].ad + ' departmanından ayrıldı.', 'bilgi');
  d.uzman = null;
  ofisAdaylariYenile(depId);
  kaydet();
}

// ---------------------------------------------------------------------
// SATIN ALMA
// ---------------------------------------------------------------------
function ofisIndirim() {
  const sv = ofisSeviye('satinalma');
  if (!sv) return 0;
  const e = OFIS_ETKI.satinalma;
  return sinirla(e.indirim[sv] * ofisEtkiCarpan('satinalma'), e.min, e.max);
}
const ofisTedarikci = () => ofisUzman('satinalma') ? TEDARIKCILER[S.ofis.ted] || TEDARIKCILER.dengeli : null;

// Uç, parça malzemesi ve döküm hammaddesinin net fiyatı (uzman yoksa değişmez)
function satinAlmaFiyat(taban) {
  const t = ofisTedarikci();
  if (!t) return taban;
  const net = taban * (1 - ofisIndirim()) * t.fiyat;
  S.ofis.ay.sTasarruf += taban - net;
  return net;
}

// Program yüklenince malzeme geç gelebilir: makine bekler
function malzemeGecikme(m, o) {
  const t = ofisTedarikci();
  if (!t || !t.gecikme || !m || !sansli(t.gecikme)) return;
  const saat = rastgeleTam(t.saat[0], t.saat[1]);
  m.durSaat = Math.max(m.durSaat || 0, saat); m.durSebep = 'Malzeme bekleniyor';
  bildir(m.ad + ': ' + TEDARIKCILER[S.ofis.ted].ad.toLowerCase() + ' tedarikçi malzemeyi geç getirdi, ' + saat + ' saat beklenecek.', 'uyari', { git: { sekme: 'atolye', makine: m.id } });
}

function tedarikciSec(id) { if (ofisUzman('satinalma') && TEDARIKCILER[id]) { S.ofis.ted = id; kaydet(); } }
function otoStokDegistir() { if (ofisUzman('satinalma')) { S.ofis.oto.acik = !S.ofis.oto.acik; kaydet(); } }
function otoStokAyar(tur, alan, d) {
  const o = S.ofis.oto[tur];
  if (!o) return;
  if (alan === 'alt') o.alt = sinirla(o.alt + d, 0, 20);
  else o.adet = sinirla(o.adet + d, 1, 30);
  kaydet();
}

// Günlük: gelen siparişleri stoğa ekle; stok alt sınırın altındaysa yeni sipariş ver
function otoStokGunluk() {
  const O = S.ofis;
  for (const b of O.bekleyen.filter(x => S.gun >= x.gun)) { S.stok[b.tur] += b.n; bildir(b.n + ' adet ' + UCLAR[b.tur].ad.toLowerCase() + ' depoya geldi (otomatik stok).', 'bilgi'); }
  O.bekleyen = O.bekleyen.filter(x => S.gun < x.gun);
  const t = ofisTedarikci();
  if (!t || !O.oto.acik) return;
  for (const tur of ['ucuz', 'pahali']) {
    const ayar = O.oto[tur];
    const yolda = O.bekleyen.filter(x => x.tur === tur).reduce((a, x) => a + x.n, 0);
    if (!ayar.adet || S.stok[tur] + yolda > ayar.alt) continue;
    const taban = UCLAR[tur].fiyat * ayar.adet, net = Math.round(satinAlmaFiyat(taban));
    if (S.para < net + 2000) { bildir('Otomatik stok: ' + UCLAR[tur].ad.toLowerCase() + ' siparişi için kasa yetmedi.', 'uyari', { git: { sekme: 'ofis' } }); continue; }
    paraEkle(-net);
    O.bekleyen.push({ gun: S.gun + t.teslim, tur, n: ayar.adet });
    O.ay.otoAlim += net;
  }
}

// ---------------------------------------------------------------------
// SATIŞ
// ---------------------------------------------------------------------
function ofisSatisDeger(alan) {
  const sv = ofisSeviye('satis');
  return sv ? OFIS_ETKI.satis[alan][sv] : (alan === 'proje' ? 1 : 0);
}
const satisTeklifEk = () => { const sv = ofisSeviye('satis'); return sv ? Math.round(OFIS_ETKI.satis.teklifEk[sv] * ofisEtkiCarpan('satis')) : 0; };
const satisAdetEk = () => ofisSatisDeger('adetEk') * (ofisEtkiCarpan('satis') || 0);
const satisPazarlikEk = () => ofisSatisDeger('pazarlik') * (ofisEtkiCarpan('satis') || 0);
const satisProjeCarpan = () => { const c = ofisSatisDeger('proje'); return 1 + (c - 1) * (ofisEtkiCarpan('satis') || 0); };

const agAcik = id => !!(S.ofis && S.ofis.ag[id] && S.ofis.ag[id].acik);
function agEngeli(id) {
  const a = SEKTOR_AGLARI[id];
  if (!ofisUzman('satis')) return 'Satış departmanında uzman olmalı.';
  if (S.ofis.ag[id]) return S.ofis.ag[id].acik ? 'Zaten açık.' : 'Kuruluyor.';
  if (ofisSeviye('satis') < a.minSeviye) return 'Satış uzmanı en az seviye ' + a.minSeviye + ' olmalı.';
  if (S.para < a.ucret) return 'Açılış ücreti ' + tl(a.ucret) + '.';
  return null;
}
function agAc(id) {
  const e = agEngeli(id);
  if (e) { toast(e, 'uyari'); return; }
  const a = SEKTOR_AGLARI[id];
  paraEkle(-a.ucret);
  S.ofis.ag[id] = { bitis: S.gun + a.gun, acik: false };
  bildir(a.ad + ' müşteri ağı kuruluyor: ' + a.gun + ' gün sonra o sektörden teklifler gelmeye başlar.', 'iyi');
  kaydet();
}
// teklifUret için: açık ağlardan birini (olasılıkla) seç, o ağın bir parçasını döndür
function ofisAgSec(kilitsiz) {
  if (!S.ofis) return null;
  const aciklar = Object.keys(S.ofis.ag).filter(id => S.ofis.ag[id].acik && !(kilitsiz && SEKTOR_AGLARI[id].sertifika));
  if (!aciklar.length || !sansli(Math.min(0.6, aciklar.length * SEKTOR_AG_PAYI))) return null;
  const id = sec(aciklar), a = SEKTOR_AGLARI[id];
  return { id, def: a, parca: Object.assign({ minItibar: 0, sertifika: a.sertifika, musteriler: a.musteriler }, sec(a.parcalar)) };
}

// ---------------------------------------------------------------------
// MUHASEBE
// ---------------------------------------------------------------------
function muhasebeOran(alan) {
  const sv = ofisSeviye('muhasebe');
  if (!sv) return 0;
  const e = OFIS_ETKI.muhasebe, k = ofisEtkiCarpan('muhasebe');
  const v = e[alan][sv] * k;
  return alan === 'tasarruf' ? sinirla(v, e.min, e.max) : Math.min(v, 0.4);
}
function muhasebeTasarruf(gerekli) {
  const t = Math.round(gerekli * muhasebeOran('tasarruf') / 10) * 10;
  if (t > 0) S.ofis.ay.mTasarruf += t;
  return t;
}
const krediFaizCarpan = () => 1 - muhasebeOran('faiz');
const cekKesintiCarpan = () => 1 - muhasebeOran('cek');

// ---------------------------------------------------------------------
// Gelir kaydı ve ay sonu raporu
// ---------------------------------------------------------------------
function ofisGelir(tur, tutar, o) {
  if (!S.ofis) return;
  const ay = S.ofis.ay;
  ay[tur] += tutar;
  if (o && o.satisPay) ay.satisEk += Math.round(o.satisPay * (tutar / Math.max(1, o.fiyat)));
}

function ofisAyKapat(maasToplam) {
  const O = S.ofis;
  if (!O) return;
  const ay = O.ay, ofisMaliyet = ofisMaas() + OFIS_KIRA_EK;
  const satisKar = Math.round(ay.satisEk * SATIS_KAR_ORANI);
  const net = Math.round(ay.sTasarruf) + ay.mTasarruf + ay.cekTasarruf + satisKar - ofisMaliyet;
  O.rapor = { gun: S.gun, cnc: Math.round(ay.cnc), dokum: Math.round(ay.dokum), paket: Math.round(ay.paket), satisEk: ay.satisEk, satisKar,
    sTasarruf: Math.round(ay.sTasarruf), mTasarruf: ay.mTasarruf, cekTasarruf: ay.cekTasarruf, ofisMaliyet, net, uzman: ofisUzmanSayisi() };
  O.ay = ayBos();
  if (ofisUzman('muhasebe')) bildir('Ay sonu raporu hazır: ofis bu ay ' + (net >= 0 ? tl(net) + ' kazandırdı' : tl(-net) + ' zarar ettirdi') + '.', net >= 0 ? 'bilgi' : 'uyari', { git: { sekme: 'ofis' } });
}

// ---------------------------------------------------------------------
// Günlük işler (yeniGun içinden)
// ---------------------------------------------------------------------
function ofisGunluk() {
  const O = S.ofis;
  if (!O || !O.kurulu) return;
  for (const id of OFIS_DEP_SIRA) {
    const d = O.dep[id];
    if (!d.acik) continue;
    const u = d.uzman;
    if (u) {                                          // tecrübe kazanır, seviye atlayınca maaşı artar
      u.xp += OFIS_XP_GUN;
      if (u.seviye < MAX_SEVIYE && u.xp >= SEVIYE_XP[u.seviye + 1]) {
        u.seviye++; u.maas = ofisUzmanMaas(id, u.seviye, u.karakter);
        bildir(u.ad + ' (' + OFIS_DEPARTMANLARI[id].ad + ') seviye ' + u.seviye + ' oldu. Maaşı ' + tl(u.maas) + '.', 'iyi');
      }
    } else if (!d.adaylar.length || S.gun - d.adayGun >= OFIS_ADAY_YENILE_GUN) ofisAdaylariYenile(id);
  }
  for (const id of Object.keys(O.ag)) {              // ağ kurulumu bitti mi
    const a = O.ag[id];
    if (!a.acik && S.gun >= a.bitis) { a.acik = true; bildir(SEKTOR_AGLARI[id].ad + ' müşteri ağı açıldı: yeni sektör teklifleri geliyor.', 'iyi', { git: { sekme: 'siparis' } }); }
  }
  otoStokGunluk();
}

// ---------------------------------------------------------------------
// Nakit akış tahmini (60 gün)
// ---------------------------------------------------------------------
function nakitAkis60() {
  const N = 60, gun = [];
  for (let i = 0; i < N; i++) gun.push({ kesin: 0, tahmin: 0, gider: 0 });
  const yer = g => g - S.gun;
  for (const c of S.cekler) { const i = yer(c.vade); if (i >= 0 && i < N) gun[i].kesin += c.tutar; }
  for (const o of S.siparisler.aktif) {
    if (o.projeId) continue;
    const i = yer(Math.max(S.gun, o.sonGun) + (o.vade || 0));
    if (i >= 0 && i < N) gun[i].tahmin += o.fiyat;
  }
  const maas = S.personel.reduce((t, p) => t + maasEf(p), 0) + ekMaas() + kira();
  let kalanTaksit = S.borclar.filter(b => b.tur === 'kredi').map(b => ({ t: b.taksit, n: b.kalanTaksit }));
  for (let i = maasaKalan(); i < N; i += AYAR.odemeDongusu) {
    let tk = 0; kalanTaksit.forEach(k => { if (k.n > 0) { tk += k.t; k.n--; } });
    gun[i].gider += maas * (1 - muhasebeOran('tasarruf')) + tk;
  }
  for (const b of S.borclar.filter(x => x.tur === 'haci')) { const i = yer(b.vade); if (i >= 0 && i < N) gun[i].gider += b.tutar; }
  return gun;
}

// =====================================================================
// Arayüz parçaları (ui.js içindeki sayfalar bunları çağırır)
// =====================================================================
const OFIS_TEMA = { satinalma: 'Uç ve malzeme fiyatı', satis: 'Teklif, sipariş ve müşteri', muhasebe: 'Gider, kredi ve nakit akışı' };
const yuzdeYaz = x => '%' + +(x * 100).toFixed(1);

function ofisUzmanKarti(id, uzman) {
  const k = OFIS_KARAKTERLER[uzman.karakter], d = OFIS_DEPARTMANLARI[id];
  const pct = uzman.seviye >= MAX_SEVIYE ? 100 : Math.round(sinirla((uzman.xp - SEVIYE_XP[uzman.seviye]) / (SEVIYE_XP[uzman.seviye + 1] - SEVIYE_XP[uzman.seviye]), 0, 1) * 100);
  return '<div class="kart bolum-ofis"><div class="kart-ust"><div><h3>' + uzman.ad + '</h3><div class="alt">' + d.rol + '</div></div><div class="fiyat" style="font-size:15px">' + tl(uzman.maas) + '/ay</div></div>' +
    '<div class="etiketler">' + bolumEt('ofis', d.ad) + '<span class="et sari">Seviye ' + uzman.seviye + '</span><span class="et">' + k.ad + '</span></div>' +
    '<div class="alt">' + k.aciklama + '</div>' +
    '<div><div class="enerji-et"><span>Tecrübe</span><span>%' + pct + '</span></div><div class="cubuk"><i style="width:' + pct + '%"></i></div></div>' +
    '<div class="butonlar"><button class="btn tehlike" data-act="oficikar" data-id="' + id + '">İşten çıkar</button></div></div>';
}

// Personel > Ofis sekmesi
function ofisPersonelBolumu() {
  if (!ofisKurulu()) {
    return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Ofis</h3><span class="et">Kurulu değil</span></div>' +
      '<div class="alt">' + (ofisAcilabilir() ? 'Ofis bölümünü Ofis ekranından kur (' + tl(OFIS_KURULUM_UCRET) + '). Ardından departmanları açıp uzman işe alabilirsin.' : 'Ofis bölümü büyüme kararından sonra (Sanayi sitesi ya da dökümhane) açılır.') + '</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="gitofis">Ofis ekranına git</button></div></div>';
  }
  let h = '';
  for (const id of OFIS_DEP_SIRA) {
    const d = S.ofis.dep[id], def = OFIS_DEPARTMANLARI[id];
    h += '<div class="alt-baslik">' + def.ad + '</div>';
    if (!d.acik) { h += '<div class="bos-mesaj">Departman kapalı. Ofis ekranından aç (' + tl(def.ucret) + ').</div>'; continue; }
    if (d.uzman) { h += ofisUzmanKarti(id, d.uzman); continue; }
    h += d.adaylar.map(a => {
      const k = OFIS_KARAKTERLER[a.karakter];
      return '<div class="kart"><div class="kart-ust"><div><h3>' + a.ad + '</h3><div class="alt">' + def.rol + ' adayı</div></div><div class="fiyat" style="font-size:15px">' + tl(a.maas) + '/ay</div></div>' +
        '<div class="etiketler"><span class="et sari">Seviye ' + a.seviye + '</span><span class="et">' + k.ad + '</span></div><div class="alt">' + k.aciklama + '</div>' +
        '<div class="butonlar"><button class="btn birincil" data-act="ofisise" data-id="' + a.id + '" data-dep="' + id + '">İşe al</button></div></div>';
    }).join('') || '<div class="bos-mesaj">Şu an aday yok.</div>';
  }
  return h;
}

function nakitAkisKarti() {
  const gun = nakitAkis60(), B = 12, w = 342;
  const kova = []; let kasa = S.para, enDusuk = kasa, enDusukGun = 0, topG = 0, topGid = 0;
  for (let b = 0; b < B; b++) {
    const x = { kesin: 0, tahmin: 0, gider: 0 };
    for (let i = b * 5; i < b * 5 + 5; i++) { x.kesin += gun[i].kesin; x.tahmin += gun[i].tahmin; x.gider += gun[i].gider; kasa += gun[i].kesin + gun[i].tahmin - gun[i].gider; if (kasa < enDusuk) { enDusuk = kasa; enDusukGun = i + 1; } }
    x.kasa = kasa; kova.push(x); topG += x.kesin + x.tahmin; topGid += x.gider;
  }
  const mx = Math.max(1, ...kova.map(x => Math.max(x.kesin + x.tahmin, x.gider)));
  const bw = (w - 20) / B, ust = 70;
  let svg = '<line x1="10" x2="' + (w - 10) + '" y1="' + ust + '" y2="' + ust + '" stroke="#3A3631"/>';
  kova.forEach((x, b) => {
    const gx = 10 + b * bw + 2, gw = bw - 4, hK = x.kesin / mx * 62, hT = x.tahmin / mx * 62, hG = x.gider / mx * 62;
    svg += '<rect x="' + gx + '" y="' + (ust - hK) + '" width="' + gw + '" height="' + hK + '" fill="#7BD88F"/>' +
      '<rect x="' + gx + '" y="' + (ust - hK - hT) + '" width="' + gw + '" height="' + hT + '" fill="#7BD88F" opacity=".4"/>' +
      '<rect x="' + gx + '" y="' + ust + '" width="' + gw + '" height="' + hG + '" fill="#E5484D"/>';
  });
  const ks = kova.map(x => x.kasa).concat([S.para]), kmin = Math.min(0, ...ks), kmax = Math.max(1, ...ks), y0 = 160, kh = 52;
  const ky = v => y0 + kh - (v - kmin) / (kmax - kmin) * kh;
  let pts = 'M10 ' + ky(S.para).toFixed(1);
  kova.forEach((x, b) => { pts += ' L' + (10 + (b + 1) * bw).toFixed(1) + ' ' + ky(x.kasa).toFixed(1); });
  svg += '<text x="10" y="12" font-size="9" fill="#B8AFA3">Gelir ↑ · Gider ↓ (5 günlük)</text>' +
    '<line x1="10" x2="' + (w - 10) + '" y1="' + ky(0).toFixed(1) + '" y2="' + ky(0).toFixed(1) + '" stroke="#E5484D" stroke-dasharray="3 3" opacity=".6"/>' +
    '<path d="' + pts + '" fill="none" stroke="#F5B83D" stroke-width="2"/>' +
    '<text x="10" y="' + (y0 - 4) + '" font-size="9" fill="#B8AFA3">Tahmini kasa</text>';
  [0, 15, 30, 45, 60].forEach(g => { svg += '<text x="' + Math.min(w - 14, Math.max(10, 10 + g / 5 * bw)) + '" y="228" font-size="8" fill="#B8AFA3" text-anchor="' + (g === 0 ? 'start' : g === 60 ? 'end' : 'middle') + '">' + (g ? g + '. gün' : 'bugün') + '</text>'; });
  const s = (a, b, sinif) => '<div class="satir"><span>' + a + '</span><b class="' + (sinif || '') + '">' + b + '</b></div>';
  return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Nakit akışı · 60 gün</h3><span class="et sari">Tahmin</span></div>' +
    '<svg viewBox="0 0 ' + w + ' 234" style="width:100%;height:auto;display:block" aria-label="60 günlük nakit akış tahmini">' + svg + '</svg>' +
    '<div class="alt">Açık yeşil: teslim edilirse gelecek tahmini ödemeler. Koyu yeşil: çek vadeleri. Kırmızı: maaş, kira, taksit.</div>' +
    s('Beklenen gelir', tl(topG)) + s('Beklenen gider', tl(topGid)) + s('60 gün sonu kasa (tahmin)', tl(kasa), kasa < 0 ? 'kotu' : 'iyi') +
    s('En düşük kasa', tl(enDusuk) + (enDusukGun ? ' · ' + enDusukGun + '. gün' : ''), enDusuk < 0 ? 'kotu' : '') + '</div>';
}

function ofisRaporKarti() {
  const r = S.ofis.rapor;
  const s = (a, b, sinif) => '<div class="satir"><span>' + a + '</span><b class="' + (sinif || '') + '">' + b + '</b></div>';
  if (!r) return '<div class="kart bolum-ofis"><h3>Ay sonu raporu</h3><div class="bos-mesaj">İlk rapor bir sonraki maaş gününde hazırlanır.</div></div>';
  return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Ay sonu raporu</h3><span class="et">Gün ' + r.gun + '</span></div>' +
    '<div class="alt-baslik">Bölümlerin cirosu</div>' +
    s('Talaşlı İmalat', tl(r.cnc)) + (S.dokum ? s('Dökümhane', tl(r.dokum)) + s('Paket işler (döküm + işleme)', tl(r.paket)) : '') +
    '<div class="alt-baslik">Ofisin katkısı</div>' +
    s('Satın alma tasarrufu', tl(r.sTasarruf), r.sTasarruf < 0 ? 'kotu' : '') + s('Muhasebe tasarrufu', tl(r.mTasarruf)) + s('Çek bozdurma tasarrufu', tl(r.cekTasarruf)) +
    s('Satışın ek cirosu', tl(r.satisEk)) + s('Satışın tahmini kârı (%' + Math.round(SATIS_KAR_ORANI * 100) + ')', tl(r.satisKar)) +
    s('Ofis maliyeti (maaş + kira)', '-' + tl(r.ofisMaliyet), 'kotu') +
    '<div class="satir toplam"><span>Ofisin net katkısı</span><b class="' + (r.net >= 0 ? 'iyi' : 'kotu') + '">' + (r.net >= 0 ? '+' : '-') + tl(Math.abs(r.net)) + '</b></div>' +
    '<div class="alt">Tasarruflar ve satış kârı tahminidir; asıl kâr üretimde olur.</div></div>';
}

function ofisKartlari() {
  if (!ofisKurulu()) {
    if (!ofisAcilabilir()) return '';
    return '<div class="kart bolum-ofis">' + ART.ofisResim() + '<div class="kart-ust"><div><h3>Ofis bölümü</h3><div class="alt">Satın alma, satış ve muhasebe departmanları için ofis kur. Ofis kirası aylık +' + tl(OFIS_KIRA_EK) + ', her uzmanın maaşı ayrıca ödenir. Departmanlar her durumda kazandırmaz: küçük işletmede maaşı çıkarmayabilir.</div></div><div class="fiyat" style="font-size:15px">' + tl(OFIS_KURULUM_UCRET) + '</div></div>' +
      '<div class="butonlar"><button class="btn ' + (S.para >= OFIS_KURULUM_UCRET ? 'birincil' : 'pasif') + '" data-act="ofiskur">Ofis bölümü kur</button></div></div>';
  }
  const O = S.ofis;
  const s = (a, b, sinif) => '<div class="satir"><span>' + a + '</span><b class="' + (sinif || '') + '">' + b + '</b></div>';
  let h = '<div class="kart bolum-ofis">' + ART.ofisResim() + '<div class="kart-ust"><div><h3>Ofis bölümü</h3><div class="alt">' + ofisUzmanSayisi() + ' uzman · aylık ' + tl(ofisMaas() + OFIS_KIRA_EK) + ' (maaş + ofis kirası)</div></div><span class="et iyi">Kurulu</span></div></div>';
  for (const id of OFIS_DEP_SIRA) {
    const d = O.dep[id], def = OFIS_DEPARTMANLARI[id], u = d.uzman;
    h += '<div class="kart bolum-ofis ' + (u ? 'vurgulu' : '') + '"><div class="kart-ust"><div><h3>' + def.ad + '</h3><div class="alt">' + OFIS_TEMA[id] + '</div></div><span class="et ' + (u ? 'iyi' : '') + '">' + (!d.acik ? 'Kapalı' : u ? u.ad + ' · sev. ' + u.seviye : 'Uzman yok') + '</span></div>' +
      '<div class="alt">' + def.ozet + '</div>';
    if (!d.acik) h += '<div class="butonlar"><button class="btn ' + (S.para >= def.ucret ? 'birincil' : 'pasif') + '" data-act="ofisdepac" data-id="' + id + '">Departmanı aç · ' + tl(def.ucret) + '</button></div>';
    else if (!u) h += '<div class="butonlar"><button class="btn birincil" data-act="gitofispers">Uzman işe al (Personel)</button></div>';
    else if (id === 'satinalma') {
      h += s('Fiyat indirimi', yuzdeYaz(ofisIndirim())) + s('Bu ay net tasarruf', tl(O.ay.sTasarruf), O.ay.sTasarruf < 0 ? 'kotu' : 'iyi') +
        '<div class="alt-baslik">Tedarikçi</div>' +
        Object.entries(TEDARIKCILER).map(([k, t]) => '<button class="secenek ' + (O.ted === k ? 'secili' : '') + '" data-act="tedsec" data-id="' + k + '"><div><b>' + t.ad + '</b><small>' + t.aciklama + '</small></div><b>' + (O.ted === k ? 'Seçili' : '') + '</b></button>').join('') +
        '<div class="alt-baslik">Otomatik uç stoğu</div>' +
        '<div class="alt">Stok alt sınıra inince kendisi sipariş verir (teslim ' + TEDARIKCILER[O.ted].teslim + ' gün). Malzeme parça başına alındığı için ayrı stok tutulmaz; fiyat indirimi onlara da uygulanır.</div>' +
        ['ucuz', 'pahali'].map(t => '<div class="satir" style="flex-wrap:wrap"><span>' + UCLAR[t].ad + ' · stok ' + S.stok[t] + (O.bekleyen.some(x => x.tur === t) ? ' (yolda ' + O.bekleyen.filter(x => x.tur === t).reduce((a, x) => a + x.n, 0) + ')' : '') + '</span>' +
          '<span class="adim"><button class="btn kucuk" data-act="otoayar" data-tur="' + t + '" data-alan="alt" data-d="-1">-</button> alt ' + O.oto[t].alt + ' <button class="btn kucuk" data-act="otoayar" data-tur="' + t + '" data-alan="alt" data-d="1">+</button> · ' +
          '<button class="btn kucuk" data-act="otoayar" data-tur="' + t + '" data-alan="adet" data-d="-1">-</button> sipariş ' + O.oto[t].adet + ' <button class="btn kucuk" data-act="otoayar" data-tur="' + t + '" data-alan="adet" data-d="1">+</button></span></div>').join('') +
        '<div class="butonlar"><button class="btn ' + (O.oto.acik ? 'tehlike' : 'birincil') + '" data-act="otostok">' + (O.oto.acik ? 'Otomatik stoğu kapat' : 'Otomatik stoğu aç') + '</button></div>';
    } else if (id === 'satis') {
      h += s('Günlük ek teklif', '+' + satisTeklifEk()) + s('Sipariş büyüklüğü', '+' + yuzdeYaz(satisAdetEk())) + s('Pazarlık başarısı', '+' + yuzdeYaz(satisPazarlikEk())) + s('Büyük proje teklifi sıklığı', '×' + satisProjeCarpan().toFixed(2)) +
        s('Bu ay satışın ek cirosu', tl(O.ay.satisEk)) +
        '<div class="alt-baslik">Sektör müşteri ağları</div>' +
        Object.entries(SEKTOR_AGLARI).map(([k, a]) => {
          const g = O.ag[k], e = g ? null : agEngeli(k);
          return '<div class="satir" style="flex-wrap:wrap"><span><b>' + a.ad + '</b> · ' + (g ? (g.acik ? 'açık' : (g.bitis - S.gun) + ' gün sonra açılır') : 'Satış sev. ' + a.minSeviye + '+' + (a.sertifika ? ' · sertifikalı' : '')) + '</span>' +
            (g ? '<b class="' + (g.acik ? 'iyi' : '') + '">' + (g.acik ? 'Aktif' : 'Kuruluyor') + '</b>' : '<button class="btn kucuk ' + (e ? 'pasif' : 'birincil') + '" data-act="agac" data-id="' + k + '">' + tl(a.ucret) + ' · ' + a.gun + ' günde aç</button>') +
            (!g && e ? '<div class="alt" style="flex:1 1 100%">' + e + '</div>' : '') + '</div>';
        }).join('');
    } else if (id === 'muhasebe') {
      h += s('Aylık gider tasarrufu', yuzdeYaz(muhasebeOran('tasarruf'))) + s('Kredi faizi indirimi', yuzdeYaz(muhasebeOran('faiz'))) + s('Çek bozdurma kesintisi indirimi', yuzdeYaz(muhasebeOran('cek'))) +
        s('Bu ay tasarruf', tl(O.ay.mTasarruf + O.ay.cekTasarruf));
    }
    h += '</div>';
  }
  if (ofisUzman('muhasebe')) h += nakitAkisKarti() + ofisRaporKarti();
  return h;
}
