'use strict';
/* =====================================================================
   ofis.js — Ofis bölümü ve departmanları (Satın alma, Satış, Muhasebe).
   Büyüme kararından sonra açılır. Etki tabloları data.js'te (OFIS_ETKI vb.).
   ===================================================================== */

const ofisAcilabilir = () => !!(S.sanayi || S.dokum);
const ofisKurulu = () => !!(S && S.ofis && S.ofis.kurulu);
const ofisKira = () => ofisKurulu() ? OFIS_KIRA_EK + DEPO_SEVIYELERI[S.ofis.depo || 0].kira : 0;
const OFIS_DEP_SIRA = ['satinalma', 'satis', 'muhasebe', 'arge', 'tasarim', 'disticaret', 'ik'];
// Tesis ofisi: yerel departmanlar her tesiste ayrı (şubede S.yerOfis), merkez departmanları ortak (S.ofis)
const OFIS_YEREL = ['satis', 'satinalma', 'ik'];
const OFIS_MERKEZ = ['muhasebe', 'arge', 'tasarim', 'disticaret'];
const OFIS_MUDURSUZ_VERIM = 0.6;                  // şube müdürü yokken yerel departmanlar merkezden yönetilir: verim düşer
const OFIS_SUBE_UCRET_ORAN = 0.5;                 // şubede yerel departman açılış ücreti oranı
const ofisYerelMi = id => OFIS_YEREL.includes(id);
const subeOfisiMi = () => typeof SUBE_CUR !== 'undefined' && SUBE_CUR !== 'ana' && !!(S && S.subeler);
const ofisBuTesiste = id => !subeOfisiMi() || ofisYerelMi(id);
function yerOfis() {
  if (!S.yerOfis) S.yerOfis = { dep: {}, kurGun: S.gun };
  for (const id of OFIS_YEREL) if (!S.yerOfis.dep[id]) S.yerOfis.dep[id] = { acik: false, uzman: null, ekip: [], adaylar: [], adayGun: 0 };
  return S.yerOfis;
}
const depKonteyner = id => (subeOfisiMi() && ofisYerelMi(id)) ? yerOfis().dep[id] : (S && S.ofis && S.ofis.dep && S.ofis.dep[id]);
const sehirMudurVar = () => !!(S.sorumlu && S.sorumlu.mudur);

function ayBos() {
  return { cnc: 0, dokum: 0, paket: 0, satisEk: 0, sTasarruf: 0, mTasarruf: 0, cekTasarruf: 0, otoAlim: 0, tasarimEk: 0, ihr: 0, ihrEk: 0, komisyon: 0, cekRisk: 0 };
}

function ofisDurumBos() {
  const dep = {};
  for (const id of OFIS_DEP_SIRA) dep[id] = { acik: false, uzman: null, ekip: [], adaylar: [], adayGun: 0 };
  return {
    kurulu: true, kurGun: S.gun, dep,
    ted: 'dengeli',                                  // tedarikçi seçimi (Satın alma uzmanı varken geçerli)
    oto: JSON.parse(JSON.stringify(OTO_STOK_VARSAYILAN)),
    bekleyen: [],                                    // otomatik stok siparişleri: {gun, tur, n}
    ag: {},                                          // sektör ağları: {id: {bitis, acik}}
    mstok: 0, depo: 0,                               // toplu alım malzeme stoğu (nominal TL) ve depo seviyesi
    arge: { biten: {}, aktif: null },
    ay: ayBos(), rapor: null
  };
}

// Eski kayıtlar: sonradan eklenen alanları tamamla
function ofisGuncelle() {
  const O = S.ofis;
  if (!O) return;
  for (const id of OFIS_DEP_SIRA) { if (!O.dep[id]) O.dep[id] = { acik: false, uzman: null, ekip: [], adaylar: [], adayGun: 0 }; if (!O.dep[id].ekip) O.dep[id].ekip = []; }
  if (!O.arge) O.arge = { biten: {}, aktif: null };
  O.mstok = O.mstok || 0; O.depo = O.depo || 0;
  O.ay = Object.assign(ayBos(), O.ay);
}

// Aktif uzman (departman açık ve içinde biri var) → uzman nesnesi, yoksa null
// Departmandaki tüm uzmanlar (AR-GE'de ekip, diğerlerinde tek kişi)
function depUzmanlar(id) {
  const d = depKonteyner(id);
  if (!d || !d.acik) return [];
  return id === 'arge' ? d.ekip : (d.uzman ? [d.uzman] : []);
}
// Aktif uzman (AR-GE'de en kıdemlisi)
function ofisUzman(id) {
  const l = depUzmanlar(id);
  return l.length ? l.reduce((a, b) => b.seviye > a.seviye ? b : a) : null;
}
const ofisSeviye = id => { const u = ofisUzman(id); return u ? u.seviye : 0; };
const ofisEtkiCarpan = id => { const u = ofisUzman(id); return u ? OFIS_KARAKTERLER[u.karakter].etki * ((subeOfisiMi() && ofisYerelMi(id) && !sehirMudurVar()) ? OFIS_MUDURSUZ_VERIM : 1) : 0; };
const merkezUzmanlar = id => { const d = S && S.ofis && S.ofis.dep && S.ofis.dep[id]; return (!d || !d.acik) ? [] : (id === 'arge' ? d.ekip : (d.uzman ? [d.uzman] : [])); };
const ofisMaas = () => !(S && S.ofis) ? 0 : OFIS_DEP_SIRA.reduce((t, id) => t + merkezUzmanlar(id).reduce((x, u) => x + u.maas, 0), 0);
const ofisUzmanSayisi = () => OFIS_DEP_SIRA.reduce((t, id) => t + merkezUzmanlar(id).length, 0);
// Şube tesisinin yerel ofis maaşı (tesis giderine yazılır; merkezin ofisMaas()'ına girmez)
const yerOfisMaas = () => (!subeOfisiMi() || !S.yerOfis) ? 0 : OFIS_YEREL.reduce((t, id) => { const d = S.yerOfis.dep[id]; return t + (d && d.acik && d.uzman ? d.uzman.maas : 0); }, 0);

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
  if (!ofisKurulu() || !def || !def.hazir) return;
  if (!ofisBuTesiste(id)) { toast(def.ad + ' merkez departmanı: Merkez ofisinden yönetilir.', 'uyari'); return; }
  const d0 = depKonteyner(id), ucret = subeOfisiMi() ? Math.round(def.ucret * OFIS_SUBE_UCRET_ORAN / 100) * 100 : def.ucret;
  if (!d0 || d0.acik) return;
  if (S.para < ucret) { toast(def.ad + ' departmanı ' + tl(ucret) + '.', 'uyari'); return; }
  paraEkle(-ucret);
  d0.acik = true;
  ofisAdaylariYenile(id);
  bildir(def.ad + ' departmanı açıldı. Personel > Ofis ekranından uzman işe al.', 'iyi', { git: { sekme: 'personel' } });
  kaydet();
}

function ofisAdayUret(depId) {
  const seviye = sec(OFIS_ADAY_SEVIYE), karakter = sec(Object.keys(OFIS_KARAKTERLER));
  return { id: yeniId(), ad: sec(ISIMLER), seviye, karakter, maas: ofisUzmanMaas(depId, seviye, karakter) };
}
function ofisAdaylariYenile(id) {
  const d = depKonteyner(id);
  d.adaylar = [ofisAdayUret(id), ofisAdayUret(id), ofisAdayUret(id)];
  d.adayGun = S.gun;
}

function ofisIseAl(depId, adayId) {
  const d = ofisKurulu() && ofisBuTesiste(depId) && depKonteyner(depId);
  if (!d || !d.acik || (depId !== 'arge' && d.uzman) || (depId === 'arge' && d.ekip.length >= ARGE_MAX_UZMAN)) return;
  const a = d.adaylar.find(x => x.id === adayId);
  if (!a) return;
  const u = { id: a.id, ad: a.ad, seviye: a.seviye, xp: SEVIYE_XP[a.seviye], karakter: a.karakter, maas: a.maas, basGun: S.gun };
  if (depId === 'arge') { d.ekip.push(u); d.adaylar = d.adaylar.filter(x => x.id !== a.id); }
  else { d.uzman = u; d.adaylar = []; }
  if (depId === 'muhasebe' && S.dis.musavir) { S.dis.musavir = false; bildir('Muhasebe uzmanı geldi: mali müşavir ile çalışma sona erdi.', 'bilgi'); }
  if (depId === 'satis' && S.dis.temsilci) { S.dis.temsilci = false; bildir('Satış uzmanı geldi: serbest satış temsilcisi ile çalışma sona erdi.', 'bilgi'); }
  bildir(a.ad + ' ' + OFIS_DEPARTMANLARI[depId].ad + ' departmanında işe başladı (' + OFIS_KARAKTERLER[a.karakter].ad + ', seviye ' + a.seviye + '). Aylık ' + tl(a.maas) + '.', 'iyi');
  kaydet();
}

function ofisCikar(depId, uid) {
  const d = ofisKurulu() && ofisBuTesiste(depId) && depKonteyner(depId);
  const u = d && (depId === 'arge' ? d.ekip.find(x => x.id === uid) : d.uzman);
  if (!u) return;
  bildir(u.ad + ' ' + OFIS_DEPARTMANLARI[depId].ad + ' departmanından ayrıldı.', 'bilgi');
  if (depId === 'arge') d.ekip = d.ekip.filter(x => x.id !== uid); else d.uzman = null;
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
  if (S && S.say) S.say.malzeme[1] += taban;
  const t = ofisTedarikci();
  if (!t) return taban;
  const net = taban * (1 - ofisIndirim()) * t.fiyat;
  S.ofis.ay.sTasarruf += taban - net;
  return net;
}

// Program yüklenince malzeme geç gelebilir: makine bekler
function malzemeGecikme(m, o) {
  const dg = daginiklik();
  if (m && dg.gecikme > 0 && sansli(dg.gecikme)) {            // dağınıklık: evrak/planlama gecikmesi
    m.durSaat = Math.max(m.durSaat || 0, DAGINIK.gecikmeSaat); m.durSebep = 'Planlama gecikmesi'; S.dag.gecikme++;
  }
  const t = ofisTedarikci();
  if (!t || !t.gecikme || !m || !sansli(t.gecikme)) return;
  const saat = rastgeleTam(t.saat[0], t.saat[1]);
  m.durSaat = Math.max(m.durSaat || 0, saat); m.durSebep = 'Malzeme bekleniyor';
  bildir(m.ad + ': ' + TEDARIKCILER[S.ofis.ted].ad.toLowerCase() + ' tedarikçi malzemeyi geç getirdi, ' + saat + ' saat beklenecek.', 'uyari', { git: { sekme: 'atolye', makine: m.id } });
}

function tedarikciSec(id) { if (ofisUzman('satinalma') && TEDARIKCILER[id]) { S.ofis.ted = id; kaydet(); } }
// ---- Tesis başına uç stoğu ----
// Her tesisin kendi stoğu (S.stok), kendi tüketimi, kendi sipariş ayarı ve yolda siparişleri var. Ana tesis eski alanları (S.ofis.oto / bekleyen) kullanır;
// şubeler S.ofis.otoT[sid] altında tutulur (ilk erişimde ana tesisin ayarından kopyalanır; eski kayıtlar bozulmaz). Masraf siparişin verildiği tesisin giderine yazılır.
const OTO_ACIL_FIYAT = 1.2;                                              // uzmansız acil alım: %20 pahalı
const OTO_GUN = 5, OTO_ACIL_GUN = 3, OTO_TAHMIN_GUN = 0.03;          // hedef stok günü, acil eşik günü, makine başına günlük uç (veri yokken tahmin)
function otoDurum(sid) {
  sid = sid || (typeof SUBE_CUR !== 'undefined' && SUBE_CUR) || 'ana';
  const O = S.ofis; if (!O) return null;
  O.tuk = O.tuk || {};
  const tuk = O.tuk[sid] || (O.tuk[sid] = { ema: { ucuz: 0, pahali: 0 }, n: 0, bugun: { ucuz: 0, pahali: 0 }, uyari: -99 });
  if (sid === 'ana') return { sid, oto: O.oto, bekleyen: O.bekleyen, tuk };
  O.otoT = O.otoT || {};
  if (!O.otoT[sid]) O.otoT[sid] = { oto: JSON.parse(JSON.stringify(O.oto)), bekleyen: [] };
  return { sid, oto: O.otoT[sid].oto, bekleyen: O.otoT[sid].bekleyen, tuk };
}
function ucTuket(tur) { const d = S.ofis && otoDurum(); if (d) d.tuk.bugun[tur] = (d.tuk.bugun[tur] || 0) + 1; }
const ucStokToplam = () => (S.stok.ucuz || 0) + (S.stok.pahali || 0);
// Günlük uç tüketimi (tür bazında): 7 günden az veri varsa makine sayısından tahmin
function ucGunluk(tur) {
  const d = otoDurum(); if (!d) return 0;
  const tah = S.makineler.length * OTO_TAHMIN_GUN * (tur === 'pahali' ? 0.3 : 0.7);
  return d.tuk.n >= 7 ? Math.max(d.tuk.ema[tur] || 0, tah * 0.2) : Math.max(d.tuk.ema[tur] || 0, tah);
}
const ucGunKaldi = () => { const g = ucGunluk('ucuz') + ucGunluk('pahali'); return g > 0 ? ucStokToplam() / g : 999; };
// Tesiste siparişi kim verir: yerel satın alma uzmanı, yoksa merkezin uzmanı (yalnız acil), yoksa kimse
function ucAlici() {
  if (ofisUzman('satinalma')) return 'yerel';
  if (subeOfisiMi() && merkezUzmanlar('satinalma').length) return 'merkez';
  return null;
}
function otoStokDegistir() { if (ucAlici()) { const d = otoDurum(); d.oto.acik = !d.oto.acik; kaydet(); } }
function otoStokAyar(tur, alan, d) {
  const o = otoDurum().oto[tur];
  if (!o) return;
  if (alan === 'alt') o.alt = sinirla(o.alt + d, 0, 20);
  else o.adet = sinirla(o.adet + d, 1, 30);
  kaydet();
}

// Günlük: gelen siparişleri stoğa ekle; stok alt sınırın altındaysa yeni sipariş ver
function otoStokGunluk() {
  const O = S.ofis, d = otoDurum();
  if (!O || !d) return;
  if (d.sid !== 'ana' && S.ayarlar && S.ayarlar.ucEski) return;                 // gizli: eski davranış (şubede otomatik uç yok), karşılaştırma testi için
  const sb = d.sid !== 'ana', on = sb ? subeAd(d.sid) + ' şubesi: ' : '';
  for (const b of d.bekleyen.filter(x => S.gun >= x.gun)) { S.stok[b.tur] += b.n; bildir(on + b.n + ' adet ' + UCLAR[b.tur].ad.toLowerCase() + ' depoya geldi (otomatik stok).', 'bilgi'); }
  const kal = d.bekleyen.filter(x => S.gun < x.gun); d.bekleyen.length = 0; d.bekleyen.push(...kal);
  for (const tur of ['ucuz', 'pahali']) { d.tuk.ema[tur] = d.tuk.n ? d.tuk.ema[tur] * 0.9 + d.tuk.bugun[tur] * 0.1 : d.tuk.bugun[tur]; d.tuk.bugun[tur] = 0; }
  d.tuk.n++;
  const kim = ucAlici(), yoldaT = d.bekleyen.reduce((a, x) => a + x.n, 0);
  // Uyarı: uç 3 gün içinde biter ve ondan önce gelecek sipariş yok
  const kalan = ucGunKaldi();
  if (kalan <= OTO_ACIL_GUN && S.gun - d.tuk.uyari >= 3 && !d.bekleyen.some(x => x.gun - S.gun <= kalan)) {
    d.tuk.uyari = S.gun;
    const ned = !kim ? ' (satın alma uzmanı yok: acil alım yapılacak)' : !d.oto.acik ? ' (otomatik stok kapalı)' : '';
    bildir(ucStokToplam() === 0 ? (sb ? subeAd(d.sid) + ' şubesinde uç stoğu bitti' : 'Uç stoğu bitti') + ned + '.' : (sb ? subeAd(d.sid) + ' şubesinde uç ' : 'Uç stoğu ') + (kalan < 1 ? 'bugün' : Math.ceil(kalan) + ' gün sonra') + ' bitecek' + ned + '.', 'uyari', { sev: 1, popup: false, git: { sekme: 'ofis' } });
  }
  if (kim && !d.oto.acik) return;
  const yerel = kim === 'yerel', acil = !kim;            // acil: hiçbir yerde satın alma uzmanı yok; vardiya sorumlusu / fabrika müdürü / patron %20 pahalıya alır
  const t = acil ? { teslim: 1 } : yerel ? ofisTedarikci() : subeIcinde('ana', () => ofisTedarikci());
  if (!t) return;
  for (const tur of ['ucuz', 'pahali']) {
    const ayar = d.oto[tur], g = ucGunluk(tur);
    const yolda = d.bekleyen.filter(x => x.tur === tur).reduce((a, x) => a + x.n, 0);
    const hedef = Math.ceil(g * OTO_GUN);                                     // 5 günlük ihtiyaç
    const esik = yerel ? Math.max(ayar.alt, hedef) : Math.ceil(g * OTO_ACIL_GUN);     // merkez yalnız acil (3 günlük) alım yapar
    if (!ayar.adet || S.stok[tur] + yolda > esik) continue;
    const adet = Math.max(ayar.adet, hedef);
    const taban = UCLAR[tur].fiyat * adet, net = Math.round(acil ? taban * OTO_ACIL_FIYAT : yerel ? satinAlmaFiyat(taban) : subeIcinde('ana', () => satinAlmaFiyat(taban)));
    if (S.para < net + 2000) { bildir(on + 'otomatik stok: ' + UCLAR[tur].ad.toLowerCase() + ' siparişi için kasa yetmedi.', 'uyari', { git: { sekme: 'ofis' } }); continue; }
    paraEkle(-net);                                                            // masraf bu tesisin giderine yazılır (subeGiderYaz SUBE_CUR)
    d.bekleyen.push({ gun: S.gun + t.teslim + (yerel ? 0 : 1), tur, n: adet });
    O.ay.otoAlim += net; d.tuk.harcama = (d.tuk.harcama || 0) + net;                 // tesise yazılan toplam uç masrafı
    if (acil) { const sr = (typeof gunduzSorumlu === 'function' && gunduzSorumlu()), kisi = sr ? 'Vardiya sorumlusu ' + sr.ad : (!sb && S.fm) ? 'Fabrika müdürü ' + S.fm.ad : 'Patron'; bildir(on + 'Satın alma uzmanı yok, acil alım yapıldı (pahalı): ' + kisi + ' ' + adet + ' adet ' + UCLAR[tur].ad.toLowerCase() + ' aldı (' + tl(net) + ', %' + Math.round((OTO_ACIL_FIYAT - 1) * 100) + ' pahalı).', 'uyari', { sev: 0, popup: false }); }
    else if (!yerel) bildir(on + 'satın alma uzmanı yok, merkez ' + adet + ' adet ' + UCLAR[tur].ad.toLowerCase() + ' acil sipariş etti (' + tl(net) + ').', 'bilgi', { sev: 0, popup: false });
  }
}
// Ofis > Satın alma: tesisin uç stoğu ve otomatik sipariş ayarı (her tesis ofisinde kendi stoğu)
function ucStokBlok() {
  const d = otoDurum(); if (!d) return '';
  const s = (a, b, sinif) => '<div class="satir"><span>' + a + '</span><b class="' + (sinif || '') + '">' + b + '</b></div>';
  const kim = ucAlici(), sb = d.sid !== 'ana', T = TEDARIKCILER[S.ofis.ted] || TEDARIKCILER.dengeli, kal = ucGunKaldi();
  const g = ucGunluk('ucuz') + ucGunluk('pahali');
  let h = '<div class="alt-baslik">' + (sb ? subeAd(d.sid) + ' uç stoğu' : 'Otomatik uç stoğu') + '</div>' +
    s('Stok', 'ucuz ' + S.stok.ucuz + ' · pahalı ' + S.stok.pahali + (d.bekleyen.length ? ' · yolda ' + d.bekleyen.reduce((a, x) => a + x.n, 0) : ''), kal <= OTO_ACIL_GUN ? 'kotu' : '') +
    (d.tuk.harcama ? s('Otomatik alım masrafı (toplam, bu tesisin gideri)', tl(d.tuk.harcama)) : '') + s('Günlük tüketim', '≈ ' + String(Math.round(g * 10) / 10).replace('.', ',') + ' uç · ' + (kal >= 999 ? '—' : 'yeter ≈ ' + Math.floor(kal) + ' gün'), kal <= OTO_ACIL_GUN ? 'kotu' : '') +
    '<div class="alt">' + (kim === 'yerel' ? 'Sipariş bu tesisin satın alma uzmanından, masraf bu tesisin giderine yazılır. Stok ' + OTO_GUN + ' günlük ihtiyacın altına inince sipariş verilir (teslim ' + T.teslim + ' gün).'
      : kim === 'merkez' ? 'Bu tesiste satın alma uzmanı yok: merkezin uzmanı stok ' + OTO_ACIL_GUN + ' günlük ihtiyacın altına inince acil sipariş verir (teslim ' + (T.teslim + 1) + ' gün); masraf bu tesisin giderine yazılır.'
      : 'Satın alma uzmanı yok (merkezde de): stok ' + OTO_ACIL_GUN + ' günlük ihtiyacın altına inince vardiya sorumlusu, fabrika müdürü ya da patron %' + Math.round((OTO_ACIL_FIYAT - 1) * 100) + ' pahalıya acil alım yapar.') + ' Malzeme parça başına alındığı için ayrı stok tutulmaz; toplu malzeme stoğu merkezde ortaktır.</div>';
  if (kim) {
    h += ['ucuz', 'pahali'].map(t => '<div class="satir" style="flex-wrap:wrap"><span>' + UCLAR[t].ad + ' · en az alt ve sipariş</span>' +
      '<span class="adim"><button class="btn kucuk" data-act="otoayar" data-tur="' + t + '" data-alan="alt" data-d="-1">-</button> alt ' + d.oto[t].alt + ' <button class="btn kucuk" data-act="otoayar" data-tur="' + t + '" data-alan="alt" data-d="1">+</button> · ' +
      '<button class="btn kucuk" data-act="otoayar" data-tur="' + t + '" data-alan="adet" data-d="-1">-</button> sipariş ' + d.oto[t].adet + ' <button class="btn kucuk" data-act="otoayar" data-tur="' + t + '" data-alan="adet" data-d="1">+</button></span></div>').join('') +
      '<div class="butonlar"><button class="btn ' + (d.oto.acik ? 'tehlike' : 'birincil') + '" data-act="otostok">' + (d.oto.acik ? 'Otomatik stoğu kapat' : 'Otomatik stoğu aç') + '</button></div>';
  }
  return h;
}

// ---------------------------------------------------------------------
// SATIŞ
// ---------------------------------------------------------------------
function ofisSatisDeger(alan) {
  const sv = ofisSeviye('satis');
  return sv ? OFIS_ETKI.satis[alan][sv] : (alan === 'proje' ? 1 : 0);
}
const temsilciVar = () => !!(S && S.dis && S.dis.temsilci) && !ofisUzman('satis');
const satisOlcek = () => sinirla(S.makineler.length / SATIS_OLCEK.makine, SATIS_OLCEK.min, SATIS_OLCEK.max);
const satisTeklifEk = () => { const sv = ofisSeviye('satis'); return sv ? Math.round(OFIS_ETKI.satis.teklifEk[sv] * ofisEtkiCarpan('satis') * satisOlcek()) : (temsilciVar() ? DIS_HIZMET.temsilci.teklifEk : 0); };
const satisAdetEk = () => ofisSeviye('satis') ? ofisSatisDeger('adetEk') * ofisEtkiCarpan('satis') : (temsilciVar() ? DIS_HIZMET.temsilci.adetEk : 0);
const satisPazarlikEk = () => ofisSeviye('satis') ? ofisSatisDeger('pazarlik') * ofisEtkiCarpan('satis') : (temsilciVar() ? DIS_HIZMET.temsilci.pazarlik : 0);
const satisProjeCarpan = () => { const c = ofisSatisDeger('proje'); return 1 + (c - 1) * (ofisEtkiCarpan('satis') || 0); };

const agAcik = id => !!(S.ofis && S.ofis.ag[id] && S.ofis.ag[id].acik);
function agEngeli(id) {
  const a = SEKTOR_AGLARI[id];
  if (!ofisUzman('satis')) return 'Satış departmanında uzman olmalı.';
  if (S.ofis.ag[id]) return S.ofis.ag[id].acik ? 'Zaten açık.' : 'Kuruluyor.';
  if (a.sertifika && !sertifikaAcik(id === 'savunma' ? 'savunma' : 'medikal')) return (id === 'savunma' ? 'Savunma belgesi gerekli (Ofis > Kalite ve belgeler).' : 'AS9100 belgesi gerekli (Ofis > Kalite ve belgeler).');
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
  const aciklar = Object.keys(S.ofis.ag).filter(id => S.ofis.ag[id].acik && !(kilitsiz && SEKTOR_AGLARI[id].sertifika) && !kaliteAskida(id === 'savunma' ? 'savunma' : (SEKTOR_AGLARI[id].sertifika ? 'medikal' : id)));
  if (!aciklar.length || !sansli(Math.min(0.6, aciklar.length * SEKTOR_AG_PAYI))) return null;
  const id = sec(aciklar), a = SEKTOR_AGLARI[id];
  return { id, def: a, parca: Object.assign({ minItibar: 0, sertifika: a.sertifika, musteriler: a.musteriler }, sec(a.parcalar)) };
}

// ---------------------------------------------------------------------
// MUHASEBE
// ---------------------------------------------------------------------
function muhasebeOran(alan) {
  const e = OFIS_ETKI.muhasebe, sv = ofisSeviye('muhasebe');
  if (sv) {
    const v = e[alan][sv] * ofisEtkiCarpan('muhasebe');
    return alan === 'tasarruf' ? sinirla(v, e.min, e.max) : Math.min(v, 0.7);
  }
  if (S && S.dis && S.dis.musavir) return e[alan][DIS_HIZMET.musavir.seviye] * DIS_HIZMET.musavir.carpan;   // dış hizmet: yarı etki
  return 0;
}
const muhasebeUyarir = () => !!(ofisUzman('muhasebe') || (S && S.dis && S.dis.musavir));
function muhasebeTasarruf(gerekli) {
  const t = Math.round(gerekli * muhasebeOran('tasarruf') / 10) * 10;
  if (t > 0 && S.ofis) S.ofis.ay.mTasarruf += t;
  return t;
}
const krediFaizCarpan = () => 1 - muhasebeOran('faiz');
const cekKesintiCarpan = () => 1 - muhasebeOran('cek');

// ---------------------------------------------------------------------
// Gelir kaydı ve ay sonu raporu
// ---------------------------------------------------------------------
function ofisGelir(tur, tutar, o) {
  if (tutar > 0) S.toplamCiro = (S.toplamCiro || 0) + tutar;            // oyun boyu toplam ciro (başarımlar bu sayaca bakar)
  subeCiro(tutar);
  if (S.say) { S.say.ciro[1] += tutar; if (o && o.vade > 0) S.say.cek[1] += tutar; }
  if (o && o.temsil) { const k = Math.round(tutar * DIS_HIZMET.temsilci.komisyon); paraEkle(-k); if (S.ofis) S.ofis.ay.komisyon += k; }
  if (!S.ofis) return;
  const ay = S.ofis.ay, oran = o ? tutar / Math.max(1, o.fiyat) : 0;
  ay[tur] += tutar;
  if (o && o.satisPay) ay.satisEk += Math.round(o.satisPay * oran);
  if (o && o.tasarimPay) ay.tasarimEk += Math.round(o.tasarimPay * oran);
  if (o && o.ihr) { ay.ihr += tutar; ay.ihrEk += Math.round(tutar * IHRACAT_KAR_ORANI + (o.kurFarki || 0)); }
}

function sayDonem() {
  if (!S.say) return;
  for (const k in S.say) S.say[k] = [S.say[k][1], 0];
}

function ofisAyKapat() {
  sayDonem();
  const O = S.ofis;
  if (!O) return;
  const ay = O.ay, ofisMaliyet = ofisMaas() + ofisKira();
  const satisKar = Math.round(ay.satisEk * SATIS_KAR_ORANI), tasarimKar = Math.round(ay.tasarimEk * TASARIM_KAR_ORANI);
  const net = Math.round(ay.sTasarruf) + ay.mTasarruf + ay.cekTasarruf + ay.cekRisk + satisKar + tasarimKar + ay.ihrEk - ay.komisyon - ofisMaliyet;
  O.rapor = { gun: S.gun, cnc: Math.round(ay.cnc), dokum: Math.round(ay.dokum), paket: Math.round(ay.paket), satisEk: ay.satisEk, satisKar, tasarimEk: ay.tasarimEk, tasarimKar, ihr: ay.ihr, ihrEk: ay.ihrEk, komisyon: ay.komisyon, cekRisk: ay.cekRisk,
    sTasarruf: Math.round(ay.sTasarruf), mTasarruf: ay.mTasarruf, cekTasarruf: ay.cekTasarruf, ofisMaliyet, net, uzman: ofisUzmanSayisi() };
  O.ay = ayBos();
  if (muhasebeUyarir()) bildir('Ay sonu raporu hazır: ofis bu ay ' + (net >= 0 ? tl(net) + ' kazandırdı' : tl(-net) + ' zarar ettirdi') + '.', net >= 0 ? 'bilgi' : 'uyari', { git: { sekme: 'ofis' } });
}

// ---------------------------------------------------------------------
// Günlük işler (yeniGun içinden)
// ---------------------------------------------------------------------
// Şube tesisinde yerel ofis: tecrübe, aday yenileme ve İK etkisi (tesis bağlamında, subeGunluk içinden)
function yerelOfisGunluk() {
  if (!subeOfisiMi() || !ofisKurulu() || !S.yerOfis) return;
  for (const id of OFIS_YEREL) {
    const d = yerOfis().dep[id];
    if (!d.acik) continue;
    const u = d.uzman;
    if (u) {
      u.xp += OFIS_XP_GUN;
      if (u.seviye < MAX_SEVIYE && u.xp >= SEVIYE_XP[u.seviye + 1]) { u.seviye++; u.maas = ofisUzmanMaas(id, u.seviye, u.karakter); bildir(u.ad + ' (' + OFIS_DEPARTMANLARI[id].ad + ', ' + subeAd(SUBE_CUR) + ') seviye ' + u.seviye + ' oldu. Maaşı ' + tl(u.maas) + '.', 'iyi'); }
    } else if (!d.adaylar.length || S.gun - d.adayGun >= OFIS_ADAY_YENILE_GUN) ofisAdaylariYenile(id);
  }
  ikGunluk();
}
function ofisGunluk() {
  kurGunluk();
  const O = S.ofis;
  if (!O || !O.kurulu) return;
  argeGunluk(); ikGunluk();
  for (const id of OFIS_DEP_SIRA) {
    const d = O.dep[id];
    if (!d.acik) continue;
    const liste = depUzmanlar(id);
    for (const u of liste) {                          // tecrübe kazanır, seviye atlayınca maaşı artar
      u.xp += OFIS_XP_GUN;
      if (u.seviye < MAX_SEVIYE && u.xp >= SEVIYE_XP[u.seviye + 1]) {
        u.seviye++; u.maas = ofisUzmanMaas(id, u.seviye, u.karakter);
        bildir(u.ad + ' (' + OFIS_DEPARTMANLARI[id].ad + ') seviye ' + u.seviye + ' oldu. Maaşı ' + tl(u.maas) + '.', 'iyi');
      }
    }
    const dolu = id === 'arge' ? liste.length >= ARGE_MAX_UZMAN : liste.length > 0;
    if (!dolu && (!d.adaylar.length || S.gun - d.adayGun >= OFIS_ADAY_YENILE_GUN)) ofisAdaylariYenile(id);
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
    '<div class="butonlar"><button class="btn tehlike" data-act="oficikar" data-id="' + id + '" data-uid="' + uzman.id + '">İşten çıkar</button></div></div>';
}

// Personel > Ofis sekmesi
function ofisPersonelBolumu() { return kaliteKadroKarti() + ofisPersonelBolumuIc(); }
function ofisPersonelBolumuIc() {
  if (!ofisKurulu()) {
    return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Ofis</h3><span class="et">Kurulu değil</span></div>' +
      '<div class="alt">' + (ofisAcilabilir() ? 'Ofis bölümünü Ofis ekranından kur (' + tl(OFIS_KURULUM_UCRET) + '). Ardından departmanları açıp uzman işe alabilirsin.' : 'Ofis bölümü büyüme kararından sonra (Sanayi sitesi ya da dökümhane) açılır.') + '</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="gitofis">Ofis ekranına git</button></div></div>';
  }
  let h = '';
  for (const id of OFIS_DEP_SIRA) {
    if (!ofisBuTesiste(id)) continue;
    const d = depKonteyner(id), def = OFIS_DEPARTMANLARI[id];
    h += '<div class="alt-baslik">' + def.ad + '</div>';
    if (!d.acik) { h += '<div class="bos-mesaj">Departman kapalı. Ofis ekranından aç (' + tl(def.ucret) + ').</div>'; continue; }
    const lst = depUzmanlar(id);
    h += lst.map(u => ofisUzmanKarti(id, u)).join('');
    if (id === 'arge' ? lst.length >= ARGE_MAX_UZMAN : lst.length) continue;
    h += '<div class="alt">Uzman yok: adaylar Personel > İşe al ekranında.</div>';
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
    s('Çek riski: önlenen beklenen kayıp', tl(r.cekRisk)) +
    s('Satışın ek cirosu', tl(r.satisEk)) + s('Satışın tahmini kârı (%' + Math.round(SATIS_KAR_ORANI * 100) + ')', tl(r.satisKar)) +
    (r.tasarimEk ? s('Tasarımlı işlerin ek kârı', tl(r.tasarimKar)) : '') + (r.ihr ? s('İhracat cirosu', tl(r.ihr)) + s('İhracat ek kârı (kur farkı dahil)', tl(r.ihrEk), r.ihrEk < 0 ? 'kotu' : '') : '') + (r.komisyon ? s('Temsilci komisyonu', '-' + tl(r.komisyon), 'kotu') : '') +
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
    const d = O.dep[id], def = OFIS_DEPARTMANLARI[id], u = ofisUzman(id);
    h += '<div class="kart bolum-ofis ' + (u ? 'vurgulu' : '') + '"><div class="kart-ust"><div><h3>' + def.ad + '</h3><div class="alt">' + OFIS_TEMA[id] + '</div></div><span class="et ' + (u ? 'iyi' : '') + '">' + (!d.acik ? 'Kapalı' : u ? (id === 'arge' ? d.ekip.length + ' uzman · sev. ' + u.seviye : u.ad + ' · sev. ' + u.seviye) : 'Uzman yok') + '</span></div>' +
      '<div class="alt">' + def.ozet + '</div>';
    if (!d.acik) {
      const ft = ofisFaydaTahmin(id);
      h += s('Tahmini aylık fayda', tl(ft.fayda), 'iyi') + s('Aylık maliyet (uzman maaşı)', tl(ft.maliyet), 'kotu') +
        (ft.erken ? '<div class="alt kotu">Şu an işletmen için erken olabilir: tahmini fayda maaşı çıkarmıyor.' + (id === 'muhasebe' ? ' Mali müşavir (dış hizmet) daha ucuz.' : id === 'satis' ? ' Serbest satış temsilcisi daha ucuz.' : '') + '</div>' : '') +
        '<div class="butonlar"><button class="btn ' + (S.para >= def.ucret ? (ft.erken ? '' : 'birincil') : 'pasif') + '" data-act="ofisdepac" data-id="' + id + '">Departmanı aç · ' + tl(def.ucret) + '</button></div>';
    }
    else if (!u) h += '<div class="butonlar"><button class="btn birincil" data-act="gitofispers">Uzman işe al (Personel)</button></div>';
    else if (id === 'satinalma') {
      h += s('Fiyat indirimi', yuzdeYaz(ofisIndirim())) + s('Bu ay net tasarruf', tl(O.ay.sTasarruf), O.ay.sTasarruf < 0 ? 'kotu' : 'iyi') +
        '<div class="alt-baslik">Tedarikçi</div>' +
        Object.entries(TEDARIKCILER).map(([k, t]) => '<button class="secenek ' + (O.ted === k ? 'secili' : '') + '" data-act="tedsec" data-id="' + k + '"><div><b>' + t.ad + '</b><small>' + t.aciklama + '</small></div><b>' + (O.ted === k ? 'Seçili' : '') + '</b></button>').join('') +
        ucStokBlok();
    } else if (id === 'satis') {
      h += s('Günlük ek teklif', '+' + satisTeklifEk()) + s('Sipariş büyüklüğü', '+' + yuzdeYaz(satisAdetEk())) + s('Pazarlık başarısı', '+' + yuzdeYaz(satisPazarlikEk())) + s('Büyük proje teklifi sıklığı', '×' + satisProjeCarpan().toFixed(2)) +
        s('Bu ay satışın ek cirosu', tl(O.ay.satisEk)) + ibOfisSatiri() +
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
    if (u) h += ofisEkBolum(id);
    h += '</div>';
  }
  if (ofisUzman('muhasebe')) h += nakitAkisKarti() + ofisRaporKarti();
  return h;
}


// =====================================================================
// 2. parça: dış hizmet, toplu alım, çek riski, AR-GE, tasarım, dış ticaret, İK
// =====================================================================

// ---- Dış hizmet (departmansız, küçük işletmeler için) ----
const disHizmetUcret = () => (S && S.dis && S.dis.musavir) ? DIS_HIZMET.musavir.ucret : 0;
function disHizmetDegistir(tur) {
  if (!DIS_HIZMET[tur]) return;
  if ((tur === 'musavir' && ofisUzman('muhasebe')) || (tur === 'temsilci' && ofisUzman('satis'))) return;
  S.dis[tur] = !S.dis[tur];
  bildir(DIS_HIZMET[tur].ad + (S.dis[tur] ? ' ile anlaşıldı.' : ' ile çalışma bitti.'), 'bilgi');
  kaydet();
}

// ---- Toplu alım: malzeme stoğu ve depo ----
const depoKap = () => S.ofis ? DEPO_SEVIYELERI[S.ofis.depo || 0].kap : 0;
function depoYukselt() {
  const O = S.ofis, sonraki = O && DEPO_SEVIYELERI[(O.depo || 0) + 1];
  if (!sonraki || !ofisUzman('satinalma')) return;
  if (S.para < sonraki.ucret) { toast('Depo ' + tl(sonraki.ucret) + '.', 'uyari'); return; }
  paraEkle(-sonraki.ucret); O.depo++;
  bildir('Depo genişletildi: ' + tl(sonraki.kap) + ' malzeme stoklanabilir. Kira +' + tl(sonraki.kira) + '/ay.', 'iyi');
  kaydet();
}
function topluMaliyet(n) { const t = ofisTedarikci(); return t ? Math.round(n * (1 - ofisIndirim()) * t.fiyat * (1 - TOPLU_ALIM_EK)) : 0; }
function topluAl(n) {
  const O = S.ofis;
  if (!ofisUzman('satinalma')) return;
  if (O.mstok + n > depoKap()) { toast('Depo dolu. Önce depoyu büyüt ya da stoğu kullan.', 'uyari'); return; }
  const c = topluMaliyet(n);
  if (S.para < c + 2000) { toast('Kasa yetmiyor: ' + tl(c), 'uyari'); return; }
  paraEkle(-c); O.mstok += n; O.ay.sTasarruf += n - c;
  bildir(tl(n) + ' değerinde malzeme toplu alındı (' + tl(c) + ' ödendi).', 'bilgi');
  kaydet();
}
// Parça/döküm malzeme gideri: önce toplu stoktan düşer (parası zaten ödendi), kalan için normal fiyat
function malzemeMaliyeti(taban) {
  const O = S.ofis;
  taban *= osbMalzemeCarpan();
  const dg = daginiklik();
  if (dg.israf > 0) { S.dag.israf += taban * dg.israf; taban *= 1 + dg.israf; }   // dağınıklık: malzeme israfı
  let kalan = taban;
  if (O && O.mstok > 0) {
    const kul = Math.min(O.mstok, taban);
    O.mstok -= kul; kalan -= kul;
    if (S.say) S.say.malzeme[1] += kul;
  }
  return kalan > 0 ? satinAlmaFiyat(kalan) : 0;
}

// ---- Çek riski (karşılıksız çek) ----
function musteriRiskli(ad) {
  if (S.kotuMusteri && S.kotuMusteri[ad]) return true;
  let h = 0; for (const ch of ad) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return h % 100 < CEK_RISK.riskliPay * 100;
}
const cekTabanRisk = ad => musteriRiskli(ad) ? CEK_RISK.riskli : CEK_RISK.normal;
const cekRiskOrani = ad => cekTabanRisk(ad) * (1 - muhasebeOran('cekRisk'));
// Vadesi gelen çek: karşılıksız çıkabilir
function cekTahsil(c) {
  const risk = c.ihr ? 0 : cekRiskOrani(c.musteri);
  if (risk > 0 && sansli(risk)) {
    if (!S.kotuMusteri) S.kotuMusteri = {};
    S.kotuMusteri[c.musteri] = true;
    bildir('Karşılıksız çek! ' + c.musteri + ' ' + tl(c.tutar) + ' ödemedi. Bu müşteri artık riskli.', 'kotu', { sev: 2 });
    return;
  }
  if (S.ofis && !c.ihr) S.ofis.ay.cekRisk += Math.round(c.tutar * (cekTabanRisk(c.musteri) - risk));
  paraEkle(c.tutar);
  bildir('Çek tahsil edildi: ' + c.musteri + ' ' + tl(c.tutar), 'iyi', { grup: 'cek', tutar: c.tutar });
}

// ---- Sertifikalar ----
const argeVar = id => !!(S && S.ofis && S.ofis.arge && S.ofis.arge.biten[id]);

// ---- AR-GE ----
const argeHiz = () => depUzmanlar('arge').reduce((t, u) => t + ARGE_UZMAN_HIZ[u.seviye] * OFIS_KARAKTERLER[u.karakter].etki, 0);
function argeEngeli(id) {
  const a = ARGE_ARASTIRMALAR[id], A = S.ofis && S.ofis.arge;
  if (!A || !a) return 'Yok';
  if (A.biten[id]) return 'Tamamlandı';
  if (a.kilitli) return 'Kilitli';
  if (a.at && !(S.at && S.at.tamam)) return 'Önce ilk tezgâhını geliştir';
  if (a.dokum && !S.dokum) return 'Dökümhane gerekir';
  if (!ofisUzman('arge')) return 'AR-GE uzmanı gerekir';
  if (A.aktif) return A.aktif.id === id ? 'Sürüyor' : 'Başka araştırma sürüyor';
  const eksik = a.on.filter(x => !A.biten[x]);
  if (eksik.length) return 'Önce: ' + eksik.map(x => ARGE_ARASTIRMALAR[x].ad).join(', ');
  if (S.para < a.ucret) return 'Kasa yetmiyor (' + tl(a.ucret) + ')';
  return null;
}
function argeBaslat(id) {
  const e = argeEngeli(id);
  if (e) { toast(e, 'uyari'); return; }
  const a = ARGE_ARASTIRMALAR[id];
  paraEkle(-a.ucret);
  S.ofis.arge.aktif = { id, kalan: a.sure, toplam: a.sure };
  bildir(a.ad + ' araştırması başladı (' + tl(a.ucret) + ').', 'bilgi');
  kaydet();
}
function argeGunluk() {
  const A = S.ofis.arge;
  if (!A.aktif) return;
  A.aktif.kalan -= argeHiz();
  if (A.aktif.kalan <= 0) {
    const a = ARGE_ARASTIRMALAR[A.aktif.id];
    A.biten[A.aktif.id] = S.gun; A.aktif = null;
    bildir('AR-GE: ' + a.ad + ' tamamlandı. ' + a.etki, 'iyi', { sev: 1, git: { sekme: 'ofis' } });
  }
}

// ---- Proje tasarım ----
const tasarimEtki = alan => { const sv = ofisSeviye('tasarim'); return sv ? OFIS_ETKI.tasarim[alan][sv] * ofisEtkiCarpan('tasarim') : 0; };
const tasarimSure = () => Math.max(2, Math.round(PROJE_TASARIM_GUN * (1 - tasarimEtki('hiz')) * (1 - kalipSorEtki('gecikme'))));
const tasarimRevOlasilik = () => Math.max(0.04, PROJE_REVIZYON_OLASILIK - tasarimEtki('rev'));
function tasarimliSec() { const sv = ofisSeviye('tasarim'); return !!sv && sansli(TASARIMLI_IS.olasilik[sv] * ofisEtkiCarpan('tasarim')); }
// Program hazır olunca tasarımlı işte revizyon çıkabilir
function tasarimRevizyon(m, o) {
  if (!o || !o.tasarimli || !m || !sansli(Math.max(0.04, TASARIMLI_IS.revizyon - tasarimEtki('rev')))) return;
  m.durSaat = Math.max(m.durSaat || 0, 6); m.durSebep = 'Tasarım revizyonu';
  bildir(o.parca + ': müşteri tasarımda revizyon istedi, ' + m.ad + ' 6 saat bekleyecek.', 'uyari', { git: { sekme: 'atolye', makine: m.id } });
}
// Kalıp projesinde tasarım aşaması bitince revizyon çıkabilir
function projeTasarimKontrol(P) {
  if (!P.tasarimBitis || P.revKontrol || S.gun < P.tasarimBitis) return;
  P.revKontrol = true;
  if (sansli(tasarimRevOlasilik() * (1 - kalipSorEtki('rev')))) {
    const g = Math.max(1, Math.round(PROJE_REVIZYON_GUN * (1 - tasarimEtki('hiz'))));
    P.tasarimBitis += g;
    bildir(P.musteri + ' projesinde tasarım revizyonu çıktı: üretim ' + g + ' gün gecikti.', 'uyari');
  } else bildir(P.musteri + ' projesinin tasarımı onaylandı, parti üretimi başlıyor.', 'bilgi');
}

// ---- Dış ticaret ----
function kurGunluk() {
  if (!S.kur) S.kur = KUR_BAZ;
  if (!S.kurGecmis) S.kurGecmis = [];
  S.kur = sinirla(S.kur * (1 + 0.0002 + (Math.random() - 0.5) * 0.014), KUR_MIN, KUR_MAX);
  S.kurGecmis.push(Math.round(S.kur * 100) / 100);
  if (S.kurGecmis.length > 30) S.kurGecmis.shift();
}
const ihracatNakliye = ulke => Math.max(2, ulke.nakliye - (ofisSeviye('disticaret') ? OFIS_ETKI.disticaret.nakliye[ofisSeviye('disticaret')] : 0));
const disUlkeAcik = id => ofisSeviye('disticaret') >= DIS_ULKELER[id].minSeviye && (!DIS_ULKELER[id].belge || (typeof belgeGecerli === 'function' && !!S.kalite && belgeGecerli(DIS_ULKELER[id].belge)));
function ihracatSec() {
  const sv = ofisSeviye('disticaret');
  if (!sv || !sansli(OFIS_ETKI.disticaret.ihracat[sv] * ofisEtkiCarpan('disticaret') * harcIhrCarpan())) return null;
  const id = sec(Object.keys(DIS_ULKELER).filter(disUlkeAcik));
  return { id, def: DIS_ULKELER[id] };
}
// Sipariş üzerindeki ofis etiketleri (kartlar için)
function ofisEtiketleri(o) {
  let h = '';
  if (o.ana) h += '<span class="et sari">ANA SANAYİ · yıllık sözleşme · sıkı şart</span>';
  if (o.sav) h += '<span class="et kotu">SAVUNMA · sıkı kural</span>' + (o.savDur ? '<span class="et uyari">DURAKLATILDI</span>' : '');
  if (o.ihr) h += '<span class="et sari">İHRACAT · ' + DIS_ULKELER[o.ihr].ad + ' · nakliye ' + o.nakliye + ' gün</span>';
  if (o.tasarimli) h += '<span class="et iyi">TASARIM + ÜRETİM</span>';
  if (o.ag) h += '<span class="et iyi">' + SEKTOR_AGLARI[o.ag].ad + ' ağı</span>';
  if (o.temsil) h += '<span class="et">Temsilci %' + Math.round(DIS_HIZMET.temsilci.komisyon * 100) + '</span>';
  if (o.vade > 0 && !o.ihr && muhasebeUyarir() && musteriRiskli(o.musteri)) h += '<span class="et uyari">RİSKLİ ÖDEME · karşılıksız çek ihtimali</span>';
  return h;
}
const fiyatYaz = o => o.ihr ? tl(o.fiyat) + '<br><small style="font-size:11px;color:var(--yazi2)">€' + Math.round(o.fiyat / o.kur0).toLocaleString('tr-TR') + '</small>' : tl(o.fiyat);

// ---- İnsan kaynakları ----
const ikEtki = alan => { const sv = ofisSeviye('ik'); return sv ? OFIS_ETKI.ik[alan][sv] * (alan === 'aday' ? 1 : ofisEtkiCarpan('ik')) : 0; };   // alan: aday | seviye | moral | sadakat | istifa | maas
const ikAdayEk = () => ikEtki('aday');
const ikSeviyeEk = () => ikEtki('seviye');
const ikIstifaCarpan = () => 1 - ikEtki('istifa');
function ikGunluk() {
  if (!ofisSeviye('ik')) return;
  for (const p of S.personel) {
    p.moral = Math.min(100, moralDeger(p) + ikEtki('moral'));
    p.sadakat = Math.min(95, sadakatDeger(p) + ikEtki('sadakat'));
  }
}

// ---- Tahmini fayda (açılış ekranı) ----
function sayTahmin(alan) {
  const s = S.say && S.say[alan];
  if (!s) return 0;
  const idx = (S.gun - 1) % AYAR.odemeDongusu + 1;
  const bu = s[1] * AYAR.odemeDongusu / idx;
  return s[0] > 0 ? (idx < 8 ? s[0] : (s[0] + bu) / 2) : bu;
}
function ofisFaydaTahmin(id) {
  const f = sinirla((S.makineler.length - 3) / 9, 0, 1) + (S.dokum ? 0.08 * dokumHatSayisi() : 0);   // işletme büyüklüğü (kapasite)
  const ciro = sayTahmin('ciro'), maliyet = ofisUzmanMaas(id, 2, 'dengeli') + (id === 'arge' ? 1500 : 0) + Math.round(OFIS_DEPARTMANLARI[id].ucret / 12);   // açılış ücreti 1 yıla yayılır
  const dd = sinirla((S.makineler.length - DAGINIK.baslangic) / DAGINIK.tam, 0, 1);   // dağınıklık cezasından kurtulma
  let fayda = 0;
  if (id === 'satinalma') fayda = sayTahmin('malzeme') * (0.085 + dd * DAGINIK.israf);
  else if (id === 'satis') fayda = ciro * (0.12 * f + dd * DAGINIK.teklif) * SATIS_KAR_ORANI;
  else if (id === 'muhasebe') fayda = aylikGider() * 0.036 + sayTahmin('cek') * 0.02 * 0.4 + ciro * dd * 0.01;
  else if (id === 'arge') fayda = ciro * 0.03 * f;
  else if (id === 'tasarim') fayda = ciro * 0.025 * f;
  else if (id === 'disticaret') fayda = ciro * 0.03 * f;
  else if (id === 'ik') fayda = S.personel.reduce((t, p) => t + p.maas, 0) * 0.045 + S.personel.length * 150;
  fayda = Math.round(fayda / 100) * 100;
  return { fayda, maliyet, erken: fayda < maliyet };
}

// ---- 2. parça arayüzü ----
function disHizmetKarti() {
  const m = S.dis.musavir, t = S.dis.temsilci, mu = ofisUzman('muhasebe'), su = ofisUzman('satis');
  const d = DIS_HIZMET;
  const satir = (ad, ac, ucret, aciklama, id, kilit) =>
    '<div class="satir" style="flex-wrap:wrap"><span><b>' + ad + '</b> · ' + ucret + '</span><b class="' + (ac ? 'iyi' : '') + '">' + (kilit ? 'Departman var' : ac ? 'Aktif' : '') + '</b>' +
    '<div class="alt" style="flex:1 1 100%">' + aciklama + '</div>' +
    (kilit ? '' : '<button class="btn kucuk ' + (ac ? 'tehlike' : 'birincil') + '" style="flex:1 1 100%" data-act="dishiz" data-id="' + id + '">' + (ac ? 'Anlaşmayı bitir' : 'Anlaş') + '</button>') + '</div>';
  return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Dış hizmetler</h3><span class="et">Ofis gerekmez</span></div>' +
    '<div class="alt">Küçük işletme için departman açmadan ucuz çözüm. Departman uzmanı işe alınınca ilgili dış hizmet otomatik biter.</div>' +
    satir(d.musavir.ad, m, tl(d.musavir.ucret) + '/ay', 'Muhasebe uzmanının yaklaşık yarısı kadar: gider tasarrufu ~%' + +(muhasebeOranDeger('tasarruf') * 100).toFixed(1) + ', kredi faizi ve çek kesintisi biraz düşer, karşılıksız çek riski azalır, riskli müşteri uyarısı verir.', 'musavir', !!mu) +
    satir(d.temsilci.ad, t, 'maaş yok · %' + d.temsilci.komisyon * 100 + ' komisyon', 'Günlük +1 teklif ve getirdiği işlerde (teklifin ~üçte biri) %4 büyük sipariş, daha iyi pazarlık. Teslim edilen işlerin %5\'i komisyon olarak ödenir.', 'temsilci', !!su) + '</div>';
}
const muhasebeOranDeger = alan => { const e = OFIS_ETKI.muhasebe; return e[alan][DIS_HIZMET.musavir.seviye] * DIS_HIZMET.musavir.carpan; };

function argeAgaci() {
  const A = S.ofis.arge, hiz = argeHiz();
  let h = '<div class="satir"><span>Araştırma gücü</span><b>' + hiz.toFixed(1) + ' uzman-gün/gün</b></div>';
  if (A.aktif) {
    const a = ARGE_ARASTIRMALAR[A.aktif.id], pct = Math.round((1 - A.aktif.kalan / A.aktif.toplam) * 100);
    h += '<div class="enerji-et"><span>Sürüyor: ' + a.ad + '</span><span>%' + pct + ' · ~' + Math.ceil(Math.max(0, A.aktif.kalan) / Math.max(0.1, hiz)) + ' gün</span></div><div class="cubuk"><i style="width:' + pct + '%"></i></div>';
  }
  for (const [dal, dalAd] of ARGE_DALLAR) {
    const liste = Object.keys(ARGE_ARASTIRMALAR).filter(id => ARGE_ARASTIRMALAR[id].dal === dal);
    h += '<div class="alt-baslik">' + dalAd + (dal === 'dokum' && !S.dokum ? ' · dökümhane gerekir' : '') + '</div>';
    liste.forEach((id, i) => {
      const a = ARGE_ARASTIRMALAR[id], e = argeEngeli(id), bitti = !!A.biten[id];
      const durum = bitti ? '<b class="iyi">✓ Bitti</b>' : a.kilitli ? '<b>Kilitli</b>' : e === null ? '<button class="btn kucuk birincil" data-act="argebas" data-id="' + id + '">' + tl(a.ucret) + ' · ~' + Math.ceil(a.sure / Math.max(0.5, hiz)) + ' gün</button>' : '<b>' + (e.indexOf('Sürüyor') === 0 ? 'Sürüyor' : '') + '</b>';
      h += '<div class="satir" style="flex-wrap:wrap;' + (i ? 'padding-left:' + (i * 10) + 'px' : '') + '"><span>' + (i ? '└ ' : '') + a.ad + '</span>' + durum +
        '<div class="alt" style="flex:1 1 100%">' + a.etki + (!bitti && e && e.indexOf('Sürüyor') !== 0 && !a.kilitli ? ' <i>(' + e + ')</i>' : '') + (a.kilitli ? ' <i>(Anadolu Tezgâh · ileride)</i>' : '') + '</div></div>';
    });
  }
  return h;
}

function ofisEkBolum(id) {
  const O = S.ofis, s = (a, b, sinif) => '<div class="satir"><span>' + a + '</span><b class="' + (sinif || '') + '">' + b + '</b></div>';
  if (id === 'satinalma') {
    const dp = DEPO_SEVIYELERI, sonraki = dp[(O.depo || 0) + 1];
    return '<div class="alt-baslik">Toplu alım · malzeme stoğu</div>' +
      '<div class="alt">Malzemeyi büyük partilerle al: ek %' + TOPLU_ALIM_EK * 100 + ' indirim. Parası peşin çıkar ve depoda bağlanır; parça üretimi ve döküm hammaddesi (külçe, hurda) önce stoktan düşer.</div>' +
      s('Depo', tl(O.mstok) + ' / ' + tl(depoKap())) + (O.depo ? '' : '<div class="alt kotu">Depo yok: önce depo kur.</div>') +
      (sonraki ? '<div class="butonlar"><button class="btn ' + (S.para >= sonraki.ucret ? '' : 'pasif') + '" data-act="depoyuk">' + (O.depo ? 'Depoyu büyüt' : 'Depo kur') + ' · ' + tl(sonraki.ucret) + ' (kapasite ' + tl(sonraki.kap) + ', kira +' + tl(sonraki.kira) + ')</button></div>' : '') +
      '<div class="butonlar" style="flex-wrap:wrap">' + TOPLU_PARTILER.map(n => '<button class="btn kucuk ' + (O.mstok + n <= depoKap() ? '' : 'pasif') + '" style="flex:1 1 100%" data-act="topluAl" data-n="' + n + '">' + tl(n) + ' · öde ' + tl(topluMaliyet(n)) + '</button>').join('') + '</div>';
  }
  if (id === 'muhasebe') return s('Karşılıksız çek riski azalması', yuzdeYaz(muhasebeOran('cekRisk'))) + s('Bu ay önlenen beklenen kayıp', tl(O.ay.cekRisk)) + '<div class="alt">Müşterinin ödeme geçmişine bakar: riskli müşterilerin çekli işlerinde Siparişler ekranında uyarı çıkar.</div>';
  if (id === 'arge') return argeAgaci();
  if (id === 'tasarim') return s('Kalıp projesi tasarım süresi', tasarimSure() + ' gün (normalde ' + PROJE_TASARIM_GUN + ')') + s('Tasarım revizyonu ihtimali', yuzdeYaz(tasarimRevOlasilik())) +
    s('Program arşivi', progArsivSay() + ' program (Ofis > CAM ve programlama)') + s('Tasarım + üretim işi sıklığı', yuzdeYaz(TASARIMLI_IS.olasilik[ofisSeviye('tasarim')] * ofisEtkiCarpan('tasarim')) + ' (tekliflerin)') + s('Bu ay tasarımlı işlerin ek kârı', tl(O.ay.tasarimEk * TASARIM_KAR_ORANI)) +
    '<div class="alt">Fikir getiren müşteriler: fiyat %' + Math.round((TASARIMLI_IS.fiyat - 1) * 100) + ' yüksek, tasarım için +' + TASARIMLI_IS.prog + ' saat program ve +' + TASARIMLI_IS.sure + ' gün süre ister; revizyon çıkabilir.</div>';
  if (id === 'disticaret') {
    const g = S.kurGecmis.length ? S.kurGecmis : [S.kur];
    return s('Kur (1 € =)', '₺' + S.kur.toFixed(2)) + s('Son 30 gün', '₺' + Math.min(...g).toFixed(2) + ' – ₺' + Math.max(...g).toFixed(2)) + s('İhracat sıklığı', yuzdeYaz(OFIS_ETKI.disticaret.ihracat[ofisSeviye('disticaret')] * ofisEtkiCarpan('disticaret')) + ' (tekliflerin)') + s('Bu ay ihracat cirosu', tl(O.ay.ihr)) +
      '<div class="alt-baslik">Ülkeler</div>' +
      Object.entries(DIS_ULKELER).map(([k, u]) => '<div class="satir"><span>' + u.ad + ' · nakliye+gümrük ' + ihracatNakliye(u) + ' gün · ödeme ' + u.vade + ' gün</span><b class="' + (disUlkeAcik(k) ? 'iyi' : '') + '">' + (disUlkeAcik(k) ? 'Açık' : ofisSeviye('disticaret') >= u.minSeviye && u.belge ? 'ISO 9001 gerekir' : 'Sev. ' + u.minSeviye) + '</b></div>').join('') +
      '<div class="alt">Ödeme euro ile, teslim günkü kurla TL\'ye çevrilir; kur düşerse kazanç azalır. Teslimat gecikirse ceza yüksek: günde %' + IHRACAT_CEZA_GUNLUK * 100 + ' (en çok %' + Math.round((1 - IHRACAT_CEZA_MIN) * 100) + ') ve itibar -' + IHRACAT_ITIBAR + '.</div>';
  }
  if (id === 'ik') return s('Aday sayısı', '+' + ikAdayEk()) + s('Daha kıdemli aday şansı', yuzdeYaz(ikSeviyeEk())) + s('Moral artışı', '+' + ikEtki('moral').toFixed(2) + '/gün') + s('Sadakat artışı', '+' + ikEtki('sadakat').toFixed(2) + '/gün') + s('İstifa / rakip teklif ihtimali', '-' + yuzdeYaz(ikEtki('istifa'))) + s('Düşük zamla razı etme şansı', yuzdeYaz(OFIS_ETKI.ik.zam[ofisSeviye('ik')] * ofisEtkiCarpan('ik'))) +
    '<div class="alt">Zam talebinde "az zam" seçersen İK uzmanı çalışanı ikna etmeye çalışır.</div>';
  return '';
}

// ---- Dağınıklık: büyük işletmede ofissiz kalmanın cezası ----
// d: 0 (11 makine ve altı) .. 1 (20 makine). Satış → kaçan teklif, Satın alma → malzeme israfı, Muhasebe → planlama gecikmeleri
function daginiklik() {
  const mak = S.makineler.length;
  const d = sinirla((mak - DAGINIK.baslangic) / DAGINIK.tam, 0, 1);
  if (d <= 0) return { d: 0, teklif: 0, israf: 0, gecikme: 0 };
  const dep = (uzman, yari) => uzman ? 0 : yari ? DAGINIK.disHizmetKalan : 1;
  return {
    d,
    teklif: d * DAGINIK.teklif * dep(ofisUzman('satis'), temsilciVar()),
    israf: d * DAGINIK.israf * dep(ofisUzman('satinalma'), false),
    gecikme: d * DAGINIK.gecikme * dep(ofisUzman('muhasebe'), S.dis && S.dis.musavir)
  };
}
// Günlük: kaçan teklifler
function daginikTeklifKacir() {
  const dg = daginiklik();
  if (dg.teklif <= 0) return;
  const once = S.siparisler.teklif.length;
  S.siparisler.teklif = S.siparisler.teklif.filter(() => !sansli(dg.teklif));
  S.dag.teklif += once - S.siparisler.teklif.length;
}
function daginiklikKarti() {
  const dg = daginiklik();
  if (S.makineler.length <= DAGINIK.baslangic) return '';
  const satir = (ad, deger, kapali, dept) => '<div class="satir"><span>' + ad + '</span><b class="' + (kapali ? 'iyi' : 'kotu') + '">' + (kapali ? dept + ' var' : deger) + '</b></div>';
  const tamam = dg.teklif + dg.israf + dg.gecikme === 0;
  return '<div class="kart bolum-ofis ' + (tamam ? '' : 'kilitli') + '"><div class="kart-ust"><h3>Dağınıklık</h3><span class="et ' + (tamam ? 'iyi' : 'uyari') + '">' + (tamam ? 'Düzenli' : '%' + Math.round(dg.d * 100) + ' şiddet') + '</span></div>' +
    '<div class="alt">' + S.makineler.length + ' makineli işletme ofis desteği ister. Departman yoksa: teklifler kaçar, malzeme israf olur, işler planlama yüzünden bekler.</div>' +
    satir('Kaçan teklifler (günde %' + Math.round(DAGINIK.teklif * dg.d * 100 / (dg.d || 1)) + ' · şu an %' + +(dg.teklif * 100).toFixed(1) + ')', S.dag.teklif + ' teklif kaçtı', dg.teklif === 0, 'Satış') +
    satir('Malzeme israfı (şu an %' + +(dg.israf * 100).toFixed(1) + ')', tl(S.dag.israf) + ' boşa gitti', dg.israf === 0, 'Satın alma') +
    satir('Planlama gecikmeleri (iş başına %' + +(dg.gecikme * 100).toFixed(1) + ')', S.dag.gecikme + ' kez bekledi', dg.gecikme === 0, 'Muhasebe') + '</div>';
}
