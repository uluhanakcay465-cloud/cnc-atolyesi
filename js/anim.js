/* =====================================================================
   Hafif animasyonlar ve özet bantları.
   Kural: yalnız transform / opacity; hiçbir öğenin yerleşim boyutu değişmez.
   Ayar: S.ayarlar.anim (varsayılan açık). Telefonun "hareketi azalt" ayarına uyar,
   2x ve üstü hızda kapanır. Kapalıyken <body> üzerinde "anim-yok" sınıfı vardır.
   ===================================================================== */

const ANIM = { sonPara: undefined, birik: 0, sonGoster: 0, kutlaSon: 0 };

const animHareketAzalt = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const animAyarAcik = () => !(S && S.ayarlar && S.ayarlar.anim === false);
function animAcik() { return animAyarAcik() && !animHareketAzalt() && !(S && S.hiz >= 2); }
function animGuncelle() {
  if (typeof document === 'undefined' || !document.body) return;
  document.body.classList.toggle('anim-yok', !animAcik());
}

// ---- Andon ışığı: makinenin durumunu tek renkle söyler ----
const ANDON_KIRMIZI = ['ariza', 'uc'], ANDON_GRI = ['kurulum', 'gece', 'durdu'];
function andonSinif(m, du) {
  du = du || makineDurum(m);
  if (du.k === 'calisiyor') return 'yesil';
  if (ANDON_KIRMIZI.indexOf(du.k) >= 0) return 'kirmizi';
  if (du.k === 'bos') return du.ad === 'Boş, iş al' ? 'gri' : 'sari';
  if (ANDON_GRI.indexOf(du.k) >= 0) return 'gri';
  return 'sari';                                              // program, uç/ayar/operatör bekleme, servis...
}
const ANDON_AD = { yesil: 'Çalışıyor', sari: 'Bekliyor', kirmizi: 'Arıza', gri: 'Boş' };
function andonSay() {
  const s = { yesil: 0, sari: 0, kirmizi: 0, gri: 0 };
  for (const m of S.makineler) { if (S.gun < m.kurulumGunu || m.atRezerve) continue; s[andonSinif(m)]++; }
  return s;
}

// ---- Para değişimi: kasanın yanında kısa "+₺X" / "−₺X" ----
function animPara() {
  if (typeof document === 'undefined') return;
  if (!animAcik() || document.hidden || UI.acilis) { ANIM.sonPara = S.para; ANIM.birik = 0; return; }
  if (ANIM.sonPara === undefined) { ANIM.sonPara = S.para; return; }
  ANIM.birik += S.para - ANIM.sonPara; ANIM.sonPara = S.para;
  const t = Date.now();
  if (Math.abs(ANIM.birik) < 1000 || t - ANIM.sonGoster < 1400) return;
  const tel = document.getElementById('telefon'), kasa = document.querySelector('.ust-para');
  if (!tel || !kasa) return;
  const d = ANIM.birik; ANIM.birik = 0; ANIM.sonGoster = t;
  const tr = tel.getBoundingClientRect(), kr = kasa.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'para-fx ' + (d > 0 ? 'art' : 'eks');
  el.textContent = (d > 0 ? '+' : '−') + tlKisa(Math.abs(d));
  el.style.top = (kr.bottom - tr.top - 22) + 'px';
  el.style.right = (tr.right - kr.right) + 'px';
  tel.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1100);
}

// ---- Kısa, tek seferlik kutlama (başarım, OSB, Anadolu Tezgâh) ----
function kutla(baslik, alt) {
  if (typeof document === 'undefined' || !animAcik()) return;
  const tel = document.getElementById('telefon');
  if (!tel) return;
  const t = Date.now();
  if (t - ANIM.kutlaSon < 1800) return;
  ANIM.kutlaSon = t;
  const eski = document.getElementById('kutla'); if (eski) eski.remove();
  const el = document.createElement('div');
  el.id = 'kutla';
  el.innerHTML = '<i class="kutla-isik"></i>' + (baslik ? '<div class="kutla-ic"><span>★</span><b>' + baslik + '</b>' + (alt ? '<small>' + alt + '</small>' : '') + '</div>' : '');
  tel.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2500);
}

// ---- Özet bandı: sayfanın en önemli bilgisi üstte ve büyük ----
// kalemler: [değer, etiket, ton ('iyi'|'sari'|'kotu'|'')]
const ozetBant = kalemler => '<div class="ozet-bant">' + kalemler.map(k => '<div class="oz ' + (k[2] || '') + '"><b>' + k[0] + '</b><small>' + k[1] + '</small></div>').join('') + '</div>';

function atolyeBant() {
  const s = andonSay(), top = s.yesil + s.sari + s.kirmizi + s.gri, net = S.bugun.gelir - S.bugun.gider;
  return ozetBant([
    [s.yesil + '/' + top, 'çalışıyor', s.yesil === top && top ? 'iyi' : ''],
    [s.sari, 'bekliyor', s.sari ? 'sari' : ''],
    [s.kirmizi, 'arıza', s.kirmizi ? 'kotu' : ''],
    [s.gri, 'boş', ''],
    [(net >= 0 ? '+' : '') + tlKisa(net), 'bugün', (net >= 0 ? 'iyi' : 'kotu') + ' kucuk']
  ]) + (dukkanMu() && !S.mesai.gece ? '' : '<div class="butonlar">' + vardiyaKisayol() + '</div>');
}
function islerBant() {
  const ac = S.siparisler.aktif.filter(o => !seriHazirBekler(o));
  const riskli = ac.filter(o => !o.bitti && o.sonGun - S.gun <= 2).length;
  const bos = S.makineler.filter(m => S.gun >= m.kurulumGunu && !m.atRezerve && makineDurum(m).ad === 'Boş, iş al').length;
  return ozetBant([
    [ac.length, 'aktif iş', ''],
    [riskli, 'teslimi ≤2 gün', riskli ? 'kotu' : 'iyi'],
    [S.siparisler.teklif.length, 'teklif', ''],
    [bos, 'boş makine', bos ? 'sari' : '']
  ]);
}

const ANIM_EYLEM = {
  animayar: () => { S.ayarlar.anim = S.ayarlar.anim === false; animGuncelle(); }
};
function animAyarBlogu() {
  const ac = animAyarAcik(), neden = animHareketAzalt() ? ' Telefonun "hareketi azalt" ayarı açık: animasyonlar kapalı.' : S.hiz >= 2 ? ' Şu an hızlı oynatma açık: animasyonlar durdu.' : '';
  return '<div class="kart-ust" style="margin-top:10px"><b>Animasyonlar</b><span class="et ' + (ac ? 'iyi' : '') + '">' + (ac ? 'Açık' : 'Kapalı') + '</span></div>' +
    '<div class="alt">Makine ışıkları, dönen iş mili, kasa yazısı, bildirim kayması. 2x ve 3x hızda ve telefonda "hareketi azalt" açıkken kendiliğinden kapanır.' + neden + '</div>' +
    '<div class="butonlar"><button class="btn" data-act="animayar">' + (ac ? 'Kapat' : 'Aç') + '</button></div>';
}
