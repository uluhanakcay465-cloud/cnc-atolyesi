'use strict';
/* =====================================================================
   yonetim.js — Yönetim kadrosu ve personel sistemi.
   1. Vardiya sorumluları (en çok 2): gündüz/gece, haftalık rotasyon, devir notu, vardiya karşılaştırması.
   (Sonraki bölümler bu dosyaya eklenir: kalıphane/dökümhane sorumlusu, makine türü kapasitesi,
    personel kararları, kadro kuralı, yedek eleman ve yerine adam koyma.)
   ===================================================================== */

const VARD_GUN = 7;                 // rotasyon haftası
const VARD_PRIM = 3000;             // iyi giden vardiyanın sorumlusuna ve ekibine prim
const VARD_PRIM_MORAL = 10;
// Türkçe hâl ekleri: yönelme (-e/-a), belirtme (-ı/-i/-u/-ü)
function trEk(ad, tur) {
  const sesli = 'aıoueiöü', ar = 'aıou';
  let son = ''; for (let i = ad.length - 1; i >= 0; i--) if (sesli.includes(ad[i].toLowerCase())) { son = ad[i].toLowerCase(); break; }
  const bitis = sesli.includes(ad[ad.length - 1].toLowerCase());
  const kalin = son ? ar.includes(son) : false, yuvarlak = 'ouöü'.includes(son);
  const ek = tur === 'e' ? (kalin ? 'a' : 'e') : (kalin ? (yuvarlak ? 'u' : 'ı') : (yuvarlak ? 'ü' : 'i'));
  return ad + "'" + (bitis ? 'y' : '') + ek;
}
const yonelme = ad => trEk(ad, 'e'), belirtme = ad => trEk(ad, 'i');
const HAFTA_GUNLERI = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

const vardBos = () => ({ gunduz: { parca: 0, hurda: 0, ariza: 0, uc: 0 }, gece: { parca: 0, hurda: 0, ariza: 0, uc: 0 } });
function vardVarsayilan() { return { ters: false, rotasyon: true, ekipDon: true, hafta: vardBos(), onceki: null, devir: vardBos(), prim: false }; }
function pYetkiVarsayilan() { return { acik: false, max: 0, butce: 30000, harcanan: 0, ay: 0 }; }

const sorumlular = () => (S && S.sorumlu ? [S.sorumlu, S.sorumlu2].filter(Boolean) : []);
const gunduzSorumlu = () => S.sorumlu2 ? (S.vard.ters ? S.sorumlu2 : S.sorumlu) : S.sorumlu;
const geceSorumlu = () => S.sorumlu2 ? (S.vard.ters ? S.sorumlu : S.sorumlu2) : (S.sorumlu && S.mesai.geceSorumlu ? S.sorumlu : null);
const srKural = sr => (sr && sr.kurallar) || S.kurallar;
const srMaas = sr => Math.round(sr.maas * (geceAcikMi() && geceSorumlu() === sr ? GECE_MAAS_CARPAN : 1));
const suVardiya = () => (geceSaatiMi() && geceAcikMi()) ? 'gece' : 'gunduz';
const suSorumlu = () => suVardiya() === 'gece' ? geceSorumlu() : gunduzSorumlu();
const ikinciAdayAcik = () => !!(S.sorumlu && !S.sorumlu2 && S.mesai.gece);
const haftaGunu = () => (S.gun - 1) % VARD_GUN;                // 0 = Pazartesi
const haftayaKalan = () => VARD_GUN - haftaGunu();

function vardSay(alan) {
  const V = S && S.vard;
  if (!V) return;
  const v = suVardiya();
  V.hafta[v][alan]++; V.devir[v][alan]++;
}

// Hangi hafta kim hangi vardiyada: { gunduz, gece } (ters = true ise yer değişmiş)
function vardiyaDagilimi(sonraki) {
  if (!S.sorumlu2) return { gunduz: S.sorumlu, gece: geceSorumlu() };
  const ters = sonraki && S.vard.rotasyon ? !S.vard.ters : S.vard.ters;
  return ters ? { gunduz: S.sorumlu2, gece: S.sorumlu } : { gunduz: S.sorumlu, gece: S.sorumlu2 };
}

// ---- Vardiya devri: vardiya bitince kısa not (BİLGİ) ----
function vardiyaDevir(v) {
  if (!S.vard || !S.sorumlu) return;
  const d = S.vard.devir[v], sr = v === 'gece' ? geceSorumlu() : gunduzSorumlu();
  S.vard.devir[v] = vardBos().gunduz;
  if (!sr && v === 'gece') return;
  const par = [d.parca + ' parça'];
  if (d.hurda) par.push(d.hurda + ' hurda');
  if (d.uc) par.push(d.uc + ' uç kırıldı');
  if (d.ariza) par.push(d.ariza + ' arıza');
  const bk = S.makineler.filter(m => S.gun >= m.kurulumGunu && !m.arizaTur && bakimKalan(m) <= 1);
  if (bk.length) par.push(kisaAd(bk[0]) + (bk.length > 1 ? ' ve ' + (bk.length - 1) + ' makinede' : "'de") + ' bakım gerekiyor');
  const metin = (sr ? ilgi(sr.ad) + ' ' : '') + (v === 'gece' ? 'gece' : 'gündüz') + ' vardiyası: ' + par.join(', ') + '.';
  bildir(metin, 'bilgi', { sev: 0, popup: false });
  if (sr) sr.log.push({ gun: S.gun, saat: S.saat >= 24 ? S.saat - 24 : S.saat, metin: 'Devir notu bıraktı: ' + par.join(', ') + '.' });
}

// ---- Haftalık rotasyon (Pazartesi) ----
// Rotasyon: ekipler BÜTÜN olarak yer değiştirir (gündüz ekibi geceye, gece ekibi gündüze). Önce vardiyalar dengelenir, böylece döndükten sonra da dengeli kalır.
function ekipDondur() {
  const dg = vardiyaDengeOneri(); if (dg) vardiyaDengele(dg, null);
  let n = 0;
  for (const m of S.makineler) { const a = m.operatorId; m.operatorId = m.geceOperatorId || null; m.geceOperatorId = a || null; if (a || m.operatorId) n++; }
  for (const p of S.personel) if (kadroOperatorMu(p)) { p.vardiya = vardiyaOf(p) === 'gece' ? 'gunduz' : 'gece'; p.vardiyaBas = S.gun; }
  // slotu kayıtlı vardiyasına uymayanlar (eski kayıt tutarsızlığı) boşaltılır, yeniden atama doldurur
  for (const m of S.makineler) {
    const g = personelBul(m.operatorId), e = personelBul(m.geceOperatorId);
    if (g && vardiyaOf(g) !== 'gunduz') m.operatorId = null;
    if (e && vardiyaOf(e) !== 'gece') m.geceOperatorId = null;
  }
  if (camMevcut().gunduz && camMevcut().gece) for (const c of camcilar()) c.vardiya = c.vardiya === 'gece' ? 'gunduz' : 'gece';   // CAM programcıları da ekibiyle döner
  return n;
}

function ekipIdleri(v) { return S.personel.filter(p => (p.vardiya === 'gece' ? 'gece' : 'gunduz') === v).map(p => p.id); }

function haftaBasi() {
  const V = S.vard, dag = vardiyaDagilimi(false);
  V.onceki = { gunduz: V.hafta.gunduz, gece: V.hafta.gece, gun: S.gun - VARD_GUN,
    ad: { gunduz: dag.gunduz ? dag.gunduz.ad : null, gece: dag.gece ? dag.gece.ad : null },
    sid: { gunduz: dag.gunduz ? dag.gunduz.id : null, gece: dag.gece ? dag.gece.id : null },
    ekip: { gunduz: ekipIdleri('gunduz'), gece: ekipIdleri('gece') } };
  V.hafta = vardBos(); V.prim = false;
  if (!(S.sorumlu2 && V.rotasyon && S.mesai.gece)) return;
  V.ters = !V.ters;
  for (const sr of sorumlular()) if (sr.gorev) { if (sr.gorev.tip === 'program') bosYazici(sr.gorev); sr.gorev = null; }
  let ek = '';
  if (V.ekipDon) { const n = ekipDondur(); ek = n < 0 ? ' Ekipler dönmedi: gündüz/gece kadrosu dengesiz (önce kadroyu dengele).' : n ? ' Operatör ekipleri de döndü (' + n + ' makine).' : ''; }
  const y = vardiyaDagilimi(false);
  if (V.ekipDon) vardiyaAtaTum(true);                    // rotasyon sonrası gündüz ve gece atamaları yeniden dağıtılır (kilitliler hariç)
  if (S.fm) { const once = SR_CUR; SR_CUR = S.fm; try { sLog('Fabrika müdürü ' + S.fm.ad + ' vardiyaları değiştirdi: ' + y.gunduz.ad + ' gündüz, ' + y.gece.ad + ' gece.', 'bilgi', { sev: 0, popup: false }); } finally { SR_CUR = once; } }
  bildir('Hafta başı: ' + y.gunduz.ad + ' gündüz, ' + y.gece.ad + ' gece vardiyasına geçti.' + ek, 'bilgi', { sev: 0, popup: false });
}

// Prim: geçen hafta daha iyi giden vardiyanın sorumlusuna ve ekibine
const vardPuan = h => h.parca - 3 * h.hurda - 2 * h.ariza - 2 * h.uc;
function vardOnculuk() {
  const o = S.vard.onceki;
  if (!o || !S.sorumlu2) return null;
  const a = vardPuan(o.gunduz), b = vardPuan(o.gece);
  if (a === b) return null;
  return a > b ? 'gunduz' : 'gece';
}
function vardPrimVer() {
  const v = vardOnculuk(), V = S.vard;
  if (!v || V.prim) return;
  if (S.para < VARD_PRIM) { toast('Prim için kasada ' + tl(VARD_PRIM) + ' yok.', 'uyari'); return; }
  paraEkle(-VARD_PRIM); V.prim = true;
  const sr = sorumlular().find(x => x.id === V.onceki.sid[v]);
  if (sr) { sr.prim = (sr.prim || 0) + 1; sr.xp += 24; }
  for (const id of V.onceki.ekip[v]) { const p = personelBul(id); if (p) { p.moral = Math.min(100, moralDeger(p) + VARD_PRIM_MORAL); p.sadakat = Math.min(100, sadakatDeger(p) + 2); } }
  bildir('Prim verildi: ' + (sr ? sr.ad + ' ve ' : '') + (v === 'gece' ? 'gece' : 'gündüz') + ' ekibi ' + tl(VARD_PRIM) + ' prim aldı, moral yükseldi.', 'iyi');
  kaydet();
}

function vardAyar(alan) {
  if (alan === 'rotasyon' || alan === 'ekipDon') S.vard[alan] = !S.vard[alan];
  kaydet();
}

// Kuralları diğer sorumluya kopyala
function kuralKopyala(kimden) {
  if (!S.sorumlu2) return;
  const kaynak = kimden === '2' ? S.sorumlu2.kurallar : S.kurallar;
  const adres = kimden === '2' ? 'ana' : '2';
  const kopya = Object.assign({}, kaynak);
  if (adres === '2') S.sorumlu2.kurallar = kopya; else S.kurallar = kopya;
  bildir((kimden === '2' ? S.sorumlu2.ad : S.sorumlu.ad) + ' kuralları ' + (kimden === '2' ? S.sorumlu.ad : S.sorumlu2.ad) + "'e kopyalandı.", 'bilgi', { sev: 0, popup: false });
  kaydet();
}

// ---- Günlük / saatlik kancalar ----
function yonetimGunluk() {
  if (!S.vard) S.vard = vardVarsayilan();
  if (haftaGunu() === 0 && S.gun > 1) haftaBasi();
  kalipSorGunluk();
  ekTrafoGunluk();
  vardiyaAtaTum(false);
  uzmanTakip();
  isgGunluk();
  fmGunluk();
  vardiyaDengeKontrol();
  fazlaTakip();
  fmTrafoOneri();
  personelKararlari();
}
// 5 eksen operatörü 3 eksende çalışıyorsa ve 5 eksen/3+2 tezgâhta iş geldiyse (operatörsüz) saatlik olarak kendi makinesine döner
function uzmanGeriDon() {
  if (!atamaOtoAcik() || S.saat === S.uzmanSaat) return;
  S.uzmanSaat = S.saat;
  for (const v of ['gunduz', 'gece']) {
    if (v === 'gece' && !S.mesai.gece) continue;
    const slot = v === 'gece' ? 'geceOperatorId' : 'operatorId';
    const bosOzel = S.makineler.some(m => S.gun >= m.kurulumGunu && atamaOzel(m) && atamaOzelHazir(m) && !personelBul(m[slot]));
    if (!bosOzel) continue;
    const baska = S.personel.some(p => p.gorev === UZMAN_GOREV && vardiyaOf(p) === v && !atamaUzunYok(p) && (() => { const m = S.makineler.find(x => x[slot] === p.id); return !m ? !S.makineler.some(x => x.operatorId === p.id || x.geceOperatorId === p.id) : (!atamaOzel(m) && !atamaKilitli(m, p.id)); })());
    if (baska) vardiyaAta(v, false);
  }
}
// 5 eksen operatörü kaç gündür 3 eksen/köprülü makinede? 7+ gün sürerse müdür/sorumlu öneri verir
function uzmanTakip() {
  const K0 = S.kadro; K0.bekle = K0.bekle || {};
  let uzun = 0;
  for (const p of S.personel) {
    if (p.gorev !== UZMAN_GOREV) continue;
    const m = S.makineler.find(x => x.operatorId === p.id || x.geceOperatorId === p.id);
    if (m && !atamaOzel(m)) { if (!p.disiBas) p.disiBas = S.gun; if (S.gun - p.disiBas >= 7) uzun++; } else p.disiBas = 0;
  }
  if (!uzun || S.gun < (K0.bekle.uzmanBos || 0)) return;
  const kim = kararVerici('gunduz'); if (!kim) return;
  K0.bekle.uzmanBos = S.gun + 14;
  const metin = '5 eksen operatörü boşa harcanıyor (' + uzun + ' kişi 7+ gündür 3 eksende çalışıyor): 5 eksen iş alalım ya da operatör azaltalım';
  kararLog(kim, kim.unvan + ' ' + kim.ad + ' öneriyor: ' + metin + '.', 'bilgi');
  bildir(kim.unvan + ' ' + kim.ad + ' öneriyor: ' + metin + '.', 'bilgi', { sev: 1, popup: false, git: { sekme: 'personel' } });
}
function yonetimSaat(sr) {
  uzmanGeriDon();
  if (S.makineler.some(m => m.robot)) { ayarYenile(); robotIsDagit(); }
  fmSaat();
  dokumSorumluSaat();
  yedekSaat(false);
}
const yonetimMaas = () => (S && S.kalipSor ? S.kalipSor.maas : 0);

// ---- Arayüz: vardiya çizelgesi ----
function vardiyaCizelgeKarti() {
  if (!S.sorumlu) return '';
  const V = S.vard, iki = !!S.sorumlu2;
  const bu = vardiyaDagilimi(false), gel = vardiyaDagilimi(true);
  const ad = sr => sr ? sr.ad : '—';
  const satir = (a, b, c) => '<div class="satir" style="flex-wrap:wrap"><span>' + a + '</span><span style="text-align:right">' + b + '</span><span style="text-align:right">' + c + '</span></div>';
  let h = '<div class="kart bolum-cnc"><div class="kart-ust"><h3>Vardiya çizelgesi</h3><span class="et ' + (iki ? 'sari' : '') + '">' + HAFTA_GUNLERI[haftaGunu()] + '</span></div>';
  if (!iki) {
    h += '<div class="alt">Tek vardiya sorumlun var: ' + S.sorumlu.ad + '. İkinci sorumlu gece vardiyası açıkken alınabilir (Personel &gt; Vardiya sorumlusu). İki sorumlu olunca gündüz/gece her hafta yer değiştirir.</div></div>';
    return h;
  }
  h += satir('', '<b>Bu hafta</b>', '<b>Gelecek hafta</b>') + satir('Gündüz', ad(bu.gunduz), V.rotasyon && S.mesai.gece ? ad(gel.gunduz) : ad(bu.gunduz)) + satir('Gece', ad(bu.gece), V.rotasyon && S.mesai.gece ? ad(gel.gece) : ad(bu.gece));
  h += '<div class="alt">' + (S.mesai.gece ? 'Rotasyon: ' + haftayaKalan() + ' gün sonra (Pazartesi).' : 'Gece vardiyası kapalı: ikinci sorumlu boşta, rotasyon yok.') + '</div>';
  h += '<div class="butonlar"><button class="btn kucuk ' + (V.rotasyon ? 'birincil' : '') + '" style="flex:1" data-act="vardayar" data-a="rotasyon">Rotasyon: ' + (V.rotasyon ? 'açık' : 'kapalı') + '</button><button class="btn kucuk ' + (V.ekipDon ? 'birincil' : '') + '" style="flex:1" data-act="vardayar" data-a="ekipDon">Ekip döner: ' + (V.ekipDon ? 'evet' : 'hayır') + '</button></div>';
  const tab = (baslik, d, adlar) => '<div class="alt-baslik" style="margin:6px 0 2px">' + baslik + '</div>' +
    satir('', '<b>Gündüz' + (adlar ? ' · ' + adlar.gunduz : '') + '</b>', '<b>Gece' + (adlar ? ' · ' + adlar.gece : '') + '</b>') +
    satir('Parça', d.gunduz.parca, d.gece.parca) + satir('Hurda', d.gunduz.hurda, d.gece.hurda) + satir('Arıza (uç dahil)', d.gunduz.ariza + d.gunduz.uc, d.gece.ariza + d.gece.uc);
  h += tab('Bu hafta (şimdiye kadar)', V.hafta, null);
  if (V.onceki) {
    h += tab('Geçen hafta', V.onceki, V.onceki.ad);
    const v = vardOnculuk();
    h += v ? '<div class="alt">Geçen hafta ' + (v === 'gece' ? 'gece' : 'gündüz') + ' vardiyası daha iyiydi' + (V.prim ? ' (prim verildi).' : '.') + '</div><div class="butonlar"><button class="btn ' + (V.prim ? 'pasif' : 'birincil') + '" data-act="vardprim">' + (V.prim ? 'Prim verildi' : 'İyi vardiyaya prim ver · ' + tl(VARD_PRIM)) + '</button></div>' : '<div class="alt">İki vardiya başa baş.</div>';
  } else h += '<div class="alt">İlk hafta bitince karşılaştırma ve prim seçeneği çıkar.</div>';
  return h + '</div>';
}

// =====================================================================
// 1b. Kalıphane sorumlusu (sadece Sanayi Sitesi, en az 2 kalıpçı)
// =====================================================================
const KALIPHANE_MIN_KALIPCI = 2;
const KALIPSOR_MAAS_CARPAN = 1.7;
const KALIPSOR_ETKI = { rev: [0, 0.25, 0.40, 0.55, 0.70], gecikme: [0, 0.15, 0.25, 0.35, 0.45], hiz: [0, 0.02, 0.04, 0.06, 0.08] };
const DENEME_REV = 0.25, DENEME_ESIK = 0.85;     // tesviye ve deneme aşaması: %85 üretimden sonra
const KALIPSOR_UYARI_ARA = 5;                    // gecikme uyarıları arası gün

const kalipciler = () => S.personel.filter(p => p.gorev === 'Kalıpçı');
const kalipSorAcik = () => !!(S.sanayi && kalipciler().length >= KALIPHANE_MIN_KALIPCI);
function kalipSorEtki(alan) {
  const ks = S && S.kalipSor;
  if (!ks) return 0;
  return KALIPSOR_ETKI[alan][ks.seviye] * (ks.karakter === 'titiz' ? 1.1 : ks.karakter === 'gevsek' ? 0.8 : 1);
}

function kalipSorAdayUret() {
  const seviye = sec([1, 2, 2, 3, 3, 4]);
  const maas = Math.round(SEVIYE_MAAS[seviye] * KALIPSOR_MAAS_CARPAN * sehir().maasCarpan / 100) * 100;
  return { id: yeniId(), ad: sec(ISIMLER), seviye, karakter: sec(Object.keys(SORUMLU_KARAKTERLER)), maas };
}

function yonetimAdaylari(zorla) {
  if (S.kalipSor || !kalipSorAcik()) { S.kalipSorAdaylari = []; return; }
  if (zorla || !S.kalipSorAdaylari.length || S.gun - (S.kadro.kAdayGun || 0) >= SORUMLU_ADAY_GUN) {
    S.kalipSorAdaylari = Array.from({ length: rastgeleTam(1, 2) }, kalipSorAdayUret);
    S.kadro.kAdayGun = S.gun;
  }
}

function kalipSorAl(id) {
  const a = S.kalipSorAdaylari.find(x => x.id === id);
  if (!a || S.kalipSor) return;
  if (!kalipSorAcik()) { toast('Kalıphane sorumlusu için Sanayi Sitesi ve en az ' + KALIPHANE_MIN_KALIPCI + ' kalıpçı lazım.', 'uyari'); return; }
  S.kalipSor = { id: a.id, ad: a.ad, seviye: a.seviye, xp: SEVIYE_XP[a.seviye], karakter: a.karakter, maas: a.maas, log: [], dun: [], tanim: 'Kalıphane sorumlusu', prim: 0 };
  S.kalipSorAdaylari = [];
  bildir('Kalıphane sorumlusu ' + a.ad + ' işe başladı (' + SORUMLU_KARAKTERLER[a.karakter].ad + ', seviye ' + a.seviye + '). Aylık ' + tl(a.maas) + '. Kalıp projelerini o takip eder.', 'iyi');
  kaydet();
}

function kalipSorCikar() {
  const ks = S.kalipSor;
  if (!ks) return;
  S.kalipSor = null;
  bildir(ks.ad + ' kalıphane sorumluluğundan ayrıldı.', 'bilgi');
  yonetimAdaylari(true);
  kaydet();
}

function kalipLog(metin, tip, secenek) {
  const ks = S.kalipSor;
  if (!ks) return;
  bildir(metin, tip || 'bilgi', secenek);
  ks.log.push({ gun: S.gun, saat: S.saat, metin });
  if (ks.log.length > SORUMLU_LOG_MAX) ks.log.shift();
}

// Projenin bitiş tahmini: kaç gün gecikir (>0 ise gecikir)
function projeGecikmeTahmin() {
  const P = S.proje;
  if (!P) return 0;
  const H = projeMakineler(P.kopru, P.eksen).reduce((t, m) => t + makineHizi(m), 0) || 1;
  const fason = P.fason.reduce((t, f) => t + f.adet, 0);
  const kalanAdet = Math.max(0, P.adet - P.biten - fason);
  const gun = kalanAdet * P.cycle / (H * projeGunSaat() * PROJE_VERIM * 0.85);   // diğer işlerle paylaşım payı
  const tasarim = P.tasarimBitis && S.gun < P.tasarimBitis ? P.tasarimBitis - S.gun : 0;
  return Math.ceil(S.gun + tasarim + gun - P.sonGun);
}

function projeAsama(P) {
  if (P.tasarimBitis && S.gun < P.tasarimBitis) return 'Tasarım';
  return P.biten / P.adet >= DENEME_ESIK ? 'Tesviye ve deneme' : 'İmalat';
}

// Tesviye ve deneme: kalıphane sorumlusu planlarsa uyumsuzluk ihtimali düşer
function projeDenemeKontrol(P) {
  if (P.deneme || P.biten / P.adet < DENEME_ESIK) return;
  P.deneme = true;
  const olas = Math.max(0.03, DENEME_REV - tasarimEtki('rev') * 0.5) * (1 - kalipSorEtki('rev'));
  if (sansli(olas)) {
    const g = Math.min(P.partiBoyu, P.biten);
    P.biten -= g;
    bildir(P.musteri + ' projesinin tesviye ve deneme aşamasında uyumsuzluk çıktı: ' + g + ' adet yeniden işlenecek.', 'uyari');
    if (S.kalipSor) kalipLog('Kalıphane sorumlusu ' + S.kalipSor.ad + ': deneme aşamasında uyumsuzluk çıktı, düzeltme planladı.', 'bilgi', { sev: 0, popup: false });
  } else if (S.kalipSor) kalipLog('Kalıphane sorumlusu ' + S.kalipSor.ad + ': ' + P.parca + ' tesviye ve deneme aşamasını sorunsuz geçti.', 'iyi', { sev: 0, popup: false });
}

function kalipSorGunluk() {
  const ks = S.kalipSor;
  if (!ks) return;
  ks.dun = ks.log; ks.log = [];
  ks.xp += 10;
  if (ks.seviye < MAX_SEVIYE && ks.xp >= SEVIYE_XP[ks.seviye + 1]) { ks.seviye++; bildir('Kalıphane sorumlusu ' + ks.ad + ' seviye atladı (Seviye ' + ks.seviye + ').', 'iyi'); }
  const P = S.proje;
  if (!P) return;
  const gec = projeGecikmeTahmin();
  if (gec >= 2 && S.gun - (P.uyariGun || -99) >= KALIPSOR_UYARI_ARA) {
    P.uyariGun = S.gun;
    const metin = 'Kalıphane sorumlusu ' + ks.ad + ': ' + P.parca + ' ' + gec + ' gün gecikebilir' + (S.mesai.acik ? ' (mesai zaten açık).' : ', mesai açalım mı?');
    if (S.mesai.acik) kalipLog(metin, 'uyari', { sev: 1, popup: false });
    else { kalipLog(metin, 'uyari', { sev: 1, popup: false }); S.olaylar.push({ tip: 'kalipuyari', gec, parca: P.parca }); }
  }
}

function kalipUyariKarar(secim) {
  const o = S.olaylar[0];
  if (o && o.tip === 'kalipuyari' && secim === 'mesai' && !S.mesai.acik) {
    S.mesai.acik = true;
    bildir('Akşam mesaisi açıldı: ' + o.parca + ' projesine yetişmek için.', 'bilgi');
  }
  S.olaylar.shift();
}

// =====================================================================
// 1c. Dökümhane sorumlusu (döküm ustası yükseltilir)
// =====================================================================
const DOKUM_SOR_MAAS = 1.25;
function dokumSorumlusu() {
  const D = S && S.dokum;
  return D && D.sorumluId ? (D.ekip.find(e => e.id === D.sorumluId) || null) : null;
}
function dokumSorumluYap(id) {
  const D = S.dokum, e = D && D.ekip.find(x => x.id === id);
  if (!e || e.rol !== 'usta' || D.sorumluId) return;
  e.maas = Math.round(e.maas * DOKUM_SOR_MAAS / 100) * 100;
  D.sorumluId = id; D.sorumluLog = [];
  bildir(e.ad + ' dökümhane sorumlusu oldu (maaş ' + tl(e.maas) + '). Döküm işlerini o planlayacak.', 'iyi');
  kaydet();
}
function dokumSorumluBirak() {
  const D = S.dokum, e = dokumSorumlusu();
  if (!e) return;
  e.maas = Math.round(e.maas / DOKUM_SOR_MAAS / 100) * 100;
  D.sorumluId = null;
  bildir(e.ad + ' dökümhane sorumluluğunu bıraktı, yine döküm ustası.', 'bilgi');
  kaydet();
}
function dokumSorumluSaat() {
  const D = S.dokum, e = dokumSorumlusu();
  if (!D || !e || (e.rapor && S.gun < e.rapor) || !dokumHazir().ok) return;
  if (!D.sorumluLog) D.sorumluLog = [];
  const sr = { ad: e.ad, unvan: 'Dökümhane sorumlusu', seviye: dokumRolSeviye(e.xp), karakter: 'dengeli', log: D.sorumluLog, kurallar: Object.assign({}, S.kurallar, { dokumSorumlu: true }) };
  const once = SR_CUR; SR_CUR = sr;
  try { if (sansli(0.7)) sorumluDokum(sr); } finally { SR_CUR = once; }
}

// ---- Arayüz: kalıphane ----
function kalipSorKarti() {
  const ks = S.kalipSor;
  if (ks) {
    const kr = SORUMLU_KARAKTERLER[ks.karakter], P = S.proje, gec = P ? projeGecikmeTahmin() : 0;
    return '<div class="kart vurgulu bolum-cnc"><div class="kart-ust"><div><h3>' + ks.ad + '</h3><div class="alt">Kalıphane sorumlusu</div></div><div class="fiyat" style="font-size:15px">' + tl(ks.maas) + '/ay</div></div>' +
      '<div class="etiketler">' + bolumEt('cnc', 'Talaşlı İmalat') + '<span class="et sari">Seviye ' + ks.seviye + '</span><span class="et">' + kr.ad + '</span>' +
      (P ? '<span class="et ' + (gec > 0 ? 'uyari' : 'iyi') + '">' + (gec > 0 ? 'Proje ~' + gec + ' gün gecikebilir' : 'Proje zamanında') + '</span>' : '<span class="et">Proje yok</span>') + '</div>' +
      '<div class="alt">Kalıpçılara iş dağıtır, tesviye ve denemeyi planlar, gecikmeyi önceden uyarır. Revizyon ihtimali %' + Math.round(kalipSorEtki('rev') * 100) + ' azalır, kalıpçılar %' + Math.round(kalipSorEtki('hiz') * 100) + ' hızlanır. Yeni proje kabulü ve büyük harcamalar yine sana sorulur.</div>' +
      '<div><div class="enerji-et"><span>Tecrübe</span><span>%' + tecrubeCubugu(ks) + '</span></div><div class="cubuk"><i style="width:' + tecrubeCubugu(ks) + '%"></i></div></div>' +
      '<div class="butonlar"><button class="btn tehlike" data-act="kalipsorcikar">İşten çıkar</button></div></div>';
  }
  if (!S.sanayi) return '';
  if (!kalipSorAcik()) return '<div class="bos-mesaj">Kalıphane sorumlusu için en az ' + KALIPHANE_MIN_KALIPCI + ' kalıpçı lazım (şu an ' + kalipciler().length + ').</div>';
  if (!S.kalipSorAdaylari.length) return '<div class="bos-mesaj">Şu an kalıphane sorumlusu adayı yok.</div>';
  return S.kalipSorAdaylari.map(a => '<div class="kart bolum-cnc"><div class="kart-ust"><div><h3>' + a.ad + '</h3><div class="alt">Kalıphane sorumlusu adayı</div></div><div class="fiyat" style="font-size:15px">' + tl(a.maas) + '/ay</div></div>' +
    '<div class="etiketler"><span class="et sari">Seviye ' + a.seviye + '</span><span class="et">' + SORUMLU_KARAKTERLER[a.karakter].ad + '</span></div>' +
    '<div class="alt">Kalıp projelerini yönetir: gecikmeyi önceden uyarır, revizyon hatalarını azaltır.</div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="kalipsoral" data-id="' + a.id + '">Kalıphane sorumlusu al</button></div></div>').join('');
}

function dokumSorOzet() {
  const e = dokumSorumlusu();
  if (!e) return '';
  const log = logKutusu((S.dokum.sorumluLog || []), 'Henüz bir şey yapmadı.');
  return '<div class="kart bolum-dokum"><div class="kart-ust"><h3>Dökümhane sorumlusu ' + e.ad + '</h3><span class="et iyi">Planlıyor</span></div>' + log + '</div>';
}

function kalipSorOzet() {
  const ks = S.kalipSor;
  if (!ks) return '';
  const log = logKutusu(ks.log, 'Henüz bir şey yapmadı.');
  return '<div class="kart bolum-cnc"><div class="kart-ust"><h3>Bugün ' + ks.ad + ' ne yaptı</h3><span class="et iyi">Kalıphane</span></div>' + log + '</div>';
}

// =====================================================================
// 2. Makine türüne göre kapasite (5 eksen işleri diğer makineleri açlığa mahkûm etmesin)
// =====================================================================
const TUR_KUYRUK_GUN = 5;            // bir türün kuyruğu bu kadar günlük işi geçtiyse sorumlu o türe yeni iş almaz
const TUR_VERIM = 0.85;
const TUR_SIRA = ['eks3', 'kopru', 'eks32', 'eks5'];
const TUR_AD = { eks3: '3 eksen', kopru: 'Köprülü', eks32: '3+2 eksen', eks5: '5 eksen' };

const makineTur = m => { const d = makineDef(m); return d.kopru ? 'kopru' : (d.eksenSeviye || 0) >= 2 ? 'eks5' : (d.eksenSeviye || 0) === 1 ? 'eks32' : 'eks3'; };
const isTur = o => o.kopru ? 'kopru' : (o.eksenGerek || 0) >= 2 ? 'eks5' : (o.eksenGerek || 0) === 1 ? 'eks32' : 'eks3';
const turMakineleri = t => S.makineler.filter(m => S.gun >= m.kurulumGunu && makineTur(m) === t);
// İşin fiilen gideceği tür: kendi türünde makine yoksa onu yapabilen bir üst türe düşer (3+2 işi, 3+2 tezgâhı yoksa 5 eksene gider)
const TUR_YUKARI = { eks3: ['eks3', 'eks32', 'eks5', 'kopru'], eks32: ['eks32', 'eks5'], eks5: ['eks5'], kopru: ['kopru'] };
function etkinTur(o) {
  const T = isTur(o), l = TUR_YUKARI[T];
  return l.find(x => turMakineleri(x).length) || T;
}

// Her türün kuyruğu (gün): kalan iş saati / o türdeki makinelerin günlük kapasitesi. Makinesi olmayan tür yok sayılır.
function turKuyruk() {
  const gs = AYAR.mesaiBit - AYAR.mesaiBas, sonuc = {};
  const is = S.siparisler.aktif.filter(o => !o.bitti);
  for (const t of TUR_SIRA) {
    const mk = turMakineleri(t);
    if (!mk.length) continue;
    const H = mk.reduce((x, m) => x + makineDef(m).hiz * m.carp.hiz * (1 + 0.08 * m.yukselt), 0);
    const saat = is.filter(o => etkinTur(o) === t).reduce((x, o) => x + Math.max(0, o.adet - (o.iyi || 0)) * o.cycle, 0);
    sonuc[t] = saat / (H * gs * TUR_VERIM);
  }
  return sonuc;
}

// Parça seçiminde makine parkına göre ağırlık: 1 tane 5 eksen + 10 tane 3 eksen olan atölyeye çoğunlukla 3 eksen işi gelir
function turAgirlik(p) {
  const gerek = p.eksenGerek || 0;
  if (!gerek) return 1;
  const toplam = S.makineler.length || 1;
  const uygun = S.makineler.filter(m => (makineDef(m).eksenSeviye || 0) >= gerek).length;
  return sinirla(uygun / toplam * 4, 0.1, 1.5);
}

function turDolulukYaz() {
  const q = turKuyruk(), parca = [];
  for (const t of TUR_SIRA) if (q[t] !== undefined) parca.push(TUR_AD[t] + ': ' + (q[t] < 0.5 ? 'boş' : (Math.round(q[t] * 10) / 10 + '').replace('.', ',') + ' gün'));
  return parca;
}

function turDolulukKarti() {
  if (!S.makineler.length) return '';
  const q = turKuyruk();
  const et = TUR_SIRA.filter(t => q[t] !== undefined).map(t => {
    const sn = q[t] >= TUR_KUYRUK_GUN ? 'uyari' : q[t] < 1 ? 'iyi' : 'sari';
    return '<span class="et ' + sn + '">' + TUR_AD[t] + ' (' + turMakineleri(t).length + '): ' + (q[t] < 0.5 ? 'boş' : (Math.round(q[t] * 10) / 10 + '').replace('.', ',') + ' gün') + '</span>';
  }).join('');
  return '<div class="kart"><div class="kart-ust"><h3>Makine türü doluluğu</h3></div><div class="etiketler">' + et + '</div>' +
    '<div class="alt">Bir türün kuyruğu ' + TUR_KUYRUK_GUN + ' günü geçince sorumlu o türe yeni iş almaz; teklifte not düşer, karar sana kalır.</div></div>';
}

// =====================================================================
// Kadro kuralı (4a) ve ihtiyaç hesabı
// =====================================================================
// Her açık vardiya için gerekli operatör = makine sayısı + her 10 makineye 1 yedek (yukarı yuvarla)
const yedekGerek = n => Math.ceil(n / 10);
// Makine parkı kopyalama: yola çıkan makineler gelmeden kadroya sayılır (müdür operatörleri önceden alır)
const kopyaGelen = () => S.yerler.filter(y => y.gelen && y.gelen.kopya && y.gelen.gun - S.gun <= KOPYA_ONCE_GUN).length;
// Operatör ister: robotsuz makineler + robotlu ama seri dışı işteki makineler (+ yedek). Seri modundaki robotlu makineler: her 3'e 1 ayar operatörü (her açık vardiyada).
function kadroGerek() {
  const n = S.makineler.filter(m => !robotModu(m)).length + kopyaGelen();
  const A = ayarGerek(), yd = (n + A.n) ? yedekGerek(n + A.n) : 0, y = n ? n + yd : 0;   // yedek: robotlu makineler dahil her 10 makineye 1 (ayar operatörünün de yerine geçer)
  const gunduz = y + (n ? 0 : yd) + A.gunduz, gece = S.mesai.gece ? y + (n ? 0 : yd) + A.gece : 0;
  return { gunduz, gece, toplam: gunduz + gece, makine: n, robot: A.n, ayar: A, yedek: yd };
}
// Sayım yalnızca operatörün KAYITLI vardiyasına (p.vardiya) göre yapılır: o an mesaide olması, yerine geçmesi ya da makinede olup olmaması sayımı değiştirmez.
const kadroOperatorMu = p => (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV) && !p.ihbarGun && p.kursTur !== 'robot';
function kadroMevcut() {
  const op = S.personel.filter(kadroOperatorMu);       // kalıpçı, robot teknisyeni, montajcı, servis ayrı sayılır
  const gece = op.filter(p => p.vardiya === 'gece').length;
  return { gunduz: op.length - gece, gece };
}
// Vardiyalar arası dengesizlik: bir vardiyada fazla, diğerinde eksik varsa kaydırılacak kişi sayısı
function vardiyaDengeOneri() {
  if (!S.mesai.gece) return null;
  const kg = kadroGerek(), km = kadroMevcut();
  if (!kg.makine && !kg.robot) return null;
  for (const [k, h] of [['gunduz', 'gece'], ['gece', 'gunduz']]) {
    const n = Math.min(km[k] - kg[k], kg[h] - km[h]);
    if (n >= 1) return { kaynak: k, hedef: h, n };
  }
  return null;
}
// n kişiyi kaynak vardiyadan hedefe kaydır: önce makinesiz yedekler, sonra en düşük seviyeli; kilitli atamalar korunur. Kayıtlı vardiya KALICI değişir.
function vardiyaDengele(d, kim) {
  const kilit = p => S.makineler.some(m => atamaKilitli(m, p.id));
  const adaylar = S.personel.filter(p => p.gorev === 'Operatör' && vardiyaOf(p) === d.kaynak && !kilit(p))
    .sort((a, b) => (S.makineler.some(m => m.operatorId === a.id || m.geceOperatorId === a.id) - S.makineler.some(m => m.operatorId === b.id || m.geceOperatorId === b.id)) || (a.seviye - b.seviye) || (String(a.id) < String(b.id) ? -1 : 1));
  let n = 0;
  for (const p of adaylar) {
    if (n >= d.n) break;
    p.vardiya = d.hedef; p.vardiyaBas = S.gun; n++;
    for (const m of S.makineler) { if (m.operatorId === p.id) m.operatorId = null; if (m.geceOperatorId === p.id) m.geceOperatorId = null; }
  }
  if (n) {
    vardiyaAtaTum(false);
    if (kim) { const once = SR_CUR; SR_CUR = kim.sr || kim; try { sLog((kim.unvan ? kim.unvan + ' ' : 'Fabrika müdürü ') + kim.ad + ': ' + (d.kaynak === 'gece' ? 'Geceden' : 'Gündüzden') + ' ' + n + ' kişiyi ' + (d.hedef === 'gece' ? 'geceye' : 'gündüze') + ' kaydırdı (kadro dengesi).', 'bilgi', { sev: 0, popup: false }); } finally { SR_CUR = once; } }
    kaydet();
  }
  return n;
}
// Günlük: yetkili (fabrika müdürü ya da yetkisi açık sorumlu) kendisi dengeler; değilse patrona öneri yazar (7 günde bir)
function vardiyaDengeKontrol() {
  const d = vardiyaDengeOneri();
  if (!d) return;
  const fmu = S.fm && S.fm.fm ? S.fm : null;
  if (fmu && !subedeMi()) return;                          // ana tesiste müdür fmVardiyaDengele ile yapar
  const kim = kararVerici('gunduz'); if (!kim) return;
  if (fmu || (S.pYetki.acik && S.sorumlu)) { vardiyaDengele(d, kim); return; }
  const K0 = S.kadro; K0.bekle = K0.bekle || {};
  if (S.gun < (K0.bekle.denge || 0)) return;
  K0.bekle.denge = S.gun + 7;
  kararLog(kim, kim.unvan + ' ' + kim.ad + ' öneriyor: ' + (d.kaynak === 'gece' ? 'Geceden' : 'Gündüzden') + ' ' + d.n + ' kişiyi ' + (d.hedef === 'gece' ? 'geceye' : 'gündüze') + ' kaydır (Personel ihtiyacı kartı). Önce dengeleme, sonra işe alım.', 'bilgi');
}
// Kalıphane: projenin iş yüküne göre kalıpçı sayısı
function kalipciGerek() {
  if (!S.sanayi) return 0;
  const P = S.proje;
  if (P) return sinirla(1 + Math.ceil(projeMakineler(P.kopru, P.eksen).length / 2) + (projeGecikmeTahmin() > 0 ? 1 : 0), 2, 8);
  return kalipciler().length ? 2 : 0;
}

// =====================================================================
// 3. Sorumluların personel kararları
// =====================================================================
const personelAyi = () => Math.floor((S.gun - 1) / AYAR.odemeDongusu);
function yetkiButceKalan() {
  const Y = S.pYetki;
  if (Y.ay !== personelAyi()) { Y.ay = personelAyi(); Y.harcanan = 0; }
  return Y.butce - Y.harcanan;
}
const yetkiMax = () => S.pYetki.max || kadroToplamGerek();   // otomatik sınır tüm rolleri içerir

// Aday seçimi sorumlunun karakterine göre: titiz tecrübeli ve pahalıyı, gevşek ilk gelen ucuzu, diğerleri verimliyi seçer
function adaySec(liste, karakter) {
  if (!liste.length) return null;
  const s = liste.slice();
  if (karakter === 'titiz') s.sort((a, b) => (b.seviye - a.seviye) || (b.maas - a.maas));
  else if (karakter === 'gevsek') s.sort((a, b) => a.maas - b.maas);
  else s.sort((a, b) => (b.seviye / b.maas) - (a.seviye / a.maas));
  return s[0];
}

function kararVerici(tur) {
  const fmu = fabrikaMuduru();
  if (fmu && fmu.fm && tur !== 'kalipci') return { ad: fmu.ad, karakter: fmu.karakter, unvan: 'Fabrika müdürü', sr: fmu };
  if (tur === 'kalipci' && S.kalipSor) return { ad: S.kalipSor.ad, karakter: S.kalipSor.karakter, unvan: 'Kalıphane sorumlusu', kalip: true };
  const sr = (tur === 'gece' ? geceSorumlu() : null) || gunduzSorumlu() || S.sorumlu;
  return sr ? { ad: sr.ad, karakter: sr.karakter, unvan: sr.unvan || 'Sorumlu', sr } : null;
}
function kararLog(kim, metin, tip) {
  if (kim.kalip) kalipLog(metin, tip || 'bilgi', { sev: 0, popup: false });
  else { const once = SR_CUR; SR_CUR = kim.sr; try { sLog(metin, tip || 'bilgi', { sev: 0, popup: false }); } finally { SR_CUR = once; } }
}

function personelOtoIseAl(a, vardiya, makine) {
  S.adaylar = S.adaylar.filter(x => x.id !== a.id);
  const p = personelOlustur(a.ad, a.gorev, a.maas, a.seviye, a.ozellik, rastgeleTam(35, 65));
  if (vardiya === 'gece') { p.vardiya = 'gece'; p.vardiyaBas = S.gun; }
  S.personel.push(p);
  if (makine) operatorAta(makine.id, p.id, vardiya === 'gece');
  return p;
}

// Gündüz vardiyasında (kayıtlı) 5 eksen operatörü + kurstakiler, kurulu 5 eksen tezgâh sayısına yetiyor mu?
function uzmanYeterli() {
  const need = S.makineler.filter(m => S.gun >= m.kurulumGunu && makineDef(m).uzman).length;
  const var_ = S.personel.filter(p => (p.gorev === UZMAN_GOREV || (p.kursBitis && p.kursTur !== 'robot')) && !p.ihbarGun && (p.vardiya || 'gunduz') !== 'gece').length;
  return var_ >= need;
}
// Bir ihtiyaç bulur: { tur, aday | kursPersonel, makine, vardiya, maliyet, metin }
function personelIhtiyaci() {
  const kg = kadroGerek(), km = kadroMevcut();
  const kimGunduz = kararVerici('gunduz'); if (!kimGunduz) return null;
  const adaylar = tur => S.adaylar.filter(a => a.gorev === tur);
  // 1. 5 eksen tezgâh uzman operatörsüz
  for (const m of S.makineler) {
    if (S.gun < m.kurulumGunu || !makineDef(m).uzman) continue;
    const op = personelBul(m.operatorId);
    if (op && op.gorev === UZMAN_GOREV) continue;
    // 5 eksen operatörü sayısı tezgâh sayısına yetiyorsa yenisi alınmaz/kursa gönderilmez: boştaki uzman operatör tezgâhına geçer (iş yoksa operatörsüz kalması işe alım sebebi değildir)
    if (uzmanYeterli()) break;
    const a = adaySec(adaylar(UZMAN_GOREV), kimGunduz.karakter);
    if (a) return { tur: 'uzman', aday: a, makine: m, vardiya: 'gunduz', maliyet: a.maas, kim: kimGunduz, metin: m.ad + ' için 5 eksen operatörü ' + a.ad + ' (' + tl(a.maas) + '/ay)' };
    const kursa = S.personel.filter(p => p.gorev === 'Operatör' && !kursEngeli(p) && p.durum !== 'kurs').sort((x, y) => (S.makineler.some(q => q.operatorId === x.id) - S.makineler.some(q => q.operatorId === y.id)) || (y.seviye - x.seviye))[0];
    if (kursa) return { tur: 'kurs', personel: kursa, makine: m, vardiya: 'gunduz', maliyet: UZMAN_KURS_UCRET, kim: kimGunduz, metin: m.ad + ' operatörsüz: ' + kursa.ad + ' 5 eksen kursuna (' + tl(UZMAN_KURS_UCRET) + ', ' + UZMAN_KURS_GUN + ' gün)' };
  }
  // 1a. Fabrika müdürü: vardiya sorumlusu eksiği
  if (S.fm && S.sorumluAdaylari.length) {
    const a = adaySec(S.sorumluAdaylari.map(x => Object.assign({}, x, { gorev: 'Sorumlu' })), kimGunduz.karakter);
    if (a && (!S.sorumlu || (S.mesai.gece && !S.sorumlu2 && ikinciAdayAcik()))) return { tur: 'sorumlu', aday: S.sorumluAdaylari.find(x => x.id === a.id), vardiya: S.sorumlu ? 'gece' : 'gunduz', maliyet: a.maas, kim: kimGunduz, metin: (S.sorumlu ? 'gece ' : '') + 'vardiya sorumlusu ' + a.ad + ' (seviye ' + a.seviye + ', ' + tl(a.maas) + '/ay)' };
  }
  // 1b. CAM programcısı eksiği
  { const cg = camGerek(), cm = camMevcut();
    for (const v of ['gunduz', 'gece']) if (cg[v] > cm[v] && S.camciAdaylari.length) {
      const a = adaySecCam(), kim = kararVerici(v) || kimGunduz;
      if (a) return { tur: 'cam', aday: a, vardiya: v, maliyet: a.maas, kim, metin: (v === 'gece' ? 'gece' : 'gündüz') + ' CAM programcısı ' + a.ad + ' (CAM ' + a.cam + ', ' + tl(a.maas) + '/ay)' };
    } }
  // 1c. robot teknisyeni eksiği (her 4 robot hücresine 1)
  { const rg = robotTeknGerek();
    if (rg.gece > rg.geceMevcut && rg.gunduz <= rg.mevcut) { const a = adaySec(adaylar(ROBOT_GOREV), kimGunduz.karakter); if (a) return { tur: 'robotekn', aday: a, vardiya: 'gece', maliyet: a.maas, kim: kimGunduz, metin: 'GECE robot teknisyeni ' + a.ad + ' (' + tl(a.maas) + '/ay)' }; }
    if (rg.gunduz > rg.mevcut) { const a = adaySec(adaylar(ROBOT_GOREV), kimGunduz.karakter); if (a) return { tur: 'robotekn', aday: a, vardiya: 'gunduz', maliyet: a.maas, kim: kimGunduz, metin: 'robot teknisyeni ' + a.ad + ' (' + tl(a.maas) + '/ay)' }; } }
  // 2. operatörsüz sıradan makine
  const bos = S.makineler.find(m => S.gun >= m.kurulumGunu && !m.operatorId && !makineDef(m).uzman && !robotModu(m));
  if (bos && km.gunduz < kg.gunduz) { const a = adaySec(adaylar('Operatör'), kimGunduz.karakter); if (a) return { tur: 'operator', aday: a, makine: bos, vardiya: 'gunduz', maliyet: a.maas, kim: kimGunduz, metin: bos.ad + ' için operatör ' + a.ad + ' (seviye ' + a.seviye + ', ' + tl(a.maas) + '/ay)' }; }
  // 3. kalıphane: proje yetişmeyecekse kalıpçı
  if (S.sanayi && S.proje && kalipciler().length < kalipciGerek() && projeGecikmeTahmin() > 0) {
    const kim = kararVerici('kalipci'), a = adaySec(adaylar('Kalıpçı'), kim.karakter);
    if (a) return { tur: 'kalipci', aday: a, vardiya: 'gunduz', maliyet: a.maas, kim, metin: 'kalıpçı ' + a.ad + ' (seviye ' + a.seviye + ', ' + tl(a.maas) + '/ay): proje yetişmeyecek' };
  }
  // 4. kadro eksiği (yedek dahil)
  // Yalnız ŞİRKET GENELİNDE toplam eksik varsa işe alım önerilir; vardiyalar arası dengesizlik önce dengelemeyle çözülür.
  const toplamEksik = (kg.gunduz + kg.gece) - (km.gunduz + km.gece);
  for (const v of (toplamEksik > 0 && !vardiyaDengeOneri() ? ['gunduz', 'gece'].sort((a, b) => (kg[b] - km[b]) - (kg[a] - km[a])) : [])) {
    if (kg[v] > 0 && km[v] < kg[v]) {
      const kim = kararVerici(v), a = kim && adaySec(adaylar('Operatör'), kim.karakter);
      if (a) return { tur: 'kadro', aday: a, vardiya: v, maliyet: a.maas, kim, metin: (v === 'gece' ? 'gece' : 'gündüz') + ' vardiyası için operatör ' + a.ad + ' (' + tl(a.maas) + '/ay)' };
    }
  }
  return null;
}

// Fazla personel: sadece öneri (işten çıkarma kararını sorumlu vermez)
// Toplam fazlalık (iki vardiya birlikte, 1 kişi tolerans)
const toplamFazla = () => { const kg = kadroGerek(), km = kadroMevcut(); return (kg.makine || kg.robot) ? (km.gunduz + km.gece) - (kg.gunduz + kg.gece) - 1 : 0; };
// Günlük takip: fazlalık kesintisiz kaç gündür sürüyor
function fazlaTakip() {
  const K0 = S.kadro;
  if (toplamFazla() > 0 && !vardiyaDengeOneri()) { if (!K0.fazlaBas) K0.fazlaBas = S.gun; }
  else { K0.fazlaBas = 0; K0.fazlaKisi = null; }
}
// Fazla personel: yalnız toplam fazlalık en az 7 gün kesintisiz sürerse; önerilen kişi sabit (en düşük seviye, en yeni)
function fazlaPersonelOnerisi() {
  const K0 = S.kadro, f = toplamFazla();
  if (f <= 0 || !K0.fazlaBas || S.gun - K0.fazlaBas < 7 || vardiyaDengeOneri()) return null;
  const sirala = (a, b) => (a.seviye - b.seviye) || ((a.xp || 0) - (b.xp || 0)) || (String(a.id) < String(b.id) ? 1 : -1);
  const bosta = S.personel.filter(p => p.gorev === 'Operatör' && !S.makineler.some(m => m.operatorId === p.id || m.geceOperatorId === p.id));
  let p = K0.fazlaKisi && bosta.find(x => x.id === K0.fazlaKisi);
  if (!p) { p = bosta.slice().sort(sirala)[0]; if (p) K0.fazlaKisi = p.id; }
  return p ? { v: vardiyaOf(p), fazla: f, p, gun: S.gun - K0.fazlaBas } : null;
}

function personelKararUygula(k) {
  const kim = k.kim;
  let p = null;
  if (k.tur === 'cam') {
    if (!S.camciAdaylari.some(x => x.id === k.aday.id)) return false;
    camciAl(k.aday.id, k.vardiya);
    kararLog(kim, kim.unvan + ' ' + kim.ad + ', ' + (k.vardiya === 'gece' ? 'gece' : 'gündüz') + ' CAM programcısı ' + belirtme(k.aday.ad) + ' işe aldı, maaş ' + tl(k.aday.maas) + '.', 'iyi');
    S.pYetki.harcanan += k.aday.maas;
    if (kim.sr && kim.sr.fm) fmSay(kim.sr, 'ise');
  } else if (k.tur === 'sorumlu') {
    if (!S.sorumluAdaylari.some(x => x.id === k.aday.id)) return false;
    sorumluAl(k.aday.id);
    kararLog(kim, kim.unvan + ' ' + kim.ad + ', vardiya sorumlusu ' + belirtme(k.aday.ad) + ' işe aldı, maaş ' + tl(k.aday.maas) + '.', 'iyi');
    S.pYetki.harcanan += k.aday.maas;
    if (kim.sr && kim.sr.fm) fmSay(kim.sr, 'ise');
  } else if (k.tur === 'kurs') {
    const kp = personelBul(k.personel.id);
    if (!kp || kursEngeli(kp)) return false;
    kursaGonder(kp.id); kp.kursSor = true; if (kim.sr && kim.sr.fm) fmSay(kim.sr, 'kurs');
    kararLog(kim, kim.unvan + ' ' + kim.ad + ': ' + kp.ad + ' 5 eksen kursuna gönderildi (' + tl(UZMAN_KURS_UCRET) + '), ' + k.makine.ad + ' operatörü için.');
  } else {
    if (!S.adaylar.some(x => x.id === k.aday.id)) return false;
    const makine = k.makine && makineBul(k.makine.id);
    p = personelOtoIseAl(k.aday, k.vardiya, makine && !(makineDef(makine).uzman && k.aday.gorev !== UZMAN_GOREV) ? makine : null);
    if (k.tur === 'kalipci') kararLog(kim, kim.unvan + ' ' + kim.ad + ', kalıpçı ' + belirtme(p.ad) + ' işe aldı, maaş ' + tl(p.maas) + '.', 'iyi');
    else kararLog(kim, kim.unvan + ' ' + kim.ad + ', ' + (k.tur === 'uzman' ? '5 eksen operatörü ' : k.tur === 'robotekn' ? 'robot teknisyeni ' : 'operatör ') + belirtme(p.ad) + ' işe aldı' + (makine ? ', ' + yonelme(kisaAd(makine)) + ' atadı' : '') + ', maaş ' + tl(p.maas) + '.', 'iyi');
    S.pYetki.harcanan += p.maas;
    if (kim.sr && kim.sr.fm) fmSay(kim.sr, 'ise');
  }
  if (k.tur === 'kurs') S.pYetki.harcanan += UZMAN_KURS_UCRET;
  yetkiButceKalan();
  return true;
}

function personelKararlari() {
  const Y = S.pYetki, K0 = S.kadro;
  K0.bekle = K0.bekle || {};
  yetkiButceKalan();
  if (S.olaylar.some(o => o.tip === 'personelonay')) return;
  const k = personelIhtiyaci();
  if (!k) { fazlaOneri(); return; }
  if (robotDogalAktif() && robotFazla() > 0 && ['kurs', 'cam', 'sorumlu', 'uzman', 'robotekn', 'kalipci'].indexOf(k.tur) < 0) return;   // doğal azalma: işe alım donduruldu
  if (S.gun < (K0.bekle[k.tur] || 0)) return;
  if (!Y.acik) {                                          // yetki verilmemiş: sadece öneri
    K0.bekle[k.tur] = S.gun + 7;
    kararLog(k.kim, k.kim.unvan + ' ' + k.kim.ad + ' öneriyor: ' + k.metin + '. Personel kararları sende.', 'bilgi');
    return;
  }
  const asan = [];
  if (S.pYetki.max && kadroToplamMevcut() >= yetkiMax() && k.tur !== 'kurs')   // otomatik sınırda rol bazlı eksik işe alımı engellemez; elle sınır tüm rolleri sayar
    asan.push('kadro sınırı (' + yetkiMax() + ' kişi) aşılıyor');
  if (k.maliyet > yetkiButceKalan()) asan.push('aylık bütçe (' + tl(Y.butce) + ') aşılıyor');
  if (asan.length) {                                      // sınırın dışı: patrona sor
    K0.bekle[k.tur] = S.gun + 3;
    S.olaylar.push({ tip: 'personelonay', k: { tur: k.tur, aday: k.aday, personel: k.personel && { id: k.personel.id, ad: k.personel.ad }, makine: k.makine && { id: k.makine.id, ad: k.makine.ad }, vardiya: k.vardiya, maliyet: k.maliyet, kim: { ad: k.kim.ad, karakter: k.kim.karakter, unvan: k.kim.unvan, kalip: !!k.kim.kalip, srId: k.kim.sr ? k.kim.sr.id : 0 }, metin: k.metin }, sebep: asan.join(', ') });
    bildir(k.kim.unvan + ' ' + k.kim.ad + ' onay istiyor: ' + k.metin + ' (' + asan.join(', ') + ').', 'uyari', { sev: 1, popup: false });
    return;
  }
  personelKararUygula(k);
}

function fazlaOneri() {
  const f = fazlaPersonelOnerisi(), K0 = S.kadro;
  if (!f || S.gun < (K0.bekle.fazla || 0)) return;
  const kim = kararVerici('gunduz');
  if (!kim) return;
  K0.bekle.fazla = S.gun + 14;
  kararLog(kim, kim.unvan + ' ' + kim.ad + ' öneriyor: şirket genelinde ' + f.fazla + ' kişi fazla (' + f.gun + ' gündür). İşten çıkarılabilecek: ' + f.p.ad + ' (seviye ' + f.p.seviye + '). Karar sende.', 'bilgi');
}

// Patron kararı (onay penceresi)
function personelOnayKarar(onay) {
  const o = S.olaylar[0];
  if (!o || o.tip !== 'personelonay') return;
  S.olaylar.shift();
  const k = o.k;
  if (!onay) { S.kadro.bekle[k.tur] = S.gun + 10; return; }
  const kim = k.kim.kalip ? k.kim : Object.assign({}, k.kim, { sr: sorumlular().find(x => x.id === k.kim.srId) || (S.fm && S.fm.id === k.kim.srId ? S.fm : null) || S.sorumlu });
  personelKararUygula(Object.assign({}, k, { kim, personel: k.personel && personelBul(k.personel.id) || k.personel, makine: k.makine && makineBul(k.makine.id) || k.makine }));
}

function personelCikar(id) {
  const p = personelBul(id);
  if (!p || S.personel.length <= 1) return;
  S.personel = S.personel.filter(x => x.id !== id);
  for (const m of S.makineler) { if (m.operatorId === id) m.operatorId = null; if (m.geceOperatorId === id) m.geceOperatorId = null; }
  for (const st of S.stajyerler) if (st.ustaId === id) st.ustaId = null;
  bildir(p.ad + ' işten çıkarıldı.', 'bilgi');
  kaydet();
}

function yetkiAyar(alan, d) {
  const Y = S.pYetki;
  if (alan === 'acik') Y.acik = !Y.acik;
  else if (alan === 'max') Y.max = sinirla((Y.max || kadroToplamGerek()) + d, 1, 120);
  else if (alan === 'otomax') Y.max = 0;
  else if (alan === 'butce') Y.butce = sinirla(Y.butce + d, 0, 400000);
  kaydet();
}

// ---- Arayüz: ihtiyaç kartı ve yetki ayarları ----
function ihtiyacKarti() {
  if (!S.makineler.length) return '';
  const kg = kadroGerek(), km = kadroMevcut(), Y = S.pYetki;
  const satir = (ad, gerek, var_, birim) => {
    const fark = var_ - gerek;
    return '<div class="satir" style="flex-wrap:wrap"><span>' + ad + ': ' + gerek + (birim || '') + ' gerekli, ' + var_ + ' var</span><b class="' + (fark < 0 ? 'kotu' : fark > 1 ? 'sari' : 'iyi') + '">' + (fark < 0 ? (-fark) + ' eksik' : fark > 1 ? (fark - 1) + ' fazla' : 'Tam') + '</b></div>';
  };
  const f = fazlaPersonelOnerisi(), ih = personelIhtiyaci(), dn = vardiyaDengeOneri();
  let h = '<div class="kart bolum-cnc"><div class="kart-ust"><h3>Personel ihtiyacı</h3><span class="et ' + (Y.acik ? 'sari' : '') + '">Karar: ' + (Y.acik ? 'sorumlu' : 'patron') + '</span></div>' +
    satir('Gündüz', kg.gunduz, km.gunduz) + (kg.gece ? satir('Gece', kg.gece, km.gece) : '') +
    satir('Gündüz CAM', camGerek().gunduz, camMevcut().gunduz, ' programcı') + (camGerek().gece ? satir('Gece CAM', camGerek().gece, camMevcut().gece, ' programcı') : '') +
    (S.sanayi ? satir('Kalıphane', kalipciGerek(), kalipciler().length, ' kalıpçı') : '') +
    (kg.robot ? satir('Ayar operatörü (robot)', kg.ayar.gunduz, ayarKisiler('gunduz').length, ' kişi') + (kg.ayar.gece ? satir('Gece ayar operatörü', kg.ayar.gece, ayarKisiler('gece').length, ' kişi') : '') + satir('Robot teknisyeni', robotTeknGerek().gunduz, robotTeknGerek().mevcut, ' kişi') + (robotTeknGerek().gece ? satir('Gece robot teknisyeni', robotTeknGerek().gece, robotTeknGerek().geceMevcut, ' kişi') : '') : '') +
    '<div class="alt">Gerekli kadro = her açık vardiyada operatör isteyen makine sayısı + her 10 makineye 1 yedek' + (kg.robot ? ' + her 3 robotlu makineye 1 ayar operatörü (robot sadece seri işte operatörsüz çalışır)' : '') + ' (' + kg.makine + ' makine' + (kg.robot ? ', ' + kg.robot + ' robotlu' : '') + ', ' + kg.yedek + ' yedek).</div>';
  if (dn) h += '<div class="alt-baslik" style="margin:4px 0 0">Dengeleme önerisi</div><div class="alt">' + (dn.kaynak === 'gece' ? 'Geceden' : 'Gündüzden') + ' ' + dn.n + ' kişiyi ' + (dn.hedef === 'gece' ? 'geceye' : 'gündüze') + ' kaydır. Toplam kadro yeterli; işe alım ya da işten çıkarma gerekmez.</div><div class="butonlar"><button class="btn birincil" data-act="vardenge">' + (dn.kaynak === 'gece' ? 'Geceden' : 'Gündüzden') + ' ' + dn.n + ' kişiyi ' + (dn.hedef === 'gece' ? 'geceye' : 'gündüze') + ' kaydır</button></div>';
  h += ayarKartBlok();
  if (ih && !dn && !Y.acik && S.sorumlu) h += '<div class="alt-baslik" style="margin:4px 0 0">Öneri</div><div class="alt">' + ih.kim.unvan + ' ' + ih.kim.ad + ': ' + ih.metin + '. Adaylar listesinden işe alabilirsin ya da aşağıdan kararı sorumluya devret.</div>';
  h += robotFazlaKart();
  if (f) h += '<div class="alt-baslik" style="margin:4px 0 0">Fazla personel önerisi</div><div class="alt">' + 'Toplamda ' + f.fazla + ' kişi fazla (' + f.gun + ' gündür sürüyor). İşten çıkarma sadece sende: ' + f.p.ad + ' (seviye ' + f.p.seviye + ', ' + tl(f.p.maas) + ').</div><div class="butonlar"><button class="btn tehlike kucuk" style="flex:1" data-act="personelcikar" data-id="' + f.p.id + '">' + f.p.ad + ' işten çıkar</button></div>';
  return h + '</div>' + yetkiKarti();
}

function yetkiKarti() {
  if (!S.sorumlu && !S.kalipSor && !S.fm) return '';
  const Y = S.pYetki, kalan = yetkiButceKalan();
  return '<div class="kart"><div class="kart-ust"><h3>Sorumlu yetkisi: personel</h3><span class="et ' + (Y.acik ? 'iyi' : '') + '">' + (Y.acik ? 'Açık' : 'Kapalı') + '</span></div>' +
    '<div class="alt">Açıkken sorumlular boş tezgâh için operatör işe alır, 5 eksen kursuna gönderir, kalıpçı alır. Aşağıdaki sınırların dışına çıkan her karar sana sorulur. İşten çıkarma kararını sorumlu vermez.</div>' +
    '<div class="butonlar"><button class="btn ' + (Y.acik ? 'birincil' : '') + '" data-act="yetkiayar" data-a="acik">Personel kararlarını sorumlu versin: ' + (Y.acik ? 'açık' : 'kapalı') + '</button></div>' +
    '<div class="satir"><span>En fazla toplam personel' + (Y.max ? '' : ' (otomatik)') + '</span><b>' + yetkiMax() + ' kişi</b></div>' +
    '<div class="segment"><button data-act="yetkiayar" data-a="max" data-d="-1">-1</button><button data-act="yetkiayar" data-a="max" data-d="1">+1</button><button data-act="yetkiayar" data-a="otomax">Otomatik</button></div>' +
    '<div class="satir"><span>Aylık işe alım / kurs bütçesi</span><b>' + tl(Y.butce) + '</b></div>' +
    '<div class="segment"><button data-act="yetkiayar" data-a="butce" data-d="-5000">-5.000</button><button data-act="yetkiayar" data-a="butce" data-d="5000">+5.000</button></div>' +
    '<div class="alt">Bu ay kalan: ' + tl(Math.max(0, kalan)) + '. Aday seçimi sorumlunun karakterine göre: titiz tecrübeli (pahalı), gevşek ilk gelen ucuz adayı alır.</div></div>';
}

// =====================================================================
// 4. İş durmasın: yedek eleman ve yerine adam koyma
// =====================================================================
let YONETIM_YERINE = true;           // test için kapatılabilir
const YEDEK_HIZ = [1, 1.03, 1.05];   // vardiyada 0 / 1 / 2+ yedek: üretim bu kadar hızlanır
const YEDEK_XP = 0.5;                // yedek, yardımcı işlerde saatte bu kadar tecrübe kazanır
const YERINE_HIZ = { yedek: 0.95, baska: 0.92, mesai: 0.95, kalip: 0.95, sorumlu: 0.70 };
const YERINE_HATA = { yedek: 0.015, baska: 0.02, mesai: 0.02, kalip: 0.015, sorumlu: 0.04 };

const hsNow = () => S.gun * 100 + S.saat;
const vardiyaOf = q => q.vardiya === 'gece' ? 'gece' : 'gunduz';
const atanmisMi = (q, gece) => S.makineler.some(x => (gece ? x.geceOperatorId : x.operatorId) === q.id);
function yedekler(v) {
  const gece = v === 'gece';
  return S.personel.filter(q => vardiyaOf(q) === v && q.gorev === 'Operatör' && !q.ayar && !atanmisMi(q, gece));   // ayar görevindeki operatör yedek sayılmaz
}
let YEDEK_ONBELLEK = { hs: 0, gunduz: 1, gece: 1 };
function yedekHiz(gece) {
  const hs = hsNow();
  if (YEDEK_ONBELLEK.hs !== hs) {
    YEDEK_ONBELLEK = { hs, gunduz: YEDEK_HIZ[Math.min(2, yedekler('gunduz').filter(operatorHazir).length)], gece: YEDEK_HIZ[Math.min(2, yedekler('gece').filter(operatorHazir).length)] };
  }
  return gece ? YEDEK_ONBELLEK.gece : YEDEK_ONBELLEK.gunduz;
}
// Yedek elemanlar yardımcı işlerde (çapak alma, malzeme hazırlama, parça bağlama) tecrübe kazanır
function yedekSaat(gece) {
  for (const q of yedekler(gece ? 'gece' : 'gunduz')) {
    if (!operatorHazir(q) || q.alHs === hsNow()) continue;
    q.xp += YEDEK_XP;
    if (q.seviye < MAX_SEVIYE && q.xp >= SEVIYE_XP[q.seviye + 1]) { q.seviye++; bildir(q.ad + ' (yedek) seviye atladı! (Seviye ' + q.seviye + ')', 'iyi'); S.olaylar.push({ tip: 'zam', id: q.id }); }
  }
}

const operatorMesgul = q => !!q && q.alHs === hsNow();
function operatorIsaretle(q) { q.calHs = hsNow(); }

function onemSkoru(o) { return o ? (o.projeId ? 1e6 : 0) + o.fiyat / Math.max(1, o.sonGun - S.gun + 1) : 0; }
const makineBosMu = x => { const ox = x.siparisId ? aktifSiparis(x.siparisId) : null; return S.gun < x.kurulumGunu || !ox || !ox.programli || ox.bitti || !!x.arizaTur || x.durSaat > 0 || x.durdu; };

function sorumluOperator(sr) {
  if (!sr.opKisi) sr.opKisi = { id: 's' + sr.id, sorumluOp: true, ad: sr.ad, seviye: sr.seviye, ozellik: 'dakik', gorev: 'Operatör', xp: 0, maas: sr.maas, moral: 100, durum: 'ok' };
  sr.opKisi.seviye = sr.seviye;
  return sr.opKisi;
}

function yokNeden(asil, m) {
  if (!asil) return 'tezgâhında operatör yok';
  if (asil.durum === 'rapor') return 'raporlu';
  if (asil.durum === 'hasta') return 'hasta';
  if (asil.durum === 'kurs') return 'kursta';
  if (asil.durum === 'gec') return 'geç kaldı';
  if (S.temizlik && S.temizlik.kim === asil.id) return 'temizlikte';
  return 'bu tezgâhı kullanamıyor';
}

// Asıl operatör yoksa makineye kim bakacak? Sıra: yedek, boştaki/önemsiz işteki operatör, diğer vardiyadan gönüllü (mesai), kalıpçı/tecrübeli, sorumlu
function yerineAdam(m, gece, asil, o) {
  if (!YONETIM_YERINE) return null;
  const v = gece ? 'gece' : 'gunduz';
  const sr = gece ? geceSorumlu() : gunduzSorumlu();
  if (!sr) return null;
  const hs = hsNow(), uzman = !!makineDef(m).uzman, kalipIs = !!(o && o.kategori === 'kalip');
  const uygun = q => q && q !== asil && operatorHazir(q) && q.calHs !== hs && q.alHs !== hs && !(S.temizlik && S.temizlik.kim === q.id) && (!uzman || q.gorev === UZMAN_GOREV);
  const ayni = S.personel.filter(q => vardiyaOf(q) === v);
  const kalipciMi = q => q.gorev === 'Kalıpçı';
  const slotOp = x => personelBul(gece ? x.geceOperatorId : x.operatorId);
  const imp = onemSkoru(o);
  let q = null, tur = '';
  // 1. vardiyanın yedek elemanı
  q = ayni.filter(x => uygun(x) && !atanmisMi(x, gece) && (x.gorev === 'Operatör' || (uzman && x.gorev === UZMAN_GOREV) || (kalipIs && kalipciMi(x)))).sort((a, b) => (kalipIs ? kalipciMi(b) - kalipciMi(a) : 0) || b.seviye - a.seviye)[0];
  if (q) tur = 'yedek';
  // 2. boşta olan ya da daha az önemli işteki operatör
  if (!q) {
    let en = null, enSkor = Infinity;
    for (const x of S.makineler) {
      if (x === m) continue;
      const k = slotOp(x);
      if (!uygun(k) || (kalipciMi(k) && !kalipIs)) continue;
      const bos = makineBosMu(x), skor = bos ? 0 : onemSkoru(aktifSiparis(x.siparisId));
      if (!bos && skor >= imp * 0.5) continue;
      if (skor < enSkor) { en = k; enSkor = skor; }
    }
    if (en) { q = en; tur = 'baska'; }
  }
  // 3. diğer vardiyadan mesaiye kalmak isteyen
  if (!q && S.mesai.gece) {
    q = S.personel.filter(x => vardiyaOf(x) !== v && uygun(x) && moralDeger(x) >= 40 && ((x.id * 7 + S.gun * 13) % 10) < 6)
      .sort((a, b) => b.seviye - a.seviye)[0];
    if (q) tur = 'mesai';
  }
  // 4. kalıphane: başka kalıpçı ya da tecrübeli operatör
  if (!q && (kalipIs || (asil && kalipciMi(asil)))) {
    q = ayni.filter(x => uygun(x) && (kalipciMi(x) || (x.seviye >= 3 && x.gorev === 'Operatör')) && (!atanmisMi(x, gece) || makineBosMu(S.makineler.find(y => (gece ? y.geceOperatorId : y.operatorId) === x.id) || m) || onemSkoru(aktifSiparis((S.makineler.find(y => (gece ? y.geceOperatorId : y.operatorId) === x.id) || {}).siparisId)) < imp))
      .sort((a, b) => kalipciMi(b) - kalipciMi(a) || b.seviye - a.seviye)[0];
    if (q) tur = 'kalip';
  }
  // 5. son çare: sorumlu kendisi geçer (özel tezgâhlarda olmaz)
  if (!q && !uzman && !sr.gorev && sr.opHs !== hs) { q = sorumluOperator(sr); tur = 'sorumlu'; sr.opHs = hs; }
  if (!q) return null;
  q.alHs = hs;
  if (tur === 'mesai') { q.mesaiBugun = true; q.mesaiUcret = (q.mesaiUcret || 0) + q.maas / AYLIK_CALISMA_SAATI * MESAI_UCRET_CARPANI; }
  // kayıt ve bildirim (aynı kişi aynı vardiyada bir kez)
  const anahtar = S.gun + ':' + v + ':' + q.id;
  m.yerine = { id: q.id, ad: q.ad, gun: S.gun, saat: S.saat };
  if (m.yerKey !== anahtar) {
    m.yerKey = anahtar;
    const turAd = { yedek: 'yedek ', baska: 'boştaki ', mesai: 'diğer vardiyadan mesaiyle ', kalip: 'kalıphaneden ' }[tur] || '';
    const metin = tur === 'sorumlu' ? (asil ? asil.ad + ' ' + yokNeden(asil) + ', sorumlu ' + sr.ad + ' ' + m.ad + ' tezgâhında kendisi çalışıyor.' : m.ad + ' tezgâhı operatörsüz, sorumlu ' + sr.ad + ' kendisi çalışıyor.')
      : (asil ? asil.ad + ' ' + yokNeden(asil) + ', sorumlu ' + sr.ad + ' ' + m.ad + ' tezgâhına ' + turAd + belirtme(q.ad) + ' koydu.' : m.ad + ' tezgâhı operatörsüz, sorumlu ' + sr.ad + ' ' + turAd + belirtme(q.ad) + ' koydu.');
    bildir(metin, 'bilgi', { sev: 0, popup: false });
    sr.log.push({ gun: S.gun, saat: S.saat >= 24 ? S.saat - 24 : S.saat, metin });
    if (sr.log.length > SORUMLU_LOG_MAX) sr.log.shift();
  }
  // yerine geçen ustası kadar iyi değilse yavaşlar ve biraz daha çok hata yapar
  const fark = asil ? Math.max(0, asil.seviye - q.seviye) : 0;
  return { p: q, tur, hiz: Math.max(0.7, YERINE_HIZ[tur] - 0.03 * fark), hata: YERINE_HATA[tur] + 0.006 * fark };
}

// Kimse yoksa makine durur ve patrona bildirim gider
function yerinesizBildir(m, gece, asil) {
  S.istat.opsuz = (S.istat.opsuz || 0) + 1;
  const sr = gece ? geceSorumlu() : gunduzSorumlu();
  if (!sr || m.yerinesizGun === S.gun) return;
  m.yerinesizGun = S.gun;
  const ozel = makineDef(m).uzman;
  bildir(m.ad + ' tezgâhı duruyor: ' + (asil ? asil.ad + ' ' + yokNeden(asil) + ', ' : 'operatörü yok, ') + (ozel ? 'bu tezgâhı kullanabilen başka kimse yok.' : 'yerine koyacak kimse yok.'), 'uyari', { sev: 1, popup: false, git: { sekme: 'personel' } });
}

// 5 eksen kursu bitince sorumlu başlattıysa operatör 5 eksen tezgâhına geçer
function kursSonrasiAta(p) {
  if (!p.kursSor) return;
  p.kursSor = false;
  const m = S.makineler.find(x => makineDef(x).uzman && S.gun >= x.kurulumGunu && !(personelBul(x.operatorId) && personelBul(x.operatorId).gorev === UZMAN_GOREV));
  if (!m) return;
  operatorAta(m.id, p.id, false);
  bildir(p.ad + ' kursu bitirdi ve ' + m.ad + ' tezgâhına geçti.', 'bilgi', { sev: 0, popup: false });
}

// =====================================================================
// CAM programcısı kadro kuralı: her açık vardiyada makine sayısı / 10 (yukarı yuvarla)
// =====================================================================
const camcilar = () => (S && S.camcilar) || [];
const camVardiya = c => (c.vardiya === 'gece' && S.mesai.gece) ? 'gece' : 'gunduz';
const suCamVardiya = () => geceSaatiMi() ? 'gece' : 'gunduz';
function camGerek() {
  const n = S.makineler.length + kopyaGelen(), g = n ? Math.ceil(n / CAM_MAKINE_ORAN) : 0, ge = (S.mesai.gece && n) ? g : 0;
  return { gunduz: g, gece: ge, toplam: g + ge };
}
function camMevcut() {
  const ge = camcilar().filter(c => camVardiya(c) === 'gece').length;
  return { gunduz: camcilar().length - ge, gece: ge };
}
const camFazla = () => camcilar().length >= Math.max(1, camGerek().toplam);
const camMaas = c => Math.round(c.maas * (camVardiya(c) === 'gece' ? GECE_MAAS_CARPAN : 1));
const camciMaasToplam = () => camcilar().reduce((t, c) => t + camMaas(c), 0);
// Şu anki vardiyada boştaki programcı (iki programcı aynı vardiyadaysa iş yükü paylaşılır)
function camciSec() {
  const v = suCamVardiya();
  return camcilar().find(c => !c.gorev && camVardiya(c) === v) || null;
}
const camciBos = () => !!camciSec();
function adaySecCam() { return S.camciAdaylari.slice().sort((a, b) => b.cam - a.cam || a.maas - b.maas)[0] || null; }

function camciKadroKarti() {
  const g = camGerek(), m = camMevcut();
  const satir = (ad, gerek, var_) => '<div class="satir"><span>' + ad + ': ' + gerek + ' gerekli, ' + var_ + ' var</span><b class="' + (var_ < gerek ? 'kotu' : 'iyi') + '">' + (var_ < gerek ? (gerek - var_) + ' eksik' : 'tamam') + '</b></div>';
  let h = '<div class="kart bolum-cnc"><div class="kart-ust"><h3>CAM kadrosu</h3></div>' + satir('Gündüz CAM', g.gunduz, m.gunduz) + (g.gece ? satir('Gece CAM', g.gece, m.gece) : '') +
    '<div class="alt">Her açık vardiya için makine sayısı / 10 (yukarı yuvarla) programcı gerekir. Gece programcısı yoksa gece gelen işlerin programı gündüze kalır (ya da gece sorumlusu yavaş yazar).</div></div>';
  h += camcilar().map(c => {
    const v = camVardiya(c);
    return '<div class="kart bolum-cnc"><div class="kart-ust"><div><h3>' + c.ad + '</h3><div class="alt">CAM programcısı · ' + (v === 'gece' ? 'Gece' : 'Gündüz') + ' vardiyası</div></div><div class="fiyat" style="font-size:15px">' + tl(camMaas(c)) + '/ay</div></div>' +
      '<div class="etiketler">' + bolumEt('cnc', 'Talaşlı İmalat') + '<span class="et ' + (v === 'gece' ? 'sari' : '') + '">' + (v === 'gece' ? 'Gece' : 'Gündüz') + '</span><span class="et">CAM ' + yildizYaz(c.cam) + '</span>' + (c.gorev ? '<span class="et sari">Program yazıyor (' + progYaz(c.gorev.saat) + ')</span>' : '<span class="et iyi">Boşta</span>') + '</div>' +
      '<div class="butonlar"><button class="btn tehlike" data-act="camcicikar" data-id="' + c.id + '">İşten çıkar</button></div></div>';
  }).join('');
  return h;
}
function camciAdayKartlari() {
  if (!kadroAcik()) return '<div class="bos-mesaj">Vardiya sorumlusuyla aynı şartta açılır (' + SORUMLU_MIN_MAKINE + ' makine, ' + SORUMLU_MIN_PERSONEL + ' personel).</div>';
  if (camFazla()) return '';
  if (!S.camciAdaylari.length) return '<div class="bos-mesaj">Şu an başvuran yok.</div>';
  const gece = camGerek().gece > 0;
  return S.camciAdaylari.map(a =>
    '<div class="kart"><div class="kart-ust"><div><h3>' + a.ad + '</h3><div class="alt">CAM programcısı adayı</div></div><div class="fiyat" style="font-size:15px">' + tl(a.maas) + '/ay</div></div>' +
    '<div class="etiketler"><span class="et ' + (a.cam >= 4 ? 'iyi' : '') + '">CAM ' + yildizYaz(a.cam) + '</span></div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="camcial" data-id="' + a.id + '" data-v="gunduz">Gündüze al</button>' + (gece ? '<button class="btn" data-act="camcial" data-id="' + a.id + '" data-v="gece">Geceye al</button>' : '') + '</div></div>').join('');
}
