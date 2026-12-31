'use strict';
/* =====================================================================
   ui.js — Arayüz çizimi ve dokunma olayları.
   Her saat adımında ekran yeniden çizilir; dokunmalar "pointerup" ile
   yakalanır ki çizim sırasında tıklama kaybolmasın.
   ===================================================================== */

const UI = { sekme: 'atolye', secili: null, modal: null, siparisSekme: 'teklif', kritik: [], bfiltre: 'tumu' };

// ---------------------------------------------------------------------
// İkonlar (basit inline SVG)
// ---------------------------------------------------------------------
const IKONLAR = {
  hediye: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  anahtar: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  kisi: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  program: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M10 13l-2 2 2 2"/><path d="M14 13l2 2-2 2"/>',
  guc: '<path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><path d="M12 2v10"/>',
  yukari: '<circle cx="12" cy="12" r="10"/><path d="M16 12l-4-4-4 4"/><path d="M12 16V8"/>',
  zil: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  yildiz: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  liste: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 12h6M9 16h6"/>',
  sepet: '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  cantasi: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  fabrika: '<path d="M3 21V10l6 4v-4l6 4V4h6v17z"/>',
  duraklat: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  oynat: '<polygon points="6 3 20 12 6 21 6 3"/>',
  kapat: '<path d="M18 6L6 18"/><path d="M6 6l12 12"/>',
  simsek: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
  takvim: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  cek: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h8M6 14h4"/>',
  kova: '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  kapi: '<rect x="5" y="2" width="14" height="20" rx="1"/><circle cx="15" cy="12" r="1"/>',
  raf: '<path d="M3 4h18v4H3zM3 10h18v4H3zM3 16h18v4H3z"/>',
  ay: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  defter: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  artı: '<path d="M12 5v14M5 12h14"/>',
  bilgi: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  uyari: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  kritik: '<polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  ayar: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'
};
function ik(ad, ekstra = '') {
  return '<svg class="ik ' + ekstra + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (IKONLAR[ad] || '') + '</svg>';
}
// Makine çizimi (kuşbakışı basit tezgâh)

// ---------------------------------------------------------------------
// Küçük yardımcılar
// ---------------------------------------------------------------------
const $ = id => document.getElementById(id);
const son = {};   // son çizilen HTML'ler (değişmediyse DOM'a dokunma)
// DOM yaması: mevcut düğümleri yerinde günceller; değişmeyen satıra, kaydırma konumuna ve dokunuşa hiç dokunmaz
function yamaCocuk(a, b) {
  const ak = a.childNodes, bk = b.childNodes, n = bk.length;
  for (let i = 0; i < n; i++) {
    const y = bk[i], e = ak[i];
    if (!e) { a.appendChild(y.cloneNode(true)); continue; }
    if (e.nodeType !== y.nodeType || e.nodeName !== y.nodeName || e.namespaceURI !== y.namespaceURI) { a.replaceChild(y.cloneNode(true), e); continue; }
    if (e.nodeType !== 1) { if (e.nodeValue !== y.nodeValue) e.nodeValue = y.nodeValue; continue; }
    const ya = y.attributes, ea = e.attributes;
    for (let k = 0; k < ya.length; k++) if (e.getAttribute(ya[k].name) !== ya[k].value) e.setAttribute(ya[k].name, ya[k].value);
    for (let k = ea.length - 1; k >= 0; k--) if (!y.hasAttribute(ea[k].name)) e.removeAttribute(ea[k].name);
    if ((e.nodeName === 'INPUT' || e.nodeName === 'SELECT' || e.nodeName === 'TEXTAREA') && document.activeElement !== e) {
      if (e.value !== y.getAttribute('value') && e.nodeName === 'INPUT' && y.hasAttribute('value')) e.value = y.getAttribute('value');
      if (e.nodeName === 'INPUT' && e.checked !== y.hasAttribute('checked')) e.checked = y.hasAttribute('checked');
    }
    yamaCocuk(e, y);
  }
  while (a.childNodes.length > n) a.removeChild(a.lastChild);
}
const YAMA = { sayi: 0 };
// Kaydırma hata ayıklama kaydı (Ayarlar > Kaydırma hata ayıklama)
const KD = { neden: '-', yamaZaman: 0, yamaNeden: '-', yazdiZaman: 0, yazdiNeden: '', onceki: 0, atlama: null, duzeltme: 0 };
const kdSimdi = () => performance.now();
// iOS Safari overflow-anchor desteklemez: yükseklik değişince görünen kartı elle sabitle
const kayiyor = () => kdSimdi() - (UI.sonKaydirma || -1e9) < 400;   // momentum bitene kadar scrollTop'a dokunulmaz
function kaydirCapa(ekran) {
  const kok = ekran.firstElementChild;
  if (!kok || ekran.scrollTop <= 0) return null;
  const ust = ekran.getBoundingClientRect().top, ch = kok.children;
  for (let i = 0; i < ch.length; i++) {
    const r = ch[i].getBoundingClientRect();
    if (r.bottom > ust + 1) return { i, k: (ch[i].textContent || '').slice(0, 16), y: r.top - ust };
  }
  return null;
}
function kaydirDuzelt(ekran, c) {
  KD.duzeltme = 0;
  if (!c || UI.kaydirIste !== undefined) return;
  const kok = ekran.firstElementChild;
  if (!kok) return;
  const anahtar = x => (x.textContent || '').slice(0, 16);
  let el = kok.children[c.i];
  if (!el || anahtar(el) !== c.k) el = Array.prototype.find.call(kok.children, x => anahtar(x) === c.k);
  if (!el) return;
  const d = el.getBoundingClientRect().top - ekran.getBoundingClientRect().top - c.y;
  let kalan = d;
  const duzelt = !kayiyor() && ekran.scrollHeight - ekran.clientHeight - ekran.scrollTop >= 300;   // sayfa sonuna yakınsa düzeltme yok
  if (duzelt && Math.abs(d) >= 1) { KD.duzeltme = Math.round(d); KD.yazdiZaman = kdSimdi(); KD.yazdiNeden = 'yükseklik düzeltmesi ' + KD.duzeltme + 'px'; ekran.scrollTop += d; kalan = 0; }
  if (Math.abs(kalan) > 50) KD.gorunur = { d: Math.round(kalan), t: kdSimdi(), sekme: UI.sekme, neden: KD.neden };   // gördüğün kart ekranda yer değiştirdi
}
function htmlYaz(el, html) {
  const anahtar = el.id;
  if (son[anahtar] === html) return;
  son[anahtar] = html;
  YAMA.sayi++;
  const ekranMi = anahtar === 'ekran';
  const capa = ekranMi ? kaydirCapa(el) : null;
  const t = document.createElement('template');
  t.innerHTML = html;
  yamaCocuk(el, t.content);
  if (ekranMi) { KD.yamaZaman = kdSimdi(); KD.yamaNeden = KD.neden; kaydirDuzelt(el, capa); }
}
// Oyuncu ekrana dokunuyor / kaydırıyor mu? Son dokunuştan 2 sn sonrasına kadar ekran içeriği yeniden çizilmez
const DOKUNMA_BEKLEME = 2000;
function kdYaz() {
  const el = $('kaydebug');
  if (!el) return;
  if (!(S && S.ayarlar && S.ayarlar.kayDebug)) { if (el.className !== 'gizli') el.className = 'gizli'; return; }
  const e = $('ekran'), simdi = kdSimdi(), a = KD.atlama, g = KD.gorunur, kirmizi = g && simdi - g.t < 8000;
  const yama = Math.round(simdi - KD.yamaZaman);
  const metin = 'v' + OYUN_SURUM.no + ' · ' + UI.sekme + ' · top ' + Math.round(e.scrollTop) + '/' + Math.max(0, Math.round(e.scrollHeight - e.clientHeight)) +
    '\nson güncelleme: ' + KD.yamaNeden + ' · ' + (yama > 99999 ? '-' : yama + ' ms önce') + (KD.duzeltme ? ' · düzeltme ' + KD.duzeltme + 'px' : '') +
    (g ? '\nGÖRÜNÜR KAYMA: ' + g.d + 'px · ' + g.sekme + ' · ' + g.neden : '\ngörünür kayma: yok') +
    (a ? '\nscrollTop değişimi: ' + a.a + '→' + a.b + ' (' + a.d + ') · ' + a.neden : '');
  const sinif = kirmizi ? 'kirmizi' : '';
  if (el.className !== sinif) el.className = sinif;
  if (el.textContent !== metin) el.textContent = metin;
}
const dokunuyor = () => performance.now() - (UI.sonDokunma || -1e9) < DOKUNMA_BEKLEME;
const kaydirAnahtar = () => UI.sekme + '/' + (UI.sekme === 'personel' ? UI.personelSekme || '' : UI.sekme === 'atolye' ? UI.atolyeSekme || '' : '');
function kaydirGec(eski) {            // sekme değişince eski konumu sakla, yenisinin son konumunu geri ver
  UI.kay = UI.kay || {};
  UI.kay[eski] = $('ekran').scrollTop;
  UI.kaydirIste = UI.kay[kaydirAnahtar()] || 0;
}

// Zildeki sayı: sadece okunmamış uyarı ve kritikler
const okunmamis = () => S.bildirimler.filter(b => !b.okundu && b.sev >= 1).length;
const okunmamisKritik = () => S.bildirimler.some(b => !b.okundu && b.sev === 2);

// Kritik (ya da ayardan açıldıysa uyarı) bildirim: ekranın ortasında sırayla gösterilecek
function kritikEkle(b, git, sev) {
  if (UI.kritik.some(k => k.metin === b.metin)) return;
  UI.kritik.push({ id: b.id, metin: b.metin, sev, git, sube: b.sube });
  ses('kritik');
  if (UI.kritik.length > 6) UI.kritik.shift();       // kutuda zaten duruyor
}
function okunduYap(id) { const b = S.bildirimler.find(x => x.id === id); if (b) b.okundu = true; }

const yildizSayisi = () => (S.itibar / 20);

// ---------------------------------------------------------------------
// Çizim: üst bar
// ---------------------------------------------------------------------
function ustCiz() {
  const net = S.bugun.gelir - S.bugun.gider;
  const en = Math.round(S.patron.enerji);
  const hizBtn = [0, 1, 2, 3].map(h =>
    '<button data-act="hiz" data-h="' + h + '" class="' + (S.hiz === h ? 'secili' : '') + '" aria-label="' + (h ? h + 'x' : 'Durdur') + '">' + (h === 0 ? ik('duraklat') : h + 'x') + '</button>').join('');
  const kalan = maasaKalan();
  const atOz = typeof atTakipOzet === 'function' ? atTakipOzet() : '';
  const kisa = !!((atOz && S.mesai.acik) || ((atOz || S.mesai.acik) && S.cekler.length >= 100));   // rozetler birlikte sığmazsa kısa biçim (satır hep tek satır, sabit yükseklik; taşarsa yatay kayar)
  return '' +
    '<div class="ust-satir">' +
      '<div class="rozet-patron">UA' + (testAcik() && S.test ? '<span class="test-et" data-act="testhile">TEST</span>' : '') + '</div>' +
      '<div class="ust-ad"><b class="ust-baslik">' + firmaUstHtml() + sehirYazi() + '</b><span>Gün ' + S.gun + ' · ' + HAFTA_KISA[haftaGunu()] + ' · ' + ayAdi() + ' · ' + saatYaz(S.saat) + (hsFazlaMi() ? ' · hafta sonu mesaisi' : fazlaMesaiMi() ? ' · fazla mesai' : mesaiMi() ? '' : haftaSonuMu() && !(geceSaatiMi() && geceAcikMi() && insanGeceVar()) ? ' · tatil' : geceSaatiMi() && geceAcikMi() ? ' · gece vardiyası' : ' · mesai dışı') + '</span></div>' +
      '<div class="ust-para"><b class="' + (S.para < 0 ? 'eksi' : '') + '">' + tlKisa(S.para) + '</b><span class="' + (net >= 0 ? 'art' : 'eks') + '">' + (net >= 0 ? '+' : '') + tlKisa(net) + ' bugün</span></div>' +
      '<button class="zil" data-act="zil" aria-label="Bildirimler">' + ik('zil') + (okunmamis() ? '<span class="say' + (okunmamisKritik() ? ' kritik' : '') + '">' + okunmamis() + '</span>' : '') + '</button>' +
    '</div>' +
    '<div class="ust-satir ust-satir2">' +
      '<div class="enerji"><div class="enerji-et"><span style="display:flex;gap:4px;align-items:center">' + ik('simsek') + 'Patron enerjisi</span><span>%' + en + '</span></div><div class="cubuk ' + (en < 20 ? 'dusuk' : '') + '"><i style="width:' + en + '%"></i></div></div>' +
      '<div class="hizlar">' + hizBtn + '</div>' +
    '</div>' +
    '<div class="rozetler">' +
      '<span class="rz yildiz">' + ik('yildiz') + yildizSayisi().toFixed(1) + (kisa ? '' : ' itibar') + '</span>' +
      '<span class="rz">' + ik('cek') + S.cekler.length + (kisa ? '' : ' çek') + '</span>' +
      '<span class="rz ' + (kalan <= 3 ? 'uyar' : '') + '" data-act="takvimac">' + ik('takvim') + (kisa ? '' : 'Maaşa ') + kalan + ' gün</span>' +
      (S.mesai.acik ? '<span class="rz uyar">' + ik('ay') + (kisa ? '' : 'Mesai ') + saatYaz(MESAI_BITIS) + '</span>' : '') +
      (atOz ? '<span class="rz" data-act="atgit" aria-label="' + atOz + '">' + (kisa ? ik('fabrika') + atTakipOzet(true) : atOz) + '</span>' : '') +
    '</div>';
}

// ---------------------------------------------------------------------
// Çizim: atölye zemini
// ---------------------------------------------------------------------
function operatorRozeti(m) {
  const p = personelBul(m.operatorId);
  if (robotModu(m)) return '<div class="mk-op" style="background:#F26B1D;color:#1b1511;font-weight:800;font-size:13px" title="Robot hücresi">R</div>';
  if (!p) return '<div class="mk-op yok">?</div>';
  const du = makineDurum(m);
  return '<div class="mk-op' + (!operatorHazir(p) ? ' yok-hasta' : '') + '">' + ART.kisi('operator', du.k === 'calisiyor', 34, !operatorHazir(p)) + '</div>';
}

function makineKarti(m) {
  const du = makineDurum(m);
  const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  const yuzde = o ? Math.min(100, Math.round(o.iyi / o.adet * 100)) : 0;
  const p = aktifOperator(m);
  // uyarı etiketi (en önemli olan)
  let et = '';
  if (m.arizaTur === 'uc') et = '<span class="mk-et">UÇ KIRIK</span>';
  else if (m.arizaTur === 'ariza') et = '<span class="mk-et">ARIZA</span>';
  else if (!p && !robotModu(m) && du.k === 'operatoryok') et = '<span class="mk-et">OPERATÖR YOK</span>';
  else if (m.ucOmru < 25) et = '<span class="mk-et">UÇ %' + Math.round(m.ucOmru) + '</span>';
  else if (bakimKalan(m) < 0) et = '<span class="mk-et sari">BAKIM GEÇTİ</span>';
  const patronBurada = m.durSaat > 0 && !m.arizaTur;
  const kl = kirlilik();
  const birikinti = kl > 0.03 ? '<div class="talas-yer" data-act="talasmodal" style="--s:' + Math.round(46 + kl * 56) + 'px" aria-label="Yerde talaş">' + ART.yerTalas(kl) + '</div>' : '';
  return '<div class="mk ' + (UI.secili === m.id ? 'secili' : '') + '" data-act="sec" data-id="' + m.id + '">' +
    operatorRozeti(m) + '<i class="andon ' + andonSinif(m, du) + '" title="' + ANDON_AD[andonSinif(m, du)] + '"></i>' + et + ART.makine({ id: m.id, gorsel: makineDef(m).gorsel, k: du.k, etiket: makineDef(m).eksen === '3+2' ? '3+2' : '5X', robot: !!m.robot, karanlik: isiksizAktif(m) }) +
    '<div class="mk-ad">' + m.ad + '</div>' +
    '<div class="mk-durum ' + du.sinif + (du.k === 'program' ? ' prog' : '') + '"' + (du.sebepUzun ? ' title="' + du.sebepUzun + '"' : '') + (du.ad === 'Boş, iş al' ? ' data-act="isal" data-id="' + m.id + '"' : '') + '>' + (du.k === 'program' ? (programBilgi(o) || du.ad) : (du.sebep || du.ad)) + '</div>' +
    '<div class="mk-yuzde"><span>%' + yuzde + '</span><div class="cubuk"><i style="width:' + yuzde + '%"></i></div></div>' +
    (patronBurada ? '<div class="patron-fig kucuk">' + ART.kisi('patron', true, 30) + '</div>' : '') + birikinti +
    '</div>';
}

// Liste görünümü: makineler bölüm bölüm gruplanır (20 makineyi telefonda rahat yönetmek için)
function makineSatiri(m) {
  const du = makineDurum(m), o = m.siparisId ? aktifSiparis(m.siparisId) : null, p = aktifOperator(m);
  const yuzde = o ? Math.min(100, Math.round(o.iyi / o.adet * 100)) : 0;
  const nokta = 'a-' + andonSinif(m, du);
  return '<div class="lr ' + (UI.secili === m.id ? 'secili' : '') + '" data-act="sec" data-id="' + m.id + '"><i class="ld ' + nokta + '"></i>' +
    '<div class="lr-ad"><b>' + m.ad + '</b><small>' + (du.sebepUzun || du.ad) + ' · ' + (robotModu(m) ? 'robot hücresi' : p ? p.ad : o ? 'operatör yok' : '—') + (o ? ' · ' + o.parca : '') + '</small></div>' +
    '<div class="lr-yuzde"><span>' + (o ? '%' + yuzde : '—') + '</span><div class="cubuk"><i style="width:' + yuzde + '%"></i></div></div></div>';
}
function atolyeListe() {
  const hassas = id => makineDef(id).bolum === 'hassas';
  const gruplar = [];
  SANAYI_BOLUM_BASLIK.forEach(([bas, ad], gi) => {
    const son = gi + 1 < SANAYI_BOLUM_BASLIK.length ? SANAYI_BOLUM_BASLIK[gi + 1][0] : 1e9;
    if (bas >= S.yerler.length) return;
    const yerler = S.yerler.slice(bas, son), g = { ad, satir: [], calisan: 0, toplam: 0 };
    for (const y of yerler) {
      if (yerIkinci(y)) continue;
      if (y.makineId) { const m = makineBul(y.makineId); if (hassas(m)) continue; g.toplam++; if (makineDurum(m).k === 'calisiyor') g.calisan++; g.satir.push(makineSatiri(m)); }
      else if (y.gelen) { if (MAKINELER[y.gelen.tip].bolum === 'hassas') continue; const k = y.gelen.gun - S.gun; g.satir.push('<div class="lr gelen"><i class="ld bekle"></i><div class="lr-ad"><b>' + MAKINELER[y.gelen.tip].ad + '</b><small>' + (k > 0 ? 'Teslimata ' + k + ' gün' : 'Bugün gelecek') + '</small></div></div>'); }
      else g.satir.push('<div class="lr bos" data-act="bosyer"><i class="ld"></i><div class="lr-ad"><b>Boş yer</b><small>Mağaza\'dan makine al</small></div></div>');
    }
    gruplar.push(g);
  });
  const hs = { ad: TESIS_BOLUMLERI.hassas.ad, satir: [], calisan: 0, toplam: 0 };
  for (const y of S.yerler) {
    if (yerIkinci(y)) continue;
    if (y.makineId) { const m = makineBul(y.makineId); if (!hassas(m)) continue; hs.toplam++; if (makineDurum(m).k === 'calisiyor') hs.calisan++; hs.satir.push(makineSatiri(m)); }
    else if (y.gelen && MAKINELER[y.gelen.tip].bolum === 'hassas') hs.satir.push('<div class="lr gelen"><i class="ld bekle"></i><div class="lr-ad"><b>' + MAKINELER[y.gelen.tip].ad + '</b><small>Teslimata ' + Math.max(0, y.gelen.gun - S.gun) + ' gün</small></div></div>');
  }
  if (bolumVar('hassas') || hs.satir.length) gruplar.push(hs);
  return '<div class="liste span6">' + gruplar.map(g => '<div class="lg"><div class="lg-baslik"><b>' + g.ad + '</b><span>' + g.calisan + '/' + g.toplam + ' çalışıyor</span></div>' + g.satir.join('') + '</div>').join('') + '</div>';
}

function yerKarti(y) {
  if (y.makineId) return makineKarti(makineBul(y.makineId));
  if (y.gelen) {
    const kalan = y.gelen.gun - S.gun;
    return '<div class="bos-yer gelen">' + ik('sepet') + MAKINELER[y.gelen.tip].ad + '<small>' + (kalan > 0 ? 'Teslimata ' + kalan + ' gün' : 'Bugün gelecek') + '</small></div>';
  }
  return '<div class="bos-yer" data-act="bosyer">' + ik('artı') + '+ Boş yer<small>Mağaza\'dan makine al</small></div>';
}

const kovaYuzde = () => Math.round(S.kova / kovaKapasite() * 100);

// Bölüm seçici: Talaşlı İmalat / Dökümhane (dökümhane kurulduysa)
function bolumSekmeleri(sek) {
  const D = S.dokum;
  const cncSorun = S.makineler.some(m => m.arizaTur), dkSorun = !dokumHazir().ok;
  const dugme = (id, ad, ozet, sorun, sinif) => '<button data-act="atolyesekme" data-s="' + id + '" class="bs ' + sinif + (sek === id ? ' secili' : '') + '"><b>' + ad + '</b><small>' + ozet + '</small>' + (sorun ? '<i class="kirmizi-nokta" aria-label="Sorun var"></i>' : '') + '</button>';
  return '<div class="bolum-sekme">' + dugme('atolye', 'Talaşlı İmalat', S.siparisler.aktif.length + ' aktif iş · ' + S.makineler.length + ' makine', cncSorun, 'bolum-cnc') +
    dugme('dokum', 'Dökümhane', D.isler.length + ' aktif iş · ' + (dkSorun ? 'eksik var' : 'hazır'), dkSorun, 'bolum-dokum') + '</div>';
}

function atolyeCiz() {
  const ip = tamirKararKarti() + ((S.sanayi ? ipucuKart('sanayi') : '') || ipucuKart('robot') || ipucuKart('torna'));
  if (!S.dokum) return atolyeBant() + ip + atolyeIc();
  const sek = UI.atolyeSekme === 'dokum' ? 'dokum' : 'atolye';
  return bolumSekmeleri(sek) + (sek === 'dokum' ? ipucuKart('dokum') + dokumBolumu() : atolyeBant() + ip + atolyeIc());
}

function atolyeIc() {
  const camMesgul = !!S.patron.gorev;
  const yeniIp = DEFTER_IPUCLARI.filter(i => i.kosul(S) && !S.defter.gorulen[i.id]).length +
    Math.max(0, S.defter.notSayisi - (S.defter.gorulenNot || 0));
  const g = S.patron.gorev;
  const kl = Math.min(100, kovaYuzde());
  const stajyerler = S.stajyerler.filter(st => !st.mezun).map(st => '<div class="ekip-uye">' + ART.kisi('stajyer', stajIsbasi(st) && st.gorev !== 'cam', 34, stajOkulda(st)) + '<small>' + st.ad + (stajOkulda(st) ? ' · okulda' : '') + '</small></div>').join('');
  const hamzaFig = hamzaKadroda() && (S.stajyerler.length || !subedeMi()) ? '<div class="ekip-uye hamza-gez">' + ART.hamza(34) + '<small>Hamza Usta</small></div>' : '';
  const liste = !!(S.sanayi && UI.atolyeGorunum === 'liste');
  const gorunumSecici = S.sanayi ? '<div class="span6"><div class="segment"><button data-act="gorunum" data-g="harita" class="' + (liste ? '' : 'secili') + '">Harita</button><button data-act="gorunum" data-g="liste" class="' + (liste ? 'secili' : '') + '">Liste (bölümler)</button></div></div>' : '';
  const altyapiSatiri = S.sanayi ? '<div class="obje span6 altyapi-satir"><b>' + (tasiniyor() ? 'Taşınma sürüyor: ' + (S.sanayi.tasinmaBitis - S.gun) + ' gün daha' : (osbAktif() ? 'OSB fabrikası' : 'Sanayi Sitesi')) + '</b><span>Elektrik ' + kwKullanim() + '/' + kwKapasite() + ' kW (%' + kwYuzde() + ')' + (S.sanayi.kesinti ? ' · KESİNTİ' : '') + ' · Kompresör: ' + (S.sanayi.kompresor ? 'var' : 'yok') + ' · Tavan vinci: ' + (S.sanayi.vinc ? 'var' : 'yok') + '</span></div>' : '';
  return '<div class="zemin' + (S.sanayi ? ' sanayi' : '') + (geceSaatiMi() ? ' gece' : '') + '"><i class="gece-ort"></i>' +
    '<div class="duvar span6">' + (S.sanayi ? ART.sanayiDuvar(ayAdi(), S.gun, S.saat % 24) : ART.duvar(ayAdi(), S.gun, S.saat % 24)) + '</div>' + altyapiSatiri +
    '<div class="obje span2">' + ART.kapi() + '<b>Kapı</b></div>' +
    '<div class="obje span2">' + ART.raf() + '<b>Malzeme rafı</b></div>' +
    '<div class="obje cam span2" data-act="defter">' + (yeniIp ? '<span class="nokta">!</span>' : '') + ART.camMasasi(camMesgul) + '<b>CAM masası</b>' +
      (camMesgul ? '<span>' + Math.ceil(g.saat) + ' sa</span>' : '<span>Babanın defteri</span>') + '</div>' +
    operatorEksikSatiri() + gorunumSecici + robotAtolyeSatiri() + (osbAktif() ? osbAtolyeGovde(liste) : liste ? atolyeListe() : S.yerler.filter(y => !yerIkinci(y)).map(yerKarti).join('')) +
    '<div class="obje kova span3 ' + (kl >= 90 ? 'dolu' : '') + '" data-act="talasmodal">' + (S.yer >= 1 ? '<span class="nokta">!</span>' : '') + ART.kova(kl, kl >= 100 || S.yer >= 1) + '<b>Talaş kovası %' + kl + '</b><div class="kova-dolu"><i style="width:' + kl + '%"></i></div><span>Zemin: ' + kirlilikAd() + ' · dokun</span></div>' +
    '<div class="obje span3 kisi-obje">' + ART.kisi('patron', !camMesgul && !patronTemizlikte() ? false : true, 40) + '<b>Patron</b><span>' + (camMesgul ? 'CAM masasında' : patronTemizlikte() ? 'Temizlik yapıyor' : 'Atölyede') + '</span></div>' +
    (S.sorumlu ? '<div class="obje span3 kisi-obje">' + ART.kisi('sorumlu', !S.sorumlu.gorev, 40) + '<b>Sorumlu ' + S.sorumlu.ad + '</b><span>' + (S.sorumlu.gorev ? gorevAdi(S.sorumlu) + ' (' + progYaz(S.sorumlu.gorev.saat) + ')' : 'Atölyeyi yönetiyor') + '</span></div>' : '') +
    camcilar().map(c => '<div class="obje span3 kisi-obje">' + ART.kisi('camci', !!c.gorev, 40) + '<b>CAM: ' + c.ad + '</b><span>' + (c.gorev ? 'Program yazıyor (' + progYaz(c.gorev.saat) + ')' : (camVardiya(c) === 'gece' ? 'Gece · boşta' : 'Boşta')) + '</span></div>').join('') +
    ((stajyerler || hamzaFig) ? '<div class="obje span6 ekip">' + hamzaFig + stajyerler + '</div>' : '') +
    denetciObje() +
    muzeKosesiKarti() + dagilimKarti() +
    '<div class="kose span6">' + ART.kose() + '</div>' +
    '</div>';
}

// ---------------------------------------------------------------------
// Çizim: alt panel
// ---------------------------------------------------------------------
function sheetCiz() {
  const m = UI.secili ? makineBul(UI.secili) : null;
  if (!m) return '';
  const d = makineDef(m), du = makineDurum(m);
  const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  const p = personelBul(m.operatorId), pg = personelBul(m.geceOperatorId);
  const kal = bakimKalan(m);
  const ucAcil = m.ucOmru < 25 || m.arizaTur === 'uc';
  const hata = Math.round(hataOrani(m, p) * 100);
  const maxYuk = m.yukselt >= d.maxYukselt;
  return '<div class="sheet-tutamak"></div>' +
    '<div class="sheet-bas"><div class="ad"><h3>' + m.ad + '</h3><div class="dm ' + du.sinif + '">' + du.ad + ' · ' + d.eksen + ' eksen · ' + m.yil + ' · hata ~%' + hata + '</div></div>' +
    '<button class="kapat" data-act="sheetkapat" aria-label="Kapat">' + ik('kapat') + '</button></div>' +
    '<div class="bilgi4">' +
      '<div class="bilgi"><small>Parça</small><b>' + (o ? o.iyi + '/' + o.adet : '—') + '</b></div>' +
      '<div class="bilgi ' + (ucAcil ? 'kotu' : '') + '"><small>Uç ömrü</small><b>%' + Math.round(m.ucOmru) + '</b></div>' +
      '<div class="bilgi ' + (kal < 0 ? 'kotu' : '') + '"><small>Bakıma kalan</small><b>' + (kal < 0 ? 'Geçti' : kal + ' gün') + '</b></div>' +
      '<div class="bilgi"><small>Hassasiyet</small><b>±' + hassasiyet(m).toFixed(3) + '</b></div>' +
    '</div>' +
    '<div class="islem6">' +
      '<button class="islem ' + (ucAcil ? 'turuncu' : '') + '" data-act="ucmodal">' + ik('anahtar') + 'Uç değiştir<small>' + (S.stok.ucuz + S.stok.pahali) + ' uç stokta</small></button>' +
      '<button class="islem ' + (kal < 0 || m.arizaTur === 'ariza' ? 'turuncu' : '') + '" data-act="bakim">' + ik('anahtar') + (m.arizaTur === 'ariza' ? 'Arızayı gider' : 'Bakım yap') + '<small>' + tl(m.arizaTur === 'ariza' ? arizaUcret(m) : d.bakimUcret) + '</small></button>' +
      '<button class="islem" data-act="opmodal">' + ik('kisi') + 'Operatör ata<small>' + (p ? p.ad : 'Yok') + (pg ? ' · Gece: ' + pg.ad : '') + '</small></button>' +
      '<button class="islem" data-act="progmodal">' + ik('program') + 'Program yükle<small>' + (o ? (o.programli ? 'Yüklü' : 'Yazılıyor') : 'Boş') + '</small></button>' +
      '<button class="islem" data-act="durdur">' + ik(m.durdu ? 'oynat' : 'guc') + (m.durdu ? 'Başlat' : 'Durdur') + '<small>' + (m.durdu ? 'Durduruldu' : 'Çalışır') + '</small></button>' +
      '<button class="islem ' + (maxYuk ? 'pasif' : '') + '" data-act="yukselt">' + ik('yukari') + 'Yükselt<small>' + (maxYuk ? 'Azami seviye' : tl(yukseltUcreti(m))) + '</small></button>' +
    '</div>' + (canliDestek(m) ? '<div class="butonlar" style="margin-top:8px"><button class="btn" data-act="canli">Canlı görünüm</button></div>' : '') + robotSheetBlok(m) + makineSatBlok(m);
}

// ---------------------------------------------------------------------
// Çizim: sayfalar
// ---------------------------------------------------------------------
function odemeYaz(vade) { return vade === 0 ? 'Peşin' : vade + ' gün çek'; }

function projeTeklifKarti() {
  const t = S.projeTeklif;
  if (!t) return '';
  return '<div class="kart proje-kart"><div class="kart-ust"><div><h3>Büyük proje teklifi</h3><div class="alt">' + t.musteri + ' · ' + t.adet + ' adet ' + t.parca + '</div></div><div class="fiyat">' + tl(t.fiyat) + '</div></div>' +
    '<div class="etiketler"><span class="et sari">' + t.sure + ' gün</span>' + (t.kopru ? '<span class="et sari">Köprülü gerekir</span>' : '') + '<span class="et uyari">' + Math.max(0, t.bitis - S.gun) + ' gün içinde karar ver</span></div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="projeincele">Teklifi incele</button></div></div>';
}

function projeKarti() {
  const P = S.proje;
  if (!P) return '';
  const kalan = P.sonGun - S.gun, yuzde = Math.round(P.biten / P.adet * 100);
  const sonraki = PROJE_ARA_ODEME.findIndex((x, i) => !P.araOdendi[i]);
  const fb = projeFasonBilgi();
  const mus = duzenliMusteriler().slice(0, 4).map(c => '<div class="satir"><span>' + c.ad + '</span><b class="' + (c.memnun < MUSTERI_UYARI_ESIK ? 'kotu' : '') + '">' + (c.memnun < MUSTERI_UYARI_ESIK ? 'Küsme riski · ' : '') + '%' + Math.round(c.memnun) + '</b></div>').join('');
  const kayip = Object.keys(S.musteriler).filter(ad => S.musteriler[ad].kayip);
  return '<div class="kart proje-kart"><div class="kart-ust"><div><h3>Büyük proje · ' + P.musteri + '</h3><div class="alt">' + P.parca + ' · ' + P.biten + '/' + P.adet + ' adet</div></div><div class="fiyat">' + tl(P.fiyat) + '</div></div>' +
    '<div class="cubuk iyi"><i style="width:' + yuzde + '%"></i></div>' +
    '<div class="etiketler"><span class="et ' + (kalan < 0 ? 'uyari' : kalan <= 10 ? 'sari' : '') + '">' + (kalan < 0 ? Math.abs(kalan) + ' gün gecikti' : kalan + ' gün kaldı') + '</span>' +
    '<span class="et">Aşama: ' + projeAsama(P) + '</span>' + (S.kalipSor ? '<span class="et ' + (projeGecikmeTahmin() > 0 ? 'uyari' : 'iyi') + '">' + (projeGecikmeTahmin() > 0 ? '~' + projeGecikmeTahmin() + ' gün gecikme tahmini' : 'Tahmin: zamanında') + '</span>' : '') +
    '<span class="et iyi">Alınan ' + tl(P.alinan) + '</span>' +
    (sonraki >= 0 ? '<span class="et">Sıradaki ara ödeme: %' + Math.round(PROJE_ARA_ODEME[sonraki].esik * 100) + ' teslimde</span>' : '<span class="et">Kalan ödeme teslimde</span>') +
    (P.ceza ? '<span class="et uyari">Ceza ' + tl(Math.round(P.ceza)) + '</span>' : '') +
    (P.fason.length ? '<span class="et">Fasonda ' + P.fason.reduce((t, f) => t + f.adet, 0) + ' adet</span>' : '') + '</div>' +
    (mus ? '<div class="alt" style="margin-top:6px">Düzenli müşteriler (proje sürerken iş alamıyorlar):</div>' + mus : '') +
    (kayip.length ? '<div class="alt">Kaybedilen: ' + kayip.join(', ') + '</div>' : '') +
    '<div class="butonlar"><button class="btn ' + (fb ? '' : 'pasif') + '" data-act="projefason">' + (fb ? 'Fason ver · ' + tl(fb.ucret) + ' · ' + fb.gun + ' gün' : 'Fason (boşta parti yok)') + '</button></div>' +
    '<div class="alt">Yardım: Mağaza\'dan yeni makine, Ofis\'ten akşam mesaisi, ya da fason.</div></div>';
}

const bolumEt = (b, ad) => '<span class="et bolum-et ' + b + '">' + ad + '</span>';

function cncTeklifKarti(o, bosUygun) {
  return '<div class="kart bolum-cnc ' + (sertifikaKilitli(o) ? 'kilitli' : '') + (bosUygun ? ' bos-uygun' : '') + '">' +
    '<div class="kart-ust"><div><h3>' + o.musteri + '</h3><div class="alt">' + o.parca + ' · ' + o.adet + ' adet</div></div><div class="fiyat">' + fiyatYaz(o) + '</div></div>' +
    '<div class="etiketler">' + (bosUygun ? '<span class="et iyi">Boş makineye uygun</span>' : '') + (progArsivVar(o) ? '<span class="et iyi">Program hazır</span>' : '') + ofisEtiketleri(o) + seriEtiket(o) + seriFiksturEtiket(o) + (S.dokum ? bolumEt('cnc', 'İşleme') : '') + (sertifikaKilitli(o) ? (o.sav && savLisansAktif() && !savTesisBelge() ? '<span class="et kotu">KİLİTLİ · Bu tesiste güvenlik belgesi yok</span>' : '<span class="et uyari">KİLİTLİ · belge gerekli (itibar ' + (SERTIFIKA_ITIBAR / 20).toFixed(1) + '★)</span>') : '') + (o.acil ? '<span class="et uyari">ACİL · +%25 fiyat</span>' : '') + (o.eksenGerek ? '<span class="et sari">' + (o.eksenGerek === 2 ? '5 eksen' : '3+2 eksen') + ' iş</span>' : '') + (!o.torna && !o.kopru && (o.eksenGerek || 0) < 2 && turSecim(o) === 'eks5' ? '<span class="et sari" title="3 eksen kuyruğu dolu: iş boş 5 eksen tezgâhta, biraz daha yüksek maliyetle işlenir">5 eksende işlenecek</span>' : '') + (o.kopru ? '<span class="et sari">Köprülü gerekir</span>' : '') + (o.torna ? '<span class="et sari">' + (o.torna >= 2 ? 'Döner takımlı torna gerekir' : 'Torna gerekir') + '</span>' : '') + '<span class="et">' + MATERYALLER[o.malzeme].ad + '</span>' +
    '<span class="et ' + (o.vade === 0 ? 'iyi' : 'sari') + '">' + odemeYaz(o.vade) + '</span>' +
    '<span class="et">Teslim: ' + o.sure + ' gün</span>' + (o.pazarlik ? '<span class="et uyari">Pazarlık yapıldı</span>' : '') + (S.sorumlu ? '<span class="et">Tahmini kâr %' + Math.round(teklifKar(o)) + '</span>' : '') + '</div>' +
    (!sertifikaKilitli(o) && !kapOk(o) ? '<div class="alt kotu">' + KAP_UYARI + '. Yine de kabul edebilirsin.</div>' : '') + (o.sav ? savunmaUygunSatir(o) : '') +
    (kopruEngel(o) || tornaEngel(o) ? '<div class="alt kotu">' + (kopruEngel(o) || tornaEngel(o)) + '</div>' : '') +
    (kdYumUyari(o) ? '<div class="alt kotu">' + kdYumUyari(o) + ' (fiyat %5 düşük, kaçak riski artar). Ofis > Kalite.</div>' : '') +
    '<div class="butonlar"><button class="btn ' + (sertifikaKilitli(o) || kopruEngel(o) || tornaEngel(o) ? 'pasif' : 'birincil') + '" data-act="kabul" data-id="' + o.id + '">' + (sertifikaKilitli(o) ? 'Kilitli' : kopruEngel(o) ? (o.kopru && !kopruVar() ? 'Köprülü tezgâh yok' : 'Kalite cihazı yok') : tornaEngel(o) ? (o.torna >= 2 ? 'Döner takımlı torna yok' : 'Torna yok') : 'Kabul et') + '</button>' +
    '<button class="btn ' + (o.pazarlik || sertifikaKilitli(o) ? 'pasif' : '') + '" data-act="pazarlik" data-id="' + o.id + '">Pazarlık yap</button></div></div>';
}

// Biten/iptal edilen iş kartı hemen silinmez: gün sonuna kadar soluk "Tamamlandı" kartı olarak yerinde kalır (liste kayıp atlamasın)
function aktifKartlari(ac, anahtar) {
  if (UI.kartAnahtar !== anahtar) { UI.kartAnahtar = anahtar; UI.kartSira = []; }
  const L = UI.kartSira, tum = new Set(S.siparisler.aktif.map(o => o.id)), simdi = new Map(ac.map(o => [o.id, o]));
  for (let i = L.length - 1; i >= 0; i--) {
    const e = L[i];
    if (simdi.has(e.id)) { e.html = cncAktifKarti(simdi.get(e.id)); e.gitti = undefined; }
    else if (tum.has(e.id)) L.splice(i, 1);                                  // yalnızca filtre dışı kaldı
    else if (e.gitti === undefined) e.gitti = S.gun;                          // gerçekten bitti/iptal
    else if (e.gitti !== S.gun) L.splice(i, 1);                               // gün değişti: toplu temizlik
  }
  for (const o of ac) if (!L.some(e => e.id === o.id)) L.push({ id: o.id, html: cncAktifKarti(o) });
  if (!L.some(e => e.gitti !== undefined)) { L.length = 0; ac.forEach(o => L.push({ id: o.id, html: cncAktifKarti(o) })); }   // hayalet yoksa gerçek sıra
  return L.map(e => e.gitti === undefined ? e.html : '<div class="hayalet" data-et="Tamamlandı">' + e.html + '</div>').join('');
}

function cncAktifKarti(o) {
  const kalan = o.sonGun - S.gun, yuzde = Math.round(o.iyi / o.adet * 100);
  const m = o.makineId ? makineBul(o.makineId) : null;
  const durum = !o.makineId ? (o.kesDur ? 'Duraklatıldı: teslimi yakın 5 eksen işine yer açıldı; boşalan tezgâhta kaldığı yerden sürecek' : seriHazirBekler(o) ? 'Parti hazır (' + (o.iyi - o.seri.teslim) + ' adet), teslim gününü bekliyor' : o.onayBekler ? 'Sorumlu patronun onayını bekliyor: makineyi seç, "Program yükle"' : S.sorumlu ? 'Sorumlu boş makine arıyor' + (programBilgi(o) ? ' · ' + programBilgi(o) : '') : 'Program bekliyor: makineyi seç, "Program yükle"') : (o.bitti ? 'Bitti, teslim bekliyor' : !o.programli ? (programBilgi(o) || 'Program yazılıyor…') : 'Üretimde: ' + m.ad);
  return '<div class="kart bolum-cnc' + (UI.takvimVurgu === o.id ? ' vurgulu' : '') + '" id="is-' + o.id + '">' +
    '<div class="kart-ust"><div><h3>' + o.musteri + '</h3><div class="alt">' + o.parca + ' · ' + o.iyi + '/' + o.adet + ' adet</div></div><div class="fiyat">' + fiyatYaz(o) + '</div></div>' +
    (o.paket ? paketAsama(2) : '') +
    '<div class="cubuk iyi"><i style="width:' + yuzde + '%"></i></div>' +
    '<div class="etiketler">' + ofisEtiketleri(o) + seriEtiket(o) + (S.dokum ? (o.paket ? bolumEt('dokum', 'Paket') : bolumEt('cnc', 'İşleme')) : '') + (o.acil ? '<span class="et uyari">ACİL</span>' : '') + (o.eksenGerek ? '<span class="et sari">' + (o.eksenGerek === 2 ? '5 eksen' : '3+2 eksen') + '</span>' : '') + (o.kopru ? '<span class="et sari">Köprülü gerekir</span>' : '') + (o.torna ? '<span class="et sari">' + (o.torna >= 2 ? 'Döner takımlı torna' : 'Torna') + '</span>' : '') + '<span class="et ' + (kalan < 0 ? 'uyari' : kalan <= 1 ? 'sari' : '') + '">' + (kalan < 0 ? Math.abs(kalan) + ' gün gecikti' : kalan === 0 ? 'Teslim: bugün' : kalan + ' gün kaldı') + '</span>' +
    '<span class="et">' + odemeYaz(o.vade) + '</span>' + (m && !o.projeId && isUstMaliyetOran(m, o) ? '<span class="et sari" title="Üst makinede yapılıyor: saatlik maliyet daha yüksek">' + (makineTur(m) === 'eks5' ? '5 eksende işleniyor' : makineTur(m) === 'eks32' ? '3+2 tezgâhta işleniyor' : 'köprülüde işleniyor') + ' · +%' + Math.round(isUstMaliyetOran(m, o) * 100) + ' maliyet</span>' : '') + (o.hurda ? '<span class="et uyari">' + o.hurda + ' hurda</span>' : '') + (o.ceza ? '<span class="et uyari">Kalite cezası ' + tl(o.ceza) + '</span>' : '') + '</div>' +
    '<div class="alt">' + durum + '</div>' + seriAktifBlok(o) + ibKartEk(o) + '</div>';
}

function siparisSayfa() {
  const dk = S.dokum;
  const f = dk ? (UI.siparisFiltre || 'tumu') : 'tumu';
  const goster = k => f === 'tumu' || f === k;
  const kindDokum = x => x.tur === 'paket' ? 'paket' : 'dokum';
  const tc = goster('isleme') ? S.siparisler.teklif : [];
  const dt = dk ? dk.teklif.filter(t => goster(kindDokum(t))) : [];
  const acTum = S.siparisler.aktif.filter(o => goster(o.paket ? 'paket' : 'isleme')), hazir = acTum.filter(seriHazirBekler), ac = acTum.filter(o => !seriHazirBekler(o));
  const di = dk ? dk.isler.filter(x => goster(kindDokum(x))) : [];
  const nTeklif = tc.length + dt.length, nAktif = ac.length + di.length;
  let ic = '';
  if (UI.siparisSekme === 'teklif') {
    const bosM = S.makineler.filter(m => S.gun >= m.kurulumGunu && !m.atRezerve && makineDurum(m).ad === 'Boş, iş al' && (!UI.bosMakine || m.id === UI.bosMakine));
    const uygun = o => !sertifikaKilitli(o) && bosM.some(m => makineUygunIs(m, o));
    const tcS = tc.map((o, i) => ({ o, u: uygun(o), i })).sort((a, b) => (b.u - a.u) || (a.i - b.i));   // boş makineye uyan teklifler öne
    const bosBilgi = bosM.length ? '<div class="alt">' + (UI.bosMakine && bosM.length === 1 ? bosM[0].ad + ' boş' : bosM.length + ' makine boş') + ': uygun teklifler en üstte.</div>' : '';
    const kartlar = bosBilgi + (goster('isleme') ? projeTeklifKarti() : '') + tcS.map(x => cncTeklifKarti(x.o, x.u)).join('') + dt.map(dokumTeklifKarti).join('');
    ic = kartlar || (S.projeTeklif && goster('isleme') ? '' : '<div class="bos-mesaj">Bu başlıkta şu an teklif yok. Yarın yenileri gelir.</div>');
  } else {
    const kartlar = (goster('isleme') ? projeKarti() : '') + aktifKartlari(ac, (typeof SUBE_CUR !== 'undefined' ? SUBE_CUR : '') + '|' + f) + di.map((x, i) => dokumIsKarti(x, i)).join('') +
      (hazir.length ? '<div class="alt-baslik">Teslime hazır (' + hazir.length + ')</div><div class="alt">Üretimi bitmiş partiler; teslim günü gelince teslim edilir. Makineye iş sayılmaz.</div>' + hazir.map(cncAktifKarti).join('') : '');
    ic = kartlar || (S.proje && goster('isleme') ? '' : '<div class="bos-mesaj">Bu başlıkta aktif iş yok. Teklifler sekmesinden sipariş kabul et.</div>');
  }
  const filtre = dk ? '<div class="segment sfiltre">' + [['tumu', 'Tümü'], ['isleme', 'İşleme'], ['dokum', 'Döküm'], ['paket', 'Paket']].map(([k, a]) => '<button data-act="sfiltre" data-f="' + k + '" class="' + (f === k ? 'secili' : '') + '">' + a + '</button>').join('') + '</div>' +
    (f === 'paket' || f === 'tumu' ? '<div class="alt">Paket: önce dökümhane döker (1. Döküm), sonra parçalar CNC\'de işlenir (2. İşleme).</div>' : '') : '';
  return '<div class="sayfa"><h2>Siparişler</h2>' + islerBant() + reklamTeslimKartlari() + filtre + (UI.siparisSekme === 'teklif' ? fuarKarti() : '') + turDolulukKarti() +
    '<div class="segment"><button data-act="ssekme" data-s="teklif" class="' + (UI.siparisSekme === 'teklif' ? 'secili' : '') + '">Teklifler (' + nTeklif + ')</button>' +
    '<button data-act="ssekme" data-s="aktif" class="' + (UI.siparisSekme === 'aktif' ? 'secili' : '') + '">Aktif işler (' + nAktif + ')</button></div>' + ic + '</div>';
}

function tecrubeCubugu(p) {
  if (p.seviye >= MAX_SEVIYE) return 100;
  return Math.round(sinirla((p.xp - SEVIYE_XP[p.seviye]) / (SEVIYE_XP[p.seviye + 1] - SEVIYE_XP[p.seviye]), 0, 1) * 100);
}

const yildizYaz = n => '★'.repeat(n) + '☆'.repeat(5 - n);

function sorumluBolumu() {
  if (S.sorumlu) {
    let h = sorumlular().map(sorumluKarti).join('');
    if (ikinciAdayAcik()) h += '<div class="alt-baslik">İkinci vardiya sorumlusu (gece)</div>' + sorumluAdayKartlari();
    else if (!S.sorumlu2) h += '<div class="alt">İkinci sorumlu: gece vardiyasını aç (Ofis ekranı), sonra buradan alabilirsin.</div>';
    return h;
  }
  return sorumluAdayKartlari();
}

function sorumluKarti(sr) {
  {
    const kr = SORUMLU_KARAKTERLER[sr.karakter], k = srKural(sr);
    const dag = vardiyaDagilimi(false);
    const rol = S.sorumlu2 ? (dag.gunduz === sr ? 'Gündüz vardiyası' : 'Gece vardiyası') : (geceSorumlu() === sr ? 'Gündüz + gece nöbeti' : '');
    const durum = sr.gorev ? '<span class="et sari">' + gorevAdi(sr) + ' (' + progYaz(sr.gorev.saat) + ')</span>' : '<span class="et iyi">Atölyede</span>';
    const kuralOzet = 'Kâr ≥ %' + k.minKar + ' · ' + (k.odeme === 'pesin' ? 'sadece peşin' : 'çek en çok ' + k.vade + ' gün') + (k.acil ? ' · acil işler açık' : '') + (k.kovaStajyer ? ' · kovayı stajyer boşaltır' : '') + (k.mesai ? ' · mesai açabilir' : '') + ' · programı ' + (k.programSorumlu ? 'sorumlu yazar' : 'sen onaylarsın') + (k.bakimSorumlu ? ' · bakım/arıza sorumluda (sınır ' + tl(k.harcamaLimit) + ')' : '');
    return '<div class="kart vurgulu bolum-cnc"><div class="kart-ust"><div><h3>' + sr.ad + '</h3><div class="alt">Vardiya sorumlusu' + (rol ? ' · ' + rol : '') + '</div></div><div class="fiyat" style="font-size:15px">' + tl(srMaas(sr)) + '/ay</div></div>' +
      '<div class="etiketler">' + bolumEt('cnc', 'Talaşlı İmalat') + (rol ? '<span class="et ' + (rol[0] === 'G' && rol[1] === 'e' ? 'sari' : 'iyi') + '">' + rol + '</span>' : '') + '<span class="et sari">Seviye ' + sr.seviye + '</span><span class="et">' + kr.ad + '</span><span class="et">CAM ' + yildizYaz(sr.cam) + '</span>' + durum + '</div>' +
      '<div class="alt">' + kr.aciklama + ' Patron enerjisi %40 daha yavaş düşer.</div>' +
      '<div><div class="enerji-et"><span>Tecrübe</span><span>%' + tecrubeCubugu(sr) + '</span></div><div class="cubuk"><i style="width:' + tecrubeCubugu(sr) + '%"></i></div></div>' +
      '<div class="alt">' + kuralOzet + '</div>' +
      '<div class="alt">Kurallar: Ofis &gt; Vardiyalar &gt; Vardiya ayarları.</div><div class="butonlar"><button class="btn tehlike" data-act="sorumlucikar" data-id="' + sr.id + '">İşten çıkar</button></div></div>';
  }
}

function sorumluAdayKartlari() {
  return iaYonDugme('vsor', 'Vardiya sorumlusu adayları Personel > İşe al > Yöneticiler ekranında.');
  if (!kadroAcik()) return '<div class="bos-mesaj">En az ' + SORUMLU_MIN_MAKINE + ' makine ve ' + SORUMLU_MIN_PERSONEL + ' personel (stajyer hariç) olunca açılır. Şu an: ' + S.makineler.length + ' makine, ' + S.personel.length + ' personel.</div>';
  if (!S.sorumluAdaylari.length) return '<div class="bos-mesaj">Şu an başvuran yok. Birkaç güne yenisi gelir.</div>';
  return '<div class="alt">Sipariş alır, işi makineye atar, uç değiştirir, teslim eder, programı yazar. Kuralları sen koyarsın.</div>' + S.sorumluAdaylari.map(a => {
    const kr = SORUMLU_KARAKTERLER[a.karakter];
    return '<div class="kart"><div class="kart-ust"><div><h3>' + a.ad + '</h3><div class="alt">Vardiya sorumlusu adayı</div></div><div class="fiyat" style="font-size:15px">' + tl(a.maas) + '/ay</div></div>' +
      '<div class="etiketler"><span class="et sari">Seviye ' + a.seviye + '</span><span class="et">' + kr.ad + '</span><span class="et ' + (a.cam >= 4 ? 'iyi' : a.cam <= 2 ? 'uyari' : '') + '">CAM ' + yildizYaz(a.cam) + '</span></div>' +
      '<div class="alt">' + kr.aciklama + ' CAM becerisi düşükse programı uzun sürer ve hata çıkar.</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="sorumlual" data-id="' + a.id + '">Vardiya sorumlusu al</button></div></div>';
  }).join('');
}

function camciBolumu() {
  return camciKadroKarti() + camciAdayKartlari();
}

function stajTecrube(st) {
  const sv = stajSeviye(st);
  return sv >= 4 ? 100 : Math.round(sinirla((st.xp - SEVIYE_XP[sv]) / (SEVIYE_XP[sv + 1] - SEVIYE_XP[sv]), 0, 1) * 100);
}

// Kontenjan, görev ve kalan süre tek bakışta
function stajOzet() {
  const L = S.stajyerler;
  const sat = L.map(st => {
    const g = st.mezun ? 'Mezun oldu' : stajOkulda(st) ? 'Okulda' : (st.gorev ? STAJ_GOREVLERI[st.gorev].ad + (st.gorev === 'usta' && st.ustaId && personelBul(st.ustaId) ? ' · ' + personelBul(st.ustaId).ad : '') : '—');
    const kalan = st.mezun ? 'karar bekliyor' : st.tur === 'lise' ? Math.ceil(stajKalanGun(st) / 30) + ' ay' : stajKalanGun(st) + ' gün';
    return '<div class="satir"><span>' + st.ad + ' <small>· ' + stajOz(st).ad + '</small></span><b style="text-align:right">' + g + ' · ' + kalan + '</b></div>';
  }).join('');
  return '<div class="kart"><div class="satir"><span>Kontenjan</span><b>' + stajSay() + ' / ' + stajKontenjan() + '</b></div><div class="alt">' + stajKontenjanYazi() + '</div><div class="alt">Yardımcı işler: işbaşındaki stajyer başına makine verimi +%3 (en fazla +%15), şu an +%' + Math.round(stajyerYardimOrani() * 100) + (stajDestegi() ? '. Okul desteği maaşın %50\'sini karşılıyor (' + tl(stajDestegi()) + '/ay).' : '.') + '</div>' +
    (hamzaKadroda() ? '<div class="alt">Görev dağılımını Hamza Usta yapıyor' + (stajMudurYonetir() ? '; alımı fabrika müdürü' : '') + '.</div>' : stajMudurYonetir() ? '<div class="alt">Alım ve görev dağılımını fabrika müdürü yapıyor.</div>' : '') + sat + '</div>';
}
function stajUniSezonYazi() {
  if (yazMi()) return 'Yaz stajı dönemi: üniversite öğrencileri başvurabilir.';
  const bugun = (S.gun - 1) % 30, ileri = ((YAZ_AYLARI[0] - ayIndex() + 12) % 12 || 12) * 30 - bugun;
  return 'Üniversite stajyerleri yalnızca yaz aylarında (' + AYLAR[YAZ_AYLARI[0]] + '–' + AYLAR[YAZ_AYLARI[YAZ_AYLARI.length - 1]] + ') gelir; sonraki dönem ' + ileri + ' gün sonra.';
}
function okulKarti() {
  const o = okul(), it = Math.round(o.itibar);
  return '<div class="kart"><div class="kart-ust"><div><h3>Meslek lisesi iş birliği</h3><div class="alt">' + (o.protokol ? 'Protokol aktif · her dönem ' + (OKUL_ADAY_TABAN + Math.floor(o.itibar / 40)) + ' aday' : 'Protokol yok · dönemde 1-2 aday') + '</div></div><div class="fiyat" style="font-size:15px">' + (o.protokol ? tl(OKUL_AYLIK) + '/ay' : tl(OKUL_KURULUM)) + '</div></div>' +
    '<div><div class="enerji-et"><span>Okulda itibar</span><span>%' + it + '</span></div><div class="cubuk"><i style="width:' + it + '%"></i></div></div>' +
    '<div class="alt">Kontenjan <b>' + stajSay() + '/' + stajKontenjan() + '</b> (' + stajKontenjanYazi() + '). Meslek lisesi adayları sezondan bağımsız gelir; sonraki aday yenilenmesi ' + Math.max(0, STAJ_ADAY_YENILE_GUN - (S.gun - S.stajAdayGunu)) + ' gün sonra (' + (okul().protokol ? OKUL_ADAY_TABAN + Math.floor(o.itibar / 40) : '1-2') + ' aday). ' + stajUniSezonYazi() + '</div>' +
    '<div class="alt">İtibar arttıkça hevesli ve meraklı aday çıkma şansı yükselir (şu an %' + Math.round((OKUL_IYI_TABAN + OKUL_IYI_ITIBAR * o.itibar / 100) * 100) + '). Protokolle günlük itibar kazanılır, işe alınan her mezun ek itibar getirir.</div>' +
    '<div class="butonlar"><button class="btn ' + (o.protokol ? '' : 'birincil') + '" data-act="okulprotokol">' + (o.protokol ? 'Protokolü sonlandır' : 'Protokol imzala') + '</button></div></div>';
}

function stajKartlari() {
  if (!S.stajyerler.length) return '<div class="bos-mesaj">Stajyerin yok. Aşağıdan meslek lisesi ya da (yazın) üniversite stajyeri alabilirsin.</div>';
  return S.stajyerler.map(st => {
    const oz = stajOz(st), okul = stajOkulda(st);
    const durum = st.mezun ? '<span class="et sari">Mezun oldu: karar bekliyor</span>' : okul ? '<span class="et sari">Okulda</span>' : '<span class="et iyi">Atölyede</span>';
    const usta = st.ustaId ? personelBul(st.ustaId) : null;
    const gorevSecici = st.tur === 'lise' && !st.mezun && !stajMudurYonetir() && !hamzaKadroda() ?
      '<div class="alt-baslik" style="margin:2px 0 0">Görev</div><div class="segment" style="flex-direction:column">' +
      Object.entries(STAJ_GOREVLERI).filter(([k]) => k !== 'cam').map(([k, g]) =>
        '<button data-act="stajgorev" data-id="' + st.id + '" data-g="' + k + '" class="' + (st.gorev === k ? 'secili' : '') + '" style="text-align:left;padding:6px 12px">' + g.ad + (k === 'usta' && st.gorev === 'usta' ? ' · ' + (usta ? usta.ad : '?') : '') + '<br><small style="font:400 11px var(--metin);opacity:.8">' + g.aciklama + '</small></button>').join('') + '</div>'
      : '<div class="alt">Görev: ' + (st.gorev ? STAJ_GOREVLERI[st.gorev].ad + ' · ' + STAJ_GOREVLERI[st.gorev].aciklama : '—') + '</div>';
    return '<div class="kart bolum-staj"><div class="kart-ust"><div><h3>Stajyer ' + st.ad + '</h3><div class="alt">' + st.bolum + '</div></div><div class="fiyat" style="font-size:15px">' + tl(st.maas) + '/ay</div></div>' +
      '<div class="etiketler">' + bolumEt('staj', 'Stajyer') + '<span class="et">' + oz.ad + '</span>' + durum + '<span class="et">' + (st.tur === 'lise' ? Math.ceil(stajKalanGun(st) / 30) + ' ay kaldı' : stajKalanGun(st) + ' gün kaldı') + '</span></div>' +
      '<div class="alt">' + oz.aciklama + '</div>' + gorevSecici +
      '<div><div class="enerji-et"><span>Tecrübe (mezuniyette seviye ' + stajSeviye(st) + ')</span><span>%' + stajTecrube(st) + '</span></div><div class="cubuk"><i style="width:' + stajTecrube(st) + '%"></i></div></div>' +
      '<div class="butonlar"><button class="btn tehlike kucuk" style="flex:1" data-act="stajbitir" data-id="' + st.id + '">Staja son ver</button></div></div>';
  }).join('');
}

function stajAdayKartlari() {
  if (!S.stajAdaylari.length) return '<div class="bos-mesaj">Şu an başvuran yok. Birkaç güne yenisi gelir.</div>';
  return S.stajAdaylari.map(a => {
    const oz = STAJYER_OZELLIKLERI[a.ozellik];
    return '<div class="kart"><div class="kart-ust"><div><h3>' + a.ad + '</h3><div class="alt">' + a.bolum + '</div></div><div class="fiyat" style="font-size:15px">' + tl(a.maas) + '/ay</div></div>' +
      '<div class="etiketler"><span class="et">' + oz.ad + '</span>' + (a.tur === 'lise' ? '<span class="et">Haftada 3 gün atölye, 2 gün okul</span><span class="et">6 ay</span>' : '<span class="et sari">CAM süresi %15 kısalır</span><span class="et">1-2 ay</span>') + '</div>' +
      '<div class="alt">' + oz.aciklama + '</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="stajal" data-id="' + a.id + '">Stajyer al</button></div></div>';
  }).join('');
}

function kursBolumu(p) {
  if (!S.sanayi || !bolumVar('hassas')) return '';
  const uzman = p.gorev === UZMAN_GOREV, kursta = !!p.kursBitis;
  const e = (uzman || kursta) ? null : kursEngeli(p);
  const pasif = uzman || kursta || e;
  const ad = uzman ? '5 eksen operatörü' : kursta ? 'Kursta · ' + Math.max(0, p.kursBitis - S.gun) + ' gün' : '5 eksen kursuna gönder · ' + tl(UZMAN_KURS_UCRET);
  const alt = uzman ? 'Kursu tamamladı.' : kursta ? 'Dönünce 5 eksen operatörü olur ve zam ister.' : (e || UZMAN_KURS_GUN + ' gün çalışamaz. Dönünce 5 eksen operatörü olur ve zam ister.');
  // Her durumda aynı yapı: düğme + 2 satırlık açıklama alanı (yer her zaman ayrılır)
  return '<div class="butonlar"><button class="btn ' + (pasif ? 'pasif' : 'birincil') + ' kucuk" style="flex:1"' + (uzman || kursta ? '' : ' data-act="kurs" data-id="' + p.id + '"') + '>' + ad + '</button></div>' +
    '<div class="alt sabit2">' + alt + '</div>';
}

const PERSONEL_BOLUMLER = [['cnc', 'Talaşlı İmalat'], ['dokum', 'Dökümhane'], ['staj', 'Stajyerler'], ['ofis', 'Ofis']];

// Bölüm başına kişi sayısı ve aylık maaş toplamı
function bolumOzet(id) {
  if (id === 'cnc') return { kisi: S.personel.length + sorumlular().length + camcilar().length, maas: S.personel.reduce((t, p) => t + maasEf(p), 0) + sorumluMaasEf() + camciMaasToplam() };
  if (id === 'dokum') return { kisi: S.dokum ? S.dokum.ekip.length : 0, maas: dokumMaas() };
  if (id === 'staj') return { kisi: S.stajyerler.length, maas: stajyerMaas() };
  if (id === 'ofis') return { kisi: ofisUzmanSayisi(), maas: ofisMaas() };
  return { kisi: 0, maas: 0 };
}

function personelSekmeleri(sek) {
  const liste = PERSONEL_BOLUMLER.filter(([id]) => id !== 'dokum' || S.dokum);
  return '<div class="bolum-sekme p4" style="grid-template-columns:repeat(' + liste.length + ',1fr)">' + liste.map(([id, ad]) => {
    const o = bolumOzet(id);
    return '<button data-act="psekme" data-s="' + id + '" class="bs bolum-' + (id === 'staj' || id === 'ofis' ? id : id) + (sek === id ? ' secili' : '') + '"><b>' + ad + '</b><small>' + o.kisi + ' kişi</small><small>' + tlKisa(o.maas) + '/ay</small></button>';
  }).join('') + '</div>';
}

// Kapasite kademesi ve bölümler
function kademeKartlari() {
  if (osbAktif()) return '<div class="kart"><div class="kart-ust"><div><h3>OSB fabrikası · ' + osbYer() + ' makine yeri</h3><div class="alt">Yeni hol yatırımları Ofis > Departmanlar > OSB fabrikası kartındadır.</div></div></div></div>';
  const k = sanayiKademe(), sonraki = SANAYI_KADEMELER[k + 1], hb = TESIS_BOLUMLERI.hassas;
  let h = '<div class="kart"><div class="kart-ust"><div><h3>' + SANAYI_KADEMELER[k].ad + ' · ' + maxYer() + ' makine yeri</h3><div class="alt">' + (sonraki ? 'Sonraki: ' + sonraki.ad + ' (' + sonraki.yer + ' yer). Kira artar.' : 'Tam kapasite.') + '</div></div><div class="fiyat" style="font-size:15px">' + (sonraki ? tl(sonraki.ucret) : '') + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (sonraki ? 'birincil' : 'pasif') + '" data-act="genislet">' + (sonraki ? sonraki.buton : 'En büyük hâli') + '</button></div></div>';
  const hk = sanayiKademe() < hb.minKademe;
  h += '<div class="kart"><div class="kart-ust"><div><h3>' + hb.ad + '</h3><div class="alt">İklimlendirmeli ayrı alan. 3+2 ve 5 eksen tezgâhlar için şart. ' + hb.kw + ' kW ek elektrik, kira +%' + Math.round((hb.kira - 1) * 100) + '.</div></div><div class="fiyat" style="font-size:15px">' + tl(hb.ucret) + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (bolumVar('hassas') || hk ? 'pasif' : 'birincil') + '" data-act="bolumkur" data-b="hassas">' + (bolumVar('hassas') ? 'Kurulu' : hk ? 'Önce ' + SANAYI_KADEMELER[hb.minKademe].ad.toLowerCase() + ' kirala' : 'Kur') + '</button></div></div>';
  return h;
}

// Sanayi Sitesi altyapısı: elektrik, kompresör, tavan vinci
// Kullanılan / toplam kW çubuğu
function enerjiCubuk() {
  if (!S.sanayi) return '';
  const y = kwYuzde();
  return '<div><div class="enerji-et"><span>Elektrik' + (S.sanayi.kesinti ? ' · KESİNTİ' : '') + '</span><span>' + kwKullanim() + ' / ' + kwKapasite() + ' kW · %' + y + '</span></div><div class="cubuk ' + (y > 85 ? 'dusuk' : '') + '"><i style="width:' + y + '%"></i></div></div>';
}
function trafoModalIc() {
  if (!S.sanayi) return '<div class="bos-mesaj">Ek trafo yalnızca Sanayi Sitesi tesislerinde kurulur.</div>';
  const bek = ekTrafoBekleyen(), kurulu = ekTrafolar().filter(t => t.asama === 'bitti');
  let h = '<div class="kart">' + enerjiCubuk() + '<div class="alt">Ana trafo ' + SANAYI_TRAFO[S.sanayi.trafo].kw + ' kW · ek trafolar ' + (kurulu.length ? kurulu.map(t => t.kva + ' kVA').join(' + ') + ' = ' + ekTrafoKw() + ' kW' : 'yok') + '</div></div>';
  if (bek) {
    const kalan = Math.max(0, bek.bitis - S.gun);
    const ek = bek.asama === 'onay' ? bek.ucret - Math.round(bek.ucret * EK_TRAFO_BASVURU_ORAN) : 0;
    h += '<div class="kart vurgulu"><h3>' + bek.kva + ' kVA (+' + bek.kw + ' kW)</h3><div class="alt">' +
      (bek.asama === 'basvuru' ? 'Dağıtım şirketi onayı bekleniyor: ' + kalan + ' gün.' : bek.asama === 'onay' ? 'Başvuru onaylandı. Kurulum ücretini ödeyip başlat.' : 'Kurulum sürüyor: ' + kalan + ' gün. Bu sürede kapasite artmaz.') + '</div>' +
      (bek.asama === 'onay' ? '<div class="butonlar"><button class="btn birincil" data-act="ektrafokur">Kurulumu başlat · ' + tl(ek) + '</button></div>' : '') + '</div>';
  } else if (ekTrafolar().length >= EK_TRAFO_MAX) h += '<div class="bos-mesaj">En çok ' + EK_TRAFO_MAX + ' ek trafo kurulabilir.</div>';
  else h += EK_TRAFO.map((k, i) => '<button class="secenek ' + (S.para < Math.round(k.ucret * EK_TRAFO_BASVURU_ORAN) ? 'pasif' : '') + '" data-act="ektrafobasvur" data-i="' + i + '"><div><b>' + k.kva + ' kVA · +' + k.kw + ' kW</b><small>Başvuru ' + tl(Math.round(k.ucret * EK_TRAFO_BASVURU_ORAN)) + ', kurulum ' + tl(k.ucret - Math.round(k.ucret * EK_TRAFO_BASVURU_ORAN)) + '</small></div><b>' + tl(k.ucret) + '</b></button>').join('');
  return h + '<div class="alt">Süreç: dağıtım şirketine başvuru (5-10 gün onay) → kurulum (3-5 gün). Kapasiteler toplanır.</div>';
}
function altyapiKartlari() {
  const sy = S.sanayi;
  if (!sy) return '';
  const sonraki = SANAYI_TRAFO[sy.trafo + 1];
  const bek = ekTrafoBekleyen();
  return '<div class="alt-baslik">Altyapı</div>' +
    '<div class="kart"><div class="kart-ust"><div><h3>Elektrik (trafo)</h3><div class="alt">Ana trafo ' + SANAYI_TRAFO[sy.trafo].kw + ' kW + ek trafo ' + ekTrafoKw() + ' kW. Aşılırsa yeni makine kurulamaz.</div></div><div class="fiyat" style="font-size:15px">' + (sonraki ? tl(sonraki.ucret) : 'En üst') + '</div></div>' +
    enerjiCubuk() +
    '<div class="butonlar"><button class="btn ' + (sonraki ? '' : 'pasif') + '" data-act="altyapi" data-t="trafo">' + (sonraki ? sonraki.kw + ' kW\'a yükselt' : 'En büyük trafo') + '</button><button class="btn birincil" data-act="trafomodal">Ek trafo' + (bek ? ' (süreçte)' : '') + '</button></div></div>' +
    '<div class="kart"><div class="kart-ust"><div><h3>Kompanzasyon panosu</h3><div class="alt">Reaktif güç cezasını önler (şu an ' + (elektrikGider() ? tl(elektrikGider()) + '/ay ceza' : 'ceza yok') + '), dökümhane elektrik faturasını %' + String(KOMP_INDIRIM * 100).replace('.', ',') + ' düşürür.</div></div><div class="fiyat" style="font-size:15px">' + tl(KOMP_PANO_UCRET) + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (sy.komp ? 'pasif' : 'birincil') + '" data-act="altyapi" data-t="komp">' + (sy.komp ? 'Kurulu' : 'Kur') + '</button></div></div>' +
    '<div class="kart"><div class="kart-ust"><div><h3>Jeneratör</h3><div class="alt">Elektrik kesintisinde üretim durmaz; kesinti boyunca yakıt masrafı (kW başına ' + JEN_YAKIT_KW + ' ₺/saat). Jeneratörsüz kesintide makineler durur.' + (sy.kesinti ? ' <b style="color:var(--uyari)">Şu an kesinti var.</b>' : '') + '</div></div><div class="fiyat" style="font-size:15px">' + tl(JEN_UCRET) + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (sy.jen ? 'pasif' : 'birincil') + '" data-act="altyapi" data-t="jen">' + (sy.jen ? 'Kurulu' : 'Kur') + '</button></div></div>' +
    '<div class="kart" style="opacity:.6"><div class="kart-ust"><div><h3>Çatı güneş paneli</h3><div class="alt">Elektrik faturasını düşürür. Yakında: şimdilik kilitli.</div></div><div class="fiyat" style="font-size:15px">' + tl(GUNES_UCRET) + '</div></div>' +
    '<div class="butonlar"><button class="btn pasif">Kilitli</button></div></div>' +
    '<div class="kart"><div class="kart-ust"><div><h3>Kompresör odası</h3><div class="alt">' + SANAYI_KOMPRESOR_ESIK + '\'ten fazla makine için hava hattı.</div></div><div class="fiyat" style="font-size:15px">' + tl(SANAYI_KOMPRESOR_UCRET) + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (sy.kompresor ? 'pasif' : 'birincil') + '" data-act="altyapi" data-t="kompresor">' + (sy.kompresor ? 'Kurulu' : 'Kur') + '</button></div></div>' +
    kademeKartlari() + osbAltyapiKartlari() +
    '<div class="kart"><div class="kart-ust"><div><h3>Tavan vinci</h3><div class="alt">Köprülü tezgâh ve ağır kalıp blokları için şart.</div></div><div class="fiyat" style="font-size:15px">' + tl(SANAYI_VINC_UCRET) + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (sy.vinc ? 'pasif' : 'birincil') + '" data-act="altyapi" data-t="vinc">' + (sy.vinc ? 'Kurulu' : 'Kur') + '</button></div></div>';
}

function magazaSayfa() {
  const bosYer = S.yerler.some(y => !y.makineId && !y.gelen);
  let makineKartlari = '';
  for (const [tip, d] of Object.entries(MAKINELER)) {
    if (!d.satin) continue;
    if (d.sadece === 'sanayi' && !S.sanayi) continue;
    const ie = d.satin.ikinciEl;
    makineKartlari += '<div class="kart"><div class="kart-ust"><div><h3>' + d.ad + '</h3><div class="alt">' + d.eksen + ' eksen · ' + d.aciklama + '</div></div></div>' +
      '<div class="etiketler"><span class="et">Hız x' + d.hiz + '</span><span class="et">±' + d.hassasiyet + ' mm</span><span class="et">Bakım: ' + d.bakimAralik + ' günde bir</span>' + (S.sanayi ? '<span class="et sari">' + d.kw + ' kW</span>' : '') + (d.kopru ? '<span class="et uyari">Tavan vinci şart</span><span class="et uyari">' + yerGerek(d) + ' makine yeri kaplar</span>' : '') + (d.bolum ? '<span class="et uyari">Hassas işleme bölümü şart</span>' : '') + (d.uzman ? '<span class="et uyari">5 eksen operatörü şart</span>' : '') + '</div>' +
      geriOdemeSatiri(tip) +
      '<div class="butonlar"><button class="btn birincil' + (bosYerSayisi() < yerGerek(d) ? ' pasif' : '') + '" data-act="satinal" data-tip="' + tip + '" data-ie="0">Sıfır<br>' + tl(makineFiyat(d, false)) + '</button>' +
      (ie ? '<button class="btn' + (bosYerSayisi() < yerGerek(d) ? ' pasif' : '') + '" data-act="satinal" data-tip="' + tip + '" data-ie="1">İkinci el (' + ie.yil + ')<br>' + tl(makineFiyat(d, true)) + '</button>' : '') + '</div>' +
      '<div class="alt">' + (ie ? 'İkinci el ucuz ama <b style="color:var(--uyari)">arıza ve hata ihtimali yüksek</b>, hassasiyeti düşük; dikkatsiz operatörle birleşince fire çok artar. ' : '') + (bosYerSayisi() >= yerGerek(d) ? '' : (yerGerek(d) > 1 ? '<b style="color:var(--uyari)">' + d.ad + ' ' + yerGerek(d) + ' makine yeri kaplar; boş yer: ' + bosYerSayisi() + '.</b> ' : 'Önce boş makine yeri lazım. ')) + 'Teslimat ' + AYAR.teslimatGun + ' gün, devreye alma ' + AYAR.devreyeAlmaGun + ' gün.' + (altyapiEngeli(d) ? ' <b style="color:var(--uyari)">' + altyapiEngeli(d) + '</b>' : '') + '</div>' + dagilimMagazaNot(tip, d) + '</div>';
  }
  const uclar = Object.entries(UCLAR).map(([tur, u]) =>
    '<div class="kart"><div class="kart-ust"><div><h3>' + u.ad + '</h3><div class="alt">' + u.aciklama + '</div></div><div class="fiyat" style="font-size:15px">' + tl(u.fiyat) + '</div></div>' +
    '<div class="etiketler"><span class="et sari">Stok: ' + S.stok[tur] + '</span><span class="et">Ömür x' + u.omur + '</span></div>' +
    '<div class="butonlar"><button class="btn" data-act="ucal" data-tur="' + tur + '" data-n="1">+1 al</button><button class="btn" data-act="ucal" data-tur="' + tur + '" data-n="5">+5 al · ' + tl(Math.round(u.fiyat * 5 * (1 - ofisIndirim()) * (ofisTedarikci() ? ofisTedarikci().fiyat : 1))) + '</button></div></div>').join('');
  return '<div class="sayfa"><h2>Mağaza</h2>' +
    (S.sanayi ? '<div class="kart">' + enerjiCubuk() + '<div class="butonlar"><button class="btn kucuk" data-act="trafomodal" style="flex:1">Ek trafo / elektrik</button></div></div>' : '') + '<div class="alt-baslik">Makineler</div>' + kopyaKartDugmesi(SUBE_CUR) + makineKartlari + altyapiKartlari() + isgMagazaKartlari() + robotMagazaKarti() + nobetKarti() +
    (S.sanayi ? '' : '<div class="kart"><div class="kart-ust"><div><h3>Yeni makine yeri</h3><div class="alt">Atölyeyi genişlet (' + S.yerler.length + '/' + maxYer() + ')</div></div><div class="fiyat" style="font-size:15px">' + tl(AYAR.yerFiyati) + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (S.yerler.length >= maxYer() ? 'pasif' : '') + '" data-act="yeral">Yer aç</button></div></div>') +
    '<div class="alt-baslik">Talaş ekipmanı</div>' +
    '<div class="kart"><div class="alt">Kapasite: <b>' + kovaKapasite() + ' birim</b>' + (S.konteynerHazirGun ? ' · konteyner kuruluyor (gün ' + S.konteynerHazirGun + ')' : '') + '</div>' +
    '<div class="kart-ust"><div><h3>Büyük kova</h3><div class="alt">Kapasite x' + KOVA_BUYUK_CARPAN + '</div></div><div class="fiyat" style="font-size:15px">' + tl(KOVA_BUYUK_FIYAT) + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (S.kovaSeviye >= 1 || S.konteynerHazirGun ? 'pasif' : '') + '" data-act="kovayukselt" data-sev="1">' + (S.kovaSeviye >= 1 ? 'Alındı' : 'Satın al') + '</button></div>' +
    '<div class="kart-ust"><div><h3>Talaş konteyneri</h3><div class="alt">Kapasite x' + KONTEYNER_CARPAN + ' · kurulumu ' + KONTEYNER_KURULUM_GUN + ' gün</div></div><div class="fiyat" style="font-size:15px">' + tl(KONTEYNER_FIYAT) + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (S.kovaSeviye >= 2 || S.konteynerHazirGun ? 'pasif' : '') + '" data-act="kovayukselt" data-sev="2">' + (S.kovaSeviye >= 2 ? 'Kurulu' : S.konteynerHazirGun ? 'Kuruluyor...' : 'Satın al') + '</button></div>' +
    '<div class="kart-ust"><div><h3>Talaş konveyörü</h3><div class="alt">Kapasite x' + KONVEYOR.carpan + ' · kova %' + Math.round(KONVEYOR.esik * 100) + ' olunca kendiliğinden toplanır (dökümhane briket presi varsa dökümhaneye gider) · kurulumu ' + KONVEYOR.gun + ' gün</div></div><div class="fiyat" style="font-size:15px">' + tl(KONVEYOR.ucret) + '</div></div>' +
    '<div class="butonlar"><button class="btn ' + (S.kovaSeviye >= 3 || S.hurdaci.konveyorGun ? 'pasif' : 'birincil') + '" data-act="konveyoral">' + (S.kovaSeviye >= 3 ? 'Kurulu' : S.hurdaci.konveyorGun ? 'Kuruluyor...' : 'Satın al') + '</button></div></div>' +
    '<div class="alt-baslik">Freze uçları</div>' + uclar +
    '<div class="kart reklam-kart"><h3>Bedava uç</h3><div class="hak">Bugünkü hak: <b>' + reklamKalan('uc') + '/' + REKLAM_LIMIT.uc + '</b></div>' +
    '<div class="butonlar"><button class="btn ' + (reklamKalan('uc') ? 'birincil' : 'pasif') + '" data-act="reklam" data-tip="uc">Reklam izle: 1 bedava uç</button></div></div></div>';
}

// Sabit yükseklikli kayıt kutusu: satır sayısı değişse de kartın boyu değişmez (iOS kaydırma atlamasını önler)
function logKutusu(liste, bos) {
  const l = liste.slice().reverse().slice(0, 6);
  return '<div class="log-sabit">' + (l.length ? l.map(x => '<div class="log-satir"><span>' + x.metin + '</span><b>' + saatYaz(x.saat) + '</b></div>').join('') : '<div class="log-satir"><span>' + bos + '</span></div>') + '</div>';
}
function sorumluOzet() {
  return sorumlular().map(sorumluOzetKarti).join('') + dokumSorOzet() + kalipSorOzet();
}
function sorumluOzetKarti(sr) {
  const satirlar = logKutusu(sr.log, 'Bugün henüz bir şey yapmadı.');
  const dun = '<div class="alt">Dün: ' + sr.dun.length + ' işlem yaptı.</div>';
  return '<div class="kart"><div class="kart-ust"><h3>Bugün ' + (S.sorumlu2 ? sr.ad : 'sorumlu') + ' ne yaptı</h3><span class="et ' + (sr.gorev ? 'sari' : 'iyi') + '">' + gorevAdi(sr) + '</span></div>' +
    '<div class="alt">Toplam: ' + (sr.kabul || 0) + ' iş aldı · ' + (sr.pazarlik || 0) + ' pazarlık · ' + (sr.teslim || 0) + ' teslim · ' + (sr.ucDegisim || 0) + ' uç değişimi · ' + (sr.bakim || 0) + ' bakım · ' + (sr.ariza || 0) + ' arıza · ' + (sr.hata || 0) + ' kötü karar</div>' +
    satirlar + dun + '</div>';
}

function buyumeKartlari() {
  const b = S.buyume;
  let h = '';
  if (b.bekliyor) h += '<div class="kart proje-kart"><div class="kart-ust"><h3>Büyüme kararı bekliyor</h3><span class="et sari">Babanın defteri</span></div><div class="alt">Dükkân artık dar geliyor: Sanayi Sitesi mi, Dökümhane mi? Karar kalıcıdır.</div><div class="butonlar"><button class="btn birincil" data-act="buyumeac">Karara git</button></div></div>';
  else if (b.ikinciAcik && buyumeSecilebilir().length) h += '<div class="kart proje-kart"><div class="kart-ust"><h3>İkinci büyüme yolu açıldı</h3><span class="et iyi">' + BUYUME_YOLLAR[buyumeSecilebilir()[0]].ad + '</span></div><div class="alt">Atölye yeterince büyüdü: seçmediğin yolu da açabilirsin.</div><div class="butonlar"><button class="btn birincil" data-act="buyumeac">Aç</button></div></div>';
  if (S.dokum) h += '<div class="kart"><div class="kart-ust"><h3>Dökümhane</h3><span class="et iyi">Yol 2</span></div><div class="satir"><span>Ekip maaşı</span><b>' + tl(dokumMaas()) + '/ay</b></div><div class="satir"><span>Kira (iki bina)</span><b>' + tl(kira()) + '/ay</b></div><div class="satir"><span>Elektrik bu ay</span><b>' + Math.round(S.dokum.kwhAy).toLocaleString('tr-TR') + ' kWh</b></div></div>';
  h += osbOfisKarti();
  if (S.sanayi) h += '<div class="kart"><div class="kart-ust"><h3>Sanayi Sitesi</h3><span class="et iyi">Yol 1</span></div><div class="satir"><span>Kira</span><b>' + tl(kira()) + '/ay</b></div><div class="satir"><span>Elektrik</span><b>' + kwKullanim() + '/' + kwKapasite() + ' kW</b></div><div class="satir"><span>Kapasite</span><b>' + SANAYI_KADEMELER[sanayiKademe()].ad + ' · ' + maxYer() + ' yer</b></div>' + (bolumVar('hassas') ? '<div class="satir"><span>Hassas işleme bölümü</span><b>Kurulu</b></div>' : '') + '</div>';
  return h;
}

function buyumeCiz() {
  const el = $('buyume');
  if (!UI.buyume) { el.className = 'gizli'; son.buyume = ''; el.innerHTML = ''; return; }
  el.className = '';
  const yollar = buyumeSecilebilir();
  let ic;
  if (UI.buyumeOnay) {
    const y = BUYUME_YOLLAR[UI.buyumeOnay], bilgi = buyumeOnayBilgi(UI.buyumeOnay);
    ic = '<div class="defter-sayfa"><small>Karar kalıcıdır</small><h1>' + y.ad + '</h1>' +
      '<div class="satir"><span>Kuruluş ücreti</span><b>' + tl(bilgi.ucret) + '</b></div>' + (bilgi.gider ? '<div class="satir"><span>Yeni kira</span><b>' + tl(bilgi.gider.kira) + '/ay</b></div><div class="satir"><span>Maaşlar (mevcut ekip)</span><b>' + tl(bilgi.gider.maas) + '</b></div><div class="satir"><span>Diğer (elektrik, İSG, taksit…)</span><b>' + tl(bilgi.gider.diger + bilgi.gider.taksit) + '</b></div><div class="satir toplam"><span>Yeni aylık gider</span><b>' + tl(bilgi.gider.toplam) + '</b></div><div class="satir"><span>Önerilen nakit (' + SANAYI_NAKIT_AY + ' ay)</span><b class="' + (bilgi.yeterli ? 'iyi' : 'kotu') + '">' + tl(bilgi.oner) + '</b></div><div class="alt ' + (bilgi.yeterli ? '' : 'kotu') + '">' + (bilgi.yeterli ? 'Yeni yer teşviki: ilk 3 ay kiradan %50, %35, %15 indirim.' : 'Nakit yetersiz: en az ' + SANAYI_NAKIT_AY + ' aylık yeni gider kadar nakitle taşın. Teşvik ilk 3 ay kiradan %50, %35, %15 indirim.') + '</div>' : (bilgi.kira ? '<div class="satir"><span>Yeni kira</span><b>' + tl(bilgi.kira) + '/ay</b></div>' : '')) +
      '<div class="satir"><span>Kasan</span><b>' + tl(S.para) + '</b></div>' +
      (bilgi.uyar || []).map(u => '<div class="alt kotu">' + u + '</div>').join('') +
      '<div class="butonlar"><button class="btn ' + (S.para >= bilgi.ucret ? 'birincil' : 'pasif') + '" data-act="buyumeonay">Evet, karar verdim</button><button class="btn" data-act="buyumeiptal">Vazgeç</button></div></div>';
  } else {
    ic = '<div class="defter-sayfa"><small>Babanın defterinden özel bir sayfa</small><h1>Dükkân artık dar geliyor.<br>Nasıl büyüyeceksin?</h1></div>' +
      yollar.map(id => { const y = BUYUME_YOLLAR[id];
        return '<div class="kart sehir-kart buyume-kart"><div class="buyume-resim">' + (id === 'sanayi' ? ART.sanayiResim() : ART.dokumhaneResim()) + '</div><h3>' + y.ad + '</h3>' +
          '<ul class="artilar">' + y.artilar.map(x => '<li>' + x + '</li>').join('') + '</ul><ul class="eksiler">' + y.eksiler.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
          '<div class="usta-soz">' + y.usta + '</div>' +
          '<div class="butonlar"><button class="btn birincil" data-act="buyumesec" data-y="' + id + '">Bu yolu seç</button></div></div>'; }).join('') +
      '<div class="butonlar"><button class="btn" data-act="buyumekapat">Sonra karar vereceğim</button></div>';
  }
  htmlYaz(el, '<div class="sehir-ic">' + ic + '</div>');
}

// Aylık gider özeti: bölüm bölüm
function giderKarti() {
  const k = kiraParcalari(), mesai = S.personel.reduce((t, p) => t + biriken(p), 0), taksit = taksitToplami();
  const cnc = S.personel.reduce((t, p) => t + maasEf(p), 0) + sorumluMaasEf() + camciMaasToplam() + stajyerMaas() + hamzaMaas() + mesai;
  const D = S.dokum, dokum = D ? dokumMaas() + k.dokum + Math.round(D.kwhAy * DOKUM_ELEKTRIK) : 0;
  const ortak = k.cnc + taksit + disHizmetUcret();
  const s = (a, b) => '<div class="satir"><span>' + a + '</span><b>' + tl(b) + '</b></div>';
  const bas = (ad, sinif, t) => '<div class="gider-bas ' + sinif + '"><b>' + ad + '</b><span>' + tl(t) + '</span></div>';
  return '<div class="kart"><h3>Aylık giderler</h3>' +
    bas('Talaşlı İmalat', 'bolum-cnc', cnc) + s('Operatör, kalıpçı, 5 eksen maaşları', S.personel.reduce((t, p) => t + maasEf(p), 0)) + (hamzaMaas() ? s('Stajyer sorumlusu (Hamza Yiğit)', hamzaMaas()) : '') + (S.sorumlu ? s('Vardiya sorumlusu' + (geceSorumluAktif() ? ' (gece zammı dahil)' : ''), sorumluMaasEf()) : '') + (camcilar().length ? s('CAM programcıları (' + camcilar().length + ')', camciMaasToplam()) : '') + (S.stajyerler.length ? s('Stajyer maaşları' + (stajDestegi() ? ' (brüt)' : ''), stajyerMaasBrut()) + (stajDestegi() ? '<div class="satir"><span>Staj desteği (okul protokolü %50)</span><b style="color:var(--iyi)">−' + tl(stajDestegi()) + '</b></div>' : '') : '') + s('Biriken mesai ücreti', mesai) +
    (D ? bas('Dökümhane', 'bolum-dokum', dokum) + s('Dökümhane ekibi maaşları', dokumMaas()) + s('Dökümhane kira payı', k.dokum) + s('Bu ay elektrik (tahmini)', Math.round(D.kwhAy * DOKUM_ELEKTRIK)) : '') +
    (ofisKurulu() ? bas('Ofis', 'bolum-ofis', ofisMaas() + k.ofis) + s('Ofis uzmanları maaşları', ofisMaas()) + s('Ofis kirası', k.ofis) : '') +
    bas('Tazminat', 'bolum-ofis', tzAy()) + s('Son 30 günde ödenen kıdem, ihbar ve izin', tzAy()) + (tzBekleyenTutar() ? s('İhbarda çalışanlara ayrılırken ödenecek', tzBekleyenTutar()) : '') +
    bas('Ortak giderler', 'bolum-ofis', ortak) + s('Atölye kirası', k.cnc) + s('Kredi taksitleri', taksit) + (S.dis.musavir ? s('Mali müşavir', disHizmetUcret()) : '') +
    '<div class="satir toplam"><span>Toplam (tahmini)</span><b>' + tl(cnc + dokum + ortak + (ofisKurulu() ? ofisMaas() + k.ofis : 0)) + '</b></div>' +
    '<div class="satir"><span>Sonraki ödeme</span><b>' + maasaKalan() + ' gün sonra</b></div></div>';
}

function geceKarti() {
  const acik = geceAcikMi(), sorumlu = !!S.sorumlu, gop = geceOperatorlar().length;
  const sart = (ok, m) => '<div class="satir"><span>' + m + '</span><b class="' + (ok ? 'iyi' : 'kotu') + '">' + (ok ? 'Tamam' : 'Eksik') + '</b></div>';
  return '<div class="kart ' + (acik ? 'vurgulu' : '') + '"><div class="kart-ust"><h3>Gece vardiyası</h3><span class="et ' + (acik ? 'sari' : '') + '">' + (acik ? 'AÇIK · 22:00-06:00' : 'Kapalı') + '</span></div>' +
    '<div class="alt">Gece operatörlerinin makineleri 22:00-06:00 arası çalışır. Gece çalışanın maaşı %25 fazla; geceleri hata ve uç kırılma ihtimali biraz artar. Gece uç kırılırsa ve gece nöbetçi sorumlu yoksa makine sabaha kadar durur. Gece çalışan gündüz çalışmaz. Aynı vardiyada ' + GECE_ROTASYON_GUN + ' günden uzun kalan gece çalışanının morali düşer: haftalık vardiya değişimi yap (Personel ekranı).</div>' +
    sart(sorumlu || argeVar('isikkapali'), 'Vardiya sorumlusu' + (!sorumlu && argeVar('isikkapali') ? ' (ışıkları kapalı üretim: gerekmez)' : '')) + sart(gop > 0, 'Gece vardiyasına atanmış operatör (' + gop + ')') +
    '<div class="butonlar"><button class="btn ' + (acik || ((sorumlu || argeVar('isikkapali')) && gop) ? (acik ? 'tehlike' : 'birincil') : 'pasif') + '" data-act="gece">' + ik('ay') + (acik ? 'Gece vardiyasını kapat' : 'Gece vardiyasını aç') + '</button></div>' +
    (S.sorumlu2 ? '<div class="alt">İki vardiya sorumlun var: biri gündüz biri gece çalışır, her hafta yer değiştirir. Nöbetçi sorumlu düğmesi gerekmez.</div></div>' :
      '<div class="butonlar"><button class="btn ' + (acik ? '' : 'pasif') + '" data-act="gecesorumlu">' + (S.mesai.geceSorumlu ? 'Sorumlu geceleri de nöbette (maaşı +%25)' : 'Gece nöbetçi sorumlu yok') + '</button></div>' +
      '<div class="alt">Nöbetçi sorumlu geceleri uç değiştirir ve küçük arızalara bakar; sorumlunun maaşı %25 artar. Gece vardiyası açıkken ikinci bir sorumlu da alabilirsin (Personel).</div></div>');
}

// ---- Tesis ofisi (şube / merkez): üst başlık, kâr-zarar, tesis tablosu, yerel ve merkez departmanlar ----
function tesisBanner() {
  if (!subeVar()) return '';
  const ana = SUBE_CUR === 'ana', ad = ana ? 'Merkez ofisi' : subeAd(SUBE_CUR) + ' şubesi ofisi';
  return '<div class="ofis-tesis ' + (ana ? 'merkez' : 'sube') + '"><div class="ofis-tesis-ust"><span class="et ' + (ana ? 'sari' : 'iyi') + '">' + (ana ? 'MERKEZ' : 'ŞUBE') + '</span><span class="alt">Kasa ortak: <b>' + tl(S.para) + '</b></span></div>' +
    '<b class="ofis-tesis-ad">' + ad + '</b>' +
    '<div class="alt">' + (ana ? 'Bu ekranda merkezin ve ortak departmanların var.' : 'Bu tesisin kendi teklifleri, işleri ve yerel departmanları. Muhasebe, genel müdür, AR-GE ve diğerleri merkezde.') + '</div>' +
    (ana ? '' : '<div class="butonlar"><button class="btn kucuk" data-act="subegor" data-id="ana">Merkeze geç</button></div>') + '</div>';
}
function tesisKarKarti(id) {
  const b = subeBul(id), k = tesisKarZarar(b), satir = (a, d, c) => '<div class="satir"><span>' + a + '</span><b class="' + (c || '') + '">' + d + '</b></div>';
  return '<div class="kart"><div class="kart-ust"><h3>Aylık kâr-zarar</h3><span class="et">' + k.donem + '</span></div>' +
    satir('Gelir (ciro)', tl(k.gelir), 'iyi') + satir('Maaş', '−' + tl(k.maas)) + satir('Kira', '−' + tl(k.kira)) + satir('Elektrik', '−' + tl(k.elek)) + satir('Diğer gider (malzeme, uç, bakım)', '−' + tl(k.diger)) +
    satir('Net', tl(k.net), k.net >= 0 ? 'iyi' : 'kotu') +
    '<div class="alt">Kasa firma genelinde ortak; maaş ve kira tesisin güncel aylık yükü, gelir ve diğer gider tesis muhasebesinden.</div></div>';
}
function tesislerTablosu() {
  const L = S.subeler.liste, K = L.map(tesisKarZarar);
  const satir = (ad, f, c) => '<tr><td style="text-align:left;color:var(--yazi2)">' + ad + '</td>' + L.map((b, i) => '<td class="' + (c ? c(K[i], b) : '') + '">' + f(K[i], b) + '</td>').join('') + '</tr>';
  const topNet = K.reduce((t, k) => t + k.net, 0);
  return '<div class="kart"><div class="kart-ust"><h3>Tesisler karşılaştırması</h3><span class="et">' + K[0].donem + '</span></div>' +
    '<table class="tesis-tablo"><thead><tr><th style="width:' + (L.length > 3 ? 28 : 34) + '%"></th>' + L.map(b => '<th>' + b.ad + '</th>').join('') + '</tr></thead><tbody>' +
    satir('Gelir', k => tlKisa(k.gelir)) + satir('Maaş', k => tlKisa(k.maas)) + satir('Kira', k => tlKisa(k.kira)) + satir('Elektrik', k => tlKisa(k.elek)) +
    satir('Net', k => tlKisa(k.net), k => k.net >= 0 ? 'iyi' : 'kotu') + satir('OSB', (k, b) => osbTesisDurum(b), (k, b) => /Kiralık|Kendi|İnşaat|Taşınma/.test(osbTesisDurum(b)) ? 'iyi' : '') + '</tbody></table>' +
    '<div class="alt">OSB: her tesis kendi şehrinin OSB\'sine ayrı geçer (tesisin Ofis > OSB kartı). Hazır = geçiş şartları tamam.</div>' +
    '<div class="satir"><span>Firma toplamı (net)</span><b class="' + (topNet >= 0 ? 'iyi' : 'kotu') + '">' + tl(topNet) + '</b></div>' +
    '<div class="butonlar">' + L.filter(b => b.id !== SUBE_CUR).map(b => '<button class="btn kucuk" data-act="subegor" data-id="' + b.id + '">' + (b.id === 'ana' ? 'Merkeze geç' : b.ad + ' ofisine geç') + '</button>').join('') + '</div></div>';
}
function yerelOfisKarti() {
  const mudur = sehirMudurVar(), K = S.kalite, b = subeBul(SUBE_CUR);
  const satir = (a, d, c) => '<div class="satir"><span>' + a + '</span><b class="' + (c || '') + '">' + d + '</b></div>';
  let h = '<div class="alt">' + (mudur ? 'Şube müdürü ' + S.sorumlu.ad + ' yerel departmanları yönetiyor.' : '<b class="kotu">Şube müdürü yok: yerel departmanlar merkezden yönetiliyor, verim %' + Math.round(OFIS_MUDURSUZ_VERIM * 100) + '.</b>') + '</div>';
  if (!ofisKurulu()) return h + '<div class="alt kotu">Yerel departman için önce merkezde Ofis bölümü kurulmalı.</div><div class="butonlar"><button class="btn" data-act="subegor" data-id="ana">Merkeze geç</button></div>';
  for (const id of OFIS_YEREL) {
    const d = depKonteyner(id), def = OFIS_DEPARTMANLARI[id], u = ofisUzman(id), ucret = Math.round(def.ucret * OFIS_SUBE_UCRET_ORAN / 100) * 100;
    h += '<div class="kart bolum-ofis ' + (u ? 'vurgulu' : '') + '"><div class="kart-ust"><div><h3>' + def.ad + '</h3><div class="alt">' + (id === 'satis' ? 'Bu şehrin teklifleri ve müşterileri' : id === 'satinalma' ? 'Uç ve malzeme fiyatı' : 'Aday, moral ve sadakat') + '</div></div><span class="et ' + (u ? 'iyi' : '') + '">' + (!d.acik ? 'Kapalı' : u ? 'Uzman var' : 'Uzman yok') + '</span></div>';
    if (!d.acik) h += '<div class="butonlar"><button class="btn ' + (S.para >= ucret ? 'birincil' : 'pasif') + '" data-act="ofisdepac" data-id="' + id + '">Departmanı aç · ' + tl(ucret) + '</button></div>';
    else if (!u) h += '<div class="alt">Adaylar: ' + d.adaylar.length + '</div><div class="butonlar"><button class="btn birincil" data-act="gitofispers">Uzman işe al (Personel)</button></div>';
    else {
      h += satir('Uzman', u.ad + ' · seviye ' + u.seviye + ' · ' + tl(u.maas) + '/ay');
      if (id === 'satis') h += satir('Günlük ek teklif', '+' + satisTeklifEk()) + satir('Sipariş büyüklüğü', '+' + yuzdeYaz(satisAdetEk()));
      else if (id === 'satinalma') h += satir('Fiyat indirimi', yuzdeYaz(ofisIndirim()));
      else h += satir('Aday sayısı', '+' + ikAdayEk()) + satir('Moral artışı', '+' + ikEtki('moral').toFixed(2) + '/gün');
      if (!mudur) h += '<div class="alt kotu">Müdür olmadığı için etki %' + Math.round(OFIS_MUDURSUZ_VERIM * 100) + ' verimle çalışıyor.</div>';
    }
    if (id === 'satinalma') h += ucStokBlok();
    h += '</div>';
  }
  const kapsam = K.kapsam && K.kapsam[SUBE_CUR];
  h += '<div class="kart bolum-ofis"><div class="kart-ust"><div><h3>Kalite</h3><div class="alt">Bu tesisin kapsamı ve hurda oranı</div></div><span class="et ' + (kapsam ? 'iyi' : '') + '">' + (kapsam ? 'Kapsam var' : 'Kapsam yok') + '</span></div>' +
    satir('ISO/IATF/AS9100 kapsamı', kapsam ? 'Geçerli' : 'Yok', kapsam ? 'iyi' : 'kotu') + satir('Hurda oranı', b && b.hurdaOran !== undefined ? '%' + (b.hurdaOran * 100).toFixed(1) : '—') +
    (kapsam ? '' : '<div class="butonlar"><button class="btn kucuk" data-act="subekapsam" data-s="' + SUBE_CUR + '">Kapsam genişletme denetimi · ' + tl(KAPSAM_UCRET) + '</button></div>') + '</div>';
  h += '<div class="kart bolum-ofis ' + (mudur ? 'vurgulu' : '') + '"><div class="kart-ust"><div><h3>Şube müdürü</h3><div class="alt">Yerel departmanları ve vardiyayı yürütür</div></div><span class="et ' + (mudur ? 'iyi' : 'kotu') + '">' + (mudur ? 'Var' : 'Yok') + '</span></div>' +
    (mudur ? satir('Müdür', S.sorumlu.ad + ' · ' + tl(S.sorumlu.maas) + '/ay') + '<div class="butonlar"><button class="btn" data-act="mudurcikar" data-s="' + SUBE_CUR + '">Müdürü çıkar</button></div>'
      : '<div class="alt">Müdür adayları: ' + (S.mudurAdaylari || []).length + '</div><div class="butonlar"><button class="btn birincil" data-act="isealimsube" data-s="' + SUBE_CUR + '">İşe al ekranı</button></div>') + '</div>';
  return h;
}
function merkezOfisKarti() {
  const satir = (a, d, c) => '<div class="satir"><span>' + a + ' <span class="et">Merkez</span></span><b class="' + (c || '') + '">' + d + '</b></div>';
  const durum = id => { if (!ofisKurulu()) return ['Ofis kurulu değil', '']; const d = S.ofis.dep[id], l = merkezUzmanlar(id); return !d.acik ? ['Kapalı', ''] : l.length ? [l[0].ad + ' · sev. ' + l[0].seviye + (l.length > 1 ? ' +' + (l.length - 1) : ''), 'iyi'] : ['Uzman yok', 'sari']; };
  let h = '<div class="alt">Merkez departmanları firma genelinde ortaktır; şube ofisinde yalnızca görüntülenir. Değiştirmek için merkeze geç.</div>' +
    satir('Muhasebe ve kasa', tl(S.para) + ' · ' + S.cekler.length + ' çek', 'iyi') +
    satir('Muhasebe', durum('muhasebe')[0], durum('muhasebe')[1]) +
    satir('Genel müdür', S.gm ? S.gm.ad : 'Yok', S.gm ? 'iyi' : '') +
    satir('AR-GE', durum('arge')[0], durum('arge')[1]) +
    satir('Proje tasarım', durum('tasarim')[0], durum('tasarim')[1]) +
    satir('Dış ticaret', durum('disticaret')[0], durum('disticaret')[1]);
  return h + '<div class="butonlar"><button class="btn birincil" data-act="subegor" data-id="ana">Merkeze geç</button></div>';
}
const EKRAN_ADLARI = { atolye: 'Atölye', siparis: 'Siparişler', personel: 'Personel', magaza: 'Mağaza', ofis: 'Ofis', takvim: 'Takvim' };
function ekranHataHtml(e) {
  const ad = EKRAN_ADLARI[UI.sekme] || 'Ekran', msg = String((e && e.message) || e).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const sube = typeof subeVar === 'function' && subeVar() && SUBE_CUR !== 'ana';
  return '<div class="sayfa"><div class="kart"><div class="kart-ust"><h3>' + ad + ' açılamadı</h3><span class="et kotu">Hata</span></div>' +
    '<div class="alt kotu">' + ad + ' açılamadı: ' + msg + '</div><div class="alt">Hata, Ayarlar > Hata günlüğü\'ne kaydedildi. Kopyalayıp geliştiriciye iletebilirsin.</div>' +
    '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="hatakopya">Hata günlüğünü kopyala</button></div>' +
    '<div class="butonlar">' + (sube ? '<button class="btn" style="flex:1" data-act="subegor" data-id="ana">Merkeze geç</button>' : '') + '<button class="btn" style="flex:1" data-act="ayarac">Ayarlar</button><button class="btn" style="flex:1" data-act="sekme" data-s="atolye">Atölye</button></div></div></div>';
}
function ofisSayfa() {
  const cekler = S.cekler.slice().sort((a, b) => a.vade - b.vade).map(c => {
    const oran = cekKesintiOrani(c);
    return '<div class="satir" style="flex-wrap:wrap"><span>' + c.musteri + ' · ' + (c.vade - S.gun) + ' gün sonra</span><b>' + tl(c.tutar) + '</b>' +
      '<button class="btn kucuk" style="flex:1 1 100%" data-act="cekkirdir" data-id="' + c.id + '">Kırdır: ' + tl(c.tutar * (1 - oran)) + ' (kesinti %' + +(oran * 100).toFixed(1) + ')</button></div>';
  }).join('') || '<div class="alt">Bekleyen çek yok.</div>';
  const borclar = S.borclar.map(b => '<div class="satir"><span>' + b.ad + (b.tur === 'haci' || b.tur === 'servis' ? ' · gün ' + b.vade + "'de" : ' · ' + b.kalanTaksit + ' taksit kaldı' + (b.geciken ? ' · GECİKMİŞ ' + tl(b.geciken) : '')) + '</span><b>' + tl(b.tur === 'haci' || b.tur === 'servis' ? b.tutar : b.taksit) + (b.tur === 'kredi' ? '/ay' : '') + '</b></div>').join('');

  const toplamCek = S.cekler.reduce((t, c) => t + c.tutar, 0);
  const maas = S.personel.reduce((t, p) => t + maasEf(p), 0) + ekMaas();
  const destekSatir = stajDestegi() ? '<div class="kart"><div class="satir"><span>Staj desteği (okul protokolü, aylık)</span><b style="color:var(--iyi)">+' + tl(stajDestegi()) + '</b></div><div class="alt">Stajyer maaşlarının %50\'si karşılanıyor; maaş gününde yalnızca kalan ödenir.</div></div>' : '';
  const kasaIc = destekSatir + '<div class="sayilar"><div class="bilgi"><small>Kasa</small><b>' + tl(S.para) + '</b></div><div class="bilgi"><small>Teslim</small><b>' + S.istat.teslim + '</b></div><div class="bilgi"><small>Hurda</small><b>' + S.istat.hurda + '</b></div></div>' +
    (borclar ? '<div class="kart"><h3>Borçlar</h3>' + borclar + (S.maasOdenemedi ? '<div class="alt" style="color:var(--uyari)">Uyarı: geçen maaş günü ödeme karşılanamadı. Bir kez daha olursa atölye kapanır.</div>' : '') + '</div>' : '') +
    '<div class="kart"><div class="kart-ust"><h3>Bekleyen çekler</h3><b class="fiyat" style="font-size:15px">' + tl(toplamCek) + '</b></div>' + cekler + '</div>' +
    '<div class="kart ' + (S.hurdaci.aktif ? 'vurgulu' : '') + '"><div class="kart-ust"><h3>Hurdacı anlaşması</h3><span class="et ' + (S.hurdaci.aktif ? 'iyi' : '') + '">' + (S.hurdaci.aktif ? 'Aktif' : 'Yok') + '</span></div>' +
    '<div class="alt">Haftalık ' + tl(HURDACI_UCRET) + ' karşılığı hurdacı ' + HURDACI_GUN + ' günde bir gelir, kovayı boşaltır ve hurdayı ' + (HURDACI_FIYAT_CARPANI * 100) + '% fiyata alır (kova şu an ' + tl(S.kova * AYAR.kovaKgFiyat * HURDACI_FIYAT_CARPANI) + ').' + (S.hurdaci.aktif ? ' Sonraki ziyaret ' + Math.max(0, HURDACI_GUN - (S.gun - S.hurdaci.sonGel)) + ' gün sonra.' : '') + '</div>' +
    '<div class="butonlar"><button class="btn ' + (S.hurdaci.aktif ? 'tehlike' : 'birincil') + '" data-act="hurdaci">' + (S.hurdaci.aktif ? 'Anlaşmayı bitir' : 'Anlaş') + '</button></div></div>' +
    krediKarti() +
    '<div class="kart reklam-kart"><h3>Reklam ödülü</h3><div class="hak">Bugünkü hak: <b>' + reklamKalan('para') + '/' + REKLAM_LIMIT.para + '</b></div>' +
    '<div class="butonlar"><button class="btn ' + (reklamKalan('para') ? 'birincil' : 'pasif') + '" data-act="reklam" data-tip="para">Reklam izle: ' + tl(reklamPara('para')) + ' kazan</button></div>' +
    '<div class="alt">İsteğe bağlı. Reklam izlemeden de oyun oynanır.</div></div>' +
    '';
  const vardiyaIc = vardiyaAyarKarti() + fmOfisKarti() + sorumluOzet() + vardiyaCizelgeKarti() +
    '<div class="kart ' + (S.mesai.acik ? 'vurgulu' : '') + '"><div class="kart-ust"><h3>Akşam mesaisi</h3><span class="et ' + (S.mesai.acik ? 'sari' : '') + '">' + (S.mesai.acik ? 'AÇIK · ' + saatYaz(MESAI_BITIS) + '\'ye kadar' : 'Kapalı') + '</span></div>' +
    '<div class="alt">18:00-' + saatYaz(MESAI_BITIS) + ' arası makineler çalışır. Mesai ücreti saatlik maaşın ' + MESAI_UCRET_CARPANI + ' katı, ay sonu maaşa eklenir. Mesaide hata ihtimali biraz artar. ' + MORAL_ASIRI_MESAI_GUN + ' günden fazla üst üste mesai moral bozar, geç kalma ve hastalık artar; ' + MORAL_TOPARLANMA_GUN + ' gün mesaisiz geçince moral toparlanır.</div>' +
    '<div class="butonlar"><button class="btn ' + (S.mesai.acik ? 'tehlike' : 'birincil') + '" data-act="mesai">' + ik('ay') + (S.mesai.acik ? 'Mesaiyi kapat' : 'Mesaiyi aç') + '</button></div>' +
    '<div class="butonlar"><button class="btn ' + (S.mesai.acik ? '' : 'pasif') + '" data-act="patronmesai">' + (S.mesai.patron ? 'Patron da kalıyor (enerji -' + PATRON_MESAI_ENERJI + '/sa)' : 'Patron akşam eve gitsin') + '</button></div></div>' +
        hsMesaiKarti() +
    '<div class="kart vurgulu"><h3>Dinlen</h3><div class="alt">Günü bitirir, enerjiyi doldurur. Makineler çalışmaya devam eder.</div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="evegit">' + ik('ay') + 'Eve git, dinlen</button></div></div>' +
    '';
  const ayarIc = ayarlarKart();
  const bekliyor = S.buyume.bekliyor ? 'Büyüme kararı bekliyor' : '';
  const bolumler = [
    ['kasa', 'Kasa ve nakit', tl(S.para) + (S.cekler.length ? ' · ' + S.cekler.length + ' çek' : ''), kasaIc],
    ['vardiya', 'Vardiyalar', S.mesai.acik ? 'Mesai açık' : 'Mesai kapalı', vardiyaIc],
    ['dept', 'Departmanlar', bekliyor, buyumeKartlari() + ofisKartlari() + disHizmetKarti()],
    ['sira', 'Sıralama', siraOfisOzeti(), siraOfisKarti()],
    ['anadolu', AT_ADI, atOfisOzet(), atOfisKarti()],
    ['aturet', 'Tezgâh üretimi', S.at && S.at.tamam ? atUretimOzet() : '', S.at && S.at.tamam ? atUretimKarti() : ''],
    ['atsatis', 'Tezgâh satışı ve servis', S.at && S.at.tamam ? atSatisOzet() : '', S.at && S.at.tamam ? atSatisKarti() : ''],
    ['hediye', 'Hediyeler', hediyeYeniSayi() ? hediyeYeniSayi() + ' yeni' : 'Yok', hediyeOfisKarti()],
    ['gm', 'Genel müdür', S.gm ? S.gm.ad + (S.gm.oneriler.length ? ' · ' + S.gm.oneriler.length + ' öneri' : '') : (subeVar() ? 'Yok' : ''), gmOfisKarti()],
    ['isg', 'İş güvenliği', dukkanMu() ? '' : 'İSG %' + isgPuan(), dukkanMu() ? '' : isgOfisKarti()],
    ['dikey', 'Hedefler ve yatırımlar', dukkanMu() ? '' : (zorlukBekleyen() ? 'Karar bekliyor' : hedefListe().filter(x => x.ok).length + '/' + hedefListe().length), dukkanMu() ? '' : zorlukKarti() + hedefKarti() + dikeyKarti()],
    ['cam', 'CAM ve programlama', 'Arşiv ' + progArsivSay() + ' · ' + CAM_YAZ[camYazSev()].ad.split(' ')[0], camKarti()],
    ['harc', 'Büyüme ve yardım', dukkanMu() ? '' : harcSay() + '/' + HARC_SIRA.length, dukkanMu() ? '' : harcKarti()],
    ['tezgah', 'Tezgâh üreticisi', S.at && S.at.tamam ? atBayiSay() + ' bayi · ' + atBolgeSay() + ' bölge' : '', S.at && S.at.tamam ? tezgahKarti() : ''],
    ['kalite', 'Kalite ve belgeler', '', dukkanMu() ? '' : kdKarti() + kaliteSayfaKarti()],
    ['sube', 'Şubeler', subeVar() ? (S.subeler.liste.length + ' tesis') : '', subeSayfaKarti()],
    ['rapor', 'Raporlar', '', giderKarti() + daginiklikKarti()],
    ['ayar', 'Ayarlar', 'Sürüm ' + OYUN_SURUM.no, ayarIc]
  ];
  let liste = bolumler;
  if (subeVar()) {
    const ad = SUBE_CUR === 'ana' ? 'Merkez tesisi' : subeAd(SUBE_CUR) + ' şubesi';
    const k0 = tesisKarZarar(subeBul(SUBE_CUR));
    const ek = [['tesisbilgi', ad + ': kâr-zarar', 'Net ' + tlKisa(k0.net), tesisKarKarti(SUBE_CUR)], ['tesisler', 'Tesisler', S.subeler.liste.length + ' tesis', tesislerTablosu()]];
    if (SUBE_CUR !== 'ana') {
      const kal = ['vardiya', 'cam', 'sube', 'ayar'];
      liste = [ek[0], ['osb', osbAd(), osbOzet(), osbOfisKarti()], ['yerel', 'Yerel departmanlar', sehirMudurVar() ? 'Müdür var' : 'Müdür yok', yerelOfisKarti()], ['merkez', 'Merkez departmanları', 'Salt okunur', merkezOfisKarti()], ek[1]].concat(bolumler.filter(b => kal.includes(b[0])));
    } else liste = [ek[0], ek[1]].concat(bolumler);
  }
  return '<div class="sayfa"><div class="ofis-bas"><h2>Ofis</h2><button class="btn kucuk" style="margin-left:auto;margin-right:8px" data-act="takvimac">Takvim</button><button class="dugme-ayar" data-act="ayarac" aria-label="Ayarlar">' + ik('ayar') + '</button></div>' + ipucuKart('ofis') +
    tesisBanner() + danKarti() + camOneriKarti() + isAzKarti() + liste.filter(b => b[3]).map(b => akordiyon('ofis', b[0], b[1], b[2], b[3], b[0] === 'dept' && bekliyor)).join('') + '</div>';
}

// Akordiyon başlığı: sabit yükseklik; içerik yalnızca açıkken çizilir (açık/kapalı durumu hatırlanır)
function akordiyon(sayfa, id, baslik, ozet, icerik, vurgu) {
  const acik = !!(S.ayarlar.akor && S.ayarlar.akor[sayfa + '.' + id]);
  return '<div class="akor' + (acik ? ' acik' : '') + '"><button class="akor-bas" data-act="akor" data-k="' + sayfa + '.' + id + '"><b>' + baslik + '</b><span class="akor-oz' + (vurgu ? ' sari' : '') + '">' + ozet + '</span><i>' + (acik ? '▴' : '▾') + '</i></button>' +
    (acik ? '<div class="akor-ic">' + (sayfa === 'ofis' ? ipucuKart({ isg: 'isg', kalite: 'belge', sube: 'sube' }[id]) : '') + icerik + '</div>' : '') + '</div>';
}

// Banka kredisi: limit net varlığa göre, miktarı oyuncu seçer
function krediKarti() {
  const lim = krediLimit(), kul = krediKullanilan(), mus = krediMusait(), taksit = taksitToplami();
  const tur = UI.krediTur || 'isletme', T = KREDI_TURLERI[tur];
  const ay = T.vade.includes(UI.krediAy) ? UI.krediAy : T.vade[1];
  const adim = krediAdim(lim), guc = krediGucMax(tur, ay), max = Math.floor(Math.min(mus, guc) / adim) * adim;
  let tutar = max >= adim ? sinirla(Math.round((UI.krediTutar || max / 2) / adim) * adim, adim, max) : 0;
  const satir = (a, d, sinif) => '<div class="satir"><span>' + a + '</span><b class="' + (sinif || '') + '">' + d + '</b></div>';
  const faiz = krediFaizOran(tur), tk = tutar ? krediTaksitHesap(tur, tutar, ay) : 0;
  const krediler = S.borclar.filter(b => b.tur === 'kredi').map(b => '<div class="satir" style="flex-wrap:wrap"><span>' + b.ad + ' · ' + tl(b.tutar) + ' · ' + b.kalanTaksit + ' taksit kaldı' + (b.geciken ? ' · <b class="kotu">gecikmiş ' + tl(b.geciken) + ' (' + b.gecikme + '/' + KREDI_HACIZ_TAKSIT + ')</b>' : '') + '</span>' + (b.geciken && (b.yapilandi || 0) < 2 ? '<button class="btn kucuk" data-act="kredirestruct" data-id="' + b.id + '">Vadeyi uzat</button>' : '') + '<button class="btn kucuk" data-act="krediKapat" data-id="' + b.id + '">Kapat · ' + tl(b.taksit * Math.max(0, b.kalanTaksit) + (b.geciken || 0)) + '</button></div>').join('');
  return '<div class="kart"><div class="kart-ust"><h3>Banka kredisi</h3><span class="et ' + (S.itibar >= 60 ? 'iyi' : '') + '">Limit ' + tlKisa(lim) + '</span></div>' +
    satir('Kredi limiti', tl(lim)) + satir('Kullanılan kredi', tl(kul)) + satir('Müsait limit', tl(mus), mus ? 'iyi' : '') + satir('Aylık toplam taksit', tl(taksit)) +
    satir('Aylık net kâr (son 3 ay, taksit öncesi)', tl(aylikNetKar()), aylikNetKar() > 0 ? '' : 'kotu') +
    (function () { const r = krediRisk(tutar, tur, ay); return satir('Taksit / aylık kâr' + (tutar ? ' (bu kredi dahil)' : ''), (r.oran === Infinity ? '—' : '%' + Math.round(r.oran * 100)) + ' · ' + r.ad, r.renk); })() +
    (tutar && S.gun <= 180 ? '<div class="alt kotu">Yeni başlayan atölye için riskli: aylık taksit ' + tl(krediTaksitHesap(tur, tutar, ay)) + ', son ay kârın ' + tl(aylikNetKar()) + '.</div>' : '') +
    '<div class="alt">Güvenlik kuralı: toplam aylık taksit aylık net kârın %' + Math.round(KREDI_TAKSIT_KAR_ORAN * 100) + "'sini geçemez (<b class=\"iyi\">%30 altı yeşil</b>, <b class=\"sari\">%30-50 sarı</b>, üstü kırmızı: çekilemez).</div>" +
    (S.yatirimBakiye > 0 ? satir('Yatırım bakiyesi (sadece makine/tesis)', tl(S.yatirimBakiye), 'sari') : '') +
    '<div class="alt">Limit = (makineler + ekipman + kasa + bekleyen çekler − borçlar) × %40; itibar ve kalite belgeleri limiti artırır, faizi düşürür. Net varlık: ' + tl(krediNetVarlik()) + '.</div>' +
    '<div class="segment">' + Object.keys(KREDI_TURLERI).map(k => '<button data-act="kreditur" data-t="' + k + '" class="' + (tur === k ? 'secili' : '') + '">' + KREDI_TURLERI[k].ad.replace(' kredisi', '') + '</button>').join('') + '</div>' +
    '<div class="alt sabit2">' + T.aciklama + '</div>' +
    '<div class="segment">' + T.vade.map(v => '<button data-act="krediay" data-a="' + v + '" class="' + (ay === v ? 'secili' : '') + '">' + v + ' ay</button>').join('') + '</div>' +
    (tutar ? '<div class="kredi-sec"><div class="kart-ust"><span>Çekilecek tutar</span><b class="fiyat">' + tl(tutar) + '</b></div>' +
      '<input type="range" class="kredi-slider" data-kredi="1" min="' + adim + '" max="' + max + '" step="' + adim + '" value="' + tutar + '">' +
      '<div class="satir"><span>Aylık taksit (' + ay + ' ay)</span><b>' + tl(tk) + '</b></div><div class="satir"><span>Toplam geri ödeme</span><b>' + tl(tk * ay) + '</b></div><div class="alt">Aylık faiz %' + +(faiz * 100).toFixed(2) + ' (basit). Taksit ödenmezse %' + KREDI_GECIKME_FAIZ * 100 + ' gecikme faizi; ' + KREDI_HACIZ_TAKSIT + ' taksit ödenmezse banka bir makineye haciz koyar.</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="kredial" data-tur="' + tur + '" data-tutar="' + tutar + '" data-ay="' + ay + '">Krediyi al</button></div></div>'
      : '<div class="alt sabit2">' + (guc < KREDI_MIN && mus >= KREDI_MIN ? 'Geri ödeme gücü yetmiyor: mevcut taksitler ve aylık kâr bu krediye izin vermiyor.' : 'Şu an müsait kredi limiti yok' + (lim < KREDI_MIN ? ': varlıkların henüz düşük.' : ': mevcut krediler limiti dolduruyor.')) + '</div>') +
    (krediler ? '<div class="alt-baslik">Açık krediler</div>' + krediler : '') + '</div>';
}

function gunSuresiBlogu() {
  const dk = S.ayarlar.gunDk === 1 ? 1 : 2, ogr = S.gun <= GUN_OGRETICI;
  return '<div class="kart-ust" style="margin-top:10px"><b>Gün süresi (1x hız)</b><span class="et">' + (ogr ? '1 dk (öğretici)' : dk + ' dk') + '</span></div>' +
    '<div class="alt">Gerçek zamanda bir oyun günü. İlk ' + GUN_OGRETICI + ' gün otomatik 1 dakikadır, sonra buradaki seçim geçerli olur. 2x ve 3x buna göre hızlanır. Oyun kapalıyken en fazla 15 gün ilerler (30 dk), bu seçimden etkilenmez.</div>' +
    '<div class="butonlar"><button class="btn kucuk ' + (dk === 1 ? 'birincil' : '') + '" data-act="gunsure" data-dk="1">1 dk</button><button class="btn kucuk ' + (dk === 2 ? 'birincil' : '') + '" data-act="gunsure" data-dk="2">2 dk</button></div>';
}
function ayarlarKart() {
  return '<div class="kart"><h3>Ayarlar</h3>' + firmaAyarBlogu() + (typeof robotLimitSatiri === 'function' && (argeVar('robot') || robotSayisiTum()) ? robotLimitSatiri() : '') + hediyeKodSatiri() + hediyeKodBlogu() + '<div class="alt">Oyun otomatik kaydedilir.</div>' +
    '<div class="butonlar" style="margin-top:8px"><button class="btn" data-act="basarimac">Başarımlar (' + Object.keys(S.basarim.ac).length + '/' + BASARIMLAR.length + ')</button><button class="btn" data-act="yardimac">Yardım</button><button class="btn" data-act="ogrtekrar">Öğreticiyi tekrar göster</button></div>' +
    '<div class="kart-ust" style="margin-top:10px"><b>Uyarıları da ekranda göster</b><span class="et ' + (S.ayarlar.uyariEkranda ? 'sari' : '') + '">' + (S.ayarlar.uyariEkranda ? 'Açık' : 'Kapalı') + '</span></div>' +
    '<div class="alt">Kapalıyken ekranda sadece kritik olaylar çıkar; uyarılar zilde toplanır.</div>' +
    '<div class="butonlar"><button class="btn" data-act="uyariayar">' + (S.ayarlar.uyariEkranda ? 'Kapat' : 'Aç') + '</button></div>' +
    '<div class="kart-ust" style="margin-top:10px"><b>Otomatik nakit koruma</b><span class="et ' + (nakitKorumaAcik() ? 'iyi' : '') + '">' + (nakitKorumaAcik() ? 'Açık' : 'Kapalı') + '</span></div>' +
    '<div class="alt">Maaş gününe ' + MAAS_OTO_GUN + ' gün kala kasa yetmezse en kısa vadeli çekleri (kesintiyle) kendiliğinden kırdırır; 180. günden sonra gerekirse kısa vadeli kredi çeker, yatırımları erteler, iflasa bir adım kala acil makine satar; müdür varsa o yapar.</div>' +
    '<div class="butonlar"><button class="btn" data-act="nakitkoruma">' + (nakitKorumaAcik() ? 'Kapat' : 'Aç') + '</button></div>' +
    gunSuresiBlogu() + sesAyarKarti() + animAyarBlogu() +
    '<div class="kart-ust" style="margin-top:10px"><b>Sessiz mod</b><span class="et ' + (S.ayarlar.sessiz ? 'sari' : '') + '">' + (S.ayarlar.sessiz ? 'Açık' : 'Kapalı') + '</span></div>' +
    '<div class="alt">Açıkken yalnızca iflas riski, büyük proje teklifi ve onay isteyen büyük harcamalar pencere olur; gerisi zildeki kutuya yazılır. Kapalıyken de kritik pencere günde en çok ' + KRITIK_GUNLUK + ' kez açılır.</div>' +
    '<div class="butonlar"><button class="btn" data-act="sessizayar">' + (S.ayarlar.sessiz ? 'Kapat' : 'Aç') + '</button></div>' +
    (YAYIN_MODU ? '' : '<div class="kart-ust" style="margin-top:10px"><b>Kaydırma hata ayıklama</b><span class="et ' + (S.ayarlar.kayDebug ? 'sari' : '') + '">' + (S.ayarlar.kayDebug ? 'Açık' : 'Kapalı') + '</span></div>' +
    '<div class="alt">Açıkken ekranın köşesinde sekme, kaydırma konumu ve son ekran güncellemesinin sebebi görünür; 100 px üstü ani atlama kırmızı yanar.</div>' +
    '<div class="butonlar"><button class="btn" data-act="kaydebug">' + (S.ayarlar.kayDebug ? 'Kapat' : 'Aç') + '</button></div>') +
    kayitAktarBlogu() + yayinAyarBlogu() + hataKarti() +
    '<div class="butonlar"><button class="btn tehlike" data-act="yenioyun">Yeni oyun</button></div>' +
    '<div class="surum"><span>Sürüm ' + OYUN_SURUM.no + ' · ' + OYUN_SURUM.tarih + '</span><button class="btn" data-act="surumdenetle">Güncellemeyi denetle</button></div></div>';
}

// ---------------------------------------------------------------------
// Çizim: modal
// ---------------------------------------------------------------------
function modalIcerik() {
  const md = UI.modal;
  if (!md) return null;
  if (md.tip === 'isealim') return iaModal();
  const m = md.makineId ? makineBul(md.makineId) : null;
  let baslik = '', ic = '';
  if (md.tip === 'bildirim') {
    baslik = 'Bildirimler';
    const f = UI.bfiltre, tumSube = !subeVar() || UI.bsube === 'tum';
    const liste = S.bildirimler.filter(b => (f === 'tumu' || (f === 'uyari' ? b.sev === 1 : b.sev === 2)) && (tumSube || (b.sube || 'ana') === SUBE_CUR));
    const subeSeg = subeVar() ? '<div class="bfiltre"><button data-act="bsube" data-s="bu" class="' + (tumSube ? '' : 'secili') + '">Bu şube</button><button data-act="bsube" data-s="tum" class="' + (tumSube ? 'secili' : '') + '">Tüm şubeler</button></div>' : '';
    const sekme = [['tumu', 'Tümü'], ['uyari', 'Uyarılar'], ['kritik', 'Kritik']].map(([k, a]) => '<button data-act="bfiltre" data-f="' + k + '" class="' + (f === k ? 'secili' : '') + '">' + a + '</button>').join('');
    ic = subeSeg + '<div class="bfiltre">' + sekme + '</div>' +
      (okunmamis() ? '<button class="btn" data-act="hepsioku">Hepsini okundu yap</button>' : '') +
      (liste.length ? liste.map(b =>
        '<div class="bildirim s' + b.sev + (b.okundu ? '' : ' yeni') + '"><span class="b-ik">' + ik(BILDIRIM_IKON[b.sev]) + '</span><div><b>' + (subeVar() ? '<span class="et sube-et">' + subeAd(b.sube || 'ana') + '</span> ' : '') + b.metin.replace(/^\[[^\]]+\] /, '') + '</b>' + (b.ayrinti ? b.ayrinti.map(a => '<small>' + a + '</small>').join('') : '') + '<small>Gün ' + b.gun + ' · ' + saatYaz(b.saat) + '</small></div>' + (b.rk && reklamTeslimGecerli(b.rk) ? reklam2xDugme(b.rk) : '') + '</div>').join('')
        : '<div class="bos-mesaj">Bildirim yok.</div>');
  } else if (md.tip === 'firmaad') {
    baslik = 'Firma adı ve görünüm';
    if (!UI.firmaKurulum) { UI.modal = null; return null; }
    ic = firmaEditorIc();
  } else if (md.tip === 'hediye') {
    baslik = ik('hediye') + ' Hediye geldi!';
    ic = hediyeModalIc(md.id);
  } else if (md.tip === 'pdetay') {
    baslik = prDetayBaslik(md.k);
    ic = prDetayIc(md.k);
  } else if (md.tip === 'robotsinir') {
    baslik = 'Robotlu makine sınırı';
    ic = robotSinirModalIc();
  } else if (md.tip === 'muze') {
    baslik = md.tur === 'defter' ? 'Babanın defteri' : md.tur === 'koy' ? 'Müzeye koy' : 'Babamın tezgâhı';
    ic = muzeModalIc(md);
  } else if (md.tip === 'hamza') {
    baslik = 'Stajyer sorumlusu';
    ic = hamzaModalIc();
  } else if (md.tip === 'attoren') {
    baslik = AT_ADI;
    ic = atTorenIc();
  } else if (md.tip === 'sirayil') {
    baslik = 'Yıl sonu töreni';
    ic = siraTorenIc();
  } else if (md.tip === 'kopya') {
    baslik = 'Makine parkı kopyala';
    ic = kopyaModalIc();
  } else if (md.tip === 'basarimlar') {
    baslik = 'Başarımlar';
    ic = basarimEkrani();
  } else if (md.tip === 'maasuyari') {
    baslik = 'Maaş günü uyarısı';
    ic = maasUyariIc();
  } else if (md.tip === 'tamirkarar') {
    baslik = 'Tamir kararı';
    ic = tamirKararIc(m);
  } else if (md.tip === 'cokariza') {
    baslik = 'Çok arıza yapan makine';
    ic = cokArizaIc(S.olaylar[0] || {});
  } else if (md.tip === 'yardim') {
    baslik = 'Yardım';
    ic = yardimIc();
  } else if (md.tip === 'vardiyaayar') {
    baslik = 'Vardiya ayarları';
    ic = vardiyaAyarKarti() + '<button class="btn" data-act="modalkapat">Kapat</button>';
  } else if (md.tip === 'ayarlar') {
    baslik = 'Ayarlar';
    ic = ayarlarKart() + '<button class="btn" data-act="modalkapat">Kapat</button>';
  } else if (md.tip === 'defter') {
    baslik = 'Babanın defteri';
    const ipuclari = DEFTER_IPUCLARI.filter(i => i.kosul(S));
    const notlar = DEFTER_NOTLARI.filter(n => n.gun <= S.gun).concat(atDefterEk()).reverse();
    ic = (ipuclari.length ? ipuclari.map(i => '<div class="defter-ip"><b>' + i.ad + '</b>' + i.metin + '</div>').join('') : '<div class="bos-mesaj">Şimdilik söyleyecek yeni bir şey yok. İşine bak.</div>') +
      '<div class="alt-baslik">Hatıra notları</div>' + notlar.map(n => n.git ? '<div class="defter-not tikla" data-act="defterbolum" data-k="' + n.git + '">' + n.metin + '<div class="alt" style="font-style:normal;color:var(--vurgu)">Anadolu Tezgâh bölümünü aç ›</div></div>' : '<div class="defter-not">' + n.metin + '</div>').join('');
  } else if (md.tip === 'uc' && m) {
    baslik = 'Uç değiştir';
    ic = Object.entries(UCLAR).map(([tur, u]) =>
      '<button class="secenek ' + (S.stok[tur] ? '' : 'pasif') + '" data-act="ucsec" data-tur="' + tur + '"><div><b>' + u.ad + '</b><small>' + u.aciklama + '</small></div><b>Stok: ' + S.stok[tur] + '</b></button>').join('') +
      '<div class="alt">Uç yoksa Mağaza\'dan al. Değiştirmek 1 saat sürer ve biraz enerji harcar.</div>';
  } else if (md.tip === 'operator' && m) {
    baslik = 'Operatör ata';
    ic = S.personel.filter(p => opTornaUyum(p, m)).map(p => {
      const x = S.makineler.find(q => q.operatorId === p.id || q.geceOperatorId === p.id);
      const secili = m.operatorId === p.id || m.geceOperatorId === p.id;
      return '<button class="secenek ' + (secili ? 'secili' : '') + '" data-act="opsec" data-id="' + p.id + '"><div><b>' + p.ad + '</b><small>' + (p.vardiya === 'gece' ? 'GECE · ' : '') + (p.gorev !== 'Operatör' ? p.gorev + ' · ' : '') + 'Seviye ' + p.seviye + ' · ' + OZELLIKLER[p.ozellik].ad + (makineDef(m).uzman && p.gorev !== UZMAN_GOREV ? ' · bu tezgâhı kullanamaz' : '') + (x && x.id !== m.id ? ' · şu an ' + x.ad : '') + '</small></div><b>' + (secili ? 'Atandı' : '') + '</b></button>';
    }).join('') + (m.operatorId ? '<button class="secenek" data-act="opsec" data-id="0"><b>Gündüz operatörünü çıkar</b></button>' : '') + (m.geceOperatorId ? '<button class="secenek" data-act="opsec" data-id="0" data-gece="1"><b>Gece operatörünü çıkar</b></button>' : '') + '<div class="alt">Gündüz vardiyasındaki kişi gündüz, gece vardiyasındaki kişi gece slotuna atanır (vardiyayı Personel ekranından değiştirirsin).</div>';
  } else if (md.tip === 'program' && m) {
    baslik = 'Program yükle';
    const bekleyen = S.siparisler.aktif.filter(o => !o.makineId);
    if (m.siparisId) ic = '<div class="bos-mesaj">Bu makinede zaten bir iş var. Bitince yenisini yükleyebilirsin.</div>';
    else if (S.patron.gorev && !camciBos()) ic = '<div class="bos-mesaj">CAM masası meşgul. Programın bitmesini bekle.</div>';
    else ic = (bekleyen.length ? bekleyen.map(o => '<button class="secenek" data-act="progsec" data-id="' + o.id + '"><div><b>' + o.parca + ' × ' + o.adet + '</b><small>' + o.musteri + ' · ' + (o.sonGun - S.gun) + ' gün kaldı · yazma ' + progYaz(o.prog * camCarpani()) + '</small></div><b>' + programEnerji(o) + ' enerji</b></button>').join('')
      : '<div class="bos-mesaj">Programı bekleyen sipariş yok. Önce Siparişler\'den bir iş kabul et.</div>') +
      '<div class="alt">Program yazmak zaman ve patron enerjisi harcar. Enerji %20\'nin altındayken hata çıkabilir.</div>';
  } else if (md.tip === 'talas') {
    baslik = 'Talaş ve temizlik';
    const kap = kovaKapasite(), yer = Math.round(S.yer || 0);
    const temizlenebilir = yer >= 1 && !S.temizlik;
    const kim = S.temizlik ? (S.temizlik.kim === 'patron' ? 'Patron' : (personelBul(S.temizlik.kim) || {}).ad) : '';
    ic = '<div class="kart"><h3>Kova</h3><div class="satir"><span>Doluluk</span><b>' + Math.round(S.kova) + ' / ' + kap + ' birim (%' + kovaYuzde() + ')</b></div>' +
      '<div class="satir"><span>Hurdacıya değeri</span><b>' + tl(S.kova * AYAR.kovaKgFiyat) + '</b></div>' +
      '<div class="alt">Kova dolunca makineler durmaz ama talaş yere dökülür ve ziyan olur.</div>' +
      '<button class="btn ' + (S.kova >= 0.1 * kap ? 'birincil' : 'pasif') + '" data-act="kovasat">Kovayı boşalt ve sat</button></div>' +
      '<div class="kart"><h3>Zemin: ' + kirlilikAd() + '</h3><div class="satir"><span>Yerdeki talaş</span><b>' + yer + ' birim</b></div>' +
      '<div class="alt">Zemin kirlendikçe moral düşer, iş kazası ihtimali artar (kazada operatör 1-2 gün rapor alır) ve makineler çabuk yıpranır. Yerdeki talaş satılamaz.</div>' +
      (S.temizlik ? '<div class="defter-ip"><b>Temizlik sürüyor</b>' + kim + ' zemini temizliyor, bu saat başka iş yapamaz.</div>' : '') +
      (yer < 1 ? '<div class="alt">Zemin temiz.</div>' : '') +
      (temizlenebilir ? '<div class="alt-baslik">Temizle (1 saat sürer)</div>' +
        '<button class="secenek" data-act="temizle" data-kim="patron"><div><b>Patron temizlesin</b><small>Bu sırada CAM işi ve makine işleri yapılamaz</small></div><b>' + TEMIZLIK_ENERJI + ' enerji</b></button>' +
        S.personel.filter(p => operatorHazir(p)).map(p => '<button class="secenek" data-act="temizle" data-kim="' + p.id + '"><div><b>' + p.ad + ' temizlesin</b><small>' + (S.makineler.some(m => m.operatorId === p.id) ? 'Makinesi 1 saat durur' : 'Boşta') + '</small></div></button>').join('') : '') + '</div>';
  } else if (md.tip === 'gecesoru' || md.tip === 'gecekur') {
    baslik = 'Gece vardiyası';
    ic = geceKurIc(md.tip === 'gecesoru');
  } else if (md.tip === 'nakituyari') {
    baslik = 'Nakit sıkışıyor';
    ic = nakitModalIc();
  } else if (md.tip === 'maasemniyet') {
    const o = S.olaylar[0] || {};
    baslik = 'Maaş günü uyarısı';
    ic = '<div class="defter-ip"><b>Maaş gününe ' + maasaKalan() + ' gün: nakit yetmiyor</b>Kasa ' + tl(S.para) + ' + maaş gününe kadar vadesi gelen çekler ' + tl(o.cek || 0) + ' ile maaş + kira + taksit (' + tl(o.gerek || 0) + ') karşılanmıyor. Eksik: <b class="kotu">' + tl(maasAcik()) + '</b>.</div>' +
      '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="maasekcek">Çek kırdır</button></div>' +
      '<div class="butonlar"><button class="btn" style="flex:1" data-act="maasekkredi">Kısa vadeli kredi (6 ay)</button></div>' +
      '<div class="butonlar"><button class="btn" style="flex:1" data-act="maasekpesin">Peşin iş ağırlığını artır</button></div>' +
      '<div class="butonlar"><button class="btn" style="flex:1" data-act="modalkapat">Şimdi değil</button></div>' +
      '<div class="alt">' + (nakitKorumaAcik() ? 'Otomatik nakit koruma açık: maaşa ' + MAAS_OTO_GUN + ' gün kala hâlâ eksik varsa en kısa vadeli çekler kendiliğinden kırdırılır.' : 'Otomatik nakit koruma kapalı (Ofis > Ayarlar).') + '</div>';
  } else if (md.tip === 'makineoneri') {
    const o = S.olaylar[0] || {}, d = MAKINELER[o.makine] || { ad: '?' }, yon = (typeof fabrikaMuduru === 'function') ? fabrikaMuduru() : null;
    baslik = 'Yeni makine önerisi';
    ic = '<div class="defter-ip"><b>' + (yon ? (yon.unvan || 'Müdür') + ' ' + yon.ad : 'Babanın defteri') + ': yeni makine alalım</b>İş kuyruğunda ' + (o.bek || 0) + ' bekleyen iş var, makineler %' + Math.round((o.doluluk || 0) * 100) + ' dolu. <b>' + d.ad + '</b> (' + tl(o.fiyat || 0) + ') yaklaşık <b>' + Math.max(1, Math.round(o.ay || 0)) + ' ayda</b> kendini öder (aylık net katkı ~' + tl(o.net || 0) + ').</div>' +
      '<div class="butonlar">' + (o.kasaOk ? '<button class="btn birincil" style="flex:1" data-act="makineonerial" data-k="0">Kasadan al</button>' : '') +
      (o.krediOk ? '<button class="btn ' + (o.kasaOk ? '' : 'birincil') + '" style="flex:1" data-act="makineonerial" data-k="1">Yatırım kredisiyle · ' + tl(o.taksit || 0) + '/ay</button>' : '') + '</div>' +
      '<div class="butonlar"><button class="btn" style="flex:1" data-act="modalkapat">Şimdi değil</button></div>';
  } else if (md.tip === 'kredirestruct') {
    const o = S.olaylar[0] || {}, b = S.borclar.find(x => x.id === o.kredi);
    baslik = 'Kredi yapılandırma';
    if (!b) ic = '<div class="alt">Bu kredi artık açık değil.</div><button class="btn" data-act="modalkapat">Tamam</button>';
    else { const H = krediYapilandirHesap(b); ic = '<div class="defter-ip"><b>Banka vade uzatmayı öneriyor</b>' + b.ad + ' taksidini ödeyemedin (gecikmiş ' + tl(b.geciken) + '). Banka kalan borcu (' + tl(H.P) + ') ' + H.ay + ' aya yayabilir: aylık taksit ' + tl(b.taksit) + ' yerine <b>' + tl(H.taksit) + '</b>. Faiz biraz artar (toplam geri ödeme ' + tl(H.taksit * H.ay) + '). Reddedersen 3 taksit ödenmezse banka makineye haciz koyar.</div>' +
      '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="kredirestruct" data-id="' + b.id + '">Vadeyi uzat</button><button class="btn" style="flex:1" data-act="modalkapat">Şimdi değil</button></div>'; }
  } else if (md.tip === 'donemfuar') {
    const o = S.olaylar[0] || {};
    baslik = 'Sanayi fuarı daveti';
    ic = '<div class="defter-ip"><b>Fuara katılalım mı?</b>Bölgedeki sanayi fuarından davet geldi. Katılım ücreti ' + tl(o.ucret || 0) + '; fuardan sonra yeni müşterilerden birkaç teklif gelir.</div>' +
      '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="donemfuarevet">Katıl · ' + tl(o.ucret || 0) + '</button><button class="btn" style="flex:1" data-act="modalkapat">Bu sefer değil</button></div>';
  } else if (md.tip === 'gecekapatsor') {
    const o = S.olaylar[0] || {};
    baslik = 'Gece vardiyası';
    ic = '<div class="defter-ip"><b>Gece vardiyasını kapatalım mı?</b>Son ' + GECE_ZARAR_GUN + ' günde gece vardiyası yaklaşık <b class="kotu">' + tl(-(o.net || 0)) + '</b> zarar ettirdi (kazanç ' + tl(o.kazanc || 0) + ', gece maaşları ' + tl(o.maas || 0) + '). Bekleyen iş azsa gece kadrosu kendini çıkarmaz.</div>' +
      '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="gecekapatevet">Evet, kapat</button><button class="btn" style="flex:1" data-act="modalkapat">Böyle devam</button></div>';
  } else if (md.tip === 'gecesonuc') {
    baslik = 'Gece vardiyası';
    ic = '<div class="defter-ip"><b>' + (md.ok ? 'Kuruldu' : 'Kurulamadı') + '</b>' + md.metin + '</div><div class="butonlar"><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
  } else if (md.tip === 'serikabul') {
    const t = S.siparisler.teklif.find(x => x.id === md.id);
    baslik = 'Seri işi kabul et';
    if (!t) ic = '<div class="bos-mesaj">Teklif artık yok.</div>';
    else {
      const b = seriFiksturBilgi(t);
      ic = '<div class="defter-ip"><b>' + t.parca + ' · ' + t.musteri + '</b>Seri iş fikstür ister. Kabul edersen fikstür hemen yaptırılır ve ücreti kasadan düşer.</div>' +
        '<div class="satir"><span>Fikstür ücreti</span><b>' + tl(b.ucret) + '</b></div><div class="satir"><span>Fikstür süresi</span><b>' + b.sure + ' gün' + (b.kalipci ? ' (kalıphane)' : '') + '</b></div>' +
        '<div class="satir"><span>Kasan</span><b class="' + (b.yeter ? '' : 'kotu') + '">' + tl(S.para) + '</b></div>' +
        (b.yeter ? '' : '<div class="alt kotu">Kasa fikstür için yetmiyor; iş kabul edilir ama fikstürü sonra yaptırman gerekir.</div>') +
        '<div class="butonlar"><button class="btn birincil" data-act="serikabulonay" data-id="' + t.id + '">Kabul et</button><button class="btn" data-act="modalkapat">Vazgeç</button></div>';
    }
  } else if (md.tip === 'isgdenetim') {
    baslik = 'İş müfettişi denetimi';
    ic = S.olaylar[0] ? isgDenetimModal(S.olaylar[0]) : '<div class="bos-mesaj">Sonuç yok.</div>';
  } else if (md.tip === 'trafo') {
    baslik = 'Ek trafo';
    ic = trafoModalIc();
  } else if (md.tip === 'mezun') {
    const o = S.olaylar[0] || {};
    const st = S.stajyerler.find(x => x.id === o.id);
    baslik = 'Staj bitti';
    if (!st) ic = '<div class="bos-mesaj">Stajyer artık yok.</div>';
    else {
      const sv = stajMezunSeviye(st), mm = stajMezunMaas(st);
      ic = '<div class="defter-ip"><b>Mezun oldu</b>' + st.ad + ' 6 aylık stajını tamamladı. Mezun oldu, işe almak ister misin?</div>' +
        '<div class="satir"><span>Tecrübesi</span><b>Seviye ' + sv + '</b></div><div class="satir"><span>Maaşı</span><b>' + tl(mm) + '/ay <small>(piyasadan %15 düşük)</small></b></div>' +
        '<div class="satir"><span>Sadakati</span><b>Yüksek</b></div>' + (fabrikaMuduru() ? '<div class="alt"><b>' + fabrikaMuduru().ad + '</b> önce yedek operatör olarak almayı öneriyor.</div>' : '') + '<div class="alt">İşe alırsan tecrübesiyle operatör olarak devam eder; atölyeye bağlı, başka firmaya geçme ihtimali düşük.</div>' +
        '<div class="butonlar"><button class="btn birincil" data-act="mezunal">İşe al</button><button class="btn" data-act="modalkapat">Hayır</button></div>';
    }
  } else if (md.tip === 'kurallar') {
    const sr = (md.sr && S.sorumlu2 && S.sorumlu2.id === md.sr) ? S.sorumlu2 : S.sorumlu, k = srKural(sr);
    const hh = sr === S.sorumlu2 ? '2' : '1';
    baslik = 'Sorumlu kuralları';
    const dg = (a, v, ad, sec) => '<button class="' + (sec ? 'secili' : '') + '" data-act="kural" data-h="' + hh + '" data-a="' + a + '" data-d="' + v + '">' + ad + '</button>';
    const ac = (a, ad, acik, not) => '<button class="secenek ' + (acik ? 'secili' : '') + '" data-act="kural" data-h="' + hh + '" data-a="' + a + '"><div><b>' + ad + '</b><small>' + not + '</small></div><b>' + (acik ? 'Evet' : 'Hayır') + '</b></button>';
    if (!sr) ic = '<div class="bos-mesaj">Vardiya sorumlun yok.</div>';
    else ic = (S.sorumlu2 ? '<div class="alt-baslik" style="margin:0">' + sr.ad + ' · kendi kuralları</div><div class="butonlar"><button class="btn kucuk" style="flex:1" data-act="kuralkopya" data-k="' + hh + '">Kurallarımı ' + (hh === '2' ? S.sorumlu.ad : S.sorumlu2.ad) + "'e kopyala</button></div>" : '') + '<div class="alt">' + sr.ad + ' siparişleri bu kurallara göre alır. Tahmini kâr = fiyat − malzeme − uç aşınması − işçilik (çoğu iş %30-55 arasındadır). Tecrübesiz olduğu için arada kurala uymayabilir.</div>' +
      '<div class="satir"><span>En düşük kâr oranı</span><b>%' + k.minKar + '</b></div>' +
      '<div class="segment"><button data-act="kural" data-h="' + hh + '" data-a="minKar" data-d="-5">-5</button><button data-act="kural" data-h="' + hh + '" data-a="minKar" data-d="5">+5</button></div>' +
      '<div class="satir"><span>Ödeme tercihi</span></div>' +
      '<div class="segment">' + dg('odeme', 'pesin', 'Sadece peşin', k.odeme === 'pesin') + dg('odeme', 'cek', 'Çek kabul', k.odeme === 'cek') + '</div>' +
      (k.odeme === 'cek' ? '<div class="satir"><span>En uzun vade</span></div><div class="segment">' + [30, 60, 90].map(v => dg('vade', v, v + ' gün', k.vade === v)).join('') + '</div>' : '') +
      ac('acil', 'Acil işler alınsın', k.acil, 'Acil işler %25 fazla öder ama zaman kısıtlıdır') +
      ac('kovaStajyer', 'Kova dolunca stajyer boşaltsın', k.kovaStajyer, 'Atölyede stajyer varsa kovayı satar') +
      ac('mesai', 'Gerekirse akşam mesaisi açsın', k.mesai, 'Teslim yaklaşınca mesaiyi o açar') +
      (S.dokum ? ac('dokumSorumlu', 'Dökümhane işlerini sorumlu yönetsin', k.dokumSorumlu, 'Uygun döküm siparişini alır, boşken kendi ham parçanı döker') : '') +
      ac('bakimSorumlu', 'Bakımları sorumlu planlasın', k.bakimSorumlu, 'Bakımı boş ana denk getirir, küçük arızaları kendisi çözer') +
      ac('programSorumlu', 'Programları sorumlu yazsın', k.programSorumlu, k.programSorumlu ? 'Sen karışmazsın; CAM becerisi ' + sr.cam + '/5' : 'Programı sen yüklersin (bana bırak)') +
      '<div class="butonlar"><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
  } else if (md.tip === 'proje') {
    baslik = 'Büyük proje teklifi';
    const t = S.projeTeklif;
    if (!t) ic = '<div class="bos-mesaj">Bu teklif artık geçerli değil.</div>';
    else {
      const an = projeAnaliz(t);
      const riskAd = { yuksek: 'Kaybedebilirsin', orta: 'Küsebilir', dusuk: 'Sorun yok' };
      ic = '<div class="defter-ip"><b>' + t.musteri + '</b>' + t.adet + ' adet ' + t.parca + ' istiyor: ' + tl(t.fiyat) + ', ' + t.sure + ' günde teslim. Bu teklifi sorumlu bile kabul edemez, karar senin.</div>' +
        '<div class="satir"><span>Tahmini kâr</span><b class="' + (an.kar > 0 ? 'iyi' : 'kotu') + '">' + tl(an.kar) + ' (%' + Math.round(an.karOran) + ')</b></div>' +
        '<div class="alt">Malzeme ' + tl(an.malzeme) + ' · uç ' + tl(an.uc) + ' · işçilik ' + tl(an.iscilik) + '</div>' +
        '<div class="satir"><span>Makineler</span><b>' + (an.yetmez ? 'Yetişmez!' : 'Makinelerin ~%' + Math.round(an.yukOran * 100) + ' kadarı') + '</b></div>' +
        an.dolu.map(d => '<div class="alt">' + d.ad + ': ~' + d.gun + ' gün dolu' + (d.tam ? '' : ' (kısmen)') + '</div>').join('') +
        (an.yetmez ? '<div class="alt kotu">Bütün makineler projeye ayrılsa bile ~' + an.tamGun + ' gün sürer, ' + t.sure + ' günde yetişmez. Yeni makine, mesai ya da fason gerekir.</div>' : '') +
        '<div class="satir"><span>Bekleyecek düzenli müşteriler</span><b>' + (an.musteriler.length ? '' : 'yok') + '</b></div>' +
        an.musteriler.map(c => '<div class="alt">' + c.ad + ' · memnuniyet %' + c.memnun + ' · ' + riskAd[c.risk] + '</div>').join('') +
        '<div class="satir"><span>Ödeme planı</span><b></b></div>' +
        '<div class="alt">Avans (%' + Math.round(PROJE_AVANS * 100) + '): ' + tl(an.avans) + ' · ara ödemeler: ' + an.ara.map(a => '%' + Math.round(a.esik * 100) + ' teslimde ' + tl(a.tutar)).join(', ') + ' · sonunda ' + tl(an.son) + '</div>' +
        '<div class="alt">Gecikmede günlük ceza ' + tl(an.cezaGun) + '.</div>' +
        (projeEngel() ? '<div class="alt kotu">' + projeEngel() + '</div>' : '') +
        (kdYumUyari(t) ? '<div class="alt kotu">' + kdYumUyari(t) + ' (her parti %5 düşük ödenir, kaçak riski artar). Ofis > Kalite.</div>' : '') +
        '<button class="secenek' + (projeEngel() ? ' pasif' : '') + '" data-act="projekarar" data-s="kabul"><div><b>Kabul et</b><small>' + (projeEngel() ? (kopruEngel(t) ? ((t && t.kopru && !kopruVar()) ? 'Köprülü tezgâh yok: kabul edilemez' : 'Kalite cihazı yok: kabul edilemez') : 'Kalıpçı yetersiz: kabul edilemez') : 'Avans ' + tl(an.avans) + ' hemen kasaya girer') + '</small></div></button>' +
        '<button class="secenek ' + (t.pazarlik ? 'pasif' : '') + '" data-act="projekarar" data-s="pazpara"><div><b>Pazarlık: daha fazla para</b><small>' + (t.pazarlik ? 'Pazarlık yapıldı' : 'Fiyatı %8-15 artırmayı dene (red riski var)') + '</small></div></button>' +
        '<button class="secenek ' + (t.pazarlik ? 'pasif' : '') + '" data-act="projekarar" data-s="pazsure"><div><b>Pazarlık: daha fazla süre</b><small>' + (t.pazarlik ? 'Pazarlık yapıldı' : 'Süreyi %15-25 uzatmayı dene') + '</small></div></button>' +
        '<button class="secenek ' + (t.kismen ? 'pasif' : '') + '" data-act="projekarar" data-s="kismen"><div><b>Kısmen al (adedin yarısı)</b><small>' + (t.kismen ? 'Denendi' : 'Yarı adet, yarı fiyat, daha kısa süre') + '</small></div></button>' +
        '<button class="secenek" data-act="projekarar" data-s="red"><div><b>Reddet</b><small>Teklif başka atölyeye gider</small></div></button>' +
        '<div class="alt">Pencereyi kapatırsan teklif ' + Math.max(0, t.bitis - S.gun) + ' gün daha bekler (Siparişler sekmesi).</div>';
    }
  } else if (md.tip === 'danonay') {
    const dm = danModal(); baslik = dm.baslik; ic = dm.ic;
  } else if (md.tip === 'fazlaonay') {
    const o = S.olaylar[0] || {};
    baslik = 'Yönetimin önerisi';
    const ad = (o.ids || []).map(id => personelBul(id)).filter(Boolean).map(p => p.ad);
    ic = '<div class="defter-ip"><b>' + ad.length + ' kişi fazla, çıkarılsın mı?</b>' + ad.join(', ') + '</div><div class="satir"><span>Tahmini tazminat</span><b>' + tl(o.tutar || 0) + '</b></div><div class="alt">' + tl(TAZMINAT.YONETIM_ONAY) + ' üstü tazminat olduğu için yönetim kendi başına çıkarmaz.</div>' +
      '<div class="butonlar"><button class="btn tehlike" data-act="fazlaonayla">Onayla</button><button class="btn" data-act="fazlakalsin">Şimdilik kalsın</button></div>';
  } else if (md.tip === 'personelonay') {
    const o = S.olaylar[0] || {};
    baslik = 'Personel kararı onayı';
    ic = !o.k ? '<div class="bos-mesaj">Karar artık geçerli değil.</div>' : '<div class="defter-ip"><b>' + o.k.kim.unvan + ' ' + o.k.kim.ad + ' onay istiyor</b>' + o.k.metin + '.</div>' +
      '<div class="satir"><span>Sınır aşımı</span><b>' + o.sebep + '</b></div><div class="satir"><span>Maliyet</span><b>' + tl(o.k.maliyet) + '</b></div><div class="satir"><span>Kasa</span><b>' + tl(S.para) + '</b></div>' +
      '<button class="secenek" data-act="personelonay" data-s="evet"><div><b>Onayla</b><small>Sorumlu kararı uygular</small></div></button>' +
      '<button class="secenek" data-act="personelonay" data-s="hayir"><div><b>Reddet</b><small>Birkaç gün aynı öneriyi sormaz</small></div></button>';
  } else if (md.tip === 'subesec') {
    baslik = 'Şube seç';
    ic = subeSecModal();
  } else if (md.tip === 'denetimsonuc') {
    const o = S.olaylar[0];
    baslik = !o ? 'Denetim' : o.tur === 'musteri' ? 'Müşteri denetimi' : o.tur === 'gozetim' ? 'Gözetim denetimi' : 'Denetim sonucu';
    ic = o ? denetimSonucIcerik(o) : '<div class="bos-mesaj">Sonuç yok.</div>';
  } else if (md.tip === 'kalipuyari') {
    const o = S.olaylar[0] || {};
    baslik = 'Proje gecikme uyarısı';
    ic = '<div class="defter-ip"><b>' + (S.kalipSor ? S.kalipSor.ad : 'Kalıphane') + ' uyarıyor</b>' + (o.parca || 'Kalıp projesi') + ' yaklaşık ' + o.gec + ' gün gecikebilir. Akşam mesaisi açalım mı?</div>' +
      '<button class="secenek" data-act="kalipuyari" data-s="mesai"><div><b>Mesaiyi aç</b><small>Mesai ücreti saatlik maaşın ' + MESAI_UCRET_CARPANI + ' katı, ay sonu maaşa eklenir</small></div></button>' +
      '<button class="secenek" data-act="kalipuyari" data-s="red"><div><b>Böyle devam</b><small>Gecikme cezası riski sürer</small></div></button>';
  } else if (md.tip === 'servis') {
    const o = S.olaylar[0] || {};
    const mk = makineBul(o.makineId);
    baslik = 'Servis onayı';
    if (!mk || mk.arizaTur !== 'ariza' || !mk.arizaDetay) ic = '<div class="bos-mesaj">Makine artık arızalı değil.</div>';
    else {
      const det = mk.arizaDetay, ucuz = Math.round(det.ucret * UCUZ_SERVIS_UCRET / 50) * 50;
      ic = '<div class="defter-ip"><b>' + mk.ad + ' durdu</b>' + ilgi(kisaAd(mk)) + ' ' + det.ad + ' gitti. Servis ' + tl(det.ucret) + ' istiyor. Onaylıyor musun?</div>' +
        '<div class="satir"><span>Kasa</span><b>' + tl(S.para) + '</b></div>' +
        '<button class="secenek" data-act="servis" data-s="onay"><div><b>Onayla · ' + tl(det.ucret) + '</b><small>Servis hemen gelir, makine birkaç saatte çalışır</small></div></button>' +
        '<button class="secenek" data-act="servis" data-s="ucuz"><div><b>Ucuz servis ara · ' + tl(ucuz) + '</b><small>' + UCUZ_SERVIS_GUN + ' gün sürer ve %' + Math.round(UCUZ_SERVIS_BASARISIZ * 100) + ' ihtimalle işi tam yapamaz</small></div></button>' +
        '<button class="secenek" data-act="servis" data-s="bekle"><div><b>Bekle</b><small>Makine durur; yarın yine sorulur</small></div></button>' +
        '<div class="alt">Pencereyi kapatmak beklemek sayılır.</div>';
    }
  } else if (md.tip === 'zamtoplu') {
    baslik = 'Bu ayın zam talepleri';
    const liste = zamListe().map(z => ({ z, b: zamBilgi(z) })).filter(x => x.b);
    UI.zamSecim = UI.zamSecim || {};
    const sec = z => UI.zamSecim[z.id] || 'az';
    let ek = 0;
    const satirlar = liste.map(({ z, b }) => {
      const s = sec(z), oran = s === 'tam' ? ZAM_TAM : s === 'az' ? ZAM_AZ : 0;
      ek += Math.round(b.maas * oran / 100) * 100;
      const dugme = (k, ad) => '<button class="btn kucuk' + (s === k ? ' birincil' : '') + '" style="flex:1" data-act="zamsec" data-id="' + z.id + '" data-s="' + k + '">' + ad + '</button>';
      return '<div class="kart"><div class="satir"><span><b>' + b.ad + '</b> · ' + (b.kurs ? '5 eksen operatörü' : 'seviye ' + b.seviye) + '</span><b>' + tl(b.maas) + '</b></div>' +
        '<div class="butonlar">' + dugme('tam', 'Zam %' + Math.round(ZAM_TAM * 100)) + dugme('az', 'Biraz %' + Math.round(ZAM_AZ * 100)) + dugme('red', 'Reddet') + '</div></div>';
    }).join('');
    ic = '<div class="alt">Seviye atlayan çalışanların zam talepleri ayda bir burada toplanır. Reddedilen çalışanın morali ve sadakati düşer.</div>' + (satirlar || '<div class="bos-mesaj">Bekleyen talep yok.</div>') +
      '<div class="satir"><span>Aylık ek maaş yükü</span><b>' + tl(ek) + '</b></div>' +
      '<div class="butonlar"><button class="btn kucuk" style="flex:1" data-act="zamhepsi" data-s="az">Hepsine biraz ver</button><button class="btn kucuk" style="flex:1" data-act="zamhepsi" data-s="red">Hepsini reddet</button></div>' +
      '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="zamuygula">Uygula</button></div>' +
      '<div class="alt">Pencereyi kapatırsan talepler bir sonraki maaş gününe kalır (reddedilmiş sayılmaz).</div>';
  } else if (md.tip === 'zam') {
    const o = S.olaylar[0] || {};
    const p = personelBul(o.id);
    baslik = 'Zam talebi';
    if (!p) ic = '<div class="bos-mesaj">Çalışan artık yok.</div>';
    else ic = '<div class="defter-ip"><b>' + (o.kurs ? p.ad + ' 5 eksen operatörü oldu' : p.ad + ' seviye ' + p.seviye + ' oldu') + '</b>' + (o.kurs ? p.ad + ' kursu bitirdi, daha pahalı bir uzman oldu; ' : p.ad + ' seviye ' + p.seviye + ' oldu, ') + '%' + Math.round(ZAM_TAM * 100) + ' zam istiyor.</div>' +
      '<div class="satir"><span>Şimdiki maaş</span><b>' + tl(p.maas) + '</b></div>' +
      '<button class="secenek" data-act="zamver" data-s="tam"><div><b>Zam ver (%' + Math.round(ZAM_TAM * 100) + ')</b><small>' + tl(Math.round(p.maas * (1 + ZAM_TAM) / 100) * 100) + '/ay · sadakati artar</small></div></button>' +
      '<button class="secenek" data-act="zamver" data-s="az"><div><b>Biraz ver (%' + Math.round(ZAM_AZ * 100) + ')</b><small>' + tl(Math.round(p.maas * (1 + ZAM_AZ) / 100) * 100) + '/ay</small></div></button>' +
      '<button class="secenek" data-act="zamver" data-s="red"><div><b>Reddet</b><small>Moral ve sadakat düşer, rakip atölye teklif edebilir</small></div></button>' +
      '<div class="alt">Pencereyi kapatmak reddetmek sayılır.</div>';
  } else if (md.tip === 'stajusta') {
    baslik = 'Usta seç';
    ic = '<div class="alt">Stajyer bu operatörün yanında çalışır: hızlı öğrenir ama ustanın üretimi %10 yavaşlar.</div>' +
      S.personel.map(p => { const mk = S.makineler.find(x => x.operatorId === p.id); return '<button class="secenek" data-act="stajustasec" data-id="' + p.id + '"><div><b>' + p.ad + '</b><small>Seviye ' + p.seviye + ' · ' + (mk ? mk.ad : 'makinesi yok') + '</small></div></button>'; }).join('');
  } else if (md.tip === 'haci') {
    const o = S.olaylar[0] || {};
    baslik = 'Hacı Usta uğradı';
    ic = '<div class="defter-ip"><b>Babanın eski dostu</b>"Oğlum, kasanın durumunu duydum. Baban bana hep yardım etti, hakkını ödemek bana düşer." Hacı Usta <b style="display:inline;text-transform:none">' + tl(HACI_TUTAR) + '</b> faizsiz borç bıraktı. Gün ' + (o.vade || S.gun + HACI_GUN) + "'de geri ödeyeceksin. Bu yardım bir daha gelmez.</div>" +
      '<div class="butonlar"><button class="btn birincil" data-act="modalkapat">Sağ ol Hacı Usta</button></div>';
  } else if (md.tip === 'taksiterteleme') {
    const o = S.olaylar[0] || {};
    baslik = 'Banka taksit ertelemesi';
    ic = '<div class="defter-ip"><b>Banka teklifi</b>Maaş gününde kasa hem maaşı hem kredi taksitini (' + tl(o.taksit || taksitToplami()) + ') karşılamıyor. Banka taksitleri <b style="display:inline;text-transform:none">' + TAKSIT_ERTELE.AY + ' ay</b> erteleyebilir; ertelenen taksitlere %' + Math.round(TAKSIT_ERTELE.FAIZ * 100) + ' faiz farkı eklenir. Bu imkân yalnız bir kez ve ilk yılda geçerli.</div>' +
      '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="taksitertelekabul">Taksitleri ertele</button><button class="btn" style="flex:1" data-act="modalkapat">Gerek yok</button></div>';
  } else if (md.tip === 'haciteklif') {
    const o = S.olaylar[0] || {};
    baslik = 'Hacı Usta kapıda';
    ic = '<div class="defter-ip"><b>Babanın eski dostu</b>' + ((o.say || 1) >= 2 ? '(İkinci ve son kez.) ' : '') + '"Oğlum, maaş günün yaklaşıyor, kasa zor durumda diye duydum. Baban bana hep yardım etti. Eksiğini ben karşılarım." Hacı Usta <b style="display:inline;text-transform:none">' + tl(o.eksik || 0) + '</b> faizsiz borç öneriyor; ' + HACI_ERKEN.VADE + ' gün vadeli. İlk 180 günde en çok iki kez gelir.</div>' +
      '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="haciteklifkabul">Kabul et</button><button class="btn" style="flex:1" data-act="modalkapat">Gerek yok</button></div>';
  } else if (md.tip === 'eksi') {
    baslik = 'Kasa eksiye düştü';
    ic = '<div class="alt">Kasada ' + tl(S.para) + ' var. Maaş gününde ödeyemezsen işler sarpa sarar.</div>' +
      '<div class="hak">Günlük hak: <b>' + reklamKalan('acil') + '/' + REKLAM_LIMIT.acil + '</b></div>' +
      '<button class="btn ' + (reklamKalan('acil') ? 'birincil' : 'pasif') + '" data-act="reklam" data-tip="acil">Reklam izle: acil ' + tl(reklamPara('acil')) + '</button>' +
      '<button class="btn" data-act="gitofis">Ofis: çek kırdır / kredi al</button>' +
      '<button class="btn" data-act="modalkapat">Kapat</button>';
  } else if (md.tip === 'hacizuyari') {
    const o = S.olaylar[0], b = o && S.borclar.find(x => x.id === o.kredi);
    baslik = 'Haciz uyarısı';
    if (!b) ic = '<div class="alt">Bu kredi artık açık değil.</div><button class="btn" data-act="modalkapat">Tamam</button>';
    else {
      const sec = b.hacizMakine && S.makineler.find(m => m.id === b.hacizMakine);
      const liste = S.makineler.filter(m => S.gun >= m.kurulumGunu).sort((x, y) => makineDegeri(y) - makineDegeri(x)).slice(0, 8);
      ic = '<div class="alt">' + b.ad + ' için ' + b.gecikme + ' taksit ödenmedi (gecikmiş borç ' + tl(b.geciken) + '). Bir sonraki maaş gününde de ödenmezse banka bir makineye haciz koyar; makine değerinin %' + KREDI_HACIZ_DEGER * 100 + "'una satılır, borçtan düşülür.</div>" +
        '<div class="alt-baslik">Haciz gelirse hangi makine gitsin?' + (sec ? '' : ' (seçmezsen en değerlisi)') + '</div>' +
        liste.map(m => '<button class="secenek ' + (sec && sec.id === m.id ? 'secili' : '') + '" data-act="hacizsec" data-k="' + b.id + '" data-m="' + m.id + '"><div><b>' + m.ad + '</b><small>Değer ' + tl(makineDegeri(m)) + ' · ' + (m.siparisId ? 'işte' : 'boşta') + '</small></div><b>' + (sec && sec.id === m.id ? '✓' : 'Seç') + '</b></button>').join('') +
        ((b.yapilandi || 0) < 2 ? '<button class="btn" data-act="kredirestruct" data-id="' + b.id + '">Vadeyi uzat (taksit ' + tl(krediYapilandirHesap(b).taksit) + ')</button>' : '') +
        (S.para >= b.geciken ? '<button class="btn birincil" data-act="hacizode" data-k="' + b.id + '">Gecikmiş borcu şimdi öde: ' + tl(b.geciken) + '</button>' : '') +
        '<button class="btn" data-act="modalkapat">Tamam</button>';
    }
  } else if (md.tip === 'teslim') {
    const o = S.olaylar[0] || { tutar: 0 };
    baslik = 'Sipariş teslim edildi';
    ic = '<div class="alt">' + (o.musteri || '') + ' siparişinin ' + tl(o.tutar) + ' ödemesi kasaya girdi. Reklam izlersen ödeme 2 katına çıkar.</div>' +
      '<div class="hak">Günlük hak: <b>' + reklamKalan('cift') + '/' + REKLAM_LIMIT.cift + '</b></div>' +
      '<button class="btn ' + (reklamKalan('cift') ? 'birincil' : 'pasif') + '" data-act="reklam" data-tip="cift" data-tutar="' + o.tutar + '">Reklam izle: +' + tl(o.tutar) + ' ekstra</button>' +
      '<button class="btn" data-act="modalkapat">Hayır, teşekkürler</button>';
  } else if (md.tip === 'kayitaktar') {
    baslik = 'Kayıt dışa / içe aktar';
    ic = kayitAktarModalIc();
  } else if (md.tip === 'cikar') {
    baslik = 'İşten çıkarma';
    ic = tzModalIc(md);
  } else if (md.tip === 'fazlayonet') {
    baslik = 'Fazla personel';
    ic = fazlaModalIc();
  } else if (md.tip === 'hesapsil') {
    baslik = 'Hesabımı ve verilerimi sil';
    ic = hesapSilModalIc();
  } else if (md.tip === 'hesapsilindi') {
    baslik = 'Hesap silindi';
    ic = '<div class="alt">Oyun kaydın, oyuncu kodun ve ilgili veriler silindi. İstersen yeni bir oyun başlatabilirsin.</div><div class="butonlar"><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
  } else if (md.tip === 'sirarapor') {
    baslik = 'Firmayı bildir';
    ic = raporModalIc();
  } else if (md.tip === 'yenioyun') {
    baslik = 'Yeni oyun';
    ic = '<div class="alt">Kayıtlı oyun silinir ve baştan başlarsın. Emin misin?</div>' +
      '<div class="butonlar"><button class="btn" data-act="modalkapat">Vazgeç</button><button class="btn tehlike" data-act="yenioyunonay">Evet, sil</button></div>';
  } else if (md.tip === 'rapor') {
    const r = md.rapor;
    baslik = 'Sen yokken neler oldu';
    const sure = r.gercekSn >= 3600 ? Math.floor(r.gercekSn / 3600) + ' sa ' + Math.round(r.gercekSn % 3600 / 60) + ' dk' : r.gercekSn >= 60 ? Math.round(r.gercekSn / 60) + ' dk' : r.gercekSn + ' sn';
    const net = r.gelir - r.gider, gun = r.gunSay !== undefined ? r.gunSay : r.sonGun - r.basGun;
    const satir = (a, b, sinif) => '<div class="satir"><span>' + a + '</span><b class="' + (sinif || '') + '">' + b + '</b></div>';
    const teslimler = r.olaylar.filter(o => /teslim (edildi|etti)/.test(o.metin));
    const onemli = r.olaylar.filter(o => o.sev >= 1), kritik = r.olaylar.filter(o => o.sev >= 2);
    const olayHtml = (L, n) => L.slice(0, n).map(o => '<div class="bildirim s' + o.sev + ' yeni"><span class="b-ik">' + ik(BILDIRIM_IKON[o.sev]) + '</span><div><b>' + o.metin + '</b></div></div>').join('');
    const kisi = L => L && L.length ? (L.length <= 2 ? L.join(', ') : L.slice(0, 2).join(', ') + ' +' + (L.length - 2)) : '';
    const tesl = r.teslim + r.dokumTeslim;
    const istifaMetin = i => i.ad + (i.sube ? ' (' + i.sube + ')' : '') + ': ' + i.neden;
    ic = satir('Geçen süre', sure + ' · ' + gun + ' oyun günü (gün ' + r.basGun + ' → ' + r.sonGun + ')') +
      satir('Kasa', tlKisa(r.para0) + ' → ' + tlKisa(r.para1) + ' (' + (net >= 0 ? '+' : '') + tlKisa(net) + ')', net >= 0 ? 'iyi' : 'kotu') +
      satir('Gelir / gider', '+' + tlKisa(r.gelir) + ' / -' + tlKisa(r.gider)) +
      satir('Teslim edilen / geciken iş', tesl + ' / ' + (r.gecikme || 0), r.gecikme ? 'kotu' : '') +
      satir('Arıza / tamir biten', r.ariza + ' / ' + (r.tamir || 0), r.ariza ? 'kotu' : '') +
      satir('Personel', (r.ise && r.ise.length ? '+' + r.ise.length + ' işe alındı' : 'işe alım yok') + (r.ayrilan && r.ayrilan.length ? ' · ' + r.ayrilan.length + ' ayrıldı (' + kisi(r.ayrilan) + ')' : ''), r.ayrilan && r.ayrilan.length ? 'kotu' : '') +
      (r.istifalar && r.istifalar.length ? satir('İstifa nedeni', r.istifalar.length > 1 ? r.istifalar.length + ' kişi (Detaylar)' : istifaMetin(r.istifalar[0]), 'kotu') : '') +
      (r.fazla ? '<div class="defter-ip"><b>Yönetimin önerisi: ' + r.fazla.n + ' kişi fazla, çıkarılsın mı?</b>' + kisi(r.fazla.adlar) + ' · tahmini tazminat ' + tl(r.fazla.tutar) + '. Sen yokken kimse çıkarılmadı.</div><div class="butonlar"><button class="btn tehlike" data-act="fazlaonayla">Onayla</button><button class="btn" data-act="fazlakalsin">Şimdilik kalsın</button></div>' : '') +
      (r.fazlaDiger && r.fazlaDiger.length ? '<div class="alt">Fazla personel önerisi: ' + r.fazlaDiger.join(', ') + ' (o tesise geçince Personel ihtiyacı kartında).</div>' : '') +
      satir('Kritik olay', kritik.length ? kritik.length + ' adet' : 'yok', kritik.length ? 'kotu' : '') +
      (kritik.length ? olayHtml(kritik, md.detay ? 20 : 2) : '') +
      (r.bekleyen ? '<div class="alt">Senden karar bekleyen ' + r.bekleyen + ' konu var, sırayla sorulacak (süreleri işlemedi).</div>' : '');
    if (md.detay) ic += '<div class="alt-baslik">Detaylar</div>' +
      satir('Üretilen parça', r.parca + (S.dokum ? ' (+ ' + r.dokumAdet + ' döküm)' : '')) +
      satir('Kabul edilen yeni iş', String(r.kabul || 0)) +
      satir('Kırık uç', String(r.uc), r.uc ? 'kotu' : '') +
      (r.ise && r.ise.length ? satir('İşe alınan', kisi(r.ise), 'iyi') : '') +
      (r.kaydirilan ? satir('Başka şubeye/göreve kaydırılan', String(r.kaydirilan)) : '') +
      (r.istifalar && r.istifalar.length ? '<div class="alt-baslik">İstifalar</div>' + r.istifalar.map(i => '<div class="alt">' + istifaMetin(i) + '</div>').join('') + '<div class="alt">Sen yokken moral düşüşü ve istifa ihtimali yarıya iner; müdürsüz şubede en çok 1 kişi ayrılır.</div>' : '') +
      (teslimler.length ? '<div class="alt-baslik">Teslimler</div>' + teslimler.slice(0, 6).map(o => '<div class="alt">' + o.metin + '</div>').join('') : '') +
      (onemli.length > kritik.length ? '<div class="alt-baslik">Önemli olaylar</div>' + olayHtml(onemli.filter(o => o.sev < 2), 8) + (onemli.length > 8 + kritik.length ? '<div class="alt">+' + (onemli.length - 8 - kritik.length) + ' olay daha: bildirim kutusunda.</div>' : '') : '') +
      '<div class="alt">' + (r.sorumlu ? 'Vardiya sorumlusu kurallarına göre atölyeyi yönetti.' : r.yonetici ? 'Müdür kurallarına göre atölyeyi yönetti.' : 'Sorumlu ya da müdür olmadığı için makineler eldeki işi sürdürdü, yeni iş alınmadı.') + ' Patron evde dinlendi (enerji %100); program yazma gerektiren işler bekledi. Maaş günü, borç vadeleri ve nakit koruma yine işledi.</div>';
    ic += '<div class="butonlar"><button class="btn" data-act="raporayrinti">' + (md.detay ? 'Özet' : 'Detaylar') + '</button><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
  } else return null;
  const oSube = md.olay && S.olaylar[0] && S.olaylar[0].sube && subeVar() ? S.olaylar[0].sube : null;
  if (oSube && oSube !== (GORUNEN_SUBE || SUBE_CUR)) ic += '<div class="butonlar"><button class="btn" data-act="olaygit" data-id="' + oSube + '">' + subeYone(subeAd(oSube)) + ' git</button></div>';
  return '<div class="modal-kutu" data-act="modalic"><div class="modal-bas"><h3>' + (oSube ? '[' + subeAd(oSube) + '] ' : '') + baslik + '</h3><button class="kapat" data-act="modalkapat" aria-label="Kapat">' + ik('kapat') + '</button></div><div class="modal-ic">' + ic + '</div></div>';
}

const BILDIRIM_IKON = ['bilgi', 'uyari', 'kritik'];

// Kritik uyarı kutusu: ekranın ortasında, üst barın altında; birden çoksa sırayla
function kritikCiz() {
  const el = $('kritik');
  UI.kritik = UI.kritik.filter(k => S.bildirimler.some(b => b.id === k.id));   // yeni oyunda eskiler düşer
  const k = UI.kritik[0];
  const engel = UI.modal || UI.buyume || UI.acilis || UI.sehirSecimi || firmaEkraniAcik() || S.iflas || UI.testMenu;
  if (!k || engel) { el.className = 'gizli'; son.kritik = ''; el.innerHTML = ''; return; }
  el.className = '';
  const gitVar = k.git && (k.git.sekme !== 'atolye' || k.git.makine);
  const baskaSube = !!(k.sube && S.subeler && k.sube !== SUBE_CUR && subeBul(k.sube));
  htmlYaz(el, '<div class="kritik-kutu s' + k.sev + '"><div class="kritik-bas">' + ik(k.sev === 2 ? 'kritik' : 'uyari') + '<b>' + (baskaSube ? '[' + subeAd(k.sube) + '] ' : '') + (k.sev === 2 ? 'Kritik uyarı' : 'Uyarı') + '</b>' +
    (UI.kritik.length > 1 ? '<span>+' + (UI.kritik.length - 1) + ' bekliyor</span>' : '') + '</div>' +
    '<p>' + k.metin + '</p><div class="butonlar"><button class="btn" data-act="kritiktamam">Tamam</button>' +
    '<button class="btn birincil" data-act="kritikgit">' + (baskaSube ? subeYone(subeAd(k.sube)) + ' git' : 'Git') + '</button></div></div>');
}

function modalCiz() {
  const h = olayIcinde(modalIcerik);
  const el = $('modal');
  if (!h) { el.className = 'gizli'; son.modal = ''; el.innerHTML = ''; return; }
  el.className = '';
  htmlYaz(el, h);
}

// ---------------------------------------------------------------------
// Ana çizim
// ---------------------------------------------------------------------
function iflasCiz() {
  const el = $('iflas'), f = S.iflas;
  if (!f) { el.className = 'gizli'; son.iflas = ''; el.innerHTML = ''; return; }
  el.className = '';
  htmlYaz(el, '<div class="iflas-ic"><h1>Atölye kapandı</h1>' +
    '<p>Üst üste ' + ISLAS_ARDISIK_MAAS + ' maaş gününde ödeme yapılamadı. Kapıya kilit vuruldu. Baban görseydi üzülürdü, ama bu sanayide herkesin başına gelir.</p>' +
    '<div class="kart"><div class="satir"><span>Dayandığın gün</span><b>' + f.gun + '</b></div>' +
    '<div class="satir"><span>Teslim edilen sipariş</span><b>' + f.teslim + '</b></div>' +
    '<div class="satir"><span>İşlenen parça</span><b>' + f.parca + '</b></div>' +
    '<div class="satir"><span>Hurda</span><b>' + f.hurda + '</b></div>' +
    '<div class="satir"><span>Geç teslim</span><b>' + f.gecikme + '</b></div>' +
    '<div class="satir"><span>İtibar</span><b>' + (f.itibar / 20).toFixed(1) + ' yıldız</b></div>' +
    '<div class="satir"><span>En yüksek kasa</span><b>' + tl(f.enYuksek) + '</b></div>' +
    '<div class="satir"><span>Makine / personel</span><b>' + f.makine + ' / ' + f.personel + '</b></div></div>' +
    '<button class="btn birincil" data-act="yenidenbasla">Yeniden başla</button></div>');
}

function sehirCiz() {
  const el = $('sehir');
  if (!UI.sehirSecimi && !firmaEkraniAcik()) { el.className = 'gizli'; son.sehir = ''; el.innerHTML = ''; return; }
  el.className = '';
  if (!UI.sehirSecimi) { htmlYaz(el, firmaEkraniIc()); return; }
  htmlYaz(el, '<div class="sehir-ic"><h1>Babanın dükkânı hangi şehirde?</h1>' +
    '<p>Şehir; müşterileri, parça türlerini, kira, maaş ve fiyatları değiştirir. Oyun boyunca değişmez.</p>' +
    Object.entries(SEHIRLER).filter(([, c]) => c.secilebilir).map(([id, c]) =>
      '<div class="kart sehir-kart"><div class="sehir-resim">' + ART.sehir(id) + '</div><h3>' + c.ad + '<small>' + c.semt + '</small></h3>' +
      '<ul class="artilar">' + c.artilar.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
      '<ul class="eksiler">' + c.eksiler.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
      '<div class="butonlar"><button class="btn birincil" data-act="sehirsec" data-id="' + id + '">Burada başla</button></div></div>').join('') +
    '</div>');
}

// Gizli test menüsü: senaryo seç > şehir seç > (kayıt varsa) onay > başla. Oyun içinde: hile düğmeleri.
function testCiz() {
  const el = $('test');
  const t = testAcik() ? UI.testMenu : null;
  if (!t) { el.className = 'gizli'; son.test = ''; el.innerHTML = ''; return; }
  el.className = '';
  let ic;
  if (t.adim === 'hile') {
    ic = '<h1>Test menüsü</h1><p>Hileler (sadece test kaydında).</p><div class="test-izgara">' +
      [['para', '+₺100.000'], ['para1m', '+₺1.000.000'], ['para5m', '+₺5.000.000'], ['itibar', '+10 itibar'], ['gun1', '1 gün ileri'], ['gun7', '7 gün ileri']].map(([k, a]) => '<button class="btn birincil" data-act="testhilevur" data-h="' + k + '">' + a + '</button>').join('') +
      '</div><div class="butonlar"><button class="btn" data-act="testkapat">Kapat</button></div>';
  } else if (t.adim === 'onay') {
    ic = '<h1>Mevcut kayıt silinecek</h1><p>"' + TEST_SENARYOLAR[t.senaryo].ad + '" için kayıtlı oyunun silinir. Emin misin?</p><div class="butonlar"><button class="btn" data-act="testgeri">Vazgeç</button><button class="btn tehlike" data-act="testbasla">Evet, sil ve başla</button></div>';
  } else if (t.adim === 'sehir') {
    ic = '<h1>' + TEST_SENARYOLAR[t.senaryo].ad + '</h1><p>Şehir seç:</p><div class="test-izgara">' +
      Object.entries(SEHIRLER).filter(([, c]) => c.secilebilir).map(([id, c]) => '<button class="btn birincil" data-act="testsehir" data-id="' + id + '">' + c.ad + '</button>').join('') +
      '</div><div class="butonlar"><button class="btn" data-act="testgeri">Geri</button></div>';
  } else {
    ic = '<h1>Test menüsü</h1><p>Seçilen senaryo yeni bir oyun başlatır.</p>' +
      Object.entries(TEST_SENARYOLAR).map(([id, s]) => '<div class="kart"><h3>' + s.ad + '</h3><div class="alt">' + s.aciklama + '</div><div class="butonlar"><button class="btn birincil" data-act="testsenaryo" data-id="' + id + '">Seç</button></div></div>').join('') +
      '<div class="butonlar"><button class="btn" data-act="testkapat">Kapat</button></div>';
  }
  htmlYaz(el, '<div class="sehir-ic">' + ic + '</div>');
}

function acilisCiz() {
  const el = $('acilis');
  if (!UI.acilis) { el.className = 'gizli'; son.acilis = ''; el.innerHTML = ''; return; }
  el.className = '';
  const kayit = UI.acilisKayit;
  const dugmeler = UI.acilisOnay
    ? '<p class="acilis-not">Kayıtlı oyunun silinecek. Emin misin?</p><button class="btn" data-act="acilisvazgec">Vazgeç</button><button class="btn tehlike" data-act="acilisonay">Evet, yeni oyun</button>'
    : (kayit ? '<button class="btn birincil" data-act="acilisdevam">Devam et</button><button class="btn" data-act="acilisyeni">Yeni oyun</button>' : '<button class="btn birincil" data-act="acilisyeni">Yeni oyun</button>');
  htmlYaz(el, '<div class="acilis-ic"><div class="acilis-resim">' + ART.acilis() + '<div class="acilis-baslik"><h1' + (testAcik() ? ' data-act="testdokun"' : '') + '>CNC Atölyesi</h1><span>Babadan kalma atölye</span></div></div>' +
    '<div class="acilis-alt"><p>' + (kayit ? 'Atölyeye geri hoş geldin patron.' : 'Babandan kalan eski tezgâhla işe başla.') + '</p><div class="acilis-dugme">' + dugmeler + '</div></div></div>');
}

// Karar pencereleri: eski "reklam 2x" penceresi artık yok; Sessiz modda yalnızca önemli kararlar pencere olur
const SESSIZ_OLAY = ['cokariza', 'maasemniyet', 'nakituyari', 'eksi', 'haci', 'proje', 'servis', 'personelonay', 'hacizuyari', 'kredirestruct', 'haciteklif', 'taksiterteleme'];
function olayAyikla() {
  if (!S.olaylar.length) return;
  const eski = S.olaylar.length;
  S.olaylar = S.olaylar.filter((o, i) => o.tip !== 'teslim' && (!(S.ayarlar && S.ayarlar.sessiz) || SESSIZ_OLAY.includes(o.tip) || (i === 0 && UI.modal && UI.modal.olay)));
  if (S.olaylar.length < eski && S.ayarlar && S.ayarlar.sessiz) bildir('Sessiz mod: ' + (eski - S.olaylar.length) + ' karar penceresi açılmadan geçildi (öneriler reddedildi).', 'bilgi', { sev: 0 });
}

// "▶ 2x": teslimden sonra 1 oyun günü geçerli, günlük hak (2) bitince hiç görünmez
const reklamTeslimGecerli = id => (S.reklamTeslim || []).find(r => r.id === id && S.gun - r.gun <= 1 && reklamKalan('cift') > 0);
const reklam2xDugme = id => '<button class="btn-2x" data-act="reklam2x" data-id="' + id + '">▶ 2x</button>';
function reklamTeslimKartlari() {
  const l = (S.reklamTeslim || []).filter(r => reklamTeslimGecerli(r.id));
  return l.map(r => '<div class="kart teslim-2x"><div class="kart-ust"><b>' + r.musteri + ' teslim edildi</b>' + reklam2xDugme(r.id) + '</div><div class="alt">' + (r.parca ? r.parca + ' · ' : '') + tl(r.tutar) + ' kasaya girdi. Reklamla ödeme 2 katı (' + reklamKalan('cift') + '/' + REKLAM_LIMIT.cift + ' hak).</div></div>').join('');
}

function isgGorselGuncelle() {
  const g = ART.isg; g.kkd = isgGorselKkd(); g.yangin = isgOran('tup') >= 0.9 || isgOran('alg') >= 0.9; g.levha = isgOran('levha') >= 0.9;
}
function arayuzCiz(zorla) {
  isgGorselGuncelle();
  KD.neden = zorla ? (UI.sonEylem || 'eylem/hız') : 'zaman'; UI.sonEylem = '';
  if (!zorla && dokunuyor()) { htmlYaz($('ust'), ustCiz()); return; }   // dokunurken yalnızca üst bar (sayılar) güncellenir
  buyumeEkraniKontrol();
  olayAyikla();
  if (!UI.modal && !UI.acilis && S.hediye && S.hediye.bekle && S.hediye.bekle.length && !S.iflas && !S.olaylar.length) { UI.hediyeAlMesaj = null; UI.modal = { tip: 'hediye', id: S.hediye.bekle.shift() }; }
  if (!UI.modal && !UI.acilis && !S.iflas && !S.olaylar.length && hamzaModalGerek()) hamzaModalAc();
  if (!UI.modal && !UI.acilis && !S.iflas && !S.olaylar.length && muzeTorenGerek()) { S.at.muze.torenBekle = false; UI.modal = { tip: 'muze', tur: 'toren' }; }
  if (!UI.modal && !UI.acilis && !S.iflas && !S.olaylar.length && typeof robotSinirModalGerek === 'function' && robotSinirModalGerek()) UI.modal = { tip: 'robotsinir' };
  if (!UI.modal && S.sira && S.sira.torenBekle && !S.iflas && !S.olaylar.length) { S.sira.torenBekle = false; UI.modal = { tip: 'sirayil' }; }
  if (!UI.modal && S.at && S.at.torenBekle && !S.iflas && !S.olaylar.length) { S.at.torenBekle = false; UI.modal = { tip: 'attoren' }; }
  if (!UI.modal && S.olaylar.length && !S.iflas) { UI.modal = { tip: S.olaylar[0].tip, olay: true }; }
  htmlYaz($('ust'), ustCiz());
  animGuncelle(); animPara();
  const ekran = $('ekran');
  const sayfa = { atolye: atolyeCiz, siparis: siparisSayfa, personel: personelSayfa, magaza: magazaSayfa, ofis: ofisSayfa, takvim: takvimSayfa }[UI.sekme];
  try { htmlYaz(ekran, sayfa()); }
  catch (e) {                                              // bir ekran bozulursa boş ekran yerine hata ve günlük
    hataYaz(e && e.message, e && e.stack, UI.sekme + (typeof SUBE_CUR !== 'undefined' && SUBE_CUR !== 'ana' ? ' (şube ' + SUBE_CUR + ')' : ''));
    try { htmlYaz(ekran, ekranHataHtml(e)); } catch (e2) { ekran.innerHTML = ekranHataHtml(e); }
  }
  takvimSonrasi();
  const dokumda = UI.sekme === 'atolye' && !!S.dokum && UI.atolyeSekme === 'dokum';
  const m = !dokumda && UI.secili && UI.sekme === 'atolye' ? makineBul(UI.secili) : null;
  const dk = dokumda && UI.dokumSecili && dokumEkipmanDef(UI.dokumSecili);
  ekran.classList.toggle('sheet-acik', !!(m || dk));
  const sheet = $('sheet');
  if (m) { htmlYaz(sheet, sheetCiz()); sheet.classList.add('acik'); }
  else if (dk) { htmlYaz(sheet, dokumSheetCiz()); sheet.classList.add('acik'); }
  else sheet.classList.remove('acik');
  htmlYaz($('alt'), SEKMELER.map(s => {
    const rozet = (s.id === 'siparis' && S.siparisler.aktif.some(o => !o.makineId && !seriHazirBekler(o))) || (s.id === 'atolye' && S.makineler.some(m => m.arizaTur === 'ariza' && m.arizaBekle)) ? '<span class="nokta" style="top:4px;right:calc(50% - 20px)">!</span>' : '';
    return '<button data-act="sekme" data-s="' + s.id + '" class="' + (UI.sekme === s.id || (s.id === 'ofis' && UI.sekme === 'takvim') ? 'secili' : '') + '">' + rozet + ik(s.ikon) + s.ad + '</button>';
  }).join(''));
  modalCiz();
  iflasCiz();
  sehirCiz();
  buyumeCiz();
  kritikCiz();
  testCiz();
  acilisCiz();
  if (typeof ogreticiCiz === 'function') ogreticiCiz();
  if (typeof basarimKontrol === 'function' && Date.now() - (UI.basarimSon || 0) > BASARIM_KONTROL_ARA) { UI.basarimSon = Date.now(); basarimKontrol(); }
  if (UI.kaydirIste !== undefined) { KD.yazdiZaman = kdSimdi(); KD.yazdiNeden = 'sekme değişimi'; ekran.scrollTop = UI.kaydirIste; UI.kaydirIste = undefined; }
  kdYaz();
}

// ---------------------------------------------------------------------
// Dokunma olayları
// ---------------------------------------------------------------------
// Yeni oyun: kaydı sil, oyunu durdur ve şehir seçim ekranını aç
function yeniOyunBaslat() {
  kayitSil();
  zamanDurdur();
  S = bosDurum(); S.hiz = 0;
  UI.sehirSecimi = true; UI.modal = null; UI.secili = null; UI.sekme = 'atolye';
}

// Modalı kapat; olay penceresiyse kuyruktan düş
function modalKapat() {
  if (UI.modal && UI.modal.olay && S.olaylar[0] && S.olaylar[0].sube && S.olaylar[0].sube !== SUBE_CUR && S.subeler && subeBul(S.olaylar[0].sube)) { olayIcinde(modalKapat); return; }
  if (UI.modal && UI.modal.tip === 'rapor' && UI.raporHiz) { const h = UI.raporHiz; UI.raporHiz = 0; S.hiz = h; zamanlamaYap(); }   // rapor açıkken duran oyun devam eder
  if (UI.modal && UI.modal.olay) {
    const o = S.olaylar.shift();
    if (o && o.tip === 'mezun') mezunKarar(o.id, false);      // pencereyi kapatmak = işe almamak
    if (o && o.tip === 'zam') zamKarar(o.id, 'red');           // pencereyi kapatmak = zammı reddetmek
    if (o && o.tip === 'personelonay') subeIcinde(o.sube || SUBE_CUR, () => { S.kadro.bekle[o.k.tur] = S.gun + 21; });   // kapatmak = reddetmek
    if (o && o.tip === 'taksiterteleme') { S.ertele = S.ertele || {}; S.ertele.red = true; }
    if (o && o.tip === 'haciteklif') { S.haci = S.haci || {}; S.haci.erkenRed = true; }   // kapatmak = gerek yok
    if (o && o.tip === 'kalipuyari') { /* kapatmak = böyle devam */ }
    if (o && o.tip === 'gecesoru') { const K = geceKayit(); K.soru = (K.soru || 0) + 1; K.son = S.gun; }   // kapatmak = şimdi değil
  }
  UI.modal = null;
}

// Ödüllü reklam: oyunu duraklat, reklamı göster, ödülü ver, hızı geri yükle
function reklamIzle(tip, ekstra, bitti) {
  if (reklamKalan(tip) <= 0) { toast('Bugünkü reklam hakkın bitti.', 'uyari'); return; }
  const eskiHiz = S.hiz;
  if (UI.modal && UI.modal.olay) modalKapat();
  hizAyarla(0);
  showRewardedAd(
    () => { reklamOdulVer(tip, ekstra); if (bitti) bitti(); },
    () => { if (!S.iflas && eskiHiz) hizAyarla(eskiHiz); else arayuzCiz(true); }
  );
}

function oyuncuAlim(fn) { UI.oyuncuAlim = true; try { fn(); } finally { UI.oyuncuAlim = false; } }   // maaş günü alım uyarısı yalnız oyuncu dokunuşunda pencere açar
const EYLEMLER = {
  ...KAYITAKTAR_EYLEM,
  ...ROBOT7_EYLEM,
  ...OGRETICI_EYLEM, ...TAKVIM_EYLEM, ...BASARIM_EYLEM, ...TAMIR_EYLEM,
  ...ISEALIM_EYLEM, ...KD_EYLEM, ...IB_EYLEM, ...FUAR_EYLEM, ...DAN_EYLEM, ...CANLI_EYLEM, ...SES_EYLEM, ...SAV_EYLEM, ...DIKEY_EYLEM, ...TEZGAH_EYLEM, ...ZOR_EYLEM, ...HARC_EYLEM, ...CAM_EYLEM, ...ANIM_EYLEM, ...NAKIT_EYLEM, ...HAMZA_EYLEM, ...PERSONEL_EYLEM, ...MAKINESAT_EYLEM, ...MUZE_EYLEM, ...OSB_EYLEM,
  ...TAZMINAT_EYLEM,
  ...ANADOLU_EYLEM,
  ...YAYIN_EYLEM,
  hiz: d => hizAyarla(+d.h),
  sekme: d => { const e0 = kaydirAnahtar(); UI.sekme = d.s; if (d.s !== 'siparis') UI.bosMakine = null; if (d.s !== 'atolye') { UI.secili = null; UI.dokumSecili = null; } kaydirGec(e0); },
  psekme: d => { const e0 = kaydirAnahtar(); UI.personelSekme = d.s; kaydirGec(e0); },
  sfiltre: d => { UI.siparisFiltre = d.f; },
  dokumsec: d => { UI.dokumSecili = UI.dokumSecili === d.id ? null : d.id; },
  personeldokum: () => { const e0 = kaydirAnahtar(); UI.sekme = 'personel'; pfDurum().bolum = 'dokum'; pfDurum().hepsi = false; UI.secili = null; UI.dokumSecili = null; kaydirGec(e0); },
  ssekme: d => { UI.siparisSekme = d.s; },
  isal: d => { UI.bosMakine = +d.id; UI.siparisSekme = 'teklif'; UI.sekme = 'siparis'; UI.secili = null; UI.dokumSecili = null; },
  sec: d => { UI.secili = UI.secili === +d.id ? null : +d.id; },
  sheetkapat: () => { UI.secili = null; UI.dokumSecili = null; },
  bosyer: () => { UI.sekme = 'magaza'; UI.secili = null; },
  stajal: d => stajAl(+d.id),
  okulprotokol: () => okulProtokol(),
  stajbitir: d => stajSonlandir(+d.id),
  stajgorev: d => { if (d.g === 'usta') UI.modal = { tip: 'stajusta', stajId: +d.id }; else stajGorev(+d.id, d.g); },
  stajustasec: d => { stajGorev(UI.modal.stajId, 'usta', +d.id); UI.modal = null; },
  sorumlual: d => sorumluAl(+d.id),
  kalipsoral: d => kalipSorAl(+d.id),
  kalipsorcikar: () => cikarAc([{ tur: 'kalipsor' }]),
  kalipuyari: d => { kalipUyariKarar(d.s); UI.modal = null; },
  dokumsor: d => dokumSorumluYap(+d.id),
  dokumsorbirak: () => dokumSorumluBirak(),
  yetkiayar: d => yetkiAyar(d.a, +d.d || 0),
  personelcikar: d => { const p = personelBul(+d.id); if (p && p.hamza) { toast('Hamza Usta kadrodan çıkarılamaz.', 'uyari'); return; } cikarAc([{ tur: 'personel', id: +d.id }]); },
  kalite: d => { kaliteEylem(d.i, d.b); },
  belgeac: d => { UI.belgeAcik = UI.belgeAcik === d.b ? null : d.b; },
  kalitekadro: d => { if (d.s === 'al') kaliteKadroAl(d.k); else cikarAc([{ tur: 'kalite', k: d.k }]); },
  aktarhedef: d => { UI.aktarHedef = d.id; },
  aktarsekme: d => { UI.aktarSekme = d.s; },
  isaktar: d => isAktar(+d.id, UI.aktarHedef),
  montajayar: d => montajAyarla(+d.id, UI.aktarHedef),
  makinetasi: d => makineTasi(+d.id, UI.aktarHedef),
  personeltasi: d => personelTasi(+d.id, UI.aktarHedef),
  subeprim: d => subePrimVer(d.id),
  subesec: () => { UI.modal = { tip: 'subesec' }; },
  subegor: d => subeGor(d.id),
  subesehir: d => { UI.subeSehir = UI.subeSehir === d.id ? null : d.id; },
  subeac: d => subeAc(d.id),
  subepatron: d => patronGit(d.id),
  mudural: d => mudurAl(d.s, +d.id),
  mudurcikar: d => cikarAc([{ tur: 'mudur', s: d.s }]),
  subegenislet: d => subeGenislet(d.s),
  subekapsam: d => subeKapsamBaslat(d.s),
  subesavunma: d => subeSavunmaBaslat(d.s),
  personelonay: d => { personelOnayKarar(d.s === 'evet'); UI.modal = null; },
  sorumlucikar: d => cikarAc([{ tur: 'sorumlu', id: +d.id || 0 }]),
  kuralkopya: d => kuralKopyala(d.k),
  vardayar: d => vardAyar(d.a),
  vardprim: () => vardPrimVer(),
  camcial: d => camciAl(+d.id, d.v),
  camcicikar: d => cikarAc([{ tur: 'cam', id: +d.id }]),
  kurallar: d => { UI.modal = { tip: 'kurallar', sr: +d.id || 0 }; },
  kural: d => kuralDegistir(d.a, ['minKar', 'vade', 'harcamaLimit', 'maxPersonel', 'personelButce'].includes(d.a) ? +d.d : d.d, d.h),
  projeincele: () => { UI.modal = { tip: 'proje' }; },
  projefason: () => projeFason(),
  projekarar: d => {
    const t = S.projeTeklif;
    if (!t) { modalKapat(); return; }
    if ((d.s === 'kabul' || d.s === 'kismen') && projeEngel()) { toast(projeEngel(), 'uyari'); return; }   // kalıpçı yoksa kabul edilemez, pencere açık kalır
    if (d.s === 'kabul') projeBaslat(t);
    else if (d.s === 'pazpara' || d.s === 'pazsure') { projePazarlik(d.s === 'pazpara' ? 'para' : 'sure'); if (S.projeTeklif) return; }
    else if (d.s === 'kismen') { projeKismen(); if (S.projeTeklif) return; }
    else if (d.s === 'red') projeReddet();
    S.olaylar = S.olaylar.filter(o => o.tip !== 'proje' || (o.sube || SUBE_CUR) !== SUBE_CUR); UI.modal = null;
  },
  buyumesec: d => buyumeSec(d.y),
  buyumeonay: () => buyumeOnayla(),
  buyumeiptal: () => { UI.buyumeOnay = null; },
  buyumekapat: () => buyumeKapat(),
  buyumeac: () => { UI.buyume = true; UI.buyumeOnay = null; UI.buyumeHiz = S.hiz; if (S.hiz) hizAyarla(0); },
  altyapi: d => oyuncuAlim(() => altyapiAl(d.t)),
  isgal: d => isgAl(d.id),
  gmal: d => gmAl(+d.id),
  gmcikar: () => cikarAc([{ tur: 'gm' }]),
  gmbutce: d => gmButceAyar(+d.d),
  gmaktar: () => gmAktarAyar(),
  gmoneri: d => gmOneriUygula(+d.id),
  gmred: d => gmOneriRed(+d.id),
  atamakilit: d => atamaKilitle(+d.m, +d.p),
  atamaoto: () => atamaOtoDegistir(),
  vardenge: () => { const d = vardiyaDengeOneri(); if (d) { const n = vardiyaDengele(d, null); toast(n + ' kişi kaydırıldı.', 'bilgi'); } },
  atamayap: () => { const n = vardiyaAtaTum(true); toast(n ? n + ' makine yeniden atandı.' : 'Atamalar zaten uygun.', 'bilgi'); },
  isgegitim: () => isgEgitimVer(),
  isgoryant: () => isgOryantVer(),
  isgekip: d => isgEkipAyar(d.k),
  trafomodal: () => { UI.modal = { tip: 'trafo' }; },
  kopyaac: d => kopyaAc(d.s),
  robotkur: d => robotKur(+d.id),
  robotpalet: d => robotPaletYukselt(+d.id),
  sensoral: d => sensorAl(+d.id),
  robotdoldur: d => robotDoldur(+d.id),
  fiksturyap: d => { const o = aktifSiparis(+d.id); if (o) fiksturBaslat(o); },
  kopyakaynak: d => { if (UI.kopya) { UI.kopya.kaynak = d.id; UI.kopya.adet = null; if (UI.kopya.mod === 'sec') UI.kopya.mod = 'yari'; } },
  kopyamod: d => kopyaMod(d.m),
  firmaoner: () => { const K = UI.firmaKurulum; if (K) { K.ad = firmaOneri(K.tur); K.mesaj = ''; } },
  firmatur: d => { const K = UI.firmaKurulum; if (K) { K.tur = d.t; K.mesaj = ''; } },
  firmarenk: d => { const K = UI.firmaKurulum; if (K) K.renk = d.r; },
  firmalogo: d => { const K = UI.firmaKurulum; if (K) K.logo = d.l; },
  firmakaydet: () => firmaKaydet(),
  firmavarsayilan: () => { const K = UI.firmaKurulum; if (K) { K.ad = FIRMA_VARSAYILAN.ad; K.tur = FIRMA_VARSAYILAN.tur; K.renk = FIRMA_VARSAYILAN.renk; K.logo = FIRMA_VARSAYILAN.logo; firmaKaydet(); } },
  firmaduzen: () => { UI.modal = null; firmaKurulumAc('degis'); },
  firmaholding: () => { if (S.firma) { S.firma.holding = !S.firma.holding; kaydet(); } },
  kodkopyala: () => hediyeKopyala(),
  hediyeac: d => { UI.hediyeAlMesaj = null; UI.modal = { tip: 'hediye', id: d.id }; },
  hediyeal: d => { const r = hediyeAl(d.id); if (r.ok) { UI.modal = null; UI.hediyeAlMesaj = null; } else UI.hediyeAlMesaj = { id: d.id, metin: r.metin }; },
  hediyekod: () => { UI.hediyeMesaj = hediyeKodGir(UI.hediyeKod || ''); if (UI.hediyeMesaj.ok) UI.hediyeKod = ''; },
  sirabolge: d => { UI.siraBolge = d.b; },
  sirakat: d => { UI.siraKat = d.k; },
  siratoren: () => { UI.modal = { tip: 'sirayil' }; },
  kopyarobot: () => kopyaRobot(),
  kopyaadet: d => kopyaAdetDegis(d.t, +d.d),
  kopyaonay: () => kopyaOnayla(),
  kopyakredi: () => kopyaKredi(),
  kopyaiptal: d => kopyaIptal(+d.id),
  ektrafobasvur: d => ekTrafoBasvur(+d.i),
  ektrafokur: () => ekTrafoKurulum(),
  kurs: d => kursaGonder(+d.id || d.id),
  testdokun: () => {
    const t = Date.now();
    UI.testDokunma = (UI.testDokunma || []).filter(x => t - x < 2500); UI.testDokunma.push(t);
    if (UI.testDokunma.length >= 5) { UI.testDokunma = []; UI.testMenu = { adim: 'ana' }; }
  },
  testhile: () => { UI.testMenu = { adim: 'hile' }; },
  testhilevur: d => testHile(d.h),
  testkapat: () => { UI.testMenu = null; },
  testsenaryo: d => { UI.testMenu = { adim: 'sehir', senaryo: d.id }; },
  testgeri: () => { UI.testMenu = UI.testMenu && UI.testMenu.adim === 'onay' ? { adim: 'sehir', senaryo: UI.testMenu.senaryo } : { adim: 'ana' }; },
  testsehir: d => {
    UI.testMenu.sehir = d.id;
    if (UI.acilisKayit) UI.testMenu.adim = 'onay'; else EYLEMLER.testbasla();
  },
  testbasla: () => {
    const t = UI.testMenu;
    if (!t || !t.sehir) return;
    zamanDurdur(); kayitSil();
    testSenaryoKur(t.senaryo, t.sehir);
    UI.testMenu = null; UI.acilis = false; UI.acilisOnay = false; UI.acilisKayit = false; UI.sehirSecimi = false;
    UI.sekme = 'atolye'; UI.secili = null; UI.modal = null; UI.buyume = false; UI.buyumeOnay = null;
    hizAyarla(1);
  },
  gorunum: d => { UI.atolyeGorunum = d.g; },
  genislet: () => oyuncuAlim(() => sanayiGenislet()),
  bolumkur: d => oyuncuAlim(() => bolumKur(d.b)),
  atolyesekme: d => { const e0 = kaydirAnahtar(); UI.atolyeSekme = d.s; UI.secili = null; UI.dokumSecili = null; kaydirGec(e0); },
  dokumekip: d => dokumEkipmanAl(d.id),
  hatakopya: () => hataKopyala(),
  hatatemizle: () => { hataTemizle(); },
  vardiyaac: () => { UI.modal = { tip: 'vardiyaayar' }; },
  dokumguvenlik: () => dokumGuvenlikAl(),
  dokumkampus: () => dokumKampusGenislet(),
  dokumise: d => dokumIseAl(d.rol, +d.id),
  dokumcikar: d => cikarAc([{ tur: 'dokum', id: +d.id }]),
  dokumteklif: d => dokumTeklifKabul(+d.id),
  dokumic: d => dokumIcIs(d.m),
  dokumiptal: d => dokumIsIptal(+d.id),
  servis: d => { const o = S.olaylar[0]; if (o && o.tip === 'servis') servisKarar(o.makineId, d.s); S.olaylar.shift(); UI.modal = null; },
  acilisdevam: () => { UI.acilis = false; if (!S.firma) firmaKurulumAc('eski', UI.acilisHiz || 1); else hizAyarla(UI.acilisHiz || 1); },
  acilisyeni: () => { if (UI.acilisKayit) UI.acilisOnay = true; else UI.acilis = false; },
  acilisvazgec: () => { UI.acilisOnay = false; },
  acilisonay: () => { yeniOyunBaslat(); UI.acilis = false; UI.acilisOnay = false; UI.acilisKayit = false; },
  zamsec: d => { UI.zamSecim = UI.zamSecim || {}; UI.zamSecim[+d.id] = d.s; },
  zamhepsi: d => { UI.zamSecim = {}; zamListe().forEach(z => { UI.zamSecim[z.id] = d.s; }); },
  zamuygula: () => { zamTopluUygula(UI.zamSecim || {}); UI.zamSecim = null; S.olaylar = S.olaylar.filter(o => o.tip !== 'zamtoplu'); UI.modal = null; kaydet(); },
  zamver: d => { const o = S.olaylar[0]; if (o && o.tip === 'zam') zamKarar(o.id, d.s); S.olaylar.shift(); UI.modal = null; },
  mezunal: () => { const o = S.olaylar[0]; if (o) mezunKarar(o.id, true); S.olaylar.shift(); UI.modal = null; },
  talasmodal: () => { UI.modal = { tip: 'talas' }; },
  kovasat: () => kovaSat(),
  konveyoral: () => konveyorAl(),
  temizle: d => { temizlikBaslat(d.kim === 'patron' ? 'patron' : +d.kim); UI.modal = null; },
  kovayukselt: d => kovaYukselt(+d.sev),
  hurdaci: () => hurdaciDegistir(),
  ofiskur: () => ofisKur(),
  ofisdepac: d => ofisDepAc(d.id),
  ofisise: d => ofisIseAl(d.dep, +d.id),
  oficikar: d => cikarAc([{ tur: 'ofis', id: d.id, uid: +d.uid }]),
  argebas: d => argeBaslat(d.id),
  dishiz: d => disHizmetDegistir(d.id),
  topluAl: d => topluAl(+d.n),
  depoyuk: () => depoYukselt(),
  tedsec: d => tedarikciSec(d.id),
  otostok: () => otoStokDegistir(),
  otoayar: d => otoStokAyar(d.tur, d.alan, +d.d),
  agac: d => agAc(d.id),
  gitofispers: () => { UI.sekme = 'personel'; pfDurum().bolum = 'ofis'; pfDurum().hepsi = false; UI.secili = null; },
  zil: () => { UI.bfiltre = 'tumu'; UI.modal = { tip: 'bildirim' }; },
  bfiltre: d => { UI.bfiltre = d.f; },
  bsube: d => { UI.bsube = d.s; },
  olaygit: d => subeGor(d.id),
  hepsioku: () => { S.bildirimler.forEach(b => { b.okundu = true; }); },
  uyariayar: () => { S.ayarlar.uyariEkranda = !S.ayarlar.uyariEkranda; },
  kritiktamam: () => { const k = UI.kritik.shift(); if (k) okunduYap(k.id); },
  kritikgit: () => {
    const k = UI.kritik.shift();
    if (!k) return;
    okunduYap(k.id);
    if (k.sube && S.subeler && k.sube !== SUBE_CUR && subeBul(k.sube)) subeGor(k.sube);      // şubeye yalnızca "git"e basınca geçilir
    const g = k.git || { sekme: 'atolye' }, e0 = kaydirAnahtar();
    UI.sekme = g.sekme; UI.secili = (g.sekme === 'atolye' && g.makine && makineBul(g.makine)) ? g.makine : null;
    if (g.modal === 'tamirkarar' && g.makine && makineBul(g.makine)) UI.modal = { tip: 'tamirkarar', makineId: g.makine };   // kritik tamir bildirimi: karar ekranı açılır
    if (g.sekme === 'atolye') UI.atolyeSekme = g.bolum || 'atolye';
    kaydirGec(e0);
  },
  defter: () => {
    DEFTER_IPUCLARI.forEach(i => { if (i.kosul(S)) S.defter.gorulen[i.id] = true; });
    S.defter.gorulenNot = S.defter.notSayisi;
    UI.modal = { tip: 'defter' };
  },
  kabul: d => {
    const t = S.siparisler.teklif.find(x => x.id === +d.id);
    if (t && t.seri && fiksturDurum(t) === 'yok') { UI.modal = { tip: 'serikabul', id: t.id }; return; }   // fikstür ücreti ve süresi kabulden önce gösterilir
    siparisKabul(+d.id);
  },
  serikabulonay: d => { modalKapat(); siparisKabul(+d.id); },
  gecekurac: () => { UI.modal = { tip: 'gecekur' }; },
  gecekuronay: () => { if (S.olaylar.some(o => o.tip === 'gecesoru')) geceSoruCevap(true); else { UI.modal = null; geceKur(); } },
  gecekurvazgec: () => { UI.modal = null; },
  gecesoruhayir: () => geceSoruCevap(false),
  gecekapat: () => geceKapat(),
  donemfuarevet: () => donemFuarKatil(true),
  maasekcek: () => { const r = maasCekKirdir('elle'); if (!r.n) toast('Kırdırılacak uygun çek yok.', 'uyari'); if (maasAcik() <= 0 || !r.n) S.olaylar = S.olaylar.filter(o => o.tip !== 'maasemniyet'), UI.modal = null; },
  maasekkredi: () => { if (maasKisaKredi()) { S.olaylar = S.olaylar.filter(o => o.tip !== 'maasemniyet'); UI.modal = null; } },
  maasekpesin: () => { maasPesinAgirlik(); S.olaylar = S.olaylar.filter(o => o.tip !== 'maasemniyet'); UI.modal = null; },
  nakitkoruma: () => { S.ayarlar.nakitKoruma = !nakitKorumaAcik(); },
  makineonerial: d => makineOneriUygula(d.k === '1'),
  kredirestruct: d => { krediYapilandir(+d.id || d.id); if (UI.modal && UI.modal.olay) UI.modal = null; },
  gecekapatevet: () => { S.olaylar = S.olaylar.filter(o => o.tip !== 'gecekapatsor'); UI.modal = null; geceKapat(); },
  pazarlik: d => pazarlikYap(+d.id),
  ucmodal: () => { UI.modal = { tip: 'uc', makineId: UI.secili }; },
  ucsec: d => { ucDegistir(UI.modal.makineId, d.tur); UI.modal = null; },
  bakim: () => bakimYap(UI.secili),
  opmodal: () => { UI.modal = { tip: 'operator', makineId: UI.secili }; },
  opsec: d => { operatorAta(UI.modal.makineId, +d.id || null, d.gece === '1'); UI.modal = null; },
  vardiya: d => vardiyaDegistir(+d.id),
  gece: () => geceDegistir(),
  gecesorumlu: () => { if (geceAcikMi()) S.mesai.geceSorumlu = !S.mesai.geceSorumlu; },
  progmodal: () => { UI.modal = { tip: 'program', makineId: UI.secili }; },
  progsec: d => { programBaslat(UI.modal.makineId, +d.id); UI.modal = null; },
  durdur: () => durdurBaslat(UI.secili),
  yukselt: () => makineYukselt(UI.secili),
  iseal: d => iseAl(+d.id),
  satinal: d => oyuncuAlim(() => makineSatinAl(d.tip, d.ie === '1')),
  maasyine: () => { const d = UI.maasOnay; UI.maasOnay = null; UI.modal = null; if (d) { UI.maasAtla = true; try { d.devam(); } finally { UI.maasAtla = false; } } },
  yeral: () => oyuncuAlim(() => yerSatinAl()),
  ucal: d => ucSatinAl(d.tur, +d.n),
  evegit: () => eveGit(),
  mesai: () => mesaiDegistir(),
  hsmesai: () => hsMesaiDegistir(),
  patronmesai: () => patronMesaiDegistir(),
  yenioyun: () => { UI.modal = { tip: 'yenioyun' }; },
  yenioyunonay: () => { yeniOyunBaslat(); },
  sehirsec: d => { yeniOyunKur(d.id); UI.sehirSecimi = false; UI.sekme = 'atolye'; UI.secili = null; UI.modal = null; ogreticiBaslat(); firmaKurulumAc('yeni', 1); toast(sehir().ad + ' atölyesine hoş geldin patron.', 'iyi'); },
  modalkapat: () => { modalKapat(); },
  raporayrinti: () => { if (UI.modal && UI.modal.tip === 'rapor') UI.modal.detay = !UI.modal.detay; },
  cekkirdir: d => cekKirdir(+d.id),
  kredial: d => krediAl(d.tur, +d.tutar, +d.ay),
  fmal: d => fmAl(+d.id || d.id),
  fmcikar: () => cikarAc([{ tur: 'fm' }]),
  hacizsec: d => { const b = S.borclar.find(x => x.id === (+d.k || d.k)); if (b) b.hacizMakine = +d.m || d.m; },
  hacizode: d => { const b = S.borclar.find(x => x.id === (+d.k || d.k)); if (b && S.para >= b.geciken) { paraEkle(-b.geciken); b.geciken = 0; b.gecikme = 0; b.uyarildi = false; b.hacizMakine = null; bildir('Gecikmiş kredi borcu ödendi.', 'iyi', { sev: 0 }); modalKapat(); } },
  kreditur: d => { UI.krediTur = d.t; },
  krediay: d => { UI.krediAy = +d.a; },
  krediKapat: d => krediKapat(+d.id || d.id),
  gitofis: () => { modalKapat(); UI.sekme = 'ofis'; UI.secili = null; },
  yenidenbasla: () => { yeniOyunBaslat(); },
  reklam: d => reklamIzle(d.tip, +d.tutar || 0),
  reklam2x: d => { const r = reklamTeslimGecerli(d.id); if (r) reklamIzle('cift', r.tutar, () => { S.reklamTeslim = S.reklamTeslim.filter(x => x.id !== r.id); }); },
  kaydebug: () => { S.ayarlar.kayDebug = !S.ayarlar.kayDebug; },
  surumdenetle: () => { location.href = location.pathname + '?yenile=' + Date.now(); },
  akor: d => { S.ayarlar.akor = S.ayarlar.akor || {}; S.ayarlar.akor[d.k] = !S.ayarlar.akor[d.k]; },
  ayarac: () => { UI.modal = { tip: 'ayarlar' }; },
  gunsure: d => { S.ayarlar.gunDk = +d.dk === 1 ? 1 : 2; if (S.hiz > 0) zamanlamaYap(); },
  sessizayar: () => { S.ayarlar.sessiz = !S.ayarlar.sessiz; },
  modalic: () => {}
};

function dokunmaKur() {
  let bx = 0, by = 0, aktif = false;
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.siraSehir) { UI.siraSehir = t.value; arayuzCiz(true); } });
  document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.firmaAd && UI.firmaKurulum) { UI.firmaKurulum.ad = t.value; UI.firmaKurulum.mesaj = ''; const o = document.getElementById('firmaOnizleme'); if (o) o.textContent = firmaBirlestir(firmaTemiz(t.value) || '...', UI.firmaKurulum.tur); return; } if (t && t.dataset && t.dataset.hediyeKod) { UI.hediyeKod = t.value; return; } if (t && t.dataset && t.dataset.kredi) { UI.krediTutar = +t.value; arayuzCiz(true); } });
  const dok = () => { UI.sonDokunma = performance.now(); };
  ['pointerdown', 'pointermove', 'touchstart', 'touchmove', 'wheel'].forEach(t => document.addEventListener(t, dok, { passive: true, capture: true }));
  ['ekran', 'modal', 'sheet'].forEach(id => { const el = $(id); if (el) el.addEventListener('scroll', () => { UI.sonKaydirma = kdSimdi(); dok(); }, { passive: true }); });
  $('ekran').addEventListener('scroll', () => {          // ani atlama (>100px) tespiti
    const e = $('ekran'), top = e.scrollTop, d = top - KD.onceki, simdi = kdSimdi();
    if (Math.abs(d) > 100 && !(kdSimdi() - KD.yazdiZaman < 120 && KD.yazdiNeden === 'sekme değişimi')) {
      const yama = simdi - KD.yamaZaman, yazdi = simdi - KD.yazdiZaman;
      const neden = yazdi < 120 ? 'kod yazdı: ' + KD.yazdiNeden : yama < 120 ? 'ekran güncellemesi (' + KD.yamaNeden + ', ' + Math.round(yama) + ' ms önce)' : 'parmak/momentum (güncelleme ' + Math.round(yama) + ' ms önce)';
      KD.atlama = { d: Math.round(d), a: Math.round(KD.onceki), b: Math.round(top), neden, t: simdi, sekme: UI.sekme };
    }
    KD.onceki = top;
    kdYaz();
  }, { passive: true });
  if (YAYIN_MODU && !REKLAM_GERCEK) document.body.classList.add('yayin-modu');
  if (YAYIN_MODU && S && S.ayarlar) S.ayarlar.kayDebug = false;
  { const k = document.createElement('div'); k.id = 'kaydebug'; k.className = 'gizli'; $('telefon').appendChild(k); setInterval(kdYaz, 300); }
  document.addEventListener('pointerdown', e => { bx = e.clientX; by = e.clientY; aktif = true; });
  document.addEventListener('pointercancel', () => { aktif = false; });
  document.addEventListener('pointerup', e => {
    if (!aktif) return;
    aktif = false;
    if (Math.abs(e.clientX - bx) > 10 || Math.abs(e.clientY - by) > 10) return; // kaydırmaydı
    const hedef = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!hedef) return;
    // Modal arka planına dokunma: sadece boşluğa basılırsa kapansın
    const eylem = hedef.dataset.act;
    if (eylem === 'modalic') return;
    UI.sonEylem = eylem;
    if (eylem.indexOf('ses') !== 0) ses('tik');
    if (EYLEMLER[eylem]) { if (eylem === 'olaygit' || eylem === 'subegor') EYLEMLER[eylem](hedef.dataset); else olayIcinde(() => EYLEMLER[eylem](hedef.dataset)); }   // başka tesisin kararı o tesiste uygulanır
    kaydet();
    arayuzCiz(true);
  });
  // Modal boşluğuna dokununca kapat
  $('modal').addEventListener('pointerup', e => {
    if (e.target === $('modal') && UI.modal) { modalKapat(); arayuzCiz(true); }
  });
}

// Çevrimdışı hesap: ilk 1,5 sn içinde biterse sessiz; uzarsa "Hesaplanıyor..." çubuğu gösterilir (parçalı çalışır, ekran donmaz)
function hesaplaGoster(oran) {
  let el = document.getElementById('hesapla');
  if (!el) { el = document.createElement('div'); el.id = 'hesapla'; el.style.cssText = 'position:absolute;inset:0;z-index:9999;background:rgba(18,16,14,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center'; el.innerHTML = '<b style="font-size:18px">Hesaplanıyor...</b><div style="color:#bbb;font-size:13px">Sen yokken geçen günler işleniyor</div><div class="cubuk" style="width:80%"><i id="hesaplaCubuk" style="width:0%"></i></div>'; $('telefon').appendChild(el); }
  const c = document.getElementById('hesaplaCubuk'); if (c) c.style.width = Math.min(100, Math.round(oran * 100)) + '%';
}
function hesaplaGizle() { const el = document.getElementById('hesapla'); if (el) el.remove(); }
function cevrimdisiYurut(sn, bitti) {
  const c = cevrimdisiBaslat(sn);
  if (!c) { bitti(null); return; }
  const tur = ilk => {
    let d;
    try { d = cevrimdisiAdim(c, ilk ? 1500 : 40); } catch (e) { hesaplaGizle(); CEVRIMDISI.aktif = false; throw e; }
    if (d) { hesaplaGizle(); bitti(cevrimdisiBitir(c)); return; }
    hesaplaGoster(c.harcanan / c.saatler);
    setTimeout(() => tur(false), 0);
  };
  tur(true);
}
function baslat() {
  // iOS Safari: çimdikle yakınlaştırma ve çift dokunma zoom'unu engelle
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(o => document.addEventListener(o, e => e.preventDefault()));
  let sonDokunma = 0, tx = 0, ty = 0, kaydi = false;
  document.addEventListener('touchstart', e => { const p = e.touches[0]; if (p) { tx = p.clientX; ty = p.clientY; kaydi = false; } }, { passive: true });
  document.addEventListener('touchmove', e => { const p = e.touches[0]; if (p && (Math.abs(p.clientX - tx) > 8 || Math.abs(p.clientY - ty) > 8)) kaydi = true; }, { passive: true });
  document.addEventListener('touchend', e => { const t = Date.now(); if (!kaydi && t - sonDokunma < 350) e.preventDefault(); if (!kaydi) sonDokunma = t; }, { passive: false });   // kaydırmalara asla karışma
  const kayitVar = yukle();
  if (!kayitVar) { S = bosDurum(); S.hiz = 0; UI.sehirSecimi = true; }   // kayıt yoksa önce şehir seç
  UI.acilis = true; UI.acilisKayit = kayitVar; UI.acilisHiz = S.hiz; S.hiz = 0;   // açılış ekranı: oyun beklemede
  try { hediyeKur(); hediyeSenkron(false); } catch (e) { /* hediye sistemi oyunu durdurmaz */ }
  ART.kuruluma();
  if (kayitVar && UI.acilisHiz > 0) {                    // duraklatılmış oyun kapalıyken ilerlemez
    cevrimdisiYurut((Date.now() - (S.sonZaman || Date.now())) / 1000, r => {
      if (r) { UI.modal = { tip: 'rapor', rapor: r }; const h = S.hiz; S.hiz = UI.acilisHiz; kaydet(); S.hiz = h; arayuzCiz(true); }   // kayıtta hız korunur
    });
  }   // oyun kapalıyken geçen süre
  // Üst bar her zaman görünsün: pencereler onun altından başlar (yüksekliği CSS değişkenine yaz)
  const ustOlc = () => $('telefon').style.setProperty('--ust-yuk', $('ust').offsetHeight + 'px');
  if (window.ResizeObserver) new ResizeObserver(ustOlc).observe($('ust'));
  dokunmaKur();
  arayuzCiz();
  zamanlamaYap();
  // Sekme arka plana alınınca zaman kaydedilir; dönünce geçen süre kadar (en çok 1 oyun günü) ilerler
  const oyundaMi = () => S && S.sehir && !UI.acilis && !UI.sehirSecimi && !S.iflas;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (CEVRIMDISI.aktif) return;                          // hesap sürerken arka plana alındı: yarım durum kaydedilmez
      if (oyundaMi() && UI.gizliHiz === undefined) { UI.gizliHiz = S.hiz; zamanDurdur(); }
      kaydet(true);
    } else if (UI.gizliHiz !== undefined) {
      const hiz = UI.gizliHiz; UI.gizliHiz = undefined;
      const bitir = r => {
        if (r) { UI.raporHiz = hiz; S.hiz = 0; UI.modal = { tip: 'rapor', rapor: r }; }
        else S.hiz = hiz;
        zamanlamaYap(); arayuzCiz(true);
      };
      if (oyundaMi() && hiz > 0) cevrimdisiYurut((Date.now() - (S.sonZaman || Date.now())) / 1000, bitir); else bitir(null);
    }
  });
  window.addEventListener('pagehide', () => { if (S && S.sehir) kaydet(true); });
}

baslat();
