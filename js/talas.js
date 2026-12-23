'use strict';
/* =====================================================================
   talas.js — talaş yönetimi (v91)
   1) Talaş yere dökülmesin: konveyör (otomatik), hurdacı sözleşmesi (kova %70'i geçince çağrılır), müdür (yedek/stajyer boşaltır, akşam boşaltır),
      OSB merkezi sistemi (osb.js) zaten hiç doldurmaz.
   2) Dökümhane talaşı kullanır: "Talaş briket presi" ile briket → ocakta eritilir → alüminyum/dökme demir ham parça maliyeti düşer.
      Dökümhane başka tesisteyse talaş nakliyeyle gönderilir.
   Durum: S.hurdaci.tasma (taşma günleri), S.hurdaci.konveyorGun, S.hurdaci.oneriGun (tesis başına); dökümhanede D.talas, D.briket.
   ===================================================================== */
const KONVEYOR = { ucret: 60000, carpan: 12, gun: 2, esik: 0.85 };
const TALAS_ESIK = 0.7;        // kova bu doluluğu geçince boşaltma görevi
const TALAS_AKSAM = 0.35;      // mesai bitiminde bu kadar doluysa akşam boşaltılır (gece ve hafta sonu taşmasın)
const BRIKET = { ucret: 38000, kw: 6, oran: 0.9, gunluk: 600, parcaBirim: 1, tasarruf: 0.65, max: 3000, nakliyeTemel: 600, nakliyeBirim: 0.5 };
DOKUM_BUYUK_EKIPMAN.briket = { ad: 'Talaş briket presi', ucret: BRIKET.ucret, kw: BRIKET.kw, once: 'ocak', max: 1,
  aciklama: 'CNC talaşını briketler, ocakta eritilir: alüminyum ve dökme demir ham parçada malzeme maliyeti %65 düşer. Talaş artık yere dökülmez, hurdacıya gitmez; başka tesisin talaşı da nakliyeyle gelir.' };

// ---- Dökümhane tarafı ----
const dokumBriketVar = () => !!(S.dokum && S.dokum.ekipman && S.dokum.ekipman.briket > 0);
// Talaşın gideceği dökümhane: önce bu tesiste, yoksa başka tesiste (nakliyeyle). Yoksa null.
function briketHedef() {
  if (dokumBriketVar()) return { yerel: true };
  if (!S.subeler) return null;
  for (const b of S.subeler.liste) {
    if (b.id === SUBE_CUR) continue;
    let ok = false;
    subeIcinde(b.id, () => { ok = dokumBriketVar(); });
    if (ok) return { sube: b.id };
  }
  return null;
}
// u birim talaşı dökümhaneye ver; kabul edilen miktarı döndürür (depo doluysa fazlası satılır)
function talasDokumeVer(u, h) {
  let kabul = 0, nakliye = 0;
  const topla = () => {
    const D = S.dokum; D.talas = D.talas || 0; D.stat.talasGelen = D.stat.talasGelen || 0;
    kabul = Math.max(0, Math.min(u, BRIKET.max - D.talas));
    D.talas += kabul; D.stat.talasGelen += kabul;
  };
  if (h.yerel) topla(); else subeIcinde(h.sube, topla);
  if (!h.yerel && kabul > 0) { nakliye = BRIKET.nakliyeTemel + Math.round(kabul * BRIKET.nakliyeBirim); paraEkle(-nakliye); }
  return { kabul, nakliye };
}
// Merkezi boşaltma: dökümhane briket presi varsa talaş oraya gider, yoksa hurdacıya satılır
function kovaBosalt() {
  const u = S.kova;
  if (u < 1) return null;
  const h = briketHedef();
  const r = h ? talasDokumeVer(u, h) : { kabul: 0, nakliye: 0 };
  const sat = u - r.kabul, kazanc = Math.round(sat * AYAR.kovaKgFiyat);
  if (kazanc) paraEkle(kazanc);
  S.kova = 0;
  return { u, kabul: r.kabul, nakliye: r.nakliye, kazanc, hedef: h };
}
const bosaltMetin = r => r.kabul ? Math.round(r.kabul) + ' birim talaş dökümhaneye gitti' + (r.nakliye ? ' (nakliye ' + tl(r.nakliye) + ')' : '') + (r.kazanc ? ', kalanı satıldı: +' + tl(r.kazanc) : '') : 'hurdacıya satıldı: +' + tl(r.kazanc);
// Dökümhane günlük: briket presi talaşı briketler
function briketGunluk() {
  const D = S.dokum;
  if (!D || !dokumBriketVar()) return;
  const k = Math.min(D.talas || 0, BRIKET.gunluk);
  if (k > 0) { D.talas -= k; D.briket = Math.min(BRIKET.max * 2, (D.briket || 0) + k * BRIKET.oran); }
}
// Döküm: parça başına briket kullanılır (pirinç hariç), ham parça maliyeti düşer
function briketliMat(mal) {
  const D = S.dokum;
  if (!D || !dokumBriketVar() || mal.ham === 'pirinc' || (D.briket || 0) < BRIKET.parcaBirim) return mal.mat;
  D.briket -= BRIKET.parcaBirim;
  const t = mal.mat * BRIKET.tasarruf;
  D.stat.briketTasarruf = (D.stat.briketTasarruf || 0) + t;
  return mal.mat - t;
}

// ---- Konveyör ----
function konveyorAl() {
  const H = S.hurdaci;
  if (S.kovaSeviye >= 3 || H.konveyorGun) { toast('Konveyör zaten var ya da kuruluyor.', 'uyari'); return; }
  if (S.para < KONVEYOR.ucret) { toast('Yetersiz bakiye. ' + tl(KONVEYOR.ucret) + ' lazım.', 'uyari'); return; }
  paraEkle(-KONVEYOR.ucret); H.konveyorGun = S.gun + KONVEYOR.gun;
  bildir('Talaş konveyörü sipariş edildi, ' + KONVEYOR.gun + ' gün sonra kurulacak: talaş kova %' + Math.round(KONVEYOR.esik * 100) + ' olunca kendiliğinden toplanır.', 'iyi');
  kaydet();
}
function talasTasmaKaydi() {
  const H = S.hurdaci;
  H.tasma = (H.tasma || []).filter(g => S.gun - g < 14);
  if (H.tasma[H.tasma.length - 1] !== S.gun) H.tasma.push(S.gun);
  S.istat.talasTasmaGun = (S.istat.talasTasmaGun || 0) + (H.sonTasmaGun === S.gun ? 0 : 1); H.sonTasmaGun = S.gun;
}
// Sanayi/dökümhane aşamasında talaş kendiliğinden yönetilir: hurdacı anlaşması + büyük konteyner (müdür olmasa da)
function talasOtoHazirlik() {
  const H = S.hurdaci;
  if (dukkanMu() || H.otoHazir || !S.makineler.length) return;
  const eksik = [];
  if (!H.aktif) { H.aktif = true; H.sonGel = S.gun; }
  if (S.kovaSeviye < 2 && !S.konteynerHazirGun) {
    if (S.para >= KONTEYNER_FIYAT * 2) { paraEkle(-KONTEYNER_FIYAT); S.konteynerHazirGun = S.gun + KONTEYNER_KURULUM_GUN; }
    else return;                                                                  // kasa yetince tamamlanır
  }
  H.otoHazir = true;
  bildir('Talaş düzeni kuruldu: hurdacıyla anlaştın (kova %' + Math.round(TALAS_ESIK * 100) + ' olunca gelir) ve büyük talaş konteyneri (' + tl(KONTEYNER_FIYAT) + ') sipariş edildi. Normal çalışmada talaş yere taşmaz.', 'iyi', { sev: 1, popup: false });
}
function talasYoneticisi() { return (typeof fabrikaMuduru === 'function') ? fabrikaMuduru() : null; }
// Boşaltmayı kim yapar: önce lise stajyeri, sonra yedekte bekleyen hazır operatör
function talasBosaltici() {
  const st = S.stajyerler.find(x => x.tur === 'lise' && stajIsbasi(x));
  if (st) return { ad: st.ad, unvan: 'stajyer' };
  const gece = geceSaatiMi();
  const yedek = S.personel.find(p => (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV) && !p.ayar && !p.ihbarGun && operatorHazir(p) && !atanmisMi(p, gece) && vardiyaOf(p) === (gece ? 'gece' : 'gunduz'));
  return yedek ? { ad: yedek.ad, unvan: 'yedek operatör' } : null;
}
// Yedek ya da stajyer yoksa çalışan bir operatör kısa süre bırakıp boşaltır
function talasHerhangi() {
  const p = S.personel.find(x => (x.gorev === 'Operatör' || x.gorev === UZMAN_GOREV) && !x.ihbarGun && operatorHazir(x) && vardiyaOf(x) === (geceSaatiMi() ? 'gece' : 'gunduz'));
  return p ? { ad: p.ad, unvan: 'operatör' } : null;
}
function talasOneri() {
  const H = S.hurdaci, yon = talasYoneticisi();
  if ((H.tasma || []).length < 3 || S.gun < (H.oneriGun || 0)) return;
  const oneri = S.kovaSeviye < 2 && !S.konteynerHazirGun ? 'Talaş konteyneri alalım (' + tl(KONTEYNER_FIYAT) + ')' : S.kovaSeviye < 3 && !H.konveyorGun ? 'Talaş konveyörü alalım (' + tl(KONVEYOR.ucret) + ')' : !H.aktif ? 'Hurdacı anlaşması yapalım (haftada bir, kova %70\'te de gelir)' : null;
  if (!oneri) return;
  H.oneriGun = S.gun + 10;
  const metin = 'Talaş son 14 günde ' + H.tasma.length + ' gün taştı. ' + oneri + '. Mağaza > Talaş ekipmanı.';
  if (yon) kararLog({ ad: yon.ad, unvan: yon.unvan || 'Müdür', sr: yon }, (yon.unvan || 'Müdür') + ' ' + yon.ad + ' öneriyor: ' + metin, 'bilgi');
  else bildir(metin, 'uyari', { sev: 1 });
}
// Her oyun saati, her tesiste
function talasYonetSaat() {
  if (!S.makineler.length || S.iflas) return;
  const H = S.hurdaci;
  if (H.konveyorGun && S.gun >= H.konveyorGun) { H.konveyorGun = 0; S.kovaSeviye = 3; S.konteynerHazirGun = 0; bildir('Talaş konveyörü kuruldu: kapasite ' + kovaKapasite() + ' birim, kendiliğinden toplar.', 'iyi'); }
  if (typeof osbAlt === 'function' && osbAlt('sogutma')) return;               // OSB merkezi sistemi: kova hiç dolmaz
  const kap = kovaKapasite(), oran = S.kova / kap;
  if (S.saat === 9) { talasOtoHazirlik(); talasOneri(); }
  if (S.kovaSeviye === 3 && oran >= KONVEYOR.esik) {
    const r = kovaBosalt();
    if (r) sLogSessiz('Talaş konveyörü kovayı boşalttı: ' + bosaltMetin(r) + '.');
    return;
  }
  if (H.aktif && oran >= TALAS_ESIK && S.gun > H.sonGel) {
    const gelirOnce = S.para, r = kovaBosalt();
    if (r) { paraEkle(-HURDACI_UCRET); H.sonGel = S.gun; bildir('Hurdacı çağrıldı (kova %' + Math.round(oran * 100) + '): ' + bosaltMetin(r) + ', ücret -' + tl(HURDACI_UCRET) + '.', 'bilgi', { sev: 0, popup: false }); }
    return;
  }
  const yon = talasYoneticisi();
  if (!yon) {                                                                      // müdür yok: sanayi/dökümhanede stajyer ya da yedek operatör boşaltır
    if (dukkanMu() || oran < TALAS_ESIK || !mesaiMi()) return;
    const k = talasBosaltici() || talasHerhangi();
    if (!k) return;
    const r = kovaBosalt();
    if (r) sLogSessiz(k.unvan + ' ' + k.ad + ' talaşı boşalttı (kova %' + Math.round(oran * 100) + '): ' + bosaltMetin(r) + '.');
    return;
  }
  const aksam = S.saat === mesaiBitisSaati() - 1 && oran >= TALAS_AKSAM;
  if (oran < TALAS_ESIK && !aksam) return;
  if (!mesaiMi() && !aksam) return;
  const kim = talasBosaltici();
  if (!kim) return;
  const r = kovaBosalt();
  if (r) kararLog({ ad: yon.ad, unvan: yon.unvan || 'Fabrika müdürü', sr: yon }, (yon.unvan || 'Fabrika müdürü') + ' ' + yon.ad + (aksam && oran < TALAS_ESIK ? ' akşam' : '') + ' talaşı ' + kim.unvan + ' ' + kim.ad + '\'e boşalttırdı (kova %' + Math.round(oran * 100) + '): ' + bosaltMetin(r) + '.', 'bilgi');
}
function sLogSessiz(m) { bildir(m, 'bilgi', { sev: 0, popup: false }); }
