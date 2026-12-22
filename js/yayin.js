'use strict';
/* =====================================================================
   yayin.js — Yayın uyumluluğu (mağaza kuralları ve gizlilik).
   - Hesap ve veri silme (HESAP_KAYNAK arayüzü; sunucu yok, ileride sunucudaki veriyi de siler)
   - Sıralamada firma bildirme (RAPOR_KAYNAK arayüzü; bildirimler kayıtta S.raporlar'da bekler)
   - Gizlilik politikası / KVKK / iletişim bağlantıları (adresler data.js YAYIN_LINKLER)
   - Hediye içeriği güvenlik süzgeci (yalnız ücretsiz oyun içi ödül)
   - Yayın modu (data.js YAYIN_MODU): test menüsü, hileler, hata ayıklama kutusu ve sahte reklamlar kapanır
   ===================================================================== */

// ---- Hesap / veri silme ----
// Sunucuya geçince: sil(oyuncuKodu) → Promise<true|false>; sunucudaki tüm kayıt, sıralama girdisi ve hediye geçmişi silinmeli.
const HESAP_YEREL = { ad: 'yerel', sil: kod => true };
let HESAP_KAYNAK = HESAP_YEREL;
// Cihazdaki oyuna ait tüm localStorage anahtarları (yeni anahtar eklenirse buraya yaz)
const YAYIN_ANAHTARLAR = () => [KAYIT_ANAHTARI, typeof HEDIYE_KOD_ANAHTAR !== 'undefined' ? HEDIYE_KOD_ANAHTAR : 'cnc_oyuncu_kodu', 'cnc_reklam_izin', 'cnc_rapor_kuyruk'];

function hesapSil() {
  const kod = (S && S.oyuncuKodu) || '';
  UI.hesapSil = { adim: 3, mesaj: '' };
  const bitir = ok => {
    if (!ok) { UI.hesapSil = { adim: 2, mesaj: 'Sunucudaki veri silinemedi. Bağlantını kontrol edip tekrar dene; cihazdaki kayıt şimdilik duruyor.' }; if (typeof arayuzCiz === 'function') arayuzCiz(true); return; }
    // kaynaklarda varsa oyuncuyu sil (sıralama / hediye sağlayıcıları)
    try { if (typeof SIRA_KAYNAK !== 'undefined' && SIRA_KAYNAK.oyuncuSil) SIRA_KAYNAK.oyuncuSil(kod); } catch (e) { }
    try { if (typeof HEDIYE_KAYNAK !== 'undefined' && HEDIYE_KAYNAK.oyuncuSil) HEDIYE_KAYNAK.oyuncuSil(kod); } catch (e) { }
    try { YAYIN_ANAHTARLAR().forEach(k => localStorage.removeItem(k)); } catch (e) { }
    if (typeof zamanDurdur === 'function') zamanDurdur();
    S = bosDurum(); S.hiz = 0; S.oyuncuKodu = ''; S.hediye = null;
    UI.sehirSecimi = true; UI.modal = { tip: 'hesapsilindi' }; UI.secili = null; UI.sekme = 'atolye'; UI.hesapSil = null;
    if (typeof arayuzCiz === 'function') arayuzCiz(true);
  };
  let r;
  try { r = HESAP_KAYNAK.sil(kod); } catch (e) { r = false; }
  if (r && typeof r.then === 'function') r.then(bitir, () => bitir(false)); else bitir(r !== false);
}
function hesapSilModalIc() {
  const a = (UI.hesapSil && UI.hesapSil.adim) || 1, m = UI.hesapSil && UI.hesapSil.mesaj;
  if (a === 3) return '<div class="alt">Siliniyor...</div>';
  const liste = '<div class="alt" style="line-height:1.5">Silinenler: bu cihazdaki oyun kaydı, oyuncu kodun, hediye ve rapor geçmişin. Sunucu bağlandığında sunucudaki verilerin de silinir. Bu işlem geri alınamaz.</div>';
  if (a === 1) return liste + '<div class="butonlar"><button class="btn" data-act="modalkapat">Vazgeç</button><button class="btn tehlike" data-act="hesapsil2">Devam et</button></div>';
  return (m ? '<div class="alt" style="color:var(--uyari)">' + m + '</div>' : '') + '<div class="alt"><b>Son onay:</b> her şey silinecek ve oyun baştan başlayacak.</div>' +
    '<div class="butonlar"><button class="btn" data-act="modalkapat">Vazgeç</button><button class="btn tehlike" data-act="hesapsil3">Evet, hesabımı ve verilerimi sil</button></div>';
}

// ---- Firma bildirme ----
const RAPOR_SEBEPLER = [['ad', 'Uygunsuz firma adı'], ['hile', 'Hile şüphesi'], ['diger', 'Diğer']];
// Sunucuya geçince: gonder(rapor) → true | Promise<true>; false/hata = kuyrukta kalır, sonra yeniden denenir.
const RAPOR_YEREL = { ad: 'yerel', gonder: r => false };
let RAPOR_KAYNAK = RAPOR_YEREL;
function raporlar() { if (!S.raporlar) S.raporlar = []; return S.raporlar; }
function raporEkle(firma, bolge, sebep) {
  const L = raporlar();
  if (!firma || !RAPOR_SEBEPLER.some(s => s[0] === sebep)) return false;
  if (L.some(r => r.firma === firma && r.sebep === sebep)) return false;             // aynı firma + sebep bir kez
  L.push({ id: 'r' + Date.now().toString(36) + L.length, firma, bolge: bolge || '', sebep, gun: S.gun, tarih: typeof bugunTarih === 'function' ? bugunTarih() : '', bildiren: S.oyuncuKodu || '', gonderildi: false });
  if (L.length > 200) L.splice(0, L.length - 200);
  raporGonder(); kaydet();
  return true;
}
function raporGonder() {
  for (const r of raporlar()) {
    if (r.gonderildi) continue;
    let s; try { s = RAPOR_KAYNAK.gonder(r); } catch (e) { s = false; }
    if (s && typeof s.then === 'function') s.then(ok => { if (ok) r.gonderildi = true; }, () => { });
    else if (s) r.gonderildi = true;
  }
}
function raporModalIc() {
  const R = UI.rapor || {};
  if (R.bitti) return '<div class="alt">Teşekkürler, bildirimin kaydedildi. İncelenecek.</div><div class="butonlar"><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
  return '<div class="alt"><b>' + (R.firma || '') + '</b> için bildirme sebebini seç:</div>' +
    RAPOR_SEBEPLER.map(s => '<button class="secenek" data-act="raporsebep" data-s="' + s[0] + '"><div><b>' + s[1] + '</b></div><b>Bildir</b></button>').join('') +
    '<div class="butonlar"><button class="btn" data-act="modalkapat">Vazgeç</button></div>';
}

// ---- Bağlantılar ----
function yayinBaglanti(ad, url) {
  return '<div class="satir"><span>' + ad + '</span>' + (url ? '<a class="et iyi" href="' + url + '" target="_blank" rel="noopener noreferrer">Aç</a>' : '<span class="et">Yakında</span>') + '</div>';
}
function yayinAyarBlogu() {
  return '<div class="alt-baslik" style="margin:10px 0 2px">Gizlilik ve veriler</div>' +
    yayinBaglanti('Gizlilik politikası', YAYIN_LINKLER.gizlilik) + yayinBaglanti('KVKK aydınlatma metni', YAYIN_LINKLER.kvkk) + yayinBaglanti('İletişim', YAYIN_LINKLER.iletisim) +
    '<div class="butonlar"><button class="btn tehlike" data-act="hesapsil">Hesabımı ve verilerimi sil</button></div>' +
    (YAYIN_LINKLER.hesapSilme ? '<div class="alt"><a href="' + YAYIN_LINKLER.hesapSilme + '" target="_blank" rel="noopener noreferrer">Hesap silme web sayfası</a></div>' : '');
}

// ---- Hediye güvenliği: yalnız ücretsiz oyun içi ödül ----
const HEDIYE_IZINLI_TURLER = ['para', 'itibar', 'uc', 'makine', 'robot', 'reklam', 'rozet'];
function hediyeIcerikGuvenli(icerik) {
  return Array.isArray(icerik) && icerik.every(c => c && HEDIYE_IZINLI_TURLER.indexOf(c.t) >= 0 && !c.fiyat && !c.odeme && !c.premium && !c.urun);
}

const YAYIN_EYLEM = {
  hesapsil: () => { UI.hesapSil = { adim: 1, mesaj: '' }; UI.modal = { tip: 'hesapsil' }; },
  hesapsil2: () => { UI.hesapSil = { adim: 2, mesaj: '' }; },
  hesapsil3: () => hesapSil(),
  sirabildir: d => { const f = (S.sira && S.sira.rakipler || []).find(r => String(r.i) === String(d.id)); UI.rapor = { firma: f ? f.a : (d.ad || ''), bolge: d.b || '', bitti: false }; UI.modal = { tip: 'sirarapor' }; },
  raporsebep: d => { const R = UI.rapor || {}; raporEkle(R.firma, R.bolge, d.s); UI.rapor = { firma: R.firma, bitti: true }; }
};
