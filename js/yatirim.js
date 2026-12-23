'use strict';
/* =====================================================================
   yatirim.js — makine geri ödeme süresi, "yeni makine alalım" önerisi ve kredi güvenliği (v108)
   - Geri ödeme = (fiyat + gerekirse yer) / aylık net katkı. Katkı: mevcut makine başına gelir x hız x talep x kâr payı - operatör maaşı - bakım.
   - Öneri: iş kuyruğu birikip makineler %80+ doluyken (müdür / babanın defteri), kasadan ya da yatırım kredisiyle.
   - Kredi güvenliği: toplam aylık taksit, aylık net kârın %50'sini geçemez. Nakit sıkışınca vade uzatma (yapılandırma).
   ===================================================================== */
const YAT_KAR_PAYI = 0.54;           // gelirden malzeme (%46) düşülünce kalan pay
const YAT_ONERI_DOLULUK = 0.8, YAT_ONERI_BEKLEYEN = 2, YAT_ONERI_ARA = 30, YAT_ONERI_MAX_AY = 8;
const KREDI_TAKSIT_KAR_ORAN = 0.5;   // toplam aylık taksit / aylık net kâr üst sınırı
const KREDI_YAPI_EK_FAIZ = 1.15;     // yapılandırmada faiz çarpanı
const KREDI_YAPI_UZAT = 1.5;         // kalan vade x1,5

// ---- Kâr / gelir ----
const yatGelirGun = (n) => { const h = (S.gelir30 || []).slice(-n); return h.length >= 5 ? h.reduce((t, x) => t + x, 0) / h.length : 0; };
const yatAktifMakine = () => S.makineler.filter(m => S.gun >= m.kurulumGunu && !m.atRezerve);
// Taksit öncesi aylık net kâr: son (en çok) 90 günlük ortalama gelir x kâr payı - maaş, ek maaş ve kira
function aylikNetKar() {
  const g = yatGelirGun(90);
  return Math.round(g * 30 * YAT_KAR_PAYI - (odenecekToplam() - taksitToplami()));
}

// ---- Geri ödeme ----
function geriOdemeBilgi(tip, ikinciEl) {
  const d = MAKINELER[tip];
  if (!d || !d.satin || (ikinciEl && !d.satin.ikinciEl)) return null;
  const mk = yatAktifMakine(), n = Math.max(1, mk.length);
  const fiyat = ikinciEl ? d.satin.ikinciEl.fiyat : d.satin.yeni.fiyat;
  const yer = S.yerler.some(y => !y.makineId && !y.gelen) || S.sanayi ? 0 : AYAR.yerFiyati;
  const ayGelir = yatGelirGun(30) * 30;
  const perMak = ayGelir > 0 ? ayGelir / n : 32000;
  const ortHiz = mk.length ? mk.reduce((t, m) => t + (makineDef(m).hiz || 1), 0) / mk.length : 1;
  const hizF = ((d.hiz || 1) * (ikinciEl ? (d.satin.ikinciEl.hizCarpan || 1) : 1)) / ortHiz;
  const u = typeof geceDoluluk === 'function' ? geceDoluluk() : null, bek = typeof geceBekleyen === 'function' ? geceBekleyen() : 1;
  const talep = (u === null || u >= 0.7 || bek >= 1) ? 1 : 0.6;                 // makineler zaten boşsa yenisi o kadar iş getirmez
  const katki = perMak * Math.min(1.4, hizF) * talep * YAT_KAR_PAYI * 0.75 * (ikinciEl ? 0.8 : 1);   // yeni makine mevcut ortalamanın ~%75'ini getirir; ikinci el arıza/fire yüzünden daha az
  const maas = Math.round(SEVIYE_MAAS[2] * sehir().maasCarpan / 100) * 100;
  const bakim = (d.bakimUcret || 0) * 30 / Math.max(10, d.bakimAralik || 90);
  const net = katki - maas - bakim;
  const yat = fiyat + yer + maas;                                               // makine + (gerekirse) yer + operatörün ilk maaşı/oryantasyonu
  return { fiyat, yatirim: yat, net: Math.round(net), ay: net > 0 ? yat / net : null };
}
function geriOdemeMetin(b) { return !b || b.ay === null ? 'belirsiz' : b.ay > 36 ? '3 yıldan uzun' : '~' + Math.max(1, Math.round(b.ay)) + ' ay'; }
function geriOdemeSatiri(tip) {
  const d = MAKINELER[tip], y = geriOdemeBilgi(tip, false), i = d.satin.ikinciEl ? geriOdemeBilgi(tip, true) : null;
  const sinif = y && y.ay !== null && y.ay <= 6 ? 'iyi' : y && y.ay !== null && y.ay <= 12 ? 'sari' : 'kotu';
  return '<div class="alt">Tahmini geri ödeme (iş kuyruğuna göre): <b class="' + sinif + '">' + geriOdemeMetin(y) + '</b>' + (i ? ' · ikinci el ' + geriOdemeMetin(i) : '') + '</div>';
}

// ---- Makine önerisi ----
function makineOneriAday() {
  let en = null;
  for (const [tip, d] of Object.entries(MAKINELER)) {
    if (!d.satin || !d.satin.yeni || d.uzman || (d.eksenSeviye || 0) > 0 || d.kopru || (d.sadece === 'sanayi' && !S.sanayi) || altyapiEngeli(d)) continue;
    const b = geriOdemeBilgi(tip, false);
    if (b && b.ay !== null && (!en || b.ay < en.b.ay)) en = { tip, b };
  }
  return en;
}
function makineOneriGunluk() {
  if (S.iflas || (typeof subedeMi === 'function' && subedeMi()) || S.gun < (S.makineOneriSon || 0) + YAT_ONERI_ARA) return;
  if (S.olaylar.length || UI.modal || yatAktifMakine().length < 2 || tasiniyor()) return;
  if (!S.yerler.some(y => !y.makineId && !y.gelen) || S.yerler.filter(y => y.gelen).length >= 2) return;
  const u = geceDoluluk();
  if (u === null || u < YAT_ONERI_DOLULUK || geceBekleyen() < YAT_ONERI_BEKLEYEN) return;
  const a = makineOneriAday();
  if (!a || a.b.ay > YAT_ONERI_MAX_AY) return;
  const fiyat = a.b.fiyat, kasaOk = yatirimYeter(fiyat) && S.para - fiyat >= (odenecekToplam()) * 1.5;
  const guc = krediGucMax('yatirim', 24), krediOk = guc >= fiyat && krediMusait() >= fiyat;
  if (!kasaOk && !krediOk) return;
  S.makineOneriSon = S.gun;
  S.olaylar.push({ tip: 'makineoneri', makine: a.tip, fiyat, ay: a.b.ay, net: a.b.net, kasaOk, krediOk, taksit: krediOk ? krediTaksitHesap('yatirim', Math.ceil(fiyat / 1000) * 1000, 24) : 0, bek: geceBekleyen(), doluluk: u });
}
function makineOneriUygula(kredi) {
  const o = S.olaylar.find(x => x.tip === 'makineoneri');
  S.olaylar = S.olaylar.filter(x => x.tip !== 'makineoneri'); UI.modal = null;
  if (!o) return;
  const once = S.yerler.filter(y => y.gelen).length;
  if (kredi) { krediAl('yatirim', Math.ceil(o.fiyat / 1000) * 1000, 24); }
  makineSatinAl(o.makine, false);
  if (S.yerler.filter(y => y.gelen).length <= once) toast('Makine siparişi verilemedi.', 'uyari');
}

// ---- Kredi güvenliği ----
// Verilen tür/vadede, taksit kuralına göre çekilebilecek en yüksek tutar
function krediGucMax(tur, ay) {
  const izin = KREDI_TAKSIT_KAR_ORAN * aylikNetKar() - taksitToplami();
  if (izin <= 0) return 0;
  const oran = krediTaksitHesap(tur, 100000, ay) / 100000;
  return Math.max(0, Math.floor(izin / oran / 1000) * 1000);
}
// Yeni taksit eklenince taksit / aylık kâr oranı ve renk
function krediRisk(tutar, tur, ay) {
  const net = aylikNetKar(), tk = taksitToplami() + (tutar ? krediTaksitHesap(tur, tutar, ay) : 0);
  const oran = net > 0 ? tk / net : Infinity;
  return { net, taksit: tk, oran, renk: oran <= 0.3 ? 'iyi' : oran <= KREDI_TAKSIT_KAR_ORAN ? 'sari' : 'kotu', ad: oran <= 0.3 ? 'Düşük risk' : oran <= KREDI_TAKSIT_KAR_ORAN ? 'Orta risk' : 'Yüksek risk' };
}

// ---- Yapılandırma: kalan borç daha uzun vadeye yayılır, faiz biraz artar ----
function krediYapilandirHesap(b) {
  const P = krediBorcuAnapara(b), yeniAy = Math.max(b.kalanTaksit + 6, Math.ceil(Math.max(1, b.kalanTaksit) * KREDI_YAPI_UZAT));
  const f = krediFaizOran(b.alt || 'yatirim') * KREDI_YAPI_EK_FAIZ;
  return { P, ay: yeniAy, taksit: Math.round(P * (1 + f * yeniAy) / yeniAy / 10) * 10, faiz: f };
}
function krediYapilandir(id) {
  const b = S.borclar.find(x => x.id === id && x.tur === 'kredi');
  if (!b) return false;
  if ((b.yapilandi || 0) >= 2) { toast('Bu kredi daha fazla yapılandırılamaz.', 'uyari'); return false; }
  const H = krediYapilandirHesap(b);
  b.tutar = H.P; b.ay = H.ay; b.kalanTaksit = H.ay; b.taksit = H.taksit; b.geciken = 0; b.gecikme = 0; b.uyarildi = false; b.hacizMakine = null; b.yapilandi = (b.yapilandi || 0) + 1;
  S.olaylar = S.olaylar.filter(o => !((o.tip === 'kredirestruct' || o.tip === 'hacizuyari') && o.kredi === id));
  bildir('Banka ' + b.ad + ' borcunu yapılandırdı: kalan ' + tl(H.P) + ' ' + H.ay + ' aya yayıldı, aylık taksit ' + tl(H.taksit) + ' (faiz biraz arttı).', 'iyi', { sev: 1, popup: false });
  kaydet();
  return true;
}
