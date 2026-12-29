/* =====================================================================
   CAM darboğazı: program arşivi, CAM yazılımı kademeleri, usta operatör programlama,
   dış CAM bürosu, CAM programcısı kursu, iş yüküne göre CAM kadrosu.
   Tüm adlar hayalidir. Durum: S.progArsiv, S.camYaz, S.camLisansBit, S.camYuk.
   ===================================================================== */

const CAM_YAZ = [
  { ad: 'Kesitçi CAM Temel',         hiz: 1,    lisans: 0,      minMakine: 0,  not: 'Standart yazılım. Lisans ücreti yok.' },
  { ad: 'FrezePro CAM Gelişmiş',     hiz: 1.25, lisans: 90000,  minMakine: 6,  not: 'Program yazma %25 hızlanır.' },
  { ad: 'OtoCAM Otomasyon Modülü',   hiz: 1.5,  lisans: 240000, minMakine: 12, not: 'Program yazma %50 hızlanır; tekrar eden parçalarda %30 daha hızlıdır.', tekrar: 0.7 }
];
const CAM_ARSIV_SAAT = 1, CAM_ARSIV_MAX = 400;
const CAMCI_SURE_SEV = [0, 1.6, 1.25, 1.0, 0.78, 0.6];          // CAM programcısı seviyesine göre program süresi çarpanı (1★ ... 5★)
const CAM_KURS = { ucret: 14000, gun: 8, artis: 0.1 };
const CAM_BURO = { taban: 1200, saatBasi: 900, saat: 24 };
const CAM_USTA = { seviye: 4, maxProg: 1.0, yavas: 1.3 };
const CAM_CAMCI_KAPASITE = 6;                                   // bir programcı bir vardiyada günde ortalama bu kadar saat program yazar
const CAM_YUK_GUN = 14;                                         // iş yükü ölçümü için en az gün

// ---- Program arşivi ----
const progArsivAnahtar = o => o.parca + '|' + o.musteri;
const progArsivVar = o => !!(S.progArsiv && S.progArsiv[progArsivAnahtar(o)]);
const progArsivSay = () => Object.keys(S.progArsiv || {}).length;
function progArsivEkle(o) {
  if (!o || o.sav) return;
  S.progArsiv = S.progArsiv || {};
  S.progArsiv[progArsivAnahtar(o)] = S.gun;
  const k = Object.keys(S.progArsiv);
  if (k.length > CAM_ARSIV_MAX) { k.sort((a, b) => S.progArsiv[a] - S.progArsiv[b]); for (const x of k.slice(0, k.length - CAM_ARSIV_MAX)) delete S.progArsiv[x]; }
}

// ---- CAM yazılımı ----
const camYazSev = () => Math.min(CAM_YAZ.length - 1, Math.max(0, S.camYaz || 0));
function camYazCarpan(tekrar) {
  const y = CAM_YAZ[camYazSev()];
  return (1 / y.hiz) * (tekrar && y.tekrar ? y.tekrar : 1);
}
function camYazEngel(i) {
  const y = CAM_YAZ[i];
  if (i === camYazSev()) return 'Kullanımda';
  if (i === 0) return '';
  if (S.makineler.length < y.minMakine) return 'En az ' + y.minMakine + ' makine';
  if (S.para < y.lisans) return 'Yıllık lisans ' + tl(y.lisans);
  return '';
}
function camYazAl(i) {
  i = +i;
  if (!CAM_YAZ[i]) return;
  const e = camYazEngel(i);
  if (e) { toast(e, 'uyari'); return; }
  if (i === 0) { S.camYaz = 0; S.camLisansBit = 0; bildir('Temel CAM yazılımına dönüldü.', 'bilgi'); return; }
  paraEkle(-CAM_YAZ[i].lisans);
  S.camYaz = i; S.camLisansBit = S.gun + 365;
  bildir(CAM_YAZ[i].ad + ' lisansı alındı: ' + tl(CAM_YAZ[i].lisans) + ' / yıl.', 'iyi');
}

// ---- CAM programcısı: seviyeye göre hız ve kurs ----
const camSevSure = (sev, camci) => camci ? CAMCI_SURE_SEV[sev] : CAM_SURE[sev];
function camKursEngel(c) {
  if (c.kursBitis) return 'Kursta';
  if (c.cam >= 5) return 'En üst seviye';
  if (c.gorev) return 'Program yazıyor';
  if (S.para < CAM_KURS.ucret) return tl(CAM_KURS.ucret);
  return '';
}
function camKursaGonder(id) {
  const c = camcilar().find(x => x.id === id);
  if (!c) return;
  const e = camKursEngel(c);
  if (e) { toast(e, 'uyari'); return; }
  paraEkle(-CAM_KURS.ucret);
  c.kursBitis = S.gun + CAM_KURS.gun;
  bildir(c.ad + ' CAM kursuna gitti: ' + CAM_KURS.gun + ' gün çalışamaz (' + tl(CAM_KURS.ucret) + ').', 'bilgi');
}

// ---- Usta operatör tezgâhta basit program yazar ----
function camUstaOp(m, o) {
  if (S.ayarlar.camUsta === false) return null;
  if (!o || o.prog > CAM_USTA.maxProg || isTur(o) !== 'eks3' || o.sav || o.ana || o.seri) return null;
  const p = aktifOperator(m);
  return (p && p.seviye >= CAM_USTA.seviye && operatorHazir(p) && !p.ihbarGun && !p.kursBitis) ? p : null;
}
function camUstaSaat(gece) {
  for (const m of S.makineler) {
    const g = m.ustaProg;
    if (!g || geceSaatiMi() !== !!gece) continue;
    if (!aktifSiparis(g.siparisId)) { m.ustaProg = null; continue; }
    const p = aktifOperator(m);
    if (!p || !operatorHazir(p)) continue;
    g.saat -= haftaDenge(gece);
    if (g.saat <= 0) programTamam(g, 'Usta ' + p.ad, () => { m.ustaProg = null; });
  }
}

// ---- Dış CAM bürosu ----
const camBuroUcret = o => Math.round(CAM_BURO.taban + CAM_BURO.saatBasi * o.prog);
function camBuroGerek(o, isler) {
  if (S.ayarlar.camBuro === false || !o || o.sav) return false;
  const yas = o.kabulGun === undefined ? 0 : S.gun - o.kabulGun;
  const cs = camcilar().filter(c => camVardiya(c) === suCamVardiya() && !c.kursBitis).length;
  if (cs === 0) { if (!(isler.length >= 2 || yas >= 1)) return false; }                      // programı yazacak kimse yok
  else if (isler.reduce((t, x) => t + x.prog * 1.2, 0) / cs < 16) return false;              // programcılar sıradaki işleri bir günden kısa sürede yazar: büroya gerek yok
  return S.para >= camBuroUcret(o) * 4;
}
const camMutlak = () => S.gun * 24 + S.saat;
function camBuroSaat() {
  for (const m of S.makineler) {
    const g = m.buroProg;
    if (!g) continue;
    if (!aktifSiparis(g.siparisId)) { m.buroProg = null; continue; }
    if (camMutlak() >= g.bit) programTamam(g, 'Dış CAM bürosu', () => { m.buroProg = null; });
  }
}
// Sorumlu için alternatif program yazıcı: usta operatör ya da dış büro. Bulursa programı başlatır.
function camAltYazici(musait, o, isler) {
  // Patron boşta ve programı kendisi yazabiliyorsa işi ona bırak: dış büro 1 gün, usta operatör daha yavaş; ikisi de patron meşgulken ya da iş 1 günden uzun beklediyse devreye girer
  const yas0 = o.kabulGun === undefined ? 0 : S.gun - o.kabulGun;
  const patronMusait = !S.patron.gorev && S.patron.enerji >= 3 && patronBurada() && !patronTemizlikte();
  if (patronMusait && yas0 < 1) return false;
  musait = musait.slice().sort((a, b) => (isFazla(a, o) - isFazla(b, o)) || (makineDef(b).hiz * b.carp.hiz - makineDef(a).hiz * a.carp.hiz));
  for (const m of musait) {
    const p = camUstaOp(m, o);
    if (p) { programAta(m, o, { kim: 'usta', p }); S.istat.camUsta = (S.istat.camUsta || 0) + 1; return true; }
  }
  if (camBuroGerek(o, isler) && musait.length) {
    paraEkle(-camBuroUcret(o));
    S.istat.camBuro = (S.istat.camBuro || 0) + 1;
    programAta(musait[0], o, { kim: 'buro' });
    return true;
  }
  return false;
}

// ---- İş yüküne göre CAM kadrosu ----
function camYukEkle(saat) {
  const Y = S.camYuk = S.camYuk || { ema: 0, n: 0, bugun: 0 };
  Y.bugun += saat;
}
const camYukSaat = () => (S.camYuk && S.camYuk.n >= CAM_YUK_GUN) ? S.camYuk.ema : null;
function camGerekHesap(n) {
  const eski = Math.ceil(n / CAM_MAKINE_ORAN), y = camYukSaat();
  if (y === null) return eski;
  const vs = S.mesai.gece ? 2 : 1;
  const ek = (camBekOran() || 0) > 0.1 ? 1 : 0;           // ölçülen yük düşük görünse de makineler program bekliyorsa bir programcı daha gerekir
  return Math.max(1, Math.min(Math.ceil(n / 6) + ek, Math.ceil(y / (CAM_CAMCI_KAPASITE * vs)) + ek));
}
// Gündüz programcıları günlük kapasitenin ne kadarını kullanıyor (0..1+)
function camYukOran() {
  const y = camYukSaat(), c = camcilar().filter(x => !x.kursBitis).length;
  if (y === null) return null;
  return c ? y / (c * CAM_CAMCI_KAPASITE) : 9;
}
function camGunluk() {
  const Y = S.camYuk = S.camYuk || { ema: 0, n: 0, bugun: 0 };
  Y.ema = Y.n ? Y.ema * 0.93 + Y.bugun * 0.07 : Y.bugun; Y.n++; Y.bugun = 0;
  isAzGunluk();
  { const g = Y.bt ? Y.bk / Y.bt : 0; Y.bkE = Y.bkE === undefined ? g : Y.bkE * 0.9 + g * 0.1; Y.bk = 0; Y.bt = 0; }
  for (const c of camcilar()) if (c.kursBitis && S.gun >= c.kursBitis) {
    c.kursBitis = 0; c.cam = Math.min(5, c.cam + 1); c.maas = Math.round(c.maas * (1 + CAM_KURS.artis));
    bildir(c.ad + ' CAM kursunu bitirdi: seviye ' + c.cam + '.', 'iyi');
  }
  if (S.camYaz > 0 && S.gun >= S.camLisansBit) {                   // yıllık lisans yenileme
    const y = CAM_YAZ[S.camYaz];
    if (S.para >= y.lisans * 2) { paraEkle(-y.lisans); S.camLisansBit = S.gun + 365; bildir(y.ad + ' lisansı yenilendi: ' + tl(y.lisans) + '.', 'bilgi'); }
    else { S.camYaz = 0; S.camLisansBit = 0; bildir('CAM lisansı yenilenemedi, Temel yazılıma dönüldü.', 'uyari'); }
  }
  const o = camYukOran();
  if (camYukluMu() && S.gun - (S.camUyariGun || -99) >= 30) {
    S.camUyariGun = S.gun;
    bildir('CAM yetişmiyor: ' + (camBekOran() !== null ? 'işi olan makinelerin %' + Math.round(camBekOran() * 100) + '\'i program bekliyor, ' : '') + 'programcılar günlük kapasitenin %' + Math.round((o || 0) * 100) + '\'ini kullanıyor. 1) CAM\'ci al 2) Yazılımı yükselt 3) Sorumlu programlamayı aç. Ofis ekranının üstündeki kartta her biri tek dokunuşla ilgili ekrana götürür.', 'uyari');
  }
}

// ---- Program durumu: makine ve iş kartlarında "kim yazıyor, kaç saat kaldı, kaçıncı sırada" ----
function programYazan(o) {
  const ayni = g => g && g.siparisId === o.id;
  for (const c of camcilar()) if (ayni(c.gorev)) return { ad: 'CAM: ' + c.ad, saat: c.gorev.saat };
  for (const sr of (typeof sorumlular === 'function' ? sorumlular() : [])) if (ayni(sr.gorev)) return { ad: 'Sorumlu: ' + sr.ad, saat: sr.gorev.saat };
  if (ayni(S.patron.gorev)) return { ad: 'Patron', saat: S.patron.gorev.saat };
  const m = o.makineId ? makineBul(o.makineId) : null;
  if (m && ayni(m.ustaProg)) { const p = aktifOperator(m); return { ad: 'Usta: ' + (p ? p.ad : 'operatör'), saat: m.ustaProg.saat }; }
  if (m && ayni(m.buroProg)) return { ad: 'Dış CAM bürosu', saat: Math.max(1, m.buroProg.bit - camMutlak()) };
  return null;
}
function programSira(o) {
  const bek = S.siparisler.aktif.filter(x => !x.makineId && !x.bitti && !x.projeId && !seriHazirBekler(x) && seriUretimGerek(x))
    .sort((a, b) => ((b.savDur || b.kesDur) ? 1 : 0) - ((a.savDur || a.kesDur) ? 1 : 0) || a.sonGun - b.sonGun);
  const i = bek.findIndex(x => x.id === o.id);
  return i < 0 ? null : { n: i + 1, top: bek.length };
}
// Programı yazılıyorsa ya da sırada bekliyorsa kısa açıklama, değilse ''
function programBilgi(o) {
  if (!o || o.bitti || o.programli) return '';
  if (o.makineId) {
    const y = programYazan(o);
    if (y) return 'Program yazılıyor: ' + progYaz(y.saat) + ' kaldı (' + y.ad + ')';
    return o.onayBekler ? 'Program: patronun onayı bekleniyor' : 'Program yazılıyor';
  }
  const s = programSira(o);
  return s && (S.sorumlu || camcilar().length) ? 'Program sırası: ' + s.n + '. sırada (' + s.top + ' iş bekliyor)' : '';
}

// ---- Arayüz ----
function camKarti() {
  const s = (a, b, c) => '<div class="satir"><span>' + a + '</span><b class="' + (c || '') + '">' + b + '</b></div>';
  const o = camYukOran(), g = camGerek(), m = camMevcut();
  let h = '<div class="alt">Program arşivi: aynı müşterinin aynı parçası tekrar gelirse program arşivden ' + CAM_ARSIV_SAAT + ' saatte yüklenir. Teklif kartında "Program hazır" etiketi görünür.</div>' +
    s('Arşivdeki program', progArsivSay() + ' adet') +
    s('CAM yükü', o === null ? 'ölçülüyor' : '%' + Math.round(o * 100), o !== null && o > 0.9 ? 'kotu' : 'iyi') +
    s('CAM kadrosu (gündüz)', m.gunduz + ' / ' + g.gunduz + ' gerekli', m.gunduz < g.gunduz ? 'kotu' : 'iyi') +
    '<div class="alt-baslik">CAM yazılımı</div>';
  CAM_YAZ.forEach((y, i) => {
    const e = camYazEngel(i), kul = i === camYazSev();
    h += '<div class="satir" style="flex-wrap:wrap"><span>' + (kul ? '✓ ' : '○ ') + y.ad + (y.lisans ? ' · ' + tl(y.lisans) + '/yıl' : '') + '<br><small style="color:var(--yazi2)">' + y.not + '</small></span>' +
      '<button class="btn kucuk ' + (kul ? '' : e ? 'pasif' : 'birincil') + '" data-act="camyaz" data-i="' + i + '">' + (kul ? 'Kullanımda' : e ? e : (i < camYazSev() ? 'Düşür' : 'Satın al')) + '</button></div>';
  });
  if (S.camYaz > 0) h += '<div class="alt">Lisans yenileme: ' + Math.max(0, S.camLisansBit - S.gun) + ' gün sonra.</div>';
  h += '<div class="alt-baslik">Yardımcı yollar</div>' +
    '<div class="satir" style="flex-wrap:wrap"><span>Usta operatör programlama<br><small style="color:var(--yazi2)">Seviye ' + CAM_USTA.seviye + '+ operatör basit 3 eksen işini tezgâhta programlar (%' + Math.round((CAM_USTA.yavas - 1) * 100) + ' daha yavaş). ' + (S.istat.camUsta || 0) + ' kez kullanıldı.</small></span>' +
    '<button class="btn kucuk ' + (S.ayarlar.camUsta === false ? '' : 'birincil') + '" data-act="camusta">' + (S.ayarlar.camUsta === false ? 'Kapalı' : 'Açık') + '</button></div>' +
    '<div class="satir" style="flex-wrap:wrap"><span>Dış CAM bürosu<br><small style="color:var(--yazi2)">İş başına ' + tl(CAM_BURO.taban) + ' + ' + tl(CAM_BURO.saatBasi) + '/saat program, 1 gün sürer. Kuyruk taşınca sorumlu otomatik kullanır. ' + (S.istat.camBuro || 0) + ' kez kullanıldı.</small></span>' +
    '<button class="btn kucuk ' + (S.ayarlar.camBuro === false ? '' : 'birincil') + '" data-act="camburo">' + (S.ayarlar.camBuro === false ? 'Kapalı' : 'Açık') + '</button></div>';
  return h;
}
// CAM yükü %90'ı geçince öneri kartı (Ofis ekranının üstünde ve Personel sayfasında)
// Gerçek darboğaz ölçüsü: mesai saatlerinde, uygun işi bekleyen ama tüm programcılar meşgul olduğu için başlayamayan makinelerin payı (günlük ortalama)
function camBekSay() {
  const Y = S.camYuk = S.camYuk || { ema: 0, n: 0, bugun: 0 };
  const mk = S.makineler.filter(m => !m.atRezerve && S.gun >= m.kurulumGunu);
  if (!mk.length || camciSec() || !camcilar().length) return;
  const bek = mk.filter(m => makineMusait(m) && makineyeGercekIs(m) && !gercekBekleyenIs().some(o => makineUygunIs(m, o) && o.onayBekler)).length;
  Y.bk = (Y.bk || 0) + bek; Y.bt = (Y.bt || 0) + mk.length;
}
const camBekOran = () => (S.camYuk && S.camYuk.bkE !== undefined && S.camYuk.n >= CAM_YUK_GUN) ? S.camYuk.bkE : null;
const camYukluMu = () => { const o = camYukOran(), b = camBekOran(); return S.makineler.length >= 8 && ((o !== null && o > 0.9) || (b !== null && b > 0.1)); };
function camOneriKarti() {
  if (!camYukluMu()) return '';
  const o = camYukOran(), k = (typeof K === 'function' ? K() : S.kurallar) || {}, sy = camYazSev(), son = sy >= CAM_YAZ.length - 1;
  const sir = typeof programSira === 'function' ? S.siparisler.aktif.filter(x => !x.makineId && !x.bitti && !x.projeId && seriUretimGerek(x)).length : 0;
  const oner = [];
  oner.push(['camonericam', 'CAM\'ci al', S.camciAdaylari && S.camciAdaylari.length ? S.camciAdaylari.length + ' aday var' : 'şu an aday yok, yenisi gelince']);
  if (!son) { const e = camYazEngel(sy + 1); oner.push(['camoneriyaz', 'Yazılımı yükselt', CAM_YAZ[sy + 1].ad + (e ? ' · ' + e : '')]); }
  if (S.sorumlu && !k.programSorumlu) oner.push(['camonerisor', 'Sorumlu programlamayı aç', 'sorumlu programları kendisi yazar']);
  return '<div class="kart bolum-ofis"><div class="kart-ust"><div><h3>CAM yetişmiyor</h3><div class="alt kotu">' + (camBekOran() !== null ? 'Makine saatinin %' + Math.round(camBekOran() * 100) + '\'i programcı bekleyerek kaybediliyor. ' : '') + 'Programcılar günlük kapasitenin %' + Math.round((o || 0) * 100) + '\'ini kullanıyor' + (sir ? ', sırada ' + sir + ' iş var' : '') + '.</div></div><span class="et uyari">İK uyarısı</span></div>' +
    oner.map((x, i) => '<div class="satir" style="flex-wrap:wrap"><span>' + (i + 1) + ') ' + x[1] + '<br><small style="color:var(--yazi2)">' + x[2] + '</small></span><button class="btn kucuk birincil" data-act="' + x[0] + '">Git</button></div>').join('') + '</div>';
}
const CAM_EYLEM = {
  camonericam: () => { EYLEMLER.isealim({ rol: 'cam' }); },
  camoneriyaz: () => { UI.modal = null; UI.sekme = 'ofis'; S.ayarlar.akor = S.ayarlar.akor || {}; S.ayarlar.akor['ofis.cam'] = true; },
  camonerisor: () => { UI.modal = null; UI.sekme = 'personel'; },
  camyaz: d => camYazAl(d.i),
  camusta: () => { S.ayarlar.camUsta = S.ayarlar.camUsta === false; },
  camburo: () => { S.ayarlar.camBuro = S.ayarlar.camBuro === false; },
  camkurs: d => camKursaGonder(+d.id)
};
