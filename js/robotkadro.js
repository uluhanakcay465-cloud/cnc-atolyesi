/* =====================================================================
   ROBOT HÜCRESİ KADROSU
   - Robot sadece SERİ işte operatörsüz çalışır; tek/az adetli iş, kalıp işi ve 5 eksen/3+2 işinde robot devre dışıdır, operatör gerekir.
   - Seri işte bile ayar operatörü gerekir: her vardiyada her 3 robotlu makineye 1 (bağlama, sıfır noktası, ilk parça, palet değişimi).
   - Köprülü tezgâhlara (Ponte) robot hücresi kurulamaz.
   - Robotun durma sebebi (ayar operatörü yok, palet boş, gece kapalı, gece teknisyeni yok...) kartlarda yazar.
   - Gündüz bitmeden paletler tam doldurulur; gece yetmeyecekse akşam uyarı gelir.
   - Toplam personel sınırı (otomatik) tüm rolleri içerir.
   ===================================================================== */

const ROBOT_AYAR_ORAN = 3, AYAR_GENIS_ORAN = 5, AYAR_YAVASLAMA = 0.9;   // ayar eksikken kalan ayar operatörü en çok 5 robotu birden kapsar, robot %10 yavaşlar
const robotKopruMu = m => !!(m && makineDef(m).kopru);
const robotKurEngeli = m => robotKopruMu(m) ? 'Köprülü tezgâhlara robot hücresi kurulamaz: büyük kalıp blokları elle bağlanır.' : null;
// Robot bu makinede seri işe uygun mu (ya da iş yoksa robot modunda sayılır)
const robotUygun = m => !!(m && robotMu(m) && !makineDef(m).uzman && !robotKopruMu(m));
function robotModu(m) {
  if (!robotUygun(m)) return false;
  const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  return !o || (!!o.seri && o.kategori !== 'kalip');
}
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
  gecekapali: ['Gece vardiyası kapalı ve ışıksız üretim (AR-GE) yok', 'Gece kapalı'],
  gecesor: ['Gece nöbetçi sorumlu yok, gece vardiyası açılamıyor', 'Gece sor. yok'],
  geceteknyok: ['Gece robot teknisyeni yok', 'Gece tekn. yok'],
  gecekapsam: ['Gece robot teknisyeni kapsamı yetmiyor', 'Gece tekn. az'],
  geceayar: ['Gece ayar operatörü yok', 'Gece ayar yok'],
  gecevard: ['Gece vardiyası açılamadı', 'Gece kapalı']
};
function robotNedenK(m, gece) {
  if (!robotModu(m)) return null;
  const R = m.robot, ik = argeVar('isikkapali');
  if (!gece) return !robotAyarKapsam(m, 'gunduz') ? 'ayar' : R.kalan <= 0 ? 'palet' : null;
  if (!S.mesai.gece && !ik) return 'gecekapali';
  if (!ik) {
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
  const personelli = geceAcikMi() && kapsam && ayar;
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
function ayarKartBlok() {
  const A = ayarGerek();
  if (!A.n) return '';
  const eks = (A.gunduz - ayarKisiler('gunduz').length) + (A.gece - ayarKisiler('gece').length);
  if (eks <= 0) return '';
  const kim = atamaYapan('gunduz') || atamaYapan('gece');
  return '<div class="alt-baslik" style="margin:4px 0 0">Ayar operatörü eksik: ' + eks + '</div><div class="alt">' + (kim && atamaOtoAcik() ? kim.ad + ' önce fazla operatörlerden atar, yetmezse işe alım önerilir/yapılır.' : 'Fazla operatörlerden ata; yetmezse işe al.') + '</div>' +
    '<div class="butonlar"><button class="btn" data-act="ayaratama">Fazla operatörlerden ayar operatörü ata</button></div>';
}
