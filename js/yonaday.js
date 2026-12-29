'use strict';
/* =====================================================================
   yonaday.js — Yönetici adayları: kalite müdürü havuzu, içeriden terfi, eleman arama firması.
   - Havuzlar 7 günde bir yenilenir, her rolde en az 2-3 aday (fabrika müdürü, vardiya/kalıphane sorumlusu, genel/şube müdürü: ilgili dosyalarda)
   - Kalite müdürü: S.kalite.kd.mudurAd (aday havuzu), işe alım ekranı > Yöneticiler > Kalite
   - Terfi: usta operatör -> vardiya sorumlusu, kalite teknikeri -> kalite müdürü, CAM programcısı -> proje tasarım sorumlusu
   - Eleman arama firması: ücret (maaşın 1,5 katı), 5 gün sonra 2 nitelikli (seviye 4+) aday
   ===================================================================== */
const YA = { GUN: 7, TERFI_ZAM: 1.25, TERFI_MORAL: 15, TERFI_SADAKAT: 20, TERFI_EKIP_MORAL: 3, TERFI_MIN_GUN: 60, ARAMA_GUN: 5, ARAMA_CARPAN: 1.5, ARAMA_SEVIYE: 4 };
const yaHash = id => String(id).split('').reduce((t, c) => t + c.charCodeAt(0), 0);
// Yönetici adayının deneyimi (yıl): seviyeye bağlı, aday başına sabit
const yaYil = (seviye, id) => (seviye || 1) * 2 + (yaHash(id) % 3);
const yaSoyad = () => sec(['Aydın', 'Çelik', 'Demir', 'Erdem', 'Kılıç', 'Özkan']);
const yaTesis = () => (typeof SUBE_CUR !== 'undefined' && SUBE_CUR) || 'ana';
const yaIc = (tid, fn) => (!subeVar() || tid === yaTesis()) ? fn() : subeIcinde(tid, fn);

// ---- Kalite müdürü havuzu ----
function yaMudurAdayUret() {
  const seviye = sec([2, 3, 3, 4, 4, 5]);
  const maas = Math.round(KALITE_KADRO.mudur.maas * (0.7 + 0.1 * seviye) * sehir().maasCarpan / 1000) * 1000;
  return { id: yeniId(), ad: sec(KALITE_ISIMLER) + ' ' + yaSoyad(), seviye, maas };
}
function yaMudurAdaylari(zorla) {
  const d = kdS(); if (!d) return;
  const K = S.kalite;
  if (dukkanMu() || K.kadro.mudur || !K.kadro.sorumlu) { d.mudurAd = []; return; }
  if (zorla || !d.mudurAd || d.mudurAd.length < 2 || S.gun - (d.mudurGun || 0) >= YA.GUN) {
    d.mudurAd = Array.from({ length: rastgeleTam(2, 3) }, yaMudurAdayUret); d.mudurGun = S.gun;
  }
}
function yaMudurAl(id) {
  const d = kdS(), K = S.kalite, a = (d.mudurAd || []).find(x => x.id === id), dd = KALITE_KADRO.mudur;
  if (!a || K.kadro.mudur) return;
  if (!K.kadro.sorumlu) { toast('Önce kalite sorumlusu al.', 'uyari'); return; }
  if (kdKadroMakine(dd) < dd.on) { toast('En az ' + dd.on + ' makine gerekir.', 'uyari'); return; }
  K.kadro.mudur = { ad: a.ad, maas: a.maas, seviye: a.seviye, gun: S.gun };
  d.mudurAd = [];
  bildir('Kalite müdürü ' + a.ad + ' işe başladı (seviye ' + a.seviye + '). Aylık ' + tl(a.maas) + '.', 'iyi');
  kaydet();
}

// ---- Terfi ----
const yaZam = m => Math.round(m * YA.TERFI_ZAM / 100) * 100;
const yaTenure = gun => Math.max(1, Math.round((S.gun - gun) / 360));
const yaVsorUygun = p => p.gorev === 'Operatör' && !p.hamza && p.seviye >= 3 && S.gun - (p.iseGun || 0) >= YA.TERFI_MIN_GUN;
function yaEkipMoral() { for (const q of S.personel) q.moral = Math.min(100, moralDeger(q) + YA.TERFI_EKIP_MORAL); }
function yaTerfiVsor(id) {
  const p = personelBul(id);
  if (!p || !yaVsorUygun(p) || !kadroAcik() || (S.sorumlu && !ikinciAdayAcik())) return;
  const maas = yaZam(p.maas), ikinci = !!S.sorumlu;
  S.personel = S.personel.filter(x => x.id !== id);
  for (const m of S.makineler) { if (m.operatorId === id) m.operatorId = null; if (m.geceOperatorId === id) m.geceOperatorId = null; }
  for (const st of S.stajyerler) if (st.ustaId === id) st.ustaId = null;
  const yeni = { id: p.id, ad: p.ad, seviye: p.seviye, xp: p.xp || SEVIYE_XP[p.seviye], karakter: sec(Object.keys(SORUMLU_KARAKTERLER)), cam: Math.max(1, Math.min(3, p.seviye - 1)), maas, gorev: null, log: [], dun: [], uyari: {}, mesaiAcan: false,
    moral: Math.min(100, moralDeger(p) + YA.TERFI_MORAL), sadakat: Math.min(100, (p.sadakat === undefined ? 60 : p.sadakat) + YA.TERFI_SADAKAT), terfi: S.gun };
  if (ikinci) { yeni.kurallar = Object.assign({}, S.kurallar); S.sorumlu2 = yeni; S.vard.ters = false; } else S.sorumlu = yeni;
  S.sorumluAdaylari = [];
  yaEkipMoral();
  bildir(p.ad + ' vardiya sorumluluğuna terfi etti. Maaşı ' + tl(p.maas) + ' -> ' + tl(maas) + ', moral ve sadakati yükseldi. Operatör kadrosunda bir eksik açıldı: yerine yeni eleman al.', 'iyi');
  kaydet();
}
const yaTeknikAnahtar = () => ['teknisyen4', 'teknisyen3', 'teknisyen2', 'teknisyen'].find(k => S.kalite.kadro[k]);
function yaTerfiKalite(k) {
  const K = S.kalite, t = K.kadro[k], dd = KALITE_KADRO.mudur;
  if (!t || K.kadro.mudur || !K.kadro.sorumlu || k !== yaTeknikAnahtar() || kdKadroMakine(dd) < dd.on) return;
  const maas = Math.max(Math.round(t.maas * 1.5 / 1000) * 1000, Math.round(dd.maas * 0.85 / 1000) * 1000);
  K.kadro[k] = null;
  K.kadro.mudur = { ad: t.ad, maas, seviye: 2, gun: S.gun, moral: 90, sadakat: 90, terfi: S.gun };
  kdS().mudurAd = [];
  bildir(t.ad + ' kalite müdürlüğüne terfi etti. Maaşı ' + tl(t.maas) + ' -> ' + tl(maas) + ', moral ve sadakati yükseldi. Kalite teknikeri kadrosu boşaldı: yerine yeni tekniker al.', 'iyi');
  kaydet();
}
const yaTasarimBos = () => ofisKurulu() && ofisBuTesiste('tasarim') && (() => { const d = depKonteyner('tasarim'); return !!(d && d.acik && !d.uzman); })();
function yaTerfiTasarim(id) {
  const c = camcilar().find(x => x.id === id);
  if (!c || c.cam < 3 || !yaTasarimBos()) return;
  const d = depKonteyner('tasarim'), maas = yaZam(c.maas);
  if (c.gorev) bosYazici(c.gorev);
  S.camcilar = S.camcilar.filter(x => x !== c);
  d.uzman = { id: c.id, ad: c.ad, seviye: c.cam, xp: SEVIYE_XP[c.cam], karakter: sec(Object.keys(OFIS_KARAKTERLER)), maas, basGun: S.gun,
    moral: 90, sadakat: 90, terfi: S.gun };
  d.adaylar = [];
  yaEkipMoral();
  bildir(c.ad + ' proje tasarım sorumluluğuna terfi etti. Maaşı ' + tl(c.maas) + ' -> ' + tl(maas) + ', moral ve sadakati yükseldi. CAM programcı kadrosu boşaldı: yerine yeni programcı al.', 'iyi');
  kaydet();
}

// ---- Eleman arama firması ----
function yaAramaUcret(rol) {
  const sm = sehir().maasCarpan, s3 = SEVIYE_MAAS[3];
  const tipik = { fm: s3 * FM_MAAS_CARPAN * sm, vsor: s3 * SORUMLU_MAAS_CARPAN * sm, ksor: s3 * KALIPSOR_MAAS_CARPAN * sm, kal: KALITE_KADRO.mudur.maas * sm }[rol] || 20000;
  return Math.round(tipik * YA.ARAMA_CARPAN / 1000) * 1000;
}
const yaAramaVar = (rol, tesis) => (S.yonArama || []).find(a => a.rol === rol && a.tesis === tesis);
function yaAramaBaslat(rol, tesis) {
  if (yaAramaVar(rol, tesis)) return;
  const u = yaAramaUcret(rol);
  if (S.para < u) { toast('Eleman arama firması ' + tl(u) + '.', 'uyari'); return; }
  paraEkle(-u);
  S.yonArama = S.yonArama || [];
  S.yonArama.push({ rol, tesis, bitis: S.gun + YA.ARAMA_GUN, ucret: u });
  bildir('Eleman arama firması işe başladı: ' + YA.ARAMA_GUN + ' gün içinde 2 nitelikli aday getirecek. Ücret ' + tl(u) + '.', 'bilgi');
  kaydet();
}
function yaNitelikli(uret) { let a; for (let i = 0; i < 80; i++) { a = uret(); if (a.seviye >= YA.ARAMA_SEVIYE) return a; } return a; }
function yaAramaTeslim(a) {
  const R = { fm: ['Fabrika müdürü', () => !S.fm && fmAcik(), fmAdayUret, () => { S.fmAdaylari = (S.fmAdaylari || []).concat(a.yeni); S.fmAdayGunu = S.gun; }],
    vsor: ['Vardiya sorumlusu', () => kadroAcik() && (!S.sorumlu || ikinciAdayAcik()), sorumluAdayUret, () => { S.sorumluAdaylari = (S.sorumluAdaylari || []).concat(a.yeni); S.sorumluAdayGunu = S.gun; }],
    ksor: ['Kalıphane sorumlusu', () => !S.kalipSor && kalipSorAcik(), kalipSorAdayUret, () => { S.kalipSorAdaylari = (S.kalipSorAdaylari || []).concat(a.yeni); S.kadro.kAdayGun = S.gun; }],
    kal: ['Kalite müdürü', () => !S.kalite.kadro.mudur && !!S.kalite.kadro.sorumlu, yaMudurAdayUret, () => { const d = kdS(); d.mudurAd = (d.mudurAd || []).concat(a.yeni); d.mudurGun = S.gun; }] }[a.rol];
  if (!R) return;
  yaIc(a.tesis, () => {
    if (!R[1]()) { paraEkle(a.ucret); bildir('Eleman arama firması: ' + R[0] + ' ihtiyacı kalmadığı için ücret iade edildi (' + tl(a.ucret) + ').', 'bilgi'); return; }
    a.yeni = [yaNitelikli(R[2]), yaNitelikli(R[2])];
    R[3]();
    bildir('Eleman arama firması 2 nitelikli ' + R[0].toLowerCase() + ' adayı getirdi. İşe al ekranı > Yöneticiler.', 'iyi', { git: { sekme: 'personel' } });
  });
}
function yaAramaIsle() {
  const L = S.yonArama || []; if (!L.length) return;
  const kalan = [];
  for (const a of L) { if (S.gun < a.bitis) kalan.push(a); else yaAramaTeslim(a); }
  S.yonArama = kalan;
}

// ---- Günlük ----
function yaGunluk() {
  yaAramaIsle();
  if (typeof kdS === 'function' && !dukkanMu()) yaMudurAdaylari(false);
}

// ---- İşe alım ekranı kartları (isealim.js iaYoneticiler çağırır) ----
function yaKartlar(add, kilitli, sube) {
  const tid = yaTesis();
  const terfi = (rol, p) => add(Object.assign({ rol, grup: 'yon', terfi: true, etiket2: 'İçeriden terfi', hemen: true }, p));
  // vardiya sorumlusu: usta operatör
  if (kadroAcik() && (!S.sorumlu || ikinciAdayAcik())) {
    for (const p of S.personel.filter(yaVsorUygun).sort((a, b) => b.seviye - a.seviye || (a.iseGun || 0) - (b.iseGun || 0)).slice(0, 3)) {
      terfi('vsor', { id: 'terfi-' + p.id, ad: p.ad, rolAd: 'Vardiya sorumlusu', seviye: p.seviye, maas: yaZam(p.maas), eskiMaas: p.maas, yil: yaTenure(p.iseGun || 0) + p.seviye,
        oz: { ad: 'Usta operatör', aciklama: 'Atölyeyi tanıyan deneyimli operatör.' },
        ek: 'Terfi: operatör -> vardiya sorumlusu. Maaş ' + tl(p.maas) + ' -> ' + tl(yaZam(p.maas)) + '. Moral +' + YA.TERFI_MORAL + ', sadakat +' + YA.TERFI_SADAKAT + '. Operatör kadrosunda bir eksik açılır, yerine yeni eleman gerekir.',
        hire: () => yaTerfiVsor(p.id), var: () => !!personelBul(p.id) && !!yaVsorUygun(personelBul(p.id)) && (!S.sorumlu || ikinciAdayAcik()) });
    }
  }
  if (!sube && !dukkanMu() && kdAktif()) {
    const K = S.kalite, dd = KALITE_KADRO.mudur;
    // kalite müdürü: havuz + terfi + arama
    if (!K.kadro.mudur) {
      if (!K.kadro.sorumlu) kilitli('kal', 'Kalite müdürü', 'Kalite müdürü: önce kalite sorumlusu gerekli');
      else if (kdKadroMakine(dd) < dd.on) kilitli('kal', 'Kalite müdürü', 'Kalite müdürü: en az ' + dd.on + ' makine gerekli (şu an ' + kdKadroMakine(dd) + ')');
      else {
        yaMudurAdaylari(false);
        const d = kdS();
        if (!d.mudurAd.length) kilitli('kal', 'Kalite müdürü', 'Şu an aday yok. Yeni adaylar ' + Math.max(1, YA.GUN - (S.gun - (d.mudurGun || 0))) + ' gün sonra');
        for (const a of d.mudurAd) add({ rol: 'kal', grup: 'yon', id: a.id, ad: a.ad, rolAd: 'Kalite müdürü', seviye: a.seviye, maas: a.maas, hemen: true, yenile: () => YA.GUN - (S.gun - (d.mudurGun || 0)),
          oz: { ad: 'Kalite müdürü', aciklama: dd.aciklama }, hire: () => yaMudurAl(a.id), var: () => (kdS().mudurAd || []).some(x => x.id === a.id) });
        const tk = yaTeknikAnahtar(), t = tk && K.kadro[tk];
        if (t) terfi('kal', { id: 'terfi-' + tk, ad: t.ad, rolAd: 'Kalite müdürü', seviye: 2, maas: Math.max(Math.round(t.maas * 1.5 / 1000) * 1000, Math.round(dd.maas * 0.85 / 1000) * 1000), eskiMaas: t.maas, yil: t.gun === undefined ? 1 : yaTenure(t.gun),
          oz: { ad: 'Kalite teknikeri', aciklama: 'Ölçüm ve kontrolü bilen deneyimli tekniker.' },
          ek: 'Terfi: kalite teknikeri -> kalite müdürü. Maaş ' + tl(t.maas) + ' -> yeni maaş. Moral +' + YA.TERFI_MORAL + ', sadakat +' + YA.TERFI_SADAKAT + '. Tekniker kadrosu boşalır, yerine yeni tekniker gerekir.',
          hire: () => yaTerfiKalite(tk), var: () => tk === yaTeknikAnahtar() && !!S.kalite.kadro[tk] && !S.kalite.kadro.mudur });
      }
    }
  }
  // proje tasarım sorumlusu: CAM programcısı
  if (!sube && yaTasarimBos()) for (const c of camcilar().filter(x => x.cam >= 3).sort((a, b) => b.cam - a.cam).slice(0, 2)) {
    terfi('tas', { id: 'terfi-' + c.id, ad: c.ad, rolAd: 'Proje tasarım sorumlusu', seviye: c.cam, maas: yaZam(c.maas), eskiMaas: c.maas, yil: yaYil(c.cam, c.id),
      oz: { ad: 'CAM ' + c.cam + '/5', aciklama: 'Programları yazan deneyimli CAM programcısı.' },
      ek: 'Terfi: CAM programcısı -> proje tasarım sorumlusu (tasarım departmanı). Maaş ' + tl(c.maas) + ' -> ' + tl(yaZam(c.maas)) + '. Moral +' + YA.TERFI_MORAL + ', sadakat +' + YA.TERFI_SADAKAT + '. CAM programcı kadrosu boşalır.',
      hire: () => yaTerfiTasarim(c.id), var: () => camcilar().some(x => x.id === c.id) && yaTasarimBos() });
  }
  // eleman arama firması
  const arama = (rol, rolAd, acik) => {
    if (!acik) return;
    const v = yaAramaVar(rol, tid);
    if (v) { kilitli('ara-' + rol, 'Arama firması: ' + rolAd, 'Eleman arama sürüyor: ' + Math.max(1, v.bitis - S.gun) + ' gün sonra 2 nitelikli aday gelecek'); return; }
    const u = yaAramaUcret(rol);
    add({ rol, grup: 'yon', id: 'ara-' + rol, ad: 'Eleman arama firması', rolAd: 'Arama: ' + rolAd, maas: u, ucret: u, arama: true, hemen: true,
      oz: { ad: 'Arama firması', aciklama: YA.ARAMA_GUN + ' gün içinde 2 nitelikli (seviye ' + YA.ARAMA_SEVIYE + '+) ' + rolAd.toLowerCase() + ' adayı getirir. Ücret tek sefer: maaşın ~' + YA.ARAMA_CARPAN + ' katı.' },
      hire: () => yaAramaBaslat(rol, tid), var: () => !yaAramaVar(rol, tid) });
  };
  arama('fm', 'Fabrika müdürü', !sube && fmAcik());
  arama('vsor', 'Vardiya sorumlusu', kadroAcik() && (!S.sorumlu || ikinciAdayAcik()));
  arama('ksor', 'Kalıphane sorumlusu', !!S.sanayi && !S.kalipSor && kalipSorAcik());
  arama('kal', 'Kalite müdürü', !sube && !dukkanMu() && kdAktif() && !S.kalite.kadro.mudur && !!S.kalite.kadro.sorumlu && kdKadroMakine(KALITE_KADRO.mudur) >= KALITE_KADRO.mudur.on);
}
