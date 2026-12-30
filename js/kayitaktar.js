/* =====================================================================
   KAYIT DIŞA / İÇE AKTARMA (yalnız YAYIN_MODU kapalıyken)
   Hata ayıklama için: kaydı tek JSON olarak panoya kopyalar, paylaş menüsüyle / dosya olarak verir;
   içe aktarma yapıştırılan metinden ya da dosyadan yapılır. Çözümleme: tools/kayit-incele.js
   ===================================================================== */
const KAYIT_AKTAR_ACIK = () => typeof YAYIN_MODU === 'undefined' || !YAYIN_MODU;
const kayitAd = () => 'cnc-kayit-gun' + (S && S.gun || 0) + '-s' + (typeof OYUN_SURUM !== 'undefined' ? OYUN_SURUM.no : 0) + '.json';
function kayitMetni() { kaydet(true); return localStorage.getItem(KAYIT_ANAHTARI) || JSON.stringify(S); }

function kayitPanoyaKopyala(metin) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(metin).then(() => true, () => kayitEskiKopya(metin)); } catch (e) { /* eski yönteme geç */ }
  return Promise.resolve(kayitEskiKopya(metin));
}
function kayitEskiKopya(metin) {
  try {
    const t = document.createElement('textarea'); t.value = metin; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(t);
    t.focus(); t.select(); t.setSelectionRange(0, metin.length); const ok = document.execCommand('copy'); document.body.removeChild(t); return !!ok;
  } catch (e) { return false; }
}
async function kayitDisaAktar() {
  if (!KAYIT_AKTAR_ACIK() || !S || !S.sehir) return;
  const metin = kayitMetni(), ad = kayitAd(), U = UI.kayitAktar = UI.kayitAktar || {};
  const kb = Math.round(metin.length / 1024);
  U.mesaj = '';
  const kop = await kayitPanoyaKopyala(metin);
  let paylasildi = false;
  try {
    const dosya = new File([metin], ad, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [dosya] })) { await navigator.share({ files: [dosya], title: ad }); paylasildi = true; }
  } catch (e) { /* iptal edildi ya da desteklenmiyor: indirmeye geç */ }
  if (!paylasildi) {
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([metin], { type: 'application/json' })); a.download = ad; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); } catch (e) { /* yoksay */ }
  }
  U.mesaj = 'Kayıt (' + kb + ' KB) ' + (kop ? 'panoya kopyalandı' : 'panoya kopyalanamadı') + (paylasildi ? ', paylaşma menüsü açıldı.' : ', ' + ad + ' olarak indirildi.');
  arayuzCiz(true);
}

// ---- İçe aktarma ----
function kayitOzet(metin) {
  let v;
  try { v = JSON.parse(metin); } catch (e) { return { hata: 'Geçerli bir JSON değil: ' + e.message.slice(0, 80) }; }
  if (!v || typeof v !== 'object' || !v.sehir || !Array.isArray(v.makineler) || !Array.isArray(v.personel)) return { hata: 'Bu bir oyun kaydı gibi görünmüyor.' };
  if (v.surum !== SURUM) return { hata: 'Kayıt biçimi uyumsuz (kayıt ' + v.surum + ', oyun ' + SURUM + ').' };
  return { ok: true, ozet: 'Gün ' + v.gun + ' · ' + (v.sehir || '') + ' · ' + v.makineler.length + ' makine · ' + v.personel.length + ' personel · kasa ' + tl(v.para || 0) };
}
function kayitIceAktarKur() {
  UI.kayitAktar = UI.kayitAktar || {};
  UI.kayitAktar.adim = 'giris'; UI.kayitAktar.metin = ''; UI.kayitAktar.mesaj = '';
}
function kayitAktarAc() { if (!KAYIT_AKTAR_ACIK()) return; UI.kayitAktar = { adim: 'ana', metin: '', mesaj: '' }; UI.modal = { tip: 'kayitaktar' }; }
function kayitIceAktarKontrol() {
  const U = UI.kayitAktar, r = kayitOzet(U.metin || '');
  if (r.hata) { U.mesaj = r.hata; return; }
  U.adim = 'onay'; U.ozet = r.ozet; U.mesaj = '';
}
function kayitIceAktarUygula() {
  const U = UI.kayitAktar;
  if (!KAYIT_AKTAR_ACIK() || !U || U.adim !== 'onay') return;
  const r = kayitOzet(U.metin || '');
  if (r.hata) { U.mesaj = r.hata; U.adim = 'giris'; return; }
  kaydetIptal();
  try { localStorage.setItem(KAYIT_ANAHTARI, U.metin); } catch (e) { U.mesaj = 'Kayıt yazılamadı (depolama dolu olabilir).'; U.adim = 'giris'; return; }
  location.reload();
}
function kayitAktarModalIc() {
  const U = UI.kayitAktar || { adim: 'ana', mesaj: '' }, mesaj = U.mesaj ? '<div class="alt" style="color:var(--uyari)">' + U.mesaj + '</div>' : '';
  if (U.adim === 'giris') {
    return '<div class="alt">Kaydı aşağıya yapıştır ya da bir .json dosyası seç. Yüklemeden önce özet gösterilir.</div>' +
      '<textarea data-kayit-metin="1" rows="6" style="width:100%;box-sizing:border-box;font-size:12px" placeholder="Kayıt JSON metni">' + (U.metin || '').replace(/</g, '&lt;') + '</textarea>' + mesaj +
      '<input type="file" accept=".json,application/json,text/plain" data-kayit-dosya="1" style="width:100%;margin:6px 0">' +
      '<div class="butonlar"><button class="btn" data-act="kayitaktarac">Geri</button><button class="btn birincil" data-act="kayitkontrol">Kontrol et</button></div>';
  }
  if (U.adim === 'onay') {
    return '<div class="alt"><b>' + U.ozet + '</b></div><div class="alt">Şu anki kaydın silinir ve bunun yerine geçer. Geri alınamaz; istersen önce mevcut kaydı dışa aktar.</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="kayitaktarac">Vazgeç</button><button class="btn tehlike" data-act="kayituygula">Bu kaydı yükle</button></div>';
  }
  return '<div class="alt">Hata ayıklama için: kaydını tek dosya olarak dışa aktar (panoya kopyalanır, iPhone\'da paylaş menüsü açılır), ya da başka cihazdan getirdiğin kaydı yükle.</div>' + mesaj +
    '<div class="butonlar"><button class="btn birincil" data-act="kayitdisa">Kaydı dışa aktar</button><button class="btn" data-act="kayitice">Kaydı içe aktar</button></div>';
}
function kayitAktarBlogu() {
  if (!KAYIT_AKTAR_ACIK()) return '';
  return '<div class="alt-baslik" style="margin:10px 0 2px">Kayıt (hata ayıklama)</div><div class="alt">Kaydı dışa aktar: panoya kopyalar, paylaş menüsü / .json dosyası verir. İçe aktar: yapıştır ya da dosyadan yükle.</div>' +
    '<div class="butonlar"><button class="btn" data-act="kayitaktarac">Kaydı dışa / içe aktar</button></div>';
}
if (typeof document !== 'undefined') {
  document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.kayitMetin && typeof UI !== 'undefined' && UI.kayitAktar) UI.kayitAktar.metin = t.value; });
  document.addEventListener('change', e => {
    const t = e.target;
    if (!t || !t.dataset || !t.dataset.kayitDosya || !t.files || !t.files[0] || typeof UI === 'undefined' || !UI.kayitAktar) return;
    const f = new FileReader();
    f.onload = () => { UI.kayitAktar.metin = String(f.result || ''); kayitIceAktarKontrol(); arayuzCiz(true); };
    f.onerror = () => { UI.kayitAktar.mesaj = 'Dosya okunamadı.'; arayuzCiz(true); };
    f.readAsText(t.files[0]);
  });
}
const KAYITAKTAR_EYLEM = {
  kayitaktarac: () => { kayitAktarAc(); },
  kayitdisa: () => { kayitDisaAktar(); },
  kayitice: () => { kayitIceAktarKur(); },
  kayitkontrol: () => { kayitIceAktarKontrol(); },
  kayituygula: () => { kayitIceAktarUygula(); }
};
