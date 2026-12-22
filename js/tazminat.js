/* =====================================================================
   TAZMİNAT VE FAZLA PERSONEL
   1. Oyundaki TÜM işten çıkarmalar buradan geçer: kıdem + ihbar + yıllık izin özeti, onay.
   2. Robot hücreleri kurulunca fazla kalan operatörler: eğit / kaydır / doğal azalma / çıkar.
   Fabrika müdürü işten çıkarmayı asla kendisi yapmaz; sadece maliyetli seçenekleri önerir.
   ===================================================================== */

const tzS = () => { if (!S.tz) S.tz = { log: [], odeme: [], bekle: [], kotuAday: 0, itibarGun: 0, mig: S.gun < 5 }; return S.tz; };
const TZ_ROLLER = { personel: 'Personel', sorumlu: 'Vardiya sorumlusu', cam: 'CAM programcısı', dokum: 'Dökümhane', ofis: 'Ofis uzmanı', fm: 'Fabrika müdürü', gm: 'Genel müdür', kalipsor: 'Kalıphane sorumlusu', mudur: 'Şube müdürü', kalite: 'Kalite kadrosu' };

// ---- Kişiyi bul / ham çıkar ----
function tzKisi(h) {
  switch (h.tur) {
    case 'personel': return personelBul(h.id);
    case 'sorumlu': return (h.id && S.sorumlu2 && S.sorumlu2.id === h.id) ? S.sorumlu2 : S.sorumlu;
    case 'cam': return (S.camcilar || []).find(x => x.id === h.id);
    case 'dokum': return S.dokum && S.dokum.ekip.find(x => x.id === h.id);
    case 'ofis': { const d = ofisKurulu() && S.ofis.dep[h.id]; return d && (h.id === 'arge' ? d.ekip.find(x => x.id === h.uid) : d.uzman); }
    case 'fm': return S.fm;
    case 'gm': return S.gm;
    case 'kalipsor': return S.kalipSor;
    case 'mudur': { let r = null; subeIcinde(h.s, () => { r = S.sorumlu; }); return r; }
    case 'kalite': return S.kalite && S.kalite.kadro && S.kalite.kadro[h.k];
  }
  return null;
}
function tzHam(h) {
  switch (h.tur) {
    case 'personel': return personelCikar(h.id);
    case 'sorumlu': return sorumluCikar(h.id || 0);
    case 'cam': return camciCikar(h.id);
    case 'dokum': return dokumIstenCikar(h.id);
    case 'ofis': return ofisCikar(h.id, h.uid);
    case 'fm': return fmCikar();
    case 'gm': return gmCikar();
    case 'kalipsor': return kalipSorCikar();
    case 'mudur': return mudurCikar(h.s);
    case 'kalite': return kaliteKadroCikar(h.k);
  }
}
const tzEtiket = h => TZ_ROLLER[h.tur] + (h.tur === 'personel' ? '' : '');

// ---- Kıdem ----
function tzKidemGun(k) {
  if (k.iseGun === undefined) k.iseGun = k.basGun !== undefined ? k.basGun : (tzS().mig ? S.gun : S.gun - TAZMINAT.ESKI_KAYIT_GUN);   // eski kayıt: varsayılan kıdem
  return Math.max(0, S.gun - k.iseGun);
}
// Kıdem: tam yıl başına 30 günlük (=1 aylık) brüt maaş, tavanlı; ihbar haftası; birikmiş yıllık izin; deneme süresinde hiçbiri
function tzHesap(k) {
  const maas = k.maas || 0, gun = tzKidemGun(k), yil = gun / TAZMINAT.YIL_GUN;
  const r = { gun, yil, maas, deneme: gun < TAZMINAT.DENEME_GUN, kidem: 0, hafta: 0, ihbar: 0, izinGun: 0, izin: 0, tavan: false };
  if (r.deneme) return r;
  if (yil >= 1) { const ay = Math.min(maas, TAZMINAT.KIDEM_TAVAN); r.tavan = maas > TAZMINAT.KIDEM_TAVAN; r.kidem = Math.round(ay * yil); }   // küsurat yıllar orantılı
  r.hafta = TAZMINAT.IHBAR.find(x => yil < x[0])[1];
  r.ihbar = Math.round(maas / 30 * 7 * r.hafta);
  r.izinGun = Math.round(TAZMINAT.IZIN_YIL * (yil - Math.floor(yil)));    // bu yıl biriken, kullanılmamış kabul edilen izin
  r.izin = Math.round(maas / 30 * r.izinGun);
  return r;
}
const tzToplam = (r, ihbar) => r.kidem + r.izin + (ihbar === 'pesin' ? r.ihbar : 0);
const tzAy = () => tzS().odeme.filter(o => o.gun > S.gun - 30).reduce((t, o) => t + o.tutar, 0);
const tzBekleyenTutar = () => tzS().bekle.reduce((t, b) => t + b.tutar, 0);
function tzOde(tutar) {
  if (tutar <= 0) return;
  paraEkle(-tutar);
  tzS().odeme.push({ gun: S.gun, tutar });
}

// ---- Onay penceresi ----
function cikarAc(liste) {
  const gecerli = (liste || []).filter(h => tzKisi(h));
  if (!gecerli.length) return;
  const np = gecerli.filter(h => h.tur === 'personel').length;
  if (np && S.personel.length - np < 1) { toast('Son personeli çıkaramazsın.', 'uyari'); return; }
  const kk = gecerli.find(h => h.tur === 'kalite' && h.k === 'sorumlu');
  if (kk && S.kalite.kadro && (S.kalite.kadro.muhendis || S.kalite.kadro.teknisyen) && !gecerli.some(h => h.tur === 'kalite' && h.k !== 'sorumlu')) { toast('Önce mühendis ve teknisyeni çıkar.', 'uyari'); return; }
  UI.modal = { tip: 'cikar', liste: gecerli, ihbar: 'pesin' };
}
function tzModalIc(md) {
  const L = md.liste.filter(h => tzKisi(h));
  if (!L.length) return '<div class="alt">Çıkarılacak kimse kalmadı.</div><div class="butonlar"><button class="btn" data-act="modalkapat">Tamam</button></div>';
  const s = (a, b, c) => '<div class="satir"><span>' + a + '</span><b class="' + (c || '') + '">' + b + '</b></div>';
  let top = 0, anlik = 0, ihbarli = false, ihbarHep = 0, h = '';
  for (const x of L) {
    const k = tzKisi(x), r = tzHesap(k), t = tzToplam(r, md.ihbar);
    top += t; if (!r.deneme && md.ihbar === 'calis' && r.hafta) ihbarli = true;
    ihbarHep += r.ihbar;
    const sure = Math.floor(r.gun / 30) >= 12 ? (Math.floor(r.gun / 360) + ' yıl ' + Math.floor((r.gun % 360) / 30) + ' ay') : Math.floor(r.gun / 30) + ' ay ' + (r.gun % 30) + ' gün';
    if (L.length > 1) { h += s(k.ad + ' · ' + sure + (r.deneme ? ' · deneme' : ''), tl(t)); continue; }
    h += '<div class="kart" style="margin:6px 0"><div class="kart-ust"><h3>' + k.ad + '</h3><span class="et">' + TZ_ROLLER[x.tur] + '</span></div>' +
      s('Çalışma süresi', sure) + s('Aylık brüt maaş', tl(r.maas));
    if (r.deneme) h += '<div class="alt">İlk ' + TAZMINAT.DENEME_GUN + ' gün deneme süresi: tazminat ve ihbar yok.</div>' + s('Toplam', tl(0), 'iyi');
    else h += s('Kıdem tazminatı', r.kidem ? tl(r.kidem) + (r.tavan ? ' (tavan)' : '') : '1 yıldan az: yok') + s('İhbar (' + r.hafta + ' hafta)', tl(r.ihbar)) + s('Kullanılmamış izin (' + r.izinGun + ' gün)', tl(r.izin)) + s('Bu kişi için toplam', tl(t), 'sari');
    h += '</div>';
  }
  const hepDeneme = L.every(x => tzHesap(tzKisi(x)).deneme);
  const baslik = L.length > 1 ? '<div class="alt-baslik">Toplu işten çıkarma: ' + L.length + ' kişi</div>' : '';
  const secim = hepDeneme ? '' :
    '<div class="alt-baslik" style="margin:6px 0 2px">İhbar süresi</div><div class="segment">' +
    '<button data-act="cikarihbar" data-v="pesin" class="' + (md.ihbar === 'pesin' ? 'secili' : '') + '">İhbar ücretini peşin öde, hemen ayrılsın</button>' +
    '<button data-act="cikarihbar" data-v="calis" class="' + (md.ihbar === 'calis' ? 'secili' : '') + '">İhbar süresince çalışsın</button></div>' +
    '<div class="alt">' + (md.ihbar === 'pesin' ? 'İhbar ücreti şimdi ödenir (' + tl(ihbarHep) + '), kişi hemen gider.' : 'Kişi ihbar süresi bitene kadar çalışır; maaşı normal ödenir. Morali düşer, verimi biraz azalır. Kıdem ve izin ödemesi ayrıldığı gün yapılır.') + '</div>';
  const butonYazi = top ? 'İşten çıkar · ' + tl(top) : 'İşten çıkar';
  return baslik + h + secim +
    '<div class="satir toplam"><span>' + (ihbarli ? 'Ayrılırken ödenecek toplam' : 'Şimdi ödenecek toplam') + '</span><b>' + tl(top) + '</b></div>' +
    '<div class="alt">Kalan personelin morali biraz düşer. Bir ayda çok sayıda çıkarma şehirdeki itibarını ve aday kalitesini etkiler.</div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="modalkapat">Vazgeç</button><button class="btn tehlike" data-act="cikaronay">' + butonYazi + '</button></div>';
}
function cikarOnay() {
  const md = UI.modal;
  if (!md || md.tip !== 'cikar') return;
  const T = tzS(), L = md.liste.filter(h => tzKisi(h));
  if (!L.length) { UI.modal = null; return; }
  const np = L.filter(h => h.tur === 'personel').length;
  if (np && S.personel.length - np < 1) { toast('Son personeli çıkaramazsın.', 'uyari'); return; }
  let simdi = 0;
  for (const h of L) { const r = tzHesap(tzKisi(h)); if (r.deneme || md.ihbar === 'pesin' || !r.hafta) simdi += tzToplam(r, r.deneme ? 'pesin' : md.ihbar); }
  if (S.para < simdi) { toast('Yetersiz bakiye. ' + tl(simdi) + ' lazım.', 'uyari'); return; }
  let cikan = 0, ihbarda = 0;
  for (const h of L) {
    const k = tzKisi(h), r = tzHesap(k), ad = k.ad;
    if (r.deneme || md.ihbar === 'pesin' || !r.hafta) {
      tzOde(tzToplam(r, r.deneme ? 'pesin' : md.ihbar));
      tzHam(h);
      if (!tzKisi(h) || tzKisi(h) !== k) { cikan++; if (r.kidem + r.izin + (md.ihbar === 'pesin' ? r.ihbar : 0) > 0) bildir(ad + ' için tazminat ödendi: ' + tl(tzToplam(r, md.ihbar)) + '.', 'bilgi', { sev: 0 }); }
    } else {
      k.ihbarGun = S.gun + r.hafta * 7;
      if (h.tur === 'personel') k.moral = Math.min(moralDeger(k), TAZMINAT.IHBAR_MORAL);
      T.bekle.push({ h: Object.assign({}, h), sb: SUBE_CUR, gun: k.ihbarGun, tutar: r.kidem + r.izin, ad });
      ihbarda++; cikan++;
      bildir(ad + ' ihbar süresine girdi (' + r.hafta + ' hafta). Ayrılırken ' + tl(r.kidem + r.izin) + ' ödenecek.', 'bilgi', { sev: 0 });
    }
  }
  tzEtki(cikan);
  UI.modal = null;
  kaydet();
}
// Çıkarmanın etkileri: kalan personelin morali, aylık çıkarma sayısı, itibar ve aday kalitesi
function tzEtki(n) {
  if (n <= 0) return;
  const T = tzS();
  for (const p of S.personel) p.moral = sinirla(moralDeger(p) - Math.min(TAZMINAT.MORAL_SINIR, TAZMINAT.MORAL_KISI * n), 0, 100);
  T.log.push({ gun: S.gun, n });
  const ay = T.log.filter(x => x.gun > S.gun - 30).reduce((t, x) => t + x.n, 0);
  if (ay >= TAZMINAT.COK_CIKARMA && S.gun >= (T.itibarGun || 0) + 30) {
    T.itibarGun = S.gun; T.kotuAday = S.gun + TAZMINAT.ADAY_GUN;
    S.itibar = sinirla(S.itibar - TAZMINAT.ITIBAR, 0, 100);
    bildir('Bir ayda ' + ay + ' kişiyi işten çıkardın: şehirde adın kötü anılıyor, itibar düştü ve adaylar seni tercih etmiyor (' + TAZMINAT.ADAY_GUN + ' gün).', 'uyari', { sev: 1, popup: false });
  }
}
const tzKotuAday = () => !!(S.tz && S.tz.kotuAday > S.gun);

// ---- Günlük: kıdem damgası, ihbar bitişi, doğal azalma, müdür kararları ----
function tzDamga() {
  const T = tzS(), v = T.mig ? S.gun : S.gun - TAZMINAT.ESKI_KAYIT_GUN;
  const ham = [].concat(S.personel, S.sorumlu || [], S.sorumlu2 || [], S.camcilar || [], S.dokum ? S.dokum.ekip : [], S.fm || [], S.gm || [], S.kalipSor || []);
  if (S.kalite && S.kalite.kadro) for (const k in S.kalite.kadro) if (S.kalite.kadro[k]) ham.push(S.kalite.kadro[k]);
  if (ofisKurulu()) for (const id in S.ofis.dep) { const d = S.ofis.dep[id]; if (d.uzman) ham.push(d.uzman); for (const e of d.ekip || []) ham.push(e); }
  for (const k of ham) if (k && k.iseGun === undefined && k.basGun === undefined) k.iseGun = v;
}
function tazminatGunluk() {
  const T = tzS();
  tzDamga();
  if (S.subeler && S.subeler.liste && !T.mig) for (const b of S.subeler.liste) if (b.id !== SUBE_CUR) subeIcinde(b.id, tzDamga);
  T.mig = true;
  T.log = T.log.filter(x => x.gun > S.gun - 60); T.odeme = T.odeme.filter(x => x.gun > S.gun - 60);
  for (const b of T.bekle.slice()) {                         // ihbarı biten ayrılır
    if (S.gun < b.gun) continue;
    T.bekle = T.bekle.filter(x => x !== b);
    const yap = () => { const k = tzKisi(b.h); if (!k) return; tzOde(b.tutar); tzHam(b.h); bildir(b.ad + ' ihbar süresini tamamlayıp ayrıldı. Tazminat: ' + tl(b.tutar) + '.', 'bilgi', { sev: 0 }); };
    if (b.sb && b.sb !== SUBE_CUR && subeBul(b.sb)) subeIcinde(b.sb, yap); else yap();
  }
  robotFazlaGunluk();
}

// =====================================================================
// Robot hücreleri nedeniyle fazla personel
// =====================================================================
function robotFazla() {
  const rob = S.makineler.filter(robotMu).length;
  if (!rob) return 0;
  const kg = kadroGerek(), km = kadroMevcut();
  if (!kg.makine && !kg.robot) return 0;
  const sur = (km.gunduz + km.gece) - (kg.gunduz + kg.gece);
  return Math.max(0, Math.min(sur, rob * (S.mesai.gece ? 2 : 1)));
}
// Fazla kalan kişiler: tezgâhı olmayan, kilitli olmayan, en düşük seviyeliler
function robotFazlaKisiler() {
  const n = robotFazla();
  if (!n) return [];
  const mesgul = p => !!p.ayar || S.makineler.some(m => m.operatorId === p.id || m.geceOperatorId === p.id);
  return S.personel.filter(p => p.gorev === 'Operatör' && !p.kursBitis && !p.ihbarGun)
    .sort((a, b) => (mesgul(a) - mesgul(b)) || (a.seviye - b.seviye) || ((a.xp || 0) - (b.xp || 0)) || (String(a.id) < String(b.id) ? -1 : 1)).slice(0, n);
}
// Kaç kişi daha robot teknisyeni olabilir (her vardiyada her 4 robot hücresine 1)
const robotKursKalan = () => Math.ceil(robotlar().length / ROBOT_TEKNISYEN_ORAN) * (S.mesai.gece ? 2 : 1) - S.personel.filter(x => x.gorev === ROBOT_GOREV || (x.kursTur === 'robot' && x.kursBitis)).length;
function robotKursEngeli(p) {
  if (!p) return 'Kişi yok.';
  if (p.gorev !== 'Operatör') return 'Sadece operatör eğitilebilir.';
  if (p.kursBitis) return 'Zaten kursta.';
  if (p.ihbarGun) return 'İhbar süresinde.';
  if (robotKursKalan() <= 0) return 'Robot teknisyeni ihtiyacı dolu.';
  if (S.para < TAZMINAT.KURS_UCRET) return 'Kurs ücreti ' + tl(TAZMINAT.KURS_UCRET) + '.';
  return null;
}
function robotKursaGonder(id, sessiz) {
  const p = personelBul(id), e = robotKursEngeli(p);
  if (e) { if (!sessiz) toast(e, 'uyari'); return false; }
  paraEkle(-TAZMINAT.KURS_UCRET);
  p.kursBitis = S.gun + TAZMINAT.KURS_GUN; p.kursTur = 'robot'; p.durum = 'kurs';
  for (const m of S.makineler) { if (m.operatorId === p.id) m.operatorId = null; if (m.geceOperatorId === p.id) m.geceOperatorId = null; }
  tzMoralArti(p);
  bildir(p.ad + ' robot teknisyeni kursuna gitti: ' + TAZMINAT.KURS_GUN + ' gün çalışamaz (' + tl(TAZMINAT.KURS_UCRET) + ').', 'bilgi');
  kaydet();
  return true;
}
function tzMoralArti(p) {
  p.moral = sinirla(moralDeger(p) + 3, 0, 100);
  for (const q of S.personel) if (q !== p) q.moral = sinirla(moralDeger(q) + 0.5, 0, 100);
}
// Kurs bitişi (game.js personelOlaylari çağırır)
function robotKursBitti(p) {
  p.kursBitis = 0; p.kursTur = null; p.gorev = ROBOT_GOREV;
  p.maas = Math.max(p.maas, Math.round((SEVIYE_MAAS[p.seviye] || 0) * ROBOT_TEKN_MAAS / 100) * 100);
  bildir(p.ad + ' robot teknisyeni kursunu bitirdi: artık robot teknisyeni (maaş ' + tl(p.maas) + ').', 'iyi');
}
// Başka yere kaydır: önce ihtiyacı olan şube, sonra kalıphane, sonra montaj hattı
function robotKaydirHedef(p) {
  if (subeVar()) {
    for (const b of S.subeler.liste) {
      if (b.id === SUBE_CUR) continue;
      let acik = 0; subeIcinde(b.id, () => { const g = kadroGerek(), m = kadroMevcut(); acik = (g.gunduz + g.gece) - (m.gunduz + m.gece); });
      if (acik > 0) return { tip: 'sube', id: b.id, ad: subeAd(b.id) + ' tesisi' };
    }
  }
  if (S.sanayi && kalipciler().length < kalipciGerek() + 1) return { tip: 'kalip', ad: 'kalıphane (kalıpçı)' };
  if (typeof AT_MONTAJCI !== 'undefined' && bolumVar('montaj') && S.personel.filter(x => x.gorev === AT_MONTAJCI).length < 4) return { tip: 'montaj', ad: 'montaj hattı (montajcı)' };
  return null;
}
function robotKaydir(id, sessiz) {
  const p = personelBul(id);
  if (!p || p.gorev !== 'Operatör' || p.kursBitis || p.ihbarGun) return false;
  const h = robotKaydirHedef(p);
  if (!h) { if (!sessiz) toast('Kaydırılabilecek uygun yer yok (şube, kalıphane, montaj hattı).', 'uyari'); return false; }
  if (h.tip === 'sube') {
    const d = tasimaDurumu(p);
    if (d.tip === 'red') { if (!sessiz) toast(p.ad + ' ' + h.ad + 'ne taşınmak istemiyor.', 'uyari'); p.moral = sinirla(moralDeger(p) - 1, 0, 100); return false; }
    if (S.para < d.ucret) { if (!sessiz) toast('Taşınma ek ödemesi ' + tl(d.ucret), 'uyari'); return false; }
    personelTasi(p.id, h.id);
    return true;
  }
  for (const m of S.makineler) { if (m.operatorId === p.id) m.operatorId = null; if (m.geceOperatorId === p.id) m.geceOperatorId = null; }
  p.gorev = h.tip === 'kalip' ? 'Kalıpçı' : AT_MONTAJCI;
  p.vardiya = 'gunduz'; p.vardiyaBas = S.gun;
  tzMoralArti(p);
  bildir(p.ad + ' ' + h.ad + ' görevine kaydırıldı.', 'bilgi');
  kaydet();
  return true;
}
function robotDogal() {
  const K0 = S.kadro; K0.dogal = !K0.dogal;
  if (K0.dogal) bildir('Doğal azalma: robotlar nedeniyle fazla personel var, işe alım donduruldu. Ayrılan ya da emekli olanın yerine kimse alınmayacak.', 'bilgi');
  kaydet();
}
const robotDogalAktif = () => !!(S.kadro && S.kadro.dogal);
// Günlük: doğal azalma (emeklilik/ayrılma), fazla bitince dondurma kalkar; müdür eğitir ya da kaydırır, çıkarmaz
function robotFazlaGunluk() {
  const K0 = S.kadro; if (!K0) return;
  K0.bekle = K0.bekle || {};
  const n = robotFazla();
  if (K0.dogal && !n) { K0.dogal = false; bildir('Doğal azalma tamamlandı: fazla personel kalmadı, işe alım dondurması kalktı.', 'iyi', { sev: 0 }); }
  if (!n) return;
  if (K0.dogal && sansli(TAZMINAT.DOGAL_ORAN)) {
    const p = robotFazlaKisiler().filter(x => !x.ihbarGun)[0];
    if (p && S.personel.length > 1) { personelCikar(p.id); bildir(p.ad + ' kendi isteğiyle ayrıldı (doğal azalma). Yerine kimse alınmayacak.', 'bilgi'); return; }
  }
  const kim = kararVerici('gunduz');
  if (!kim) return;
  const Y = S.pYetki, liste = robotFazlaKisiler();
  let yapilan = 0;
  if (Y.acik) {
    for (const p of liste) {
      if (yapilan >= 2) break;
      if (!robotKursEngeli(p) && TAZMINAT.KURS_UCRET <= yetkiButceKalan()) {
        if (robotKursaGonder(p.id, true)) { Y.harcanan += TAZMINAT.KURS_UCRET; yapilan++; kararLog(kim, kim.unvan + ' ' + kim.ad + ': ' + p.ad + ' robot teknisyeni kursuna gönderildi (' + tl(TAZMINAT.KURS_UCRET) + ').', 'iyi'); if (kim.sr && kim.sr.fm) fmSay(kim.sr, 'kurs'); }
      } else if (robotKaydirHedef(p) && robotKaydir(p.id, true)) { yapilan++; kararLog(kim, kim.unvan + ' ' + kim.ad + ': ' + p.ad + ' fazla kalınca başka göreve kaydırıldı.', 'iyi'); }
    }
  }
  if (yapilan || S.gun < (K0.bekle.robotfazla || 0)) return;
  K0.bekle.robotfazla = S.gun + 14;
  const kalan = robotFazlaKisiler();
  if (!kalan.length) return;
  let cikMal = 0; for (const p of kalan) cikMal += tzToplam(tzHesap(p), 'pesin');
  kararLog(kim, kim.unvan + ' ' + kim.ad + ' öneriyor: robotlar nedeniyle ' + kalan.length + ' operatör fazla. Seçenekler: robot teknisyeni kursu (kişi başı ' + tl(TAZMINAT.KURS_UCRET) + '), başka yere kaydırma, doğal azalma (işe alım dondurma) ya da işten çıkarma (toplam tazminat ' + tl(cikMal) + '). İşten çıkarma kararı sadece sende (Personel ihtiyacı kartı).', 'bilgi');
}

// ---- Arayüz ----
function robotFazlaKart() {
  const n = robotFazla();
  if (!n && !robotDogalAktif()) return '';
  if (!n) return '';
  return '<div class="alt-baslik" style="margin:4px 0 0">Robotlar nedeniyle fazla personel</div><div class="alt">Robotlar nedeniyle <b>' + n + ' operatör fazla</b>.' + (robotDogalAktif() ? ' Doğal azalma açık: işe alım donduruldu.' : '') + '</div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="fazlayonet">Fazla personeli yönet</button></div>';
}
function fazlaModalIc() {
  const L = robotFazlaKisiler();
  const kucuk = (act, id, ad, sinif) => '<button class="btn ' + (sinif || '') + '" style="flex:1;padding:6px 4px;font-size:12px" data-act="' + act + '" data-id="' + id + '">' + ad + '</button>';
  if (!L.length) return '<div class="alt">Robotlar nedeniyle fazla kalan personel yok.' + (robotDogalAktif() ? ' Doğal azalma tamamlandı.' : '') + '</div><div class="butonlar"><button class="btn" data-act="modalkapat">Tamam</button></div>';
  let kursEngel = 0; for (const p of L) if (!robotKursEngeli(p)) kursEngel++;
  kursEngel = Math.min(kursEngel, Math.max(0, robotKursKalan()));
  const h0 = robotKaydirHedef(L[0]);
  let h = '<div class="alt">Robotlar nedeniyle <b>' + L.length + ' operatör fazla</b>. Her kişi için ayrı, ya da hepsi için tek seferde seçebilirsin.</div>' +
    '<div class="alt-baslik">Toplu</div><div class="butonlar" style="flex-direction:column;align-items:stretch">' +
    '<button class="btn ' + (kursEngel ? '' : 'pasif') + '" data-act="fazlakurstoplu">Hepsini robot teknisyeni kursuna gönder (' + kursEngel + ' kişi · ' + tl(kursEngel * TAZMINAT.KURS_UCRET) + ')</button>' +
    '<button class="btn ' + (h0 ? '' : 'pasif') + '" data-act="fazlakaydirtoplu">Hepsini başka yere kaydır' + (h0 ? ' (' + h0.ad + ')' : ' (uygun yer yok)') + '</button>' +
    '<button class="btn ' + (robotDogalAktif() ? 'birincil' : '') + '" data-act="fazladogal">Doğal azalma: işe alımı dondur ' + (robotDogalAktif() ? '(açık)' : '(kapalı)') + '</button>' +
    '<button class="btn tehlike" data-act="fazlacikartoplu">Hepsini işten çıkar</button></div>' +
    '<div class="alt-baslik">Kişi kişi</div>';
  for (const p of L) {
    const r = tzHesap(p), kEngel = robotKursEngeli(p);
    h += '<div class="kart" style="margin:6px 0"><div class="kart-ust"><h3>' + p.ad + '</h3><span class="et">Seviye ' + p.seviye + ' · ' + tl(p.maas) + '</span></div>' +
      '<div class="alt">Çıkarılırsa tazminat: ' + tl(tzToplam(r, 'pesin')) + (r.deneme ? ' (deneme süresinde)' : '') + (kEngel ? ' · Kurs: ' + kEngel : '') + '</div>' +
      '<div class="butonlar" style="gap:4px">' + kucuk('fazlakurs', p.id, 'Eğit · ' + tl(TAZMINAT.KURS_UCRET), kEngel ? 'pasif' : '') + kucuk('fazlakaydir', p.id, 'Kaydır', robotKaydirHedef(p) ? '' : 'pasif') + kucuk('personelcikar', p.id, 'Çıkar', 'tehlike') + '</div></div>';
  }
  return h + '<div class="butonlar"><button class="btn" data-act="modalkapat">Kapat</button></div>';
}

const TAZMINAT_EYLEM = {
  cikarac: d => cikarAc([{ tur: d.tur, id: d.id === undefined || d.id === '' ? undefined : (isNaN(+d.id) ? d.id : +d.id), uid: d.uid === undefined ? undefined : +d.uid, s: d.s, k: d.k }]),
  cikaronay: () => cikarOnay(),
  cikarihbar: d => { if (UI.modal && UI.modal.tip === 'cikar') UI.modal.ihbar = d.v === 'calis' ? 'calis' : 'pesin'; },
  fazlayonet: () => { UI.modal = { tip: 'fazlayonet' }; },
  fazlakurs: d => { robotKursaGonder(+d.id); },
  fazlakaydir: d => { robotKaydir(+d.id); },
  fazlakurstoplu: () => { let n = 0; for (const p of robotFazlaKisiler()) if (!robotKursEngeli(p) && robotKursaGonder(p.id, true)) n++; if (!n) toast('Kursa gönderilebilecek kimse yok.', 'uyari'); },
  fazlakaydirtoplu: () => { let n = 0; for (const p of robotFazlaKisiler()) if (robotKaydir(p.id, true)) n++; if (!n) toast('Kaydırılabilecek kimse yok (uygun yer ya da razı olan yok).', 'uyari'); },
  fazladogal: () => robotDogal(),
  ayaratama: () => { const n = ayarYenile(true); toast(n ? 'Ayar operatörleri atandı.' : 'Atanacak fazla operatör yok (işe alım gerekir).', n ? 'iyi' : 'uyari'); kaydet(); },
  fazlacikartoplu: () => cikarAc(robotFazlaKisiler().map(p => ({ tur: 'personel', id: p.id })))
};
