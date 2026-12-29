'use strict';
/* =====================================================================
   fuar.js — Genel sanayi fuarı (Anadolu Tezgâh fuarından bağımsız)
   Yılda 2 fuar (Nisan ve Ekim ortası, İstanbul), 30 gün önceden duyurulur.
   Katılım: ziyaretçi (ücretsiz), küçük stant, büyük stant (Sanayi Sitesi şart).
   Etki: fuardan sonra 60-90 gün teklif sayısı artar, fiyat/sipariş büyüklüğü yükselir, fuar müşterileri gelir.
   Durum: S.fuarGn { kat: {fuarGunu: {tur, ucret}}, duyuru: {fuarGunu: 1}, etki: {...}, son: [...] }
   ===================================================================== */
const FUARLAR = [
  { ay: 3, ad: 'TalaşEx İstanbul · İlkbahar' },
  { ay: 9, ad: 'İmalat Zirvesi İstanbul · Sonbahar' }
];
const FUAR_ONCE = 30, FUAR_ILK_GUN = 40, FUAR_TAM_GUN = 15;   // duyuru süresi, ilk fuar, etkinin tam sürdüğü gün sayısı
const FUAR_TUR = {
  ziyaretci: { ad: 'Ziyaretçi', baz: 0.08, sure: 60, zi: [3, 6], ucret: () => 0 },
  kucuk: { ad: 'Küçük stant', baz: 0.20, sure: 75, zi: [8, 14], ucret: () => Math.round((12000 + 2500 * S.makineler.length) / 1000) * 1000 },
  buyuk: { ad: 'Büyük stant', baz: 0.40, sure: 90, zi: [18, 30], ucret: () => Math.round((80000 + 12000 * S.makineler.length) / 1000) * 1000, sanayi: true }
};
const FUAR_SIRA = ['ziyaretci', 'kucuk', 'buyuk'];
const FUAR_MUSTERILER = ['Boğaziçi Hidrolik', 'Haliç Otomasyon', 'Kartal Pres ve Kalıp', 'Tuzla Gemi Ekipmanları', 'Pendik Makine Sanayi', 'Gebze Yedek Parça', 'Beykoz Pompa', 'Silivri Tarım Makineleri', 'Çatalca Enerji Ekipmanları', 'Maltepe Medikal Cihaz', 'Esenyurt Konveyör', 'Ümraniye Hassas Mekanik'];
const FUAR_FIYAT = 0.15, FUAR_ADET = 0.4;                     // etki gücünün fiyata ve sipariş büyüklüğüne katkısı

const fuarEtkiKapali = () => !!(S && S.ayarlar && S.ayarlar.fuarEtkiYok);   // gizli: ölçüm için (ücret ödenir, etki yok)
const fuarS = () => (S.fuarGn = S.fuarGn || { kat: {}, duyuru: {}, etki: null, son: [] });
// [{gun, ad}] verilen aralıktaki fuar günleri (ay ortası; oyun takvimi 30 günlük aylar, 360 günlük yıl)
function fuarListe(g0, g1) {
  const l = [];
  for (let y = Math.max(0, Math.floor((g0 - 1) / 360) - 1); y <= Math.floor((g1 - 1) / 360); y++)
    for (const f of FUARLAR) { const g = 1 + 30 * ((f.ay - TAKVIM_BASLANGIC_AY + 12) % 12) + 14 + 360 * y; if (g >= g0 && g <= g1 && g >= FUAR_ILK_GUN) l.push({ gun: g, ad: f.ad }); }
  return l.sort((a, b) => a.gun - b.gun);
}
const fuarSonraki = () => fuarListe(S.gun, S.gun + 400)[0] || null;
const fuarMusait = () => !!S && !S.iflas && !(typeof subedeMi === 'function' && subedeMi());
function fuarEngel(tur) {
  const f = fuarSonraki(), d = FUAR_TUR[tur];
  if (!f || !d) return 'Fuar yok';
  if (f.gun - S.gun > FUAR_ONCE) return 'Kayıt ' + (f.gun - FUAR_ONCE - S.gun) + ' gün sonra açılır';
  if (S.gun >= f.gun) return 'Kayıt kapandı';
  if (fuarS().kat[f.gun]) return 'Bu fuara zaten kayıtlısın';
  if (d.sanayi && !S.sanayi) return 'Büyük stant için Sanayi Sitesi gerekir';
  if (S.para < d.ucret()) return 'Kasa yetmiyor (' + tl(d.ucret()) + ')';
  return '';
}
function fuarKatil(tur) {
  const e = fuarEngel(tur);
  if (e) { toast(e, 'uyari'); return false; }
  const f = fuarSonraki(), d = FUAR_TUR[tur], u = d.ucret();
  if (u) paraEkle(-u);
  fuarS().kat[f.gun] = { tur, ucret: u };
  bildir(f.ad + ': ' + d.ad + ' olarak kayıt oldun' + (u ? ' (' + tl(u) + ')' : '') + '. Fuar ' + (f.gun - S.gun) + ' gün sonra.', 'iyi', { sev: 1, popup: false });
  kaydet();
  return true;
}
// Etki gücü: stant büyüklüğü x itibar x kalite puanı x satış uzmanı seviyesi
function fuarGuc(tur) {
  const d = FUAR_TUR[tur];
  const kal = typeof kdAktif === 'function' && kdAktif() ? 0.9 + 0.2 * kdPuanOran() : 1;
  const sv = (typeof ofisKurulu === 'function' && ofisKurulu()) ? ofisSeviye('satis') : 0;
  return Math.min(0.8, d.baz * (0.75 + S.itibar / 200) * kal * (1 + 0.07 * sv));
}
// Günlük teklif üretim hızı (EMA): kart tahmini için
function fuarTekSay() { const F = S.fuarGn = S.fuarGn || { kat: {}, duyuru: {}, etki: null, son: [] }; F.tb = (F.tb || 0) + 1; }
function fuarGunluk() {
  if (!fuarMusait()) return;
  const F = fuarS();
  if (F.tb !== undefined) { F.tgE = F.tgE ? F.tgE * 0.9 + F.tb * 0.1 : F.tb; F.tb = 0; }
  for (const f of fuarListe(S.gun, S.gun + FUAR_ONCE)) {
    if (f.gun > S.gun && !F.duyuru[f.gun]) {
      F.duyuru[f.gun] = 1;
      bildir(f.ad + ' ' + (f.gun - S.gun) + ' gün sonra İstanbul\'da. Kayıt açık: ziyaretçi ücretsiz, stant ücretli (Siparişler > Teklifler).', 'bilgi', { sev: 1, popup: false, git: { sekme: 'siparis' } });
    }
  }
  const bugun = fuarListe(S.gun, S.gun)[0];
  if (!bugun) return;
  const k = F.kat[bugun.gun];
  if (!k) { if (S.gun > FUAR_ILK_GUN + 5) bildir(bugun.ad + ' başladı. Katılmadığın için yeni müşteri gelmedi.', 'bilgi', { sev: 0, popup: false }); return; }
  const d = FUAR_TUR[k.tur], g = fuarGuc(k.tur);
  const zi = Math.round(rastgeleTam(d.zi[0], d.zi[1]) * (0.8 + g)), ciddi = Math.max(k.tur === 'ziyaretci' ? 0 : 1, Math.round(zi * rastgele(0.18, 0.32)));
  if (!fuarEtkiKapali()) for (let i = 0; i < ciddi; i++) S.siparisler.teklif.push(teklifUret(true));
  S.itibar = sinirla(S.itibar + (k.tur === 'buyuk' ? 2 : k.tur === 'kucuk' ? 1 : 0.3), 0, 100);
  F.etki = { ad: bugun.ad, tur: k.tur, bas: S.gun, sure: d.sure, guc: g };
  F.son.push({ gun: S.gun, tur: k.tur, ziyaretci: zi, ciddi, ucret: k.ucret, guc: +g.toFixed(3) }); if (F.son.length > 12) F.son.shift();
  bildir(bugun.ad + ': standına ' + zi + ' ziyaretçi geldi, ' + ciddi + ' ciddi teklif. Önümüzdeki ' + d.sure + ' gün daha çok teklif gelecek.', 'iyi', { sev: 1, popup: false });
}
// Etkinin şu anki gücü (tam süreli, sonra doğrusal sönüm); yoksa 0
function fuarEtki() {
  const e = S && S.fuarGn && S.fuarGn.etki;
  if (!e || fuarEtkiKapali() || S.gun < e.bas || S.gun >= e.bas + e.sure) return 0;
  const g = S.gun - e.bas;
  return e.guc * (g < FUAR_TAM_GUN ? 1 : 1 - (g - FUAR_TAM_GUN) / (e.sure - FUAR_TAM_GUN));
}
const fuarTeklifCarpan = () => 1 + fuarEtki();
const fuarFiyatCarpan = () => 1 + FUAR_FIYAT * fuarEtki();
const fuarAdetEk = () => FUAR_ADET * fuarEtki();
function fuarMusteriSec() {
  const x = fuarEtki();
  return x > 0 && sansli(Math.min(0.6, x * 1.5)) ? musteriSec(FUAR_MUSTERILER) : null;
}

// Tahmini getiri (ölçümle ayarlı): ek teklif = günlük teklif x güç x etki gün eşdeğeri; ek gelir = ek teklif x ortalama teklif fiyatı x verim (boş kapasite payı)
function fuarTahmin(tur) {
  const d = FUAR_TUR[tur], F = fuarS(), g = fuarGuc(tur);
  const gunEs = FUAR_TAM_GUN + (d.sure - FUAR_TAM_GUN) / 2, tg = F.tgE || (6 + S.makineler.length);
  const ek = Math.round(tg * g * gunEs);
  const tk = S.siparisler.teklif, fy = tk.length ? tk.reduce((t, o) => t + o.fiyat, 0) / tk.length : 20000;
  const az = typeof isAzDurum === 'function' ? isAzDurum() : null, dol = az ? az.dol : 0.7;
  const verim = sinirla(1.35 * (1 - dol), 0.15, 0.9);
  return { ek, gelir: Math.round(ek * fy * verim / (1 + ek / (tg * 50)) / 1000) * 1000 };   // büyük etkide kapasite doyar: verim düşer
}
// ---- Kart (Siparişler > Teklifler üstü) ----
function fuarKarti() {
  if (!fuarMusait()) return '';
  const F = fuarS(), f = fuarSonraki(), x = fuarEtki(), e = F.etki;
  let h = '';
  if (x > 0 && e) h += '<div class="alt iyi">Fuar etkisi sürüyor: ' + (e.bas + e.sure - S.gun) + ' gün kaldı, teklifler yaklaşık %' + Math.round(x * 100) + ' fazla (' + FUAR_TUR[e.tur].ad + ').</div>';
  if (f && f.gun - S.gun <= FUAR_ONCE) {
    const k = F.kat[f.gun];
    h += '<div class="alt">' + f.ad + ' · ' + (f.gun - S.gun) + ' gün sonra (İstanbul)</div>';
    if (k) h += '<div class="alt iyi">Kayıtlısın: ' + FUAR_TUR[k.tur].ad + '. Fuar günü ziyaretçi ve teklif özeti gelir.</div>';
    else h += FUAR_SIRA.map(t => { const d = FUAR_TUR[t], eg = fuarEngel(t); return '<div class="satir" style="flex-wrap:wrap"><span>' + d.ad + ' · ' + (d.ucret() ? tl(d.ucret()) : 'ücretsiz') + '<br><small style="color:var(--yazi2)">' + d.sure + ' gün etki · Tahmini ek teklif: +' + fuarTahmin(t).ek + ', tahmini ek gelir: ' + tl(fuarTahmin(t).gelir) + (eg && !/zaten/.test(eg) ? ' · ' + eg : '') + '</small></span><button class="btn kucuk ' + (eg ? 'pasif' : 'birincil') + '" data-act="fuarkatil" data-t="' + t + '">Katıl</button></div>'; }).join('');
  } else if (f && !(x > 0)) h += '<div class="alt">Sıradaki fuar: ' + f.ad + ' · ' + (f.gun - S.gun) + ' gün sonra (kayıt ' + Math.max(0, f.gun - FUAR_ONCE - S.gun) + ' gün sonra açılır).</div>';
  if (!h) return '';
  return '<div class="kart bolum-ofis"><div class="kart-ust"><div><h3>Sanayi fuarı</h3></div></div>' + h + '</div>';
}
const FUAR_EYLEM = { fuarkatil: d => { fuarKatil(d.t); } };
