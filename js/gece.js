'use strict';
/* =====================================================================
   gece.js — Gece vardiyası sihirbazı: tek adımda kur / kapat, soru zamanlaması,
   kadro hesabı (fazla eleman alınmaz: önce mevcut personel kaydırılır) ve "Vardiya ayarları" kartı.
   Kadro kuralları yonetim.js (kadroGerek), atama.js (CAM/robot) ve sorumlu.js'dedir.
   ===================================================================== */

const GECE_SORU_GUN = 7;            // sanayi/dökümhane geçişinden kaç gün sonra sorulur
const GECE_SORU_TEKRAR_GUN = 30;    // "Şimdi değil" sonrası bir kez daha
const GECE_SORU_MAX = 2;
const GECE_MIN_MAKINE = 8;          // bundan az makineyle gece vardiyası önerilmez/kurulamaz
const GECE_MIN_DOLULUK = 0.75;      // son 30 günde makine doluluğu (gündüz) en az bu kadar olmalı
const GECE_KASA_AY = 3;             // kasa, en az bu kadar aylık ek gece gideri kadar olmalı
const GECE_KUCUK_TESIS = 12;        // bundan az makineli tesiste ayrı gece vardiya sorumlusu şart değil: en kıdemli gece operatörü vardiya amiri
const GECE_AMIR_PRIM = 0.10;        // vardiya amirinin maaşına eklenen oran
const GECE_ZARAR_GUN = 30;          // gece bu kadar gün net zarar ederse kapatma önerilir

const geceKayit = () => (S.geceSoru = S.geceSoru || { soru: 0, son: 0 });
const geceGecisGunu = () => (S.isg && S.isg.hazirBitis) ? S.isg.hazirBitis - ISG_HAZIRLIK_GUN : null;

// ---- Uygunluk: şartlar yoksa gece vardiyası sorulmaz/kurulamaz ----
function geceDoluluk() {
  const L = S.makineler.filter(m => S.gun >= m.kurulumGunu && !m.atRezerve).map(makineKullanim).filter(k => k.yeterli);
  return L.length ? L.reduce((t, k) => t + k.oran, 0) / L.length : null;
}
const geceBekleyen = () => S.siparisler.aktif.filter(o => !o.bitti && !o.makineId).length;
function geceUygunluk(ekMaas) {
  const n = S.makineler.filter(m => S.gun >= m.kurulumGunu && !m.atRezerve).length, u = geceDoluluk(), b = geceBekleyen(), eksik = [];
  if (n < GECE_MIN_MAKINE) eksik.push('en az ' + GECE_MIN_MAKINE + ' makine (şu an ' + n + ')');
  if (u === null) eksik.push('doluluk verisi için en az 20 gün çalışma');
  else if (u < GECE_MIN_DOLULUK) eksik.push('son 30 günde makine doluluğu %' + Math.round(GECE_MIN_DOLULUK * 100) + '+ (şu an %' + Math.round(u * 100) + ')');
  if (!b) eksik.push('bekleyen iş kuyruğu (şu an boş)');
  if (ekMaas != null && S.para < GECE_KASA_AY * ekMaas) eksik.push('kasada ' + GECE_KASA_AY + ' aylık ek gece gideri (' + tl(GECE_KASA_AY * ekMaas) + ')');
  return { ok: !eksik.length, eksik, n, u, bekleyen: b };
}
const geceErkenMetin = U => 'Şu an erken: ' + U.eksik.join('; ') + ' gerekli.';

// Vardiya amiri: küçük tesiste en kıdemli gece operatörü (küçük ek ücret), ayrı gece sorumlusu gerekmez
const geceAmir = () => { const p = S.mesai && S.mesai.geceAmir ? personelBul(S.mesai.geceAmir) : null; return p && p.vardiya === 'gece' ? p : null; };
function geceAmirSec() {
  const L = S.personel.filter(p => p.vardiya === 'gece' && kadroOperatorMu(p) && !p.ihbarGun).sort((a, b) => (b.seviye - a.seviye) || ((b.xp || 0) - (a.xp || 0)));
  S.mesai.geceAmir = L[0] ? L[0].id : null;
  return L[0] || null;
}
function geceAmirKontrol() {
  if (!S.mesai.gece || S.sorumlu2) { S.mesai.geceAmir = null; return; }
  if (S.makineler.length >= GECE_KUCUK_TESIS) { if (S.mesai.geceAmir) { S.mesai.geceAmir = null; bildir('Tesis büyüdü (' + GECE_KUCUK_TESIS + '+ makine): gece için ayrı vardiya sorumlusu gerekir. Ofis > Vardiyalar.', 'uyari', { sev: 1 }); } return; }
  if (!geceAmir()) { const p = geceAmirSec(); if (p) bildir(p.ad + ' gece vardiya amiri oldu (maaşına %' + Math.round(GECE_AMIR_PRIM * 100) + ' eklendi).', 'bilgi', { sev: 0, popup: false }); }
}

// ---- Gece takibi: makine-saat ve günlük gelir; 30 gün net zarar ederse kapatma önerisi ----
function geceTakipSaat() {
  if (!S.mesai.gece) return;
  const T = S.geceTakip = S.geceTakip || { g: 0, d: 0, gun: [], acilis: S.gun, son: 0 };
  const gece = geceSaatiMi();
  const acik = gece || (S.saat >= AYAR.mesaiBas && S.saat < mesaiBitisSaati());
  if (!acik) return;
  for (const m of S.makineler) { if (S.gun < m.kurulumGunu || m.atRezerve) continue; if (m.kulHs === S.gun * 100 + S.saat) { if (gece) T.g++; else T.d++; } }
}
const geceAylikMaas = () => S.personel.filter(p => p.vardiya === 'gece').reduce((t, p) => t + maasEf(p), 0) + camcilar().filter(c => c.vardiya === 'gece').reduce((t, c) => t + (c.maas || 0) * GECE_MAAS_CARPAN, 0);
function geceNet() {
  const T = S.geceTakip; if (!T || !T.gun.length) return null;
  const L = T.gun.slice(-GECE_ZARAR_GUN), kazanc = L.reduce((t, x) => t + (x.g + x.d > 0 ? x.gel * x.g / (x.g + x.d) * 0.54 : 0), 0);
  const maas = geceAylikMaas() * (L.length / 30);
  return { gun: L.length, kazanc: Math.round(kazanc), maas: Math.round(maas), net: Math.round(kazanc - maas) };
}
function geceGunluk() {
  if (typeof subedeMi === 'function' && subedeMi()) return;
  geceAmirKontrol();
  if (!S.mesai.gece) { if (S.geceTakip) S.geceTakip = null; return; }
  const T = S.geceTakip = S.geceTakip || { g: 0, d: 0, gun: [], acilis: S.gun, son: 0 };
  const gel = (S.gelir30 || [])[(S.gelir30 || []).length - 1] || 0;
  T.gun.push({ g: T.g, d: T.d, gel }); if (T.gun.length > 60) T.gun.shift(); T.g = 0; T.d = 0;
  if (T.gun.length < GECE_ZARAR_GUN || S.gun - (T.son || 0) < 30) return;
  const N = geceNet();
  if (N && N.net < 0 && !S.olaylar.some(o => o.tip === 'gecekapatsor') && !UI.modal) {
    T.son = S.gun;
    S.olaylar.push({ tip: 'gecekapatsor', net: N.net, kazanc: N.kazanc, maas: N.maas });
    bildir('Gece vardiyası son ' + N.gun + ' günde yaklaşık ' + tl(-N.net) + ' zarar ettirdi (kazanç ' + tl(N.kazanc) + ', gece maaşları ' + tl(N.maas) + '). Kapatmayı düşün.', 'uyari', { sev: 1, popup: false });
  }
}

// Gece için kadro sayımı, S.mesai.gece geçici olarak açılarak yapılır (kadro formülleri açık vardiyaya bakar)
function geceGecici(fn) {
  const eski = S.mesai.gece;
  S.mesai.gece = true;
  try { return fn(); } finally { S.mesai.gece = eski; }
}

// Aday puanı: tecrübe/maaş, kötü özellikler (dikkatsiz, tembel) cezalı
function geceAdayPuan(a) { return (a.seviye || a.cam || 1) / Math.max(1, a.maas) * (a.ozellik === 'dikkatsiz' || a.ozellik === 'tembel' ? 0.5 : 1); }
function geceAdayCek(gorev) {
  let havuz = S.adaylar.filter(a => a.gorev === gorev);
  if (!havuz.length) {                                   // mevcut havuz yetmiyorsa yeni ilan: birkaç aday çıkar, en uygunu seçilir
    for (let i = 0; i < 4; i++) {
      let a = null;
      if (gorev === 'Operatör') { for (let k = 0; k < 20 && (!a || a.gorev !== 'Operatör'); k++) a = adayUret(); if (a.gorev !== 'Operatör') a.gorev = 'Operatör'; }
      else if (gorev === UZMAN_GOREV) { const sv = Math.max(2, sec([1, 2, 2, 3])); a = { id: yeniId(), ad: sec(ISIMLER), gorev: UZMAN_GOREV, maas: Math.round(SEVIYE_MAAS[sv] * UZMAN_MAAS_CARPAN * sehir().maasCarpan / 100) * 100, seviye: sv, ozellik: sec(['usta', 'dakik', 'usta']) }; }
      else if (gorev === TORNA_GOREV) { const sv = sec([1, 2, 2, 3]); a = { id: yeniId(), ad: sec(ISIMLER), gorev: TORNA_GOREV, maas: Math.round(SEVIYE_MAAS[sv] * TORNA_MAAS_CARPAN * sehir().maasCarpan / 100) * 100, seviye: sv, ozellik: sec(['usta', 'dakik', 'dakik']) }; }
      else if (gorev === ROBOT_GOREV) { const sv = sec([2, 2, 3]); a = { id: yeniId(), ad: sec(ISIMLER), gorev: ROBOT_GOREV, maas: Math.round(SEVIYE_MAAS[sv] * ROBOT_TEKN_MAAS * sehir().maasCarpan / 100) * 100, seviye: sv, ozellik: sec(['usta', 'dakik']) }; }
      if (a) { S.adaylar.push(a); havuz.push(a); }
    }
  }
  return havuz.slice().sort((a, b) => geceAdayPuan(b) - geceAdayPuan(a))[0] || null;
}

// ---- Plan ----
function geceKurPlan() {
  const R = { kucuk: S.makineler.length < GECE_KUCUK_TESIS, satirlar: [], engel: '', gerekli: 0, mevcut: 0, yeni: 0, ekMaas: 0, ekKazanc: 0, kaydir: [], camKaydir: [], robotKaydir: [], hire: {} };
  if (S.mesai.gece) { R.engel = 'Gece vardiyası zaten açık.'; return R; }
  if (!S.makineler.length) { R.engel = 'Önce makine gerekli.'; return R; }
  if (!kadroAcik()) { R.engel = 'Önce ' + SORUMLU_MIN_MAKINE + ' makine ve ' + SORUMLU_MIN_PERSONEL + ' personel lazım.'; return R; }
  geceGecici(() => {
    const kg = kadroGerek(), km = kadroMevcut();
    const ort = Math.round(SEVIYE_MAAS[2] * sehir().maasCarpan / 100) * 100;
    // -- operatörler --
    const needN = Math.max(0, kg.gece - km.gece), needG = Math.max(0, kg.gunduz - km.gunduz), fazla = Math.max(0, km.gunduz - kg.gunduz);
    const U = S.makineler.filter(m => S.gun >= m.kurulumGunu && makineDef(m).uzman).length;
    const gunduzOp = S.personel.filter(p => kadroOperatorMu(p) && vardiyaOf(p) === 'gunduz' && !p.kursBitis && !S.makineler.some(m => atamaKilitli(m, p.id)));
    const meshul = p => S.makineler.some(m => m.operatorId === p.id || m.geceOperatorId === p.id);
    const sira = (a, b) => (meshul(a) - meshul(b)) || (a.seviye - b.seviye) || (String(a.id) < String(b.id) ? -1 : 1);
    const uzGece = S.personel.filter(p => p.gorev === UZMAN_GOREV && vardiyaOf(p) === 'gece').length, uzGunduz = gunduzOp.filter(p => p.gorev === UZMAN_GOREV).length;
    const uzmanN = Math.min(needN, Math.max(0, U - uzGece));
    // torna: gece torna tezgâhına gece torna operatörü gerekir (torna operatörü frezede çalışamaz)
    const Tn = S.makineler.filter(m => S.gun >= m.kurulumGunu && makineDef(m).torna && !robotModu(m)).length;
    const trGece = S.personel.filter(p => p.gorev === TORNA_GOREV && vardiyaOf(p) === 'gece').length, trGunduzList = gunduzOp.filter(p => p.gorev === TORNA_GOREV);
    const tornaN = Math.min(Math.max(0, needN - uzmanN), Math.max(0, Tn - trGece));
    const trFazla = Math.max(0, Math.min(fazla, trGunduzList.length - Tn));
    const shiftT = Math.min(trFazla, tornaN, trGunduzList.length);
    const uzFazla = Math.max(0, Math.min(fazla, S.personel.filter(p => p.gorev === UZMAN_GOREV && vardiyaOf(p) === 'gunduz').length - U));
    const shiftU = Math.min(uzFazla, uzmanN, uzGunduz);
    const sadeOp = gunduzOp.filter(p => p.gorev !== UZMAN_GOREV && p.gorev !== TORNA_GOREV).sort(sira);
    const shiftO = Math.min(Math.max(0, fazla - shiftU - shiftT), needN - uzmanN - tornaN, sadeOp.length);
    const kaydirU = gunduzOp.filter(p => p.gorev === UZMAN_GOREV).sort(sira).slice(0, shiftU), kaydirO = sadeOp.slice(0, shiftO);
    const kaydirT = trGunduzList.slice().sort(sira).slice(0, shiftT);
    R.kaydir = kaydirU.concat(kaydirT, kaydirO).map(p => p.id);
    const hireT = tornaN - shiftT, hireO = needN - uzmanN - tornaN - shiftO, hireU = uzmanN - shiftU;
    const hireTG = Math.min(needG, Math.max(0, Tn - (trGunduzList.length - shiftT)));   // gündüz torna operatörü eksiği
    R.hire.uzman = hireU; R.hire.op = hireO; R.hire.opGunduz = needG - hireTG; R.hire.torna = hireT; R.hire.tornaGunduz = hireTG;
    const opGerekli = kg.gece + needG;
    R.satirlar.push({ ad: 'Operatör (gece kadrosu, yedek ve ayar dahil)', gerekli: opGerekli, mevcut: km.gece + R.kaydir.length, yeni: hireU + hireO + hireT + needG, not: [hireU ? hireU + ' tanesi 5 eksen operatörü' : '', (hireT + hireTG) ? (hireT + hireTG) + ' tanesi torna operatörü' : '', needG ? needG + ' tanesi gündüz eksiği' : ''].filter(Boolean).join(', ') });
    R.ekMaas += R.kaydir.length * ort * (GECE_MAAS_CARPAN - 1) + (hireU * Math.round(ort * UZMAN_MAAS_CARPAN) + hireT * Math.round(ort * TORNA_MAAS_CARPAN) + hireO * ort) * GECE_MAAS_CARPAN + needG * ort;
    // -- CAM programcısı --
    const cg = camGerek(), cm = camMevcut();
    if (cg.gece || cg.gunduz) {
      const cN = Math.max(0, cg.gece - cm.gece), cG = Math.max(0, cg.gunduz - cm.gunduz), cF = Math.max(0, cm.gunduz - cg.gunduz);
      const cK = Math.min(cN, cF);
      R.camKaydir = camcilar().filter(c => c.vardiya !== 'gece').slice(0, cK).map(c => c.id);
      R.hire.cam = cN - cK + cG; R.hire.camGece = cN - cK;
      R.satirlar.push({ ad: 'Gece CAM programcısı', gerekli: cg.gece + cG, mevcut: cm.gece + cK, yeni: R.hire.cam });
      const camOrt = Math.round(SEVIYE_MAAS[3] * CAMCI_MAAS_CARPAN * sehir().maasCarpan / 100) * 100;
      R.ekMaas += cK * camOrt * (GECE_MAAS_CARPAN - 1) + (cN - cK) * camOrt * GECE_MAAS_CARPAN + cG * camOrt;
    }
    // -- robot teknisyeni --
    const rt = robotTeknGerek();
    if (rt.gece) {
      const rN = Math.max(0, rt.gece - rt.geceMevcut), rF = Math.max(0, rt.mevcut - rt.gunduz), rK = Math.min(rN, rF);
      R.robotKaydir = S.personel.filter(p => p.gorev === ROBOT_GOREV && p.vardiya !== 'gece').slice(0, rK).map(p => p.id);
      R.hire.robot = rN - rK;
      R.satirlar.push({ ad: 'Gece robot teknisyeni', gerekli: rt.gece, mevcut: rt.geceMevcut + rK, yeni: R.hire.robot });
      const rOrt = Math.round(SEVIYE_MAAS[2] * ROBOT_TEKN_MAAS * sehir().maasCarpan / 100) * 100;
      R.ekMaas += rK * rOrt * (GECE_MAAS_CARPAN - 1) + (rN - rK) * rOrt * GECE_MAAS_CARPAN;
    }
    // -- vardiya sorumlusu: gündüz ve gece için birer kişi --
    const var_ = (S.sorumlu ? 1 : 0) + (S.sorumlu2 ? 1 : 0), sgerek = (R.kucuk && !S.sorumlu2) ? 1 : 2;
    R.hire.sorumlu = Math.max(0, sgerek - var_);
    R.satirlar.push({ ad: sgerek === 1 ? 'Vardiya sorumlusu' : 'Vardiya sorumlusu (gündüz + gece)', gerekli: sgerek, mevcut: Math.min(var_, sgerek), yeni: R.hire.sorumlu, not: sgerek === 1 ? 'Küçük tesis: gece için ayrı sorumlu yok; en kıdemli gece operatörü vardiya amiri olur (maaş +%' + Math.round(GECE_AMIR_PRIM * 100) + ')' : '' });
    R.ekMaas += R.hire.sorumlu * Math.round(SEVIYE_MAAS[3] * SORUMLU_MAAS_CARPAN * sehir().maasCarpan / 100) * 100;
    if (sgerek === 1) R.ekMaas += ort * GECE_AMIR_PRIM;
    // -- ek kazanç tahmini: son 30 günlük ortalama gelir, gece 8 saat / gündüz saati oranında; malzeme payı (%46) düşülür --
    // gerçekçi tahmin: gece ancak bekleyen iş kadar dolu çalışır (bekleyen iş makine sayısının yarısından azsa gece kısmen boş kalır)
    const h = (S.gelir30 || []).slice(-30), ort30 = h.length >= 5 ? h.reduce((t, x) => t + x, 0) / h.length : kg.makine * 400;
    const gunSaat = Math.max(1, AYAR.mesaiBit - AYAR.mesaiBas);
    const nM = Math.max(1, S.makineler.filter(m => S.gun >= m.kurulumGunu && !m.atRezerve).length);
    const dolu = geceDoluluk(), uEf = dolu === null ? 0.5 : dolu, bek = geceBekleyen();
    const geceDoluMak = nM * uEf * Math.min(1, bek / Math.max(1, nM * 0.5));
    const gelirMakSaat = ort30 / Math.max(1, nM * uEf * gunSaat);
    R.geceDoluMakine = Math.round(geceDoluMak * 10) / 10; R.geceSaat = Math.round(geceDoluMak * 8);
    R.ekGelir = Math.round(geceDoluMak * 8 * gelirMakSaat * 30 * 0.9 / 100) * 100;
    R.ekKazanc = Math.round(R.ekGelir * 0.54 / 100) * 100;
  });
  for (const s of R.satirlar) { R.gerekli += s.gerekli; R.mevcut += s.mevcut; R.yeni += s.yeni; }
  R.ekMaas = Math.round(R.ekMaas / 100) * 100;
  R.net = R.ekKazanc - R.ekMaas;
  R.uygun = geceUygunluk(R.ekMaas);
  return R;
}

// ---- Kurulum ----
function geceKur() {
  const P = geceKurPlan();
  if (P.engel) { toast(P.engel, 'uyari'); return false; }
  if (!P.uygun.ok) { toast(geceErkenMetin(P.uygun), 'uyari'); return false; }
  const once = { personel: S.personel.length };
  let aldi = 0, kaydirildi = 0, eksik = 0;
  S.mesai.gece = true;
  S.vard.oto = true; S.vard.rotasyon = true; S.vard.ekipDon = true;
  // 1. vardiya sorumluları (sorumluAl ikinci kişiyi gece açıkken kabul eder)
  for (let i = 0; i < P.hire.sorumlu; i++) {
    S.sorumluAdaylari = Array.from({ length: 3 }, sorumluAdayUret);
    const a = adaySec(S.sorumluAdaylari, 'verimli');
    const n0 = (S.sorumlu ? 1 : 0) + (S.sorumlu2 ? 1 : 0);
    if (a) sorumluAl(a.id);
    if (((S.sorumlu ? 1 : 0) + (S.sorumlu2 ? 1 : 0)) > n0) aldi++; else eksik++;
  }
  S.sorumluAdaylari = [];
  // 2. mevcut personeli geceye kaydır
  const kaydir = p => { p.vardiya = 'gece'; p.vardiyaBas = S.gun; for (const m of S.makineler) { if (m.operatorId === p.id) m.operatorId = null; if (m.geceOperatorId === p.id) m.geceOperatorId = null; } kaydirildi++; };
  for (const id of P.kaydir.concat(P.robotKaydir)) { const p = personelBul(id); if (p) kaydir(p); }
  for (const id of P.camKaydir) { const c = camcilar().find(x => x.id === id); if (c) { c.vardiya = 'gece'; kaydirildi++; } }
  // 3. yalnız eksik kalan kadar yeni kişi
  const al = (gorev, n, vard) => { for (let i = 0; i < n; i++) { const a = geceAdayCek(gorev); if (!a) { eksik++; continue; } personelOtoIseAl(a, vard, null); aldi++; } };
  al(TORNA_GOREV, P.hire.torna || 0, 'gece'); al(TORNA_GOREV, P.hire.tornaGunduz || 0, 'gunduz'); al(UZMAN_GOREV, P.hire.uzman, 'gece'); al('Operatör', P.hire.op, 'gece'); al('Operatör', P.hire.opGunduz, 'gunduz');
  if (P.hire.robot) al(ROBOT_GOREV, P.hire.robot, 'gece');
  for (let i = 0; i < (P.hire.cam || 0); i++) {
    if (camFazla()) break;
    S.camciAdaylari = Array.from({ length: 3 }, camciAdayUret);
    const a = adaySecCam(), v = i < (P.hire.camGece || 0) ? 'gece' : 'gunduz';
    if (a) { camciAl(a.id, v); aldi++; } else eksik++;
  }
  S.camciAdaylari = [];
  // 4. dengele, otomatik atama
  S.mesai.geceAmir = null; S.geceTakip = null;
  if (P.kucuk && !S.sorumlu2) geceAmirSec();
  const dg = vardiyaDengeOneri(); if (dg) vardiyaDengele(dg, null);
  vardiyaAtaTum(true);
  const ek = S.personel.length - once.personel;
  const geceOk = !!(S.sorumlu && (S.personel.some(p => p.vardiya === 'gece' && kadroOperatorMu(p)) || robotGeceTekn()));   // makine ataması iş geldikçe otomatik yapılır
  if (!geceOk) { S.mesai.gece = false; }
  const metin = geceOk
    ? 'Gece vardiyası kuruldu: ' + aldi + ' kişi alındı, ' + kaydirildi + ' kişi kaydırıldı, aylık ek maaş yaklaşık ' + tl(P.ekMaas) + '.' + (eksik ? ' ' + eksik + ' kişi için aday bulunamadı; İşe al ekranından tamamla.' : '')
    : 'Gece vardiyası kurulamadı: yeterli kadro bulunamadı. Alınan ' + aldi + ' kişi kadroda kalır.';
  bildir(metin, geceOk ? 'iyi' : 'uyari', { sev: 1, popup: false });
  S.geceSoru = Object.assign(geceKayit(), { soru: 9 });
  UI.modal = { tip: 'gecesonuc', metin, ok: geceOk };
  kaydet();
  return geceOk;
}

// ---- Kapat: tek düğme. Gece personeli gündüze alınır, fazlalar fazla personel penceresinde görünür ----
function geceKapat() {
  if (!S.mesai.gece) return;
  let n = 0;
  for (const p of S.personel) if (p.vardiya === 'gece') { p.vardiya = 'gunduz'; p.vardiyaBas = S.gun; n++; }
  for (const c of camcilar()) if (c.vardiya === 'gece') { c.vardiya = 'gunduz'; n++; }
  for (const m of S.makineler) m.geceOperatorId = null;
  S.mesai.gece = false; S.mesai.geceSorumlu = false; S.mesai.geceAmir = null; S.geceTakip = null;
  vardiyaAtaTum(true);
  bildir('Gece vardiyası kapatıldı: ' + n + ' kişi gündüze alındı. Fazla kalanlar Personel ihtiyacı kartında görünür.', 'bilgi', { sev: 1, popup: false });
  kaydet();
}

// ---- Soru zamanlaması ----
function geceSoruGunluk() {
  if (typeof subedeMi === 'function' && subedeMi()) return;
  const K = geceKayit();
  if (S.mesai.gece || K.soru >= GECE_SORU_MAX || dukkanMu()) return;
  const gecis = geceGecisGunu();
  if (gecis === null || S.gun < gecis + GECE_SORU_GUN) return;                      // eski kayıtlarda otomatik soru yok; Ofis'ten kurulur
  if (K.soru === 1 && S.gun - K.son < GECE_SORU_TEKRAR_GUN) return;
  if (S.olaylar.length || UI.modal || !kadroAcik() || !S.makineler.length || tasiniyor()) return;
  if (S.olaylar.some(o => o.tip === 'gecesoru')) return;
  if (!geceUygunluk(null).ok) return;                                              // şartlar yoksa soru çıkmaz
  { const P = geceKurPlan(); if (P.engel || !P.uygun.ok) return; }
  S.olaylar.push({ tip: 'gecesoru' });
}
function geceSoruCevap(evet) {
  const K = geceKayit();
  S.olaylar = S.olaylar.filter(o => o.tip !== 'gecesoru');
  UI.modal = null;
  if (evet) { geceKur(); return; }
  K.soru = (K.soru || 0) + 1; K.son = S.gun;
  kaydet();
}

// ---- Arayüz ----
const geceTl = n => tl(Math.round(n));
function geceKurIc(soruModu) {
  const P = geceKurPlan();
  const satir = s => '<div class="satir" style="flex-wrap:wrap"><span>' + s.ad + (s.not ? '<br><small style="opacity:.75">' + s.not + '</small>' : '') + '</span><b>' + s.gerekli + ' · ' + s.mevcut + ' · ' + s.yeni + '</b></div>';
  let h = '<div class="defter-ip"><b>Gece vardiyası kuralım mı?</b>Makineler 24 saat çalışır, üretim neredeyse iki katına çıkar.</div>';
  if (P.engel) return h + '<div class="alt kotu">' + P.engel + '</div><div class="butonlar"><button class="btn" data-act="gecekurvazgec">Tamam</button></div>';
  if (!P.uygun.ok) return h + '<div class="alt kotu">' + geceErkenMetin(P.uygun) + '</div><div class="butonlar"><button class="btn" data-act="gecekurvazgec">Tamam</button></div>';
  h += '<div class="satir"><span><small>Kalem</small></span><b><small>Gerekli · Mevcut · Yeni</small></b></div>' + P.satirlar.map(satir).join('') +
    '<div class="satir toplam"><span>Gerekli: ' + P.gerekli + '</span><b>Mevcut personelden: ' + P.mevcut + ' · Yeni alınacak: ' + P.yeni + '</b></div>' +
    '<div class="satir"><span>Aylık ek maaş (tahmini)</span><b class="kotu">' + geceTl(P.ekMaas) + '</b></div>' +
    '<div class="satir"><span>Tahmini ek kazanç (malzeme düşülmüş)<br><small style="opacity:.75">Bekleyen iş ' + P.uygun.bekleyen + ': gece ortalama ' + P.geceDoluMakine + ' makine, günde ~' + P.geceSaat + ' makine-saat dolu çalışır</small></span><b class="' + (P.ekKazanc >= P.ekMaas ? 'iyi' : 'kotu') + '">' + geceTl(P.ekKazanc) + '</b></div>' +
    '<div class="satir"><span>Aylık net (kazanç − ek maaş)</span><b class="' + (P.net >= 0 ? 'iyi' : 'kotu') + '">' + (P.net < 0 ? '-' : '') + geceTl(Math.abs(P.net)) + '</b></div>' +
    (P.net < 0 ? '<div class="alt kotu"><b>Uyarı:</b> bekleyen iş az, gece kadrosu kendini çıkarmıyor. Bu hâliyle zarar edersin.</div>' : '') +
    '<div class="alt">Önce mevcut fazla ve boştaki personel geceye kaydırılır; yalnız kadro kuralının gerektirdiği kadar yeni kişi alınır. Otomatik atama ve haftalık rotasyon açılır.</div>' +
    '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="gecekuronay">Evet, kur</button><button class="btn" style="flex:1" data-act="' + (soruModu ? 'gecesoruhayir' : 'gecekurvazgec') + '">Şimdi değil</button></div>';
  return h;
}

// Ofis > Vardiyalar: gece vardiyası ve vardiya ayarları tek kartta
// Ofis dışından vardiya / gece vardiyası ayarına kısayol (Atölye ve Personel ekranları)
function vardiyaKisayol() {
  return '<button class="btn kucuk" style="flex:1" data-act="vardiyaac">Vardiya ayarları · gece ' + (S.mesai.gece ? 'açık' : 'kapalı') + '</button>';
}
function vardiyaAyarKarti() {
  const V = S.vard, acik = !!S.mesai.gece;
  const yapan = atamaYapan('gunduz') || atamaYapan('gece');
  const ac = (txt, on, act, attr) => '<button class="btn kucuk ' + (on ? 'birincil' : '') + '" style="flex:1" data-act="' + act + '"' + (attr || '') + '>' + txt + '</button>';
  let h = '<div class="kart ' + (acik ? 'vurgulu' : '') + '"><div class="kart-ust"><h3>Vardiya ayarları</h3><span class="et ' + (acik ? 'sari' : '') + '">' + (acik ? 'Gece AÇIK · 22:00-06:00' : 'Gece kapalı') + '</span></div>';
  if (acik) {
    const N = geceNet(), am = geceAmir();
    h += '<div class="alt">Gece çalışanın maaşı %25 fazla; geceleri hata ve uç kırılma ihtimali biraz artar. Kapatınca gece personeli gündüze alınır.' + (am ? '<br>Vardiya amiri: <b>' + am.ad + '</b>' : '') + '</div>' +
      (N ? '<div class="satir"><span>Son ' + N.gun + ' gün gece neti (tahmin)</span><b class="' + (N.net >= 0 ? 'iyi' : 'kotu') + '">' + (N.net < 0 ? '-' : '') + geceTl(Math.abs(N.net)) + '</b></div>' : '') +
      '<div class="butonlar"><button class="btn tehlike" style="flex:1" data-act="gecekapat">' + ik('ay') + 'Gece vardiyasını kapat</button></div>';
  } else {
    const U = geceUygunluk(null);
    h += '<div class="alt">Kurulumu tek adımda yapar: vardiya sorumluları, gece kadrosu ve ayarlar. Önce mevcut personel kaydırılır.</div>' +
      (U.ok ? '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="gecekurac">' + ik('ay') + 'Gece vardiyası kur</button></div>'
            : '<div class="alt kotu">' + geceErkenMetin(U) + '</div><div class="butonlar"><button class="btn pasif" style="flex:1" data-act="gecekurac">' + ik('ay') + 'Gece vardiyası kur</button></div>');
  }
  h += '<div class="alt-baslik" style="margin:8px 0 4px">Atama ve rotasyon</div><div class="butonlar">' +
    (yapan ? ac('Otomatik atama: ' + (atamaOtoAcik() ? 'açık' : 'kapalı'), atamaOtoAcik(), 'atamaoto') : '<div class="alt">Otomatik atama için vardiya sorumlusu ya da fabrika müdürü gerekir.</div>') + '</div>';
  if (acik) {
    h += '<div class="butonlar">' + ac('Rotasyon: ' + (V.rotasyon ? 'açık' : 'kapalı'), V.rotasyon, 'vardayar', ' data-a="rotasyon"') + ac('Ekip döner: ' + (V.ekipDon ? 'evet' : 'hayır'), V.ekipDon, 'vardayar', ' data-a="ekipDon"') + '</div>' +
      (S.sorumlu && !S.sorumlu2 ? '<div class="butonlar">' + ac(S.mesai.geceSorumlu ? 'Sorumlu geceleri de nöbette (+%25)' : 'Gece nöbetçi sorumlu yok', S.mesai.geceSorumlu, 'gecesorumlu') + '</div>' : '') +
      '<div class="alt">Rotasyon: ekipler her Pazartesi bütün olarak gündüz/gece yer değiştirir.</div>';
  }
  const srl = sorumlular();
  if (srl.length) h += '<div class="alt-baslik" style="margin:8px 0 4px">Sorumlu kuralları</div><div class="butonlar">' + srl.map(sr => '<button class="btn kucuk" style="flex:1" data-act="kurallar" data-id="' + sr.id + '">' + sr.ad + '</button>').join('') + '</div>';
  return h + '</div>';
}
