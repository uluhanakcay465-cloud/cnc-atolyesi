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
  return '<div class="alt koruma-ozet' + (r ? ' kotu' : '') + '">Bu alımdan sonra aylık sabit gider: <b>' + tl(d.gider) + '</b> · Son ay geliri: <b>' + tl(d.gelir) + '</b>' +
    (d.veri ? ' · tahmini kâr ' + tl(d.kar) : '') + (r ? '<br>Dikkat: gider kârın %' + Math.round(d.oran * 100) + '\'ine çıkıyor.' : '') + '</div>';
}
const makineAylikEk = () => Math.round(SEVIYE_MAAS[2] * sehir().maasCarpan / 100) * 100;   // makineye bir operatör gerekir

// ---- Maaş günü emniyeti (alım koruması, v120) ----
// Maaş gününe MAAS_ALIM_GUN gün kala yapılan büyük alım (makine, yer, sanayi/altyapı/bölüm) kasayı maaşın altına düşürecekse engellenir.
// Kasa + vadesi maaş gününe kadar gelen çekler >= maaş + kira + taksit olmalı (kredi bakiyesiyle ödenen kısım kasadan düşmez).
const MAAS_ALIM_GUN = 10;
function maasAlimEngeli(f) {
  if (S.iflas || !S.personel.length || !(f > 0)) return false;
  const kalan = maasaKalan();
  if (kalan > MAAS_ALIM_GUN) return false;
  const nakit = S.para - Math.max(0, f - (S.yatirimBakiye || 0)) + cekVadesiGelenKredi();
  const acik = odenecekToplam() - nakit;
  if (acik <= 0) return false;
  toast('Maaş gününe ' + kalan + ' gün var. Bu alımdan sonra kasa ve vadesi gelen çekler maaşa ' + tl(Math.round(acik)) + ' kısa kalır. Maaş gününden sonra tekrar dene.', 'uyari');
  return true;
}
