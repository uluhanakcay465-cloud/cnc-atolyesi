'use strict';
/* =====================================================================
   takvim.js — Teslim takvimi (v111, aşama 2)
   Önümüzdeki 30 gün: teslimler (yetişir/gecikir tahmini), maaş + kira + taksit, çek vadeleri,
   Hacı Usta borcu, denetim tarihleri. Bir satıra dokununca ilgili ekrana gidilir.
   Sayfa: UI.sekme === 'takvim' (alt çubukta sekmesi yok; Ofis başlığındaki ve üstteki "Maaşa N gün" rozetinden açılır).
   ===================================================================== */
const TAKVIM_GUN = 30;
const TAKVIM_UFUK = 160;                       // tahmin en çok bu kadar gün ileriye bakar
const TAKVIM_VERIM = [1.0, 0.82];              // [iyimser, kötümser]: arıza, hurda, bekleme payı
const TAKVIM_SIRA_CARPAN = 1.8, TAKVIM_SIRA_EK = 2;   // kötümser senaryoda atanmamış işin bekleme süresi: bekleme × 1,8 + 2 gün (yeni gelen işler, uyumsuzluk, boş operatör)
const TAKVIM_SIRA_SLACK = 0.5;                    // ... ya da son güne kalan sürenin yarısı (hangisi büyükse)
// Tamirdeki makine: tamirin bittiği gün boşalır (kötümser +1 gün); karar bekleyen büyük arıza: karar günü + tamir süresi
function takvimTamirGun(m, iyimser) {
  if (m.tamir) return Math.max(0, m.tamir.bitis - S.gun) + (iyimser ? 0 : 1);
  if (m.arizaTur === 'ariza') { const det = m.arizaDetay || arizaVarsayilanDetay(m); return Math.max(0, (m.arizaBekle || S.gun) - S.gun) * (iyimser ? 0 : 1) + tamirSure(det) + (iyimser ? 0 : 1); }
  return 0;
}

// Bir makinenin gün gün "etkin çalışma saati" (haftaya denge çarpanı dahil; üretim formülüyle aynı):
// hafta içi mesai, Cumartesi yarım gün, Pazar yok; akşam mesaisi, hafta sonu mesaisi ve gece vardiyası açıksa onlar da.
function takvimSaatler(m, iyimser) {
  const tam = AYAR.mesaiBit - AYAR.mesaiBas, denge = 7 * tam / (5 * tam + (CUMARTESI_BITIS - AYAR.mesaiBas));
  const hs = !!(S.mesai && S.mesai.hsAcik), mesai = !!(S.mesai && S.mesai.acik);
  const gece = geceAcikMi() && !!m.geceOperatorId;
  const robot = robotModu(m);
  const R = [];
  for (let d = 0; d < TAKVIM_UFUK; d++) {
    const g = S.gun + d, dow = (g - 1) % 7;
    let h;
    if (dow < 5) h = tam * denge + (mesai ? (MESAI_BITIS - AYAR.mesaiBit) : 0);
    else if (dow === 5) h = hs ? tam : (CUMARTESI_BITIS - AYAR.mesaiBas) * denge;
    else h = hs ? tam : 0;
    if (d === 0) h *= 1 - Math.max(0, Math.min(1, (S.saat - AYAR.mesaiBas) / tam));      // bugünün geçen kısmı
    if (gece && (dow < 5 || hs)) h += (GECE_BITIS - GECE_BASLANGIC) * 7 / 5;
    if (robot) h = iyimser ? Math.max(h, 18) : h;                                         // robot hücresi gece/hafta sonu da çalışabilir: iyimser 18 sa/gün
    R.push(h);
  }
  return R;
}

// Makine saat dizisiyle işi bitirme zamanı: başlangıç t0 (gün, kesirli), iş miktarı is (hız × saat birimi)
function takvimIlerle(R, hiz, t0, is) {
  if (is <= 0) return t0;
  let d = Math.floor(t0), kes = t0 - d;
  for (; d < R.length; d++, kes = 0) {
    const kap = hiz * R[d] * (1 - kes);
    if (kap >= is && kap > 0) return d + kes + is / (hiz * R[d]);
    is -= kap;
  }
  return TAKVIM_UFUK;
}

function takvimOperator(m) { return robotModu(m) ? ROBOT_OP : personelBul(m.operatorId); }

// Tüm aktif işler için {gun:[iyimser, kötümser]|null, not}: aynı makinenin önündeki iş ve atanmamış işlerin kuyruğu hesaba katılır
let TAKVIM_ONBELLEK = { k: '', v: null };
function takvimPlan() {
  const k = S.gun + ':' + S.saat + ':' + S.siparisler.aktif.length + ':' + S.makineler.length + ':' + (S.mesai ? S.mesai.acik : 0);
  if (TAKVIM_ONBELLEK.k === k) return TAKVIM_ONBELLEK.v;
  const sonuc = {};
  const bekleyen = S.siparisler.aktif.filter(o => !o.seri && !o.bitti && !(o.makineId && makineBul(o.makineId) && makineBul(o.makineId).siparisId === o.id)).sort((a, b) => a.sonGun - b.sonGun || a.id - b.id);
  for (let sen = 0; sen < 2; sen++) {
    const iyimser = sen === 0, verim = TAKVIM_VERIM[sen];
    const bos = {};                                       // makine -> boşalma zamanı (gün, kesirli)
    const SA = {};
    const mk = S.makineler.filter(m => !m.atRezerve);
    for (const m of mk) { SA[m.id] = takvimSaatler(m, iyimser); bos[m.id] = (S.gun < m.kurulumGunu ? m.kurulumGunu - S.gun : 0) + (m.durSaat > 0 && !m.tamir ? m.durSaat / 10 : 0) + takvimTamirGun(m, iyimser); }
    const bitir = (m, o, t0, devam) => {                   // işi bu makinede t0'dan başlatıp bitiş zamanını döndürür
      const p = takvimOperator(m);
      if (!p) return null;
      let is = Math.max(0, o.adet - o.iyi) * o.cycle - (devam ? (m.ilerleme || 0) : 0);
      const hiz = uretimHizi(m, p, o, false, null) * verim;
      let t = t0;
      if (!o.programli) {                                  // program yazılıyor ya da yazılacak (iş saati olarak, günlük ~10 sa)
        const g = S.patron.gorev && S.patron.gorev.siparisId === o.id ? S.patron.gorev.saat : o.prog * camCarpani();
        t += g / 10;
      }
      return takvimIlerle(SA[m.id], hiz, t, is);
    };
    // 1) makinesinde çalışan işler
    for (const o of S.siparisler.aktif) {
      if (o.seri || o.bitti) continue;
      const m = o.makineId ? makineBul(o.makineId) : null;
      if (!m || m.siparisId !== o.id) continue;
      const t = bitir(m, o, bos[m.id], true);
      if (t == null) { (sonuc[o.id] = sonuc[o.id] || {}).yok = 'Operatör yok'; continue; }
      bos[m.id] = t;
      (sonuc[o.id] = sonuc[o.id] || { t: [] }).t[sen] = t;
      if (m.tamir) sonuc[o.id].ariza = 'makine tamirde'; else if (m.arizaTur) sonuc[o.id].ariza = 'tamir kararı bekliyor';
    }
    // 2) atanmamış işler: son güne göre sırayla, uyumlu ve operatörlü en erken boşalacak makineye
    for (const o of bekleyen) {
      if (o.makineId && makineBul(o.makineId) && makineBul(o.makineId).siparisId === o.id) continue;
      let en = null, enT = Infinity;
      for (const m of mk) {
        if (!makineUygunIs(m, o) || !takvimOperator(m) || m.durdu) continue;
        if (bos[m.id] < enT) { enT = bos[m.id]; en = m; }
      }
      const r = sonuc[o.id] = sonuc[o.id] || { t: [] };
      if (!en) { r.yok = 'Uygun makine/operatör yok'; continue; }
      // kötümser bekleme: sonradan gelen, son günü daha yakın işler sıranın önüne geçebilir (en erken son gün önce atanır); süresi uzun olan işler daha çok bekler
      const t = bitir(en, o, iyimser ? enT : Math.max(enT * TAKVIM_SIRA_CARPAN + TAKVIM_SIRA_EK, TAKVIM_SIRA_SLACK * Math.max(0, o.sonGun - S.gun)), false);
      if (t == null) { r.yok = 'Operatör yok'; continue; }
      bos[en.id] = t; r.t[sen] = t; r.sirada = true;
    }
  }
  TAKVIM_ONBELLEK = { k, v: sonuc };
  return sonuc;
}

// Aktif işin tahmini: {gun:[ilk,son]|null, durum, not}
function takvimTahmin(o) {
  const kalanGun = o.sonGun - S.gun;
  if (o.bitti) return { gun: [S.gun, S.gun], durum: 'iyi', not: 'Bitti, teslim bekliyor' };
  if (o.sonGun < S.gun) return { gun: null, durum: 'kotu', not: (S.gun - o.sonGun) + ' gün gecikti' };
  if (o.seri) return { gun: null, durum: 'n', not: 'Seri iş: parti teslimi' };
  const r = takvimPlan()[o.id];
  if (!r || !r.t || r.t[0] == null || r.t[1] == null || r.t[0] >= TAKVIM_UFUK) return { gun: null, durum: kalanGun <= 1 ? 'kotu' : 'sari', not: (r && r.yok) || 'Tahmin yapılamıyor' };
  const g0 = S.gun + Math.floor(r.t[0]), g1 = S.gun + Math.floor(r.t[1]);          // t: bugünden itibaren gün (0 = bugün)
  const durum = g0 > o.sonGun ? 'kotu' : g1 <= o.sonGun ? 'iyi' : 'sari';
  const aralik = g1 - g0 >= 1;
  const gunMetin = x => x - S.gun <= 0 ? 'bugün' : (x - S.gun) + ' gün';
  const bit = aralik ? (g0 - S.gun <= 0 ? 'bugün' : (g0 - S.gun)) + '-' + gunMetin(g1) : gunMetin(g0);
  const nedenler = (r.sirada ? ' · sırada bekliyor' : '') + (r.ariza ? ' · ' + r.ariza : '');
  return { gun: [g0, g1], durum, not: 'Tahmini bitiş: ' + bit + (aralik || g0 - S.gun > 0 ? ' sonra' : '') + nedenler + (durum === 'kotu' ? ' (son günü aşıyor)' : '') };
}

// Olay listesi: [{gun, tur, durum, ad, alt, tutar, id?}]
function takvimOlaylar() {
  const son = S.gun + TAKVIM_GUN - 1, L = [];
  const ekle = e => { if (e.gun <= son) L.push(Object.assign({ durum: 'n' }, e, { gun: Math.max(S.gun, e.gun) })); };
  for (const o of S.siparisler.aktif) {
    const t = takvimTahmin(o);
    if (o.savDur) { t.durum = o.sonGun - S.gun <= SAV_KRITIK_GUN ? 'kotu' : 'sari'; t.not = 'Duraklatıldı: uygun operatör yok'; }
    ekle({ gun: o.sonGun, tur: 'teslim', id: o.id, durum: t.durum, ad: o.musteri + ' · ' + o.parca, alt: o.iyi + '/' + o.adet + ' adet · ' + t.not, tutar: o.fiyat });
  }
  if (S.dokum) for (const x of S.dokum.isler) ekle({ gun: x.sonGun, tur: 'dokum', id: x.id, durum: x.sonGun < S.gun ? 'kotu' : 'n', ad: (x.tur === 'ic' ? 'Kendi ham parçan' : x.musteri) + ' · döküm', alt: x.yapilan + '/' + x.adet + ' adet' + (x.sonGun < S.gun ? ' · ' + (S.gun - x.sonGun) + ' gün gecikti' : '') });
  if (S.proje) { const gt = projeGecikmeTahmin(); ekle({ gun: S.proje.sonGun, tur: 'proje', durum: gt > 0 ? 'kotu' : 'iyi', ad: 'Büyük proje · ' + S.proje.musteri, alt: S.proje.biten + '/' + S.proje.adet + ' adet · ' + (gt > 0 ? '~' + gt + ' gün gecikme tahmini' : 'tahmin: zamanında'), tutar: S.proje.fiyat }); }
  // maaş günü: maaş + kira + taksit; nakit (kasa + o güne kadar vadesi gelen çekler) yetiyor mu
  const mg = S.gun + maasaKalan(), gerek = odenecekToplam(), tk = taksitToplami(), sb = typeof servisBorcuVadeli === 'function' ? servisBorcuVadeli(mg) : 0;
  const nakit = S.para + S.cekler.filter(c => c.vade <= mg).reduce((t, c) => t + c.tutar, 0);
  ekle({ gun: mg, tur: 'maas', durum: nakit >= gerek ? 'n' : 'kotu', ad: 'Maaş günü', alt: 'Maaş + kira ' + tl(gerek - tk - sb) + (tk ? ' · taksit ' + tl(tk) : '') + (sb ? ' · servis borcu ' + tl(sb) : '') + (nakit >= gerek ? '' : ' · nakit yetmiyor (eksik ' + tl(gerek - nakit) + ')'), tutar: gerek, gider: true });
  for (const c of S.cekler) ekle({ gun: c.vade, tur: 'cek', durum: 'iyi', ad: 'Çek vadesi · ' + c.musteri, alt: 'Kasaya girer', tutar: c.tutar });
  for (const b of S.borclar) if (b.tur === 'haci' || b.tur === 'servis') ekle({ gun: b.vade, tur: 'borc', durum: S.para >= b.tutar ? 'n' : 'sari', ad: b.ad, alt: b.tur === 'servis' ? 'Servis borcu vadesi' : 'Borç vadesi', tutar: b.tutar, gider: true });
  for (const m of S.makineler) {
    if (m.tamir) ekle({ gun: m.tamir.bitis, tur: 'tamir', id: m.id, durum: 'sari', ad: m.ad + ' · tamir biter', alt: m.tamir.ad + (m.tamir.ucret ? ' · ' + tl(m.tamir.ucret) : '') });
    else if (m.arizaTur === 'ariza' && m.arizaBekle) ekle({ gun: m.arizaBekle, tur: 'tamir', id: m.id, durum: 'kotu', ad: m.ad + ' · tamir kararı', alt: (m.arizaDetay ? m.arizaDetay.ad + ' · ' + tl(m.arizaDetay.ucret) + ' · ' : '') + 'karar verilmezse tamir kendiliğinden başlar' });
  }
  if (typeof dukkanMu === 'function' && !dukkanMu() && S.isg && S.isg.sonraki >= S.gun) ekle({ gun: S.isg.sonraki, tur: 'denetim', id: 'isg', durum: typeof isgPuan === 'function' && isgPuan() < 70 ? 'sari' : 'n', ad: 'İSG denetimi', alt: 'İSG puanı %' + (typeof isgPuan === 'function' ? isgPuan() : '-') });
  const K = S.kalite;
  if (K && K.basvuru && K.basvuru.tarih >= S.gun) ekle({ gun: K.basvuru.tarih, tur: 'denetim', id: 'belge', durum: 'sari', ad: 'Belge denetimi · ' + (BELGELER[K.basvuru.belge] ? BELGELER[K.basvuru.belge].ad : K.basvuru.belge), alt: 'Belge başvuru denetimi' });
  if (K && K.gozetim && K.gozetim.tarih >= S.gun) ekle({ gun: K.gozetim.tarih, tur: 'denetim', id: 'belge', durum: 'sari', ad: 'Gözetim denetimi · ' + (BELGELER[K.gozetim.belge] ? BELGELER[K.gozetim.belge].ad : K.gozetim.belge), alt: K.gozetim.haberli ? 'Önceden haber verildi' : 'Habersiz denetim' });
  return L;
}

const TAKVIM_ROZET = { tamir: 'Tamir', teslim: 'Teslim', dokum: 'Döküm', proje: 'Proje', maas: 'Ödeme', cek: 'Çek', borc: 'Borç', denetim: 'Denetim' };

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
    const sira = { tamir: -1, teslim: 0, proje: 1, dokum: 2, maas: 3, borc: 4, cek: 5, denetim: 6 };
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
    if (t === 'tamir') { UI.sekme = 'atolye'; UI.atolyeSekme = 'atolye'; UI.secili = +d.id; }
    else if (t === 'teslim' || t === 'dokum' || t === 'proje') {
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
