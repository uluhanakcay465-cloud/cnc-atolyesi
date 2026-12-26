'use strict';
/* =====================================================================
   koruma.js — oyuncu koruması: sabit gider / gelir uyarısı (v119)
   - Aylık sabit gider = maaşlar + ek maaşlar + kira + kredi taksitleri.
   - Kâr = son 30 günlük gelir x YAT_KAR_PAYI (malzeme/fire düşülmüş tahmini kâr; yatirim.js ile aynı pay).
   - Gider kârın %80'ini geçince uyarı; işe alım ve makine ekranlarında "bu alımdan sonra" özeti.
   ===================================================================== */
const KORUMA_ORAN = 0.8, KORUMA_ARA = 30, KORUMA_MIN_GUN = 20;

const aylikSabitGider = () => S.personel.reduce((t, p) => t + maasEf(p), 0) + ekMaas() + kira() + taksitToplami();
function giderDurumu(ek) {
  const h = (S.gelir30 || []).slice(-30);
  const gelir = h.reduce((t, x) => t + x, 0);
  const kar = gelir * YAT_KAR_PAYI;
  const gider = aylikSabitGider() + (ek || 0);
  return { gider, gelir: Math.round(gelir), kar: Math.round(kar), oran: kar > 0 ? gider / kar : (gider > 0 ? 9 : 0), veri: h.length >= KORUMA_MIN_GUN };
}
const giderRiskli = d => d.veri && d.oran > KORUMA_ORAN;

// Günlük kontrol (yeniGun içinden)
function korumaGunluk() {
  S.koruma = S.koruma || { son: -99 };
  if (S.iflas) return;
  const d = giderDurumu(0);
  if (!giderRiskli(d) || S.gun - (S.koruma.son == null ? -99 : S.koruma.son) < KORUMA_ARA) return;
  S.koruma.son = S.gun;
  bildir('Giderlerin gelirine yaklaştı: aylık sabit gider ' + tl(d.gider) + ', son 30 günün tahmini kârı ' + tl(d.kar) + ' (gider kârın %' + Math.round(d.oran * 100) + '\'i). Eleman ya da makine almadan önce dikkat.', 'uyari', { sev: 1, onemli: true });
}

// Alım ekranı özeti: ek = bu alımın aylık sabit gideri
function giderOzet(ek) {
  const d = giderDurumu(ek), r = giderRiskli(d);
  // Sabit yükseklik: 3 satır her zaman yer tutar (sayı/uyarı değişince alt kısım oynamaz)
  return '<div class="alt koruma-ozet' + (r ? ' kotu' : '') + '"><span>Bu alımdan sonra aylık sabit gider: <b>' + tl(d.gider) + '</b></span><span>Son ay geliri: <b>' + tl(d.gelir) + '</b>' +
    (d.veri ? ' · tahmini kâr <b>' + tl(d.kar) + '</b>' : '') + '</span><span>' + (r ? 'Dikkat: gider kârın %' + Math.round(d.oran * 100) + '\'ine çıkıyor.' : '&nbsp;') + '</span></div>';
}
const makineAylikEk = () => Math.round(SEVIYE_MAAS[2] * sehir().maasCarpan / 100) * 100;   // makineye bir operatör gerekir

// ---- Maaş günü emniyeti (alım koruması, v120) ----
// Maaş gününe MAAS_ALIM_GUN gün kala yapılan büyük alım (makine, yer, sanayi/altyapı/bölüm) kasayı maaşın altına düşürecekse engellenir.
// Kasa + vadesi maaş gününe kadar gelen çekler >= maaş + kira + taksit olmalı (kredi bakiyesiyle ödenen kısım kasadan düşmez).
const MAAS_ALIM_GUN = 10;
function maasAlimEngeli(f, devam) {
  if (UI && UI.maasAtla) return false;                    // oyuncu uyarıyı gördü: "Yine de al"
  if (S.iflas || !S.personel.length || !(f > 0)) return false;
  const kalan = maasaKalan();
  if (kalan > MAAS_ALIM_GUN) return false;
  const nakit = S.para - Math.max(0, f - (S.yatirimBakiye || 0)) + cekVadesiGelenKredi();
  const acik = odenecekToplam() - nakit;
  if (acik <= 0) return false;
  const mesaj = 'Maaş gününe ' + kalan + ' gün var, maaşa ' + tl(Math.round(acik)) + ' kısa kalır.';
  if (devam && UI && UI.oyuncuAlim && typeof EYLEMLER !== 'undefined') { UI.maasOnay = { mesaj, f, devam, kalan, acik: Math.round(acik) }; UI.modal = { tip: 'maasuyari' }; return true; }   // oyuncu: uyarı + Vazgeç / Yine de al
  toast(mesaj + ' Maaş gününden sonra tekrar dene.', 'uyari');                                   // bot / otomatik alım: engel
  return true;
}

function maasUyariIc() {
  const d = UI.maasOnay;
  if (!d) return '<div class="bos-mesaj">Bekleyen alım yok.</div>';
  return '<div class="alt kotu" style="font-size:15px"><b>' + d.mesaj + '</b></div>' +
    '<div class="satir"><span>Kasa</span><b>' + tl(S.para) + '</b></div><div class="satir"><span>Alım</span><b>' + tl(d.f) + '</b></div><div class="satir"><span>Maaş + kira + taksit</span><b>' + tl(odenecekToplam()) + '</b></div>' +
    '<div class="alt">Maaş günü ödeme yapılamazsa itibar ve kredi notu zarar görür; üst üste iki maaş günü ödenmezse atölye kapanır. Vadesi gelen çekleri kırdırarak ya da kredi alarak açığı kapatabilirsin.</div>' +
    '<div class="butonlar"><button class="btn" data-act="modalkapat">Vazgeç</button><button class="btn tehlike" style="flex:1" data-act="maasyine">Yine de al</button></div>';
}
