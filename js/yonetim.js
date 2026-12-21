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
function ekipDondur() {
  let n = 0;
  for (const m of S.makineler) {
    if (!m.operatorId || !m.geceOperatorId) continue;      // sadece iki vardiyası da dolu makineler
    const a = m.operatorId; m.operatorId = m.geceOperatorId; m.geceOperatorId = a;
    const pg = personelBul(m.operatorId), pe = personelBul(m.geceOperatorId);
    if (pg) { pg.vardiya = 'gunduz'; pg.vardiyaBas = S.gun; }
    if (pe) { pe.vardiya = 'gece'; pe.vardiyaBas = S.gun; }
    n++;
  }
  // makinesi olmayan (yedek) personel de ekibiyle döner
  for (const p of S.personel) {
    if (S.makineler.some(m => m.operatorId === p.id || m.geceOperatorId === p.id)) continue;
    p.vardiya = p.vardiya === 'gece' ? 'gunduz' : 'gece'; p.vardiyaBas = S.gun;
  }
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
  if (V.ekipDon) { const n = ekipDondur(); ek = n ? ' Operatör ekipleri de döndü (' + n + ' makine).' : ''; }
  const y = vardiyaDagilimi(false);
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
}
function yonetimSaat(sr) {
  dokumSorumluSaat();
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
  const log = (S.dokum.sorumluLog || []).slice().reverse().slice(0, 6).map(l => '<div class="satir" style="align-items:flex-start"><span style="flex:1">' + l.metin + '</span><b style="font-size:12px;color:var(--yazi2)">' + saatYaz(l.saat) + '</b></div>').join('');
  return '<div class="kart bolum-dokum"><div class="kart-ust"><h3>Dökümhane sorumlusu ' + e.ad + '</h3><span class="et iyi">Planlıyor</span></div>' + (log || '<div class="alt">Henüz bir şey planlamadı.</div>') + '</div>';
}

function kalipSorOzet() {
  const ks = S.kalipSor;
  if (!ks) return '';
  const log = ks.log.slice().reverse().slice(0, 8).map(l => '<div class="satir" style="align-items:flex-start"><span style="flex:1">' + l.metin + '</span><b style="font-size:12px;color:var(--yazi2)">' + saatYaz(l.saat) + '</b></div>').join('');
  return '<div class="kart bolum-cnc"><div class="kart-ust"><h3>Bugün ' + ks.ad + ' ne yaptı</h3><span class="et iyi">Kalıphane</span></div>' + (log || '<div class="alt">Bugün henüz bir şey yapmadı.</div>') + '</div>';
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
