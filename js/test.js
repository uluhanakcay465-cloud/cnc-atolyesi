'use strict';
/* =====================================================================
   test.js — Gizli test menüsü (geliştirme için).
   Açılış ekranında oyun adına 5 kez hızlı dokununca açılır. Kapatmak için
   data.js'deki TEST_MENUSU_ACIK = false yap (bu dosya ve ui.js'deki test parçaları devre dışı kalır).
   ===================================================================== */

const TEST_SENARYOLAR = {
  karar:  { ad: 'Büyüme kararından başla', aciklama: '176. gün, ₺150.000, itibar 60, 3 makine, 4 operatör, 1 stajyer, vardiya sorumlusu, düzenli müşteriler. Karar ekranı açılır.' },
  sanayi: { ad: 'Sanayi sitesinden başla', aciklama: 'Taşınılmış, 8 makine yeri, 4 makine, ₺400.000.' },
  sube:   { ad: 'Şube açma aşamasından başla', aciklama: 'Sanayi Sitesi, 4 makine, ₺6.000.000, itibar 82, ISO 9001 var: Ofis > Şubeler hazır.' },
  anadolu: { ad: 'Anadolu Tezgâh aşamasından başla', aciklama: 'Sanayi Sitesi, hassas bölüm, 5 eksen tezgâh, ISO 9001, AR-GE ve tasarım uzmanı, ölçüm odası, ₺30 Mn: marka ihalesi açılır.' },
  anadolu2: { ad: 'Tezgâh üreticisi aşamasından başla', aciklama: 'Anadolu Tezgâh prototipi hazır, montaj hattı ve 2 montajcı kurulu, 3 tezgâh stokta: üretim, satış, fuar ve servis denenir.' },
  osb:    { ad: 'OSB fabrikasından başla', aciklama: 'Sanayi Sitesi son kademe, 20 makine dolu (3 eksen, 5 eksen, köprülü, 2 robotlu), operatörler, ISO 9001, ₺40 Mn: Ofis > Departmanlar > "OSB\'ye taşın" hazır.' },
  dokum:  { ad: 'Dökümhaneden başla',      aciklama: 'Dökümhane kurulu, tüm ekipman ve ekip tam, ₺400.000.' }
};

const testAcik = () => typeof TEST_MENUSU_ACIK !== 'undefined' && TEST_MENUSU_ACIK;

// Test makinesini yerine kur (hazır, bakımlı)
function testMakine(tip, yer) {
  const m = makineOlustur(tip, yer.id, false);
  m.kurulumGunu = 0; m.sonBakim = S.gun - 5;
  S.makineler.push(m); yer.makineId = m.id;
  return m;
}
function testOperator(m, ad, seviye) {
  const sh = sehir();
  const p = personelOlustur(ad, 'Operatör', Math.round(SEVIYE_MAAS[seviye] * sh.maasCarpan / 100) * 100, seviye, sec(['dakik', 'usta', 'dakik']), 70);
  S.personel.push(p);
  if (m) m.operatorId = p.id;
  return p;
}

// OSB testi: Sanayi Sitesi son kademe, 20 makine, ISO 9001, bol para
function osbTestKur() {
  S.sanayi.kademe = 2; S.sanayi.bolumler = { hassas: true }; S.sanayi.trafo = 5; S.sanayi.kompresor = true; S.sanayi.vinc = true;
  while (S.yerler.length < 20) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
  const tipler = ['formosa850','formosa850','formosa850','formosa850','formosa850','formosa850','formosa850','formosa850','takumi32','takumi32','takumi5','takumi5','takumi5','krone5','ponte3020','ponte3020','formosa850','formosa850','formosa850','formosa850'];
  let k = S.makineler.length;
  for (const y of S.yerler) { if (y.makineId) continue; if (k >= 20) break; const m = testMakine(tipler[k], y); testOperator(m, 'Op' + (k + 1), 2); if (k === 16 || k === 17) m.robot = { kurGun: 0, palet: 1, kalan: 100 }; k++; }
  S.kalite.belge.iso9001 = { durum: 'alindi', alis: S.gun, sonGozetim: S.gun }; S.kalite.kitap.iso9001 = { bitis: S.gun };
  S.para = 40000000; S.itibar = 85;
}

function testSenaryoKur(no, sehirId) {
  yeniOyunKur(sehirId);
  S.test = true;
  S.gun = 176; S.saat = AYAR.mesaiBas; S.hiz = 0;
  const sh = sehir();
  while (S.yerler.length < 4) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
  const vm = S.makineler[0];
  vm.sonBakim = S.gun - 3;
  let yerNo = 1;
  const f1 = testMakine('formosa850', S.yerler[yerNo++]);
  const f2 = testMakine('formosa850', S.yerler[yerNo++]);
  // 4 operatör (biri makinesiz yedek), seviye 2-3
  S.personel[0].seviye = 3; S.personel[0].xp = SEVIYE_XP[3];
  testOperator(f1, 'Selim', 2); testOperator(f2, 'Yusuf', 2); testOperator(null, 'Kemal', 1);
  // düzenli müşteriler
  const adlar = [].concat(...Object.values(sh.musteriler)).slice(0, 4);
  adlar.forEach((ad, i) => { S.musteriler[ad] = { teslim: 4 + i * 2, memnun: 80 + i * 5, hassas: 1, kayip: false, kayipGun: 0 }; });
  // 1 stajyer
  if (!S.stajAdaylari.length) stajAdaylariYenile(true);
  const lise = S.stajAdaylari.find(a => a.tur === 'lise') || S.stajAdaylari[0];
  if (lise) stajAl(lise.id);
  // vardiya sorumlusu
  sorumluAdaylariYenile(true);
  if (S.sorumluAdaylari.length) sorumluAl(S.sorumluAdaylari[0].id);
  S.bildirimler = S.bildirimler || [];
  S.itibar = 60; S.para = 150000;
  teklifleriYenile(true);

  if (no === 'karar') {
    S.buyume.bekliyor = true;                          // karar ekranı hemen açılır
  } else if (no === 'sanayi' || no === 'sube' || no === 'anadolu' || no === 'anadolu2' || no === 'osb') {
    S.para = 150000; sanayiTasin();
    S.sanayi.tasinmaBitis = S.gun; S.sanayi.trafo = 1;
    testMakine('formosa850', S.yerler[yerNo++]);       // 4 makine
    testOperator(S.makineler[3], 'Murat', 2);
    S.buyume.bekliyor = false; S.buyume.secim = 'sanayi'; S.buyume.yapilan = ['sanayi'];
    S.para = 400000; S.itibar = 65;
  } else if (no === 'dokum') {
    S.para = 150000; dokumKur();
    const D = S.dokum;
    for (const id in DOKUM_EKIPMAN) D.ekipman[id] = 1;
    D.guvenlik = 1;
    const kadro = { usta: 1, dokumcu: 2, modelci: 1, macaci: 1 };
    for (const rol in kadro) for (let i = 0; i < kadro[rol]; i++) {
      const a = dokumAdayUret(rol);
      D.ekip.push({ id: a.id, ad: a.ad, rol, maas: a.maas, xp: DOKUM_SEVIYE_XP[a.seviye], rapor: 0, sv: a.seviye });
    }
    S.buyume.bekliyor = false; S.buyume.secim = 'dokum'; S.buyume.yapilan = ['dokum'];
    S.para = 400000; S.itibar = 65;
  }
  if (no === 'sube') { S.para = 6000000; S.itibar = 82; S.kalite.belge.iso9001 = { durum: 'alindi', alis: S.gun, sonGozetim: S.gun }; S.kalite.kitap.iso9001 = { bitis: S.gun }; }
  if (no === 'osb') osbTestKur();
  if (no === 'anadolu') atTestKur();
  if (no === 'anadolu2') atTest2Kur();
  adaylariYenile();
  S.hiz = 1;
  bildir('TEST: "' + TEST_SENARYOLAR[no].ad + '" senaryosu hazır.', 'bilgi', false);
  kaydet();
}

// Hileler (sadece test kaydında)
function testHile(tur) {
  if (!testAcik() || !S.test) return;
  if (tur === 'para') { paraEkle(100000); }
  else if (tur === 'para1m') { paraEkle(1000000); }
  else if (tur === 'para5m') { paraEkle(5000000); }
  else if (tur === 'itibar') { S.itibar = sinirla(S.itibar + 10, 0, 100); }
  else if (tur === 'gun1' || tur === 'gun7') {
    const n = tur === 'gun7' ? 7 : 1, hedef = S.gun + n, hiz = S.hiz;
    S.hiz = 0;
    for (let guard = 0; S.gun < hedef && guard < 400 && !S.iflas; guard++) saatIlerlet();
    S.hiz = hiz;
    toast(n + ' gün ilerlendi: gün ' + S.gun, 'bilgi');
  }
  kaydet();
}
