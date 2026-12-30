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
    if (!ok) { UI.hesapSil = { adim: 2, yazi: '', baslangic: Date.now(), mesaj: 'Sunucudaki veri silinemedi. Bağlantını kontrol edip tekrar dene; cihazdaki kayıt şimdilik duruyor.' }; if (typeof arayuzCiz === 'function') arayuzCiz(true); return; }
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
const HESAP_SIL_BEKLEME = 5000;
function hesapSilOzet() {
  let deger = 0, tesis = 1, rozet = 0;
  try { deger = siraOyuncuDeger(); } catch (e) { }
  try { tesis = 1 + (S.subeler && S.subeler.liste ? S.subeler.liste.length : 0); } catch (e) { }
  try { rozet = Object.keys((S.hediye && S.hediye.rozetler) || {}).length + Object.keys((S.at && S.at.rozet) || {}).length + ((S.sira && S.sira.rozetler) ? Object.keys(S.sira.rozetler).length : 0); } catch (e) { }
  return { ad: typeof firmaTamAd === 'function' ? firmaTamAd() : '', gun: S.gun, deger, tesis, rozet };
}
function hesapSilKalan() { const H = UI.hesapSil; return H && H.baslangic ? Math.max(0, Math.ceil((HESAP_SIL_BEKLEME - (Date.now() - H.baslangic)) / 1000)) : 5; }
const hesapSilYazildi = () => !!(UI.hesapSil && typeof hediyeKodNormal === 'function' && hediyeKodNormal(UI.hesapSil.yazi || '') === 'SIL');
const hesapSilHazir = () => hesapSilYazildi() && hesapSilKalan() === 0;
function hesapSilDugmeYaz() {
  const b = document.querySelector('[data-act="hesapsil3"]');
  if (!b) return;
  const hazir = hesapSilHazir(), k = hesapSilKalan();
  b.disabled = !hazir; b.classList.toggle('pasif', !hazir);
  b.textContent = hazir ? 'Evet, hesabımı ve verilerimi sil' : (k > 0 ? 'Sil (' + k + ')' : 'Sil (kutuya SİL yaz)');
}
function hesapSilModalIc() {
  const H = UI.hesapSil || {}, a = H.adim || 1, m = H.mesaj;
  if (a === 3) return '<div class="alt">Siliniyor...</div>';
  if (a === 1) {
    const o = hesapSilOzet();
    return '<div class="alt" style="margin-bottom:6px">Şunlar kalıcı olarak silinecek:</div>' +
      '<div class="kart"><div class="satir"><span>Firma</span><b style="text-align:right">' + (typeof firmaEsc === 'function' ? firmaEsc(o.ad) : o.ad) + '</b></div>' +
      '<div class="satir"><span>Oyun günü</span><b>' + o.gun + '</b></div>' +
      '<div class="satir"><span>Şirket değeri</span><b>' + tlKisa(o.deger) + '</b></div>' +
      '<div class="satir"><span>Tesis sayısı</span><b>' + o.tesis + '</b></div>' +
      '<div class="satir"><span>Rozetler</span><b>' + o.rozet + '</b></div></div>' +
      '<div class="alt">Ayrıca oyuncu kodun, hediye ve rapor geçmişin; sunucu bağlandığında sunucudaki verilerin de silinir.</div>' +
      '<div class="alt" style="color:var(--uyari);font-weight:700;margin:6px 0">Bu işlem geri alınamaz.</div>' +
      '<div class="butonlar"><button class="btn birincil" style="flex:2;min-height:56px;font-size:17px" data-act="modalkapat">Vazgeç</button><button class="btn tehlike kucuk" data-act="hesapsil2">Devam et</button></div>';
  }
  return (m ? '<div class="alt" style="color:var(--uyari)">' + m + '</div>' : '') +
    '<div class="alt">Son onay: her şey silinecek ve oyun baştan başlayacak. Devam etmek için kutuya <b>SİL</b> yaz ve ' + HESAP_SIL_BEKLEME / 1000 + ' saniye bekle.</div>' +
    '<input type="text" data-hesap-onay="1" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="SİL" value="' + (H.yazi || '').replace(/"/g, '') + '" style="width:100%;margin:8px 0;padding:12px;font-size:16px;border-radius:10px;border:1px solid var(--kenar);background:var(--panel2);color:var(--yazi);box-sizing:border-box">' +
    '<div class="butonlar"><button class="btn birincil" style="flex:2;min-height:56px;font-size:17px" data-act="modalkapat">Vazgeç</button>' +
    '<button class="btn tehlike kucuk pasif" data-act="hesapsil3" disabled>Sil (' + hesapSilKalan() + ')</button></div>';
}
if (typeof document !== 'undefined') {
  document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.hesapOnay && typeof UI !== 'undefined' && UI.hesapSil) { UI.hesapSil.yazi = t.value; hesapSilDugmeYaz(); } });
  setInterval(() => { if (typeof UI !== 'undefined' && UI && UI.modal && UI.modal.tip === 'hesapsil' && UI.hesapSil && UI.hesapSil.adim === 2) hesapSilDugmeYaz(); }, 250);
  // geri tuşu pencereyi kapatır (iptal)
  window.addEventListener('popstate', () => { if (typeof UI !== 'undefined' && UI && UI.modal && UI.modal.tip === 'hesapsil') { UI.modal = null; UI.hesapSil = null; if (typeof arayuzCiz === 'function') arayuzCiz(true); } });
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
  hesapsil: () => { UI.hesapSil = { adim: 1, mesaj: '', yazi: '' }; UI.modal = { tip: 'hesapsil' }; try { history.pushState({ hesapsil: 1 }, ''); } catch (e) { } },
  hesapsil2: () => { UI.hesapSil = { adim: 2, mesaj: '', yazi: '', baslangic: Date.now() }; },
  hesapsil3: () => { if (hesapSilHazir()) hesapSil(); },
  sirabildir: d => { const f = (S.sira && S.sira.rakipler || []).find(r => String(r.i) === String(d.id)); UI.rapor = { firma: f ? f.a : (d.ad || ''), bolge: d.b || '', bitti: false }; UI.modal = { tip: 'sirarapor' }; },
  raporsebep: d => { const R = UI.rapor || {}; raporEkle(R.firma, R.bolge, d.s); UI.rapor = { firma: R.firma, bitti: true }; }
};
