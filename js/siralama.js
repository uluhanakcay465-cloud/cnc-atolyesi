// =====================================================================
// SIRALAMA — sanal rakip firmalar (Türkiye ~300, Avrupa ~200), şirket değeri, ödüller, rozetler
// Sunucu yok: tüm rakipler oyun içinde kendi kendine gelişir. Oyun yalnızca SIRA_KAYNAK arayüzünü kullanır;
// ileride gerçek oyuncu sıralaması (Firebase vb.) için yeni bir kaynak nesnesi yazıp SIRA_KAYNAK'a atamak yeter:
//   { ad, hazirla(), aylikIlerlet(), firmalar(bolge), oyuncuYolla(metrik), haber() }
// =====================================================================

const SIRA_TR_N = 300, SIRA_AB_N = 200;
const SIRA_AB_ILK_N = 50;                 // Türkiye'de ilk 50'ye girince Avrupa listesi açılır (ihracat başlayınca da açılır)
const SIRA_KAR_CARPAN = 5;                // şirket değeri = net varlık + yıllık kârın 5 katı
const SIRA_CIRO_CALISAN = 700000;         // yıllık ciro / çalışan (rakip çalışan sayısı tahmini)
const SIRA_HABER_MAX = 40;
const SIRA_REKABET_ARALIK = [0.5, 1.6];   // oyuncunun değerine yakın rakipler biraz daha hızlı büyür
const SIRA_REKABET_EK = 0.003;            // aylık ek büyüme

const SIRA_SEKTORLER = ['Otomotiv yan sanayi', 'Kalıp ve takım', 'Hassas işleme', 'Hidrolik-pnömatik', 'Savunma ve havacılık', 'Medikal', 'Genel imalat', 'Beyaz eşya', 'Tarım makineleri'];
const SIRA_TR_SEHIRLER = [      // [ad, bulunma eki, ağırlık]
  ['İstanbul', "İstanbul'da", 16], ['Kocaeli', "Kocaeli'de", 9], ['Bursa', "Bursa'da", 9], ['İzmir', "İzmir'de", 8], ['Ankara', "Ankara'da", 7], ['Konya', "Konya'da", 6],
  ['Gaziantep', "Gaziantep'te", 5], ['Kayseri', "Kayseri'de", 5], ['Eskişehir', "Eskişehir'de", 4], ['Manisa', "Manisa'da", 4], ['Sakarya', "Sakarya'da", 3], ['Adana', "Adana'da", 3],
  ['Tekirdağ', "Tekirdağ'da", 3], ['Denizli', "Denizli'de", 3], ['Samsun', "Samsun'da", 2], ['Mersin', "Mersin'de", 2], ['Antalya', "Antalya'da", 1], ['Balıkesir', "Balıkesir'de", 2],
  ['Çorum', "Çorum'da", 2], ['Trabzon', "Trabzon'da", 1], ['Malatya', "Malatya'da", 1], ['Kahramanmaraş', "Kahramanmaraş'ta", 2], ['Aydın', "Aydın'da", 1], ['Düzce', "Düzce'de", 1], ['Bilecik', "Bilecik'te", 1]
];
const SIRA_AB_ULKELER = {       // ağırlık, soyadlar, ekler, hukuki ek, ihracat yönü (-ya)
  'Almanya': { a: 35, ek: "Almanya'da", yon: "Almanya'ya", hk: ' GmbH', soy: ['Müller', 'Schneider', 'Weber', 'Becker', 'Hoffmann', 'Schulz', 'Keller', 'Brandt', 'Lehmann', 'Vogel', 'Krüger', 'Maier'], son: ['Präzision', 'Fräswerk', 'Metallbau', 'Zerspanung', 'Werkzeugbau', 'Feinmechanik'] },
  'İtalya': { a: 20, ek: "İtalya'da", yon: "İtalya'ya", hk: ' S.r.l.', soy: ['Rossi', 'Bianchi', 'Conti', 'Romano', 'Greco', 'Marino', 'Gallo', 'Costa', 'Fontana', 'Riva'], son: ['Meccanica', 'Officine', 'Lavorazioni', 'Stampi', 'Precisione'] },
  'Fransa': { a: 12, ek: "Fransa'da", yon: "Fransa'ya", hk: ' SARL', soy: ['Dubois', 'Laurent', 'Moreau', 'Fournier', 'Girard', 'Lambert', 'Mercier', 'Roux', 'Faure', 'Blanc'], son: ['Usinage', 'Mécanique', 'Outillage', 'Précision', 'Industries'] },
  'İspanya': { a: 8, ek: "İspanya'da", yon: "İspanya'ya", hk: ' S.L.', soy: ['García', 'Ruiz', 'Navarro', 'Molina', 'Ortega', 'Serrano', 'Iglesias', 'Vidal'], son: ['Mecanizados', 'Utillajes', 'Precisión', 'Talleres'] },
  'Polonya': { a: 8, ek: "Polonya'da", yon: "Polonya'ya", hk: ' Sp. z o.o.', soy: ['Kowalski', 'Nowak', 'Wiśniewski', 'Zieliński', 'Lewandowski', 'Kamiński', 'Wójcik'], son: ['Obróbka', 'Precyzja', 'Metal', 'Mechanika'] },
  'Hollanda': { a: 7, ek: "Hollanda'da", yon: "Hollanda'ya", hk: ' B.V.', soy: ['De Vries', 'Jansen', 'Bakker', 'Visser', 'Smit', 'Meijer'], son: ['Precisie', 'Metaal', 'Verspaning', 'Techniek'] },
  'Çekya': { a: 5, ek: "Çekya'da", yon: "Çekya'ya", hk: ' s.r.o.', soy: ['Novák', 'Svoboda', 'Dvořák', 'Černý', 'Procházka'], son: ['Obrábění', 'Přesnost', 'Kovo', 'Strojírna'] },
  'Avusturya': { a: 5, ek: "Avusturya'da", yon: "Avusturya'ya", hk: ' GmbH', soy: ['Gruber', 'Huber', 'Bauer', 'Wagner', 'Pichler', 'Steiner'], son: ['Präzisionstechnik', 'Metalltechnik', 'Fertigung', 'Dreherei'] }
};
const SIRA_TR_SOYAD = ['Kaya', 'Özdemir', 'Yıldız', 'Demirci', 'Çelik', 'Şahin', 'Aydın', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Erdem', 'Polat', 'Yavuz', 'Güneş', 'Aksoy', 'Karaca', 'Tunç', 'Sönmez', 'Bayrak', 'Uçar', 'Keskin', 'Toprak', 'Yalçın', 'Ateş', 'Başaran', 'Coşkun', 'Eren', 'Gül', 'Işık', 'Kurt', 'Önal', 'Sezer', 'Tekin', 'Uysal', 'Vural', 'Yücel', 'Zengin', 'Akın'];
const SIRA_TR_ON = ['Ege', 'Anadolu', 'Marmara', 'Toros', 'Trakya', 'Akdeniz', 'Karadeniz', 'Çınar', 'Boğaziçi', 'Kızılırmak', 'Fırat', 'Sakarya Vadisi', 'Meram', 'Uludağ', 'Erciyes', 'Tuna', 'Altın', 'Güney', 'Kuzey', 'Doğu', 'Batı', 'Öz', 'Yeni', 'Ovaçay', 'Karasu', 'Dereli', 'Çamlık', 'Kuzeybatı', 'Yüksel', 'Bereket'];
const SIRA_TR_SON = ['Makina', 'Kalıp', 'Hassas', 'Metal', 'İşleme', 'Otomasyon', 'Talaşlı İmalat', 'Tornacılık', 'Endüstri', 'Mühendislik', 'Takım', 'Hidrolik', 'Makine Sanayi', 'Freze'];

// karakter: a = atılgan, d = dengeli, t = temkinli, k = küçülen
const SIRA_KARAKTER = {
  a: { ad: 'Atılgan', mu: 0.34, vol: 0.055, iflas: 0.0035 },
  d: { ad: 'Dengeli', mu: 0.19, vol: 0.025, iflas: 0.0012 },
  t: { ad: 'Temkinli', mu: 0.10, vol: 0.012, iflas: 0.0006 },
  k: { ad: 'Küçülen', mu: -0.09, vol: 0.022, iflas: 0.008 }
};
const SIRA_BOLGE_MU = { TR: 0, AB: -0.08 };        // Avrupa'da büyüme yıllık daha yavaş
const SIRA_KAT = [
  { id: 'deger', ad: 'Şirket değeri', kisa: 'Değer' },
  { id: 'ciro', ad: 'Yıllık ciro', kisa: 'Ciro' },
  { id: 'buyume', ad: 'Büyüme hızı (son 12 ay)', kisa: 'Büyüme' },
  { id: 'calisan', ad: 'Çalışan sayısı', kisa: 'Çalışan' },
  { id: 'ihracat', ad: 'İhracat', kisa: 'İhracat' }
];
const SIRA_ODULLER = [
  { id: 'trBuyume50', ad: "Türkiye'nin en hızlı büyüyen 50 imalatçısı", bolge: 'TR', kat: 'buyume', n: 50, oran: 0.004, min: 40000, itibar: 3 },
  { id: 'trIhracat10', ad: 'Yılın ihracatçısı (Türkiye ilk 10)', bolge: 'TR', kat: 'ihracat', n: 10, oran: 0.003, min: 50000, itibar: 3 },
  { id: 'trDeger10', ad: "Türkiye'nin en büyük 10 imalatçısı", bolge: 'TR', kat: 'deger', n: 10, oran: 0.002, min: 100000, itibar: 5 },
  { id: 'trCiro25', ad: 'Yılın en yüksek cirolu 25 firması', bolge: 'TR', kat: 'ciro', n: 25, oran: 0.002, min: 50000, itibar: 2 },
  { id: 'abBuyume50', ad: "Avrupa'nın en hızlı büyüyen 50 imalatçısı", bolge: 'AB', kat: 'buyume', n: 50, oran: 0.004, min: 60000, itibar: 4 },
  { id: 'abDeger100', ad: "Avrupa'nın en büyük 100 imalatçısı", bolge: 'AB', kat: 'deger', n: 100, oran: 0.002, min: 80000, itibar: 4 }
];
const SIRA_ROZETLER = [
  { id: 'tr100', ad: 'İlk 100', bolge: 'TR', n: 100 }, { id: 'tr10', ad: 'İlk 10', bolge: 'TR', n: 10 }, { id: 'tr1', ad: 'Türkiye birincisi', bolge: 'TR', n: 1 },
  { id: 'ab100', ad: 'Avrupa ilk 100', bolge: 'AB', n: 100 }, { id: 'ab1', ad: 'Avrupa birincisi', bolge: 'AB', n: 1 }
];

// ---------------------------------------------------------------------
// Küçük yardımcılar
// ---------------------------------------------------------------------
const srRnd = () => Math.random();
const srNorm = () => { let u = 0, v = 0; while (!u) u = srRnd(); while (!v) v = srRnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const srPick = a => a[Math.floor(srRnd() * a.length)];
const srAgirlikli = (liste, f) => { const t = liste.reduce((s, x) => s + f(x), 0); let r = srRnd() * t; for (const x of liste) { r -= f(x); if (r <= 0) return x; } return liste[liste.length - 1]; };
const siraAyNo = () => Math.floor((S.gun - 1) / 30);
const siraAyKesir = () => (S.gun - 1) / 30;

// ---------------------------------------------------------------------
// Sanal kaynak: rakipleri üretir ve her ay ilerletir
// ---------------------------------------------------------------------
function siraIsim(u) {
  for (let t = 0; t < 40; t++) {
    let ad;
    if (u === 'TR') ad = srRnd() < 0.62 ? srPick(SIRA_TR_SOYAD) + ' ' + srPick(SIRA_TR_SON) : srPick(SIRA_TR_ON) + ' ' + srPick(SIRA_TR_SON);
    else { const c = SIRA_AB_ULKELER[S.sira._ulke]; ad = srPick(c.soy) + ' ' + srPick(c.son); if (t > 12) ad += c.hk; }
    if (t > 25) ad += ' ' + (t - 24) + '.';
    if (!S.sira.adlar[ad] && firmaCompact(ad) !== firmaCompact(firmaAdi())) { S.sira.adlar[ad] = 1; return ad; }      // oyuncunun adıyla aynı olamaz
  }
  const e = 'Firma ' + Math.floor(srRnd() * 99999); S.sira.adlar[e] = 1; return e;
}
function siraFirmaUret(u, ilk) {
  const R = S.sira;
  let sehir, ek;
  if (u === 'TR') { const c = srAgirlikli(SIRA_TR_SEHIRLER, x => x[2]); sehir = c[0]; ek = c[1]; }
  else { const k = srAgirlikli(Object.keys(SIRA_AB_ULKELER), x => SIRA_AB_ULKELER[x].a); R._ulke = k; sehir = k; ek = SIRA_AB_ULKELER[k].ek; }
  const kr = ilk ? srAgirlikli(['a', 'd', 't', 'k'], x => ({ a: 18, d: 42, t: 26, k: 14 })[x]) : srAgirlikli(['a', 'd', 't'], x => ({ a: 45, d: 45, t: 10 })[x]);
  const ad = siraIsim(u);
  // değer dağılımı: log-normal. Yeni kurulanlar küçük başlar.
  let v = u === 'TR' ? Math.exp(Math.log(6e6) + 1.55 * srNorm()) : Math.exp(Math.log(25e6) + 1.5 * srNorm());
  v = u === 'TR' ? sinirla(v, 0.8e6, 3e9) : sinirla(v, 3e6, 8e9);
  if (!ilk) v = (u === 'TR' ? 0.8e6 : 3e6) * (1 + srRnd() * 1.2);
  const ihr = u === 'AB' ? (srRnd() < 0.7 ? 0.15 + srRnd() * 0.35 : 0) : (srRnd() < 0.22 ? 0.08 + srRnd() * 0.5 : 0);
  const K = SIRA_KARAKTER[kr], mm = Math.pow(1 + K.mu + SIRA_BOLGE_MU[u], 1 / 12) - 1;
  const h = []; for (let j = 0; j < 12; j++) h.push(Math.round(v / Math.pow(1 + mm, 12 - j) * Math.exp(0.01 * srNorm())));
  return { i: R.sayac++, a: ad, u, s: sehir, l: ek, k: Math.floor(srRnd() * SIRA_SEKTORLER.length), c: kr, v: Math.round(v), r: Math.round((0.6 + srRnd() * 1.0) * 100) / 100, ih: Math.round(ihr * 100) / 100, h, e: 1, pk: Math.round(v), yeni: ilk ? 0 : 1 };
}
function siraKur() {
  if (S.sira && S.sira.rakipler) return S.sira;
  S.sira = { surum: 1, sayac: 1, adlar: {}, rakipler: [], ayNo: siraAyNo(), pz: { TR: 0, AB: 0 }, haberler: [], oy: [], taban: null, oyuncuV: [], rank: { tr: null, ab: null }, degisim: null,
    ciroAy: 0, ihrAy: 0, ihrToplam: 0, abAcik: false, rozet: {}, oduller: [], yil: 0, toren: null, torenBekle: false, bekleyen: [] };
  for (let i = 0; i < SIRA_TR_N; i++) S.sira.rakipler.push(siraFirmaUret('TR', true));
  for (let i = 0; i < SIRA_AB_N; i++) S.sira.rakipler.push(siraFirmaUret('AB', true));
  S.sira.taban = { ay: siraAyKesir(), nv: krediNetVarlik() + siraYatirimDegeri() };
  const d = siraDurum(); S.sira.rank = { tr: d.tr.girdi ? d.tr.sira : null, ab: d.ab.girdi ? d.ab.sira : null };
  return S.sira;
}
function siraHaber(metin, onemli) {
  const R = S.sira;
  R.haberler.unshift({ gun: S.gun, metin });
  if (R.haberler.length > SIRA_HABER_MAX) R.haberler.length = SIRA_HABER_MAX;
  if (onemli) bildir(metin, 'bilgi', { sev: 0, popup: false });
}
// Rakipler için türetilmiş değerler
const siraCiro = r => r.v * r.r;
const siraCalisanRakip = r => Math.max(2, Math.round(siraCiro(r) / (SIRA_CIRO_CALISAN * Math.pow(1.005, (S.sira.ayNo || 0)))));
const siraBuyumeRakip = r => r.h[0] > 0 ? r.v / r.h[0] - 1 : 0;
function siraTuret(r) { const c = siraCiro(r); return { deger: r.v, ciro: c, buyume: siraBuyumeRakip(r), calisan: siraCalisanRakip(r), ihracat: c * r.ih }; }

function siraRakipAyi(r, ilgi) {
  const R = S.sira, K = SIRA_KARAKTER[r.c];
  const mm = Math.pow(1 + K.mu + SIRA_BOLGE_MU[r.u], 1 / 12) - 1;
  let g = mm + K.vol * srNorm() + R.pz[r.u];
  if (ilgi && r.v > ilgi * SIRA_REKABET_ARALIK[0] && r.v < ilgi * SIRA_REKABET_ARALIK[1]) g += SIRA_REKABET_EK;     // oyuncu büyüdükçe yakın rakipler de hızlanır
  r.v = Math.round(r.v * Math.max(0.7, 1 + g));
  r.h.push(r.v); if (r.h.length > 12) r.h.shift();
  if (r.v > r.pk) r.pk = r.v;
  if (srRnd() < 0.002) r.r = Math.round(sinirla(r.r + srNorm() * 0.1, 0.5, 1.8) * 100) / 100;
  if (r.c === 'k' && srRnd() < 0.03) r.c = 'd';                  // toparlanan firma
  else if (r.c === 'd' && srRnd() < 0.004) r.c = 'k';
  else if (r.c === 'a' && srRnd() < 0.01) r.c = 'd';
}
function siraAyDevri() {
  const R = S.sira, ilgi = siraOyuncuDeger();
  const olay = [];
  for (const r of R.rakipler) {
    if (!r.e) {                                                   // batmış firma: yerine yeni kurulan gelir
      if (R.ayNo >= r.bk) { const y = siraFirmaUret(r.u, false); Object.assign(r, y); if (srRnd() < 0.5) olay.push({ t: 'yeni', r }); }
      continue;
    }
    siraRakipAyi(r, ilgi);
    const K = SIRA_KARAKTER[r.c];
    let pb = K.iflas + (r.v < r.pk * 0.55 ? 0.012 : 0);
    if (R.pz[r.u] < -0.01) pb *= 2;
    if (srRnd() < pb) { r.e = 0; r.bk = R.ayNo + 1 + Math.floor(srRnd() * 3); olay.push({ t: 'iflas', r }); continue; }
    const x = srRnd();
    if (x < (r.c === 'a' ? 0.012 : r.c === 'd' ? 0.006 : 0.002)) { r.v = Math.round(r.v * (1.1 + srRnd() * 0.15)); olay.push({ t: 'fabrika', r }); }
    else if (x < 0.02 && !r.ih && r.u === 'TR') { r.ih = Math.round((0.08 + srRnd() * 0.25) * 100) / 100; olay.push({ t: 'ihracat', r }); }
    else if (x < 0.03) olay.push({ t: srRnd() < 0.5 ? 'makine' : 'sozlesme', r });
    else if (r.c === 'k' && x < 0.04) olay.push({ t: 'kucul', r });
  }
  R.pz.TR = R.pz.TR * 0.85 + srNorm() * 0.006; R.pz.AB = R.pz.AB * 0.85 + srNorm() * 0.004;
  if (srRnd() < 0.015) { R.pz.TR -= 0.035; olay.push({ t: 'durgun' }); }
  siraHaberleriYaz(olay);
}
function siraHaberleriYaz(olay) {
  const R = S.sira, d = siraDurum();
  // haber: oyuncuya yakın ya da ilk 100'deki firmalar öne çıkar
  const sirala = bolge => R.rakipler.filter(r => r.e && r.u === bolge).sort((a, b) => b.v - a.v);
  const sira = {}; ['TR', 'AB'].forEach(b => sirala(b).forEach((r, i) => { sira[r.i] = i + 1; }));
  const onemli = r => r && r.e !== undefined && ((sira[r.i] || 999) <= 100 || (d.tr.girdi && r.u === 'TR' && Math.abs((sira[r.i] || 999) - d.tr.sira) <= 25));
  let n = 0;
  for (const o of olay) {
    const r = o.r; if (n >= 2) break;
    if (o.t === 'durgun') { siraHaber('Sektörde genel bir durgunluk var; Türkiye genelinde imalatçıların büyümesi yavaşladı.', true); n++; continue; }
    if (!r || !(onemli(r) || o.t === 'iflas' && (sira[r.i] || 999) <= 220)) continue;
    const kisa = SIRA_SEKTORLER[r.k].toLowerCase();
    const yeniYer = r.u === 'TR' ? srPick(SIRA_TR_SEHIRLER)[1] : SIRA_AB_ULKELER[srPick(Object.keys(SIRA_AB_ULKELER))].ek;
    const m = {
      fabrika: r.a + ' ' + yeniYer + ' yeni fabrika açtı.', iflas: r.a + ' iflas etti.', ihracat: r.a + ' ' + SIRA_AB_ULKELER[srPick(Object.keys(SIRA_AB_ULKELER))].yon + ' ihracata başladı.',
      makine: r.a + ' 5 eksen tezgâh yatırımı yaptı.', sozlesme: r.a + ', ' + kisa + ' alanında yeni bir sözleşme imzaladı.', kucul: r.a + ' üretimi daralttı, çalışan sayısını azalttı.',
      yeni: 'Yeni kurulan ' + r.a + ' ' + r.l + ' faaliyete başladı.'
    }[o.t];
    if (m) { siraHaber(m, true); n++; }
  }
}

// ---------------------------------------------------------------------
// Oyuncunun ölçüleri
// ---------------------------------------------------------------------
function siraCalisanOyuncu() {
  let n = 1;                                                       // patron
  for (const V of krediTesisleri()) n += (V.personel || []).length + (V.stajyerler || []).length + (V.camcilar || []).length + (V.sorumlu ? 1 : 0) + (V.sorumlu2 ? 1 : 0);
  n += (typeof ofisUzmanSayisi === 'function' ? ofisUzmanSayisi() : 0) + (S.fm ? 1 : 0) + (S.gm ? 1 : 0);
  if (S.kalite && S.kalite.kadro) n += Object.keys(S.kalite.kadro).filter(k => S.kalite.kadro[k]).length;
  return n;
}
function siraKarYillik(nv) {
  const R = S.sira, snaps = [R.taban].concat(R.oy.map(x => ({ ay: x.ay, nv: x.nv })));
  const ref = snaps[Math.max(0, snaps.length - 13)], m = siraAyKesir() - ref.ay;
  if (m < 1) return 0;
  const k = (nv - ref.nv) * 12 / Math.max(6, m), t = Math.max(nv, 0);     // kısa dönemde dalgalanmasın: en az 6 aylık yıllıklandırma, uç değerler sınırlı
  return sinirla(k, -0.3 * t, 2 * t);
}
// Binalar, tesis yatırımları ve stok: krediNetVarlik'e (nakit+makine+döküm ekipmanı-borç) eklenir; yatırım yapınca değer düşmez
function siraYatirimDegeri() {
  let t = 0;
  const L = S.subeler ? S.subeler.liste : null;
  krediTesisleri().forEach((V, i) => {
    let y = Math.max(0, (V.yerler || []).length - 4) * AYAR.yerFiyati;                                // açılan ek makine yerleri
    const sa = V.sanayi;
    if (sa) {
      for (let k = 1; k <= (sa.kademe || 0); k++) y += SANAYI_KADEMELER[k].ucret;                       // yan bölme, arka hol
      for (let k = 1; k <= (sa.trafo || 0); k++) y += SANAYI_TRAFO[k].ucret;                           // ana trafo yükseltmeleri
      for (const e of (sa.ekTrafo || [])) if (e.asama === 'bitti') y += e.ucret || 0;                  // ek trafolar
      if (sa.kompresor) y += SANAYI_KOMPRESOR_UCRET;
      if (sa.vinc) y += SANAYI_VINC_UCRET;
      if (sa.bolumler && sa.bolumler.hassas) y += SANAYI_HASSAS_UCRET;
    }
    y += osbGayrimenkulDegeri(V);                                                                       // OSB arsa + bina + hol + altyapı
    const b = L && L[i];                                                                                // şube binası genişletmeleri
    if (b && b.kademe) for (let k = 1; k <= b.kademe; k++) y += SUBE.kademeler[k].ucret || 0;
    for (const m of (V.makineler || [])) if (m.robot) {                                               // robot hücresi, palet yükseltmeleri, sensör
      y += ROBOT_HUCRE_UCRET; for (let k = 1; k <= (m.robot.palet || 0); k++) y += ROBOT_PALET_UCRET[k] || 0;
    }
    for (const m of (V.makineler || [])) if (m.sensor) y += SENSOR_UCRET;
    t += y;                                                                                            // yatırım bedeli değerinde kalır: yatırım yapınca değer düşmez
    const st = V.stok || {};
    t += (st.ucuz || 0) * UCLAR.ucuz.fiyat + (st.pahali || 0) * UCLAR.pahali.fiyat;                    // uç stoku
  });
  return Math.round(t);
}
function siraOyuncu() {
  const R = siraKur(), nv = krediNetVarlik() + siraYatirimDegeri() + dikeyYatirimDegeri() + harcYatirimDegeri(), kar = siraKarYillik(nv);
  const deger = Math.max(0, Math.round(nv + SIRA_KAR_CARPAN * kar));
  const toplam = k => R.oy.reduce((t, x) => t + x[k], 0);
  const ay = Math.min(12, R.oy.length), kesir = Math.min(1, ((S.gun - 1) % 30 + 1) / 30), sure = Math.max(1, ay + kesir);
  const ciro = Math.round((R.oy.slice(-12).reduce((t, x) => t + x.c, 0) + R.ciroAy) * 12 / sure);
  const ihr = Math.round((R.oy.slice(-12).reduce((t, x) => t + x.i, 0) + R.ihrAy) * 12 / sure);
  let buyume = null;
  const ref = R.oyuncuV.length ? R.oyuncuV[Math.max(0, R.oyuncuV.length - 12)] : null;
  if (ref && ref.v > 0) { const m = siraAyKesir() - ref.ay; if (m >= 3) buyume = Math.pow(deger / ref.v, 12 / m) - 1; }
  return { netVarlik: nv, kar, deger, ciro, ihracat: ihr, buyume, calisan: siraCalisanOyuncu() };
}
const siraOyuncuDeger = () => { try { return siraOyuncu().deger; } catch (e) { return 0; } };
function siraGelirYaz(tutar, o) {
  if (!S.sira) return;
  S.sira.ciroAy += tutar;
  if (o && o.ihr) { S.sira.ihrAy += tutar; S.sira.ihrToplam += tutar; }
}

// ---------------------------------------------------------------------
// Sıralama hesapları (arayüz yalnızca bunları kullanır)
// ---------------------------------------------------------------------
const siraAktif = bolge => S.sira.rakipler.filter(r => r.e && r.u === bolge);
function siraDurum() {
  const R = S.sira, o = siraOyuncu(), out = { oyuncu: o };
  for (const b of ['TR', 'AB']) {
    const L = siraAktif(b), ust = L.filter(r => r.v > o.deger).length;
    out[b.toLowerCase()] = { sira: ust + 1, toplam: L.length, girdi: ust + 1 <= L.length && o.deger > 0 && (b === 'TR' || R.abAcik) };
  }
  return out;
}
// kategori için sıralı satırlar (oyuncu girdiyse içinde)
function siraListe(bolge, kat, sehir) {
  const R = siraKur(), d = siraDurum(), o = d.oyuncu, b = bolge === 'AB' ? 'ab' : 'tr';
  let rows = siraAktif(bolge).filter(r => (!sehir || r.s === sehir) && (kat !== 'ihracat' || r.ih > 0)).map(r => ({ r, ad: r.a, alt: r.s + ' · ' + SIRA_SEKTORLER[r.k], t: siraTuret(r), oyuncu: false }));
  const girdi = sehir ? true : d[b].girdi;
  const sehirdeyim = !sehir || siraOyuncuSehirleri().indexOf(sehir) >= 0;
  let oyuncuVar = girdi && sehirdeyim && !(bolge === 'AB' && !R.abAcik) && (kat !== 'ihracat' || o.ihracat > 0) && (kat !== 'buyume' || o.buyume !== null);
  if (sehir && bolge === 'TR') oyuncuVar = sehirdeyim && (kat !== 'ihracat' || o.ihracat > 0) && (kat !== 'buyume' || o.buyume !== null);
  if (oyuncuVar) rows.push({ r: null, ad: siraFirmaAdi(), alt: siraOyuncuSehirleri().join(', '), t: { deger: o.deger, ciro: o.ciro, buyume: o.buyume, calisan: o.calisan, ihracat: o.ihracat }, oyuncu: true });
  rows.sort((a, b2) => b2.t[kat] - a.t[kat]);
  rows.forEach((x, i) => { x.sira = i + 1; });
  const sinir = bolge === 'TR' ? SIRA_TR_N : SIRA_AB_N;
  if (!sehir) rows = rows.filter(x => x.sira <= sinir || x.oyuncu);
  const me = rows.find(x => x.oyuncu);
  return { rows, ben: me ? me.sira : null, girdi: oyuncuVar, toplam: rows.length };
}
const siraFirmaAdi = () => firmaAdi();
function siraOyuncuSehirleri() {
  const a = [SEHIRLER[S.sehir || VARSAYILAN_SEHIR].ad];
  if (S.subeler) for (const b of S.subeler.liste) { const ad = SEHIRLER[b.sehir] && SEHIRLER[b.sehir].ad; if (ad && a.indexOf(ad) < 0) a.push(ad); }
  return a;
}

// ---------------------------------------------------------------------
// Aylık / yıllık akış
// ---------------------------------------------------------------------
function siraGunluk() {
  if (!S || S.iflas) return;
  siraKur();
  while (siraAyNo() > S.sira.ayNo) { S.sira.ayNo++; siraAyKapat(); }
}
function siraAyKapat() {
  const R = S.sira, o = siraOyuncu();
  R.oy.push({ ay: siraAyKesir(), nv: o.netVarlik, v: o.deger, c: R.ciroAy, i: R.ihrAy });
  R.oyuncuV.push({ ay: siraAyKesir(), v: o.deger });
  if (R.oy.length > 14) R.oy.shift();
  if (R.oyuncuV.length > 14) R.oyuncuV.shift();
  R.ciroAy = 0; R.ihrAy = 0;
  siraAyDevri();
  const trS = (d => d.tr.girdi ? d.tr.sira : null)(siraDurum());
  if (!R.abAcik && (R.ihrToplam > 0 || (trS && trS <= SIRA_AB_ILK_N))) {
    R.abAcik = true;
    bildir('Avrupa sıralaması açıldı: ihracat yaptığın ya da Türkiye\'de ilk ' + SIRA_AB_ILK_N + '\'ye girdiğin için artık Avrupalı imalatçılarla da karşılaştırılıyorsun. (Ofis > Sıralama)', 'iyi', { sev: 0, popup: false });
  }
  const dd = siraDurum(), tr2 = dd.tr.girdi ? dd.tr.sira : null, ab2 = dd.ab.girdi ? dd.ab.sira : null;
  R.degisim = { tr: (R.rank.tr && tr2) ? R.rank.tr - tr2 : null, ab: (R.rank.ab && ab2) ? R.rank.ab - ab2 : null, trGirdi: !R.rank.tr && !!tr2, abGirdi: !R.rank.ab && !!ab2, ay: R.ayNo };
  R.rank = { tr: tr2, ab: ab2 };
  siraRozetleri(tr2, ab2);
  if (R.ayNo > 0 && R.ayNo % 12 === 0) siraYilSonu(dd);
}
function siraRozetleri(tr, ab) {
  const R = S.sira;
  for (const z of SIRA_ROZETLER) {
    const s = z.bolge === 'TR' ? tr : ab;
    if (R.rozet[z.id] || !s || s > z.n) continue;
    R.rozet[z.id] = S.gun;
    bildir('Rozet kazandın: ' + z.ad + '!' + (z.bolge === 'TR' ? ' Türkiye sıran ' + s + '.' : ' Avrupa sıran ' + s + '.'), 'iyi', { sev: 1, popup: false, git: { sekme: 'ofis' } });
  }
}
function siraYilSonu(d) {
  const R = S.sira; R.yil++;
  const sonuc = [];
  for (const od of SIRA_ODULLER) {
    if (od.bolge === 'AB' && !R.abAcik) continue;
    const L = siraListe(od.bolge, od.kat), s = L.girdi ? L.ben : null;
    const kazandi = !!s && s <= od.n;
    let para = 0, it = 0;
    if (kazandi) {
      para = Math.round(sinirla(d.oyuncu.deger * od.oran, od.min, 1500000) / 1000) * 1000; it = od.itibar;
      paraEkle(para); S.itibar = sinirla(S.itibar + it, 0, 100);
      R.oduller.push({ yil: R.yil, id: od.id, ad: od.ad, sira: s, para });
    }
    sonuc.push({ id: od.id, ad: od.ad, n: od.n, sira: s, kazandi, para, itibar: it });
  }
  const tr = siraListe('TR', 'deger');
  R.toren = { yil: R.yil, sonuc, tr: d.tr.girdi ? d.tr.sira : null, ab: d.ab.girdi ? d.ab.sira : null, deger: d.oyuncu.deger, ilk3: tr.rows.slice(0, 3).map(x => ({ ad: x.ad, v: x.t.deger, oyuncu: x.oyuncu })) };
  R.torenBekle = true;
  const k = sonuc.filter(x => x.kazandi).length;
  bildir('Oyun yılı ' + R.yil + ' sona erdi. Sıralama töreni: ' + k + ' ödül kazandın.', k ? 'iyi' : 'bilgi', { sev: 1, popup: false, git: { sekme: 'ofis' } });
}
// Büyük müşteriler: sıralama yükseldikçe teklif sıklığı ve parça seçeneği biraz artar
function siraTrSira() { try { if (!S.sira || !S.sira.rank) return null; return S.sira.rank.tr; } catch (e) { return null; } }
function siraTeklifEk() { const s = siraTrSira(); return !s ? 0 : s <= 10 ? 2 : s <= 100 ? 1 : 0; }
function siraItibarEk() { const s = siraTrSira(); return !s ? 0 : s <= 10 ? 8 : s <= 100 ? 4 : s <= 300 ? 2 : 0; }
// Genel müdür raporu satırı
function siraDegisimYazi() {
  const R = S.sira; if (!R || !R.degisim) return null;
  const g = R.degisim, bolgeler = [['Türkiye', g.tr, R.rank.tr, g.trGirdi], ['Avrupa', g.ab, R.rank.ab, g.abGirdi]];
  const p = [];
  for (const [ad, d, s, girdi] of bolgeler) {
    if (girdi && s) p.push(ad + ' sıralamasına ' + s + '. sıradan girdik');
    else if (d > 0) p.push('Bu ay ' + d + ' sıra yükseldik (' + ad + ' ' + s + '.)');
    else if (d < 0) p.push('Bu ay ' + (-d) + ' sıra düştük (' + ad + ' ' + s + '.)');
    else if (s) p.push(ad + ' sıramız ' + s + '. (değişmedi)');
  }
  return p.length ? p.join('; ') : null;
}

// Eski kayıtlar ve sağlayıcı arayüzü
const SIRA_SANAL = { ad: 'sanal', hazirla: siraKur, aylikIlerlet: siraGunluk, firmalar: siraAktif, oyuncuYolla: () => {}, oyuncuSil: kod => {}, haber: () => (S.sira ? S.sira.haberler : []) };
let SIRA_KAYNAK = SIRA_SANAL;

// Gelir kaydı: ofisGelir her teslimatta çağrılır (ciro ve ihracat buradan sayılır)
const _siraOfisGelir = ofisGelir;
ofisGelir = function (tur, tutar, o) {
  const r = _siraOfisGelir.apply(this, arguments);
  try { siraGelirYaz(tutar, o); } catch (e) { /* sıralama kaydı oyunu durdurmaz */ }
  return r;
};

// ---------------------------------------------------------------------
// Arayüz
// ---------------------------------------------------------------------
// Avrupa sekmesinde değerler euro (oyundaki kurla), altında TL karşılığı küçük yazılır
function siraEuro(n) {
  const v = Math.round(n / (S.kur || KUR_BAZ)), a = Math.abs(v), [bol, ek] = a >= 1e9 ? [1e9, ' Mr'] : a >= 1e6 ? [1e6, ' Mn'] : a >= 1e3 ? [1e3, ' bin'] : [1, ''];
  return (v < 0 ? '-' : '') + '€' + (Math.round(a / bol * 10) / 10).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 1 }) + ek;
}
const siraPara = (n, ab) => ab ? siraEuro(n) + '<small class="alt" style="display:block;font-weight:400;font-size:11px">' + tlKisa(n) + '</small>' : tlKisa(n);
const siraSatirDeger = (kat, t, ab) => kat === 'buyume' ? (t.buyume === null ? '—' : '%' + Math.round(t.buyume * 100)) : kat === 'calisan' ? Math.round(t.calisan) + ' kişi' : siraPara(t[kat], ab);
function siraSatir(x, kat, ab) {
  const st = x.oyuncu ? 'background:rgba(246,183,60,.16);border:1px solid #f6b73c;' : '';
  const bildir = x.oyuncu || !x.r ? '' : '<button class="bildir-dugme" data-act="sirabildir" data-id="' + x.r.i + '" data-b="' + (ab ? 'AB' : 'TR') + '" aria-label="Firmayı bildir">Bildir</button>';
  return '<div style="display:grid;grid-template-columns:34px minmax(0,1fr) auto' + (bildir ? ' auto' : '') + ';gap:6px;align-items:center;padding:5px 6px;border-radius:8px;' + st + '"><b>' + x.sira + '</b>' +
    '<div style="min-width:0"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (x.oyuncu ? '<b>' + x.ad + ' (sen)</b>' : x.ad) + '</div><div class="alt" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + x.alt + '</div></div>' +
    '<b style="white-space:nowrap;text-align:right">' + siraSatirDeger(kat, x.t, ab) + '</b>' + bildir + '</div>';
}
function siraOfisOzeti() {
  if (!S.sira) return '';
  const R = S.sira;
  return R.rank.tr ? 'Türkiye ' + R.rank.tr + '.' : 'Sıralamaya giremedi';
}
function siraOfisKarti() {
  const R = siraKur(), d = siraDurum(), o = d.oyuncu;
  const bolge = (UI.siraBolge === 'AB' && R.abAcik) ? 'AB' : 'TR';
  const kat = SIRA_KAT.some(k => k.id === UI.siraKat) ? UI.siraKat : 'deger';
  const sehir = bolge === 'TR' && UI.siraSehir ? UI.siraSehir : '';
  const L = siraListe(bolge, kat, sehir), b = bolge === 'AB' ? d.ab : d.tr;
  const ab = bolge === 'AB', P = n => siraPara(n, ab);
  const hr = Object.keys((S.hediye && S.hediye.rozetler) || {}).map(k => S.hediye.rozetler[k].ad);
  const sat = (a, v, s) => '<div class="satir"><span>' + a + '</span><b class="' + (s || '') + '" style="text-align:right">' + v + '</b></div>';
  let h = '<div class="kart vurgulu" style="border-color:' + firmaRenk() + '"><div class="kart-ust"><h3 style="color:' + firmaRenk() + '">' + firmaLogoSvg(16) + ' ' + firmaEsc(firmaTamAd()) + '</h3><span class="et ' + (d.tr.girdi ? 'sari' : '') + '">' + (d.tr.girdi ? 'Türkiye ' + d.tr.sira + '.' : 'Sıralamaya giremedi') + '</span></div>' +
    '<div class="satir"><span>Oyuncu kodu</span><b style="letter-spacing:1px">' + oyuncuKodu() + '</b></div><div class="butonlar" style="margin:2px 0 6px"><button class="btn kucuk" data-act="kodkopyala">' + hediyeKopyaYazi() + '</button></div>' + sat('Şirket değeri', P(o.deger)) + sat('Net varlık', P(o.netVarlik)) + sat('Yıllık kâr (tahmin)', P(o.kar), o.kar >= 0 ? 'iyi' : 'kotu') +
    sat('Yıllık ciro', P(o.ciro)) + sat('Çalışan', o.calisan + ' kişi') + (o.ihracat > 0 ? sat('İhracat (yıllık)', P(o.ihracat)) : '') + (ab ? '<div class="alt">1 € = ₺' + (S.kur || KUR_BAZ).toFixed(2).replace('.', ',') + '</div>' : '');
  if (!d.tr.girdi) {
    const son = siraAktif('TR').sort((x, y) => y.v - x.v)[SIRA_TR_N - 1];
    h += '<div class="alt">İlk ' + SIRA_TR_N + '\'e girmek için şirket değerin en az <b>' + tlKisa(son ? son.v : 0) + '</b> olmalı. Şirket değeri = net varlık + yıllık kârın ' + SIRA_KAR_CARPAN + ' katı.</div>';
  } else {
    const dg = siraDegisimYazi(); if (dg) h += '<div class="alt">' + dg + '.</div>';
  }
  const rz = SIRA_ROZETLER.filter(z => R.rozet[z.id]);
  h += '<div class="alt-baslik" style="margin:6px 0 2px">Rozetler</div><div>' + (rz.length || hr.length ? rz.map(z => '<span class="et" style="color:' + firmaRenk() + ';border-color:' + firmaRenk() + '">★ ' + z.ad + '</span>').concat(hr.map(a => '<span class="et" style="color:' + firmaRenk() + ';border-color:' + firmaRenk() + '">★ ' + a + '</span>')).join(' ') : '<span class="alt">Henüz rozet yok: İlk 100, İlk 10, Türkiye birincisi, Avrupa ilk 100, Avrupa birincisi.</span>') + '</div>';
  if (R.toren) h += '<div class="butonlar"><button class="btn" data-act="siratoren">Son yıl töreni (yıl ' + R.toren.yil + ')</button></div>';
  h += '</div>';
  // bölge ve kategori seçimi
  h += '<div class="segment"><button data-act="sirabolge" data-b="TR" class="' + (bolge === 'TR' ? 'secili' : '') + '">Türkiye</button><button data-act="sirabolge" data-b="AB" class="' + (bolge === 'AB' ? 'secili' : '') + (R.abAcik ? '' : ' pasif') + '">Avrupa' + (R.abAcik ? '' : ' (kilitli)') + '</button></div>';
  if (!R.abAcik) h += '<div class="alt">Avrupa sıralaması, ihracat yapınca ya da Türkiye\'de ilk ' + SIRA_AB_ILK_N + '\'e girince açılır.</div>';
  h += '<div class="segment" style="flex-wrap:wrap">' + SIRA_KAT.filter(k => k.id !== 'ihracat' || true).map(k => '<button data-act="sirakat" data-k="' + k.id + '" class="' + (kat === k.id ? 'secili' : '') + '">' + k.kisa + '</button>').join('') + '</div>';
  if (bolge === 'TR') {
    const benim = siraOyuncuSehirleri(), digerleri = SIRA_TR_SEHIRLER.map(x => x[0]).filter(x => benim.indexOf(x) < 0).sort((a, c) => a.localeCompare(c, 'tr'));
    h += '<select data-sira-sehir="1" style="width:100%;margin:6px 0;padding:10px;border-radius:10px;background:#1c1a17;color:inherit;border:1px solid #3a352d;font-size:15px"><option value="">Tüm Türkiye</option>' +
      benim.concat(digerleri).map(c => '<option value="' + c + '"' + (c === sehir ? ' selected' : '') + '>' + c + '</option>').join('') + '</select>';
  }
  const kd = SIRA_KAT.find(k => k.id === kat).ad, yer = sehir ? sehir : (bolge === 'TR' ? 'Türkiye' : 'Avrupa');
  h += '<div class="kart"><div class="kart-ust"><h3 style="font-size:14px">' + yer + ' · ' + kd + '</h3><span class="et">' + L.toplam + ' firma</span></div>';
  if (sehir) {
    const sv = siraOyuncuSehirleri().indexOf(sehir) >= 0;
    h += '<div class="alt">' + (sv ? '<b>' + sehir + '\'de ' + L.ben + '. sıradasın</b> (' + L.toplam + ' firma arasında).' : sehir + '\'de tesisin yok; listede yalnızca rakipler görünür.') + '</div>';
  } else if (L.girdi) h += '<div class="alt"><b>' + (bolge === 'TR' ? 'Türkiye' : 'Avrupa') + ' ' + kd.toLowerCase() + ' sıran: ' + L.ben + '.</b></div>';
  else if (bolge === 'AB' && !R.abAcik) h += '<div class="alt">Bu liste henüz kilitli.</div>';
  else if (kat === 'ihracat' && o.ihracat <= 0) h += '<div class="alt">İhracat listesinde yer almak için ihracat siparişi teslim etmelisin (Ofis > Dış ticaret).</div>';
  else if (kat === 'buyume' && o.buyume === null) h += '<div class="alt">Büyüme hızı için en az 3 aylık veri gerekir.</div>';
  else h += '<div class="alt">Sıralamaya giremedin.</div>';
  const rows = L.rows, N = 5, ben = L.ben;
  const ilk = rows.slice(0, 10);
  h += '<div class="alt-baslik" style="margin:6px 0 2px">İlk 10</div>' + (ilk.length ? ilk.map(x => siraSatir(x, kat, ab)).join('') : '<div class="alt">Liste boş.</div>');
  if (L.girdi && ben && ben > 10) {
    const a = Math.max(10, ben - 1 - N), c = Math.min(rows.length, ben + N);
    h += '<div class="alt-baslik" style="margin:8px 0 2px">Etrafında (üst ve alt 5 firma)</div>' + rows.slice(a, c).map(x => siraSatir(x, kat, ab)).join('');
  } else if (!L.girdi && !sehir && bolge === 'TR' && kat === 'deger') {
    h += '<div class="alt-baslik" style="margin:8px 0 2px">Listenin sonu</div>' + rows.slice(-5).map(x => siraSatir(x, kat, ab)).join('');
  }
  h += '</div>';
  // haberler
  h += '<div class="kart"><div class="kart-ust"><h3 style="font-size:14px">Sektör haberleri</h3></div>' + (R.haberler.length ? R.haberler.slice(0, 8).map(x => '<div class="alt">Gün ' + x.gun + ': ' + x.metin + '</div>').join('') : '<div class="alt">Henüz haber yok.</div>') + '</div>';
  if (R.oduller.length) h += '<div class="kart"><div class="kart-ust"><h3 style="font-size:14px">Ödüllerin</h3></div>' + R.oduller.slice(-6).reverse().map(x => '<div class="alt">Yıl ' + x.yil + ': ' + x.ad + ' (' + x.sira + '. sıra, ' + tlKisa(x.para) + ')</div>').join('') + '</div>';
  h += '<div class="alt">Rakipler oyun içinde simüle edilen hayali firmalardır; gerçek kişi ya da kurumlarla ilgisi yoktur. Türkiye sekmesinde değerler TL, Avrupa sekmesinde euro (oyundaki kurla) gösterilir.</div>';
  return h;
}
function siraTorenIc() {
  const T = S.sira && S.sira.toren; if (!T) return '<div class="bos-mesaj">Henüz tören yok.</div>';
  let h = '<div class="satir"><span>Firma</span><b style="text-align:right;color:' + firmaRenk() + '">' + firmaLogoSvg(14) + ' ' + firmaEsc(firmaTamAd()) + '</b></div><div class="alt">Oyun yılı <b>' + T.yil + '</b> bitti. Şirket değerin <b>' + tlKisa(T.deger) + '</b>' + (T.tr ? ', Türkiye sıran <b>' + T.tr + '</b>' : ', Türkiye sıralamasına giremedin') + (T.ab ? ', Avrupa sıran <b>' + T.ab + '</b>' : '') + '.</div>';
  h += '<div class="kart"><div class="alt-baslik" style="margin:0 0 4px">Yılın en büyük 3 imalatçısı</div>' + T.ilk3.map((x, i) => '<div class="satir"><span>' + (i + 1) + '. ' + x.ad + '</span><b>' + tlKisa(x.v) + '</b></div>').join('') + '</div>';
  h += T.sonuc.map(x => '<div class="kart ' + (x.kazandi ? 'vurgulu' : '') + '"><div class="kart-ust"><div><h3 style="font-size:14px">' + (x.kazandi ? '★ ' : '') + x.ad + '</h3><div class="alt">' + (x.sira ? 'Senin sıran: ' + x.sira : 'Listeye giremedin') + ' (ilk ' + x.n + ' ödül alır)</div></div></div>' +
    (x.kazandi ? '<div class="satir"><span>Ödül</span><b class="iyi">' + tl(x.para) + ' · itibar +' + x.itibar + '</b></div>' : '') + '</div>').join('');
  h += '<div class="butonlar"><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
  return h;
}
