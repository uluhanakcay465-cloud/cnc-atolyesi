'use strict';
/* =====================================================================
   takvim.js — Teslim takvimi (v111, aşama 2)
   Önümüzdeki 30 gün: teslimler (yetişir/gecikir tahmini), maaş + kira + taksit, çek vadeleri,
   Hacı Usta borcu, denetim tarihleri. Bir satıra dokununca ilgili ekrana gidilir.
   Sayfa: UI.sekme === 'takvim' (alt çubukta sekmesi yok; Ofis başlığındaki ve üstteki "Maaşa N gün" rozetinden açılır).
   ===================================================================== */
const TAKVIM_GUN = 30;
const TAKVIM_VERIM = 0.9;          // arıza, hurda, bekleme payı

// Bir günde makinenin çalışacağı saat (hafta içi mesai, Cumartesi yarım gün, Pazar yok); bugün kalan saatle sınırlanır
function takvimCalisSaat(gun) {
  const dow = (gun - 1) % 7;
  let bit = dow === 6 ? AYAR.mesaiBas : dow === 5 ? CUMARTESI_BITIS : AYAR.mesaiBit;
  if (dow < 5 && S.mesai && S.mesai.acik) bit = MESAI_BITIS;
  let bas = AYAR.mesaiBas;
  if (gun === S.gun) bas = Math.max(bas, Math.min(S.saat, 24));
  return Math.max(0, bit - bas);
}

// Aktif işin tahmini bitiş günü: {gun, durum:'iyi'|'sari'|'kotu'|'belirsiz', not}
function takvimTahmin(o) {
  const kalanGun = o.sonGun - S.gun;
  if (o.bitti) return { gun: S.gun, durum: 'iyi', not: 'Bitti, teslim bekliyor' };
  if (o.sonGun < S.gun) return { gun: S.gun, durum: 'kotu', not: (S.gun - o.sonGun) + ' gün gecikti' };
  if (o.seri) return { gun: null, durum: 'n', not: 'Seri iş: parti teslimi' };
  const m = o.makineId ? makineBul(o.makineId) : null;
  if (!m) return { gun: null, durum: kalanGun <= 1 ? 'kotu' : 'sari', not: 'Makine atanmadı' };
  if (m.siparisId !== o.id) return { gun: null, durum: 'sari', not: 'Makinede sırada' };
  const p = personelBul(m.operatorId);
  if (!p && !(typeof robotModu === 'function' && robotModu(m))) return { gun: null, durum: kalanGun <= 1 ? 'kotu' : 'sari', not: 'Operatör yok' };
  const hiz = makineHizi(m) * (p ? 1 + 0.03 * (p.seviye - 1) : 1) * TAKVIM_VERIM;
  let is = Math.max(0, o.adet - o.iyi) * o.cycle - (m.ilerleme || 0);
  if (!o.programli) is += hiz * 3;                                   // program yazılırken makine bekler
  if (hiz <= 0) return { gun: null, durum: 'sari', not: 'Makine çalışmıyor' };
  let g = S.gun;
  for (let i = 0; i < 150 && is > 0; i++, g++) is -= hiz * takvimCalisSaat(g);
  const bitis = Math.max(S.gun, g - 1);
  const durum = bitis > o.sonGun ? 'kotu' : bitis === o.sonGun ? 'sari' : 'iyi';
  return { gun: bitis, durum, not: durum === 'kotu' ? 'Tahmin: ' + (bitis - o.sonGun) + ' gün gecikir' : durum === 'sari' ? 'Tahmin: son güne yetişir' : 'Tahmin: yetişir' };
}

// Olay listesi: [{gun, tur, durum, ad, alt, tutar, id?}]
function takvimOlaylar() {
  const son = S.gun + TAKVIM_GUN - 1, L = [];
  const ekle = e => { if (e.gun <= son) L.push(Object.assign({ durum: 'n' }, e, { gun: Math.max(S.gun, e.gun) })); };
  for (const o of S.siparisler.aktif) {
    const t = takvimTahmin(o);
    ekle({ gun: o.sonGun, tur: 'teslim', id: o.id, durum: t.durum, ad: o.musteri + ' · ' + o.parca, alt: o.iyi + '/' + o.adet + ' adet · ' + t.not, tutar: o.fiyat });
  }
  if (S.dokum) for (const x of S.dokum.isler) ekle({ gun: x.sonGun, tur: 'dokum', id: x.id, durum: x.sonGun < S.gun ? 'kotu' : 'n', ad: (x.tur === 'ic' ? 'Kendi ham parçan' : x.musteri) + ' · döküm', alt: x.yapilan + '/' + x.adet + ' adet' + (x.sonGun < S.gun ? ' · ' + (S.gun - x.sonGun) + ' gün gecikti' : '') });
  if (S.proje) { const gt = projeGecikmeTahmin(); ekle({ gun: S.proje.sonGun, tur: 'proje', durum: gt > 0 ? 'kotu' : 'iyi', ad: 'Büyük proje · ' + S.proje.musteri, alt: S.proje.biten + '/' + S.proje.adet + ' adet · ' + (gt > 0 ? '~' + gt + ' gün gecikme tahmini' : 'tahmin: zamanında'), tutar: S.proje.fiyat }); }
  // maaş günü: maaş + kira + taksit; nakit (kasa + o güne kadar vadesi gelen çekler) yetiyor mu
  const mg = S.gun + maasaKalan(), gerek = odenecekToplam(), tk = taksitToplami();
  const nakit = S.para + S.cekler.filter(c => c.vade <= mg).reduce((t, c) => t + c.tutar, 0);
  ekle({ gun: mg, tur: 'maas', durum: nakit >= gerek ? 'n' : 'kotu', ad: 'Maaş günü', alt: 'Maaş + kira ' + tl(gerek - tk) + (tk ? ' · taksit ' + tl(tk) : '') + (nakit >= gerek ? '' : ' · nakit yetmiyor (eksik ' + tl(gerek - nakit) + ')'), tutar: gerek, gider: true });
  for (const c of S.cekler) ekle({ gun: c.vade, tur: 'cek', durum: 'iyi', ad: 'Çek vadesi · ' + c.musteri, alt: 'Kasaya girer', tutar: c.tutar });
  for (const b of S.borclar) if (b.tur === 'haci') ekle({ gun: b.vade, tur: 'borc', durum: S.para >= b.tutar ? 'n' : 'sari', ad: b.ad, alt: 'Borç vadesi', tutar: b.tutar, gider: true });
  if (typeof dukkanMu === 'function' && !dukkanMu() && S.isg && S.isg.sonraki >= S.gun) ekle({ gun: S.isg.sonraki, tur: 'denetim', id: 'isg', durum: typeof isgPuan === 'function' && isgPuan() < 70 ? 'sari' : 'n', ad: 'İSG denetimi', alt: 'İSG puanı %' + (typeof isgPuan === 'function' ? isgPuan() : '-') });
  const K = S.kalite;
  if (K && K.basvuru && K.basvuru.tarih >= S.gun) ekle({ gun: K.basvuru.tarih, tur: 'denetim', id: 'belge', durum: 'sari', ad: 'Belge denetimi · ' + (BELGELER[K.basvuru.belge] ? BELGELER[K.basvuru.belge].ad : K.basvuru.belge), alt: 'Belge başvuru denetimi' });
  if (K && K.gozetim && K.gozetim.tarih >= S.gun) ekle({ gun: K.gozetim.tarih, tur: 'denetim', id: 'belge', durum: 'sari', ad: 'Gözetim denetimi · ' + (BELGELER[K.gozetim.belge] ? BELGELER[K.gozetim.belge].ad : K.gozetim.belge), alt: K.gozetim.haberli ? 'Önceden haber verildi' : 'Habersiz denetim' });
  return L;
}

const TAKVIM_ROZET = { teslim: 'Teslim', dokum: 'Döküm', proje: 'Proje', maas: 'Ödeme', cek: 'Çek', borc: 'Borç', denetim: 'Denetim' };

function takvimSatir(e) {
  const gider = e.gider, tutar = e.tutar ? '<b class="tk-tutar ' + (gider ? 'gider' : '') + '">' + (gider ? '-' : '') + tlKisa(e.tutar) + '</b>' : '';
  return '<button class="tk-satir ' + e.durum + '" data-act="takvimgit" data-t="' + e.tur + '"' + (e.id ? ' data-id="' + e.id + '"' : '') + '><i class="tk-nokta"></i><span class="tk-ic"><small>' + TAKVIM_ROZET[e.tur] + '</small><b>' + e.ad + '</b><em>' + e.alt + '</em></span>' + tutar + '</button>';
}

function takvimSayfa() {
  const L = takvimOlaylar(), son = S.gun + TAKVIM_GUN - 1;
  let h = '<div class="sayfa"><div class="ofis-bas"><h2>Takvim</h2><button class="btn kucuk" data-act="sekme" data-s="ofis">‹ Ofis</button></div>' +
    '<div class="tk-aciklama"><span class="tk-lej iyi"></span>yetişir <span class="tk-lej sari"></span>son gün / belirsiz <span class="tk-lej kotu"></span>gecikme riski</div>';
  const gunEtiket = g => g === S.gun ? 'Bugün' : g === S.gun + 1 ? 'Yarın' : (g - S.gun) + ' gün sonra';
  let bos = 0, bosBas = 0;
  const bosYaz = g => { if (bos) h += '<div class="tk-bos">' + (bos === 1 ? 'Gün ' + bosBas : 'Gün ' + bosBas + '–' + (g - 1)) + ': olay yok</div>'; bos = 0; };
  for (let g = S.gun; g <= son; g++) {
    const E = L.filter(e => e.gun === g);
    if (!E.length && g !== S.gun) { if (!bos) bosBas = g; bos++; continue; }
    bosYaz(g);
    const sira = { teslim: 0, proje: 1, dokum: 2, maas: 3, borc: 4, cek: 5, denetim: 6 };
    E.sort((a, b) => sira[a.tur] - sira[b.tur]);
    h += '<div class="tk-gun' + (g === S.gun ? ' bugun' : '') + '"><div class="tk-bas"><b>Gün ' + g + ' · ' + HAFTA_KISA[(g - 1) % 7] + '</b><span>' + gunEtiket(g) + '</span></div>' +
      (E.length ? E.map(takvimSatir).join('') : '<div class="tk-bos">Bugün olay yok</div>') + '</div>';
  }
  bosYaz(son + 1);
  return h + '<div class="alt" style="padding:6px 2px">Teslim tahmini, makinenin hızı, operatörü ve kalan adetten hesaplanır; arıza ve hurda sonucu değiştirebilir. Yalnız bu tesis gösterilir.</div></div>';
}

const TAKVIM_EYLEM = {
  takvimac: () => { UI.sekme = 'takvim'; UI.secili = null; UI.dokumSecili = null; },
  takvimgit: d => {
    const t = d.t;
    if (t === 'teslim' || t === 'dokum' || t === 'proje') {
      UI.sekme = 'siparis'; UI.siparisSekme = 'aktif'; UI.siparisFiltre = 'tumu'; UI.secili = null;
      UI.takvimVurgu = t === 'teslim' ? +d.id : null; UI.takvimKaydir = t === 'teslim' ? +d.id : 0;
    } else {
      UI.sekme = 'ofis'; UI.secili = null;
      S.ayarlar.akor = S.ayarlar.akor || {};
      S.ayarlar.akor['ofis.' + (t === 'denetim' ? (d.id === 'isg' ? 'isg' : 'kalite') : 'kasa')] = true;
    }
  }
};

// Takvimden gelen işi aktif işler listesinde ortaya kaydırır ve kısa süre vurgular
function takvimSonrasi() {
  if (!UI.takvimKaydir) return;
  const el = document.getElementById('is-' + UI.takvimKaydir);
  UI.takvimKaydir = 0;
  if (!el) return;
  try { el.scrollIntoView({ block: 'center' }); } catch (e) { /* eski tarayıcı */ }
  setTimeout(() => { UI.takvimVurgu = null; if (typeof arayuzCiz === 'function') arayuzCiz(true); }, 3500);
}
