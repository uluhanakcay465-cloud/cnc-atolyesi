// =====================================================================
// KALİTE: belgeler (ISO 9001, IATF 16949, AS9100, Savunma), hazırlık puanı, denetimler,
// gözetim, müşteri denetimi ve kalite kadrosu. Belgeler tamamen bu bölümün işidir;
// AR-GE sadece hazırlığı kolaylaştıran teknolojiler verir (ölçüm odası, yazılım, izlenebilirlik).
// =====================================================================
const KALITE_ISIMLER = ['Selin', 'Burak', 'Derya', 'Kemal', 'Nilay', 'Orhan', 'Pınar', 'Sedat', 'Tuğba', 'Volkan'];

function kaliteVarsayilan() {
  return {
    kadro: { sorumlu: null, muhendis: null, teknisyen: null, mudur: null, raporcu: null },   // {ad, maas}
    belge: {},            // id -> {durum:'alindi'|'uyari'|'duzeltme'|'askida', alis, sonGozetim, bitis, bulgu:[sartId]}
    kitap: {},            // belge id -> {bitis}
    danis: {},            // belge id -> gün
    basvuru: null,        // {belge, tarih}
    gozetim: null,        // {belge, tarih, haberli}
    bekle: {},            // belge id -> bu güne kadar tekrar başvuru yok
    olcum: -9999, izle: false, guv: false, arsiv: false, kamera: false,
    egit: {}, sorus: {}, sorusBitis: 0,
    sonKaza: -9999, bugunKaza: false,
    hurdaOran: 0.05, son: { parca: 0, hurda: 0 },
    musteri: {}, musteriRed: {},
    kapsam: {}, kapsamSon: {}, kapsamUyari: {}, sonKazaS: {}, subeDen: [],      // şube kapsam genişletme / savunma tesis denetimleri: {tur, sube, tarih}
    goc: false
  };
}

// Eski kayıt: AR-GE'de alınmış sertifikalar belge sayılır, araştırma silinir
function kaliteYukle() {
  const v = kaliteVarsayilan();
  S.kalite = Object.assign(v, S.kalite);
  S.kalite.kadro = Object.assign(v.kadro, S.kalite.kadro);
  const K = S.kalite;
  const A = S.ofis && S.ofis.arge;
  if (A && !K.goc) {
    const ver = (id) => { K.belge[id] = { durum: 'alindi', alis: S.gun, sonGozetim: S.gun }; K.kitap[id] = { bitis: S.gun }; };
    if (A.biten.iso9001) ver('iso9001');
    if (A.biten.otosert) { if (!K.belge.iso9001) ver('iso9001'); ver('iatf'); }
    if (A.biten.havasert) { if (!K.belge.iso9001) ver('iso9001'); ver('as9100'); ver('savunma'); }
    for (const id of ['iso9001', 'otosert', 'havasert']) delete A.biten[id];
    if (A.aktif && ['iso9001', 'otosert', 'havasert'].indexOf(A.aktif.id) >= 0) {   // yarım kalan araştırma: ücret iade
      const eski = { iso9001: 35000, otosert: 50000, havasert: 90000 }[A.aktif.id];
      S.para += eski; A.aktif = null;
    }
    K.goc = true;
  }
}

// ---- Belge durumu ----
const belgeGecerli = id => { const b = S.kalite.belge[id]; return !!b && (b.durum === 'alindi' || b.durum === 'uyari'); };
// Şubelerde: ISO/IATF/AS9100 şirket genelinde geçerli ama şube kapsam genişletme denetiminden geçmeli; savunma belgesi her tesis için ayrı
const belgeSiteAnahtar = id => (id === 'savunma' && SUBE_CUR !== 'ana') ? 'savunma@' + SUBE_CUR : id;
function belgeSiteGecerli(id) {
  const b = S.kalite.belge[belgeSiteAnahtar(id)];
  if (!b || (b.durum !== 'alindi' && b.durum !== 'uyari')) return false;
  return id === 'savunma' || SUBE_CUR === 'ana' || !!S.kalite.kapsam[SUBE_CUR];
}
const kaliteAskida = kat => Object.keys(BELGELER).some(id => S.kalite && S.kalite.belge[belgeSiteAnahtar(id)] && S.kalite.belge[belgeSiteAnahtar(id)].durum === 'askida' && BELGELER[id].kategoriler.indexOf(kat) >= 0);
function sertifikaAcik(kat) { if (kat === 'savunma' && typeof savunmaAcik === 'function' && !savunmaAcik()) return false; return Object.keys(BELGELER).some(id => belgeSiteGecerli(id) && BELGELER[id].kategoriler.indexOf(kat) >= 0); }
function sertifikaFiyat(kat) { let f = 1; for (const id in BELGELER) if (belgeSiteGecerli(id) && BELGELER[id].kategoriler.indexOf(kat) >= 0) f *= BELGELER[id].fiyat; return f; }
const kaliteKadroVar = k => !!(S.kalite && S.kalite.kadro[k]);
const kaliteMaas = () => S && S.kalite ? Object.keys(S.kalite.kadro).reduce((t, k) => t + (S.kalite.kadro[k] ? S.kalite.kadro[k].maas : 0), 0) : 0;
const kaliteTop = alan => Object.keys(KALITE_KADRO).reduce((t, k) => t + (kaliteKadroVar(k) ? KALITE_KADRO[k][alan] : 0), 0);
const kaliteHurdaCarpan = () => Object.keys(KALITE_KADRO).reduce((c, k) => c * (S.kalite && kaliteKadroVar(k) ? KALITE_KADRO[k].hurda : 1), 1);
const kaliteCezaCarpan = () => (S.kalite && kaliteKadroVar('teknisyen')) ? 0.5 : 1;
const kaliteKitapCarpan = () => Object.keys(KALITE_KADRO).reduce((c, k) => c * (kaliteKadroVar(k) ? KALITE_KADRO[k].kitap : 1), 1) * (argeVar('kaliteyon') ? 0.7 : 1);
const kaliteDenetimEk = () => kaliteTop('denetim') + (kaliteKadroVar('teknisyen') && kaliteKadroVar('muhendis') ? 2 : 0);

// ---- Şart puanları (0-1) ----
function egitimOrani() { const n = S.personel.length; if (!n) return 1; return S.personel.filter(p => S.kalite.egit[p.id]).length / n; }
function sorusOrani() { const n = S.personel.length; if (!n) return 1; return S.personel.filter(p => S.kalite.sorus[p.id]).length / n; }
function kaliteSart(k, belgeId) {
  const K = S.kalite;
  switch (k) {
    case 'kitap': { const t = K.kitap[belgeId]; if (!t) return 0; if (S.gun >= t.bitis) return 1; return 0.3; }
    case 'olcum': return kdOlcumSart();   // ölçüm cihazları: js/kalitedep.js
    case 'izle': return K.izle ? 1 : 0;
    case 'egitim': return Math.min(1, egitimOrani() / 0.8);
    case 'guv': {
      const kazasiz = 0.5 * Math.min(1, (S.gun - kazaGunu()) / KALITE_KAZA_GUN);
      if (S.isg && S.isg.baslangic) return Math.min(1, (K.guv ? 0.1 : 0) + 0.5 * isgPuan() / 100 + kazasiz);    // İSG puanı şartın bir parçası
      return (K.guv ? 0.5 : 0) + kazasiz;
    }
    case 'duzen': return 1 - sinirla((kirlilik() - 0.1) / 0.4, 0, 1);
    case 'hurda': { const e = BELGELER[belgeId].hurda, o = hurdaOranSite() * kaliteHurdaCarpan(); return o <= e ? 1 : sinirla(1 - (o - e) / e, 0, 1); }
    case 'arsiv': return K.arsiv ? 1 : 0;
    case 'kamera': return K.kamera ? 1 : 0;
    case 'sorus': return (S.gun >= K.sorusBitis || !K.sorusBitis) ? sorusOrani() : 0.3 * sorusOrani();
  }
  return 0;
}
function kaliteHazirlik(belgeId) {
  const b = BELGELER[belgeId], K = S.kalite;
  const sartlar = Object.keys(b.agirlik).map(k => ({ k, puan: kaliteSart(k, belgeId), agirlik: b.agirlik[k] }));
  let puan = sartlar.reduce((t, s) => t + s.puan * s.agirlik, 0);
  puan += kaliteTop('hazir') + (K.danis[belgeId] !== undefined ? KALITE_DANISMAN.hazir : 0) + (argeVar('kaliteyon') ? 5 : 0);
  return { puan: Math.min(100, Math.round(puan)), sartlar };
}
const bulguListesi = (h, esik) => h.sartlar.filter(s => s.puan < esik).map(s => KALITE_SARTLAR[s.k].bulgu);

// ---- Denetim durumu ----
function kaliteDenetimGunu() {
  const K = S && S.kalite; if (!K || dukkanMu()) return null;
  if (K.basvuru && S.gun === K.basvuru.tarih) return K.basvuru;
  if (K.gozetim && S.gun === K.gozetim.tarih) return K.gozetim;
  return (K.subeDen || []).find(d => d.sube === SUBE_CUR && d.tarih === S.gun) || null;
}
const kaliteDenetciVar = () => !!kaliteDenetimGunu() && S.saat >= 9 && S.saat <= 15;
const kaliteHiz = () => (S.kalite && kaliteDenetciVar()) ? KALITE_DENETIM_HIZ : 1;
function kazaKaydi() { if (SUBE_CUR !== 'ana') S.kalite.sonKazaS[SUBE_CUR] = S.gun; else S.kalite.sonKaza = S.gun; S.kalite.bugunKaza = true; isgKazaHaberi(); }
const kazaGunu = () => SUBE_CUR === 'ana' ? S.kalite.sonKaza : (S.kalite.sonKazaS[SUBE_CUR] === undefined ? -9999 : S.kalite.sonKazaS[SUBE_CUR]);
const hurdaOranSite = () => { const b = S.subeler && subeBul(SUBE_CUR); return b && b.hurdaOran !== undefined ? b.hurdaOran : S.kalite.hurdaOran; };

function kaliteSonucModal(o) { if (o.sonuc === 'gecti' && o.tur !== 'basvuru') return; S.olaylar.push(Object.assign({ tip: 'denetimsonuc' }, o)); }   // gözetim/müşteri denetimi geçilirse pencere açılmaz (bildirimde yazar)

// Başvuru / gözetim denetimi sonucu
function kaliteDenetimYap() {
  const K = S.kalite, d = kaliteDenetimGunu();
  if (!d) return;
  muzeZiyaret();
  if (!d.belge || !BELGELER[d.belge]) return;                // şube kapsam/savunma denetim kayıtlarında belge yok: ayrı akışta yapılır
  const id = d.belge, B = BELGELER[id], gozetim = K.gozetim === d;
  const h = kaliteHazirlik(id);
  const skor = h.puan + kaliteDenetimEk() + rastgeleTam(-8, 8) - (K.bugunKaza ? 10 : 0);
  const kritik = h.sartlar.filter(s => s.puan < 0.9).map(s => s.k);
  const bulgu = bulguListesi(h, 0.9);
  if (gozetim) {
    K.gozetim = null;
    const b = K.belge[id];
    if (skor >= KALITE_GOZETIM_GECER) {
      b.sonGozetim = S.gun; b.durum = 'alindi';
      bildir(B.ad + ' gözetim denetimi başarıyla geçildi.', 'iyi');
      kaliteSonucModal({ belge: id, tur: 'gozetim', sonuc: 'gecti', puan: skor, bulgu });
    } else if (skor >= KALITE_GOZETIM_ASKI) {
      b.durum = 'uyari'; b.bitis = S.gun + KALITE_DUZELTME_GUN; b.bulgu = kritik;
      bildir(B.ad + ' gözetim denetiminde uygunsuzluk çıktı: ' + KALITE_DUZELTME_GUN + ' gün içinde düzeltilmezse belge askıya alınır.', 'uyari', 2);
      kaliteSonucModal({ belge: id, tur: 'gozetim', sonuc: 'uyari', puan: skor, bulgu });
    } else {
      b.durum = 'askida'; b.bulgu = kritik;
      bildir(B.ad + ' belgesi askıya alındı! O sektörden yeni iş gelmeyecek. Eksikleri giderip yeniden başvur.', 'kotu');
      kaliteSonucModal({ belge: id, tur: 'gozetim', sonuc: 'askida', puan: skor, bulgu });
    }
  } else {
    K.basvuru = null;
    if (skor >= KALITE_GECER) {
      K.belge[id] = { durum: 'alindi', alis: S.gun, sonGozetim: S.gun };
      bildir(B.ad + ' belgesi alındı!', 'iyi');
      kaliteSonucModal({ belge: id, tur: 'basvuru', sonuc: 'gecti', puan: skor, bulgu });
    } else if (skor >= KALITE_KUCUK) {
      K.belge[id] = { durum: 'duzeltme', bitis: S.gun + KALITE_DUZELTME_GUN, bulgu: kritik };
      bildir(B.ad + ' denetiminde küçük uygunsuzluk: ' + KALITE_DUZELTME_GUN + ' gün içinde düzelt, belge verilsin.', 'uyari', 2);
      kaliteSonucModal({ belge: id, tur: 'basvuru', sonuc: 'kucuk', puan: skor, bulgu });
    } else {
      K.bekle[id] = S.gun + KALITE_TEKRAR_GUN;
      bildir(B.ad + ' denetimi kaldı. ' + KALITE_TEKRAR_GUN + ' gün sonra ücretle tekrar başvurabilirsin.', 'kotu');
      kaliteSonucModal({ belge: id, tur: 'basvuru', sonuc: 'kaldi', puan: skor, bulgu });
    }
  }
}
function kaliteSaat() {
  if (!S.kalite || S.saat !== 15 || dukkanMu()) return;
  const d = kaliteDenetimGunu();
  if (d && !d.sube) kaliteDenetimYap();
  if (typeof subeDenetimleriYap === 'function') subeDenetimleriYap();
}

// Büyük otomotiv/savunma müşterisi ilk büyük siparişten önce kendi denetimini yapar. true = sipariş alınabilir
function musteriBelgesi(kat) { return kat === 'otomotiv' ? 'iatf' : kat === 'savunma' ? 'savunma' : (kat === 'medikal' || kat === 'hassas') ? 'as9100' : null; }
function musteriDenetimi(t) {
  const K = S.kalite, id = musteriBelgesi(t.kategori);
  if (!id || t.fiyat < KALITE_MUSTERI_ESIK || K.musteri[t.musteri]) return true;
  muzeZiyaret();
  if (K.musteriRed[t.musteri] && S.gun < K.musteriRed[t.musteri]) { toast(t.musteri + ' denetimden sonra bizimle çalışmak istemiyor. Biraz bekle.', 'uyari'); S.siparisler.teklif = S.siparisler.teklif.filter(o => o.id !== t.id); return false; }
  const h = kaliteHazirlik(id);
  const skor = h.puan + (belgeGecerli(id) ? 15 : 0) + kaliteDenetimEk() + rastgeleTam(-5, 5);
  const bulgu = bulguListesi(h, 0.6);
  if (skor >= KALITE_MUSTERI_GECER) {
    K.musteri[t.musteri] = true;
    bildir(t.musteri + ' kendi denetimini yaptı ve geçtin; siparişleri artık gelir.', 'iyi');
    kaliteSonucModal({ belge: id, tur: 'musteri', sonuc: 'gecti', puan: skor, bulgu, musteri: t.musteri });
    return true;
  }
  K.musteriRed[t.musteri] = S.gun + 30;
  S.siparisler.teklif = S.siparisler.teklif.filter(o => o.id !== t.id);
  bildir(t.musteri + ' denetiminde kaldın; sipariş iptal oldu.', 'kotu');
  kaliteSonucModal({ belge: id, tur: 'musteri', sonuc: 'kaldi', puan: skor, bulgu, musteri: t.musteri });
  return false;
}

// ---- Günlük ----
function kaliteGunluk() {
  const K = S.kalite;
  K.bugunKaza = false;
  if (dukkanMu()) { K.son = { parca: S.istat.parca, hurda: S.istat.hurda }; if (typeof yaGunluk === 'function') yaGunluk(); return; }   // dükkânda kalite/belge sistemi kapalı
  // hurda oranı (üstel ortalama)
  const dp = S.istat.parca - K.son.parca, dh = S.istat.hurda - K.son.hurda;
  K.son = { parca: S.istat.parca, hurda: S.istat.hurda };
  if (dp + dh > 0) K.hurdaOran = K.hurdaOran * 0.9 + 0.1 * (dh / (dp + dh));
  // düzeltme / uyarı süreleri
  for (const id in K.belge) {
    const b = K.belge[id];
    if (b.durum !== 'duzeltme' && b.durum !== 'uyari') continue;
    const h = kaliteHazirlik(id);
    const duzeldi = (b.bulgu || []).every(k => (h.sartlar.find(s => s.k === k) || { puan: 1 }).puan >= 0.9);
    if (duzeldi) {
      if (b.durum === 'duzeltme') { b.alis = S.gun; b.sonGozetim = S.gun; bildir(BELGELER[id].ad + ' belgesi verildi: uygunsuzluklar giderildi.', 'iyi'); kaliteSonucModal({ belge: id, tur: 'duzeltme', sonuc: 'gecti', puan: h.puan, bulgu: [] }); }
      else bildir(BELGELER[id].ad + ' uyarısı kapandı, belge güvende.', 'iyi');
      b.durum = 'alindi'; b.bulgu = [];
    } else if (S.gun > b.bitis) {
      if (b.durum === 'duzeltme') { delete K.belge[id]; K.bekle[id] = S.gun + 30; bildir(BELGELER[id].ad + ': düzeltme süresi doldu, belge verilmedi. 30 gün sonra yeniden başvur.', 'kotu'); }
      else { b.durum = 'askida'; bildir(BELGELER[id].ad + ' belgesi uyarı süresinde düzeltilmediği için askıya alındı.', 'kotu'); }
    }
  }
  // Denetim gününde 15:00 saati işlenemediyse (çevrimdışı atlama, uygulama kapalı) denetim sonsuza dek bekleyip yeni başvuruyu kilitlemesin: bugüne alınır
  for (const d of [K.basvuru, K.gozetim]) if (d && d.tarih < S.gun) d.tarih = S.gun;
  // gözetim denetimi planla
  if (!K.gozetim && !K.basvuru) {
    for (const id in K.belge) {
      const b = K.belge[id];
      if (!BELGELER[id]) continue;                              // 'savunma@sube' gibi tesis belgeleri ayrı akışta
      if (b.durum === 'alindi' && S.gun - b.sonGozetim >= KALITE_GOZETIM_GUN) {
        const haberli = sansli(0.5);
        K.gozetim = { belge: id, tarih: S.gun + (haberli ? 7 : 1), haberli };
        if (haberli) bildir(BELGELER[id].ad + ' gözetim denetimi ' + K.gozetim.tarih + '. günde yapılacak. Hazırlıklarını kontrol et.', 'uyari');
        break;
      }
    }
  }
  if (K.sorusBitis && S.gun >= K.sorusBitis) K.sorusBitis = 0;
  if (typeof kdGunluk === 'function') kdGunluk();
  if (typeof yaGunluk === 'function') yaGunluk();
  if (typeof subeGozetimPlanla === 'function') subeGozetimPlanla();
}

// ---- Eylemler ----
function kaliteOde(tutar) {
  if (S.para < tutar) { toast('Kasada yeterli para yok: ' + tl(tutar), 'uyari'); return false; }
  paraEkle(-tutar); return true;
}
function kaliteBasvurEngeli(id) {
  const K = S.kalite, B = BELGELER[id], b = K.belge[id];
  if (b && b.durum !== 'askida') return b.durum === 'duzeltme' ? 'Uygunsuzluklar düzeltiliyor' : 'Belge zaten var';
  if (K.basvuru) return 'Başka denetim bekleniyor';
  if (K.gozetim) return 'Gözetim denetimi yaklaşıyor';
  const eksik = B.on.filter(x => !belgeGecerli(x));
  if (eksik.length) return 'Önce ' + eksik.map(x => BELGELER[x].ad).join(' ve ') + ' gerekli';
  if (K.bekle[id] && S.gun < K.bekle[id]) return (K.bekle[id] - S.gun) + ' gün sonra tekrar başvurabilirsin';
  if (!K.kitap[id] || S.gun < K.kitap[id].bitis) return 'Kalite el kitabı hazır değil';
  if (S.para < B.basvuru) return 'Başvuru ücreti ' + tl(B.basvuru);
  return null;
}
function kaliteEylem(i, b) {
  const K = S.kalite;
  if (i === 'kitap') {
    if (K.kitap[b]) return;
    const [ucret, gun] = BELGELER[b].kitap;
    if (!kaliteOde(ucret)) return;
    const g = Math.max(1, Math.round(gun * kaliteKitapCarpan()));
    K.kitap[b] = { bitis: S.gun + g };
    bildir(BELGELER[b].ad + ' kalite el kitabı hazırlanıyor: ' + g + ' gün.', 'iyi', false);
  } else if (i === 'danis') {
    if (K.danis[b] !== undefined) return;
    if (!kaliteOde(Math.round(BELGELER[b].basvuru * KALITE_DANISMAN.oran))) return;
    K.danis[b] = S.gun;
    if (!K.kitap[b] || K.kitap[b].bitis > S.gun + KALITE_DANISMAN.kitapGun) K.kitap[b] = { bitis: S.gun + KALITE_DANISMAN.kitapGun };
    bildir('Danışmanlık firması ' + BELGELER[b].ad + ' için çalışmaya başladı: el kitabı ' + KALITE_DANISMAN.kitapGun + ' günde hazır.', 'iyi', false);
  } else if (i === 'olcum' || i === 'kalibre') {
    kdEskiOlcum(i === 'kalibre');
  } else if (i === 'izle') {
    if (K.izle || !kaliteOde(argeVar('izlenebilir') ? KALITE_FIYAT.izleArge : KALITE_FIYAT.izle)) return;
    K.izle = true; toast('Parça izlenebilirlik sistemi kuruldu.', 'iyi');
  } else if (i === 'guv') {
    if (K.guv || !kaliteOde(KALITE_FIYAT.guv)) return;
    K.guv = true; toast('İş güvenliği paketi uygulandı.', 'iyi');
  } else if (i === 'egitim') {
    const kalan = S.personel.filter(p => !K.egit[p.id]);
    if (!kalan.length) return;
    if (!kaliteOde(kalan.length * KALITE_FIYAT.egitimKisi)) return;
    for (const p of kalan) K.egit[p.id] = true;
    toast(kalan.length + ' kişiye kalite eğitimi verildi.', 'iyi');
  } else if (i === 'arsiv') {
    if (K.arsiv || !kaliteOde(KALITE_FIYAT.arsiv)) return;
    K.arsiv = true; toast('Güvenlikli arşiv kuruldu.', 'iyi');
  } else if (i === 'kamera') {
    if (K.kamera || !kaliteOde(KALITE_FIYAT.kamera)) return;
    K.kamera = true; toast('Kamera ve giriş kontrolü kuruldu.', 'iyi');
  } else if (i === 'sorus') {
    const kalan = S.personel.filter(p => !K.sorus[p.id]);
    if (!kalan.length) return;
    if (!kaliteOde(kalan.length * KALITE_FIYAT.sorusKisi)) return;
    for (const p of kalan) K.sorus[p.id] = true;
    K.sorusBitis = S.gun + KALITE_SORUS_GUN;
    toast('Güvenlik soruşturması başladı: ' + KALITE_SORUS_GUN + ' gün.', 'iyi');
  } else if (i === 'temizlik') {
    temizlikBaslat('patron');
  } else if (i === 'basvur') {
    const e = kaliteBasvurEngeli(b);
    if (e) { toast(e, 'uyari'); return; }
    paraEkle(-BELGELER[b].basvuru);
    const tarih = S.gun + rastgeleTam(KALITE_DENETIM_BEKLE[0], KALITE_DENETIM_BEKLE[1]);
    K.basvuru = { belge: b, tarih };
    bildir(BELGELER[b].ad + ' başvurusu yapıldı. Denetim ' + tarih + '. günde: o güne kadar şartları tamamla, atölyeyi temiz tut.', 'iyi');
  }
}
function kaliteKadroAl(k) {
  const d = KALITE_KADRO[k], K = S.kalite;
  if (K.kadro[k]) return;
  if (k !== 'sorumlu' && !K.kadro.sorumlu) { toast('Önce kalite sorumlusu al.', 'uyari'); return; }
  if (kdKadroMakine(d) < d.on) { toast('En az ' + d.on + ' makine gerekir.', 'uyari'); return; }
  if (d.once && !K.kadro[d.once]) { toast('Önce ' + KALITE_KADRO[d.once].ad + ' al.', 'uyari'); return; }
  K.kadro[k] = { ad: sec(KALITE_ISIMLER) + ' ' + sec(['Aydın', 'Çelik', 'Demir', 'Erdem', 'Kılıç', 'Özkan']), maas: d.maas, gun: S.gun };
  bildir(d.ad + ' ' + K.kadro[k].ad + ' işe başladı.', 'iyi');
}
function kaliteKadroCikar(k) {
  const K = S.kalite;
  if (!K.kadro[k]) return;
  if (k === 'sorumlu' && Object.keys(K.kadro).some(x => x !== 'sorumlu' && K.kadro[x])) { toast('Önce mühendis ve teknisyeni çıkar.', 'uyari'); return; }
  bildir(KALITE_KADRO[k].ad + ' ' + K.kadro[k].ad + ' işten ayrıldı.', 'bilgi', false);
  K.kadro[k] = null;
}

// ---- Arayüz ----
function belgeDurumEt(id) {
  const b = S.kalite.belge[id], K = S.kalite;
  if (b) return { alindi: ['Belge var', 'iyi'], uyari: ['Uyarı', 'uyari'], duzeltme: ['Düzeltme sürüyor', 'uyari'], askida: ['Askıda', 'kotu'] }[b.durum];
  if (K.basvuru && K.basvuru.belge === id) return ['Denetim ' + K.basvuru.tarih + '. gün', 'uyari'];
  return ['Yok', ''];
}
function sartAksiyon(k, id) {
  const K = S.kalite, B = BELGELER[id];
  const dugme = (i, et, pasif) => '<button class="btn kucuk ' + (pasif ? 'pasif' : 'birincil') + '" data-act="kalite" data-i="' + i + '" data-b="' + id + '">' + et + '</button>';
  switch (k) {
    case 'kitap': {
      if (K.kitap[id]) return S.gun >= K.kitap[id].bitis ? '' : '<div class="alt">Hazırlanıyor: ' + (K.kitap[id].bitis - S.gun) + ' gün kaldı.</div>';
      const g = Math.max(1, Math.round(B.kitap[1] * kaliteKitapCarpan()));
      return '<div class="alt">El kitabı ve prosedürleri yazdır (' + g + ' gün).</div>' + dugme('kitap', 'Yazdır ' + tl(B.kitap[0]), false);
    }
    case 'olcum': return (K.olcum < -9000) ? '<div class="alt">Ölçüm aletleri al ve kalibre ettir' + (argeVar('cmm') ? '' : ' (AR-GE Ölçüm odası puanı artırır)') + '.</div>' + dugme('olcum', 'Al ' + tl(KALITE_FIYAT.olcum), false)
      : (S.gun - K.olcum >= KALITE_KALIBRASYON_GUN ? '<div class="alt">Kalibrasyon süresi doldu.</div>' + dugme('kalibre', 'Kalibre et ' + tl(KALITE_FIYAT.kalibre), false) : '<div class="alt">Kalibrasyon ' + (KALITE_KALIBRASYON_GUN - (S.gun - K.olcum)) + ' gün geçerli.</div>');
    case 'izle': return K.izle ? '' : '<div class="alt">Parça takip sistemi kur' + (argeVar('izlenebilir') ? '' : ' (AR-GE Barkodlu izlenebilirlik ucuzlatır)') + '.</div>' + dugme('izle', 'Kur ' + tl(argeVar('izlenebilir') ? KALITE_FIYAT.izleArge : KALITE_FIYAT.izle), false);
    case 'egitim': { const n = S.personel.filter(p => !K.egit[p.id]).length; return n ? '<div class="alt">Eğitimsiz ' + n + ' kişi var (en az %80 gerekir).</div>' + dugme('egitim', 'Eğitim ver ' + tl(n * KALITE_FIYAT.egitimKisi), false) : ''; }
    case 'guv': return (K.guv ? '' : '<div class="alt">İş güvenliği paketi uygula.</div>' + dugme('guv', 'Uygula ' + tl(KALITE_FIYAT.guv), false)) + ((S.gun - kazaGunu() < KALITE_KAZA_GUN) ? '<div class="alt">Son kazanın üzerinden ' + (S.gun - kazaGunu()) + '/' + KALITE_KAZA_GUN + ' gün geçti.</div>' : '');
    case 'duzen': return kirlilik() > 0.1 ? '<div class="alt">Zemini süpür ya da talaş kutusunu boşalt; denetim günü zemin temiz olmalı.</div>' + dugme('temizlik', 'Temizle (patron)', (S.yer || 0) < 1) : '';
    case 'hurda': { const o = hurdaOranSite() * kaliteHurdaCarpan(); return '<div class="alt">Hurda oranı %' + (o * 100).toFixed(1) + ', izin verilen %' + (B.hurda * 100).toFixed(0) + '. Uç ve bakımı düzenli tut.</div>'; }
    case 'arsiv': return K.arsiv ? '' : '<div class="alt">Kilitli arşiv odası kur.</div>' + dugme('arsiv', 'Kur ' + tl(KALITE_FIYAT.arsiv), false);
    case 'kamera': return K.kamera ? '' : '<div class="alt">Kamera ve kartlı giriş kur.</div>' + dugme('kamera', 'Kur ' + tl(KALITE_FIYAT.kamera), false);
    case 'sorus': { const n = S.personel.filter(p => !K.sorus[p.id]).length; return n ? '<div class="alt">' + n + ' kişinin güvenlik soruşturması yok (' + KALITE_SORUS_GUN + ' gün sürer).</div>' + dugme('sorus', 'Başlat ' + tl(n * KALITE_FIYAT.sorusKisi), false) : (K.sorusBitis ? '<div class="alt">Soruşturma sürüyor.</div>' : ''); }
  }
  return '';
}
function belgeKarti(id) {
  const B = BELGELER[id], K = S.kalite, h = kaliteHazirlik(id), et = belgeDurumEt(id), acik = UI.belgeAcik === id;
  const b = K.belge[id];
  let ic = '';
  if (acik) {
    ic = '<div class="alt">' + B.ozet + '</div>' +
      h.sartlar.map(s => { const ok = s.puan >= 0.9; return '<div class="satir"><span>' + (ok ? '✓ ' : '✗ ') + KALITE_SARTLAR[s.k].ad + '</span><b style="color:var(--' + (ok ? 'iyi' : 'uyari') + ')">%' + Math.round(s.puan * 100) + '</b></div>' + (ok ? '' : sartAksiyon(s.k, id)); }).join('');
    const dEngel = kaliteBasvurEngeli(id);
    if (b && (b.durum === 'duzeltme' || b.durum === 'uyari')) ic += '<div class="alt">' + (b.durum === 'duzeltme' ? 'Belge için' : 'Askıya almamak için') + ' ' + Math.max(0, b.bitis - S.gun) + ' gün içinde eksikleri gider: ' + (b.bulgu || []).map(k => KALITE_SARTLAR[k].ad).join(', ') + '.</div>';
    if (K.danis[id] === undefined && !belgeGecerli(id)) ic += '<div class="alt">Danışmanlık firması: el kitabını ' + KALITE_DANISMAN.kitapGun + ' günde hazırlar, hazırlık +' + KALITE_DANISMAN.hazir + '.</div><button class="btn kucuk" data-act="kalite" data-i="danis" data-b="' + id + '">Danışmanlık al ' + tl(Math.round(B.basvuru * KALITE_DANISMAN.oran)) + '</button>';
    if (!b || b.durum === 'askida') ic += '<div class="alt">Denetim başvurusu ' + tl(B.basvuru) + '; denetim 7-14 gün sonra. Geçmek için yaklaşık %' + KALITE_GECER + ' hazırlık gerekir.</div>' +
      '<button class="btn ' + (dEngel ? 'pasif' : 'birincil') + '" data-act="kalite" data-i="basvur" data-b="' + id + '">' + (dEngel || ('Denetime başvur ' + tl(B.basvuru))) + '</button>';
  }
  return '<div class="kart ' + (acik ? 'vurgulu' : '') + '"><div class="kart-ust" data-act="belgeac" data-b="' + id + '" style="cursor:pointer"><h3>' + B.ad + '</h3><span class="et ' + et[1] + '">' + et[0] + '</span></div>' +
    '<div class="satir"><span>Hazırlık</span><b>%' + h.puan + '</b></div><div class="cubuk"><i style="width:' + h.puan + '%"></i></div>' +
    (acik ? '' : '<div class="alt">Dokun: şartlar ve başvuru</div>') + ic + '</div>';
}
function kaliteSayfaKarti() {
  const K = S.kalite;
  const kadro = Object.keys(KALITE_KADRO).filter(k => K.kadro[k]).map(k => KALITE_KADRO[k].ad).join(', ') || 'Kalite kadrosu yok (Personel > Ofis > Kalite)';
  const sonraki = K.basvuru ? '<div class="alt">Denetim günü: ' + K.basvuru.tarih + ' (' + BELGELER[K.basvuru.belge].ad + ')</div>' : (K.gozetim && K.gozetim.haberli ? '<div class="alt">Gözetim denetimi: ' + K.gozetim.tarih + '. gün</div>' : '');
  return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Kalite ve belgeler</h3></div><div class="alt">' + kadro + '</div>' + sonraki + (subeVar() ? '<div class="alt">Hazırlık puanı görüntülenen tesisin (' + subeAd(SUBE_CUR) + ') zemini, kazaları, hurdası ve personeline göre hesaplanır.</div>' : '') + '</div>' +
    Object.keys(BELGELER).map(belgeKarti).join('') + (typeof savunmaKarti === 'function' ? savunmaKarti() : '');
}
function kaliteKadroKarti() {
  if (dukkanMu()) return '';
  const K = S.kalite;
  return '<div class="alt-baslik">Kalite</div>' + Object.keys(KALITE_KADRO).map(k => {
    const d = KALITE_KADRO[k], u = K.kadro[k];
    const engel = k !== 'sorumlu' && !K.kadro.sorumlu ? 'Önce kalite sorumlusu' : (S.makineler.length < d.on ? 'En az ' + d.on + ' makine' : '');
    return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>' + d.ad + '</h3><span class="et ' + (u ? 'iyi' : '') + '">' + (u ? 'Çalışıyor' : 'Yok') + '</span></div>' +
      '<div class="alt">' + d.aciklama + '</div>' + (u ? '<div class="satir"><span>' + u.ad + '</span><b>' + tl(u.maas) + '/ay</b></div><div class="butonlar"><button class="btn" data-act="kalitekadro" data-k="' + k + '" data-s="cikar">İşten çıkar</button></div>'
        : ((k === 'sorumlu' || k === 'mudur') ? iaYonDugme('kal', engel || (d.ad + ' (' + tl(d.maas) + '/ay): Personel > İşe al > Yöneticiler')) : '<div class="alt">' + (engel || ('Boş kadro: ' + tl(d.maas) + '/ay. Personel > İşe al ekranından alınır.')) + '</div>')) + '</div>';
  }).join('');
}
// Denetçi: denetim gününde atölyede dolaşan küçük figür
function denetciObje() {
  if (!kaliteDenetciVar()) return '';
  const svg = '<svg viewBox="0 0 40 52" width="34" height="44" aria-hidden="true"><circle cx="20" cy="9" r="7" fill="#e0b48a"/><path d="M12 8a8 8 0 0 1 16 0z" fill="#e8eaed"/><rect x="11" y="17" width="18" height="21" rx="4" fill="#3b5b8a"/><rect x="24" y="22" width="11" height="14" rx="1.5" fill="#f2f2f2" stroke="#999"/><path d="M26 26h7M26 29h7M26 32h5" stroke="#888" stroke-width="1"/><rect x="13" y="38" width="5" height="12" rx="2" fill="#2a2f3a"/><rect x="22" y="38" width="5" height="12" rx="2" fill="#2a2f3a"/></svg>';
  return '<div class="obje span6 kisi-obje" style="flex-direction:row;gap:8px;align-items:center;justify-content:center">' + svg + '<b>Denetçi atölyede</b><span>üretim biraz yavaş</span></div>';
}
function denetimSonucIcerik(o) {
  const B = BELGELER[o.belge];
  const adB = B.ad + (o.subeAd ? ' · ' + o.subeAd + ' şubesi' : '');
  const baslikMap = { gecti: 'GEÇTİ', kucuk: 'KÜÇÜK UYGUNSUZLUK', kaldi: 'KALDI', uyari: 'UYARI', askida: 'BELGE ASKIYA ALINDI' };
  const aciklama = {
    gecti: o.tur === 'kapsam' ? o.subeAd + ' şubesi kapsam genişletme denetimini geçti: belgeler orada da geçerli.' : o.tur === 'musteri' ? o.musteri + ' denetimi geçildi. Siparişin kabul edildi.' : o.tur === 'duzeltme' ? 'Uygunsuzluklar giderildi, belge verildi.' : o.tur === 'gozetim' ? 'Gözetim denetimi başarıyla geçildi, belgen devam ediyor.' : B.ad + ' belgesi artık atölyenin.',
    kucuk: 'Belge için ' + KALITE_DUZELTME_GUN + ' gün içinde aşağıdaki maddeleri düzelt; hazır olunca belge otomatik verilir.',
    kaldi: o.tur === 'kapsam' ? 'Kapsam genişletme denetimi kaldı. 14 gün sonra tekrar başvur.' : o.tur === 'musteri' ? o.musteri + ' denetimini geçemedin; sipariş iptal oldu, müşteri bir süre dönmez.' : 'Denetimi geçemedin. ' + KALITE_TEKRAR_GUN + ' gün sonra ücretle tekrar başvurabilirsin.',
    uyari: 'Uygunsuzluk çıktı: ' + KALITE_DUZELTME_GUN + ' gün içinde düzeltmezsen belge askıya alınır.',
    askida: 'Belge askıda: o sektörden yeni iş gelmez. Eksikleri giderip yeniden başvurabilirsin.'
  }[o.sonuc];
  const kutlama = o.sonuc === 'gecti' && o.tur !== 'gozetim';
  return (kutlama ? '<div class="defter-ip" style="text-align:center;font-size:20px;letter-spacing:6px;color:var(--vurgu)">★ ★ ★</div>' : '') +
    '<div class="defter-ip"><b>' + baslikMap[o.sonuc] + ' · ' + adB + '</b>' + aciklama + '</div>' +
    '<div class="satir"><span>Denetim puanı</span><b>' + Math.max(0, Math.min(100, Math.round(o.puan))) + '</b></div>' +
    (o.bulgu && o.bulgu.length ? '<div class="alt-baslik">Bulgular</div>' + o.bulgu.map(b => '<div class="satir"><span>• ' + b + '</span></div>').join('') : '<div class="alt">Önemli bulgu yok.</div>') +
    '<div class="butonlar"><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
}
