// =====================================================================
// HEDİYE — oyuncu kodu, hediye kutusu, hediye kodları (sunucu şimdilik yok)
// Sunucuya geçiş için tek nokta: HEDIYE_KAYNAK. Bir kaynak şu üç işi yapar (hepsi Promise ya da düz değer dönebilir):
//   oyuncuHediyeleri(oyuncuKodu) -> [hediye]        // "bu oyuncu koduna ait hediyeler"
//   herkeseAcik()                -> [hediye]        // "herkese açık hediyeler"
//   kodDogrula(ozet)             -> hediye | null   // hediye kodu özetine karşılık gelen hediye
// Hediye: { id, kimden, neden, icerik: [{t, ...}], son: 'YYYY-MM-DD' (isteğe bağlı) }
// Alınan hediye kimlikleri S.hediye.alinan içinde saklanır; aynı kimlik ikinci kez kutuya girmez ya da alınmaz.
// Hediye kodları düz metin tutulmaz: yalnızca SHA-256 özeti (tuzlu) listede durur.
// =====================================================================

const HEDIYE_ALFABE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';        // 0/O, 1/I/L karışmasın
const HEDIYE_KOD_ANAHTAR = 'cnc_oyuncu_kodu';                   // yeni oyunda da aynı kod kalsın
const HEDIYE_TUZ = 'cnc-atolyesi/hediye/v1:';
const HEDIYE_KUTU_MAX = 60;

// Hediye içerik türleri: para, itibar, uc (uç paketi), makine, robot, reklam, rozet
const HEDIYE_KODLARI = [
  // ozet = SHA-256(HEDIYE_TUZ + NORMAL KOD); son: gerçek takvim tarihi (null = süresiz)
  { ozet: 'ca770263ff6be55774e874b989f47a10fe413d6e7f8fba6b3f963ac39d1995db', kimden: 'CNC Atölyesi', neden: 'Hoş geldin hediyesi', icerik: [{ t: 'para', n: 50000 }], son: null }
];
const HEDIYE_HERKESE = [
  // herkese açık hediyeler: baslangic..bitis (gerçek takvim günü, ikisi de dahil)
  { id: 'yilbasi-2026', kimden: 'CNC Atölyesi', neden: 'Yılbaşı hediyesi', icerik: [{ t: 'para', n: 25000 }, { t: 'uc', ucuz: 10, pahali: 3 }], baslangic: '2026-12-25', bitis: '2027-01-05' }
];

// ---- SHA-256 (eşzamanlı; tarayıcı bağlamından bağımsız) ----
function hediyeSha256(metin) {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const b = []; for (const c of unescape(encodeURIComponent(metin))) b.push(c.charCodeAt(0));
  const bit = b.length * 8; b.push(0x80); while (b.length % 64 !== 56) b.push(0);
  for (let i = 7; i >= 0; i--) b.push(i > 3 ? 0 : (bit >>> (i * 8)) & 255);
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Array(64);
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < b.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) { const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
// Kod normalleştirme: büyük harf, Türkçe harfler ASCII'ye, yalnızca A-Z0-9 ("hoşgeldin " -> HOSGELDIN)
function hediyeKodNormal(m) {
  const t = { 'ı': 'I', 'İ': 'I', 'ş': 'S', 'Ş': 'S', 'ğ': 'G', 'Ğ': 'G', 'ü': 'U', 'Ü': 'U', 'ö': 'O', 'Ö': 'O', 'ç': 'C', 'Ç': 'C' };
  return String(m || '').replace(/[ıİşŞğĞüÜöÖçÇ]/g, c => t[c]).toUpperCase().replace(/[^A-Z0-9]/g, '');
}
const hediyeOzet = kod => hediyeSha256(HEDIYE_TUZ + hediyeKodNormal(kod));

// ---- Oyuncu kodu ----
function hediyeKodUret() {
  const n = 5, a = [];
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) { const u = new Uint8Array(n); crypto.getRandomValues(u); u.forEach(x => a.push(x)); }
  else for (let i = 0; i < n; i++) a.push(Math.floor(Math.random() * 256));
  return 'CNC-' + a.map(x => HEDIYE_ALFABE[x % HEDIYE_ALFABE.length]).join('');
}
function hediyeKur() {
  if (!S) return null;
  if (!S.hediye) S.hediye = { kutu: [], alinan: {}, kodlar: {}, bekle: [], reklamEk: {}, rozetler: {}, sonSenkron: '' };
  const H = S.hediye; H.kutu = H.kutu || []; H.alinan = H.alinan || {}; H.kodlar = H.kodlar || {}; H.bekle = H.bekle || []; H.reklamEk = H.reklamEk || {}; H.rozetler = H.rozetler || {};
  let kod = S.oyuncuKodu, kayitli = null;
  try { kayitli = localStorage.getItem(HEDIYE_KOD_ANAHTAR); } catch (e) { /* özel mod */ }
  if (!kod) kod = kayitli || hediyeKodUret();
  S.oyuncuKodu = kod;
  if (kayitli !== kod) { try { localStorage.setItem(HEDIYE_KOD_ANAHTAR, kod); } catch (e) { /* kota */ } }
  return H;
}
const oyuncuKodu = () => { if (!S) return ''; hediyeKur(); return S.oyuncuKodu; };
function hediyeKopyala() {
  const kod = oyuncuKodu();
  const bitti = () => { UI.kopyalandi = Date.now(); if (typeof arayuzCiz === 'function') arayuzCiz(true); setTimeout(() => { if (typeof arayuzCiz === 'function') arayuzCiz(true); }, 2200); };
  const yedek = () => { try { const t = document.createElement('textarea'); t.value = kod; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t); } catch (e) { /* kopyalanamadı */ } bitti(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(kod).then(bitti, yedek); else yedek();
}

// ---- Kaynak arayüzü: şimdilik yerel (oyun içi listeler) ----
const HEDIYE_YEREL = {
  ad: 'yerel',
  oyuncuHediyeleri: () => [],                                                       // sunucuda: koda ait hediyeler
  herkeseAcik: () => { const t = bugunTarih(); return HEDIYE_HERKESE.filter(h => (!h.baslangic || h.baslangic <= t) && (!h.bitis || h.bitis >= t)); },
  kodDogrula: ozet => HEDIYE_KODLARI.find(k => k.ozet === ozet) || null,
  oyuncuSil: kod => {}                                                              // sunucuda: bu oyuncuya ait hediye kayıtlarını sil
};
let HEDIYE_KAYNAK = HEDIYE_YEREL;

// ---- Kutu ----
function hediyeKutuyaEkle(h, kaynak) {
  const H = hediyeKur();
  if (!h || !h.id || H.alinan[h.id] || H.kutu.some(x => x.id === h.id)) return false;      // aynı hediye ikinci kez girmez
  if (h.son && h.son < bugunTarih()) return false;
  if (!hediyeIcerikGuvenli(h.icerik)) return false;                                         // yalnız ücretsiz oyun içi ödül (yayin.js)
  H.kutu.unshift({ id: h.id, kimden: h.kimden || 'CNC Atölyesi', neden: h.neden || 'Hediye', icerik: h.icerik || [], gun: S.gun, kaynak: kaynak || 'sistem', yeni: true });
  if (H.kutu.length > HEDIYE_KUTU_MAX) H.kutu.length = HEDIYE_KUTU_MAX;
  H.bekle.push(h.id);
  bildir('Hediye geldi: ' + (h.neden || 'Hediye') + '. (Ofis > Hediyeler)', 'iyi', { sev: 1, popup: false, git: { sekme: 'ofis' } });
  return true;
}
function hediyeSenkron(zorla) {
  if (!S) return Promise.resolve();
  const H = hediyeKur(), t = bugunTarih();
  if (!zorla && H.sonSenkron === t) return Promise.resolve();
  H.sonSenkron = t;
  const kod = S.oyuncuKodu;
  return Promise.all([Promise.resolve(HEDIYE_KAYNAK.oyuncuHediyeleri(kod)), Promise.resolve(HEDIYE_KAYNAK.herkeseAcik())]).then(([a, b]) => {
    for (const h of (a || [])) hediyeKutuyaEkle(h, 'oyuncu');
    for (const h of (b || [])) hediyeKutuyaEkle(h, 'herkes');
    kaydet();
  }).catch(() => { H.sonSenkron = ''; });               // ağ hatası: ertesi açılışta yeniden dene
}
function hediyeKodGir(metin) {
  const H = hediyeKur(), norm = hediyeKodNormal(metin);
  if (norm.length < 4) return { ok: false, metin: 'Bir kod yaz.' };
  const ozet = hediyeSha256(HEDIYE_TUZ + norm);
  const dene = k => {
    if (!k) return { ok: false, metin: 'Geçersiz kod.' };
    if (H.kodlar[ozet]) return { ok: false, metin: 'Bu kodu zaten kullandın.' };
    if (k.son && k.son < bugunTarih()) return { ok: false, metin: 'Bu kodun süresi dolmuş (' + k.son + ').' };
    H.kodlar[ozet] = S.gun;                                                              // kod bir oyuncuda bir kez kullanılır
    const id = 'kod:' + ozet.slice(0, 16);
    if (!hediyeKutuyaEkle({ id, kimden: k.kimden, neden: k.neden, icerik: k.icerik }, 'kod')) return { ok: false, metin: 'Bu hediye zaten kutunda.' };
    kaydet();
    return { ok: true, metin: 'Kod kabul edildi: ' + k.neden + '.', id };
  };
  const k = HEDIYE_KAYNAK.kodDogrula(ozet);
  if (k && typeof k.then === 'function') { k.then(x => { UI.hediyeMesaj = dene(x); if (UI.hediyeMesaj.ok) hediyeAcSira(UI.hediyeMesaj.id); if (typeof arayuzCiz === 'function') arayuzCiz(true); }); return { ok: false, metin: 'Kod denetleniyor...' }; }
  return dene(k);
}
function hediyeAcSira(id) { const H = hediyeKur(); if (H.bekle.indexOf(id) < 0) H.bekle.push(id); }

// ---- İçerik ----
const HEDIYE_REKLAM_AD = { uc: 'bedava uç', para: 'reklam ödülü', acil: 'acil ödül', cift: '2x ödül' };
function hediyeIcerikYaz(c) {
  switch (c.t) {
    case 'para': return tl(c.n);
    case 'itibar': return '+' + c.n + ' itibar';
    case 'uc': return (c.ucuz ? c.ucuz + ' ucuz uç' : '') + (c.ucuz && c.pahali ? ' + ' : '') + (c.pahali ? c.pahali + ' pahalı uç' : '');
    case 'makine': return 'Bedava makine: ' + ((MAKINELER[c.tip] && MAKINELER[c.tip].ad) || c.tip);
    case 'robot': return 'Bedava robot hücresi';
    case 'reklam': return (c.n || 1) + ' ek reklam hakkı (' + (HEDIYE_REKLAM_AD[c.tip] || c.tip) + ')';
    case 'rozet': return 'Rozet: ' + c.ad;
  }
  return '?';
}
// Bir içeriği uygula; sorun varsa metin döner (hediye kutuda kalır)
function hediyeIcerikUygula(c) {
  switch (c.t) {
    case 'para': paraEkle(c.n); return null;
    case 'itibar': S.itibar = sinirla(S.itibar + c.n, 0, 100); return null;
    case 'uc': S.stok.ucuz += c.ucuz || 0; S.stok.pahali += c.pahali || 0; return null;
    case 'makine': {
      if (!MAKINELER[c.tip]) return 'Makine tanımı yok.';
      const y = S.yerler.find(q => !q.makineId && !q.gelen);
      if (!y) return 'Boş makine yerin yok. Yer açıp tekrar dene.';
      y.gelen = { tip: c.tip, ikinciEl: false, gun: S.gun + 1 }; return null;
    }
    case 'robot': {
      const m = S.makineler.find(q => !q.robot);
      if (!m) return 'Robot hücresi kurulacak boş makine yok.';
      if (S.sanayi && kwKullanim() + ROBOT_KW > kwKapasite()) return 'Elektrik kapasitesi yetmiyor, önce ek trafo gerekli.';
      m.robot = { kurGun: S.gun + ROBOT_KURULUM_GUN, palet: 0, kalan: ROBOT_PALET[0] }; m.operatorId = null; m.geceOperatorId = null; return null;
    }
    case 'reklam': { const H = hediyeKur(); H.reklamEk[c.tip] = (H.reklamEk[c.tip] || 0) + (c.n || 1); return null; }
    case 'rozet': { const H = hediyeKur(); H.rozetler[c.id] = { ad: c.ad, gun: S.gun }; return null; }
  }
  return 'Bilinmeyen içerik.';
}
function hediyeAl(id) {
  const H = hediyeKur(), h = H.kutu.find(x => x.id === id);
  if (!h || h.alindi || H.alinan[id]) return { ok: false, metin: 'Bu hediye zaten alındı.' };
  // önce uygulanabilirliği dene: hepsi uygulanamazsa hiçbiri uygulanmaz (makine/robot ön kontrolü)
  const on = h.icerik.map(c => (c.t === 'makine' && !S.yerler.some(q => !q.makineId && !q.gelen)) ? 'Boş makine yerin yok. Yer açıp tekrar dene.'
    : (c.t === 'robot' && !S.makineler.some(q => !q.robot)) ? 'Robot hücresi kurulacak boş makine yok.'
    : (c.t === 'robot' && S.sanayi && kwKullanim() + ROBOT_KW > kwKapasite()) ? 'Elektrik kapasitesi yetmiyor, önce ek trafo gerekli.' : null).find(Boolean);
  if (on) return { ok: false, metin: on };
  for (const c of h.icerik) hediyeIcerikUygula(c);
  h.alindi = S.gun; h.yeni = false; H.alinan[id] = S.gun;
  H.bekle = H.bekle.filter(x => x !== id);
  bildir('Hediye alındı: ' + h.neden + ' (' + h.icerik.map(hediyeIcerikYaz).join(', ') + ').', 'iyi');
  kaydet();
  return { ok: true, metin: 'Hediye alındı.' };
}
function hediyeGunluk() { hediyeSenkron(false); }
const hediyeYeniSayi = () => (S && S.hediye) ? S.hediye.kutu.filter(h => !h.alindi).length : 0;

// ---- Arayüz ----
const hediyeKopyaYazi = () => (UI.kopyalandi && Date.now() - UI.kopyalandi < 2000) ? 'Kopyalandı' : 'Kopyala';
function hediyeKodSatiri() {
  return '<div class="satir"><span>Oyuncu kodun</span><b style="letter-spacing:1px;font-size:16px">' + oyuncuKodu() + '</b></div>' +
    '<div class="butonlar"><button class="btn kucuk" data-act="kodkopyala">' + hediyeKopyaYazi() + '</button></div>';
}
function hediyeAyarBlogu() {
  const m = UI.hediyeMesaj;
  return '<div class="kart vurgulu"><h3>Oyuncu kodu</h3>' + hediyeKodSatiri() + '<div class="alt">Bu kod sana özeldir ve değişmez; hediye ve sıralama için kimliğindir.</div></div>';
}
function hediyeKodBlogu() {
  const m = UI.hediyeMesaj;
  return '<div class="alt-baslik" style="margin:10px 0 2px">Hediye kodu gir</div>' +
    '<div style="display:flex;gap:8px"><input type="text" data-hediye-kod="1" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="KOD" value="' + (UI.hediyeKod || '').replace(/"/g, '') + '" style="flex:1;min-width:0;padding:10px;border-radius:10px;background:#1c1a17;color:inherit;border:1px solid #3a352d;font-size:15px;text-transform:uppercase">' +
    '<button class="btn birincil" data-act="hediyekod">Kullan</button></div>' +
    (m ? '<div class="alt" style="color:var(' + (m.ok ? '--iyi,#6fd08c' : '--kotu,#e5614f') + ')"><b>' + m.metin + '</b></div>' : '');
}
function hediyeOfisKarti() {
  const H = hediyeKur();
  const l = H.kutu.map(h => '<div class="kart ' + (h.alindi ? '' : 'vurgulu') + '"><div class="kart-ust"><div><h3 style="font-size:14px">' + h.neden + '</h3><div class="alt">Kimden: ' + h.kimden + ' · gün ' + h.gun + '</div></div>' +
    '<span class="et ' + (h.alindi ? '' : 'sari') + '">' + (h.alindi ? 'Alındı ✓' : 'Yeni') + '</span></div>' +
    '<div class="alt">' + h.icerik.map(hediyeIcerikYaz).join(' · ') + '</div>' +
    (h.alindi ? '' : '<div class="butonlar"><button class="btn birincil" data-act="hediyeac" data-id="' + h.id + '">Aç</button></div>') + '</div>').join('');
  return (l || '<div class="alt">Henüz hediye yok. Yeni hediyeler (özel günler, kodlar, ödüller) burada birikir.</div>') + hediyeKodBlogu();
}
function hediyeModalIc(id) {
  const H = hediyeKur(), h = H.kutu.find(x => x.id === id);
  if (!h) return '<div class="bos-mesaj">Hediye bulunamadı.</div>';
  const m = UI.hediyeAlMesaj && UI.hediyeAlMesaj.id === id ? UI.hediyeAlMesaj : null;
  return '<div class="alt">Kimden: <b>' + h.kimden + '</b></div><div class="alt">Neden: <b>' + h.neden + '</b></div>' +
    '<div class="kart vurgulu"><div class="alt-baslik" style="margin:0 0 4px">İçindekiler</div>' + h.icerik.map(c => '<div class="satir"><span>' + hediyeIcerikYaz(c) + '</span><b class="iyi">★</b></div>').join('') + '</div>' +
    (m ? '<div class="alt" style="color:var(--kotu,#e5614f)"><b>' + m.metin + '</b></div>' : '') +
    (h.alindi ? '<div class="butonlar"><button class="btn birincil" data-act="modalkapat">Tamam</button></div>'
      : '<div class="butonlar"><button class="btn birincil" data-act="hediyeal" data-id="' + h.id + '">Al</button><button class="btn" data-act="modalkapat">Sonra</button></div>');
}
