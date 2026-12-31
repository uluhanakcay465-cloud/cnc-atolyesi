// =====================================================================
// SERİ ÜRETİM, ROBOT HÜCRESİ ve IŞIKSIZ ÜRETİM
// Seri iş: yüksek adetli, partiler halinde teslim edilen, fikstür isteyen sipariş (bazıları yıllık sözleşme).
// Robot hücresi: makineye eklenir, operatör gerektirmez; teknisyen, palet, ışıksız gece çalışma, takım kırılma sensörü.
// =====================================================================

// ---- Seri iş verisi ----
const SERI_PARCALAR = [
  { ad: 'Fren kaliper braketi', kategori: 'otomotiv',  malzeme: 'aluminyum', cycle: 0.060, fiyat: 16, mat: 6,  prog: 1.5, adet: [2000, 8000], fiks: 22000, musteriler: ['Yan Sanayici Oto', 'Tier-2 Tedarik A.Ş.', 'Turgut Otomotiv'] },
  { ad: 'Piston pimi',          kategori: 'otomotiv',  malzeme: 'celik',     cycle: 0.045, fiyat: 11, mat: 4,  prog: 1,   adet: [3000, 10000], fiks: 16000, musteriler: ['Yan Sanayici Oto', 'Turgut Otomotiv'] },
  { ad: 'Kompresör kapağı',     kategori: 'beyazesya', malzeme: 'aluminyum', cycle: 0.050, fiyat: 13, mat: 5,  prog: 1,   adet: [3000, 9000], fiks: 18000, musteriler: ['Arçoba Beyaz Eşya', 'Vestal Yan Sanayi'] },
  { ad: 'Tambur mili',          kategori: 'beyazesya', malzeme: 'celik',     cycle: 0.070, fiyat: 18, mat: 7,  prog: 1.5, adet: [2000, 6000], fiks: 20000, musteriler: ['Arçoba Beyaz Eşya', 'Vestal Yan Sanayi'] },
  { ad: 'Valf bloğu',           kategori: 'hidrolik',  malzeme: 'aluminyum', cycle: 0.080, fiyat: 24, mat: 9,  prog: 2,   adet: [2000, 6000], fiks: 26000, musteriler: ['Hidrolikçi Recep', 'Fabrikatör Nuri'] },
  { ad: 'Piston başlığı',       kategori: 'hidrolik',  malzeme: 'celik',     cycle: 0.060, fiyat: 17, mat: 6,  prog: 1.5, adet: [2500, 7000], fiks: 19000, musteriler: ['Hidrolikçi Recep', 'Fabrikatör Nuri'] }
];
const SERI_KATEGORI_AD = { otomotiv: 'Otomotiv', beyazesya: 'Beyaz eşya', hidrolik: 'Hidrolik' };
const SERI_OLASILIK = 0.16, SERI_SATIS_EK = 0.05;        // günlük yenilemede seri teklif ihtimali (+ satış departmanı seviyesi başına)
const SERI_SOZLESME_ORAN = 0.3, SERI_SOZLESME_AY = 12;    // seri tekliflerin bu kadarı yıllık sözleşme
const SERI_BUYUK_ADET = 3000;                             // fabrika müdürü bu adetten büyük seride robot önerir
const FIKSTUR_SURE = 2, FIKSTUR_SURE_KALIPCI = 1, FIKSTUR_KALIPCI_INDIRIM = 0.25, FIKSTUR_HIZ = 0.78;   // fikstür 2 günde (kalıpçı varsa 1 gün, %25 ucuz) yapılır; bağlama süresi %22 kısalır
// Kalıphane/takımhane (kalıpçı) fikstürü kendi yapar: makine meşgul olmaz, daha kısa sürer
const fiksturKalipci = () => typeof kalipciler === 'function' && kalipciler().length > 0;
const fiksturSure = () => fiksturKalipci() ? FIKSTUR_SURE_KALIPCI : FIKSTUR_SURE;
const SERI_IADE_OLCUMSUZ = 0.14, SERI_IADE_OLCUMLU = 0.02, SERI_IADE_CEZA = 0.05;   // örnekleme ölçümü yoksa hatalı parti iade riski
const SERI_ASINMA = 0.6;                                  // küçük seri parçalar uca daha az yük bindirir

// ---- Robot hücresi verisi ----
const ROBOT_HUCRE_UCRET = 95000, ROBOT_KW = 8, ROBOT_KURULUM_GUN = 2;     // robot kol 55.000 + palet 18.000 + güvenlik çiti 22.000
const ROBOT_PALET = [200, 400, 1200];                                     // ham parça kapasitesi
const ROBOT_PALET_AD = ['Standart palet', 'Büyük palet', 'Otomatik besleme'];
const ROBOT_PALET_UCRET = [0, 24000, 68000];
const ROBOT_GOREV = 'Robot Teknisyeni', ROBOT_TEKN_MAAS = 1.5;
const SENSOR_UCRET = 16000;                               // takım kırılma sensörü / ölçüm probu
const ISIKSIZ_KW_UCRET = 3.5, ISIKSIZ_ASINMA = 0.02;      // gözetimsiz saat başına kW başı ek elektrik (₺) ve ek bakım aşınması (gün)
const ROBOT_KAPSAMSIZ_ARIZA = 1.8, ROBOT_KAPSAMSIZ_HATA = 0.04, ROBOT_KAPSAMLI_ARIZA = 0.85;
const ROBOT_OP = { id: 'robot', sorumluOp: true, ad: 'Robot hücresi', seviye: 3, ozellik: 'dakik', gorev: 'Robot', xp: 0, maas: 0, moral: 100, durum: 'ok' };

// ---------------------------------------------------------------------
// Robot hücresi: durum
// ---------------------------------------------------------------------
const robotMu = m => !!(m && m.robot && S.gun >= m.robot.kurGun);
const robotlar = () => S.makineler.filter(robotMu).sort((a, b) => a.id - b.id);
// Işıksız gece: robot hücreli ve işi olan makine varsa gün gece boyu sürer (vardiya kapalı olsa bile)
const isiksizGeceVar = () => !!(S && argeVar('isikkapali') && S.makineler.some(m => robotMu(m) && m.siparisId));
// Robot çalışma durumu (robotCalisma) ve durma sebepleri: robotkadro.js
const isiksizAktif = m => !!(robotMu(m) && geceSaatiMi() && robotCalisma(m, true).gozetimsiz && m.siparisId);

// makineSaat içinden: palet, ışıksız masraf. false = bu saat çalışamaz
function robotHazirla(m, rb, gece) {
  const R = m.robot;
  if (R.kalan < ROBOT_PALET[R.palet] * 0.2 && R.kalan > 0 && rb.ayar && !rb.gozetimsiz) R.kalan = ROBOT_PALET[R.palet];   // ayar operatörü paleti makine durmadan değiştirir
  if (m.operatorId || m.geceOperatorId) { m.operatorId = null; m.geceOperatorId = null; }   // kurulum sürerken atanmış operatör serbest kalır
  m.rbKapsam = !!rb.kapsam; m.robotGozetimsiz = !!rb.gozetimsiz;
  if (R.palet === ROBOT_PALET.length - 1 && R.kalan < ROBOT_PALET[R.palet] * 0.2) R.kalan = ROBOT_PALET[R.palet];   // otomatik besleme: palet kendi dolar (24 saat, gece ve gözetimsiz saatler dahil)
  if (R.sikisma) {                                       // sıkışma: gözetimli saatte teknisyen/ayar operatörü açar, gözetimsizde nöbetçi gelene kadar durur
    if (rb.gozetimsiz) return false;
    R.sikisma = 0; m.rbStop = { hs: hsNow(), k: 's' }; return false;                       // gözetimli saat: bu saat kaybolur
  }
  if (m.siparisId && m.ucOmru <= ROBOT_UC_ESIK) {       // uç bitti: gözetimli saatte ayar operatörü, gözetimsizde kardeş takım değiştirir
    const tur = robotUcTur(m);
    if (rb.gozetimsiz && !R.kardes) return false;        // Uç bitti, kardeş takım yok
    if (!tur) { if (R.ucUyari !== S.gun) { R.ucUyari = S.gun; bildir(m.ad + ': uç bitti ama stokta uç yok. Mağaza\'dan uç al!', 'kotu', { sev: 1, popup: false, git: { sekme: 'atolye', makine: m.id } }); } return false; }
    S.stok[tur]--; ucTuket(tur); ucSayac('rob'); m.ucOmru = 100; m.ucTur = tur; m.ucUyarildi = false;
    if (rb.gozetimsiz) R.kardesSay = (R.kardesSay || 0) + 1;
    else { m.rbStop = { hs: hsNow(), k: 'u' }; return false; }                            // ayar operatörü ucu değiştirdi: bu saat kaybolur
  }
  if (R.kalan <= 0) {
    const dolduran = rb.kapsam || (!gece && S.stajyerler.some(st => stajIsbasi(st)));
    if (!dolduran) {
      if (R.boslog !== S.gun) { R.boslog = S.gun; bildir(m.ad + ': robot paleti boş, dolduracak teknisyen ya da stajyer yok.', 'uyari', { sev: 1, popup: false, git: { sekme: 'atolye', makine: m.id } }); }
      return false;
    }
    R.kalan = ROBOT_PALET[R.palet]; m.durSaat = 1; m.durSebep = 'Palet dolduruluyor'; m.rbStop = { hs: hsNow(), k: 'p' };
    return false;
  }
  if (rb.gozetimsiz && robotSikismaDene(m)) return false;      // gözetimsizde sıkışma
  if (rb.gozetimsiz) {                                  // ışıksız: ek elektrik + bakım aşınması
    paraEkle(-Math.round(((makineDef(m).kw || 0) + ROBOT_KW) * ISIKSIZ_KW_UCRET));
    m.ekAsinma = (m.ekAsinma || 0) + ISIKSIZ_ASINMA;
  }
  return true;
}
const robotArizaCarpan = m => (m.robot && robotModu(m)) ? (m.rbKapsam ? ROBOT_KAPSAMLI_ARIZA : ROBOT_KAPSAMSIZ_ARIZA) * (m.robotGozetimsiz ? 1.1 : 1) * osbRobotArizaCarpan(m) : 1;
// Gece gözetimsiz uç kırığı: sensör yoksa makine durmaz, sabaha kadar hurda çıkar
function gizliUcKirigi(m, o) {
  m.ucKirikGizli = true; m.gizliHurda = 1;
  o.hurda++; S.istat.hurda++; vardSay('hurda'); kaliteCezasi(o); talasEkle(KOVA_HURDA_PARCA);
}
function gizliHurdaParca(m, o) {
  m.gizliHurda = (m.gizliHurda || 0) + 1;
  o.hurda++; S.istat.hurda++; S.istat.parca++; vardSay('hurda'); kaliteCezasi(o); talasEkle(KOVA_HURDA_PARCA);
}
function gizliUcAcikla(m) {
  const n = m.gizliHurda || 0;
  m.ucKirikGizli = false; m.gizliHurda = 0; m.arizaTur = 'uc'; vardSay('uc'); m.ilerleme = 0;
  bildir(m.ad + ': gece uç kırılmış, kimse fark etmedi; sabaha kadar ' + n + ' parça hurda çıktı. Takım kırılma sensörü bunu önlerdi.', 'kotu', { git: { sekme: 'atolye', makine: m.id }, sorumluCozer: 'uc' });
}

// ---- Satın alma ----
function robotKur(mid, odendi) {
  const m = makineBul(mid);
  if (!m || m.robot) return;
  { const e = robotKurEngeli(m); if (e) { toast(e, 'uyari'); return; } }
  if (!argeVar('robot')) { toast('Önce AR-GE\'de "Robot kol yükleme" araştırmasını tamamla.', 'uyari'); return; }
  if (!odendi && robotSayisiTum() >= robotLimit()) { toast('Robotlu makine sınırı doldu (' + robotSayisiTum() + '/' + robotLimit() + '). Mağaza > Robot hücresi\'nden sınırı artırabilir ya da az kullanılan robotu sökebilirsin.', 'uyari'); return; }
  if (!odendi) {                                          // kopya planında ücret sipariş anında ödenmiş, kW payı ayrılmıştı
    if (S.sanayi && kwKullanim() + ROBOT_KW > kwKapasite()) { toast('Elektrik kapasitesi yetmiyor, ek trafo gerekli.', 'uyari'); UI.modal = { tip: 'trafo' }; return; }
    if (!yatirimYeter(ROBOT_HUCRE_UCRET)) { toast('Yetersiz bakiye. ' + tl(ROBOT_HUCRE_UCRET) + ' lazım.', 'uyari'); return; }
    yatirimOde(ROBOT_HUCRE_UCRET);
  }
  m.robot = { kurGun: S.gun + ROBOT_KURULUM_GUN, palet: 0, kalan: ROBOT_PALET[0] };
  m.operatorId = null; m.geceOperatorId = null;          // operatör serbest kalır (yedek/başka tezgâh)
  bildir(kisaAd(m) + ' tezgâhına robot hücresi kuruluyor (' + ROBOT_KURULUM_GUN + ' gün, ' + tl(ROBOT_HUCRE_UCRET) + '). Sadece seri işte operatörsüz çalışır (her 3 robotlu makineye 1 ayar operatörü gerekir); her ' + ROBOT_TEKNISYEN_ORAN + ' hücreye 1 robot teknisyeni lazım.', 'iyi');
  kaydet();
}
function robotPaletYukselt(mid) {
  const m = makineBul(mid);
  if (!m || !m.robot || m.robot.palet >= ROBOT_PALET.length - 1) return;
  const s = m.robot.palet + 1, c = ROBOT_PALET_UCRET[s];
  if (!yatirimYeter(c)) { toast('Yetersiz bakiye. ' + tl(c) + ' lazım.', 'uyari'); return; }
  yatirimOde(c);
  m.robot.palet = s; m.robot.kalan = Math.max(m.robot.kalan, ROBOT_PALET[s]);
  bildir(kisaAd(m) + ': ' + ROBOT_PALET_AD[s] + ' kuruldu, palet ' + ROBOT_PALET[s] + ' parça.', 'iyi', { sev: 0 });
  kaydet();
}
function sensorAl(mid) {
  const m = makineBul(mid);
  if (!m || m.sensor) return;
  if (S.para < SENSOR_UCRET) { toast('Sensör ' + tl(SENSOR_UCRET), 'uyari'); return; }
  paraEkle(-SENSOR_UCRET); m.sensor = true;
  bildir(kisaAd(m) + ': takım kırılma sensörü takıldı. Uç kırılınca makine durur, bildirim gelir.', 'iyi', { sev: 0 });
  kaydet();
}
function robotDoldur(mid) {
  const m = makineBul(mid);
  if (!m || !m.robot) return;
  if (!patronBurada()) { toast('Patron bu tesiste değil.', 'uyari'); return; }
  m.robot.kalan = ROBOT_PALET[m.robot.palet]; m.durSaat = Math.max(m.durSaat || 0, 1); m.durSebep = 'Palet dolduruluyor';
  toast('Palet dolduruluyor (1 saat).', 'bilgi');
  kaydet();
}
// Aday havuzuna robot teknisyeni ekle
function robotAdayEkle() {
  if (!argeVar('robot') || S.adaylar.some(a => a.gorev === ROBOT_GOREV)) return;
  if (!robotlar().length && !S.makineler.some(m => m.robot) && !sansli(0.35)) return;
  const sv = sec([2, 2, 3]);
  S.adaylar.push({ id: yeniId(), ad: sec(ISIMLER), gorev: ROBOT_GOREV, maas: Math.round(SEVIYE_MAAS[sv] * ROBOT_TEKN_MAAS * sehir().maasCarpan / 100) * 100, seviye: sv, ozellik: sec(['usta', 'dakik', 'usta']) });
}

// ---------------------------------------------------------------------
// Seri iş: teklif, kabul, fikstür, partiler
// ---------------------------------------------------------------------
const fiksturKayit = o => (S.fikstur || {})[o.parca] || null;
function fiksturDurum(o) { const f = fiksturKayit(o); return !f ? 'yok' : f.hazir ? 'hazir' : 'yapiliyor'; }
const fiksturUcret = o => Math.round(((o.seri && o.seri.fiks) || 18000) * (fiksturKalipci() ? 1 - FIKSTUR_KALIPCI_INDIRIM : 1) / 100) * 100;
function seriFiksturEngeli(o) {
  if (!o || !o.seri) return null;
  const d = fiksturDurum(o);
  return d === 'hazir' ? null : d === 'yapiliyor' ? 'Fikstür yapılıyor' : 'Seri iş için fikstür gerekli';
}
// Üretilecek parti stokta hazırsa makine serbest kalır (teslim gününü bekler)
const seriUretimGerek = o => !o.seri || (o.iyi - o.seri.teslim) < Math.min(o.seri.parti, o.adet - o.seri.teslim);
// Üretimi bitmiş, teslim gününü bekleyen seri parti: makine kuyruğunda iş değildir ("Teslime hazır" listesinde durur)
const seriHazirBekler = o => !!(o && o.seri && !o.makineId && !o.bitti && !o.projeId && !seriUretimGerek(o));
const gercekBekleyenIs = () => S.siparisler.aktif.filter(o => !o.makineId && !o.bitti && !o.projeId && !seriHazirBekler(o));
const makineyeGercekIs = m => gercekBekleyenIs().some(o => makineUygunIs(m, o));
function fiksturBaslat(o, otomatik) {
  if (!o || !o.seri || fiksturDurum(o) !== 'yok') return false;
  const c = fiksturUcret(o);
  if (S.para < c) { if (!otomatik) toast('Fikstür ' + tl(c), 'uyari'); return false; }
  paraEkle(-c);
  S.fikstur = S.fikstur || {};
  S.fikstur[o.parca] = { hazir: false, bitis: S.gun + fiksturSure() };
  bildir(o.parca + ' için fikstür yapılıyor (' + tl(c) + ', ' + fiksturSure() + ' gün' + (fiksturKalipci() ? ', kalıphane yapıyor: makine meşgul olmaz' : '') + '). Bitince bağlama süresi %' + Math.round((1 - FIKSTUR_HIZ) * 100) + ' kısalır.', 'bilgi');
  if (!otomatik) kaydet();
  return true;
}
function seriTeklifUret(sozlesme) {
  const ana = sozlesme === 'ana', sh = sehir(), sp = sec(ana ? ANA_PARCALAR : SERI_PARCALAR), odeme = odemeSec();
  if (ana) sozlesme = true;
  const hafta = sansli(0.65);
  const aralik = sozlesme ? 7 : hafta ? 7 : 30;
  let adet = Math.round(rastgeleTam(sp.adet[0], sp.adet[1]) * (1 + satisAdetEk()) * (ana ? ANA.ADET_CARPAN : 1));
  const N = sozlesme ? 4 : aralik === 7 ? rastgeleTam(4, 10) : rastgeleTam(2, 5);
  const parti = Math.max(250, Math.round(adet / N / 250) * 250);
  adet = parti * N;
  const fiyat = Math.round(adet * sp.fiyat * rastgele(0.95, 1.08) * GENEL_FIYAT_CARPANI * sh.fiyatCarpan * odeme.carpan * (ana ? ANA.FIYAT : 1) / 10) * 10;
  return {
    id: yeniId(), musteri: sec(sp.musteriler), parca: sp.ad, malzeme: sp.malzeme, kategori: sp.kategori, sertifika: false, eksenGerek: 0,
    adet, fiyat, vade: odeme.gun, sure: N * aralik + 3, acil: false, cycle: sp.cycle, mat: sp.mat, prog: sp.prog, geldi: S.gun, pazarlik: false,
    ihr: null, nakliye: 0, kur0: S.kur || KUR_BAZ, tasarimli: false, tasarimPay: 0, temsil: false, ag: null, satisPay: 0,
    seri: { parti, aralik, n: N, teslim: 0, odenen: 0, k: 0, sonraki: 0, hurda0: 0, iade: 0, fiks: sp.fiks }, sozlesme: !!sozlesme, ana
  };
}
// teklifleriYenile'den: günlük seri teklif ihtimali (satış departmanı artırır)
function seriTeklifEkle() {
  const L = S.siparisler.teklif, sv = (typeof ofisSeviye === 'function' ? ofisSeviye('satis') : 0) || 0;
  const tavan = 1 + (sv >= 3 ? 1 : 0) + (sv >= 5 ? 1 : 0);
  if (L.filter(o => o.seri).length >= tavan) return;
  if (!sansli(SERI_OLASILIK + SERI_SATIS_EK * sv)) return;
  L.push(seriTeklifUret(sansli(SERI_SOZLESME_ORAN)));
}
function seriTeklifEkle2() { seriTeklifEkle(); anaTeklifEkle(); }
function seriBasla(o) {
  const s = o.seri;
  o.seri = Object.assign({}, s);
  o.seri.sonraki = S.gun + o.seri.aralik + 3; o.sonGun = o.seri.sonraki; o.seri.hurda0 = 0;
  o.cycle0 = o.cycle0 || o.cycle; o.asinma = SERI_ASINMA;
  const f = fiksturKayit(o); o.cycle = (f && f.hazir) ? o.cycle0 * FIKSTUR_HIZ : o.cycle0;
}
// siparisKabul içinden: yeni aktif sipariş (y) teklif t'den oluştu
function seriKabul(y, t) {
  seriBasla(y);
  seriOnHazirlik();                                        // fikstür kabul anında başlar
  if (t.sozlesme) {
    S.sozlesmeler = S.sozlesmeler || [];
    const c = { id: yeniId(), sube: (typeof SUBE_CUR !== 'undefined' ? SUBE_CUR : 'ana'), kalanAy: SERI_SOZLESME_AY - 1, sonAy: S.gun, aksama: 0, tmp: { musteri: y.musteri, parca: y.parca, malzeme: y.malzeme, kategori: y.kategori, adet: y.adet, fiyat: y.fiyat, vade: y.vade, cycle: y.cycle0, mat: y.mat, prog: y.prog, ana: !!y.ana, seri: Object.assign({}, t.seri, { teslim: 0, odenen: 0, k: 0 }) } };
    y.sozId = c.id; S.sozlesmeler.push(c);
    bildir(y.musteri + ' ile ' + SERI_SOZLESME_AY + ' aylık seri sözleşme yapıldı: her ay ' + y.adet + ' adet ' + y.parca + ' (aylık ' + tl(y.fiyat) + ').', 'iyi');
  }
}
function seriAyUret(c) {
  const t = c.tmp, aktif = S.siparisler.aktif;
  if (aktif.some(x => x.sozId === c.id)) {                 // önceki ayın işi bitmedi: sözleşme aksadı
    c.aksama++; S.itibar = sinirla(S.itibar - 2, 0, 100);
    bildir(t.musteri + ' seri sözleşmesinde önceki ayın partileri hâlâ bitmedi (' + c.aksama + '/3). Müşteri memnun değil.', 'uyari');
    if (t.ana) S.itibar = sinirla(S.itibar - ANA.ITIBAR_AKSAMA, 0, 100);
    if (c.aksama >= (t.ana ? ANA.AKSAMA_FESIH : 3)) { c.kalanAy = 0; S.itibar = sinirla(S.itibar - 6, 0, 100); bildir(t.musteri + ' seri sözleşmeyi feshetti.', 'kotu'); }
    return;
  }
  const y = Object.assign({}, t, { id: yeniId(), geldi: S.gun, sure: t.seri.n * t.seri.aralik + 3, acil: false, pazarlik: false, ihr: null, nakliye: 0, kur0: S.kur || KUR_BAZ, tasarimli: false, tasarimPay: 0, temsil: false, ag: null, satisPay: 0, sertifika: false, eksenGerek: 0,
    programli: false, makineId: null, iyi: 0, hurda: 0, gecUyari: false, sozlesme: true, sozId: c.id, seri: Object.assign({}, t.seri) });
  aktif.push(y);
  seriBasla(y);
  bildir(t.musteri + ' seri sözleşmesinin ' + (SERI_SOZLESME_AY - c.kalanAy) + '. ayı başladı: ' + t.adet + ' adet ' + t.parca + '.', 'bilgi', { sev: 0, popup: false });
}
function seriDurakla(o, m) {
  if (m && m.siparisId === o.id) { m.siparisId = null; m.ilerleme = 0; }
  o.makineId = null; o.programli = false; o.seriProg = true;   // program yazıldı: sonraki partide yeniden yazılmaz, boşalan makineye hemen verilir
}
// parcaBitti içinden (her iyi parçadan sonra)
function seriKontrol(o, m) {
  const s = o.seri, gerek = Math.min(s.parti, o.adet - s.teslim);
  if (o.iyi - s.teslim < gerek) return;
  if (S.gun >= s.sonraki) seriPartiTeslim(o, m);
  else seriDurakla(o, m);
}
// Seri partide örnekleme koruması 0-1: kalibre ölçüm aletleri / AR-GE ölçüm odası (kaliteSart 'olcum'), Kalite bölümündeki kalite teknisyeni elle numune ölçer
function seriKoruma() {
  if (!S.kalite) return argeVar('cmm') ? 0.2 : 0;
  return Math.min(1, kaliteSart('olcum') + (kaliteKadroVar('teknisyen') ? 0.35 : 0));
}
const seriOlcumVar = () => seriKoruma() >= 0.5;
function seriKorumaYazi() {
  const k = seriKoruma(), tk = S.kalite && kaliteKadroVar('teknisyen');
  if (k >= 0.85) return ' · numune ölçümü tam (iade riski düşük)';
  if (k >= 0.5) return ' · numune ölçümü var' + (tk ? '' : ' (kalite teknisyeni riski daha da düşürür)');
  if (k > 0) return ' · <b style="color:var(--uyari)">ölçüm yetersiz: iade riski yüksek</b>';
  return ' · <b style="color:var(--uyari)">ölçüm yok: iade riski yüksek</b>';
}
function seriPartiTeslim(o, m) {
  const s = o.seri, n = Math.min(s.parti, o.adet - s.teslim), son = s.teslim + n >= o.adet;
  // kalite: parti örneklemeyle ölçülür; ölçüm yoksa hatalı parçalar müşteriye kaçabilir
  const hp = Math.max(0, o.hurda - s.hurda0), oran = hp / Math.max(1, hp + n), kor = seriKoruma(), olc = kor >= 0.5;
  const risk = sinirla(SERI_IADE_OLCUMSUZ + (SERI_IADE_OLCUMLU - SERI_IADE_OLCUMSUZ) * kor + oran * (2.5 - 2.1 * kor), 0, 0.65);
  if (sansli(risk)) {
    const ceza = Math.round(o.fiyat * n / o.adet * SERI_IADE_CEZA * (o.ana ? ANA.IADE_CARPAN : 1) / 10) * 10;
    paraEkle(-ceza); s.iade++; s.hurda0 = o.hurda; o.iyi -= n; s.sonraki += 3; o.sonGun = s.sonraki; o.gecUyari = false;
    S.itibar = sinirla(S.itibar - 3, 0, 100);
    bildir(o.musteri + ' ' + n + ' adetlik ' + o.parca + ' partisini iade etti' + (olc ? ' (numune ölçümünde hata çıktı)' : ' (ölçüm yapılmadığı için hatalı parçalar kaçtı)') + '. Parti baştan işlenecek, ceza ' + tl(ceza) + (olc ? '' : '. Ölçüm odası ya da kalibre ölçüm aletleri riski düşürür.'), 'kotu');
    if (m && m.siparisId !== o.id && !o.makineId) { /* makine serbest kalmıştı */ }
    return;
  }
  const pay = son ? o.fiyat - s.odenen : Math.round(o.fiyat * n / o.adet / 10) * 10;
  s.odenen += pay; s.teslim += n; s.k++; s.hurda0 = o.hurda;
  if (son) { o.fiyat = pay; if (o.sozId) { const c = (S.sozlesmeler || []).find(x => x.id === o.sozId); if (c) c.aksama = Math.max(0, c.aksama - 1); } teslimEt(o, m || (o.makineId ? makineBul(o.makineId) : null)); return; }
  const parti = Object.assign({}, o, { id: yeniId(), adet: n, iyi: n, hurda: 0, fiyat: pay, parca: o.parca + ' · parti ' + s.k + '/' + s.n, seri: null, ceza: 0, makineId: null, montaj: null, sozId: null, kacak: 0 });
  teslimEt(parti, null);
  s.sonraki += s.aralik; o.sonGun = s.sonraki; o.gecUyari = false;
  if (seriUretimGerek(o) === false) { const mm = o.makineId ? makineBul(o.makineId) : null; seriDurakla(o, mm); }
}
// Yeni gün (ana tesiste çağrılır): fikstürler, vadesi gelen partiler, sözleşme ayları
function seriGunluk() {
  seriOnHazirlik();                                        // sorumlu olmasa da fikstür hemen başlasın (bekleme süresi kısalır)
  const tesisler = S.subeler ? S.subeler.liste.map(b => b.id) : [null];
  const f = S.fikstur;
  if (f) {
    const biten = Object.keys(f).filter(k => !f[k].hazir && S.gun >= f[k].bitis);
    for (const k of biten) {
      f[k].hazir = true;
      const hizla = () => { for (const o of S.siparisler.aktif) if (o.seri && o.parca === k) o.cycle = (o.cycle0 || o.cycle) * FIKSTUR_HIZ; };
      for (const id of tesisler) (id ? subeIcinde(id, hizla) : hizla());
      bildir(k + ' fikstürü hazır: bağlama süresi %' + Math.round((1 - FIKSTUR_HIZ) * 100) + ' kısaldı.', 'iyi');
    }
  }
  for (const id of tesisler) {
    const is = () => {
      for (const o of S.siparisler.aktif.slice()) {
        if (!o.seri || S.gun < o.seri.sonraki) continue;
        const gerek = Math.min(o.seri.parti, o.adet - o.seri.teslim);
        if (o.iyi - o.seri.teslim >= gerek) seriPartiTeslim(o, o.makineId ? makineBul(o.makineId) : null);
      }
    };
    id ? subeIcinde(id, is) : is();
  }
  for (const c of (S.sozlesmeler || [])) {
    if (c.kalanAy > 0 && S.gun - c.sonAy >= 30) {
      c.sonAy = S.gun; c.kalanAy--;
      const yap = () => seriAyUret(c);
      if (c.sube && c.sube !== 'ana' && S.subeler && subeBul(c.sube)) subeIcinde(c.sube, yap); else yap();
    }
  }
  S.sozlesmeler = (S.sozlesmeler || []).filter(c => c.kalanAy > 0 || S.siparisler.aktif.some(o => o.sozId === c.id) || (S.subeler && S.subeler.liste.some(b => b.id !== 'ana' && subeVeri(b).siparisler.aktif.some(o => o.sozId === c.id))));
}
// Seri işleri öncelikle robot hücreli makineye ata; seri bekliyorsa robot dışı işler robotu kapmasın
function seriMakineSirala(musait, o) {
  if (!musait.some(robotMu)) return;
  if (o.seri) musait.sort((a, b) => (robotUygun(b) ? 1 : 0) - (robotUygun(a) ? 1 : 0));
  else musait.sort((a, b) => (robotMu(a) ? 1 : 0) - (robotMu(b) ? 1 : 0));   // seri olmayan iş robotlu makinede operatör ister: son tercih
}
// Fikstürü olmayan seri işler için sorumlu/müdür fikstürü başlatır
function seriOnHazirlik() {
  for (const o of S.siparisler.aktif) if (o.seri && !o.makineId && fiksturDurum(o) === 'yok' && S.para >= fiksturUcret(o) * 1.5) fiksturBaslat(o, true);   // fikstür beklerken makineler başka işlerle çalışır
}
// Sorumlu seri teklifleri yalnızca robot hücresi varsa ve sözleşme değilse kendi alır
const seriOtoKabul = t => !t.seri || (!t.sozlesme && robotlar().length > 0);
// Fabrika müdürü: büyük seri iş gelir ama robot hücresi yoksa öneri
function seriFmYonet() {
  const fmu = fabrikaMuduru();
  S.seriOneriGunler = S.seriOneriGunler || {};
  const tid = typeof SUBE_CUR !== 'undefined' && subedeMi() ? SUBE_CUR : 'ana';
  if (!fmu || S.gun < (S.seriOneriGunler[tid] || 0)) return;
  const I = robotIhtiyac(), say = robotSayisiTum(), lim = robotLimit();
  const kim = kararVerici('gunduz'), ad = kim ? kim.unvan + ' ' + kim.ad : 'Müdür';
  if (I.gerek > say && say < lim) {                                      // seri iş hacmi mevcut robottan fazla: yalnız gereken kadar
    const eksik = Math.min(I.gerek, lim) - say;
    if (eksik <= 0 || !robotAdayMakine()) return;
    S.seriOneriGunler[tid] = S.gun + 15;
    const metin = ad + ' öneriyor: aktif ve beklenen seri işler 7/24 çalışırsa ' + I.gerek + ' robotlu makine ister; ' + say + ' var, ' + eksik + ' robot daha yeter (fazlası boşta kalır). ' + (argeVar('robot') ? 'Mağaza > Robot hücresi (' + tl(ROBOT_HUCRE_UCRET) + ').' : 'Önce AR-GE\'de Robot kol yükleme araştırması gerekli.');
    bildir(metin, 'uyari', { sev: 1, popup: false, onemli: true, git: { sekme: 'magaza' } });
    if (kim) kararLog(kim, ad + ': seri iş hacmine göre ' + eksik + ' robot daha öneriyor.', 'bilgi');
  } else if (say > 0 && I.gerek > 0 && say > I.gerek) {                  // gereğinden fazla robot var
    S.seriOneriGunler[tid] = S.gun + 30;
    bildir(ad + ': Seri işler için ' + I.gerek + ' robot yeterli, ' + (I.gerek + 1) + '. robot boşta kalır. Yeni robot önermiyorum.', 'bilgi', { sev: 0, popup: false });
  }
}


// ---------------------------------------------------------------------
// Arayüz parçaları
// ---------------------------------------------------------------------
// Teklif kartı ve kabul onayı: fikstür ücreti ve süresi önceden görünür
function seriFiksturBilgi(o) {
  const ucret = fiksturUcret(o);
  return { durum: fiksturDurum(o), ucret, sure: fiksturSure(), kalipci: fiksturKalipci(), yeter: S.para >= ucret * 1.5 };
}
function seriFiksturEtiket(o) {
  if (!o.seri) return '';
  const d = fiksturDurum(o);
  if (d === 'hazir') return '<span class="et iyi">Fikstür hazır</span>';
  if (d === 'yapiliyor') return '<span class="et">Fikstür yapılıyor</span>';
  const b = seriFiksturBilgi(o);
  return '<span class="et uyari">Fikstür: ' + tl(b.ucret) + ', ' + b.sure + ' gün</span>';
}
function seriEtiket(o) {
  if (!o.seri) return '';
  const s = o.seri;
  return '<span class="et sari">SERİ İŞ</span>' + (o.sozlesme ? '<span class="et iyi">YILLIK SÖZLEŞME · ' + SERI_SOZLESME_AY + ' ay</span>' : '') +
    '<span class="et">Her ' + (s.aralik === 7 ? 'hafta ' : 'ay ') + s.parti + ' adet · ' + s.n + ' parti</span><span class="et">Parça ₺' + (o.fiyat / o.adet).toFixed(1).replace('.', ',') + '</span>' + (SERI_KATEGORI_AD[o.kategori] ? '<span class="et">' + SERI_KATEGORI_AD[o.kategori] + '</span>' : '');
}
function seriAktifBlok(o) {
  if (!o.seri) return '';
  const s = o.seri, st = o.iyi - s.teslim, d = fiksturDurum(o), f = fiksturKayit(o);
  let h = '<div class="alt">Parti ' + Math.min(s.n, s.k + 1) + '/' + s.n + ' · teslime ' + Math.max(0, s.sonraki - S.gun) + ' gün · stokta ' + st + '/' + Math.min(s.parti, o.adet - s.teslim) + (s.iade ? ' · ' + s.iade + ' iade' : '') + seriKorumaYazi() + '</div>';
  if (d === 'hazir') h += '<div class="etiketler"><span class="et iyi">Fikstür hazır · bağlama %' + Math.round((1 - FIKSTUR_HIZ) * 100) + ' hızlı</span></div>';
  else if (d === 'yapiliyor') h += '<div class="alt">Fikstür yapılıyor: ' + Math.max(0, f.bitis - S.gun) + ' gün kaldı.</div>';
  else h += '<div class="butonlar"><button class="btn kucuk birincil" style="flex:1" data-act="fiksturyap" data-id="' + o.id + '">Fikstür yap · ' + tl(fiksturUcret(o)) + ' · ' + fiksturSure() + ' gün</button></div><div class="alt">Seri işe fikstür olmadan program yüklenmez.</div>';
  return h;
}
function robotSheetBlok(m) {
  if (!m.robot) return m.sensor ? '<div class="alt">Takım kırılma sensörü takılı.</div>' : '';
  const R = m.robot, kap = ROBOT_PALET[R.palet], hazir = robotMu(m);
  const yuzde = Math.round(Math.max(0, R.kalan) / kap * 100);
  return '<div class="kart" style="margin:8px 0 0"><div class="kart-ust"><h3 style="font-size:14px">Robot hücresi</h3><span class="et ' + (hazir ? 'iyi' : 'sari') + '">' + (hazir ? (m.robotGozetimsiz && geceSaatiMi() ? 'Işıksız çalışıyor' : 'Hazır') : 'Kuruluyor ' + Math.max(0, R.kurGun - S.gun) + ' gün') + '</span></div>' +
    '<div class="satir"><span>Palet (' + ROBOT_PALET_AD[R.palet] + ')</span><b>' + Math.max(0, R.kalan) + '/' + kap + '</b></div><div class="cubuk ' + (yuzde < 15 ? 'uyari' : 'iyi') + '"><i style="width:' + yuzde + '%"></i></div>' +
    '<div class="alt">' + (hazir ? (robotKapsamli(m, 'gunduz') ? 'Teknisyen kapsamında.' : 'Teknisyen kapsamı dışında: arıza ve hata artar, paleti stajyer ya da sen doldurursun.') : '') + (m.sensor ? ' Takım sensörü takılı.' : '') + '</div>' +
    robotSheetNeden(m) + atamaRobotSheet(m) + robotIstatKart(m) +
    '<div class="butonlar"><button class="btn kucuk" style="flex:1" data-act="robotdoldur" data-id="' + m.id + '">Paleti doldur</button>' + robotSokButon(m) + '</div></div>';
}
function robotMagazaKarti() {
  const ar = argeVar('robot'), tek = S.personel.filter(p => p.gorev === ROBOT_GOREV).length, rg = robotTeknGerek();
  let h = '<div class="alt-baslik">Robot hücresi</div>' + robotIhtiyacKarti() + '<div class="kart"><div class="kart-ust"><div><h3>Robot hücresi</h3><div class="alt">Robot kol + parça besleme paleti + güvenlik çiti. Sadece seri işte operatörsüz çalışır; az adetli, kalıp ve 5 eksen işlerde operatör gerekir. Her 3 robotlu makineye 1 ayar operatörü. Köprülü tezgâha kurulamaz.</div></div><div class="fiyat" style="font-size:15px">' + tl(ROBOT_HUCRE_UCRET) + '</div></div>' +
    '<div class="etiketler"><span class="et ' + (ar ? 'iyi' : 'uyari') + '">' + (ar ? '✓' : '✗') + ' AR-GE: Robot kol</span><span class="et">Palet ' + ROBOT_PALET[0] + ' parça</span><span class="et sari">' + ROBOT_KW + ' kW</span><span class="et">Teknisyen: ' + tek + ' / ' + (rg.gunduz + rg.gece) + ' gerekli</span>' + (argeVar('isikkapali') ? '<span class="et iyi">Işıksız üretim açık</span>' : '<span class="et">AR-GE: Işıksız üretim yok</span>') + '</div>' +
    '<div class="alt">Her ' + ROBOT_TEKNISYEN_ORAN + ' hücreye 1 ' + ROBOT_GOREV + ' (aday havuzundan alınır, vardiyası olur). Kapsam dışı hücre daha çok arıza yapar. Palet bitince teknisyen ya da stajyer doldurur; büyük palet ve otomatik besleme ile daha uzun çalışır.' + (argeVar('isikkapali') ? ' Işıksız üretimde gece kimse olmadan çalışır; uç kırılırsa sensör yoksa sabaha kadar hurda çıkar.' : '') + '</div><div class="liste-sabit">';
  for (const m of S.makineler) {
    if (!m.robot && robotKurEngeli(m)) { h += '<div class="satir"><span>' + kisaAd(m) + '</span><span class="alt">' + (robotKopruMu(m) ? 'Köprülü tezgâh' : '5 eksen tezgâh') + ': robot kurulamaz</span></div>'; }
    else if (!m.robot) {
      h += '<div class="satir" style="flex-wrap:wrap"><span>' + kisaAd(m) + (makineDef(m).eksen ? ' · ' + makineDef(m).eksen + ' eksen' : '') + '</span><span style="display:flex;gap:6px;flex-wrap:wrap">' +
        '<button class="btn kucuk ' + (ar && robotSayisiTum() < robotLimit() ? 'birincil' : 'pasif') + '" data-act="robotkur" data-id="' + m.id + '">Robot ekle</button>' +
        (m.sensor ? '<span class="et iyi">Sensör ✓</span>' : '<button class="btn kucuk" data-act="sensoral" data-id="' + m.id + '">Sensör ' + tlKisa(SENSOR_UCRET) + '</button>') + '</span></div>';
    } else {
      const R = m.robot, sonraki = R.palet < ROBOT_PALET.length - 1 ? R.palet + 1 : -1;
      h += '<div class="satir" style="flex-wrap:wrap"><span>' + kisaAd(m) + ' · robot · ' + Math.max(0, R.kalan) + '/' + ROBOT_PALET[R.palet] + '</span><span style="display:flex;gap:6px;flex-wrap:wrap">' +
        (sonraki >= 0 ? '<button class="btn kucuk" data-act="robotpalet" data-id="' + m.id + '">' + ROBOT_PALET_AD[sonraki] + ' ' + tlKisa(ROBOT_PALET_UCRET[sonraki]) + '</button>' : '<span class="et iyi">Otomatik besleme ✓</span>') +
        (R.kardes ? '<span class="et iyi">Kardeş takım ✓</span>' : '<button class="btn kucuk" data-act="kardesal" data-id="' + m.id + '">Kardeş takım ' + tlKisa(KARDES_UCRET) + '</button>') +
        (m.sensor ? '<span class="et iyi">Sensör ✓</span>' : '<button class="btn kucuk" data-act="sensoral" data-id="' + m.id + '">Sensör ' + tlKisa(SENSOR_UCRET) + '</button>') + robotSokButon(m) + '</span></div>' + robotAyKarti(m);
    }
  }
  return h + (S.makineler.length ? '' : '<div class="alt">Makine yok.</div>') + '</div></div>';
}

// Seri teklifler normal teklif sayısına ve kırpmaya girmez: ayrı yönetilir
const _teklifleriYenileSeri = teklifleriYenile;
teklifleriYenile = function (ilk) {
  const seriler = S.siparisler.teklif.filter(o => o.seri && (ilk || o.geldi + AYAR.teklifOmru >= S.gun));
  S.siparisler.teklif = S.siparisler.teklif.filter(o => !o.seri);
  _teklifleriYenileSeri(ilk);
  S.siparisler.teklif.push(...seriler);
  if (!ilk) seriTeklifEkle2();
};

// Teklif kabul edilirse reddedilir mi? Yan etkisiz önceden kontrol (genel müdür öneri kartı bunu gösterir). Şube bağlamında çağrılır.
// { engel: kesin reddedilecek sebepler, risk: reddedilebilecek sebepler }
function seriKabulOn(t) {
  const R = { engel: [], risk: [] };
  if (!t) { R.engel.push('Teklif artık yok (süresi doldu ya da kabul edildi)'); return R; }
  if (sertifikaKilitli(t)) R.engel.push('Belge eksik: bu iş sertifika ister (Ofis > Kalite ve belgeler)');
  const n = S.siparisler.aktif.filter(x => !x.projeId && !x.paket).length;
  if (n >= aktifLimit()) R.engel.push('Aktif iş sınırı dolu (' + n + '/' + aktifLimit() + ')');
  const K = S.kalite, id = musteriBelgesi(t.kategori);
  if (K && id && t.fiyat >= KALITE_MUSTERI_ESIK && !K.musteri[t.musteri]) {
    if (K.musteriRed[t.musteri] && S.gun < K.musteriRed[t.musteri]) R.engel.push(t.musteri + ' önceki denetimde kaldığın için ' + (K.musteriRed[t.musteri] - S.gun) + ' gün çalışmaz');
    else {
      const ad = BELGELER[id].kisa || BELGELER[id].ad, skor = kaliteHazirlik(id).puan + (belgeGecerli(id) ? 15 : 0) + kaliteDenetimEk();
      if (skor + 5 < KALITE_MUSTERI_GECER) R.engel.push('Müşteri denetimi (' + ad + ' hazırlığı %' + Math.round(skor) + ', gereken ' + KALITE_MUSTERI_GECER + ') büyük ihtimalle geçilemez; kalırsan teklif iptal olur, müşteri 30 gün çalışmaz');
      else if (skor - 5 < KALITE_MUSTERI_GECER) R.risk.push('Müşteri denetimi sınırda (' + ad + ' hazırlığı %' + Math.round(skor) + ', gereken ' + KALITE_MUSTERI_GECER + '); kalırsan teklif iptal olur');
    }
  }
  return R;
}
