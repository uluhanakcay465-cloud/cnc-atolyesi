/* =====================================================================
   ATAMA MODÜLÜ — tüm personel atamaları tek yerde
   Operatör, 5 eksen operatörü, ayar operatörü, robot teknisyeni, yedek, CAM programcısı, kalıpçı;
   gündüz/gece; haftalık rotasyon; yerine adam koyma; saatlik tutarlılık kontrolü; "neden boş?" sebepleri.
   Kimin nerede çalışabileceği ve oranlar aşağıdaki KURAL TABLOSU'ndan okunur: kural değişecekse yalnız burası değişir.
   Giriş noktası: atamaSaat() (saatIlerlet her oyun saatinde çağırır).
   ===================================================================== */

// ---------------------------------------------------------------------
// KURAL TABLOSU
// ---------------------------------------------------------------------
// 1) ORANLAR
const ATAMA_ORAN = {
  ayar: 3,          // her vardiyada her 3 robotlu (seri modunda) makineye 1 ayar operatörü
  ayarGenis: 5,     // ayar operatörü eksikse (hasta/izinli, yedek yok) kalan kişi geçici olarak en çok 5 robotu kapsar, robot %10 yavaşlar
  robotTekn: 4,     // her 4 robot hücresine 1 robot teknisyeni (her açık vardiyada)
  yedek: 10,        // her 10 makineye (robotlular dahil) 1 yedek operatör
  cam: 10,          // her açık vardiyada her 10 makineye 1 CAM programcısı
};
const ROBOT_AYAR_ORAN = ATAMA_ORAN.ayar, AYAR_GENIS_ORAN = ATAMA_ORAN.ayarGenis, AYAR_YAVASLAMA = 0.9;
const ROBOT_TEKNISYEN_ORAN = ATAMA_ORAN.robotTekn, CAM_MAKINE_ORAN = ATAMA_ORAN.cam;

// 2) KİM HANGİ MAKİNEDE ÇALIŞIR (makine türü: normal | eks32 = 3+2 eksen | eks5 = 5 eksen | kopru = köprülü (Ponte))
//    1 = çalışır, 0 = çalışamaz, 'oncelik' = bu türde öncelikli, 'gecici' = ancak başka kimse yoksa geçici,
//    'kalip' = yalnız kalıp işinde (kalıphane düzeni ayrı), 'ayar' = operatör slotuna değil robotun ayar kapsamına girer, 'kapsam' = robot teknisyeni kapsamı
//    robotSeri: robot hücreli makinede SERİ iş (operatörsüz); robotDisi: robotlu ama seri olmayan iş/5 eksen/kalıp → robot devre dışı, operatör gerekir
const ATAMA_KURAL = {
  rol: {
    'Operatör':          { normal: 1,         eks32: 1,          eks5: 0,          torna: 0, tornac: 0, kopru: 1, robotSeri: 'ayar',          robotDisi: 1,         yedek: 1 },
    'Torna Operatörü':   { normal: 0,         eks32: 0,          eks5: 0,          torna: 1, tornac: 1, kopru: 0, robotSeri: 'ayar',          robotDisi: 1,         yedek: 1 },
    '5 Eksen Operatörü': { normal: 'gecici',  eks32: 'oncelik',  eks5: 'oncelik', torna: 0, tornac: 0, kopru: 1, robotSeri: 'ayar (yalnız fazla)', robotDisi: 'gecici', yedek: 1 },
    'Robot Teknisyeni':  { normal: 0,         eks32: 0,          eks5: 0,          torna: 0, tornac: 0, kopru: 0, robotSeri: 'kapsam',        robotDisi: 'kapsam',  yedek: 0 },
    'Kalıpçı':           { normal: 'kalip',   eks32: 'kalip',    eks5: 0,          torna: 0, tornac: 0, kopru: 'kalip', robotSeri: 0,          robotDisi: 'kalip',   yedek: 0 },
  },
  // 3) ÖNCELİK SIRASI (her atama turunda bu sırayla yapılır; kilitli atamalara dokunulmaz)
  oncelik: [
    '1. işi olan 5 eksen tezgâhı  → 5 eksen operatörü',
    '2. işi olan 3+2 tezgâh       → artan/öncelikli 5 eksen operatörü',
    '3. robot ayarı               → vardiya başına ceil(seri robotlu makine / 3) ayar operatörü (önce makinesiz fazlalar)',
    '4. diğer makineler           → işi olanlar önce; zor iş en tecrübeliye, basit iş en yeniye',
    '5. kalan artan 5 eksen op.   → işli sıradan makinede geçici, sonra boş 5 eksen/3+2 tezgâhta bekler',
    '6. yedek                     → atanmayan Operatör; asıl operatör yoksa yerine geçer (yerineAdam)',
  ],
};
// 2b) İŞ <-> MAKİNE UYUM HİYERARŞİSİ (tek kaynak: iş atama, sorumlu/müdür iş alma kapasitesi, sipariş doluluğu, elle atama hep bunu kullanır)
//    İş türü -> onu yapabilen makine türleri, TERCİH SIRASIYLA (ilki en uygun; sonrakiler ancak öncekiler doluysa).
//    5 eksen makine: 5 eksen + 3+2 + 3 eksen işi; 3+2 makine: 3+2 + 3 eksen işi (5 eksen yapamaz); 3 eksen makine: yalnız 3 eksen işi;
//    köprülü: büyük parça/kalıp blokları (yalnız o işleri köprülü yapar) + istenirse normal 3 eksen işi de yapabilir; boyut kontrolü YOK,
//    normal işte en son tercih (+0.5 fazlalık), +%5 maliyet ve normal tezgâhtan yavaş. Dev kalıp yalnız köprülüde.
const IS_UYUM = { eks3: ['eks3', 'eks32', 'eks5', 'kopru'], eks32: ['eks32', 'eks5'], eks5: ['eks5'], kopru: ['kopru'], torna: ['torna', 'tornac'], tornac: ['tornac'] };   // torna işi yalnız torna makinesinde; döner takımlı torna her torna işini yapar
//    Maliyet: makine türünün saatlik gideri (elektrik, amortisman, uzman maaşı) parça fiyatının oranı olarak; işin gerektirdiğinden pahalı makinede fark ek maliyettir.
const IS_MAKINE_MALIYET = { eks3: 0, kopru: 0.05, eks32: 0.04, eks5: 0.08, torna: 0, tornac: 0.05 };
const TUR_TASMA_PAY = 0.5;        // alt tür işleri üst makineye en çok bu kadar kuyrukla taşar (5 eksen işlerine yer kalsın)
// Üst makineye taşma yalnız kazançlıysa: ek maliyet düşüldükten sonra tahmini kâr en az bu kadar kalmalı (puan)
const UST_MIN_KAR = 15;
const ustKazancli = (m, o) => { if (kopruKucukEngel(m, o)) return false; const oran = isUstMaliyetOran(m, o); return !oran || teklifKar(o) - oran * 100 >= UST_MIN_KAR; };
// Köprülü yalnız gerçekten büyük parça (dev kalıp) işleri için ayrılır. Küçük 3 eksen işi köprülüye ancak (a) köprülüde bekleyen büyük iş yoksa
// VE (b) uygun normal 3 eksen / 3+2 / 5 eksen tezgâhların hepsi doluysa (boş + operatörlü yok) verilir. S.ayarlar.kopruEski: eski serbest kural.
function kopruKucukEngel(m, o) {
  if (isTur(o) === 'kopru' || makineTur(m) !== 'kopru' || (S.ayarlar && S.ayarlar.kopruEski)) return false;
  if (S.siparisler.aktif.some(x => !x.makineId && !x.bitti && !x.projeId && x.kopru)) return true;                          // büyük iş sırada: köprülü ona kalsın
  return S.makineler.some(x => makineTur(x) !== 'kopru' && makineMusait(x) && makineUygunIs(x, o));                        // normal / 5 eksen boş: oraya
}
const isUstMaliyetOran = (m, o) => Math.max(0, (IS_MAKINE_MALIYET[makineTur(m)] || 0) - (IS_MAKINE_MALIYET[isTur(o)] || 0));
// Fazla yetenek puanı: 0 = tam uyum; büyük = daha "üst" makine (köprülü sıradan işte biraz üst sayılır)
const isFazla = (m, o) => { const d = makineDef(m); return Math.max(0, (d.eksenSeviye || 0) - (o.eksenGerek || 0)) + (d.kopru && !o.kopru ? 0.5 : 0) + Math.max(0, (d.torna || 0) - (o.torna || 0)); };
// Boş makineler ve bekleyen işlerden (son gün sırasıyla) bir eşleşme seç: önce TAM uyumlu çift (5 eksen işi 5 eksen makineye),
// tam uyum yoksa 3 eksen işi üst makineye verilir (makine boş kalmasın). Dönen: { o, adaylar } (adaylar en uygun makineden başlar)
function isMakineEsle(musait, isler) {
  let en = null;
  for (const o of isler) {
    const ad = musait.filter(m => makineUygunIs(m, o) && ustKazancli(m, o));
    if (!ad.length) continue;
    const tam = ad.some(m => isFazla(m, o) === 0);
    // tam uyum önce; ikisi de tam değilse 3 eksen tezgâhta yapılamayan (3+2) iş, teslimi en çok 3 gün geç olsa da öne alınır
    if (!en || (tam && !en.tam) || (!tam && !en.tam && isTur(o) === 'eks32' && isTur(en.o) === 'eks3' && o.sonGun <= en.o.sonGun + 3)) en = { o, tam, ad };
    if (en.tam) break;
  }
  if (!en) return null;
  en.ad.sort((a, b) => (isFazla(a, en.o) - isFazla(b, en.o)) || (makineDef(b).hiz * b.carp.hiz - makineDef(a).hiz * a.carp.hiz));
  return { o: en.o, adaylar: en.ad };
}
// Elle atama engeli: sebebi yazılı
function isUyumMesaj(m, o) {
  const d = makineDef(m);
  if (o.torna && !d.torna) return 'Torna işi yalnız torna tezgâhında işlenir.';
  if (o.torna > d.torna) return 'Bu iş döner takımlı (C eksenli) torna ister.';
  if (d.torna && !o.torna) return 'Torna tezgâhı yalnız torna işi yapar.';
  if (o.kopru && !d.kopru) return 'Dev kalıp sadece köprülü tezgâhta işlenir.';
  if ((o.eksenGerek || 0) > (d.eksenSeviye || 0)) return (o.eksenGerek === 2 ? 'Bu iş 5 eksen tezgâh ister' : 'Bu iş 3+2 ya da 5 eksen tezgâh ister') + ' (bu makine ' + d.eksen + ' eksen).' + ((d.eksenSeviye || 0) === 0 ? ' 3 eksen makineye 3+2 ya da 5 eksen iş atanamaz.' : '');
  if (o.sav && !savunmaMakineHazir(m)) return 'Savunma işi: operatörün güvenlik soruşturması bitmiş olmalı.';
  return 'Bu iş bu makineye atanamaz.';
}
const ATAMA_KONTROL_MAX_KAYIT = 40;

// makine türü / robot modu
const atamaTur = m => { const d = makineDef(m); return d.torna ? (d.torna >= 2 ? 'tornac' : 'torna') : d.kopru ? 'kopru' : d.uzman ? 'eks5' : (d.eksenSeviye || 0) >= 1 ? 'eks32' : 'normal'; };
function atamaIzin(p, m) { const r = p && ATAMA_KURAL.rol[p.gorev]; if (!r) return false; const v = r[atamaTur(m)]; return v === 1 || v === 'oncelik' || v === 'gecici' || v === 'kalip'; }

// ---------------------------------------------------------------------
// A. Vardiya atamaları (operatör / 5 eksen / kalıpçı): fabrika müdürü ya da vardiya sorumlusu
// ---------------------------------------------------------------------
// =====================================================================
// Otomatik vardiya atamaları: fabrika müdürü (yoksa vardiya sorumlusu) operatörleri makinelere kendisi atar
// Kurallar: 5 eksen tezgâhına yalnız 5 eksen operatörü; köprülü/kalıp/acil/zor işlere en tecrübeliler,
// basit işlere daha yeniler; gece işi olmayan makineye gece operatörü konmaz (yedek kalır); kilitli atamaya dokunulmaz.
// Müdür ve sorumlu yoksa ya da "Otomatik atama" kapalıysa eski elle düzen aynen sürer.
// =====================================================================
const atamaOtoAcik = () => !!(S.vard && S.vard.oto !== false);
const atamaYapan = v => fabrikaMuduru() || (v === 'gece' ? geceSorumlu() : gunduzSorumlu());
const atamaKilitli = (m, pid) => !!pid && !!m.kilit && m.kilit.includes(pid);
const atamaUzunYok = p => !!p && (p.durum === 'hasta' || p.durum === 'rapor' || p.durum === 'kurs');
const atamaOzel = m => (makineDef(m).eksenSeviye || 0) >= 1;                        // 5 eksen ve 3+2
const atamaOzelHazir = m => makineIsli(m) && !m.arizaTur && !(m.durSaat > 0) && !m.atRezerve;   // işi var, arızalı/bakımda değil
const makineIsli = m => { const o = m.siparisId ? aktifSiparis(m.siparisId) : null; return !!(o && !o.bitti); };

// Makinenin işinin zorluk puanı (yüksek = tecrübeli operatör)
function atamaZor(m) {
  const d = makineDef(m), o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  let z = 0;
  if (d.kopru) z += 4;
  if ((d.eksenSeviye || 0) >= 1) z += 2;
  if (o && !o.bitti) {
    if (o.kategori === 'kalip' || o.projeId) z += 4;
    if (o.kopru) z += 2;
    if (o.acil || o.sonGun - S.gun <= 2) z += 2;
    if (o.eksenGerek) z += 1;
  }
  return z;
}

// v: 'gunduz' | 'gece'; tam: true ise üretimdeki operatörler de yeniden dağıtılır (hafta başı rotasyonu). Değişen makine sayısını döner.
function vardiyaAta(v, tam) {
  if (!atamaOtoAcik()) return 0;
  const kim = atamaYapan(v);
  if (!kim) return 0;
  const gece = v === 'gece';
  if (gece && !S.mesai.gece) return 0;
  const slot = gece ? 'geceOperatorId' : 'operatorId';
  const gecerli = (m, p) => !!p && vardiyaOf(p) === v && atamaIzin(p, m) && !savunmaOpEngel(p, makineSavIsi(m));
  const cek = (l, m, bas) => { const so = makineSavIsi(m); if (so) { const i = l.findIndex(p => !savunmaOpEngel(p, so)); return i < 0 ? null : l.splice(i, 1)[0]; } return (bas ? l.shift() : l.pop()) || null; };   // savunma işli makineye yalnız soruşturması bitmiş kişi
  const savOnce = (a, b) => (makineSavIsi(b) ? 1 : 0) - (makineSavIsi(a) ? 1 : 0);   // kural tablosu: ATAMA_KURAL.rol
  const sabit = new Set(), serbest = [], onceki = new Map();
  for (const m of S.makineler) {
    if (S.gun < m.kurulumGunu) continue;
    if (robotModu(m)) { m[slot] = null; continue; }   // seri modundaki robot hücresine operatör atanmaz (ayar operatörü ayrı); eski operatör makinede hayalet kalıp havuzdan düşmesin
    const p = personelBul(m[slot]);
    onceki.set(m.id, m[slot] || null);
    if (p && (atamaKilitli(m, p.id) || p.gorev === 'Kalıpçı')) { sabit.add(p.id); continue; }
    // 5 eksen operatörü hiçbir yerde 'sabit' sayılmaz: her atamada önceliğe göre yeniden yerleşir (5 eksen iş gelince kendi makinesine döner). Uzun süre yok olan (hasta/rapor/kurs) operatörün makinesi de yeniden dağıtılır.
    if (!tam && gecerli(m, p) && p.gorev !== UZMAN_GOREV && !atamaUzunYok(p)) {
      const uretimde = makineIsli(m) && !makineBosMu(m);
      const zayifZor = !uretimde && atamaZor(m) >= 4 && p.seviye < 3;
      if (!zayifZor && (!gece || makineIsli(m))) { sabit.add(p.id); continue; }
    }
    serbest.push(m);
  }
  const havuz = S.personel.filter(p => vardiyaOf(p) === v && (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV) && !p.ayar && !sabit.has(p.id) && !atamaUzunYok(p));
  const hedefTum = serbest.filter(m => !gece || makineIsli(m)).sort((a, b) => savOnce(a, b) || atamaZor(b) - atamaZor(a));
  const hedef = hedefTum.filter(m => !makineDef(m).torna), hedefT = hedefTum.filter(m => makineDef(m).torna);
  const tornaOp = S.personel.filter(p => p.gorev === TORNA_GOREV && vardiyaOf(p) === v && !sabit.has(p.id) && !atamaUzunYok(p)).sort((a, b) => b.seviye - a.seviye);   // torna tezgâhına yalnız torna operatörü
  const yeni = new Map();
  // 5 eksen operatörü önceliği: (1) işi olan 5 eksen tezgâhı, (2) işi olan 3+2 tezgâh; (3) normal operatörler kalanı doldurur;
  // (4) normal operatör yetmeyen/boş işli makineye artan 5 eksen operatörü geçici gider; (5) kalanlar boş 5 eksen/3+2 tezgâhta bekler.
  const uzmanOp = havuz.filter(p => p.gorev === UZMAN_GOREV).sort((a, b) => b.seviye - a.seviye);
  for (const m of serbest) yeni.set(m.id, null);
  for (const m of hedefT) yeni.set(m.id, cek(tornaOp, m, atamaZor(m) >= 2));
  for (const m of hedef.filter(x => makineDef(x).uzman && atamaOzelHazir(x))) yeni.set(m.id, cek(uzmanOp, m, true));
  for (const m of hedef.filter(x => atamaOzel(x) && !makineDef(x).uzman && atamaOzelHazir(x))) { const p = cek(uzmanOp, m, true); if (p) yeni.set(m.id, p); }
  const genel = havuz.filter(p => p.gorev !== UZMAN_GOREV).sort((a, b) => b.seviye - a.seviye);
  for (const m of hedef.filter(x => !makineDef(x).uzman && !yeni.get(x.id)).sort((x, y) => savOnce(x, y) || (makineIsli(y) ? 1 : 0) - (makineIsli(x) ? 1 : 0))) {      // önce işi olan makineler
    const p = cek(genel, m, atamaZor(m) >= 2);          // zor: en tecrübeli; basit: en yeni; savunma işli: soruşturması bitmiş
    yeni.set(m.id, p || null);
  }
  for (const m of hedef.filter(x => !makineDef(x).uzman && !yeni.get(x.id) && makineIsli(x))) { const p = cek(uzmanOp, m, true); if (!p) continue; yeni.set(m.id, p); }
  // (5) kalan artan 5 eksen operatörü: önce boş 5 eksen / 3+2 tezgâh, sonra operatörsüz kalan sıradan (3 eksen, köprülü) tezgâhlar. Operatörsüz tezgâha iş verilemez (makineMusait), o yüzden boş tezgâh sonsuza dek operatörsüz kalmasın.
  const bosOnc = x => makineDef(x).uzman ? 2 : atamaOzel(x) ? 1 : 0;
  for (const m of hedef.filter(x => !yeni.get(x.id)).sort((a, b) => bosOnc(b) - bosOnc(a))) { const p = cek(uzmanOp, m, true); if (!p) continue; yeni.set(m.id, p); }
  let degisen = 0;
  for (const m of serbest) {
    const y = yeni.get(m.id), yid = y ? y.id : null;
    if ((m[slot] || null) !== yid) { m[slot] = yid; degisen++; }
  }
  // aynı kişi birden çok makinede kalmasın (yeni atananları öncekilerden çıkar)
  const goruldu = new Set();
  for (const m of S.makineler) { const id = m[slot]; if (!id) continue; if (goruldu.has(id)) m[slot] = null; else goruldu.add(id); }
  if (degisen) {
    const bos = havuz.filter(p => !S.makineler.some(m => m[slot] === p.id)).length;
    const once = SR_CUR; SR_CUR = kim;
    try { sLog((kim.fm ? 'Fabrika müdürü ' : 'Sorumlu ') + kim.ad + ' ' + (gece ? 'gece' : 'gündüz') + ' vardiyası atamalarını yaptı: ' + degisen + ' makine' + (bos ? ', ' + bos + ' yedek' : '') + '.', 'bilgi', { sev: 0, popup: false }); } finally { SR_CUR = once; }
  }
  return degisen;
}
const vardiyaAtaTum = tam => vardiyaAta('gunduz', tam) + vardiyaAta('gece', tam);

function atamaKilitle(mid, pid) {
  const m = makineBul(mid);
  if (!m || (m.operatorId !== pid && m.geceOperatorId !== pid)) return;
  m.kilit = m.kilit || [];
  const i = m.kilit.indexOf(pid);
  if (i >= 0) m.kilit.splice(i, 1); else m.kilit.push(pid);
  kaydet();
}
function atamaOtoDegistir() { S.vard.oto = !atamaOtoAcik(); kaydet(); }


// ---------------------------------------------------------------------
// B. Kadro oranları ve vardiya dengesi
// ---------------------------------------------------------------------
// Her açık vardiya için gerekli operatör = makine sayısı + her 10 makineye 1 yedek (yukarı yuvarla)
const yedekGerek = n => n < 3 ? 0 : Math.ceil(n / ATAMA_ORAN.yedek);   // 1-2 makineli dükkânda yedek operatör zorunlu değil

// Vardiyalar arası dengesizlik: bir vardiyada fazla, diğerinde eksik varsa kaydırılacak kişi sayısı
function vardiyaDengeOneri() {
  if (!S.mesai.gece) return null;
  const kg = kadroGerek(), km = kadroMevcut();
  if (!kg.makine && !kg.robot) return null;
  for (const [k, h] of [['gunduz', 'gece'], ['gece', 'gunduz']]) {
    const n = Math.min(km[k] - kg[k], kg[h] - km[h]);
    if (n >= 1) return { kaynak: k, hedef: h, n };
  }
  return null;
}
// n kişiyi kaynak vardiyadan hedefe kaydır: önce makinesiz yedekler, sonra en düşük seviyeli; kilitli atamalar korunur. Kayıtlı vardiya KALICI değişir.
function vardiyaDengele(d, kim) {
  const kilit = p => S.makineler.some(m => atamaKilitli(m, p.id));
  const adaylar = S.personel.filter(p => kadroOperatorMu(p) && vardiyaOf(p) === d.kaynak && !kilit(p))
    .sort((a, b) => (S.makineler.some(m => m.operatorId === a.id || m.geceOperatorId === a.id) - S.makineler.some(m => m.operatorId === b.id || m.geceOperatorId === b.id)) || (a.seviye - b.seviye) || (String(a.id) < String(b.id) ? -1 : 1));
  let n = 0;
  for (const p of adaylar) {
    if (n >= d.n) break;
    p.vardiya = d.hedef; p.vardiyaBas = S.gun; n++;
    for (const m of S.makineler) { if (m.operatorId === p.id) m.operatorId = null; if (m.geceOperatorId === p.id) m.geceOperatorId = null; }
  }
  if (n) {
    vardiyaAtaTum(false);
    if (kim) { const once = SR_CUR; SR_CUR = kim.sr || kim; try { sLog((kim.unvan ? kim.unvan + ' ' : 'Fabrika müdürü ') + kim.ad + ': ' + (d.kaynak === 'gece' ? 'Geceden' : 'Gündüzden') + ' ' + n + ' kişiyi ' + (d.hedef === 'gece' ? 'geceye' : 'gündüze') + ' kaydırdı (kadro dengesi).', 'bilgi', { sev: 0, popup: false }); } finally { SR_CUR = once; } }
    kaydet();
  }
  return n;
}
// Günlük: yetkili (fabrika müdürü ya da yetkisi açık sorumlu) kendisi dengeler; değilse patrona öneri yazar (7 günde bir)
function vardiyaDengeKontrol() {
  const d = vardiyaDengeOneri();
  if (!d) return;
  const fmu = S.fm && S.fm.fm ? S.fm : null;
  if (fmu && !subedeMi()) return;                          // ana tesiste müdür fmVardiyaDengele ile yapar
  const kim = kararVerici('gunduz'); if (!kim) return;
  if (fmu || (S.pYetki.acik && S.sorumlu)) { vardiyaDengele(d, kim); return; }
  const K0 = S.kadro; K0.bekle = K0.bekle || {};
  if (S.gun < (K0.bekle.denge || 0)) return;
  K0.bekle.denge = S.gun + 7;
  kararLog(kim, kim.unvan + ' ' + kim.ad + ' öneriyor: ' + (d.kaynak === 'gece' ? 'Geceden' : 'Gündüzden') + ' ' + d.n + ' kişiyi ' + (d.hedef === 'gece' ? 'geceye' : 'gündüze') + ' kaydır (Personel ihtiyacı kartı). Önce dengeleme, sonra işe alım.', 'bilgi');
}
// Kalıphane: projenin iş yüküne göre kalıpçı sayısı
function kalipciGerek() {
  if (!S.sanayi) return 0;
  const P = S.proje;
  if (P) return sinirla(1 + Math.ceil(projeMakineler(P.kopru, P.eksen).length / 2) + (projeGecikmeTahmin() > 0 ? 1 : 0), 2, 8);
  return kalipciler().length ? 2 : 0;
}


// ---------------------------------------------------------------------
// C. Haftalık rotasyon (ekipler bütün olarak yer değiştirir)
// ---------------------------------------------------------------------
// ---- Haftalık rotasyon (Pazartesi) ----
// Rotasyon: ekipler BÜTÜN olarak yer değiştirir (gündüz ekibi geceye, gece ekibi gündüze). Önce vardiyalar dengelenir, böylece döndükten sonra da dengeli kalır.
function ekipDondur() {
  const dg = vardiyaDengeOneri(); if (dg) vardiyaDengele(dg, null);
  let n = 0;
  for (const m of S.makineler) { const a = m.operatorId; m.operatorId = m.geceOperatorId || null; m.geceOperatorId = a || null; if (a || m.operatorId) n++; }
  for (const p of S.personel) if (kadroOperatorMu(p)) { p.vardiya = vardiyaOf(p) === 'gece' ? 'gunduz' : 'gece'; p.vardiyaBas = S.gun; }
  // slotu kayıtlı vardiyasına uymayanlar (eski kayıt tutarsızlığı) boşaltılır, yeniden atama doldurur
  for (const m of S.makineler) {
    const g = personelBul(m.operatorId), e = personelBul(m.geceOperatorId);
    if (g && vardiyaOf(g) !== 'gunduz') m.operatorId = null;
    if (e && vardiyaOf(e) !== 'gece') m.geceOperatorId = null;
  }
  if (camMevcut().gunduz && camMevcut().gece) for (const c of camcilar()) c.vardiya = c.vardiya === 'gece' ? 'gunduz' : 'gece';   // CAM programcıları da ekibiyle döner
  return n;
}

function ekipIdleri(v) { return S.personel.filter(p => (p.vardiya === 'gece' ? 'gece' : 'gunduz') === v).map(p => p.id); }


// ---------------------------------------------------------------------
// D. 5 eksen operatörü geri dönüşü
// ---------------------------------------------------------------------
// 5 eksen operatörü 3 eksende çalışıyorsa ve 5 eksen/3+2 tezgâhta iş geldiyse (operatörsüz) saatlik olarak kendi makinesine döner
function uzmanGeriDon() {
  if (!atamaOtoAcik() || S.saat === S.uzmanSaat) return;
  S.uzmanSaat = S.saat;
  for (const v of ['gunduz', 'gece']) {
    if (v === 'gece' && !S.mesai.gece) continue;
    const slot = v === 'gece' ? 'geceOperatorId' : 'operatorId';
    const bosOzel = S.makineler.some(m => S.gun >= m.kurulumGunu && atamaOzel(m) && atamaOzelHazir(m) && !personelBul(m[slot]));
    if (!bosOzel) continue;
    const baska = S.personel.some(p => p.gorev === UZMAN_GOREV && vardiyaOf(p) === v && !atamaUzunYok(p) && (() => { const m = S.makineler.find(x => x[slot] === p.id); return !m ? !S.makineler.some(x => x.operatorId === p.id || x.geceOperatorId === p.id) : (!atamaOzel(m) && !atamaKilitli(m, p.id)); })());
    if (baska) vardiyaAta(v, false);
  }
}

// ---------------------------------------------------------------------
// E. Robot: ayar operatörü, robot teknisyeni, robot iş dağıtımı
// ---------------------------------------------------------------------
const robotTeknisyenler = v => S.personel.filter(p => p.gorev === ROBOT_GOREV && (p.vardiya === 'gece' ? 'gece' : 'gunduz') === v && operatorHazir(p));
const robotGeceTekn = () => S.personel.some(p => p.gorev === ROBOT_GOREV && p.vardiya === 'gece');
function robotKapsamli(m, v) {
  const idx = robotlar().indexOf(m);
  return idx >= 0 && idx < robotTeknisyenler(v).length * ROBOT_TEKNISYEN_ORAN;
}
const robotTeknGerek = () => { const a = Math.ceil(robotlar().length / ROBOT_TEKNISYEN_ORAN), t = S.personel.filter(p => p.gorev === ROBOT_GOREV); return { gunduz: a, gece: (S.mesai.gece && a) ? a : 0, mevcut: t.filter(p => p.vardiya !== 'gece').length + S.personel.filter(p => p.kursTur === 'robot' && p.kursBitis && p.vardiya !== 'gece').length, geceMevcut: t.filter(p => p.vardiya === 'gece').length + S.personel.filter(p => p.kursTur === 'robot' && p.kursBitis && p.vardiya === 'gece').length }; };

const ayarModuMakineler = () => S.makineler.filter(m => S.gun >= m.kurulumGunu && robotModu(m)).sort((a, b) => a.id - b.id);
function ayarGerek() {
  const n = ayarModuMakineler().length, a = Math.ceil(n / ROBOT_AYAR_ORAN);
  return { gunduz: a, gece: (S.mesai.gece && n) ? a : 0, n };
}
const ayarKisiler = v => S.personel.filter(p => p.ayar && (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV) && vardiyaOf(p) === v && operatorHazir(p));
// Kadroda 5 eksen tezgâh sayısından fazla birikmiş 5 eksen operatörleri (işe alım/kurs döngüsü yüzünden): düz operatör kalmadıysa ayar görevine bunlar atanır
function uzmanFazlaKume(v) {
  const need = S.makineler.filter(m => S.gun >= m.kurulumGunu && makineDef(m).uzman).length;
  const uz = S.personel.filter(p => p.gorev === UZMAN_GOREV && vardiyaOf(p) === v && !p.ihbarGun && !p.kursBitis);
  const sira = uz.slice().sort((a, b) => (!!a.ayar - !!b.ayar) || (b.seviye - a.seviye) || (String(a.id) < String(b.id) ? -1 : 1));
  return new Set(sira.slice(need).map(p => p.id));
}
const ayarGorevUygun = (p, fazla) => p.gorev === 'Operatör' || (p.gorev === UZMAN_GOREV && !!fazla && fazla.has(p.id));
// Kapsam: hazır ayar operatörü sayısı yetiyorsa kişi başı 3, eksikse (hasta/izinli/kursta ve yedek yok) kalanlar geçici olarak 5'e kadar
function robotAyarDurum(m, v) {
  const i = ayarModuMakineler().indexOf(m), n = ayarKisiler(v).length, gerek = ayarGerek()[v];
  if (i < 0) return { ok: false, yavas: false };
  if (i < n * ROBOT_AYAR_ORAN) return { ok: true, yavas: false };
  return n > 0 && n < gerek && i < n * AYAR_GENIS_ORAN ? { ok: true, yavas: true } : { ok: false, yavas: false };
}
const robotAyarKapsam = (m, v) => robotAyarDurum(m, v).ok;

// Durma sebebi (null = çalışabilir)
const ROBOT_NEDEN = {
  ayar: ['Ayar operatörü yok', 'Ayar yok'],
  palet: ['Palet boş', 'Palet boş'],
  haftasonu: ['Hafta sonu: insan vardiyası yok ve ışıksız üretim (AR-GE) yok', 'Hafta sonu'],
  gecekapali: ['Gece vardiyası kapalı ve ışıksız üretim (AR-GE) yok', 'Gece kapalı'],
  gecesor: ['Gece nöbetçi sorumlu yok, gece vardiyası açılamıyor', 'Gece sor. yok'],
  geceteknyok: ['Gece robot teknisyeni yok', 'Gece tekn. yok'],
  gecekapsam: ['Gece robot teknisyeni kapsamı yetmiyor', 'Gece tekn. az'],
  geceayar: ['Gece ayar operatörü yok', 'Gece ayar yok'],
  gecevard: ['Gece vardiyası açılamadı', 'Gece kapalı'],
  ucbitti: ['Uç bitti, kardeş takım yok', 'Uç bitti'],
  ucstok: ['Uç bitti ama stokta uç yok (Mağaza > Uç)', 'Uç stoğu yok'],
  sikisma: ['Robot sıkıştı, nöbetçi teknisyen yok: gözetimli saate kadar duruyor', 'Sıkıştı'],
  nobetbekle: ['Robot sıkıştı, nöbetçi teknisyen yolda (1-2 saat)', 'Nöbetçi yolda']
};
// Temel sebepler (ayar/palet/gece kadrosu) + 7/24 sebepleri (sıkışma, uç)
function robotNedenK(m, gece) {
  const k = robotNedenTemel(m, gece);
  if (k || !robotModu(m)) return k;
  const gz = gece && robotCalisma(m, true).gozetimsiz;
  if (m.robot.sikisma && gz) return nobetci() ? 'nobetbekle' : 'sikisma';
  if (m.siparisId && m.ucOmru <= ROBOT_UC_ESIK) {
    if (gz && !m.robot.kardes) return 'ucbitti';
    if (!robotUcTur(m)) return 'ucstok';
  }
  return null;
}
function robotNedenTemel(m, gece) {
  if (!robotModu(m)) return null;
  const R = m.robot, ik = argeVar('isikkapali');
  if (!gece) return !robotAyarKapsam(m, 'gunduz') ? 'ayar' : R.kalan <= 0 ? 'palet' : null;
  if (!S.mesai.gece && !ik) return 'gecekapali';
  if (!ik) {
    if (!insanGeceVar()) return 'haftasonu';
    if (!geceAcikMi()) return !S.sorumlu ? 'gecesor' : !robotGeceTekn() ? 'geceteknyok' : 'gecevard';
    if (!robotKapsamli(m, 'gece')) return robotGeceTekn() ? 'gecekapsam' : 'geceteknyok';
    if (!robotAyarKapsam(m, 'gece')) return 'geceayar';
  }
  return R.kalan <= 0 ? 'palet' : null;
}
const robotNeden = (m, gece) => { const k = robotNedenK(m, gece); return k ? ROBOT_NEDEN[k][0] : null; };
const robotNedenKisa = (m, gece) => { const k = robotNedenK(m, gece); return k ? ROBOT_NEDEN[k][1] : null; };

// Robot çalışma durumu (makineSaat ve durum etiketi kullanır)
function robotCalisma(m, gece) {
  const v = gece ? 'gece' : 'gunduz', kapsam = robotKapsamli(m, v), ad = robotAyarDurum(m, v), ayar = ad.ok, yavas = ad.yavas;
  if (!gece) return { ok: ayar, kapsam, ayar, yavas, gozetimsiz: false };
  const personelli = geceAcikMi() && insanGeceVar() && kapsam && ayar;
  if (argeVar('isikkapali')) return { ok: true, kapsam: personelli, ayar, yavas: personelli && yavas, gozetimsiz: !personelli };
  return personelli ? { ok: true, kapsam: true, ayar, yavas, gozetimsiz: false } : { ok: false, kapsam: false, ayar, yavas: false, gozetimsiz: false };
}

// ---- Ayar operatörü ataması: her vardiyada ceil(robot/3) operatör ayar görevinde ----
// zorla: patron düğmeyle atıyor. Aksi halde yalnız vardiya ataması yapan müdür/sorumlu (otomatik açıkken) fazla operatörlerden atar.
function ayarYenile(zorla) {
  const kim = atamaYapan('gunduz') || atamaYapan('gece');
  if (!zorla && !(kim && atamaOtoAcik())) return 0;
  const A = ayarGerek();
  let degisen = 0, serbestKaldi = false;
  const uzF = { gunduz: uzmanFazlaKume('gunduz'), gece: uzmanFazlaKume('gece') };
  for (const p of S.personel) if (p.ayar && (!ayarGorevUygun(p, uzF[vardiyaOf(p)]) || p.ihbarGun || (vardiyaOf(p) === 'gece' && !S.mesai.gece))) { p.ayar = false; degisen++; }
  const meshul = p => S.makineler.some(m => m.operatorId === p.id || m.geceOperatorId === p.id);
  for (const v of ['gunduz', 'gece']) {
    const gerek = A[v];
    const mevcut = S.personel.filter(p => p.ayar && vardiyaOf(p) === v && operatorHazir(p));   // hasta/raporlu/geç kalan ayar operatörünün yerine hemen başkası atanır
    while (mevcut.length > gerek) { mevcut.pop().ayar = false; degisen++; }
    const yapisal = S.personel.filter(p => p.ayar && vardiyaOf(p) === v).length < gerek;   // hasta/izinli değil, gerçekten az
    while (mevcut.length < gerek) {
      const aday = S.personel.filter(p => ayarGorevUygun(p, uzF[v]) && !p.ayar && vardiyaOf(p) === v && !p.ihbarGun && !p.kursBitis && p.durum !== 'kurs' && !S.makineler.some(m => atamaKilitli(m, p.id)))
        .sort((a, b) => (meshul(a) - meshul(b)) || (meshul(a) ? a.seviye - b.seviye : b.seviye - a.seviye))[0];
      if (!aday || (meshul(aday) && !yapisal)) break;      // yedek yoksa makineden çekme: kalan ayar operatörleri geçici geniş kapsar
      if (meshul(aday)) { for (const m of S.makineler) { if (m.operatorId === aday.id) m.operatorId = null; if (m.geceOperatorId === aday.id) m.geceOperatorId = null; } serbestKaldi = true; }
      aday.ayar = true; mevcut.push(aday); degisen++;
    }
  }
  if (serbestKaldi && typeof vardiyaAtaTum === 'function') vardiyaAtaTum(false);
  if (degisen && kim && !zorla && S.gun !== (S.kadro.ayarLog || 0)) { S.kadro.ayarLog = S.gun; kararLog(kararVerici('gunduz') || { ad: kim.ad, unvan: kim.fm ? 'Fabrika müdürü' : 'Sorumlu', sr: kim }, 'Robot hücreleri için fazla operatörlerden ayar operatörü atandı (gündüz ' + ayarKisiler('gunduz').length + '/' + A.gunduz + (A.gece ? ', gece ' + ayarKisiler('gece').length + '/' + A.gece : '') + '). Yetmeyenler için işe alım önerilir.', 'bilgi'); }
  return degisen;
}


// Boşalan robotlu makineye hemen yeni seri iş: programı yazılmış seri işler beklemeden atanır
function robotIsDagit() {
  if (!(S.sorumlu || fabrikaMuduru())) return;
  const bos = S.makineler.filter(m => makineMusait(m) && robotUygun(m));
  if (!bos.length) return;
  const isler = S.siparisler.aktif.filter(o => o.seri && o.seriProg && !o.makineId && !seriFiksturEngeli(o) && seriUretimGerek(o)).sort((a, b) => a.sonGun - b.sonGun);
  for (const o of isler) {
    const adaylar = bos.filter(m => makineUygunIs(m, o));
    if (!adaylar.length) continue;
    const m = adaylar[0]; bos.splice(bos.indexOf(m), 1);
    m.siparisId = o.id; o.makineId = m.id; o.programli = true; o.onayBekler = false; m.ilerleme = 0;
    if (!bos.length) break;
  }
}

// ---------------------------------------------------------------------
// F. Yedek eleman ve yerine adam koyma
// ---------------------------------------------------------------------
// =====================================================================
// 4. İş durmasın: yedek eleman ve yerine adam koyma
// =====================================================================
let YONETIM_YERINE = true;           // test için kapatılabilir
const YEDEK_HIZ = [1, 1.03, 1.05];   // vardiyada 0 / 1 / 2+ yedek: üretim bu kadar hızlanır
const YEDEK_XP = 0.5;                // yedek, yardımcı işlerde saatte bu kadar tecrübe kazanır
const YERINE_HIZ = { yedek: 0.95, baska: 0.92, mesai: 0.95, kalip: 0.95, sorumlu: 0.70 };
const YERINE_HATA = { yedek: 0.015, baska: 0.02, mesai: 0.02, kalip: 0.015, sorumlu: 0.04 };

const hsNow = () => S.gun * 100 + S.saat;
const vardiyaOf = q => (q.vardiya === 'gece' && !q.hamza) ? 'gece' : 'gunduz';
const atanmisMi = (q, gece) => S.makineler.some(x => (gece ? x.geceOperatorId : x.operatorId) === q.id);
function yedekler(v) {
  const gece = v === 'gece';
  return S.personel.filter(q => vardiyaOf(q) === v && q.gorev === 'Operatör' && !q.ayar && !atanmisMi(q, gece));   // ayar görevindeki operatör yedek sayılmaz
}
let YEDEK_ONBELLEK = { hs: 0, gunduz: 1, gece: 1 };
function yedekHiz(gece) {
  const hs = hsNow();
  if (YEDEK_ONBELLEK.hs !== hs) {
    YEDEK_ONBELLEK = { hs, gunduz: YEDEK_HIZ[Math.min(2, yedekler('gunduz').filter(operatorHazir).length)], gece: YEDEK_HIZ[Math.min(2, yedekler('gece').filter(operatorHazir).length)] };
  }
  return gece ? YEDEK_ONBELLEK.gece : YEDEK_ONBELLEK.gunduz;
}
// Yedek elemanlar yardımcı işlerde (çapak alma, malzeme hazırlama, parça bağlama) tecrübe kazanır
function yedekSaat(gece) {
  for (const q of yedekler(gece ? 'gece' : 'gunduz')) {
    if (!operatorHazir(q) || q.alHs === hsNow()) continue;
    q.xp += YEDEK_XP;
    if (q.seviye < MAX_SEVIYE && q.xp >= SEVIYE_XP[q.seviye + 1]) { q.seviye++; bildir(q.ad + ' (yedek) seviye atladı! (Seviye ' + q.seviye + ')', 'iyi'); zamTalebi(q.id); }
  }
}

const operatorMesgul = q => !!q && q.alHs === hsNow();
function operatorIsaretle(q) { q.calHs = hsNow(); }

function onemSkoru(o) { return o ? (o.projeId ? 1e6 : 0) + o.fiyat / Math.max(1, o.sonGun - S.gun + 1) : 0; }
const makineBosMu = x => { const ox = x.siparisId ? aktifSiparis(x.siparisId) : null; return S.gun < x.kurulumGunu || !ox || !ox.programli || ox.bitti || !!x.arizaTur || x.durSaat > 0 || x.durdu; };

function sorumluOperator(sr) {
  if (!sr.opKisi) sr.opKisi = { id: 's' + sr.id, sorumluOp: true, ad: sr.ad, seviye: sr.seviye, ozellik: 'dakik', gorev: 'Operatör', xp: 0, maas: sr.maas, moral: 100, durum: 'ok' };
  sr.opKisi.seviye = sr.seviye;
  return sr.opKisi;
}

function yokNeden(asil, m) {
  if (!asil) return 'tezgâhında operatör yok';
  if (asil.durum === 'rapor') return 'raporlu';
  if (asil.durum === 'hasta') return 'hasta';
  if (asil.durum === 'kurs') return 'kursta';
  if (asil.durum === 'gec') return 'geç kaldı';
  if (S.temizlik && S.temizlik.kim === asil.id) return 'temizlikte';
  return 'bu tezgâhı kullanamıyor';
}

// Asıl operatör yoksa makineye kim bakacak? Sıra: yedek, boştaki/önemsiz işteki operatör, diğer vardiyadan gönüllü (mesai), kalıpçı/tecrübeli, sorumlu
function yerineAdam(m, gece, asil, o) {
  if (!YONETIM_YERINE) return null;
  const v = gece ? 'gece' : 'gunduz';
  const sr = gece ? geceSorumlu() : gunduzSorumlu();
  if (!sr) return null;
  const hs = hsNow(), uzman = !!makineDef(m).uzman, kalipIs = !!(o && o.kategori === 'kalip');
  const uygun = q => q && q !== asil && operatorHazir(q) && q.calHs !== hs && q.alHs !== hs && !(S.temizlik && S.temizlik.kim === q.id) && (!uzman || q.gorev === UZMAN_GOREV) && opTornaUyum(q, m) && !savunmaOpEngel(q, o);
  const ayni = S.personel.filter(q => vardiyaOf(q) === v);
  const kalipciMi = q => q.gorev === 'Kalıpçı';
  const slotOp = x => personelBul(gece ? x.geceOperatorId : x.operatorId);
  const imp = onemSkoru(o);
  let q = null, tur = '';
  // 1. vardiyanın yedek elemanı
  q = ayni.filter(x => uygun(x) && !atanmisMi(x, gece) && (x.gorev === 'Operatör' || x.gorev === TORNA_GOREV || (uzman && x.gorev === UZMAN_GOREV) || (kalipIs && kalipciMi(x)))).sort((a, b) => (kalipIs ? kalipciMi(b) - kalipciMi(a) : 0) || b.seviye - a.seviye)[0];
  if (q) tur = 'yedek';
  // 2. boşta olan ya da daha az önemli işteki operatör
  if (!q) {
    let en = null, enSkor = Infinity;
    for (const x of S.makineler) {
      if (x === m) continue;
      const k = slotOp(x);
      if (!uygun(k) || (kalipciMi(k) && !kalipIs)) continue;
      const bos = makineBosMu(x), skor = bos ? 0 : onemSkoru(aktifSiparis(x.siparisId));
      if (!bos && skor >= imp * 0.5) continue;
      if (skor < enSkor) { en = k; enSkor = skor; }
    }
    if (en) { q = en; tur = 'baska'; }
  }
  // 3. diğer vardiyadan mesaiye kalmak isteyen
  if (!q && S.mesai.gece) {
    q = S.personel.filter(x => vardiyaOf(x) !== v && uygun(x) && moralDeger(x) >= 40 && ((x.id * 7 + S.gun * 13) % 10) < 6)
      .sort((a, b) => b.seviye - a.seviye)[0];
    if (q) tur = 'mesai';
  }
  // 4. kalıphane: başka kalıpçı ya da tecrübeli operatör
  if (!q && (kalipIs || (asil && kalipciMi(asil)))) {
    q = ayni.filter(x => uygun(x) && (kalipciMi(x) || (x.seviye >= 3 && (x.gorev === 'Operatör' || x.gorev === TORNA_GOREV))) && (!atanmisMi(x, gece) || makineBosMu(S.makineler.find(y => (gece ? y.geceOperatorId : y.operatorId) === x.id) || m) || onemSkoru(aktifSiparis((S.makineler.find(y => (gece ? y.geceOperatorId : y.operatorId) === x.id) || {}).siparisId)) < imp))
      .sort((a, b) => kalipciMi(b) - kalipciMi(a) || b.seviye - a.seviye)[0];
    if (q) tur = 'kalip';
  }
  // 5. son çare: sorumlu kendisi geçer (özel tezgâhlarda olmaz)
  if (!q && !uzman && !makineDef(m).torna && !sr.gorev && sr.opHs !== hs) { q = sorumluOperator(sr); tur = 'sorumlu'; sr.opHs = hs; }
  if (!q) return null;
  q.alHs = hs;
  if (tur === 'mesai') { q.mesaiBugun = true; q.mesaiUcret = (q.mesaiUcret || 0) + q.maas / AYLIK_CALISMA_SAATI * MESAI_UCRET_CARPANI; }
  // kayıt ve bildirim (aynı kişi aynı vardiyada bir kez)
  const anahtar = S.gun + ':' + v + ':' + q.id;
  m.yerine = { id: q.id, ad: q.ad, gun: S.gun, saat: S.saat };
  if (m.yerKey !== anahtar) {
    m.yerKey = anahtar;
    const turAd = { yedek: 'yedek ', baska: 'boştaki ', mesai: 'diğer vardiyadan mesaiyle ', kalip: 'kalıphaneden ' }[tur] || '';
    const metin = tur === 'sorumlu' ? (asil ? asil.ad + ' ' + yokNeden(asil) + ', sorumlu ' + sr.ad + ' ' + m.ad + ' tezgâhında kendisi çalışıyor.' : m.ad + ' tezgâhı operatörsüz, sorumlu ' + sr.ad + ' kendisi çalışıyor.')
      : (asil ? asil.ad + ' ' + yokNeden(asil) + ', sorumlu ' + sr.ad + ' ' + m.ad + ' tezgâhına ' + turAd + belirtme(q.ad) + ' koydu.' : m.ad + ' tezgâhı operatörsüz, sorumlu ' + sr.ad + ' ' + turAd + belirtme(q.ad) + ' koydu.');
    bildir(metin, 'bilgi', { sev: 0, popup: false });
    sr.log.push({ gun: S.gun, saat: S.saat >= 24 ? S.saat - 24 : S.saat, metin });
    if (sr.log.length > SORUMLU_LOG_MAX) sr.log.shift();
  }
  // yerine geçen ustası kadar iyi değilse yavaşlar ve biraz daha çok hata yapar
  const fark = asil ? Math.max(0, asil.seviye - q.seviye) : 0;
  return { p: q, tur, hiz: Math.max(0.7, YERINE_HIZ[tur] - 0.03 * fark), hata: YERINE_HATA[tur] + 0.006 * fark };
}

// Kimse yoksa makine durur ve patrona bildirim gider
function yerinesizBildir(m, gece, asil) {
  S.istat.opsuz = (S.istat.opsuz || 0) + 1;
  const sr = gece ? geceSorumlu() : gunduzSorumlu();
  if (!sr || m.yerinesizGun === S.gun) return;
  m.yerinesizGun = S.gun;
  const ozel = makineDef(m).uzman;
  bildir(m.ad + ' tezgâhı duruyor: ' + (asil ? asil.ad + ' ' + yokNeden(asil) + ', ' : 'operatörü yok, ') + (ozel ? 'bu tezgâhı kullanabilen başka kimse yok.' : 'yerine koyacak kimse yok.'), 'uyari', { sev: 1, popup: false, git: { sekme: 'personel' } });
}

// 5 eksen kursu bitince sorumlu başlattıysa operatör 5 eksen tezgâhına geçer
function kursSonrasiAta(p) {
  if (!p.kursSor) return;
  p.kursSor = false;
  const m = S.makineler.find(x => makineDef(x).uzman && S.gun >= x.kurulumGunu && !(personelBul(x.operatorId) && personelBul(x.operatorId).gorev === UZMAN_GOREV));
  if (!m) return;
  operatorAta(m.id, p.id, false);
  bildir(p.ad + ' kursu bitirdi ve ' + m.ad + ' tezgâhına geçti.', 'bilgi', { sev: 0, popup: false });
}


// ---------------------------------------------------------------------
// G. CAM programcısı kadro/atama kuralı
// ---------------------------------------------------------------------
const camcilar = () => (S && S.camcilar) || [];
const camVardiya = c => (c.vardiya === 'gece' && S.mesai.gece) ? 'gece' : 'gunduz';
const suCamVardiya = () => geceSaatiMi() ? 'gece' : 'gunduz';
function camGerek() {
  const n = S.makineler.length + kopyaGelen(), g = n ? camGerekHesap(n) : 0, ge = (S.mesai.gece && n) ? g : 0;
  return { gunduz: g, gece: ge, toplam: g + ge };
}
function camMevcut() {
  const ge = camcilar().filter(c => camVardiya(c) === 'gece').length;
  return { gunduz: camcilar().length - ge, gece: ge };
}
const camFazla = () => camcilar().length >= Math.max(1, camGerek().toplam);
const camMaas = c => Math.round(c.maas * (camVardiya(c) === 'gece' ? GECE_MAAS_CARPAN : 1));
const camciMaasToplam = () => camcilar().reduce((t, c) => t + camMaas(c), 0);
// Şu anki vardiyada boştaki programcı (iki programcı aynı vardiyadaysa iş yükü paylaşılır)
function camciSec() {
  const v = suCamVardiya();
  return camcilar().find(c => !c.gorev && !c.kursBitis && camVardiya(c) === v) || null;
}
const camciBos = () => !!camciSec();
function adaySecCam() { return S.camciAdaylari.slice().sort((a, b) => b.cam - a.cam || a.maas - b.maas)[0] || null; }



// ---------------------------------------------------------------------
// H. Robot kapsam haritası: hangi teknisyen / ayar operatörü hangi robotlara bakıyor
//    (robotKapsamli ve robotAyarDurum ile aynı sıralama: robotlar makine numarasına göre dizilir, kişi başı ORAN kadar)
// ---------------------------------------------------------------------
function robotKapsamHaritasi(v) {
  const hepsi = robotlar(), seri = ayarModuMakineler(), tekn = robotTeknisyenler(v), ayar = ayarKisiler(v);
  const H = { tekn: new Map(), ayar: new Map(), teknYok: [], ayarYok: [] };
  tekn.forEach((p, k) => H.tekn.set(p, hepsi.slice(k * ATAMA_ORAN.robotTekn, (k + 1) * ATAMA_ORAN.robotTekn)));
  H.teknYok = hepsi.slice(tekn.length * ATAMA_ORAN.robotTekn);
  const n = ayar.length, gerek = ayarGerek()[v];
  ayar.forEach((p, k) => H.ayar.set(p, seri.slice(k * ATAMA_ORAN.ayar, (k + 1) * ATAMA_ORAN.ayar)));
  if (n > 0 && n < gerek) {                                  // geçici geniş kapsam: kalanlar kişilere dağılır (kişi başı en çok ayarGenis)
    for (let e = n * ATAMA_ORAN.ayar; e < Math.min(seri.length, n * ATAMA_ORAN.ayarGenis); e++) H.ayar.get(ayar[(e - n * ATAMA_ORAN.ayar) % n]).push(seri[e]);
    H.ayarYok = seri.slice(Math.min(seri.length, n * ATAMA_ORAN.ayarGenis));
  } else H.ayarYok = seri.slice(n * ATAMA_ORAN.ayar);
  return H;
}
const atamaIdler = l => l.map(m => m.id);

// ---------------------------------------------------------------------
// I. "Neden boş?" sebebi (vardiya atamaları tablosu, robot kartları)
//    { k: kod, kisa: tablo hücresi, tam: açıklama, ton: 'kotu' (sorun) | 'gri' (normal) | 'iyi' } ya da null (operatörü var)
// ---------------------------------------------------------------------
function atamaSerbestAdaylar(v, m) {          // vardiyada o makineye konabilecek, o slotta hiçbir yere atanmamış kişiler
  const gece = v === 'gece';
  return S.personel.filter(p => vardiyaOf(p) === v && (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV || p.gorev === TORNA_GOREV) && atamaIzin(p, m) && !p.ayar && !p.ihbarGun && !atamaUzunYok(p) && !(S.temizlik && S.temizlik.kim === p.id) && !atanmisMi(p, gece));
}
function atamaNeden(m, v) {
  const gece = v === 'gece', slot = gece ? 'geceOperatorId' : 'operatorId';
  if (S.gun < m.kurulumGunu) return { k: 'kurulum', kisa: 'Kurulumda', tam: 'Makine kurulumda', ton: 'gri' };
  if (gece && !S.mesai.gece && !isiksizGeceVar()) return { k: 'kapali', kisa: 'kapalı', tam: 'Gece vardiyası kapalı', ton: 'gri' };
  if (robotMu(m) && robotModu(m)) {
    const k = robotNedenK(m, gece);
    if (!k) return { k: 'robot', kisa: 'Robot', tam: 'Robot modunda, ayar ve teknisyen kapsamında', ton: 'iyi' };
    const tekn = k === 'gecekapsam' || k === 'geceteknyok';
    return { k: 'robotdur', kisa: tekn ? 'Tekn. yetersiz' : (robotNedenKisa(m, gece) || 'Robot durdu'), tam: (tekn ? 'Robot teknisyeni yetersiz: ' : '') + robotNeden(m, gece), ton: 'kotu' };
  }
  if (personelBul(m[slot])) return null;
  const rd = robotMu(m) ? ' (robot devre dışı: seri değil / 5 eksen / kalıp işi, operatör gerekir)' : '';
  if (m.arizaTur) return { k: 'ariza', kisa: 'Arızalı', tam: 'Makine arızalı' + rd, ton: 'gri' };
  if (m.durSaat > 0) return { k: 'bakim', kisa: 'Bakımda', tam: 'Makine bakımda/duruşta' + (m.durSebep ? ': ' + m.durSebep : '') + rd, ton: 'gri' };
  if (!makineIsli(m)) return { k: 'isyok', kisa: 'İş yok', tam: 'Makinede iş yok' + rd, ton: 'gri' };
  const uzman = atamaTur(m) === 'eks5', serbest = atamaSerbestAdaylar(v, m);
  if (serbest.length) {
    if (!atamaYapan(v)) return { k: 'yapanyok', kisa: 'Müdür yok', tam: 'Atamayı yapacak müdür/sorumlu yok: boşta ' + serbest.length + ' uygun kişi var, elle ata' + rd, ton: 'kotu' };
    if (!atamaOtoAcik()) return { k: 'otokapali', kisa: 'Oto. kapalı', tam: 'Otomatik atama kapalı: boşta ' + serbest.length + ' uygun kişi var, "Şimdi dağıt"a bas' + rd, ton: 'kotu' };
    return { k: 'bekliyor', kisa: 'Atanıyor', tam: 'Uygun boşta kişi var, bir sonraki saat atanacak' + rd, ton: 'kotu' };
  }
  const tornaM = !!makineDef(m).torna;
  const havuz = S.personel.filter(p => vardiyaOf(p) === v && (tornaM ? p.gorev === TORNA_GOREV : uzman ? p.gorev === UZMAN_GOREV : (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV)) && !p.ayar);
  const hasta = havuz.filter(p => atamaUzunYok(p)).length;
  return { k: uzman ? 'uzmanyok' : 'opyok', kisa: tornaM ? 'Torna op. yok' : uzman ? '5 eksen yok' : 'Operatör yok', tam: 'Uygun operatör yok' + (tornaM ? ' (torna operatörü)' : uzman ? ' (5 eksen)' : '') + (hasta ? ': ' + hasta + ' kişi hasta/raporlu/kursta' : havuz.length ? ': hepsi başka makinede' : '') + rd, ton: 'kotu' };
}
// Robot makinesinin atama satırı: bakan teknisyen / ayar operatörü adları ve durum sebebi
function atamaRobotBilgi(m) {
  const ad = (H, v) => { const k = [...H.tekn.entries()].filter(([, l]) => l.includes(m)).map(([p]) => p.ad.split(' ')[0]), a = [...H.ayar.entries()].filter(([, l]) => l.includes(m)).map(([p]) => p.ad.split(' ')[0]); return { tekn: k.join(', ') || 'yok', ayar: robotModu(m) ? (a.join(', ') || 'yok') : '-' }; };
  const g = ad(robotKapsamHaritasi('gunduz'), 'gunduz'), n = S.mesai.gece ? ad(robotKapsamHaritasi('gece'), 'gece') : null;
  const ng = atamaNeden(m, 'gunduz'), nn = S.mesai.gece ? atamaNeden(m, 'gece') : null;
  return { g, n, ng, nn };
}
function atamaRobotKarti() {
  const robs = robotlar();
  if (!robs.length) return '';
  const satir = m => {
    const b = atamaRobotBilgi(m), mod = robotModu(m);
    const durum = b.ng ? b.ng : { kisa: 'Operatörle', tam: '', ton: 'gri' };
    const nedenler = [b.ng && b.ng.k !== 'robot' ? 'Gündüz: ' + b.ng.tam : '', b.nn && b.nn.k !== 'robot' && b.nn.k !== 'kapali' ? 'Gece: ' + b.nn.tam : ''].filter(Boolean);
    return '<div class="atama-r"><div class="satir" style="flex-wrap:wrap"><span>' + (S.makineler.indexOf(m) + 1) + '. ' + kisaAd(m) + '</span><b class="' + (durum.ton === 'kotu' ? 'kotu' : durum.ton === 'iyi' ? 'iyi' : '') + '">' + (mod ? 'Seri' : 'Seri değil') + '</b></div>' +
      '<div class="alt">Gündüz: teknisyen ' + b.g.tekn + (mod ? ', ayar ' + b.g.ayar : '') + (b.n ? ' · Gece: teknisyen ' + b.n.tekn + (mod ? ', ayar ' + b.n.ayar : '') : '') + '</div>' +
      (nedenler.length ? '<div class="alt ' + ((b.ng && b.ng.ton === 'kotu') || (b.nn && b.nn.ton === 'kotu') ? 'kotu' : '') + '">' + nedenler.join(' · ') + '</div>' : '') + '</div>';
  };
  const G = robotKapsamHaritasi('gunduz'), N = S.mesai.gece ? robotKapsamHaritasi('gece') : null;
  return '<div class="kart"><div class="kart-ust"><div><h3>Robot teknisyeni ve ayar kapsamı</h3><div class="alt">Nöbetçi: ' + (nobetci() ? nobetci().ad : 'yok') + '</div><div class="alt">Teknisyen: her ' + ATAMA_ORAN.robotTekn + ' robota 1 · ayar operatörü: her ' + ATAMA_ORAN.ayar + ' seri robotlu makineye 1 (vardiya başına)</div></div></div>' +
    '<div class="satir"><span>Kapsam dışı robot</span><b class="' + (G.teknYok.length || (N && N.teknYok.length) ? 'kotu' : 'iyi') + '">gündüz ' + G.teknYok.length + (N ? ' · gece ' + N.teknYok.length : '') + '</b></div>' +
    robs.map(satir).join('') + '</div>';
}

// ---------------------------------------------------------------------
// J. Tutarlılık kontrolü: her oyun saati sonunda çalışır, bulduğu sorunu düzeltir; düzeltemezse sebebini kaydeder
// ---------------------------------------------------------------------
function atamaKayit() { if (!S.atama) S.atama = { sorun: 0, duzelt: 0, cozumsuz: 0, bugun: { gun: 0, sorun: 0, duzelt: 0, cozumsuz: 0 }, gorulen: {}, son: [], kontrol: 0 }; return S.atama; }
function atamaSorunEkle(tur, anahtar, metin, cozuldu) {
  const K = atamaKayit(), g = S.gun;
  if (K.bugun.gun !== g) { K.bugun = { gun: g, sorun: 0, duzelt: 0, cozumsuz: 0 }; K.gorulen = {}; }
  const a = tur + ':' + anahtar + ':' + (cozuldu ? 'd' : 'c');
  if (!cozuldu && K.gorulen[a]) return;                        // çözülemeyen aynı sorun günde bir kez yazılır
  K.gorulen[a] = 1;
  K.sorun++; K.bugun.sorun++;
  if (cozuldu) { K.duzelt++; K.bugun.duzelt++; } else { K.cozumsuz++; K.bugun.cozumsuz++; }
  K.son.push({ gun: g, saat: S.saat, tur, metin, durum: cozuldu ? 'duzeltildi' : 'cozumsuz' });
  if (K.son.length > ATAMA_KONTROL_MAX_KAYIT) K.son.shift();
}
// Aynı kişi iki yerde / vardiyasına uymayan slotta mı?
function atamaCiftKontrol() {
  const goruldu = new Map(); let n = 0;
  for (const m of S.makineler) for (const slot of ['operatorId', 'geceOperatorId']) {
    const id = m[slot]; if (!id) continue;
    const p = personelBul(id), v = slot === 'geceOperatorId' ? 'gece' : 'gunduz';
    let sebep = '';
    if (!p) sebep = 'kayıtta olmayan kişi';
    else if (vardiyaOf(p) !== v && !m.yerine) sebep = 'vardiyasına uymayan slot';
    else if (goruldu.has(id)) sebep = 'aynı anda iki yerde';
    if (!sebep && robotModu(m)) sebep = 'robot modundaki makinede operatör';
    if (sebep) { m[slot] = null; n++; atamaSorunEkle('cift', m.id + slot, (p ? p.ad : 'Kişi') + ': ' + sebep + ' (' + kisaAd(m) + ') düzeltildi', true); }
    else goruldu.set(id, m.id);
  }
  return n;
}
function atamaKontrol() {
  const K = atamaKayit(); K.kontrol++;
  if (!S.makineler.length) return;
  atamaCiftKontrol();
  const yapan = !!(atamaYapan('gunduz') || atamaYapan('gece')), duzeltebilir = yapan && atamaOtoAcik();
  // 1) ayar operatörü hem makinede hem ayar görevinde / ayar ihtiyacı yokken ayar işareti
  for (const p of S.personel) {
    if (!p.ayar) continue;
    if (atanmisMi(p, false) || atanmisMi(p, true)) { for (const m of S.makineler) { if (m.operatorId === p.id) m.operatorId = null; if (m.geceOperatorId === p.id) m.geceOperatorId = null; } atamaSorunEkle('ayarcift', p.id, p.ad + ' hem ayar operatörü hem makine operatörüydü: makineden alındı', true); }
    if (!ayarGerek()[vardiyaOf(p)]) { p.ayar = false; atamaSorunEkle('ayarfazla', p.id, p.ad + ': seri robot kalmadı, ayar görevi bırakıldı (yedeğe döndü)', true); }
  }
  // 2) ayar operatörü eksik mi? (fazla aday varsa ata, yoksa sebebini yaz)
  const A = ayarGerek();
  for (const v of ['gunduz', 'gece']) {
    if (!A[v] || ayarKisiler(v).length >= A[v]) continue;
    if (duzeltebilir) ayarYenile();
    if (ayarKisiler(v).length >= A[v]) { atamaSorunEkle('ayar', v, v + ' ayar operatörü eksikti, fazla operatörden atandı', true); continue; }
    const aday = S.personel.some(p => ayarGorevUygun(p, uzmanFazlaKume(v)) && !p.ayar && vardiyaOf(p) === v && !p.ihbarGun && !atamaUzunYok(p));
    const sayi = S.personel.filter(p => p.ayar && vardiyaOf(p) === v).length, hastaAyar = sayi > ayarKisiler(v).length;
    atamaSorunEkle('ayar', v, (v === 'gece' ? 'Gece' : 'Gündüz') + ' ayar operatörü ' + ayarKisiler(v).length + '/' + A[v] + ': ' + (!yapan ? 'atamayı yapacak müdür/sorumlu yok' : !atamaOtoAcik() ? 'otomatik atama kapalı' : hastaAyar ? 'ayar operatörü hasta/izinli, yedek yok (geçici geniş kapsam)' : aday ? 'aday var ama kilitli/makinede' : 'fazla operatör yok, işe alım gerekir'), false);
  }
  // 3) robot teknisyeni / ayar kapsamı: kişi başı sınırı aşan ya da hiçbirine bakmayan var mı?
  for (const v of ['gunduz', 'gece']) {
    if (v === 'gece' && !S.mesai.gece) continue;
    const H = robotKapsamHaritasi(v);
    for (const [p, l] of H.tekn) { p.bakar = atamaIdler(l); if (l.length > ATAMA_ORAN.robotTekn) atamaSorunEkle('teknfazla', p.id, p.ad + ' ' + l.length + ' robota atanmış (en çok ' + ATAMA_ORAN.robotTekn + ')', false); if (!l.length && H.teknYok.length) atamaSorunEkle('teknbos', p.id, p.ad + ' hiçbir robota atanmamış ama kapsamsız robot var', false); }
    for (const [p, l] of H.ayar) { p.bakar = atamaIdler(l); if (l.length > ATAMA_ORAN.ayarGenis || (l.length > ATAMA_ORAN.ayar && ayarKisiler(v).length >= A[v])) atamaSorunEkle('ayarfazla2', p.id, p.ad + ' ' + l.length + ' robota atanmış', false); if (!l.length && H.ayarYok.length) atamaSorunEkle('ayarbos', p.id, p.ad + ' hiçbir robota atanmamış ama ayarsız robot var', false); }
    if (H.teknYok.length) atamaSorunEkle('teknyok', v, (v === 'gece' ? 'Gece' : 'Gündüz') + ': ' + H.teknYok.length + ' robot teknisyen kapsamı dışında (hazır teknisyen ' + robotTeknisyenler(v).length + '/' + robotTeknGerek()[v] + (S.personel.filter(p => p.gorev === ROBOT_GOREV && vardiyaOf(p) === v).length > robotTeknisyenler(v).length ? ': biri hasta/izinli/geç' : ': işe alım gerekir') + ')', false);
  }
  // 4) operatör isteyen boş makine var mı, aynı vardiyada boşta/yedekte uygun biri varken?
  for (const v of ['gunduz', 'gece']) {
    if (v === 'gece' && !S.mesai.gece) continue;
    const slot = v === 'gece' ? 'geceOperatorId' : 'operatorId';
    const bos = S.makineler.filter(m => S.gun >= m.kurulumGunu && !robotModu(m) && !m[slot] && makineIsli(m) && !m.arizaTur && !(m.durSaat > 0) && atamaSerbestAdaylar(v, m).length);
    if (!bos.length) continue;
    const once = bos.length;
    if (duzeltebilir) vardiyaAta(v, false);
    const kalan = bos.filter(m => !m[slot]);
    if (once - kalan.length > 0) atamaSorunEkle('bosmakine', v + S.gun, (v === 'gece' ? 'Gece' : 'Gündüz') + ': operatörsüz ' + (once - kalan.length) + ' makineye boştaki uygun kişi atandı', true);
    for (const m of kalan) { const nd = atamaNeden(m, v); atamaSorunEkle('bosmakine', m.id + v, kisaAd(m) + ' (' + (v === 'gece' ? 'gece' : 'gündüz') + ') boş, boşta uygun kişi var: ' + (nd ? nd.tam : 'sebep belirsiz'), false); }
  }
}
// Kontrol özeti (arayüz ve testler)
function atamaOzet() {
  const K = atamaKayit();
  const bos = { gunduz: 0, gece: 0 }, yedek = { gunduz: 0, gece: 0 };
  for (const v of ['gunduz', 'gece']) {
    if (v === 'gece' && !S.mesai.gece) continue;
    const slot = v === 'gece' ? 'geceOperatorId' : 'operatorId';
    bos[v] = S.makineler.filter(m => S.gun >= m.kurulumGunu && !robotModu(m) && !m[slot] && makineIsli(m) && !m.arizaTur && !(m.durSaat > 0)).length;
    yedek[v] = S.personel.filter(p => vardiyaOf(p) === v && (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV) && !p.ayar && !p.ihbarGun && operatorHazir(p) && !atanmisMi(p, v === 'gece')).length;
  }
  return { sorun: K.sorun, duzelt: K.duzelt, cozumsuz: K.cozumsuz, bugun: K.bugun, bos, yedek };
}

// ---------------------------------------------------------------------
// K. SAATLİK GİRİŞ: saatIlerlet her oyun saati sonunda çağırır
// ---------------------------------------------------------------------
// ---------------------------------------------------------------------
// 5 eksen önceliği: sırada 5 eksen işi varsa 5 eksen tezgâh önce ona verilir (isMakineEsle). Teslimi E5K.yakinGun içindeki 5 eksen işi için
// tüm 5 eksen tezgâhlar doluysa, orada çalışan sıradan (3 eksen / 3+2) işlerden biri duraklatılır; yarım parçası saklanır, iş sıraya döner
// ve boşalan başka bir tezgâhta kaldığı yerden devam eder. Savunma, proje, seri ve robot hücresi işleri kesilmez.
// ---------------------------------------------------------------------
const E5K = { yakinGun: 2, enAz: 3 };
const e5Kesilebilir = (m, x) => !!x && !x.bitti && x.programli && ['eks3', 'eks32'].includes(isTur(x)) && !x.sav && !x.projeId && !x.seri && !x.ana && !x.paket && !x.savDur && !robotModu(m) && x.sonGun - S.gun >= E5K.enAz;
function e5Oncelik() {
  if (!S.makineler.some(m => makineTur(m) === 'eks5')) return;
  const bek = S.siparisler.aktif.filter(o => !o.bitti && !o.makineId && isTur(o) === 'eks5' && seriUretimGerek(o) && o.sonGun - S.gun <= E5K.yakinGun).sort((a, b) => a.sonGun - b.sonGun);
  if (!bek.length) return;
  const m5 = S.makineler.filter(m => makineTur(m) === 'eks5' && !m.atRezerve && S.gun >= m.kurulumGunu && !m.arizaTur);
  if (m5.some(m => !m.siparisId && makineMusait(m))) return;                     // boş 5 eksen var: kesmeye gerek yok
  let kesilen = 0;
  for (let i = 0; i < bek.length; i++) {
    const aday = m5.filter(m => m.siparisId && e5Kesilebilir(m, aktifSiparis(m.siparisId))).sort((a, b) => aktifSiparis(b.siparisId).sonGun - aktifSiparis(a.siparisId).sonGun)[0];
    if (!aday) break;
    const x = aktifSiparis(aday.siparisId);
    x.kesDur = { gun: S.gun, ilerleme: aday.ilerleme || 0, nereden: aday.id };
    x.makineId = null; aday.siparisId = null; aday.ilerleme = 0;
    S.istat.e5Kes = (S.istat.e5Kes || 0) + 1; kesilen++;
    bildir(x.parca + ' işi duraklatıldı: ' + aday.ad + ' teslimi yakın 5 eksen işine (' + bek[i].parca + ') verilecek. ' + x.parca + ' sırada, boşalan tezgâhta kaldığı yerden devam eder.', 'bilgi', { sev: 0, popup: false });
  }
  if (kesilen) m5.forEach(m => { m.durSaat = m.durSaat || 0; });
}
function e5Devam(m, o) {
  const d = o.kesDur || { ilerleme: 0 };
  m.siparisId = o.id; o.makineId = m.id; o.programli = true; o.onayBekler = false; m.ilerleme = d.ilerleme || 0;
  delete o.kesDur;
}
// Boş (operatörü hazır) 5 eksen tezgâh varken sırada bekleyen iş varsa sorumlu beklemeden atar (olasılık bekleme yok): 5 eksen işi önce, yoksa en yakın teslimli 3 eksen / 3+2 işi (isMakineEsle)
function e5Kaydir() {
  const sr = geceSaatiMi() ? (S.sorumlu2 || S.sorumlu) : S.sorumlu;
  if (!sr || sr.gorev || !S.makineler.some(m => makineTur(m) === 'eks5')) return;
  for (let i = 0; i < 3; i++) {
    const bos5 = S.makineler.filter(m => makineTur(m) === 'eks5' && makineMusait(m));
    if (!bos5.length) return;
    const bekliyor = S.siparisler.aktif.some(o => !o.bitti && !o.makineId && !o.projeId && seriUretimGerek(o) && !seriFiksturEngeli(o) && bos5.some(m => makineUygunIs(m, o)));
    if (!bekliyor) return;
    const n = S.siparisler.aktif.filter(o => o.makineId).length;
    sorumluIsAta1(sr);
    if (S.siparisler.aktif.filter(o => o.makineId).length <= n || sr.gorev) return;
  }
}
function atamaSaat() {
  if (!S.makineler.length) return;
  e5Oncelik();
  e5Kaydir();                                                              // teslimi yakın 5 eksen işi için sıradan iş duraklatılır
  if (S.makineler.some(m => m.robot)) { ayarYenile(); robotIsDagit(); robotNobetSaat(); }   // önce robot ayarı, seri işin boşalan robota verilmesi, nöbetçi müdahalesi
  uzmanGeriDon();                                                           // 5 eksen operatörü kendi tezgâhına döner
  atamaKontrol();                                                           // tutarlılık: boş makine/boşta kişi, çift atama, kapsam
}

// ---------------------------------------------------------------------
// L. Arayüz yardımcıları
// ---------------------------------------------------------------------
function atamaKontrolSatiri() {
  const O = atamaOzet(), b = O.bugun;
  const sorunlu = O.bos.gunduz + O.bos.gece;
  return '<div class="alt ' + (b.cozumsuz ? 'kotu' : '') + '">Tutarlılık kontrolü (her saat): bugün ' + (b.gun === S.gun ? b.sorun : 0) + ' sorun' + (b.gun === S.gun && b.sorun ? ', ' + b.duzelt + ' düzeltildi' + (b.cozumsuz ? ', ' + b.cozumsuz + ' çözülemedi' : '') : '') + ' · işi olup operatörsüz makine ' + sorunlu + ' · boşta (yedek) kişi: gündüz ' + O.yedek.gunduz + (S.mesai.gece ? ', gece ' + O.yedek.gece : '') + '</div>' +
    (S.atama && S.atama.son.length ? '<div class="alt">Son kayıt: ' + S.atama.son[S.atama.son.length - 1].metin + '</div>' : '');
}
// Robot sheet'i (makine kartı) için: bakan teknisyen/ayar operatörü adları
function atamaRobotSheet(m) {
  if (!robotMu(m)) return '';
  const b = atamaRobotBilgi(m);
  return '<div class="alt">Gündüz: teknisyen ' + b.g.tekn + (robotModu(m) ? ', ayar ' + b.g.ayar : '') + (b.n ? ' · Gece: teknisyen ' + b.n.tekn + (robotModu(m) ? ', ayar ' + b.n.ayar : '') : '') + '</div>';
}

// ---------------------------------------------------------------------
// M. Nöbetçi robot teknisyeni (gece, akşam ve gözetimsiz saatler için)
//    Robot sıkışması / bitmiş uç / küçük arıza olursa 1-2 saatte müdahale eder; yoksa robot gözetimli saate kadar durur.
//    Müdür yetkisi açıksa nöbeti kendisi ayarlar; değilse öneri yazar.
// ---------------------------------------------------------------------
function nobetKayit() { if (!S.nobet) S.nobet = { kisi: null, mudahale: 0, masraf: 0, ucret: 0, gun: 0, son: '' }; return S.nobet; }
function nobetci() { const N = nobetKayit(), p = N.kisi ? personelBul(N.kisi) : null; return (p && p.gorev === ROBOT_GOREV && operatorHazir(p)) ? p : null; }
function nobetAta(id) {
  const p = personelBul(id), N = nobetKayit();
  if (!p || p.gorev !== ROBOT_GOREV) { toast('Nöbetçi bir robot teknisyeni olmalı.', 'uyari'); return; }
  N.kisi = p.id;
  bildir(p.ad + ' nöbetçi robot teknisyeni oldu (' + tl(NOBET_UCRET) + '/gün). Gece ve gözetimsiz saatlerde robot arızasına 1-2 saatte gelir.', 'bilgi', { sev: 0, popup: false });
}
function nobetKaldir() { const N = nobetKayit(); N.kisi = null; }
// Günlük: nöbet ücreti, ayrılan nöbetçi, müdür otomatik nöbet
function nobetGunluk() {
  const N = nobetKayit();
  if (N.kisi && !personelBul(N.kisi)) N.kisi = null;
  if (N.kisi) { paraEkle(-NOBET_UCRET); N.ucret += NOBET_UCRET; N.gun++; }
  const gz = S.makineler.some(m => robotMu(m) && robotModu(m) && m.siparisId) && (argeVar('isikkapali') || S.mesai.gece);
  if (N.kisi || !gz) return;
  const tek = S.personel.filter(p => p.gorev === ROBOT_GOREV && !p.kursBitis && !p.ihbarGun).sort((a, b) => ((b.vardiya === 'gece') - (a.vardiya === 'gece')) || b.seviye - a.seviye);
  if (!tek.length) return;
  const K0 = S.kadro; K0.bekle = K0.bekle || {};
  const kim = kararVerici('gunduz'); if (!kim) return;
  if (S.pYetki.acik && fabrikaMuduru() && S.pYetki.butce >= NOBET_UCRET * 30) {
    nobetAta(tek[0].id);
    kararLog(kim, kim.unvan + ' ' + kim.ad + ' nöbetçi robot teknisyeni olarak ' + tek[0].ad + "'i atadı (" + tl(NOBET_UCRET) + '/gün): gece ve gözetimsiz saatlerde robot arızasına bakar.', 'bilgi');
  } else if (S.gun >= (K0.bekle.nobet || 0)) {
    K0.bekle.nobet = S.gun + 14;
    kararLog(kim, kim.unvan + ' ' + kim.ad + ' öneriyor: robotlar gece/akşam gözetimsiz çalışıyor, nöbetçi robot teknisyeni atayalım (' + tl(NOBET_UCRET) + '/gün). Mağaza > Robot hücresi.', 'bilgi');
  }
}
// Mağaza > Robot hücresi: nöbetçi teknisyen kartı
function nobetKarti() {
  if (!S.makineler.some(m => m.robot)) return '';
  const N = nobetKayit(), n = nobetci(), tek = S.personel.filter(p => p.gorev === ROBOT_GOREV);
  let h = '<div class="kart"><div class="kart-ust"><div><h3>Nöbetçi robot teknisyeni</h3><div class="alt">Gece ve gözetimsiz saatlerde robot sıkışması, bitmiş uç ya da küçük arızada ' + NOBET_SURE[0] + '-' + NOBET_SURE[1] + ' saatte müdahale eder. Nöbet ücreti ' + tl(NOBET_UCRET) + '/gün. Nöbetçi yoksa robot gözetimli saate kadar durur. Oyunda hafta sonu tatili yoktur: nöbet gece ve akşam içindir.</div></div></div>';
  h += '<div class="satir"><span>Nöbetçi</span><b class="' + (n ? 'iyi' : 'kotu') + '">' + (n ? n.ad : N.kisi ? 'nöbetçi hazır değil' : 'yok') + '</b></div>';
  h += '<div class="alt">Müdahale ' + N.mudahale + ' · nöbet ücreti toplam ' + tl(N.ucret) + (N.masraf ? ' · arıza masrafı ' + tl(N.masraf) : '') + (N.son ? ' · son: ' + N.son : '') + '</div>';
  if (!tek.length) h += '<div class="alt">Önce bir robot teknisyeni işe al.</div>';
  else h += '<div class="butonlar">' + tek.map(p => '<button class="btn kucuk ' + (N.kisi === p.id ? 'birincil' : '') + '" data-act="nobetata" data-id="' + p.id + '">' + p.ad.split(' ')[0] + (p.vardiya === 'gece' ? ' (gece)' : '') + '</button>').join('') + (N.kisi ? '<button class="btn kucuk" data-act="nobetkaldir">Nöbeti kaldır</button>' : '') + '</div>';
  return h + '</div>';
}

// ---------------------------------------------------------------------
// "Operatör yok" kuralı (v91)
//   Boşta/yedekte uygun kişi varken hiçbir makine "operatör yok" demez ("Operatör atanıyor": bir sonraki kontrolde atanır, gün başında hemen).
//   İşi olmayan makine "İş yok" yazar. Gerçek eksik varsa tek satır: atölye ekranının üstünde (operatorEksikSatiri).
// ---------------------------------------------------------------------
function operatorYokDurum(m, gece) {
  const v = gece ? 'gece' : 'gunduz';
  if (atamaSerbestAdaylar(v, m).length) return { k: 'bekle', ad: 'Operatör atanıyor', sinif: 'bekle' };
  return { k: 'operatoryok', ad: 'Operatör yok', sinif: 'uyari' };
}
// Gerçekten operatörü olmayan, işi olan makineler (uygun boşta kişi yok)
function operatorEksikMakineler() {
  return S.makineler.filter(m => !robotModu(m) && !m.arizaTur && !(m.durSaat > 0) && !m.durdu && S.gun >= m.kurulumGunu && m.siparisId && makineDurum(m).k === 'operatoryok' && !aktifOperator(m));
}
function operatorEksikSatiri() {
  if (!S.makineler.length || tasiniyor()) return '';
  const l = operatorEksikMakineler();
  if (!l.length) return '';
  const uz = l.filter(m => makineDef(m).uzman).length, sade = l.length - uz;
  const kim = (typeof kararVerici === 'function') ? kararVerici('gunduz') : null;
  const gerek = uz && sade ? uz + ' tane 5 eksen uzmanı, ' + sade + ' operatör gerekli' : uz ? '5 eksen uzmanı gerekli' : 'operatör gerekli';
  const kendisi = kim && S.pYetki && S.pYetki.acik;
  return '<div class="span6 alt kotu" style="padding:2px 6px">' + l.length + ' makine için uygun operatör yok: ' + gerek + (kendisi ? ' · ' + kim.unvan + ' ' + kim.ad + ' işe alım/kurs yapacak.' : kim ? '. Personel yetkisi kapalı: Personel > İşe al ya da Ofis > Vardiyalar\'dan yetkiyi aç.' : '. Personel > İşe al.') + '</div>';
}
