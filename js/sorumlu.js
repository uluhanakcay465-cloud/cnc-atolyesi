/* =====================================================================
   sorumlu.js — Vardiya sorumlusu ve CAM programcısı.
   Sorumlu, oyuncunun koyduğu kurallara göre sipariş alır, işi makineye
   atar, uç değiştirir, teslim eder ve (CAM programcısı yoksa) programı yazar.
   game.js içinden: sorumluSaat(), camciSaat(), sorumluGunluk() çağrılır.
   ===================================================================== */

// Türkçe tamlayan eki: Ali -> Ali'nin, Hasan -> Hasan'ın, Fikret -> Fikret'in, Orhan -> Orhan'ın
function ilgi(ad) {
  const sesli = 'aıoueiöü';
  let son = -1;
  for (let i = ad.length - 1; i >= 0; i--) if (sesli.includes(ad[i].toLowerCase())) { son = i; break; }
  const v = son < 0 ? 'i' : ad[son].toLowerCase();
  const ek = 'aı'.includes(v) ? 'ın' : 'ei'.includes(v) ? 'in' : 'ou'.includes(v) ? 'un' : 'ün';
  return ad + "'" + (sesli.includes(ad[ad.length - 1].toLowerCase()) ? 'n' + ek : ek);
}

// Şu an hangi sorumlunun adına iş yapılıyor (kurallar ve günlük ona göre okunur)
let SR_CUR = null;
const K = () => (SR_CUR && SR_CUR.kurallar) || (SR_CUR && SR_CUR.fm && S.kurallar) || (typeof gunduzSorumlu === 'function' && gunduzSorumlu() && gunduzSorumlu().kurallar) || S.kurallar;
const sorumluMesgul = () => !!(S.sorumlu && S.sorumlu.gorev);
const ekMaas = () => stajyerMaas() + sorumluMaasEf() + camciMaasToplam() + dokumMaas() + ofisMaas() + disHizmetUcret() + yonetimMaas() + kaliteMaas() + subeGiderEk() + fmMaas() + okulGider() + elektrikGider() + isgGider() + gmMaas() + hamzaMaas() + osbSorMaas() + osbAltGider() + dikeyGider() + tezgahGider() + zorlukGider() + harcGider();
const kadroAcik = () => S.makineler.length >= SORUMLU_MIN_MAKINE && S.personel.length >= SORUMLU_MIN_PERSONEL;
const sorumluKarakter = sr => SORUMLU_KARAKTERLER[sr.karakter];
const sorumluHata = sr => SORUMLU_HATA[sr.seviye] * sorumluKarakter(sr).hata * (camcilar().length ? SORUMLU_CAMCILI_HATA : 1);
const sorumluTurOlasiligi = sr => Math.min(1, sorumluKarakter(sr).tur + (camcilar().length ? SORUMLU_CAMCILI_BONUS : 0));

// ---------------------------------------------------------------------
// Adaylar, işe alma
// ---------------------------------------------------------------------
function sorumluAdayUret() {
  const seviye = sec([1, 2, 2, 3, 3, 4]);
  const cam = sec([1, 2, 3, 3, 4, 5]);
  const maas = Math.round(SEVIYE_MAAS[seviye] * SORUMLU_MAAS_CARPAN * (1 + 0.06 * (cam - 3)) * sehir().maasCarpan / 100) * 100;
  return { id: yeniId(), ad: sec(ISIMLER), seviye, cam, karakter: sec(Object.keys(SORUMLU_KARAKTERLER)), maas };
}

function camciAdayUret() {
  const cam = sec([2, 3, 3, 4, 4, 5]);
  const maas = Math.round(SEVIYE_MAAS[cam] * CAMCI_MAAS_CARPAN * sehir().maasCarpan / 100) * 100;
  return { id: yeniId(), ad: sec(ISIMLER), cam, maas };
}

// Kadro şartı sağlanınca adaylar çıkar; sorumlu/CAM programcısı varsa o liste boşalır
function sorumluAdaylariYenile(zorla) {
  if (!kadroAcik()) { S.sorumluAdaylari = []; S.camciAdaylari = []; return; }
  const sure = S.gun - S.sorumluAdayGunu >= SORUMLU_ADAY_GUN;
  const sorumluAlinsin = !S.sorumlu || ikinciAdayAcik();
  if (!zorla && !sure && (S.sorumluAdaylari.length >= 2 || !sorumluAlinsin) && (S.camciAdaylari.length || camFazla())) { yonetimAdaylari(zorla); return; }
  const yenidenSor = sorumluAlinsin && (zorla || sure || S.sorumluAdaylari.length < 2);
  if (!sorumluAlinsin) S.sorumluAdaylari = [];
  else if (yenidenSor) S.sorumluAdaylari = Array.from({ length: rastgeleTam(2, 3) }, sorumluAdayUret);
  if (camFazla()) S.camciAdaylari = [];
  else if (zorla || sure || !S.camciAdaylari.length) S.camciAdaylari = Array.from({ length: rastgeleTam(1, 2) }, camciAdayUret);
  if (zorla || sure || yenidenSor) S.sorumluAdayGunu = S.gun;
  yonetimAdaylari(zorla);
}

function sorumluAl(id) {
  const a = S.sorumluAdaylari.find(x => x.id === id);
  if (!a || (S.sorumlu && S.sorumlu2)) return;
  if (S.sorumlu && !ikinciAdayAcik()) return;
  if (!kadroAcik()) { toast('Önce ' + SORUMLU_MIN_MAKINE + ' makine ve ' + SORUMLU_MIN_PERSONEL + ' personel lazım.', 'uyari'); return; }
  const yeni = { id: a.id, ad: a.ad, seviye: a.seviye, xp: SEVIYE_XP[a.seviye], karakter: a.karakter, cam: a.cam, maas: a.maas, gorev: null, log: [], dun: [], uyari: {}, mesaiAcan: false };
  const ikinci = !!S.sorumlu;
  if (ikinci) { yeni.kurallar = Object.assign({}, S.kurallar); S.sorumlu2 = yeni; S.vard.ters = false; }   // ikinci sorumlu birincinin kurallarıyla başlar
  else S.sorumlu = yeni;
  S.sorumluAdaylari = [];
  bildir((ikinci ? 'İkinci vardiya sorumlusu ' : 'Vardiya sorumlusu ') + a.ad + ' işe başladı (' + SORUMLU_KARAKTERLER[a.karakter].ad + ', CAM ' + a.cam + '/5). Aylık ' + tl(a.maas) + '.' + (ikinci ? ' Her hafta başı gündüz/gece vardiyaları yer değiştirir.' : ' Kurallarını Personel ekranından ayarla.'), 'iyi');
  kaydet();
}

function sorumluCikar(id) {
  const sr = (id && S.sorumlu2 && S.sorumlu2.id === id) ? S.sorumlu2 : S.sorumlu;
  if (!sr) return;
  if (sr.gorev && sr.gorev.tip === 'program') bosYazici(sr.gorev);
  if (sr === S.sorumlu2) S.sorumlu2 = null;
  else { S.sorumlu = S.sorumlu2; S.sorumlu2 = null; if (S.sorumlu && S.sorumlu.kurallar) { S.kurallar = S.sorumlu.kurallar; S.sorumlu.kurallar = null; } }
  S.vard.ters = false;
  if (!S.sorumlu) S.mesai.geceSorumlu = false;
  bildir(sr.ad + ' vardiya sorumluluğundan ayrıldı.', 'bilgi');
  sorumluAdaylariYenile(true);
  kaydet();
}

function camciAl(id, vardiya) {
  const a = S.camciAdaylari.find(x => x.id === id);
  if (!a || camFazla()) return;
  const g = camGerek(), m = camMevcut();
  const v = vardiya || (g.gece > m.gece && g.gunduz <= m.gunduz ? 'gece' : 'gunduz');
  S.camcilar.push({ id: a.id, ad: a.ad, cam: a.cam, maas: a.maas, gorev: null, vardiya: v });
  S.camciAdaylari = S.camciAdaylari.filter(x => x.id !== id);
  bildir((v === 'gece' ? 'Gece ' : 'Gündüz ') + 'CAM programcısı ' + a.ad + ' işe başladı (CAM ' + a.cam + '/5). Aylık ' + tl(a.maas) + '. Vardiyasının programlarını o yazacak.', 'iyi');
  kaydet();
}

function camciCikar(id) {
  const c = camcilar().find(x => x.id === id);
  if (!c) return;
  if (c.gorev) bosYazici(c.gorev);
  S.camcilar = S.camcilar.filter(x => x !== c);
  bildir('CAM programcısı ' + c.ad + ' ayrıldı.', 'bilgi');
  sorumluAdaylariYenile(true);
  kaydet();
}

// Yarım kalan program görevini iptal et: iş yeniden program bekler
function bosYazici(g) {
  const o = aktifSiparis(g.siparisId), m = makineBul(g.makineId);
  if (o && !o.programli) o.makineId = null;
  if (m && o && m.siparisId === o.id && !o.programli) m.siparisId = null;
}

function kuralDegistir(alan, deger, hedef) {
  const k = (hedef === '2' && S.sorumlu2 && S.sorumlu2.kurallar) || S.kurallar;
  if (alan === 'harcamaLimit') { k.harcamaLimit = sinirla(k.harcamaLimit + deger, 0, HARCAMA_LIMIT_MAX); kaydet(); return; }
  if (alan === 'minKar') k.minKar = sinirla(k.minKar + deger, 0, 60);
  else if (alan === 'odeme') k.odeme = deger;
  else if (alan === 'vade') k.vade = deger;
  else if (alan === 'maxPersonel') k.maxPersonel = sinirla((k.maxPersonel || 0) + deger, 0, 80);
  else if (alan === 'personelButce') k.personelButce = sinirla((k.personelButce || 0) + deger, 0, 400000);
  else k[alan] = !k[alan];
  kaydet();
}

// ---------------------------------------------------------------------
// Kurallar: kâr hesabı ve uygunluk
// ---------------------------------------------------------------------
// Tahmini kâr oranı (%): fiyat - malzeme - uç aşınması - işçilik
function teklifKar(t) {
  const mat = t.adet * t.mat * 1.04;
  const ucParca = MATERYALLER[t.malzeme].omurParca * UCLAR.ucuz.omur;
  const uc = t.adet / ucParca * UCLAR.ucuz.fiyat;
  const ortMaas = S.personel.length ? S.personel.reduce((x, p) => x + p.maas, 0) / S.personel.length : SEVIYE_MAAS[1];
  const iscilik = t.adet * t.cycle / REFERANS_HIZ * ortMaas / AYLIK_CALISMA_SAATI;
  return (t.fiyat - mat - uc - iscilik) / t.fiyat * 100;
}

function kuralaUyar(t) {
  const k = K();
  if (t.acil && !k.acil) return false;
  if (k.odeme === 'pesin' ? t.vade !== 0 : t.vade > k.vade) return false;
  if (typeof cekAgirEngel === 'function' && cekAgirEngel(t)) return false;           // bekleyen çek çok: peşin iş tercih edilir
  return teklifKar(t) >= minKarEf(t);
}

// ---------------------------------------------------------------------
// Sorumlunun saatlik çalışması
// ---------------------------------------------------------------------
function sLog(metin, tip, secenek) {
  const sr = SR_CUR || S.sorumlu;
  bildir(metin, tip || 'bilgi', secenek);
  sr.log.push({ gun: S.gun, saat: S.saat, metin });
  if (sr.log.length > SORUMLU_LOG_MAX) sr.log.shift();
}

function sorumluSaat(gece, srArg) {
  const sr = srArg || (gece ? geceSorumlu() : gunduzSorumlu());
  if (!sr) return;
  const once = SR_CUR; SR_CUR = sr;
  try { sorumluSaatIc(sr, gece); } finally { SR_CUR = once; }
}

function sorumluSaatIc(sr, gece) {
  sr.xp += 1;
  if (sr.opHs === S.gun * 100 + S.saat) return;           // bu saat tezgâhta çalışıyor
  if (sr.seviye < MAX_SEVIYE && sr.xp >= SEVIYE_XP[sr.seviye + 1]) {
    sr.seviye++;
    bildir('Sorumlu ' + sr.ad + ' seviye atladı (Seviye ' + sr.seviye + '): daha az hata yapacak.', 'iyi');
  }
  if (sr.gorev && sr.gorev.tip === 'ariza') {              // küçük arızayla uğraşıyor
    const g = sr.gorev, m = makineBul(g.makineId);
    if (!m || m.arizaTur !== 'ariza') { sr.gorev = null; return; }
    if (--g.saat <= 0) arizaCozuldu(sr, m, g);
    return;
  }
  if (gece) {                                             // gece nöbeti: sadece teslim, uç ve arıza
    if (sr.gorev) return;
    sorumluTeslim(sr); sorumluUc(sr);
    if (camciBos()) sorumluIsAta(sr);                    // gece CAM programcısı boştaysa bekleyen işler gece de makineye atanır
    if (K().bakimSorumlu) { sorumluAriza(sr); sorumluBakim(sr); }
    return;
  }
  if (sr.gorev) {                                         // programda: atölye kendi başına
    const g = sr.gorev;
    if (g.tip === 'program' && camciBos()) sorumluIsAta(sr);       // sorumlu programdayken boştaki CAM programcısı beklemesin
    if (!aktifSiparis(g.siparisId) || !makineBul(g.makineId)) { sr.gorev = null; return; }
    if (--g.saat <= 0) programTamam(g, 'Sorumlu ' + sr.ad, () => { sr.gorev = null; sr.programSayisi = (sr.programSayisi || 0) + 1; });
    return;
  }
  sorumluTeslim(sr);
  if (camciBos()) sorumluIsAta(sr);                         // boştaki CAM programcısına bekleyen iş hemen verilir (sorumlunun şansına bırakılmaz)
  if (K().bakimSorumlu) { sorumluAriza(sr); if (sr.gorev) return; sorumluBakim(sr); }   // bakım her saat kontrol edilir: geç kalmaz
  if (!sansli(sorumluTurOlasiligi(sr))) return;
  for (let i = 0; i < sorumluKarakter(sr).islem && !sr.gorev; i++) {
    sorumluUc(sr);
    sorumluKova(sr);
    sorumluSiparis(sr);
    sorumluIsAta(sr);
    sorumluDokum(sr);
  }
}

// Biten (teslim bekleyen) işleri teslim et
function sorumluTeslim(sr) {
  for (const o of S.siparisler.aktif.slice()) {
    if (!o.bitti) continue;
    const m = makineBul(o.makineId), tutar = o.fiyat;
    teslimEt(o, m);
    if (sr) { sr.teslim = (sr.teslim || 0) + 1; sLog('Sorumlu ' + sr.ad + ', ' + o.musteri + ' işini teslim etti: ' + tl(tutar), 'iyi', { grup: 'srteslim', tutar, ad: sr.ad }); }
  }
}

function sorumluUc(sr) {
  for (const m of S.makineler) {
    if (m.arizaTur === 'ariza' || m.durSaat > 0 || S.gun < m.kurulumGunu) continue;
    const gerek = m.arizaTur === 'uc' || (m.siparisId && m.ucOmru < SORUMLU_UC_ESIK);
    if (!gerek) continue;
    const tur = S.stok[m.ucTur] > 0 ? m.ucTur : Object.keys(UCLAR).find(t => S.stok[t] > 0);
    if (!tur) {
      if (sr.uyari[m.id] !== S.gun) {
        sr.uyari[m.id] = S.gun;
        sLog('Sorumlu ' + sr.ad + ': ' + m.ad + ' ucu bitti ama stokta uç yok. Mağaza\'dan uç al!', 'kotu', 1);
      }
      continue;
    }
    S.stok[tur]--;
    m.ucOmru = 100; m.ucTur = tur; m.arizaTur = null;
    m.durSaat = 1; m.durSebep = 'Uç değişiyor';
    sr.ucDegisim = (sr.ucDegisim || 0) + 1;
    sLog('Sorumlu ' + sr.ad + ', ' + m.ad + ' ucunu değiştirdi.', 'bilgi', { grup: 'sruc', ad: sr.ad });
  }
}

function sorumluKova(sr) {
  if (!K().kovaStajyer || S.kova < STAJ_KOVA_ESIK * kovaKapasite()) return;
  const st = S.stajyerler.find(x => x.tur === 'lise' && stajIsbasi(x));
  if (!st) return;
  const kazanc = Math.round(S.kova * AYAR.kovaKgFiyat);
  paraEkle(kazanc); S.kova = 0;
  sr.kova = (sr.kova || 0) + 1;
  sLog('Sorumlu ' + sr.ad + ' kovayı stajyer ' + st.ad + "'e boşalttırdı: " + tl(kazanc) + ' hurda geliri.', 'bilgi');
}

const makineMusait = m => !m.atRezerve && !m.siparisId && !m.arizaTur && !m.durSaat && S.gun >= m.kurulumGunu && (robotMu(m) || !!(personelBul(m.operatorId) || (geceAcikMi() && personelBul(m.geceOperatorId))));

// Müşteri ile pazarlık: sorumlunun seviyesi ve karakteri başarıyı etkiler
function sorumluPazarlik(sr, t) {
  t.pazarlik = true;
  const yuzde = rastgeleTam(10, 20);
  const ihtimal = sinirla(0.45 + S.itibar * 0.004 + sehir().pazarlik + satisPazarlikEk() - (yuzde - 15) * 0.02 + (sr.seviye - 3) * 0.04 + sorumluKarakter(sr).pazarlik, 0.05, 0.92);
  if (sansli(ihtimal)) {
    t.fiyat = Math.round(t.fiyat * (1 + yuzde / 100) / 10) * 10;
    sr.pazarlik = (sr.pazarlik || 0) + 1; if (sr.fm) fmSay(sr, 'pazarlik');
    sLog(unvanAd(sr) + ' ' + sr.ad + ', ' + t.musteri + ' ile pazarlık yaptı: %' + yuzde + ' fazlasını kopardı.', 'iyi');
  } else if (sansli(0.35)) {
    S.siparisler.teklif = S.siparisler.teklif.filter(o => o.id !== t.id);
    sLog(unvanAd(sr) + ' ' + sr.ad + ' pazarlıkta ısrar etti, ' + t.musteri + ' kalkıp gitti.', 'uyari', 0);
  }
}

// Tezgâh türü boşa çıkıyorsa kâr şartı gevşer (boş tezgâh kâr getirmez): kuyruk <0,5 gün -10, <1,5 gün -5 puan (en az %5)
function minKarEf(t) {
  const q = turKuyruk()[turSecim(t)], k = K();
  const gevsek = q === undefined ? 0 : q < 0.5 ? 10 : q < 1.5 ? 5 : 0;
  return Math.max(Math.min(5, k.minKar), k.minKar - gevsek);
}
function sorumluSiparis(sr, fmCagri) {
  const fmu = fabrikaMuduru();
  if (fmu && (sr !== fmu || !fmCagri)) return;            // fabrika müdürü varsa teklif ve pazarlığı yalnızca o yapar
  if (S.siparisler.aktif.filter(x => !x.projeId && !x.paket && !seriHazirBekler(x)).length >= aktifLimit()) return;
  // Makine türü kapasitesi: dolu türe iş alma (not düş, karar patrona kalsın); az dolu türleri tercih et
  const kq = turKuyruk();
  for (const t of S.siparisler.teklif) {
    const T = turSecim(t, kq);
    if (kq[T] !== undefined && kq[T] >= TUR_KUYRUK_GUN) {
      const metin = TUR_AD[T] + ' ' + Math.ceil(kq[T]) + ' gün dolu, kabul edersek gecikme riski var';
      if (!t.turNot) sLog(unvanAd(sr) + ' ' + sr.ad + ': ' + ilgi(t.musteri) + ' ' + t.parca + ' için ' + metin + '. Karar sende.', 'bilgi', { sev: 0, popup: false });
      t.turNot = metin;
    } else delete t.turNot;
  }
  const turOnce = t => { const q = kq[turSecim(t, kq)]; return q === undefined || q < 1.5 ? 0 : q < 3.5 ? 1 : 2; };
  const kilitsiz = () => S.siparisler.teklif.filter(t => !sertifikaKilitli(t) && !t.turNot && seriOtoKabul(t));

  // Tecrübesiz sorumlu arada kurala uymayan iş alır
  if (sansli(sorumluHata(sr))) {
    const kotu = kilitsiz().filter(t => !kuralaUyar(t));
    if (kotu.length) {
      const t = sec(kotu);
      sorumluKabul(sr, t, true);
      return;
    }
  }
  // Pazarlık: kâr kuralının biraz altında kalan ya da kuralı zor geçen teklif için (pazarlıkçı daha sık dener)
  const k = K();
  const digerUyar = t => !(t.acil && !k.acil) && (k.odeme === 'pesin' ? t.vade === 0 : t.vade <= k.vade);
  const uyanlar = () => kilitsiz().filter(kuralaUyar);
  const hedef = kilitsiz().filter(t => !t.pazarlik && digerUyar(t) && teklifKar(t) >= k.minKar - 12).sort((a, b) => teklifKar(b) - teklifKar(a))[0];
  if (hedef && (teklifKar(hedef) < k.minKar + 8 || sansli(0.12 + sorumluKarakter(sr).pazarlik))) sorumluPazarlik(sr, hedef);
  // Tesis büyüdükçe bir saatte birden çok teklif alınır (20 makinede 3); kapasite kuyruğu (turKuyruk) yine sınırlar
  const kabulMax = 1 + Math.floor(S.makineler.length / 10);
  for (let i = 0; i < kabulMax; i++) {
    const kq2 = i ? turKuyruk() : kq;
    const oncekiN = S.siparisler.aktif.length;
    const en = uyanlar().filter(t => { const q = kq2[turSecim(t, kq2)]; return q === undefined || q < TUR_KUYRUK_GUN; }).sort((a, b) => (turOnce(a) - turOnce(b)) || (teklifKar(b) - teklifKar(a)))[0];
    if (!en) break;
    sorumluKabul(sr, en, false);
    if (S.siparisler.aktif.length === oncekiN) break;
  }
}

function sorumluKabul(sr, t, kotu) {
  const kar = Math.round(teklifKar(t));
  const adSonu = (t.vade === 0 ? 'peşin' : t.vade + ' gün çek') + ', tahmini kâr %' + kar;
  const onceki = S.siparisler.aktif.length;
  siparisKabul(t.id, true);
  if (S.siparisler.aktif.length === onceki) return;       // alınamadı
  sr.kabul = (sr.kabul || 0) + 1;
  if (sr.fm) fmSay(sr, 'kabul'); if (sr.fm) fmSay(sr, 'tutar', t.fiyat);
  if (kotu) {
    sr.hata = (sr.hata || 0) + 1;
    sLog(unvanAd(sr) + ' ' + sr.ad + ', ' + ilgi(t.musteri) + ' işini aldı: ' + tl(t.fiyat) + ' (' + adSonu + '). Kurallara uymuyordu, yanlış karar!', 'uyari');
  } else {
    sLog(unvanAd(sr) + ' ' + sr.ad + ', ' + ilgi(t.musteri) + ' işini aldı: ' + tl(t.fiyat) + ' (' + adSonu + ')', 'iyi', { grup: 'sraldi', tutar: t.fiyat, ad: unvanAd(sr) + ' ' + sr.ad });
  }
}

// Boş makineye iş ata ve programı başlat
// Bir çağrıda, boşta bekleyen her CAM programcısına iş atanır (eskiden saatte tek iş atanıyordu; iş birikip tezgâhlar boş kalıyordu)
function sorumluIsAta(sr) {
  const say = () => S.siparisler.aktif.filter(o => o.makineId).length;
  for (let i = 0; i < 8; i++) {
    const n = say();
    sorumluIsAta1(sr);
    if (sr.gorev || say() <= n) break;
  }
}
function sorumluIsAta1(sr) {
  seriOnHazirlik();                                        // fikstürsüz seri işlere fikstür yaptır
  const musait = S.makineler.filter(makineMusait);
  const isler = S.siparisler.aktif.filter(o => !o.makineId && !seriFiksturEngeli(o) && seriUretimGerek(o) && musait.some(m => makineUygunIs(m, o))).sort((a, b) => ((b.savDur || b.kesDur) ? 1 : 0) - ((a.savDur || a.kesDur) ? 1 : 0) || a.sonGun - b.sonGun);   // duraklatılmış savunma işi önce
  if (!musait.length || !isler.length) return;
  const es = isMakineEsle(musait, isler);                  // 5 eksen işi önce 5 eksen makineye; tam uyum yoksa 3 eksen işi üst makineye
  if (!es) return;
  const o = es.o;
  musait.splice(0, musait.length, ...es.adaylar);
  if (o.savDur || o.kesDur) { programAta(musait[0], o, null); return; }   // duraklatılmış savunma işi: program yeniden yazılmaz, kaldığı yerden sürer
  // Programı kim yazacak?
  let yazici = camciSec();
  if (!yazici && !K().programSorumlu && camAltYazici(musait, o, isler)) return;          // usta operatör ya da dış CAM bürosu
  if (!yazici && camcilar().some(c => camVardiya(c) === suCamVardiya()) && !(K().programSorumlu && musait.length)) return;
  if (!yazici && geceSaatiMi() && !K().programSorumlu) return;                          // gece programcısı yok: iş gündüze kalır
  if (yazici) { /* CAM programcısı yazar */ }   // CAM programcısı meşgul: kural izin verir ve boş tezgâh bekliyorsa sorumlu yardım eder
  else if (K().programSorumlu) yazici = sr;
  else {                                                   // patronun onayına bırak
    if (!o.onayBekler) { o.onayBekler = true; sLog('Sorumlu ' + sr.ad + ': ' + o.parca + ' için program patronun onayını bekliyor. Makineye program yükle.', 'bilgi', 1); }
    return;
  }
  // Gereğinden yetenekli tezgâh (3+2 / 5 eksen) sıradan işe en son verilir; önce en hızlı uygun tezgâh
  musait.sort((a, b) => (isFazla(a, o) - isFazla(b, o)) || (makineDef(b).hiz * b.carp.hiz - makineDef(a).hiz * a.carp.hiz));
  seriMakineSirala(musait, o);                             // seri iş önce robot hücreli makineye
  let m = musait[0];
  if (sansli(sorumluHata(sr))) {                           // yanlış planlama: iş yavaş makineye gider, kurulum zaman kaybettirir
    m = musait[musait.length - 1];
    m.durSaat = 2; m.durSebep = 'Yanlış kurulum';
    sr.hata = (sr.hata || 0) + 1;
    sLog('Sorumlu ' + sr.ad + ' ' + o.parca + ' işini yanlış planladı: ' + m.ad + ' 2 saat boşa kurulum yaptı.', 'uyari');
  }
  programAta(m, o, yazici === sr ? { kim: 'sorumlu', sr } : { kim: 'camci', c: yazici });
}

// Program kütüphanesi: son 90 günde yazılmış aynı parçanın programı yarı sürede hazırlanır (eski kayıtlar günlük temizlenir)
function progKutupTemizle() { const k = S.progKutup; if (!k) return; for (const a in k) if (S.gun - k[a] > PROG_KUTUP_GUN) delete k[a]; }
function progKutupCarpan(o) {
  S.progKutup = S.progKutup || {};
  const son = S.progKutup[o.parca];
  S.progKutup[o.parca] = S.gun;
  return (son !== undefined && S.gun - son <= PROG_KUTUP_GUN) ? PROG_KUTUP_CARPAN : 1;
}
// Ortak: programı (sorumlu ya da CAM programcısı) yazmaya başlat
function programAta(m, o, y) {
  if (o.kesDur) { e5Devam(m, o); return; }                 // 5 eksen önceliği için duraklatılmış iş: program yeniden yazılmaz
  if (!o.atamaGun) {                                    // kuyrukta bekleme istatistiği (kabulden ilk makineye atamaya, tür bazında)
    o.atamaGun = S.gun;
    if (o.kabulGun !== undefined) { const T = isTur(o), I = S.istat; I.bekToplam = I.bekToplam || {}; I.bekSay = I.bekSay || {}; I.bekToplam[T] = (I.bekToplam[T] || 0) + (S.gun - o.kabulGun); I.bekSay[T] = (I.bekSay[T] || 0) + 1; }
  }
  if (o.savDur) { savunmaDevamEt(m, o); return; }
  m.siparisId = o.id; o.makineId = m.id; o.programli = false; o.onayBekler = false;
  const cc = y.kim === 'camci' ? (y.c || camciSec()) : null;
  if (y.kim === 'camci' && !cc) { m.siparisId = null; o.makineId = null; return; }
  const camSeviye = cc ? cc.cam : y.kim === 'usta' ? 3 : y.kim === 'buro' ? 4 : y.sr.cam;
  const geceYavas = (y.kim === 'sorumlu' && geceSaatiMi() && camGerek().gece > 0) ? 1.4 : 1;           // gece programcısı yokken sorumlu yavaş yazar
  const pk = progKutupCarpan(o), ars = progArsivVar(o);                                    // arşivde varsa program 1 saatte yüklenir
  let sure = Math.max(1, Math.round(o.prog * camCarpani() * camSevSure(camSeviye, !!cc) * camYazCarpan(pk < 1) * geceYavas * pk * (y.kim === 'usta' ? CAM_USTA.yavas : 1)));
  if (ars) sure = Math.min(sure, CAM_ARSIV_SAAT);
  if (y.kim === 'buro') sure = CAM_BURO.saat;
  else camYukEkle(sure);
  const hata = !ars && y.kim !== 'buro' && sansli(CAM_HATA[camSeviye] * (y.kim === 'camci' ? CAMCI_HATA_CARPAN : 1));
  const g = { tip: 'program', saat: sure, toplam: sure, makineId: m.id, siparisId: o.id, hata };
  if (y.kim === 'usta') {
    m.ustaProg = g;
    sLog('Usta ' + y.p.ad + ' ' + o.parca + ' programını tezgâhta yazıyor (' + progYaz(sure) + ').', 'bilgi');
  } else if (y.kim === 'buro') {
    g.bit = camMutlak() + CAM_BURO.saat; m.buroProg = g;
    sLog(o.parca + ' programı dış CAM bürosuna verildi (' + tl(camBuroUcret(o)) + ', 1 gün).', 'bilgi');
  } else if (y.kim === 'camci') {
    cc.gorev = g;
    bildir('CAM programcısı ' + cc.ad + ' ' + o.parca + ' programını yazıyor (' + progYaz(sure) + ').', 'bilgi');
    if (SR_CUR || S.sorumlu) (SR_CUR || S.sorumlu).log.push({ gun: S.gun, saat: S.saat, metin: o.parca + ' işini ' + m.ad + "'e atadı, CAM programcısı " + cc.ad + ' program yazıyor.' });
  } else {
    y.sr.gorev = g;
    sLog('Sorumlu ' + y.sr.ad + ' programda, atölye kendi başına. (' + o.parca + ', ' + progYaz(sure) + ')', 'bilgi');
  }
}

function programTamam(g, kim, bitir) {
  bitir();
  const o = aktifSiparis(g.siparisId), m = makineBul(g.makineId);
  if (!o || !m) return;
  o.programli = true; if (o.seri) o.seriProg = true;
  malzemeGecikme(m, o); tasarimRevizyon(m, o);
  if (g.hata) o.ilkHurda = true; else progArsivEkle(o);
  bildir(kim + ' ' + o.parca + ' programını bitirdi. ' + m.ad + ' işe başlıyor.' + (g.hata ? ' (Programda hata olabilir.)' : ''), 'iyi', false);
  if ((SR_CUR || S.sorumlu) && kim.indexOf('Sorumlu') === 0) (SR_CUR || S.sorumlu).log.push({ gun: S.gun, saat: S.saat, metin: o.parca + ' programı bitti, ' + m.ad + ' başladı.' });
}

// CAM programcısı saatlik çalışması
function camciSaat(gece) {
  if (!gece) camBekSay();
  camUstaSaat(gece); if (!gece) camBuroSaat();
  for (const c of camcilar()) {
    if (!c.gorev || (camVardiya(c) === 'gece') !== !!gece) continue;
    const g = c.gorev;
    if (!aktifSiparis(g.siparisId) || !makineBul(g.makineId)) { c.gorev = null; continue; }
    g.saat -= haftaDenge(gece);
    if (g.saat <= 0) programTamam(g, 'CAM programcısı ' + c.ad, () => { c.gorev = null; });
  }
}

// ---------------------------------------------------------------------
// Günlük işler (yeniGun içinden)
// ---------------------------------------------------------------------
function sorumluGunluk() {
  const sr = fabrikaMuduru() || gunduzSorumlu();
  for (const x of sorumlular()) { x.dun = x.log; x.log = []; x.dunGun = S.gun - 1; }
  if (sr) {
    SR_CUR = sr;
    // teslim tarihi yaklaşınca (izinliyse) akşam mesaisi
    const risk = S.siparisler.aktif.some(o => o.makineId && !o.bitti && o.sonGun - S.gun <= 1);
    if (K().mesai && risk && !S.mesai.acik) {
      S.mesai.acik = true; sr.mesaiAcan = true;
      sLog('Sorumlu ' + sr.ad + ', teslim yaklaştığı için akşam mesaisini açtı.', 'bilgi');
    } else if (sr.mesaiAcan && S.mesai.acik && (!risk || !K().mesai)) {
      S.mesai.acik = false; S.mesai.patron = false; sr.mesaiAcan = false;
      sLog('Sorumlu ' + sr.ad + ' akşam mesaisini kapattı: acil iş kalmadı.', 'bilgi');
    }
    SR_CUR = null;
  } else {
    sorumluTeslim(null);                                    // sorumlu yoksa bekleyen teslimler gün başında çıkar
  }
  sorumluAdaylariYenile(false);
}

// ---------------------------------------------------------------------
// Bakım ve arıza yönetimi
// ---------------------------------------------------------------------
const gorevAdi = sr => sr.gorev ? (sr.gorev.tip === 'ariza' ? 'Arıza gideriyor' : 'Programda') : 'Atölyede';

// Bakım gününe yaklaşan makineyi boş anında (iş bitince ya da makine boşken) bakıma alır
function sorumluBakim(sr) {
  for (const m of S.makineler) {
    if (m.arizaTur || m.durSaat > 0 || S.gun < m.kurulumGunu) continue;
    const kalan = bakimKalan(m);
    if (kalan > BAKIM_ONCE_GUN) continue;
    const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
    const musait = !o || o.bitti;
    if (!musait && kalan >= BAKIM_ZORLA_GUN) continue;      // iş sürüyor: boş anı bekle
    const ucret = makineDef(m).bakimUcret;
    if (S.para < ucret) continue;
    paraEkle(-ucret);
    m.sonBakim = S.gun; m.ekAsinma = 0; m.durSaat = 2; m.durSebep = 'Bakımda';
    sr.bakim = (sr.bakim || 0) + 1;
    sLog('Sorumlu ' + sr.ad + ', ' + ilgi(kisaAd(m)) + ' bakımını ' + (musait ? 'boş anına denk getirip' : 'gecikince işi durdurup') + ' yaptırdı: ' + tl(ucret), 'bilgi');
  }
}

// Arızalı makineye bakar: küçükse kendisi çözer, büyükse harcama sınırına göre servisi çağırır ya da onay ister
function sorumluAriza(sr) {
  if (typeof arizaKarar === 'function') return;            // v117: tamirler tamir.js'te kendiliğinden başlar (limit üstü kararı oyuncuya)
  const kr = sorumluKarakter(sr);
  for (const m of S.makineler) {
    if (m.arizaTur !== 'ariza' || m.servisBitis || m.durSaat > 0) continue;
    m.farkSaat = (m.farkSaat || 0) + 1;
    if (m.farkSaat <= kr.fark) continue;                    // gevşek sorumlu arızayı geç fark eder
    const det = m.arizaDetay || { ad: 'Arıza', buyuk: false, ucret: Math.round(makineDef(m).onarimUcret * ARIZA_KUCUK_UCRET / 10) * 10 };
    const kisa = kisaAd(m);
    if (!det.buyuk) {
      const cozer = !sansli(ARIZA_COZEMEME[sr.seviye] * (1 + (kr.hata - 1) * 0.4));   // karakter etkisi hafifletilmiş
      sr.gorev = { tip: 'ariza', makineId: m.id, saat: ARIZA_COZME_SAAT[sr.seviye], coz: cozer };
      sLog('Sorumlu ' + sr.ad + ', ' + ilgi(kisa) + ' "' + det.ad + '" arızasına bakıyor, atölye kendi başına.', 'bilgi');
      return;
    }
    if (det.ucret <= K().harcamaLimit && S.para >= det.ucret) {
      servisCagir(sr, m, det, 'Sorumlu ' + sr.ad + ', ' + ilgi(kisa) + ' ' + det.ad + ' için servisi çağırdı');
      continue;
    }
    if (m.onayGun !== S.gun && !S.olaylar.some(o => o.tip === 'servis' && o.makineId === m.id)) {
      m.onayGun = S.gun;
      S.olaylar.push({ tip: 'servis', makineId: m.id });
      sLog('Sorumlu ' + sr.ad + ': ' + ilgi(kisa) + ' ' + det.ad + ' için servis ' + tl(det.ucret) + ' istiyor, onayını bekliyor.', 'uyari', { sev: 2, popup: false });
    }
  }
}

function servisCagir(sr, m, det, mesaj) {
  paraEkle(-det.ucret);
  m.arizaTur = null; m.arizaDetay = null; m.durSaat = 4; m.durSebep = 'Servis çalışıyor';
  if (sr) { sr.ariza = (sr.ariza || 0) + 1; sLog(mesaj + ': ' + tl(det.ucret), 'bilgi'); }
  else bildir(mesaj + ': ' + tl(det.ucret), 'bilgi');
}

function arizaCozuldu(sr, m, g) {
  sr.gorev = null;
  const det = m.arizaDetay || { ad: 'Arıza', ucret: Math.round(makineDef(m).onarimUcret * ARIZA_KUCUK_UCRET / 10) * 10 };
  if (g.coz) {
    m.arizaTur = null; m.arizaDetay = null; m.durSaat = 0;
    sr.ariza = (sr.ariza || 0) + 1;
    sLog('Sorumlu ' + sr.ad + ', ' + ilgi(kisaAd(m)) + ' "' + det.ad + '" arızasını kendisi çözdü.', 'iyi');
  } else if (S.para >= det.ucret) {
    servisCagir(sr, m, det, 'Sorumlu ' + sr.ad + ' ' + ilgi(kisaAd(m)) + ' "' + det.ad + '" arızasını çözemedi, servisi çağırdı');
    m.durSaat = 3;
  } else {
    sLog('Sorumlu ' + sr.ad + ' ' + ilgi(kisaAd(m)) + ' arızasını çözemedi, servise verecek para yok!', 'kotu', { git: { sekme: 'atolye' } });
  }
}

// Onay penceresinin kararı: 'onay' | 'ucuz' | 'bekle'
function servisKarar(makineId, secim) {
  const m = makineBul(makineId);
  if (!m || m.arizaTur !== 'ariza' || !m.arizaDetay) return;
  const det = m.arizaDetay, sr = gunduzSorumlu(), kisa = kisaAd(m);
  if (secim === 'onay') {
    if (S.para < det.ucret) { toast('Kasada ' + tl(det.ucret) + ' yok.', 'uyari'); return; }
    servisCagir(sr, m, det, 'Servis onaylandı: ' + ilgi(kisa) + ' ' + det.ad);
  } else if (secim === 'ucuz') {
    const ucret = Math.round(det.ucret * UCUZ_SERVIS_UCRET / 50) * 50;
    if (S.para < ucret) { toast('Kasada ' + tl(ucret) + ' yok.', 'uyari'); return; }
    paraEkle(-ucret);
    m.servisBitis = S.gun + UCUZ_SERVIS_GUN;
    bildir('Ucuz servis arandı: ' + ilgi(kisa) + ' ' + det.ad + ' için ' + tl(ucret) + ', ' + UCUZ_SERVIS_GUN + ' gün sonra gelecek.', 'bilgi');
  } else {
    bildir(ilgi(kisa) + ' ' + det.ad + ' için karar bekleniyor, makine duruyor.', 'uyari', false);
  }
  kaydet();
}
