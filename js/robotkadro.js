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
const robotKurEngeli = m => robotKopruMu(m) ? 'Köprülü tezgâhlara robot hücresi kurulamaz: büyük kalıp blokları elle bağlanır.' : null;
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
    const parcaSaat = makineDef(m).hiz * m.carp.hiz / o.cycle, gerek = Math.ceil(parcaSaat * (GECE_BITIS - GECE_BASLANGIC));
    if (R.kalan < gerek) yetmez.push(kisaAd(m) + ' (' + Math.max(0, R.kalan) + '/' + gerek + ')');
  }
  if (doldu) bildir('Mesai bitmeden ' + doldu + ' robot hücresinin paleti tam dolduruldu.', 'bilgi', { sev: 0 });
  if (yetmez.length) robotPaletOneri(yetmez);
  if (yetmez.length) bildir('Palet gece için yetmeyecek: ' + yetmez.slice(0, 4).join(', ') + (yetmez.length > 4 ? ' +' + (yetmez.length - 4) : '') + ' (kalan/gereken parça). Robotlar gece paletin bittiği saatte durur; büyük palet ya da otomatik besleme düşün.', 'uyari', { sev: 1, popup: false });
}

// Günlük: Ponte gibi köprülü tezgâhtaki eski robot hücreleri sökülür ve ücreti iade edilir
function robotKadroGunluk() {
  for (const m of S.makineler) {
    if (!m.robot || !robotKopruMu(m)) continue;
    let iade = ROBOT_HUCRE_UCRET; for (let k = 1; k <= (m.robot.palet || 0); k++) iade += ROBOT_PALET_UCRET[k] || 0;
    m.robot = null; m.rbKapsam = false; m.robotGozetimsiz = false;
    paraEkle(iade);
    bildir(m.ad + ': köprülü tezgâhta robot hücresi çalışmaz, söküldü. Ücret iade edildi: ' + tl(iade) + '.', 'bilgi');
  }
  if (S.makineler.some(m => m.robot)) ayarYenile();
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
