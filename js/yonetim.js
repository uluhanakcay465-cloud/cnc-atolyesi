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
const geceSorumlu = () => S.sorumlu2 ? (S.vard.ters ? S.sorumlu : S.sorumlu2) : (S.sorumlu && (S.mesai.geceSorumlu || (typeof geceAmir === 'function' && geceAmir())) ? S.sorumlu : null);
const srKural = sr => (sr && sr.kurallar) || S.kurallar;
const srMaas = sr => Math.round(sr.maas * (geceAcikMi() && geceSorumlu() === sr && (S.sorumlu2 || S.mesai.geceSorumlu) ? GECE_MAAS_CARPAN : 1));   // vardiya amirli küçük tesiste sorumlu gece zammı almaz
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
  if (d.onarim) par.push(d.onarim + ' küçük arızayı kendisi onardı');
  const bk = S.makineler.filter(m => S.gun >= m.kurulumGunu && !m.arizaTur && bakimKalan(m) <= 1);
  if (bk.length) par.push(kisaAd(bk[0]) + (bk.length > 1 ? ' ve ' + (bk.length - 1) + ' makinede' : "'de") + ' bakım gerekiyor');
  const metin = (sr ? ilgi(sr.ad) + ' ' : '') + (v === 'gece' ? 'gece' : 'gündüz') + ' vardiyası: ' + par.join(', ') + '.';
  bildir(metin, 'bilgi', { sev: 0, popup: false });
  if (sr) sr.log.push({ gun: S.gun, saat: S.saat >= 24 ? S.saat - 24 : S.saat, metin: 'Devir notu bıraktı: ' + par.join(', ') + '.' });
}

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
  geceGunluk();
  fuarGunluk();
  donemGunluk();
  makineOneriGunluk();
  geceSoruGunluk();
  fmGunluk();
  vardiyaDengeKontrol();
  fazlaTakip();
  fmTrafoOneri();
  personelKararlari();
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
  h += '<div class="alt">Rotasyon ve ekip ayarları: Vardiya ayarları kartında.</div>';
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
  if (zorla || S.kalipSorAdaylari.length < 2 || S.gun - (S.kadro.kAdayGun || 0) >= SORUMLU_ADAY_GUN) {
    S.kalipSorAdaylari = Array.from({ length: rastgeleTam(2, 3) }, kalipSorAdayUret);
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
  return iaYonDugme('ksor', 'Kalıphane sorumlusu adayları Personel > İşe al > Yöneticiler ekranında.');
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
const TUR_SIRA = ['eks3', 'kopru', 'eks32', 'eks5', 'torna', 'tornac'];
const TUR_AD = { eks3: '3 eksen', kopru: 'Köprülü', eks32: '3+2 eksen', eks5: '5 eksen', torna: 'Torna', tornac: 'Döner takımlı torna' };

const makineTur = m => { const d = makineDef(m); return d.torna ? (d.torna >= 2 ? 'tornac' : 'torna') : d.kopru ? 'kopru' : (d.eksenSeviye || 0) >= 2 ? 'eks5' : (d.eksenSeviye || 0) === 1 ? 'eks32' : 'eks3'; };
const isTur = o => o.torna ? (o.torna >= 2 ? 'tornac' : 'torna') : o.kopru ? 'kopru' : (o.eksenGerek || 0) >= 2 ? 'eks5' : (o.eksenGerek || 0) === 1 ? 'eks32' : 'eks3';
// Tür başına makine listesi, makine dizisi/sayısı/gün değişmedikçe önbellekten (turKuyruk saatte onlarca kez çağrılır; 100 makinede en büyük hesap yükü)
let TUR_ONBELLEK = null;
function turGruplari() {
  const a = S.makineler, c = TUR_ONBELLEK;
  if (c && c.a === a && c.n === a.length && c.g === S.gun && c.s === a[a.length - 1] && c.b === a[0]) return c.m;
  const m = { eks3: [], kopru: [], eks32: [], eks5: [], torna: [], tornac: [] };
  for (const x of a) if (S.gun >= x.kurulumGunu) m[makineTur(x)].push(x);
  TUR_ONBELLEK = { a, n: a.length, g: S.gun, s: a[a.length - 1], b: a[0], m };
  return m;
}
const turMakineleri = t => turGruplari()[t];
// İşin fiilen gideceği tür: kendi türünde makine yoksa onu yapabilen bir üst türe düşer (3+2 işi, 3+2 tezgâhı yoksa 5 eksene gider)
function etkinTur(o) {
  const T = isTur(o), l = IS_UYUM[T];
  return l.find(x => turMakineleri(x).length) || T;
}

// Her türün kuyruğu (gün): kalan iş saati / o türdeki makinelerin günlük kapasitesi. Makinesi olmayan tür yok sayılır.
function turKuyruk() {
  const gs = AYAR.mesaiBit - AYAR.mesaiBas, sonuc = {}, cap = {}, yuk = {}, tasir = {};
  const is = S.siparisler.aktif.filter(o => !o.bitti);
  for (const t of TUR_SIRA) {
    const mk = turMakineleri(t);
    if (!mk.length) continue;
    const H = mk.reduce((x, m) => x + makineDef(m).hiz * m.carp.hiz * (1 + 0.08 * m.yukselt), 0);
    cap[t] = H * gs * TUR_VERIM;
    yuk[t] = is.filter(o => etkinTur(o) === t).reduce((x, o) => x + Math.max(0, o.adet - (o.iyi || 0)) * o.cycle, 0);
    tasir[t] = (t === 'eks3' || t === 'eks32') ? yuk[t] : 0;          // 5 eksen ve köprülü işler başka türe taşmaz
  }
  // Taşma: 3 eksen kuyruğu doluysa fazla iş boş 3+2 / 5 eksen kapasiteye geçer (5 eksen işlerine yer kalsın diye en çok TUR_TASMA_PAY kadar)
  for (const t of ['eks3', 'eks32']) {
    if (cap[t] === undefined) continue;
    let tas = Math.min(yuk[t] - TUR_KUYRUK_GUN * cap[t], tasir[t]);
    for (const u of IS_UYUM[t].slice(1)) {
      if (tas <= 0) break;
      if (cap[u] === undefined || u === 'kopru') continue;
      const k = Math.min(tas, Math.max(0, TUR_TASMA_PAY * TUR_KUYRUK_GUN * cap[u] - yuk[u]));
      if (k <= 0) continue;
      yuk[t] -= k; yuk[u] += k; tas -= k;
      if (t === 'eks3' && u === 'eks32') tasir.eks32 += k;
    }
  }
  for (const t of Object.keys(cap)) sonuc[t] = yuk[t] / cap[t];
  return sonuc;
}
// ---- Teslim süresine göre kapasite (gerçek boş makine-saati) ----
// Bir teklif için: işler teslim tarihine göre (EDF) türlerin kapasitesine yerleştirilir; teklif yalnız kendisi sığıyorsa ve mevcut işlerden hiçbirini kapasite dışına itmiyorsa kabul edilir.
// 3 eksen işi boş 3+2 / 5 eksen / köprülü kapasiteye taşabilir (üst makinelerin %30'u kısıtlı işlere ayrılır; ek maliyet düşüldükten sonra kâr >= UST_MIN_KAR olmalı).
const KAP_PROG_GUN = 1, KAP_REZERV = 0.3;
// Üst makine rezervi: 5 eksen / 3+2 kapasitesinin %30'u kısıtlı (5 eksen, 3+2) işlere ayrılır. AMA sırada o türden iş yoksa ve
// önümüzdeki E5K.yakinGun (2) günde teslimi olan böyle bir iş de yoksa rezerv sıfırdır: üst makineler 3 eksen ve 3+2 işlerini alır.
// 5 eksen işi gelince öncelik yine onda (e5Oncelik / isMakineEsle). S.ayarlar.rezervEski: eski sabit %30 (karşılaştırma testi).
// Köprülü rezervi hep %30 kalır (büyük parça işlerine yer).
function kapRezervTalep() {
  const T = { eks5: false, eks32: false };
  for (const o of S.siparisler.aktif) {
    if (o.bitti || o.projeId) continue;
    const t = isTur(o);
    if (t !== 'eks5' && t !== 'eks32') continue;
    if (!o.makineId || o.sonGun - S.gun <= E5K.yakinGun) T[t] = true;
  }
  T.eks32 = T.eks32 || T.eks5;                        // 5 eksen işi 3+2 tezgâha da gidemez ama 3+2 işleri 5 eksene taşar: ikisi birlikte korunur
  return T;
}
let KAP_REZERV_SIFIR = false;      // yalnız teşhis (bosSebepUst): rezervi geçici sıfırla
function kapRezerv(u) {
  if (KAP_REZERV_SIFIR && (u === 'eks5' || u === 'eks32')) return 0;
  if (S.ayarlar && S.ayarlar.rezervEski) return KAP_REZERV;
  if (u !== 'eks5' && u !== 'eks32') return KAP_REZERV;
  const k = KAP_REZERV_ONB;
  const g = S.gun * 100 + S.saat + ':' + S.siparisler.aktif.length;
  if (!k || k.s !== S || k.g !== g) KAP_REZERV_ONB = { s: S, g, v: kapRezervTalep() };
  return KAP_REZERV_ONB.v[u] ? KAP_REZERV : 0;
}
let KAP_REZERV_ONB = null;
let KAP_ONBELLEK = null;
function kapTemel() {
  const a = S.siparisler.aktif, k = S.gun * 100 + S.saat + ':' + a.length + ':' + S.makineler.length + ':' + (a[a.length - 1] ? a[a.length - 1].id : 0);
  if (KAP_ONBELLEK && KAP_ONBELLEK.k === k && KAP_ONBELLEK.s === S) return KAP_ONBELLEK.v;
  const gs = AYAR.mesaiBit - AYAR.mesaiBas, cap = {};
  for (const t of TUR_SIRA) {
    const mk = turMakineleri(t);
    if (mk.length) cap[t] = mk.reduce((x, m) => x + makineDef(m).hiz * m.carp.hiz * (1 + 0.08 * m.yukselt), 0) * gs * TUR_VERIM;
  }
  const isler = [];
  for (const o of a) {
    if (o.bitti || seriHazirBekler(o)) continue;
    let w, due;
    if (o.seri) { w = Math.max(0, Math.min(o.seri.parti, o.adet - o.seri.teslim) - (o.iyi - o.seri.teslim)) * o.cycle; due = Math.max(1, (o.seri.sonraki || o.sonGun) - S.gun); }
    else { w = Math.max(0, o.adet - (o.iyi || 0)) * o.cycle; due = Math.max(1, o.sonGun - S.gun); }
    if (w > 0) isler.push({ tur: isTur(o), w, due, kar: teklifKar(o) });
  }
  const v = { cap, isler };
  KAP_ONBELLEK = { k, s: S, v };
  return v;
}
function kapUygun(t) {
  // Teslim tarihine göre (EDF) sıralı yerleştirme: her tür havuzunda iş, kendi teslim gününe kadarki kapasiteye sığmalı.
  // Yeni iş yalnız kendisi sığıyorsa VE mevcut işlerden hiçbirini (daha önce sığanları) kapasite dışına itmiyorsa kabul edilir.
  const B = kapTemel(), D = Math.max(1, t.sure - KAP_PROG_GUN);
  const yeni = { tur: isTur(t), w: (t.seri ? Math.min(t.seri.parti, t.adet) : t.adet) * t.cycle, due: D, yeni: true, kar: teklifKar(t) };
  const sim = liste => {
    const alloc = {}; let acik = 0, yeniAcik = 0;
    for (const x of liste) {
      let w = x.w;
      IS_UYUM[x.tur].forEach((u, i) => {
        if (w <= 0 || B.cap[u] === undefined) return;
        if (i > 0 && x.kar - ((IS_MAKINE_MALIYET[u] || 0) - (IS_MAKINE_MALIYET[x.tur] || 0)) * 100 < UST_MIN_KAR) return;   // üst makineye taşma yalnız kazançlıysa
        const tavan = B.cap[u] * x.due * (i === 0 ? 1 : 1 - kapRezerv(u));
        const al = Math.min(w, Math.max(0, tavan - (alloc[u] || 0)));
        alloc[u] = (alloc[u] || 0) + al; w -= al;
      });
      if (w > 1e-6) { if (x.yeni) yeniAcik += w; else acik += w; }
    }
    return { acik, yeniAcik };
  };
  const sirala = l => l.sort((p, q) => (p.due - q.due) || ((p.yeni ? 1 : 0) - (q.yeni ? 1 : 0)));
  const once = sim(sirala(B.isler.slice())), sonra = sim(sirala(B.isler.concat([yeni])));
  return { ok: sonra.yeniAcik <= 1e-6 && sonra.acik <= once.acik + 1e-6, eksik: sonra.yeniAcik + Math.max(0, sonra.acik - once.acik), gun: D };
}
// Kabul edilebilir mi? (S.ayarlar.kapEski: karşılaştırma testi için eski "kuyruk 5 gün" kuralı)
function kapOk(t) {
  if (S.ayarlar && S.ayarlar.kapEski) { const q = turKuyruk()[turSecim(t)]; return q === undefined || q < TUR_KUYRUK_GUN; }
  return kapUygun(t).ok;
}
const KAP_UYARI = 'Bu türde kapasite dolu, teslim gecikebilir';

// Bir işin fiilen gireceği tür: kendi türü doluysa ONU YAPABİLEN, boş kapasitesi olan türe (3 eksen işi 5 eksene); hiçbiri yoksa kendi (ilk var olan) türü
function turSecim(o, q) {
  q = q || turKuyruk();
  for (const u of IS_UYUM[isTur(o)]) if (q[u] !== undefined && q[u] < TUR_KUYRUK_GUN) return u;
  return etkinTur(o);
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
    '<details class="nasil"><summary>Nasıl çalışır?</summary><div class="alt">Bir türün kuyruğu ' + TUR_KUYRUK_GUN + ' günü geçince sorumlu o türe yeni iş almaz; teklifte not düşer, karar sana kalır. 3 eksen işi dolunca boş 3+2 / 5 eksen kapasiteye taşar; 5 eksen işi 3 eksen makineye gitmez.</div></details></div>';
}

// =====================================================================
// Kadro kuralı (4a) ve ihtiyaç hesabı
// =====================================================================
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
const kadroOperatorMu = p => (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV || p.gorev === TORNA_GOREV) && !p.ihbarGun && p.kursTur !== 'robot';
function kadroMevcut() {
  const op = S.personel.filter(kadroOperatorMu);       // kalıpçı, robot teknisyeni, montajcı, servis ayrı sayılır
  const gece = op.filter(p => p.vardiya === 'gece').length;
  return { gunduz: op.length - gece, gece };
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
  if (typeof nakitDondu === 'function' && nakitDondu()) return null;        // nakit sıkışıkken yatırım (işe alım) ertelenir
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
  { const bt = S.makineler.find(m => S.gun >= m.kurulumGunu && !m.operatorId && makineDef(m).torna && !robotModu(m));   // operatörsüz torna: torna operatörü
    if (bt && S.personel.filter(p => p.gorev === TORNA_GOREV).length < S.makineler.filter(m => makineDef(m).torna && !robotModu(m)).length) { const a = adaySec(adaylar(TORNA_GOREV), kimGunduz.karakter); if (a) return { tur: 'operator', aday: a, makine: bt, vardiya: 'gunduz', maliyet: a.maas, kim: kimGunduz, metin: bt.ad + ' için torna operatörü ' + a.ad + ' (seviye ' + a.seviye + ', ' + tl(a.maas) + '/ay)' }; } }
  const bos = S.makineler.find(m => S.gun >= m.kurulumGunu && !m.operatorId && !makineDef(m).uzman && !makineDef(m).torna && !robotModu(m));
  if (bos && km.gunduz < kg.gunduz && !vardiyaDengeOneri()) { const a = adaySec(adaylar('Operatör'), kimGunduz.karakter); if (a) return { tur: 'operator', aday: a, makine: bos, vardiya: 'gunduz', maliyet: a.maas, kim: kimGunduz, metin: bos.ad + ' için operatör ' + a.ad + ' (seviye ' + a.seviye + ', ' + tl(a.maas) + '/ay)' }; }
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
      const tEks = S.makineler.filter(m => makineDef(m).torna && !robotModu(m)).length - S.personel.filter(p => p.gorev === TORNA_GOREV && (p.vardiya === 'gece' ? 'gece' : 'gunduz') === v).length;   // o vardiyada torna operatörü eksiği
      const kim = kararVerici(v), a = kim && adaySec(adaylar(tEks > 0 ? TORNA_GOREV : 'Operatör'), kim.karakter);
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
  const bosta = S.personel.filter(p => !p.hamza && p.gorev === 'Operatör' && !S.makineler.some(m => m.operatorId === p.id || m.geceOperatorId === p.id));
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
  if (asan.length) {                                      // sınırın dışı: patrona sor (en fazla 20 günde bir pencere; arada talepler bekler)
    if (S.gun < (K0.bekle.onayGenel || 0)) { K0.bekle[k.tur] = S.gun + 5; return; }
    K0.bekle.onayGenel = S.gun + 20;
    K0.bekle[k.tur] = S.gun + 14;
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
  offFazlaYaz();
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
  if (p.hamza) { toast('Hamza Usta kadrodan çıkarılamaz.', 'uyari'); return; }
  if (CEVRIMDISI.aktif) return;                          // sen yokken kimse işten çıkarılmaz (öneriler "Sen yokken" özetinde bekler)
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
function ihtiyacKarti(kisa) {
  if (!S.makineler.length) return '';
  const kg = kadroGerek(), km = kadroMevcut(), Y = S.pYetki;
  const satir = (ad, gerek, var_, birim) => {
    const fark = var_ - gerek;
    if (kisa && fark === 0) return '';          // kısa görünüm: yalnız eksik/fazla satırları
    return '<div class="satir" style="flex-wrap:wrap"><span>' + ad + ': ' + gerek + (birim || '') + ' gerekli, ' + var_ + ' var</span><b class="' + (fark < 0 ? 'kotu' : fark > 0 ? 'sari' : 'iyi') + '">' + (fark < 0 ? (-fark) + ' eksik' : fark > 0 ? fark + ' fazla' : 'Tam') + '</b></div>';
  };
  const f = fazlaPersonelOnerisi(), ih = personelIhtiyaci(), dn = vardiyaDengeOneri();
  let h = '<div class="kart bolum-cnc"><div class="kart-ust"><h3>Personel ihtiyacı</h3><span class="et ' + (Y.acik ? 'sari' : '') + '">Karar: ' + (Y.acik ? 'sorumlu' : 'patron') + '</span></div>' +
    satir('Gündüz', kg.gunduz, km.gunduz) + (kg.gece ? satir('Gece', kg.gece, km.gece) : '') +
    satir('Gündüz CAM', camGerek().gunduz, camMevcut().gunduz, ' programcı') + (camGerek().gece ? satir('Gece CAM', camGerek().gece, camMevcut().gece, ' programcı') : '') +
    (S.sanayi ? satir('Kalıphane', kalipciGerek(), kalipciler().length, ' kalıpçı') : '') +
    (kg.robot ? satir('Ayar operatörü (robot)', kg.ayar.gunduz, ayarKisiler('gunduz').length, ' kişi') + (kg.ayar.gece ? satir('Gece ayar operatörü', kg.ayar.gece, ayarKisiler('gece').length, ' kişi') : '') + satir('Robot teknisyeni', robotTeknGerek().gunduz, robotTeknGerek().mevcut, ' kişi') + (robotTeknGerek().gece ? satir('Gece robot teknisyeni', robotTeknGerek().gece, robotTeknGerek().geceMevcut, ' kişi') : '') : '') +
    '<div class="alt">Gerekli kadro: makine + yedek' + (kg.robot ? ' + ayar' : '') + ' (' + kg.makine + ' makine' + (kg.yedek ? ', ' + kg.yedek + ' yedek' : '') + ') ' + (typeof prSoru === 'function' ? prSoru('kadro', 'Her açık vardiyada operatör isteyen makine sayısı + her 10 makineye 1 yedek' + (kg.robot ? ' + her 3 robotlu makineye 1 ayar operatörü (robot sadece seri işte operatörsüz çalışır)' : '') + '.') : '') + '</div>';
  if (dn) h += '<div class="alt-baslik" style="margin:4px 0 0">Dengeleme önerisi</div><div class="alt">' + (dn.kaynak === 'gece' ? 'Geceden' : 'Gündüzden') + ' ' + dn.n + ' kişiyi ' + (dn.hedef === 'gece' ? 'geceye' : 'gündüze') + ' kaydır. Toplam kadro yeterli; işe alım ya da işten çıkarma gerekmez.</div><div class="butonlar"><button class="btn birincil" data-act="vardenge">' + (dn.kaynak === 'gece' ? 'Geceden' : 'Gündüzden') + ' ' + dn.n + ' kişiyi ' + (dn.hedef === 'gece' ? 'geceye' : 'gündüze') + ' kaydır</button></div>';
  h += ayarKartBlok();
  if (ih && !dn && !Y.acik && S.sorumlu) h += '<div class="alt-baslik" style="margin:4px 0 0">Öneri</div><div class="alt">' + ih.kim.unvan + ' ' + ih.kim.ad + ': ' + ih.metin + '. Adaylar listesinden işe alabilirsin ya da aşağıdan kararı sorumluya devret.</div>';
  h += robotFazlaKart();
  return h + '</div>' + (kisa ? '' : yetkiKarti());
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
// CAM programcısı kadro kuralı: her açık vardiyada makine sayısı / 10 (yukarı yuvarla)
// =====================================================================
function camciKadroKarti() {
  const g = camGerek(), m = camMevcut();
  const satir = (ad, gerek, var_) => '<div class="satir"><span>' + ad + ': ' + gerek + ' gerekli, ' + var_ + ' var</span><b class="' + (var_ < gerek ? 'kotu' : 'iyi') + '">' + (var_ < gerek ? (gerek - var_) + ' eksik' : 'tamam') + '</b></div>';
  let h = '<div class="kart bolum-cnc"><div class="kart-ust"><h3>CAM kadrosu</h3></div>' + satir('Gündüz CAM', g.gunduz, m.gunduz) + (g.gece ? satir('Gece CAM', g.gece, m.gece) : '') +
    (camYukOran() !== null && camYukOran() > 0.9 ? '<div class="alt kotu">CAM yükü yüksek: programcılar günlük kapasitenin %' + Math.round(camYukOran() * 100) + '\'ini kullanıyor. Programcı al, kursa gönder ya da CAM yazılımını yükselt (Ofis > CAM ve programlama).</div>' : '') + '<div class="alt">Gerekli sayı iş yüküne göre hesaplanır (en çok makine sayısı / 6, ilk haftalarda makine sayısı / 10). Gece programcısı yoksa gece gelen işlerin programı gündüze kalır (ya da gece sorumlusu yavaş yazar).</div></div>';
  h += camcilar().map(c => {
    const v = camVardiya(c);
    return '<div class="kart bolum-cnc"><div class="kart-ust"><div><h3>' + c.ad + '</h3><div class="alt">CAM programcısı · ' + (v === 'gece' ? 'Gece' : 'Gündüz') + ' vardiyası</div></div><div class="fiyat" style="font-size:15px">' + tl(camMaas(c)) + '/ay</div></div>' +
      '<div class="etiketler">' + bolumEt('cnc', 'Talaşlı İmalat') + '<span class="et ' + (v === 'gece' ? 'sari' : '') + '">' + (v === 'gece' ? 'Gece' : 'Gündüz') + '</span><span class="et">CAM ' + yildizYaz(c.cam) + '</span>' + (c.gorev ? '<span class="et sari">Program yazıyor (' + progYaz(c.gorev.saat) + ')</span>' : '<span class="et iyi">Boşta</span>') + '</div>' +
      '<div class="butonlar"><button class="btn ' + (camKursEngel(c) ? 'pasif' : '') + '" data-act="camkurs" data-id="' + c.id + '">' + (c.kursBitis ? 'Kursta (' + Math.max(0, c.kursBitis - S.gun) + ' gün)' : camKursEngel(c) ? 'CAM kursu: ' + camKursEngel(c) : 'CAM kursu · ' + tl(CAM_KURS.ucret) + ' · ' + CAM_KURS.gun + ' gün') + '</button><button class="btn tehlike" data-act="camcicikar" data-id="' + c.id + '">İşten çıkar</button></div></div>';
  }).join('');
  return h;
}
function camciAdayKartlari() {
  return '';   // adaylar tek işe alım ekranında (Personel > İşe al)
  if (!kadroAcik()) return '<div class="bos-mesaj">Vardiya sorumlusuyla aynı şartta açılır (' + SORUMLU_MIN_MAKINE + ' makine, ' + SORUMLU_MIN_PERSONEL + ' personel).</div>';
  if (camFazla()) return '';
  if (!S.camciAdaylari.length) return '<div class="bos-mesaj">Şu an başvuran yok.</div>';
  const gece = camGerek().gece > 0;
  return S.camciAdaylari.map(a =>
    '<div class="kart"><div class="kart-ust"><div><h3>' + a.ad + '</h3><div class="alt">CAM programcısı adayı</div></div><div class="fiyat" style="font-size:15px">' + tl(a.maas) + '/ay</div></div>' +
    '<div class="etiketler"><span class="et ' + (a.cam >= 4 ? 'iyi' : '') + '">CAM ' + yildizYaz(a.cam) + '</span></div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="camcial" data-id="' + a.id + '" data-v="gunduz">Gündüze al</button>' + (gece ? '<button class="btn" data-act="camcial" data-id="' + a.id + '" data-v="gece">Geceye al</button>' : '') + '</div></div>').join('');
}

// Ofis > Vardiya: hafta sonu mesaisi kartı (Pazar tatil, Cumartesi 08:00-13:00; açılırsa Cmt öğleden sonra ve Pazar çalışılır)
function hsMesaiKarti() {
  const a = hsAcikMi(), isk = argeVar('isikkapali'), nr = S.makineler.filter(m => robotMu(m)).length;
  return '<div class="kart ' + (a ? 'vurgulu' : '') + '"><div class="kart-ust"><h3>Hafta sonu</h3><span class="et ' + (a ? 'sari' : '') + '">' + (a ? 'MESAİ AÇIK' : HAFTA_GUNLERI[haftaGunu()]) + '</span></div>' +
    '<div class="alt">Pazar tatil, Cumartesi ' + saatYaz(AYAR.mesaiBas) + '-' + saatYaz(CUMARTESI_BITIS) + ' çalışılır; insan vardiyaları dışında üretim durur. Hafta sonu kaybı hafta içi üretime yedirilir, teslim süreleri buna göre ayarlıdır. Hafta sonu mesaisi açılırsa Cumartesi ' + saatYaz(CUMARTESI_BITIS) + ' sonrası ve Pazar makineler ' + saatYaz(AYAR.mesaiBit) + '\'e kadar çalışır: ücret saatlik maaşın ' + HS_UCRET_CARPANI + ' katı, her çalışılan hafta sonu günü moral düşer (-' + HS_MORAL_DUSUS + ').' +
    (nr ? ' Robot hücreleri ' + (isk ? 'ışıksız üretimle hafta sonu da çalışır; Cuma günü müdür palet, uç ve nöbetçiyi kontrol eder.' : 'ışıksız üretim araştırılmadığı için hafta sonu duracak.') : '') + '</div>' +
    '<div class="butonlar"><button class="btn ' + (a ? 'tehlike' : 'birincil') + '" data-act="hsmesai">' + ik('ay') + (a ? 'Hafta sonu mesaisini kapat' : 'Hafta sonu mesaisini aç') + '</button></div></div>';
}
