/* =====================================================================
   ROBOT HÜCRESİ KADROSU
   - Robot sadece SERİ işte operatörsüz çalışır; tek/az adetli iş, kalıp işi ve 5 eksen/3+2 işinde robot devre dışıdır, operatör gerekir.
   - Seri işte bile ayar operatörü gerekir: her vardiyada her 3 robotlu makineye 1 (bağlama, sıfır noktası, ilk parça, palet değişimi).
   - Köprülü tezgâhlara (Ponte) robot hücresi kurulamaz.
   - Robotun durma sebebi (ayar operatörü yok, palet boş, gece kapalı, gece teknisyeni yok...) kartlarda yazar.
   - Gündüz bitmeden paletler tam doldurulur; gece yetmeyecekse akşam uyarı gelir.
   - Toplam personel sınırı (otomatik) tüm rolleri içerir.
   ===================================================================== */

const robotKopruMu = m => !!(m && makineDef(m).kopru);
const robotKurEngeli = m => robotKopruMu(m) ? 'Köprülü tezgâhlara robot hücresi kurulamaz: büyük kalıp blokları elle bağlanır.' : (m && makineDef(m).uzman) ? '5 eksen tezgâhlara robot hücresi kurulamaz: yalnız 3 eksen ve 3+2 seri işe uygun tezgâhlara kurulur.' : null;
// Robot bu makinede seri işe uygun mu (ya da iş yoksa robot modunda sayılır)
const robotUygun = m => !!(m && robotMu(m) && !makineDef(m).uzman && !robotKopruMu(m));
function robotModu(m) {
  if (!robotUygun(m)) return false;
  const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  return !o || (!!o.seri && o.kategori !== 'kalip');
}
// ---- Palet: gündüz bitmeden tam doldur, gece yetmeyecekse uyar ----
function robotPaletGunSonu() {
  const robs = ayarModuMakineler();
  if (!robs.length) return;
  const geceCalisir = S.mesai.gece || argeVar('isikkapali');
  let doldu = 0; const yetmez = [];
  for (const m of robs) {
    const R = m.robot, cap = ROBOT_PALET[R.palet];
    const dolduran = robotKapsamli(m, 'gunduz') || S.stajyerler.some(st => stajIsbasi(st));
    if (R.kalan < cap && dolduran) { R.kalan = cap; doldu++; }
    if (!geceCalisir) continue;
    const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
    if (!o || !o.programli) continue;
    if (R.palet === ROBOT_PALET.length - 1) continue;                       // otomatik besleme: 24 saat yeter
    const parcaSaat = makineDef(m).hiz * m.carp.hiz / o.cycle, gerek = Math.ceil(parcaSaat * (argeVar('isikkapali') ? robotGozetimsizSaat() : GECE_BITIS - GECE_BASLANGIC));   // gözetimsiz pencere: ışıksızda mesai bitişinden insan vardiyasının döneceği sabaha kadar (Cumartesi 13:00'te Pazartesi 08:00'e kadar)
    if (R.kalan < gerek) yetmez.push(kisaAd(m) + ' (' + Math.max(0, R.kalan) + '/' + gerek + ')');
  }
  robotHaftaSonuKontrol();
  if (doldu) bildir('Mesai bitmeden ' + doldu + ' robot hücresinin paleti tam dolduruldu.', 'bilgi', { sev: 0 });
  if (yetmez.length) robotPaletOneri(yetmez);
  if (yetmez.length) bildir('Palet gece için yetmeyecek: ' + yetmez.slice(0, 4).join(', ') + (yetmez.length > 4 ? ' +' + (yetmez.length - 4) : '') + ' (kalan/gereken parça). Robotlar gece paletin bittiği saatte durur; büyük palet ya da otomatik besleme düşün.', 'uyari', { sev: 1, popup: false });
}

// Günlük: Ponte gibi köprülü tezgâhtaki eski robot hücreleri sökülür ve ücreti iade edilir
function robotKadroGunluk() {
  for (const m of S.makineler) {
    if (!m.robot || !(robotKopruMu(m) || makineDef(m).uzman)) continue;
    let iade = ROBOT_HUCRE_UCRET; for (let k = 1; k <= (m.robot.palet || 0); k++) iade += ROBOT_PALET_UCRET[k] || 0;
    m.robot = null; m.rbKapsam = false; m.robotGozetimsiz = false;
    paraEkle(iade);
    bildir(m.ad + ': ' + (robotKopruMu(m) ? 'köprülü' : '5 eksen') + ' tezgâhta robot hücresi çalışmaz, söküldü. Ücret iade edildi: ' + tl(iade) + '.', 'bilgi');
  }
  if (S.makineler.some(m => m.robot)) ayarYenile();
  nobetGunluk();
  robotAzUyari();
}

// ---- Toplam kadro (tüm roller) ----
const kaliteKadroSay = () => S.kalite && S.kalite.kadro ? Object.keys(S.kalite.kadro).filter(k => S.kalite.kadro[k]).length : 0;
const ofisKadroSay = () => { if (!ofisKurulu()) return 0; let n = 0; for (const id in S.ofis.dep) { const d = S.ofis.dep[id]; n += (d.uzman ? 1 : 0) + (d.ekip ? d.ekip.length : 0); } return n; };
const kadroToplamMevcut = () => S.personel.length + (S.camcilar || []).length + kaliteKadroSay() + ofisKadroSay();
function kadroToplamGerek() {
  const kg = kadroGerek(), rt = robotTeknGerek(), cg = camGerek();
  const diger = S.personel.filter(p => p.gorev !== 'Operatör' && p.gorev !== UZMAN_GOREV && p.gorev !== ROBOT_GOREV && p.gorev !== 'Kalıpçı').length;   // montajcı, servis...
  return kg.toplam + rt.gunduz + rt.gece + cg.gunduz + cg.gece + kalipciGerek() + diger + kaliteKadroSay() + ofisKadroSay();
}

function robotSheetNeden(m) {
  if (!robotMu(m)) return '';
  if (!robotModu(m)) return '<div class="alt">Şu anki iş seri değil (az adetli, kalıp ya da 5 eksen): robot devre dışı, operatör gerekir.</div>';
  const g = geceSaatiMi(), nd = robotNeden(m, g), nd2 = g ? null : robotNeden(m, true);
  const yv = g ? 'gece' : 'gunduz', yavas = !nd && robotAyarDurum(m, yv).yavas;
  return (yavas ? '<div class="alt">Ayar operatörü eksik: geçici geniş kapsamda, robot biraz yavaş.</div>' : '') + (nd ? '<div class="alt kotu"><b>Durma sebebi:</b> ' + nd + '</div>' : '<div class="alt iyi">Çalışabilir durumda.</div>') +
    (nd2 && !nd ? '<div class="alt">Gece için: ' + nd2 + '</div>' : '') +
    '<div class="alt">Ayar operatörü: her vardiyada her ' + ROBOT_AYAR_ORAN + ' robotlu makineye 1 (bağlama, sıfır noktası, ilk parça, palet).</div>';
}
function ayarSatiri() {
  const A = ayarGerek();
  if (!A.n) return '';
  const ad = v => ayarKisiler(v).map(p => p.ad.split(' ')[0]).join(', ') || 'yok';
  return '<div class="alt">Ayar operatörleri (' + A.n + ' robotlu makine): gündüz ' + ad('gunduz') + ' (' + ayarKisiler('gunduz').length + '/' + A.gunduz + ')' + (S.mesai.gece ? ' · gece ' + ad('gece') + ' (' + ayarKisiler('gece').length + '/' + A.gece + ')' : '') + '</div>';
}

// Palet geceye yetmiyorsa müdür/sorumlu büyük palet ya da otomatik besleme önerir (karar patronda)
function robotPaletOneri(yetmez) {
  const K0 = S.kadro; K0.bekle = K0.bekle || {};
  if (S.gun < (K0.bekle.palet || 0)) return;
  const kim = kararVerici('gunduz'); if (!kim) return;
  let top = 0, n = 0;
  for (const m of ayarModuMakineler()) { const R = m.robot; if (R.palet < ROBOT_PALET.length - 1) { top += ROBOT_PALET_UCRET[R.palet + 1] - ROBOT_PALET_UCRET[R.palet]; n++; } }
  if (!n) return;
  K0.bekle.palet = S.gun + 7;
  kararLog(kim, kim.unvan + ' ' + kim.ad + ' öneriyor: ' + yetmez.length + ' robot hücresinin paleti geceye yetmiyor. Bir üst palet (büyük palet / otomatik besleme) kuralım: ' + n + ' hücre için yaklaşık ' + tl(top) + '. Karar sende (Mağaza > Robot hücresi).', 'bilgi');
}
function ayarKartBlok() {
  const A = ayarGerek();
  if (!A.n) return '';
  const eks = (A.gunduz - ayarKisiler('gunduz').length) + (A.gece - ayarKisiler('gece').length);
  if (eks <= 0) return '';
  const kim = atamaYapan('gunduz') || atamaYapan('gece');
  return '<div class="alt-baslik" style="margin:4px 0 0">Ayar operatörü eksik: ' + eks + '</div><div class="alt">' + (kim && atamaOtoAcik() ? kim.ad + ' önce fazla operatörlerden atar, yetmezse işe alım önerilir/yapılır.' : 'Fazla operatörlerden ata; yetmezse işe al.') + '</div>' +
    '<div class="butonlar"><button class="btn" data-act="ayaratama">Fazla operatörlerden ayar operatörü ata</button></div>';
}

/* =====================================================================
   ROBOT 7/24: ışıksız üretim, otomatik besleme, kardeş takım magazini, nöbetçi teknisyen, çalışma kaydı
   - Işıksız üretim (AR-GE) varsa robot, seri işte gün boyu 24 saat çalışır (akşam/gece/sabah gözetimsiz; mesai saatlerinde ayar operatörü ister).
     Yoksa yalnızca o saatte vardiyada robot teknisyeni + ayar operatörü varsa çalışır.
   - Hafta sonu (v74): Pazar insan vardiyası yok, Cumartesi 08-13; robotlar ışıksız üretimle hafta sonu da çalışır (bkz. dosya sonu).
   - Gözetimsiz saatlerde duruş sebepleri: palet bitti, uç bitti (kardeş takım yok), sıkışma/arıza (nöbetçi yoksa gözetimli saate kadar).
   ===================================================================== */
const KARDES_UCRET = 38000;               // robot başına kardeş takım (yedek uç) magazini
const ROBOT_UC_ESIK = 8;                  // uç ömrü (%) bu değere inince değişmeli: gözetimsizde kardeş takım şart
const ROBOT_SIKISMA_OLASILIK = 0.004;     // çalışan robot hücresinde saatlik sıkışma ihtimali (teknisyen kapsamındaysa x0.7, değilse x1.5)
const NOBET_UCRET = 900;                  // nöbetçi robot teknisyenine günlük nöbet ücreti
const NOBET_SURE = [1, 2];                // nöbetçi müdahale süresi (saat)
const ROBOT_IST_ETIKET = { c: 'Çalıştı', v: 'Vardiya/gözetim yok (gece kapalı, ışıksız üretim yok)', a: 'Ayar operatörü yok', t: 'Teknisyen kapsamı yok', p: 'Palet boş', u: 'Uç bitti (kardeş takım yok / stok yok)', s: 'Sıkışma (nöbetçi bekleniyor)', z: 'Arıza / bakım', i: 'İş yok / seri değil / program', d: 'Diğer' };

const robotUcTur = m => (S.stok[m.ucTur] > 0 ? m.ucTur : Object.keys(UCLAR).find(t => S.stok[t] > 0)) || null;
// Kardeş takım magazini: uç ömrü bitince makine yedek uca kendisi geçer (stoktan düşülür)
function kardesAl(mid) {
  const m = makineBul(mid);
  if (!m || !m.robot || m.robot.kardes) return;
  if (S.para < KARDES_UCRET) { toast('Kardeş takım magazini ' + tl(KARDES_UCRET), 'uyari'); return; }
  paraEkle(-KARDES_UCRET); m.robot.kardes = true;
  bildir(kisaAd(m) + ': kardeş takım magazini takıldı. Uç ömrü bitince robot yedek uca kendisi geçer (uç stoktan düşer).', 'iyi', { sev: 0 });
  kaydet();
}
// Gözetimsiz saatte müdahale gereken sorun (nöbetçi bakar): sıkışma, bitmiş uç, küçük arıza
function robotNobetSorunu(m) {
  if (m.robot.sikisma) return 'sikisma';
  if (m.arizaTur === 'uc') return 'uc';
  if (m.arizaTur === 'ariza' && m.arizaDetay && !m.arizaDetay.buyuk && !m.servisBitis) return 'ariza';
  if (m.siparisId && m.ucOmru <= ROBOT_UC_ESIK && !m.robot.kardes) return 'uc';
  return null;
}
function robotNobetSaat() {
  const n = nobetci(); if (!n) return;
  const hs = hsNow(), N = nobetKayit();
  let say = 0;
  for (const m of S.makineler) {
    if (!robotMu(m) || !robotModu(m) || !m.siparisId) continue;
    const s = robotNobetSorunu(m);
    if (!s) { m.nobetGel = 0; continue; }
    if (!robotCalisma(m, vardiyaDisiMi()).gozetimsiz) continue;           // gözetimli saatte normal mekanizma (ayar operatörü/teknisyen/sorumlu)
    if (!m.nobetGel) { m.nobetGel = hs + NOBET_SURE[0] + Math.floor(Math.random() * (NOBET_SURE[1] - NOBET_SURE[0] + 1)); continue; }
    if (hs < m.nobetGel || say >= 2) continue;
    if (s === 'sikisma') { m.robot.sikisma = 0; }
    else if (s === 'uc') { const tur = robotUcTur(m); if (!tur) continue; S.stok[tur]--; ucTuket(tur); ucSayac('rob'); m.ucOmru = 100; m.ucTur = tur; if (m.arizaTur === 'uc') m.arizaTur = null; }
    else if (s === 'ariza') { const u = arizaUcret(m); paraEkle(-u); m.arizaTur = null; m.arizaDetay = null; N.masraf += u; }
    m.durSaat = 1; m.durSebep = 'Nöbetçi müdahale etti'; m.nobetGel = 0; say++; N.mudahale++;
    N.son = n.ad.split(' ')[0] + ' ' + kisaAd(m) + ' (' + ({ sikisma: 'sıkışma', uc: 'uç değişimi', ariza: 'küçük arıza' })[s] + '), g' + S.gun + ' s' + (S.saat % 24);
  }
}
// Gözetimsiz saatte rastgele sıkışma (robotHazirla'dan)
function robotSikismaDene(m) {
  const R = m.robot;
  if (R.sikisma || !sansli(ROBOT_SIKISMA_OLASILIK * (m.rbKapsam ? 0.7 : 1.5))) return false;
  R.sikisma = hsNow();
  return true;
}
// Son 7 gün çalışma kaydı: her robot için günlük 24 saatlik dizi (c çalıştı, diğerleri durma sebebi kodu); simüle edilmeyen saat 'v' sayılır
function robotDurmaKodu(m) {
  if (m.rbStop && m.rbStop.hs === hsNow()) return m.rbStop.k;
  if (m.arizaTur || (m.durSaat > 0 && !/Palet|Uç|Nöbetçi|Robot sıkışması/.test(m.durSebep || ''))) return 'z';
  const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  if (!o || o.bitti || !o.programli || !robotModu(m)) return 'i';
  const k = robotNedenK(m, vardiyaDisiMi());
  if (!k) { if (m.durSaat > 0) return /Palet/.test(m.durSebep || '') ? 'p' : /Uç/.test(m.durSebep || '') ? 'u' : 'z'; const G = m.rbIst && m.rbIst.gunler[m.rbIst.gunler.length - 1], onc = G && G.h[(S.saat + 23) % 24]; return (onc === 'p' || onc === 'z' || onc === 's' || onc === 'u') ? onc : 'd'; }   // servis duruşunun ikinci saati önceki sebeple sayılır
  return ({ ayar: 'a', geceayar: 'a', palet: 'p', ucbitti: 'u', ucstok: 'u', sikisma: 's', nobetbekle: 's', haftasonu: 'v', gecekapali: 'v', gecesor: 'v', gecevard: 'v', geceteknyok: 't', gecekapsam: 't' })[k] || 'd';
}
function robotIstatSaat() {
  const saat = S.saat % 24;
  for (const m of S.makineler) {
    if (!robotMu(m)) continue;
    if (!m.rbIst) m.rbIst = { gunler: [] };
    let G = m.rbIst.gunler[m.rbIst.gunler.length - 1];
    if (!G || G.g !== S.gun) { G = { g: S.gun, h: new Array(24).fill('') }; m.rbIst.gunler.push(G); if (m.rbIst.gunler.length > 8) m.rbIst.gunler.shift(); }
    const simsiz = S.saat >= mesaiBitisSaati() && S.saat < GECE_BASLANGIC && !isiksizGeceVar();      // ışıksız üretim yok: akşam saatleri simüle edilmez, robot çalışamaz
    G.h[saat] = m.rbCalisti === hsNow() ? 'c' : simsiz ? 'v' : robotDurmaKodu(m);
    robotAyIstat(m, m.rbCalisti === hsNow());
  }
}
// Son n tamamlanmış günün özeti: { n gün, saat, calisan, kodlar }
function robotIstOzet(m, n) {
  const L = m.rbIst ? m.rbIst.gunler.filter(G => G.g < S.gun).slice(-(n || 7)) : [];
  const kod = {}; let c = 0;
  for (const G of L) for (let h = 0; h < 24; h++) { const k = G.h[h] || 'v'; kod[k] = (kod[k] || 0) + 1; if (k === 'c') c++; }
  return { gun: L.length, saat: L.length * 24, calisan: c, oran: L.length ? c / (L.length * 24) : 0, kod };
}
function robotBolumOzet() {
  let top = 0, c = 0, g = 0;
  for (const m of S.makineler) { if (!robotMu(m)) continue; const o = robotIstOzet(m, 7); top += o.saat; c += o.calisan; g = Math.max(g, o.gun); }
  return { saat: top, calisan: c, oran: top ? c / top : 0, gun: g };
}
function robotIstatKart(m) {
  if (!robotMu(m)) return '';
  const o = robotIstOzet(m, 7), ik = argeVar('isikkapali');
  let h = robotAyKarti(m) + '<div class="alt"><b>Son ' + (o.gun >= 7 ? '7 gün' : (o.gun || 0) + ' gün') + ' çalışma oranı: ' + (o.gun ? '%' + Math.round(o.oran * 100) + ' (' + o.saat + ' saatin ' + o.calisan + "'i)" : 'henüz veri yok') + '</b></div>';
  if (o.gun) {
    const dok = Object.keys(o.kod).filter(k => k !== 'c').sort((a, b) => o.kod[b] - o.kod[a]).map(k => ROBOT_IST_ETIKET[k] + ': ' + o.kod[k] + ' sa');
    if (dok.length) h += '<div class="alt">Durma sebepleri: ' + dok.join(' · ') + '</div>';
  }
  if (!ik) h += '<div class="alt kotu">7/24 için Işıksız üretim araştırması gerekli (AR-GE > Otomasyon). Şimdilik yalnız teknisyen ve ayar operatörü olan saatlerde çalışır.</div>';
  const R = m.robot;
  h += '<div class="alt">Palet: ' + ROBOT_PALET_AD[R.palet] + (R.palet === ROBOT_PALET.length - 1 ? ' (24 saat besler)' : '') + ' · Kardeş takım: ' + (R.kardes ? 'var' + (R.kardesSay ? ' (' + R.kardesSay + ' geçiş)' : '') : 'yok') + ' · Nöbetçi: ' + (nobetci() ? nobetci().ad.split(' ')[0] : 'yok') + '</div>';
  if (!R.kardes) h += '<div class="butonlar"><button class="btn kucuk" style="flex:1" data-act="kardesal" data-id="' + m.id + '">Kardeş takım ' + tlKisa(KARDES_UCRET) + '</button></div>';
  return h;
}
const ROBOT7_EYLEM = {
  kardesal: d => kardesAl(+d.id),
  nobetata: d => { nobetAta(+d.id); kaydet(); },
  nobetkaldir: () => { nobetKaldir(); kaydet(); },
};
// Atölye ekranı: robotlu bölümün son 7 gün 7/24 kullanım oranı
function robotAtolyeSatiri() {
  if (!S.makineler.some(m => robotMu(m))) return '';
  const o = robotBolumOzet(), ik = argeVar('isikkapali');
  return '<div class="obje span6 altyapi-satir"><b>Robotlu bölüm 7/24</b><span>' + (o.gun ? 'Son ' + (o.gun >= 7 ? '7 gün' : o.gun + ' gün') + ': %' + Math.round(o.oran * 100) + ' (' + o.saat + ' robot-saatin ' + o.calisan + "'i)" : 'henüz veri yok') + (ik ? '' : ' · ışıksız üretim yok') + '</span></div>';
}

/* =====================================================================
   ROBOT SAYISI İHTİYACA GÖRE (v73)
   - Tesis başına robotlu makine sınırı (varsayılan makinelerin %25'i), Mağaza/Ayarlar'dan değişir
   - Robot yalnız 3 eksen / 3+2 seri işe uygun makinelere kurulur (5 eksen ve köprülüye kurulamaz)
   - Müdür ve genel müdür robot önerisini seri iş hacmine göre yapar
   - Son 30 gün seri işte çalışma oranı; %30 altı sökme önerisi; "Robotu sök" (bedelin %50'si iade)
   ===================================================================== */
const ROBOT_ORAN_VARSAYILAN = 25, ROBOT_AZ_ESIK = 0.30, ROBOT_AZ_MIN_GUN = 14, ROBOT_SOK_IADE = 0.5;
const ROBOT_SINIR_VARSAYILAN = 2;                 // v83: tesis başına sabit robotlu makine sınırı (yüzde yok)
const robotLimit = () => Math.max(1, Math.min(30, S.robotSabit || ROBOT_SINIR_VARSAYILAN));
const robotSayisiTum = () => S.makineler.filter(m => m.robot).length;           // kurulmakta olanlar dahil
function robotOranDegistir(d) {
  S.robotSabit = Math.max(1, Math.min(30, robotLimit() + d));
  kaydet();
}
// Sınırı aşan robotlar: en çok kullanılan 'lim' tanesi kalır, kalanlar (en az kullanılanlar) sökülür
function robotSinirFazlalar() {
  const lim = robotLimit(), L = S.makineler.filter(m => m.robot);
  if (L.length <= lim) return [];
  const puan = m => { const a = robotAyOzet(m); return a.calisan * 1000 + (robotMu(m) ? 100 : 0) + ((m.siparisId && aktifSiparis(m.siparisId) && aktifSiparis(m.siparisId).seri) ? 50 : 0) + (m.robot.palet || 0) * 5 + (m.robot.kardes ? 1 : 0); };
  return L.sort((a, b) => puan(b) - puan(a) || a.id - b.id).slice(lim);
}
function robotSokTamIade(m) {            // kural değişikliği bizden: hücre + palet + otomatik besleme + kardeş takım bedelinin tamamı
  let t = ROBOT_HUCRE_UCRET + (m.robot && m.robot.kardes ? KARDES_UCRET : 0);
  for (let k = 1; k <= (m.robot.palet || 0); k++) t += ROBOT_PALET_UCRET[k] || 0;
  return t;
}
function robotSinirinaIndir() {
  const L = robotSinirFazlalar();
  if (!L.length) { UI.sinirOnay = false; UI.modal = null; return; }
  let iade = 0;
  for (const m of L) {
    iade += robotSokTamIade(m);
    m.robot = null; m.rbKapsam = false; m.robotGozetimsiz = false; m.rbAy = null; m.rbIst = null;
  }
  paraEkle(iade);
  UI.sinirOnay = false; UI.modal = null;
  S.robotSinirSor = 0;
  bildir(L.length + ' robot sökülüp robotlu makine sayısı sınıra (' + robotLimit() + ') indirildi; bedelin tamamı iade edildi: ' + tl(iade) + '. Makineler operatörlü çalışır, atama operatör dağıtıyor.', 'bilgi');
  ayarYenile(true);
  try { vardiyaAtaTum(true); } catch (e) { /* atama kapalıysa sessiz */ }
  kaydet();
}
function robotSinirSatiri() {
  const L = robotSinirFazlalar();
  if (!L.length) return '';
  const iade = L.reduce((t, m) => t + robotSokTamIade(m), 0);
  if (UI.sinirOnay) return '<div class="satir"><span>' + L.length + ' robot sökülecek<small class="alt" style="display:block">En az kullanılanlar; bedelin tamamı iade: ' + tl(iade) + '</small></span><span style="display:flex;gap:6px"><button class="btn kucuk birincil" data-act="robotsinir">Evet, sök</button><button class="btn kucuk" data-act="robotsinirvazgec">Vazgeç</button></span></div>';
  return '<div class="satir"><span>Sınırı ' + L.length + ' robot aşıyor<small class="alt" style="display:block">Sökülürse iade: ' + tl(iade) + ' (tamamı)</small></span><button class="btn kucuk birincil" data-act="robotsinironay">Robotları sınıra indir</button></div>';
}
function robotLimitSatiri() {
  const o = robotLimit();
  return '<div class="satir"><span>Robotlu makine sınırı<small class="alt" style="display:block">Tesis başına en fazla ' + o + ' · şu an ' + robotSayisiTum() + '/' + o + '</small></span><span style="display:flex;gap:6px;align-items:center"><button class="btn kucuk" data-act="robotoran" data-d="-1" aria-label="Azalt">−</button><b>' + o + '</b><button class="btn kucuk" data-act="robotoran" data-d="1" aria-label="Artır">+</button></span></div>' + robotSinirSatiri();
}
// Açılışta: eski kayıtta sınırı aşan robot varsa toplu sökme önerilir (onay istenir)
function robotSinirModalGerek() { return !!S && !S.iflas && robotSinirFazlalar().length > 0 && S.gun >= (S.robotSinirSor || 0); }
function robotSinirModalIc() {
  const L = robotSinirFazlalar(), iade = L.reduce((t, m) => t + robotSokTamIade(m), 0);
  return '<div class="defter-ip"><b>Robot düzeni değişti</b>Tesis başına robotlu makine sınırı artık ' + robotLimit() + '. Sende ' + robotSayisiTum() + ' robot var. En çok kullanılan ' + robotLimit() + ' robot kalır, en az kullanılan ' + L.length + ' robot sökülür.</div>' +
    '<div class="satir"><span>Sökülecek</span><b>' + L.length + ' robot</b></div><div class="satir"><span>İade (bedelin tamamı)</span><b>' + tl(iade) + '</b></div>' +
    '<div class="alt">Kural değişikliği bizden kaynaklandığı için hücre, palet, otomatik besleme ve kardeş takım bedeli eksiksiz iade edilir. Makineler hemen operatörlü çalışır; ayar operatörü ve robot teknisyeni ihtiyacı azalır, fazlalar Personel ekranında görünür.</div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="robotsinir">Robotları sınıra indir</button><button class="btn" data-act="robotsinirsonra">Sonra</button></div>';
}
const robotKurulabilir = m => !!(m && !m.robot && !robotKurEngeli(m));
// Seri işlerin 7/24 robotla kaç makineye ihtiyaç duyduğu (aktif + beklenen teklif/sözleşme)
function robotIhtiyac() {
  const uygun = S.makineler.filter(m => !robotKurEngeli(m));
  const hiz = uygun.length ? uygun.reduce((t, m) => t + makineDef(m).hiz * (m.carp ? m.carp.hiz : 1), 0) / uygun.length : 1;
  const saatGun = argeVar('isikkapali') ? 24 : (S.mesai && S.mesai.gece ? 17 : Math.max(1, mesaiBitisSaati() - AYAR.mesaiBas));
  const verim = 0.8, kalem = []; let top = 0;
  const ekle = (ad, adet, gun, tur) => {
    const cy = adet.cycle, kalan = adet.kalan;
    if (kalan <= 0) return;
    const mak = kalan * cy / hiz / (Math.max(3, gun) * saatGun * verim);
    top += mak; kalem.push({ ad, mak, tur });
  };
  const sozGorulen = {};
  for (const o of S.siparisler.aktif) {
    if (!o.seri || o.bitti) continue;
    if (o.sozId) sozGorulen[o.sozId] = true;
    const kalan = o.adet - (o.iyi || 0), s = o.seri;
    // parti bazlı: kalan adet, kalan sürede
    ekle(o.parca, { cycle: o.cycle0 || o.cycle, kalan }, Math.max(3, (o.sonGun || S.gun + 3) - S.gun), 'aktif');
  }
  for (const t of S.siparisler.teklif) if (t.seri) ekle(t.parca, { cycle: t.cycle, kalan: t.adet }, t.sure || 30, 'teklif');
  for (const c of S.sozlesmeler || []) {
    if (c.kalanAy <= 0 || sozGorulen[c.id] || !c.tmp) continue;
    ekle(c.tmp.parca, { cycle: c.tmp.cycle || 0.06, kalan: c.tmp.adet || 0 }, 30, 'sozlesme');
  }
  return { makine: top, gerek: top > 0.05 ? Math.max(1, Math.ceil(top - 0.2)) : 0, kalem };
}
// Robot için en uygun boş makine: hızlı, robot kurulabilir, seri işe en yakın
function robotAdayMakine() {
  return S.makineler.filter(robotKurulabilir).sort((a, b) => makineDef(b).hiz - makineDef(a).hiz)[0] || null;
}
// ---- Son 30 gün seri işte çalışma ----
function robotAyIstat(m, c) {
  if (!m.rbAy) m.rbAy = [];
  let G = m.rbAy[m.rbAy.length - 1];
  if (!G || G.g !== S.gun) { G = { g: S.gun, c: 0 }; m.rbAy.push(G); if (m.rbAy.length > 31) m.rbAy.shift(); }
  if (c) G.c++;
}
function robotAyOzet(m) {
  const L = (m.rbAy || []).filter(G => G.g < S.gun).slice(-30);
  const c = L.reduce((t, G) => t + G.c, 0);
  return { gun: L.length, calisan: c, oran: L.length ? c / (L.length * 24) : 0, yeterli: L.length >= ROBOT_AZ_MIN_GUN };
}
const robotAzKullanim = m => { if (!robotMu(m)) return false; const a = robotAyOzet(m); return a.yeterli && a.oran < ROBOT_AZ_ESIK; };
function robotSokIade(m) {
  let t = ROBOT_HUCRE_UCRET + (m.robot && m.robot.kardes ? KARDES_UCRET : 0);
  for (let k = 1; k <= (m.robot.palet || 0); k++) t += ROBOT_PALET_UCRET[k] || 0;
  return Math.round(t * ROBOT_SOK_IADE);
}
function robotSok(mid) {
  const m = makineBul(mid);
  if (!m || !m.robot) return;
  const iade = robotSokIade(m);
  m.robot = null; m.rbKapsam = false; m.robotGozetimsiz = false; m.rbAy = null; m.rbIst = null;
  paraEkle(iade);
  UI.sokOnay = null;
  bildir(kisaAd(m) + ': robot hücresi söküldü, bedelin %50\'si iade edildi: ' + tl(iade) + '. Makine operatörlü çalışır.', 'bilgi');
  ayarYenile(); kaydet();
}
function robotAyKarti(m) {
  const a = robotAyOzet(m);
  let h = '<div class="alt"><b>Son 30 günde seri işte çalışma oranı: ' + (a.gun ? '%' + Math.round(a.oran * 100) + (a.gun < 30 ? ' (' + a.gun + ' gün)' : '') : 'henüz veri yok') + '</b></div>';
  if (robotAzKullanim(m)) h += '<div class="alt kotu">Bu robot az kullanılıyor, sökülebilir. Bedelin %50\'si (' + tl(robotSokIade(m)) + ') iade edilir.</div>';
  return h;
}
function robotSokButon(m) {
  if (UI.sokOnay === m.id) return '<button class="btn kucuk birincil" data-act="robotsok" data-id="' + m.id + '">Evet, sök · +' + tl(robotSokIade(m)) + '</button><button class="btn kucuk" data-act="robotsokiptal">Vazgeç</button>';
  return '<button class="btn kucuk' + (robotAzKullanim(m) ? ' birincil' : '') + '" data-act="robotsokonay" data-id="' + m.id + '">Robotu sök</button>';
}
// Günlük: az kullanılan robotlar için müdür uyarısı (30 günde bir)
function robotAzUyari() {
  const az = S.makineler.filter(robotAzKullanim);
  if (!az.length || S.gun < (S.robotAzGun || 0)) return;
  S.robotAzGun = S.gun + 30;
  bildir('Az kullanılan robot: ' + az.slice(0, 4).map(kisaAd).join(', ') + (az.length > 4 ? ' +' + (az.length - 4) : '') + ' son 30 günde seri işte %30\'dan az çalıştı; sökülebilir (Mağaza > Robot hücresi, bedelin %50\'si iade).', 'uyari', { sev: 1, popup: false, git: { sekme: 'magaza' } });
}
Object.assign(ROBOT7_EYLEM, {
  robotoran: d => robotOranDegistir(+d.d),
  robotsinironay: () => { UI.sinirOnay = true; },
  robotsinirvazgec: () => { UI.sinirOnay = false; },
  robotsinir: () => robotSinirinaIndir(),
  robotsinirsonra: () => { S.robotSinirSor = S.gun + 7; UI.modal = null; kaydet(); },
  robotsokonay: d => { UI.sokOnay = +d.id; },
  robotsokiptal: () => { UI.sokOnay = null; },
  robotsok: d => robotSok(+d.id),
});
// Mağaza: sınır ayarı + seri iş hacmine göre robot ihtiyacı
function robotIhtiyacKarti() {
  const I = robotIhtiyac(), say = robotSayisiTum();
  let t;
  if (!I.gerek) t = 'Aktif ya da beklenen seri iş yok: şu an ek robot gerekmiyor.' + (say ? ' Mevcut ' + say + ' robot seri iş gelene kadar boşta.' : '');
  else if (say < I.gerek) t = 'Seri işler için ' + I.gerek + ' robot gerekir; ' + say + ' var, ' + (I.gerek - say) + ' robot daha yeterli.';
  else t = 'Seri işler için ' + I.gerek + ' robot yeterli' + (say > I.gerek ? ', ' + (I.gerek + 1) + '. robot boşta kalır.' : '; sayı doğru.');
  return '<div class="kart">' + robotLimitSatiri() + '<div class="alt">' + t + ' <small>(' + I.makine.toFixed(1).replace('.', ',') + ' makine-eşdeğeri, 7/24 hesabıyla)</small></div></div>';
}

/* =====================================================================
   HAFTA SONU (v74)
   - Pazar insan vardiyası yok, Cumartesi 08:00-13:00; robotlar 7/24 kurallarıyla (ışıksız üretim, otomatik besleme, kardeş takım, nöbetçi) hafta sonu da çalışır
   - Cuma akşamı müdür palet / uç / nöbetçi durumunu kontrol edip uyarır
   ===================================================================== */
// Mesai bitişinden insan vardiyasının döneceği ana kadar gözetimsiz kalınan saat (Cumartesi: Pazartesi sabahına kadar 43 saat)
function robotGozetimsizSaat() {
  let h = AYAR.mesaiBas + 24 - mesaiBitisSaati();
  if (haftaGunu() === 5 && !hsAcikMi()) h += 24;
  return h;
}
function robotHaftaSonuKontrol() {
  if (haftaGunu() !== 4 || S.saat !== mesaiBitisSaati() || hsAcikMi()) return;
  const tid = typeof SUBE_CUR !== 'undefined' && subedeMi() ? SUBE_CUR : 'ana';
  S.cumaKontrol = S.cumaKontrol || {};
  if (S.cumaKontrol[tid] === S.gun) return;
  S.cumaKontrol[tid] = S.gun;
  const robs = ayarModuMakineler().filter(m => m.siparisId && aktifSiparis(m.siparisId) && aktifSiparis(m.siparisId).programli);
  if (!robs.length) return;
  const ik = argeVar('isikkapali'), pencere = 24 - CUMARTESI_BITIS + 24 + AYAR.mesaiBas;      // Cumartesi 13:00 - Pazartesi 08:00
  const sorun = [], palet = [], uc = [];
  for (const m of robs) {
    const o = aktifSiparis(m.siparisId), parcaSaat = makineDef(m).hiz * m.carp.hiz / o.cycle;
    if (m.robot.palet < ROBOT_PALET.length - 1 && ROBOT_PALET[m.robot.palet] < Math.ceil(parcaSaat * pencere)) palet.push(kisaAd(m));
    const tuk = 100 / MATERYALLER[o.malzeme].omurParca / UCLAR[m.ucTur].omur * (o.asinma || 1) * parcaSaat * pencere;
    if (!m.robot.kardes && (m.ucOmru - tuk) < ROBOT_UC_ESIK) uc.push(kisaAd(m));
  }
  if (!ik) sorun.push('Işıksız üretim araştırması yok: robotlar hafta sonu duracak (Pazar vardiya yok)');
  if (palet.length) sorun.push('Palet Pazartesiye yetmez: ' + palet.slice(0, 4).join(', ') + (palet.length > 4 ? ' +' + (palet.length - 4) : '') + ' (büyük palet ya da otomatik besleme gerek)');
  if (uc.length) sorun.push('Uç hafta sonuna yetmeyebilir, kardeş takım yok: ' + uc.slice(0, 4).join(', ') + (uc.length > 4 ? ' +' + (uc.length - 4) : ''));
  if (ik && !nobetci()) sorun.push('Nöbetçi robot teknisyeni yok: hafta sonu sıkışma Pazartesiye kadar sürer');
  const kim = kararVerici('gunduz'), ad = kim ? kim.unvan + ' ' + kim.ad : 'Müdür';
  if (!sorun.length) { bildir(ad + ': Cuma kontrolü tamam. ' + robs.length + ' robot hafta sonu için hazır (palet, uç, nöbetçi).', 'iyi', { sev: 0, popup: false }); return; }
  bildir(ad + ' Cuma kontrolü: ' + sorun.join('. ') + '. Cumartesi 13:00\'te paletler yeniden dolar.', 'uyari', { sev: 1, popup: false, onemli: true, git: { sekme: 'magaza' } });
  if (kim) kararLog(kim, ad + ': Cuma günü robotlar için hafta sonu uyarısı verdi.', 'bilgi');
}
