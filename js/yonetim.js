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
}
function yonetimSaat(sr) { /* sonraki bölümlerde dolar */ }
function yonetimMaas() { return 0; }
function yonetimAdaylari(zorla) { /* kalıphane sorumlusu adayları (sonraki bölüm) */ }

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
