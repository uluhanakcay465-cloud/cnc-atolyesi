/* =====================================================================
   İŞE ALIM EKRANI (tek ekran)
   - Üst: ihtiyaç özeti (yalnız eksik roller, "Adayları gör") + "Eksikleri doldur" onayı
   - Filtreler: rol, tesis, vardiya, sıralama. Aday kartları kısa ve eşit yükseklikte; ayrıntı alttan açılan panelde
   - Tüm aday havuzları tek yerde: operatör/5 eksen/robot teknisyeni/kalıpçı/montajcı/servis (S.adaylar), CAM, kalite, ofis, stajyer, döküm
   - İşe alımın kendisi eski fonksiyonlarla yapılır (iseAl, camciAl, ofisIseAl, dokumIseAl, stajAl, kaliteKadroAl)
   ===================================================================== */
const IA_ROLLER = [
  { k: 'tum', ad: 'Tümü' }, { k: 'operator', ad: 'Operatör' }, { k: 'uzman', ad: '5 eksen' }, { k: 'torna', ad: 'Torna' }, { k: 'ayar', ad: 'Ayar' }, { k: 'robot', ad: 'Robot tekn.' },
  { k: 'cam', ad: 'CAM' }, { k: 'kalipci', ad: 'Kalıpçı' }, { k: 'montajci', ad: 'Montajcı' }, { k: 'servis', ad: 'Servis' },
  { k: 'kalite', ad: 'Kalite' }, { k: 'ofis', ad: 'Ofis' }, { k: 'staj', ad: 'Stajyer' }, { k: 'dokum', ad: 'Döküm' }
];
const IA_SIRALAR = [['uygun', 'En uygun'], ['ucuz', 'En ucuz'], ['tecrube', 'En tecrübeli']];
const iaCur = () => (typeof SUBE_CUR !== 'undefined' && SUBE_CUR) || 'ana';
const iaIc = (tid, fn) => (!subeVar() || tid === iaCur()) ? fn() : subeIcinde(tid, fn);
const iaDurum = () => { if (!UI.ia) UI.ia = { grup: 'adaylar', rol: null, tesis: null, vard: 'gunduz', sirala: 'uygun', secili: null, onay: false }; if (!UI.ia.tesis) UI.ia.tesis = iaCur(); return UI.ia; };
const iaGeceAcilir = () => !!(S.sorumlu || argeVar('isikkapali'));

// ---- Aday havuzu (bulunulan tesis bağlamında) ----
function iaTopla() {
  const L = [], oz = k => OZELLIKLER[k] || { ad: '', aciklama: '' };
  const add = c => L.push(Object.assign({ seviye: 0, vard: false, ayrinti: [], oz: { ad: '', aciklama: '' } }, c));
  for (const a of S.adaylar) {
    const rol = a.gorev === 'Operatör' ? 'operator' : a.gorev === UZMAN_GOREV ? 'uzman' : a.gorev === TORNA_GOREV ? 'torna' : a.gorev === ROBOT_GOREV ? 'robot' : a.gorev === 'Kalıpçı' ? 'kalipci' :
      (typeof AT_MONTAJCI !== 'undefined' && a.gorev === AT_MONTAJCI) ? 'montajci' : (typeof AT_SERVIS !== 'undefined' && a.gorev === AT_SERVIS) ? 'servis' : null;
    if (!rol) continue;
    add({ rol, id: a.id, ad: a.ad, rolAd: a.gorev, seviye: a.seviye, maas: a.maas, oz: oz(a.ozellik), ozk: a.ozellik, ek: a.ozellik === 'dikkatsiz' ? 'Dikkat: bu aday daha çok hatalı parça çıkarır. Özellikle ikinci el makinede fire artar; tecrübeli birini tercih et.' : '', vard: rol !== 'montajci' && rol !== 'servis', yenile: () => AYAR.adayYenilemeGun - (S.gun - S.adayGunu), ik: ikAdayEk(),
      hire: () => iseAl(a.id), var: () => S.adaylar.some(x => x.id === a.id) });
  }
  if (typeof kadroAcik === 'function' && kadroAcik() && !camFazla()) for (const a of S.camciAdaylari) {
    add({ rol: 'cam', id: a.id, ad: a.ad, rolAd: 'CAM programcısı', seviye: a.cam, maas: a.maas, oz: { ad: 'CAM ' + a.cam + '/5', aciklama: 'CAM programcısı: işlerin programını yazar.' }, vardiyaKendi: true, vard: true,
      hire: v => camciAl(a.id, v || 'gunduz'), var: () => S.camciAdaylari.some(x => x.id === a.id) });
  }
  if (typeof KALITE_KADRO !== 'undefined' && S.kalite && !dukkanMu()) for (const k of Object.keys(KALITE_KADRO)) {
    if (S.kalite.kadro[k] || k === 'mudur') continue;   // kalite müdürü: Yöneticiler sekmesinde aday havuzu / terfi
    const d = KALITE_KADRO[k];
    const yon = k === 'sorumlu';
    add({ rol: yon ? 'kal' : 'kalite', grup: yon ? 'yon' : '', id: 'k' + k, ad: d.ad, rolAd: yon ? 'Kalite sorumlusu' : 'Kalite', maas: d.maas, oz: { ad: d.ad, aciklama: d.aciklama }, hemen: true,
      kilit: yon && S.makineler.length < d.on ? 'Kalite sorumlusu: en az ' + d.on + ' makine gerekli (şu an ' + S.makineler.length + ')' : '',
      engel: () => k !== 'sorumlu' && !S.kalite.kadro.sorumlu ? 'Önce kalite sorumlusu al' : (d.once && !S.kalite.kadro[d.once] ? 'Önce ' + KALITE_KADRO[d.once].ad + ' al' : (kdKadroMakine(d) < d.on ? 'En az ' + d.on + ' makine gerekir' + (d.toplam ? ' (tüm tesisler)' : '') : '')),
      hire: () => kaliteKadroAl(k), var: () => !S.kalite.kadro[k] });
  }
  if (typeof ofisKurulu === 'function' && ofisKurulu()) for (const id of OFIS_DEP_SIRA) {
    if (!ofisBuTesiste(id)) continue;
    const d = depKonteyner(id), def = OFIS_DEPARTMANLARI[id];
    if (!d.acik) continue;
    const lst = depUzmanlar(id);
    if (id === 'arge' ? lst.length >= ARGE_MAX_UZMAN : lst.length) continue;
    for (const a of d.adaylar) {
      const k = OFIS_KARAKTERLER[a.karakter];
      add({ rol: 'ofis', id: a.id, ad: a.ad, rolAd: def.ad, seviye: a.seviye, maas: a.maas, oz: { ad: k.ad, aciklama: k.aciklama }, yenile: () => OFIS_ADAY_YENILE_GUN - (S.gun - d.adayGun), ik: 0,
        hire: () => ofisIseAl(id, a.id), var: () => d.adaylar.some(x => x.id === a.id) });
    }
  }
  if (S.stajAdaylari) for (const a of S.stajAdaylari) {
    const o = STAJYER_OZELLIKLERI[a.ozellik] || { ad: '', aciklama: '' };
    add({ rol: 'staj', id: a.id, ad: a.ad, rolAd: 'Stajyer', seviye: 1, maas: a.maas, oz: o, yenile: () => STAJ_ADAY_YENILE_GUN - (S.gun - S.stajAdayGunu), ik: 0,
      ek: a.bolum + (a.tur === 'lise' ? ' · haftada 3 gün atölye, 2 gün okul · 6 ay' : ' · yaz stajı · 1-2 ay'), etiket2: a.tur === 'lise' ? 'Lise · 6 ay' : 'Üniversite',
      engel: () => stajSay() >= stajKontenjan() ? 'Stajyer kontenjanı dolu (' + stajSay() + '/' + stajKontenjan() + '). ' + stajKontenjanYazi() + '. Makine eklenince, protokolle ya da bir staj bitince yer açılır.' : '',
      hire: () => stajAl(a.id), var: () => S.stajAdaylari.some(x => x.id === a.id) });
  }
  if (S.dokum) for (const rol in DOKUM_ROLLER) {
    if (dokumEkip(rol).length >= dokumRolMax(rol)) continue;
    for (const a of (S.dokum.adaylar[rol] || [])) {
      add({ rol: 'dokum', id: a.id, ad: a.ad, rolAd: DOKUM_ROLLER[rol].ad, seviye: a.seviye, maas: a.maas, oz: { ad: DOKUM_ROLLER[rol].ad, aciklama: 'Dökümhanede çalışır; CNC tezgâhlarına atanamaz.' },
        yenile: () => DOKUM_ADAY_YENILE_GUN - (S.gun - S.dokum.adayGunu), ik: 0, hire: () => dokumIseAl(rol, a.id), var: () => (S.dokum.adaylar[rol] || []).some(x => x.id === a.id) });
    }
  }
  iaYoneticiler(add);
  return L;
}
// Yöneticiler: normal adaylardan ayrı grup; açılma şartı yoksa soluk kart + şart yazısı
function iaYoneticiler(add) {
  const kr = k => SORUMLU_KARAKTERLER[k] || { ad: '', aciklama: '' };
  const kilitli = (rol, rolAd, metin) => add({ rol, grup: 'yon', id: 'kilit-' + rol, ad: rolAd, rolAd, maas: 0, kilit: metin, hire: () => {}, var: () => true });
  const sor = (rol, rolAd, a, hire, varf, yenile, ek) => add({ rol, grup: 'yon', id: a.id, ad: a.ad, rolAd, seviye: a.seviye, maas: a.maas, oz: kr(a.karakter), etiket2: a.cam ? 'CAM ' + a.cam + '/5' : '', yenile, ik: 0, ek, hire, var: varf });
  const sube = typeof subedeMi === 'function' && subedeMi();
  if (!sube && !S.fm) {   // fabrika müdürü
    if (!fmAcik()) kilitli('fm', 'Fabrika müdürü', 'Fabrika müdürü: Sanayi Sitesi ya da dökümhane aşamasında ve en az ' + FM_MIN_MAKINE + ' makine gerekli (şu an ' + S.makineler.length + ')');
    else if (!S.fmAdaylari.length) kilitli('fm', 'Fabrika müdürü', 'Şu an aday yok. Yeni adaylar ' + Math.max(1, FM_ADAY_GUN - (S.gun - S.fmAdayGunu)) + ' gün sonra');
    else for (const a of S.fmAdaylari) sor('fm', 'Fabrika müdürü', a, () => fmAl(a.id), () => S.fmAdaylari.some(x => x.id === a.id), () => FM_ADAY_GUN - (S.gun - S.fmAdayGunu), 'Teklif, pazarlık, işe alım ve kursları yönetir. Maaşı yüksektir.');
  }
  if (!S.sorumlu || ikinciAdayAcik()) {   // vardiya sorumlusu (ikinci sorumlu gece için)
    const ad = S.sorumlu ? 'İkinci vardiya sorumlusu' : 'Vardiya sorumlusu';
    if (!kadroAcik()) kilitli('vsor', ad, 'Vardiya sorumlusu: en az ' + SORUMLU_MIN_MAKINE + ' makine ve ' + SORUMLU_MIN_PERSONEL + ' personel gerekli (şu an ' + S.makineler.length + ' makine, ' + S.personel.length + ' personel)');
    else if (!S.sorumluAdaylari.length) kilitli('vsor', ad, 'Şu an aday yok. Yeni adaylar ' + Math.max(1, SORUMLU_ADAY_GUN - (S.gun - S.sorumluAdayGunu)) + ' gün sonra');
    else for (const a of S.sorumluAdaylari) sor('vsor', ad, a, () => sorumluAl(a.id), () => S.sorumluAdaylari.some(x => x.id === a.id), () => SORUMLU_ADAY_GUN - (S.gun - S.sorumluAdayGunu), 'Sipariş alır, işi makineye atar, uç değiştirir, teslim eder, programı yazar. Kuralları sen koyarsın.');
  }
  if (S.sanayi && !S.kalipSor) {   // kalıphane sorumlusu
    if (!kalipSorAcik()) kilitli('ksor', 'Kalıphane sorumlusu', 'Kalıphane sorumlusu: en az ' + KALIPHANE_MIN_KALIPCI + ' kalıpçı gerekli (şu an ' + kalipciler().length + ')');
    else if (!S.kalipSorAdaylari.length) kilitli('ksor', 'Kalıphane sorumlusu', 'Şu an aday yok. Yeni adaylar ' + Math.max(1, SORUMLU_ADAY_GUN - (S.gun - (S.kadro.kAdayGun || 0))) + ' gün sonra');
    else for (const a of S.kalipSorAdaylari) sor('ksor', 'Kalıphane sorumlusu', a, () => kalipSorAl(a.id), () => S.kalipSorAdaylari.some(x => x.id === a.id), () => SORUMLU_ADAY_GUN - (S.gun - (S.kadro.kAdayGun || 0)), 'Kalıp projelerini yönetir: gecikmeyi önceden uyarır, revizyon hatalarını azaltır.');
  } else if (!S.sanayi && !sube) kilitli('ksor', 'Kalıphane sorumlusu', 'Kalıphane sorumlusu: Sanayi Sitesi ve en az ' + KALIPHANE_MIN_KALIPCI + ' kalıpçı gerekli');
  if (typeof isg === 'function' && !sube && !dukkanMu()) {   // İSG uzmanı / hizmeti / hekimi
    const E = isg().ekip;
    for (const k of ['uzman', 'osgb', 'hekim']) {
      if (E[k]) continue;
      const d = ISG_EKIP[k], maas = k === 'osgb' ? d.sabit + d.kisi * isgKisi() : d.maas;
      const kil = k === 'uzman' && S.makineler.length < d.minMakine ? d.ad + ': en az ' + d.minMakine + ' makine gerekli (şu an ' + S.makineler.length + ')' : k === 'hekim' && S.personel.length < d.minPersonel ? d.ad + ': en az ' + d.minPersonel + ' personel gerekli (şu an ' + S.personel.length + ')' : '';
      add({ rol: 'isg', grup: 'yon', id: 'isg-' + k, ad: d.ad, rolAd: 'İSG', maas, oz: { ad: k === 'osgb' ? 'Dış hizmet' : 'Kadrolu', aciklama: d.aciklama }, kilit: kil, hemen: true, hire: () => isgEkipAyar(k), var: () => !isg().ekip[k] });
    }
  }
  if (typeof yaKartlar === 'function') yaKartlar(add, kilitli, sube);
  if (!sube) iaHamza(add);   // sabit karakter: Hamza Yiğit
  if (!sube) {   // genel müdür
    if (!S.gm) {
      if (!subeVar()) kilitli('gm', 'Genel müdür', 'Genel müdür: en az 2 tesis gerekli (şu an 1)');
      else if (!(S.gmAdaylari || []).length) kilitli('gm', 'Genel müdür', 'Şu an aday yok. Yeni adaylar ' + Math.max(1, GM_ADAY_GUN - (S.gun - (S.gmAdayGunu || 0))) + ' gün sonra');
      else for (const a of (S.gmAdaylari || [])) { const k = GM_KARAKTERLER[a.karakter]; add({ rol: 'gm', grup: 'yon', id: a.id, ad: a.ad, rolAd: 'Genel müdür', seviye: a.seviye, maas: a.maas, oz: k, yenile: () => GM_ADAY_GUN - (S.gun - (S.gmAdayGunu || 0)), ik: 0, ek: 'Şubeler arası dengeyi kurar, bütçeyi dağıtır, strateji önerir.', hire: () => gmAl(a.id), var: () => (S.gmAdaylari || []).some(x => x.id === a.id) }); }
    }
    if (!subeVar()) kilitli('sm', 'Şube müdürü', 'Şube müdürü: önce en az 1 şube açılmalı (2 tesis)');
  } else if (!S.sorumlu) {   // şube müdürü (şube bağlamında)
    if (!(S.mudurAdaylari || []).length) kilitli('sm', 'Şube müdürü', 'Şu an aday yok. Yeni adaylar birkaç gün içinde gelir');
    for (const a of (S.mudurAdaylari || [])) sor('sm', 'Şube müdürü', a, () => mudurAl(SUBE_CUR, a.id), () => (S.mudurAdaylari || []).some(x => x.id === a.id), null, 'Şubeyi vardiya sorumlusu kurallarıyla yürütür.');
  }
}
// Eksik roller (bulunulan tesis bağlamında)
function iaEksikler() {
  const out = [], ekle = (rol, v, n, ad) => { if (n > 0) out.push({ rol, v, n, ad }); };
  if (S.makineler.length) {
    const kg = kadroGerek(), km = kadroMevcut();
    // Diğer vardiyada fazla kişi varsa önce o kaydırılır; yalnız kalan eksik için işe alım gösterilir
    const eg = kg.gunduz - km.gunduz, en = kg.gece - km.gece, fg = Math.max(0, -eg), fn = Math.max(0, -en);
    ekle('operator', 'gunduz', eg > 0 ? eg - Math.min(eg, fn) : 0, 'Gündüz: {n} operatör eksik');
    ekle('operator', 'gece', en > 0 ? en - Math.min(en, fg) : 0, 'Gece: {n} operatör eksik');
    const cg = camGerek(), cm = camMevcut();
    if (kadroAcik()) { ekle('cam', 'gunduz', cg.gunduz - cm.gunduz, 'Gündüz CAM: {n} programcı eksik'); ekle('cam', 'gece', cg.gece - cm.gece, 'Gece CAM: {n} programcı eksik'); }
    const uz = S.makineler.filter(m => makineDef(m).uzman).length, uk = S.personel.filter(p => p.gorev === UZMAN_GOREV).length;
    ekle('uzman', 'gunduz', uz - uk, '5 eksen: {n} operatör eksik');
    ekle('torna', 'gunduz', S.makineler.filter(m => makineDef(m).torna).length - S.personel.filter(p => p.gorev === TORNA_GOREV).length, 'Torna: {n} torna operatörü eksik');
    if (S.sanayi) ekle('kalipci', 'gunduz', kalipciGerek() - kalipciler().length, 'Kalıpçı: {n} eksik');
    if (S.makineler.some(m => m.robot)) {
      const rt = robotTeknGerek(), tg = S.personel.filter(p => p.gorev === ROBOT_GOREV && p.vardiya !== 'gece').length, tn = S.personel.filter(p => p.gorev === ROBOT_GOREV && p.vardiya === 'gece').length;
      ekle('robot', 'gunduz', rt.gunduz - tg, 'Robot teknisyeni: {n} eksik'); ekle('robot', 'gece', rt.gece - tn, 'Gece robot teknisyeni: {n} eksik');
    }
  }
  if (S.dokum) for (const rol in DOKUM_ROLLER) if (DOKUM_ROLLER[rol].zorunlu) ekle('dokum', 'gunduz', 1 - dokumEkip(rol).length, DOKUM_ROLLER[rol].ad + ': {n} eksik');
  if (typeof ofisKurulu === 'function' && ofisKurulu()) for (const id of OFIS_DEP_SIRA) { if (!ofisBuTesiste(id)) continue; const d = depKonteyner(id); if (d.acik && !depUzmanlar(id).length) ekle('ofis', 'gunduz', 1, OFIS_DEPARTMANLARI[id].ad + ': uzman eksik'); }
  return out;
}
// ---- Uygunluk: tecrübe / maliyet ----
const iaSkor = c => ((c.seviye || 1) + (c.oz && /dakik|usta/i.test(c.oz.ad) ? 0.3 : 0)) / Math.max(1, c.maas) * 10000;
function iaSirala(L, t) {
  const kil = (a, b) => (a.kilit ? 1 : 0) - (b.kilit ? 1 : 0);
  return L.slice().sort((a, b) => kil(a, b) || (t === 'ucuz' ? (a, b) => a.maas - b.maas || b.seviye - a.seviye : t === 'tecrube' ? (a, b) => b.seviye - a.seviye || a.maas - b.maas : (a, b) => iaSkor(b) - iaSkor(a))(a, b));
}
function iaVeri() {
  const D = iaDurum(), tid = D.tesis;
  const v = iaIc(tid, () => ({ L: iaTopla(), E: iaEksikler(), gece: iaGeceAcilir(), maasOrt: S.personel.length ? S.personel.reduce((t, p) => t + p.maas, 0) / S.personel.length : 0,
    yetki: { acik: S.pYetki.acik, butce: S.pYetki.butce, kalan: yetkiButceKalan() }, ik: typeof ikAdayEk === 'function' ? ikAdayEk() : 0 }));
  v.L.forEach(c => { c.tesis = tid; });
  return v;
}
const IA_YON_ROLLER = [{ k: 'tum', ad: 'Tümü' }, { k: 'fm', ad: 'Fabrika müdürü' }, { k: 'vsor', ad: 'Vardiya sor.' }, { k: 'ksor', ad: 'Kalıphane sor.' }, { k: 'hamza', ad: 'Stajyer sor.' }, { k: 'isg', ad: 'İSG' }, { k: 'kal', ad: 'Kalite' }, { k: 'tas', ad: 'Tasarım sor.' }, { k: 'gm', ad: 'Genel müdür' }, { k: 'sm', ad: 'Şube müdürü' }];
const iaRolListe = (v) => iaDurum().grup === 'yon' ? IA_YON_ROLLER.filter(r => r.k === 'tum' || v.L.some(c => c.rol === r.k)) : IA_ROLLER.filter(r => {
  if (r.k === 'tum' || r.k === 'operator') return true;
  if (r.k === 'ayar') return S.makineler.some(m => m.robot);
  return v.L.some(c => c.rol === r.k) || v.E.some(e => e.rol === r.k);
});
function iaRolEtiket(c) { return c.rolAd; }
function iaFiltreli(v, D) {
  const rol = D.rol || 'tum', yon = D.grup === 'yon';
  return v.L.filter(c => (c.grup === 'yon') === yon).filter(c => rol === 'tum' || c.rol === rol || (rol === 'ayar' && c.rol === 'operator'));
}
function iaOnerilen(v) {   // her rolde en uygun aday
  const best = {};
  for (const c of v.L) if (!c.kilit && (!best[c.rol] || iaSkor(c) > iaSkor(best[c.rol]))) best[c.rol] = c;
  return best;
}
function iaEtiketler(c, v, D) {
  const t = [];
  if (c.oz && c.oz.ad) t.push(c.oz.ad);
  const geceGerek = v.E.some(e => e.v === 'gece' && e.rol === c.rol);
  let e2 = c.etiket2 || (c.vard && geceGerek ? 'Gece uygun' : c.seviye >= 3 ? 'Tecrübeli' : (v.maasOrt && c.maas < v.maasOrt * 0.92 ? 'Uygun fiyat' : ''));
  if (c.ozk === 'dikkatsiz') e2 = 'Fire riski';
  if (c.engel && c.rol === 'staj' && iaIc(c.tesis, c.engel)) { t.unshift('Kontenjan dolu'); e2 = ''; }
  if (e2 && e2 !== t[0]) t.push(e2);
  return t.slice(0, 2);
}
const iaYil = c => c.yil || (c.grup === 'yon' && c.seviye && !c.arama && !c.kilit && typeof yaYil === 'function' ? yaYil(c.seviye, c.id) : 0);
const iaKey = c => c.tesis + '|' + c.rol + '|' + c.id;

// ---- İşe alma ----
function iaHire(c, vard) {
  return iaIc(c.tesis, () => {
    if (!c.var()) { toast('Aday artık yok.', 'uyari'); return false; }
    if (c.engel) { const e = c.engel(); if (e) { toast(e, 'uyari'); return false; } }
    const n0 = S.personel.length;
    c.hire(vard);
    const ok = !c.var();
    if (ok && c.vard && !c.vardiyaKendi && vard === 'gece' && S.personel.length > n0) {
      const p = S.personel[S.personel.length - 1];
      if (p && p.vardiya !== 'gece') vardiyaDegistir(p.id);
    }
    return ok;
  });
}
function iaDoldurPlan(v, D) {
  const kullanilan = {}, plan = []; let eksikKalan = 0;
  for (const e of v.E) {
    const havuz = iaSirala(v.L.filter(c => c.rol === e.rol && !kullanilan[iaKey(c)] && !(c.engel && iaIc(c.tesis, c.engel))), 'uygun');
    for (let i = 0; i < e.n; i++) {
      const c = havuz[i];
      if (!c) { eksikKalan += e.n - i; break; }
      kullanilan[iaKey(c)] = true;
      plan.push({ c, v: e.v, e });
    }
  }
  return { plan, eksikKalan, toplam: plan.reduce((t, x) => t + x.c.maas, 0) };
}
function iaDoldurUygula() {
  const D0 = iaDurum();
  iaIc(D0.tesis, () => { for (let i = 0; i < 4; i++) { const dg = vardiyaDengeOneri(); if (!dg || !vardiyaDengele(dg, null)) break; } });   // önce fazla personel kaydırılır
  const D = iaDurum(), v = iaVeri(), P = iaDoldurPlan(v, D);
  let n = 0;
  for (const x of P.plan) if (iaHire(x.c, x.v)) n++;
  D.onay = false;
  toast(n + ' kişi işe alındı' + (n < P.plan.length ? ', ' + (P.plan.length - n) + ' alınamadı' : '') + '.', n ? 'iyi' : 'uyari');
  kaydet();
}

// ---- Arayüz ----
const iaChip = (act, attrs, ad, secili) => '<button class="ia-chip' + (secili ? ' secili' : '') + '" data-act="' + act + '" ' + attrs + '>' + ad + '</button>';
function iaYenileSatir(v, c0) {
  const D = iaDurum();
  const k = D.rol && D.rol !== 'tum' ? v.L.find(c => c.rol === D.rol || (D.rol === 'ayar' && c.rol === 'operator')) : v.L.find(c => c.yenile);
  const n = k && k.yenile ? iaIc(D.tesis, k.yenile) : null;
  let t = n === null || n === undefined ? '' : (n <= 0 ? 'Yeni adaylar bugün-yarın gelir' : 'Yeni adaylar ' + n + ' gün sonra');
  if (k && k.rol === 'staj') t = 'Kontenjan ' + stajSay() + '/' + stajKontenjan() + (t ? ' · ' + t : '');
  if (v.ik > 0 && k && k.ik) t += (t ? ' · ' : '') + 'İK sayesinde +' + v.ik + ' aday';
  return '<div class="alt ia-yenile">' + (t || '&nbsp;') + '</div>';   // boş olsa da yer tutar
}
function iaOzetKart(v, D) {
  if (!v.E.length) return '<div class="kart ia-ozet"><div class="kart-ust"><h3>İhtiyaç</h3><span class="et iyi">Kadro tam</span></div></div>';
  return '<div class="kart ia-ozet"><div class="kart-ust"><h3>Eksikler · ' + v.E.reduce((t, e) => t + e.n, 0) + ' kişi</h3><button class="btn kucuk birincil" data-act="iadoldur">Eksikleri doldur</button></div>' +
    v.E.map(e => '<div class="ia-eks"><span>' + e.ad.replace('{n}', e.n) + '</span><button class="btn kucuk" data-act="iarol" data-r="' + e.rol + '" data-v="' + e.v + '">Adayları gör</button></div>').join('') + '</div>';
}
function iaKart(c, v, D, onerilen) {
  if (c.kilit) return '<button class="ia-kart ia-kilit" data-act="iasec" data-k="' + iaKey(c) + '"><span class="ia-a"><b>' + c.rolAd + '</b></span><span class="ia-m">Kilitli</span><span class="ia-r ia-sart">' + c.kilit + '</span><span class="ia-t"></span></button>';
  const t = iaEtiketler(c, v, D);
  return '<button class="ia-kart" data-act="iasec" data-k="' + iaKey(c) + '"><span class="ia-a"><b>' + c.ad + '</b>' + (onerilen ? '<i class="ia-rozet">Önerilen</i>' : '') + '</span><span class="ia-m">' + tl(c.maas) + (c.arama ? ' tek sefer' : '/ay') + '</span>' +
    '<span class="ia-r">' + c.rolAd + (c.seviye ? ' · Seviye ' + c.seviye : '') + (iaYil(c) ? ' · ' + iaYil(c) + ' yıl' : '') + '</span><span class="ia-t">' + t.map(x => '<em>' + x + '</em>').join('') + '</span></button>';
}
function iaDetay(c, v, D) {
  const vardSec = c.vard && !c.hemen;
  const vard = D.vard || 'gunduz', geceOk = v.gece;
  const sat = (a, b) => '<div class="satir"><span>' + a + '</span><b>' + b + '</b></div>';
  let h = '<div class="ia-ust" data-act="iadetaykapat"><div class="ia-panel ia-detay" data-act="modalic"><div class="sheet-tutamak"></div>' +
    '<div class="modal-bas"><h3>' + c.ad + '</h3><button class="kapat" data-act="iadetaykapat" aria-label="Kapat">' + ik('kapat') + '</button></div><div class="alt">' + c.rolAd + '</div>' +
    '<div class="ia-bilgi">' + (c.seviye ? sat('Seviye', c.seviye + '/' + MAX_SEVIYE) : '') + (iaYil(c) ? sat('Deneyim', iaYil(c) + ' yıl') : '') + (c.terfi ? sat('Şimdiki maaş', tl(c.eskiMaas)) + sat('Terfi sonrası maaş', tl(c.maas)) : c.arama ? sat('Ücret (tek sefer)', tl(c.maas)) + sat('Teslim', YA.ARAMA_GUN + ' gün içinde 2 aday') : sat('Aylık maaş', tl(c.maas))) + (c.arama ? '' : sat('Başlama', c.terfi ? 'Hemen (terfi)' : 'Hemen (aynı gün)')) +
    (c.oz && c.oz.ad ? sat('Özellik', c.oz.ad) : '') + '</div>' + (c.oz && c.oz.aciklama ? '<div class="alt">' + c.oz.aciklama + '</div>' : '') + (c.ek ? '<div class="alt">' + c.ek + '</div>' : '');
  if (c.kilit) return '<div class="ia-ust" data-act="iadetaykapat"><div class="ia-panel ia-detay" data-act="modalic"><div class="sheet-tutamak"></div><div class="modal-bas"><h3>' + c.rolAd + '</h3><button class="kapat" data-act="iadetaykapat" aria-label="Kapat">' + ik('kapat') + '</button></div><div class="alt kotu">' + c.kilit + '</div>' + (c.oz && c.oz.aciklama ? '<div class="alt">' + c.oz.aciklama + '</div>' : '') + '<div class="butonlar"><button class="btn pasif" style="flex:1">İşe al · şart sağlanmadı</button></div></div></div>';
  if (c.engel && iaIc(c.tesis, c.engel)) h += '<div class="alt kotu">' + iaIc(c.tesis, c.engel) + '</div>';
  h += '<div class="alt-baslik" style="margin:4px 0 0">İşe alma</div>' + sat('Tesis', subeVar() ? subeAd(c.tesis) : sehir().ad);
  if (vardSec) h += '<div class="segment"><button data-act="iavard" data-v="gunduz" class="' + (vard !== 'gece' ? 'secili' : '') + '">Gündüz</button><button data-act="iavard" data-v="gece" class="' + (vard === 'gece' ? 'secili' : '') + (geceOk ? '' : ' pasif') + '">Gece</button></div>' +
    (!geceOk && vard === 'gece' ? '<div class="alt kotu">Gece vardiyası için önce vardiya sorumlusu gerekir.</div>' : '');
  if (!c.arama) h += giderOzet(c.terfi ? c.maas - c.eskiMaas : c.maas);
  if (D.hireOnay === iaKey(c)) {   // kasada 1 maaşlık para yok: onay sor
    h += '<div class="alt kotu">Kasada ' + tl(S.para) + ' var; bir aylık maaş ' + tl(c.maas) + '. Maaş günü ödeme sıkışabilir. Yine de işe alınsın mı?</div>' +
      '<div class="butonlar"><button class="btn" data-act="iahireiptal">Vazgeç</button><button class="btn birincil" style="flex:1" data-act="iahire" data-v="' + vard + '" data-onay="1">Yine de işe al</button></div></div></div>';
    return h;
  }
  if (c.engel && iaIc(c.tesis, c.engel)) { h += '<div class="butonlar"><button class="btn pasif" style="flex:1">İşe al · şu an alınamaz</button></div></div></div>'; return h; }
  h += '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="iahire" data-v="' + vard + '">' + (c.terfi ? 'Terfi ettir · ' + tl(c.maas) + '/ay' : c.arama ? 'Aramayı başlat · ' + tl(c.maas) : 'İşe al · ' + tl(c.maas) + '/ay') + '</button></div></div></div>';
  return h;
}
function iaDoldurOnay(v, D) {
  const P = iaDoldurPlan(v, D);
  const sat = (a, b) => '<div class="satir"><span>' + a + '</span><b>' + b + '</b></div>';
  let h = '<div class="ia-ust" data-act="iadoldoniptal"><div class="ia-panel" data-act="modalic"><div class="sheet-tutamak"></div><div class="modal-bas"><h3>Eksikleri doldur</h3><button class="kapat" data-act="iadoldoniptal" aria-label="Kapat">' + ik('kapat') + '</button></div>';
  h += P.plan.length ? P.plan.map(x => sat(x.c.ad + ' <small>· ' + x.c.rolAd + (x.v === 'gece' ? ' · gece' : '') + '</small>', tl(x.c.maas))).join('') : '<div class="bos-mesaj">Uygun aday yok.</div>';
  if (P.eksikKalan) h += '<div class="alt kotu">' + P.eksikKalan + ' eksik için aday yok.</div>';
  h += '<div class="satir toplam"><span>Toplam aylık maliyet</span><b>' + tl(P.toplam) + '</b></div>' + giderOzet(P.toplam) + (S.para < P.toplam ? '<div class="alt kotu">Kasada bu kişilerin bir aylık maaşı yok (' + tl(S.para) + '). Maaş günü sıkışabilir.</div>' : '') +
    '<div class="alt">Her eksik için en uygun aday (tecrübe/maliyet) seçildi. Maaşlar ay sonu ödenir.</div>' +
    '<div class="butonlar"><button class="btn" data-act="iadoldoniptal">Vazgeç</button>' + (P.plan.length ? '<button class="btn birincil" style="flex:1" data-act="iadoldoruygula">' + P.plan.length + ' kişiyi işe al</button>' : '') + '</div></div></div>';
  return h;
}
function iaModalIc() {
  const D = iaDurum(), v = iaVeri();
  if (!D.rol) D.rol = D.grup === 'yon' ? 'tum' : v.E.length ? v.E[0].rol : 'operator';
  if (D.rolV) { D.vard = D.rolV; D.rolV = null; }
  const roller = iaRolListe(v), onerilen = iaOnerilen(v);
  let L = iaSirala(iaFiltreli(v, D), D.sirala);
  let h = '<div class="ia-chips ia-grup">' + iaChip('iagrup', 'data-g="adaylar"', 'Adaylar', D.grup !== 'yon') + iaChip('iagrup', 'data-g="yon"', 'Yöneticiler', D.grup === 'yon') + '</div>';
  if (D.grup !== 'yon') h += iaOzetKart(v, D);
  if (D.grup !== 'yon' && v.yetki.acik) h += '<div class="alt ia-mudur">Müdür eksikleri kendisi dolduruyor (bütçe: ' + tl(v.yetki.butce) + '/ay, bu ay kalan ' + tl(Math.max(0, v.yetki.kalan)) + ').</div>';
  h += '<div class="ia-chips ia-iki">' + roller.map(r => { const yg = D.grup === 'yon', n = r.k === 'tum' ? v.L.filter(c => (c.grup === 'yon') === yg && !c.kilit).length : v.L.filter(c => !c.kilit && (c.rol === r.k || (r.k === 'ayar' && c.rol === 'operator'))).length; return iaChip('iarol', 'data-r="' + r.k + '"', r.ad + (n ? ' ' + n : ''), D.rol === r.k); }).join('') + '</div>';
  if (subeVar()) h += '<div class="ia-chips ia-iki">' + S.subeler.liste.map(b => iaChip('iatesis', 'data-t="' + b.id + '"', subeAd(b.id), D.tesis === b.id)).join('') + '</div>';
  h += '<div class="ia-chips ia-iki">' + (D.grup === 'yon' ? '' : iaChip('iavard', 'data-v="gunduz"', 'Gündüz', D.vard !== 'gece') + iaChip('iavard', 'data-v="gece"', 'Gece', D.vard === 'gece') + '<i class="ia-ayrac"></i>') + IA_SIRALAR.map(([k, a]) => iaChip('iasirala', 'data-s="' + k + '"', a, D.sirala === k)).join('') + '</div>';
  h += iaYenileSatir(v);
  h += L.length ? '<div class="ia-liste">' + L.map(c => iaKart(c, v, D, onerilen[c.rol] === c)).join('') + '</div>' : '<div class="bos-mesaj">Bu rolde şu an aday yok.' + (iaYenileSatir(v) ? '' : '') + '</div>';
  return h;
}
// Modal kutusu + (varsa) alttan açılan panel
function iaModal() {
  const D = iaDurum(), icerik = iaModalIc(), v = iaVeri();
  let ust = '';
  if (D.onay) ust = iaDoldurOnay(v, D);
  else if (D.secili) { const c = v.L.find(x => iaKey(x) === D.secili); if (c) ust = iaDetay(c, v, D); else D.secili = null; }
  return '<div class="modal-kutu ia-kutu" data-act="modalic"><div class="modal-bas"><h3>İşe al</h3><button class="kapat" data-act="modalkapat" aria-label="Kapat">' + ik('kapat') + '</button></div><div class="modal-ic">' + icerik + '</div></div>' + ust;
}
// Personel ekranındaki tek giriş düğmesi
function iaGirisDugmesi() {
  let n = 0; try { n = iaEksikler().reduce((t, e) => t + e.n, 0); } catch (e) { n = 0; }
  return '<div class="butonlar ia-giris"><button class="btn birincil" style="flex:1" data-act="isealim">İşe al' + (n ? ' · ' + n + ' eksik' : '') + '</button></div>';
}
const ISEALIM_EYLEM = {
  isealimsube: d => { const D = iaDurum(); D.tesis = d.s; D.grup = 'yon'; D.rol = 'sm'; D.secili = null; D.onay = false; UI.modal = { tip: 'isealim' }; },
  iagrup: d => { const D = iaDurum(); D.grup = d.g; D.rol = null; D.secili = null; },
  isealim: d => { const D = iaDurum(); D.tesis = iaCur(); D.grup = d && d.g === 'yon' ? 'yon' : 'adaylar'; D.rol = d && d.rol || null; D.secili = null; D.onay = false; UI.modal = { tip: 'isealim' }; },
  iarol: d => { const D = iaDurum(); D.rol = d.r; if (d.v) D.vard = d.v; D.secili = null; },
  iatesis: d => { const D = iaDurum(); D.tesis = d.t; D.secili = null; D.rol = null; },
  iavard: d => { iaDurum().vard = d.v; },
  iasirala: d => { iaDurum().sirala = d.s; },
  iasec: d => { iaDurum().secili = d.k; iaDurum().hireOnay = null; },
  iadetaykapat: () => { iaDurum().secili = null; },
  iahire: d => {
    const D = iaDurum(), v = iaVeri(), c = v.L.find(x => iaKey(x) === D.secili);
    if (!c) { D.secili = null; return; }
    if (c.kilit) return;
    if (c.engel && iaIc(c.tesis, c.engel)) return;   // neden ekranda yazılı, düğme pasif
    if (d.v === 'gece' && c.vard && !c.vardiyaKendi && !v.gece) { toast('Gece vardiyası için önce vardiya sorumlusu gerekir.', 'uyari'); return; }
    if (S.para < c.maas && !d.onay) { D.hireOnay = iaKey(c); return; }   // 1 maaşlık para yoksa onay
    D.hireOnay = null;
    if (iaHire(c, d.v)) { D.secili = null; kaydet(); }
  },
  iahireiptal: () => { iaDurum().hireOnay = null; },
  iadoldur: () => { iaDurum().onay = true; },
  iadoldoniptal: () => { iaDurum().onay = false; },
  iadoldoruygula: () => iaDoldurUygula(),
};

// Eski bölümlerde yönetici işe alımı yerine tek ekrana yönlendirme satırı
const iaYonDugme = (rol, metin) => '<div class="satir" style="flex-wrap:wrap"><span>' + metin + '</span><button class="btn kucuk birincil" data-act="isealim" data-g="yon" data-rol="' + rol + '">İşe al ekranı</button></div>';
