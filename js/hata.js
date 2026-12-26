'use strict';
/* =====================================================================
   hata.js — Hata günlüğü: telefonda oluşan JavaScript hatalarını yakalar (son 20),
   Ayarlar > Hata günlüğü'nden kopyalanabilir. Oyun durumundan bağımsız, ayrı bir anahtarda saklanır.
   ===================================================================== */
const HATA_ANAHTAR = 'cnc_hata_gunlugu', HATA_MAX = 20;

function hataOku() {
  try { const l = JSON.parse(localStorage.getItem(HATA_ANAHTAR) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}
function hataBaglam() {
  const ui = typeof UI !== 'undefined' ? UI : null, s = typeof S !== 'undefined' ? S : null;
  let tesis = '';
  try { tesis = typeof SUBE_CUR !== 'undefined' ? SUBE_CUR : ''; } catch (e) { /* tanımsız */ }
  return { ekran: ui ? (ui.sekme || '?') + (ui.modal ? '/modal:' + (ui.modal.tip || '?') : '') : 'başlangıç', tesis, gun: s && s.gun !== undefined ? s.gun : null };
}
// Aynı hata art arda gelirse yeni satır açılmaz, sayaç artar (çizim döngüsünde yüzlerce kez tekrarlanabilir)
function hataYaz(mesaj, yigin, ekran) {
  try {
    const l = hataOku(), b = hataBaglam(), m = String(mesaj || 'bilinmeyen hata').slice(0, 300);
    const son = l[l.length - 1], e = ekran || b.ekran;
    if (son && son.m === m && son.e === e) { son.n = (son.n || 1) + 1; son.t = Date.now(); }
    else l.push({ t: Date.now(), e, ts: b.tesis, g: b.gun, m, y: String(yigin || '').split('\n').slice(0, 4).join(' | ').slice(0, 400), n: 1 });
    while (l.length > HATA_MAX) l.shift();
    localStorage.setItem(HATA_ANAHTAR, JSON.stringify(l));
  } catch (x) { /* günlük yazılamazsa oyun etkilenmesin */ }
}
function hataTarih(t) { const d = new Date(t), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }
function hataMetni() {
  const l = hataOku().slice().reverse();
  const ust = 'CNC Atölyesi hata günlüğü · sürüm ' + (typeof OYUN_SURUM !== 'undefined' ? OYUN_SURUM.no : '?') + ' · ' + (typeof navigator !== 'undefined' ? navigator.userAgent : '') + '\n';
  return ust + (l.length ? l.map(x => hataTarih(x.t) + ' · ekran: ' + x.e + (x.ts ? ' · tesis: ' + x.ts : '') + (x.g !== null && x.g !== undefined ? ' · gün ' + x.g : '') + (x.n > 1 ? ' · ' + x.n + ' kez' : '') + '\n  ' + x.m + (x.y ? '\n  ' + x.y : '')).join('\n') : 'Kayıtlı hata yok.');
}
function hataKopyala() {
  const m = hataMetni();
  const yedek = () => { try { const ta = document.createElement('textarea'); ta.value = m; ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.focus(); ta.select(); const ok = document.execCommand('copy'); document.body.removeChild(ta); return ok; } catch (e) { return false; } };
  const bitti = ok => { if (typeof toast === 'function') toast(ok ? 'Hata günlüğü kopyalandı.' : 'Kopyalanamadı: metni ekrandan seçip kopyala.', ok ? 'bilgi' : 'uyari'); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(m).then(() => bitti(true), () => bitti(yedek())); return; } } catch (e) { /* yedeğe düş */ }
  bitti(yedek());
}
function hataTemizle() { try { localStorage.removeItem(HATA_ANAHTAR); } catch (e) { /* yok */ } }

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('error', e => hataYaz((e.message || 'hata') + (e.filename ? ' (' + String(e.filename).split('/').pop().split('?')[0] + ':' + e.lineno + ')' : ''), e.error && e.error.stack));
  window.addEventListener('unhandledrejection', e => hataYaz('Söz hatası: ' + (e.reason && e.reason.message || e.reason), e.reason && e.reason.stack));
}

// Ayarlar kartı
function hataKarti() {
  const l = hataOku().slice().reverse();
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return '<div class="kart"><div class="kart-ust"><h3>Hata günlüğü</h3><span class="et ' + (l.length ? 'sari' : 'iyi') + '">' + (l.length ? l.length + ' kayıt' : 'Temiz') + '</span></div>' +
    '<div class="alt">Telefonda oluşan JavaScript hataları (son ' + HATA_MAX + '). Bir sorun olursa Kopyala\'ya basıp geliştiriciye yapıştır.</div>' +
    (l.length ? '<div class="hata-liste">' + l.slice(0, 8).map(x => '<div class="hata-satir"><small>' + hataTarih(x.t) + ' · ' + esc(x.e) + (x.n > 1 ? ' · ' + x.n + ' kez' : '') + '</small><span>' + esc(x.m) + '</span></div>').join('') + (l.length > 8 ? '<div class="alt">… ve ' + (l.length - 8) + ' kayıt daha (Kopyala hepsini alır).</div>' : '') + '</div>' : '') +
    '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="hatakopya">Kopyala</button><button class="btn" style="flex:1" data-act="hatatemizle">Temizle</button></div></div>';
}
