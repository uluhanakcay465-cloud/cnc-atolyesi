'use strict';
/* =====================================================================
   dokum.js — Yol 2: Dökümhane.
   Mevcut dükkân kalır; yanına dökümhane kurulur. Dökümhane kendi ekibi, ekipmanı,
   elektrik faturası ve iş güvenliği riskiyle ayrı bir sekmede yönetilir.
   İşler: a) kendi siparişlerin için ham parça, b) dışarıya döküm, c) döküm + işleme paketi.
   ===================================================================== */

const DOKUM_MUSTERILER = ['Anadolu Pompa Döküm', 'Marmara Vana Sanayi', 'Ege Dişli Fabrikası', 'Trakya Pulluk Makine', 'Bursa Fren Kaliper', 'Konya Redüktör', 'Kocaeli Armatür', 'Ostim Döküm Alıcısı'];

// ---------------------------------------------------------------------
// Yardımcılar
// ---------------------------------------------------------------------
const dokumRolSeviye = xp => { let s = 1; for (let i = 2; i < DOKUM_SEVIYE_XP.length; i++) if (xp >= DOKUM_SEVIYE_XP[i]) s = i; return s; };
const dokumEkip = rol => S.dokum.ekip.filter(e => e.rol === rol);
const dokumCalisan = rol => dokumEkip(rol).filter(e => !(e.rapor && S.gun < e.rapor));
const dokumMaas = () => S.dokum ? S.dokum.ekip.reduce((t, e) => t + e.maas, 0) : 0;
const dokumKurulu = id => (S.dokum.ekipman[id] || 0) > 0;
const dokumHatSayisi = () => (S.dokum && dokumKurulu('ocak2')) ? 2 : 1;
const dokumSiraMax = () => dokumHatSayisi() > 1 ? DOKUM_SIRA_BUYUK : 4;
// Atölye kampüsü (Sanayi Sitesi'ne geçmeyen dökümhane yolu için makine yeri, aktif iş limiti, kira)
const dokumKampus = () => (S && S.dokum && S.dokum.kampus) || 0;
const dokumKampusDef = () => DOKUM_KAMPUS[dokumKampus()] || DOKUM_KAMPUS[0];
function dokumKampusGenislet() {
  const D = S.dokum, sonraki = DOKUM_KAMPUS[dokumKampus() + 1];
  if (!D || S.sanayi) return;
  if (!sonraki) { toast('Dökümhane kampüsü zaten tam kapasitede.', 'bilgi'); return; }
  if (S.para < sonraki.ucret) { toast('Yetersiz bakiye. ' + tl(sonraki.ucret) + ' lazım.', 'uyari'); return; }
  if (typeof maasAlimEngeli === 'function' && maasAlimEngeli(sonraki.ucret, () => dokumKampusGenislet())) return;
  paraEkle(-sonraki.ucret);
  D.kampus = dokumKampus() + 1;
  while (S.yerler.length < maxYer()) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
  bildir(sonraki.ad + ': artık ' + sonraki.yer + ' makine yeri var, daha büyük siparişler gelir. Kira ' + tl(kira()) + '/ay oldu.', 'iyi');
  kaydet();
}
function dokumKampusKart() {
  if (S.sanayi) return '';
  const k = dokumKampus(), d = DOKUM_KAMPUS[k], s = DOKUM_KAMPUS[k + 1];
  return '<div class="kart"><div class="kart-ust"><h3>Atölye alanı</h3><span class="et iyi">' + maxYer() + ' makine yeri</span></div>' +
    '<div class="alt">' + d.ad + '. Aynı anda en çok ' + aktifLimit() + ' iş tutulur.' + (s ? ' Sonraki: ' + s.ad + ' (' + s.yer + ' yer, daha çok teklif, büyük siparişler, kira x' + String(s.kira).replace('.', ',') + ').' : '') + '</div>' +
    (s ? '<div class="butonlar"><button class="btn ' + (S.para >= s.ucret ? 'birincil' : '') + '" data-act="dokumkampus">' + s.buton + ' · ' + tl(s.ucret) + '</button></div>' : '') + '</div>';
}
const dokumRolMax = rol => DOKUM_ROLLER[rol].max + (rol === 'dokumcu' && dokumKurulu('ocak2') ? DOKUM_HAT2_DOKUMCU : 0);
const dokumEkipmanDef = id => DOKUM_EKIPMAN[id] || DOKUM_BUYUK_EKIPMAN[id];
const dokumOcakKw = () => DOKUM_EKIPMAN.ocak.kw * (S.dokum.ekipman.ocak >= 2 ? DOKUM_OCAK_VERIM2 : 1);

function dokumHazir() {
  const D = S.dokum, eksik = [];
  for (const [id, e] of Object.entries(DOKUM_EKIPMAN)) if (!D.ekipman[id]) eksik.push(e.ad);
  for (const [id, r] of Object.entries(DOKUM_ROLLER)) if (r.zorunlu && !dokumCalisan(id).length) eksik.push(r.ad + (dokumEkip(id).length ? ' (raporlu)' : ''));
  if (D.ocakBitis && S.gun < D.ocakBitis) eksik.push('Ocak onarımda');
  return { ok: !eksik.length, eksik };
}

// Hatalı döküm ihtimali: usta tecrübesi, ekip ve ekipman kalitesi azaltır
function dokumHataOrani() {
  const D = S.dokum;
  let h = DOKUM_HATA_TABAN;
  const u = dokumCalisan('usta')[0];
  if (u) h -= DOKUM_HATA_USTA * (dokumRolSeviye(u.xp) - 1);
  const dc = dokumCalisan('dokumcu');
  if (dc.length) h -= DOKUM_HATA_DOKUMCU * (dc.reduce((t, e) => t + dokumRolSeviye(e.xp), 0) / dc.length - 1);
  const mo = dokumCalisan('modelci')[0];
  if (mo) h -= DOKUM_HATA_MODELCI * (0.7 + 0.1 * dokumRolSeviye(mo.xp));
  const ma = dokumCalisan('macaci')[0];
  if (ma) h -= DOKUM_HATA_MACACI * (0.7 + 0.1 * dokumRolSeviye(ma.xp));
  for (const id in D.ekipman) if (D.ekipman[id] >= 2) h -= DOKUM_YUKSELT_HATA;
  if (dokumKurulu('otokalip')) h -= DOKUM_OTOKALIP_HATA;
  if (argeVar('dokumsim')) h *= 0.8;
  return Math.max(DOKUM_HATA_MIN, h);
}

// ---------------------------------------------------------------------
// Kuruluş, ekipman, güvenlik, ekip
// ---------------------------------------------------------------------
function dokumOnayBilgi() {
  return { ucret: DOKUM_KURULUS_UCRET, kira: Math.round(AYAR.kira * sehir().kiraCarpan * (S.sanayi ? SANAYI_KIRA_CARPAN : 1) * DOKUM_KIRA_CARPAN / 50) * 50,
    uyar: ['Ocağı, ekipmanı ve ekibi ayrıca kurman gerekir (yaklaşık ' + tl(Object.values(DOKUM_EKIPMAN).reduce((t, e) => t + e.ucret, 0)) + ' ekipman).', 'İlk aylarda döküm hatası yüksek olur; usta tecrübe kazandıkça düşer.'] };
}

function dokumKur() {
  if (S.dokum) return true;
  if (S.para < DOKUM_KURULUS_UCRET) { toast('Dökümhane için ' + tl(DOKUM_KURULUS_UCRET) + ' lazım.', 'uyari'); return false; }
  paraEkle(-DOKUM_KURULUS_UCRET);
  S.dokum = {
    ekipman: { ocak: 0, kum: 0, maca: 0, kumlama: 0 }, guvenlik: 0, ekip: [], adaylar: {}, adayGunu: 0,
    isler: [], teklif: [], ham: { dokum: 0, aluminyum: 0, pirinc: 0 }, oran: 0, kwhAy: 0, ocakBitis: 0, kazaGunu: 0,
    stat: { adet: 0, hurda: 0, bosluk: 0, catlak: 0, eksik: 0, gelir: 0, elektrik: 0, malzeme: 0, kaza: 0, dis: 0, paket: 0, ic: 0 }
  };
  dokumAdayYenile();
  dokumTeklifYenile(true);
  bildir('Dökümhane kuruldu. Önce ocağı, ekipmanı ve ekibi tamamla; ' + DOKUM_KURULUS_UCRET.toLocaleString('tr-TR') + ' TL kuruluş ücreti ödendi.', 'iyi');
  return true;
}

function dokumEkipmanAl(id) {
  const D = S.dokum, e = dokumEkipmanDef(id);
  if (!D || !e) return;
  const sev = D.ekipman[id] || 0;
  if (sev >= (e.max || 2)) return;
  if (e.once && !dokumKurulu(e.once)) { toast(e.ad + ' için önce ' + dokumEkipmanDef(e.once).ad.toLowerCase() + ' kurulmalı.', 'uyari'); return; }
  const ucret = sev === 0 ? e.ucret : Math.round(e.ucret * DOKUM_YUKSELT_ORAN / 100) * 100;
  if (!yatirimYeter(ucret)) { toast('Yetersiz bakiye. ' + tl(ucret) + ' lazım.', 'uyari'); return; }
  yatirimOde(ucret);
  D.ekipman[id] = sev + 1;
  bildir(e.ad + (sev === 0 ? ' kuruldu.' : ' kaliteli modelle yenilendi.') + ' (' + tl(ucret) + ')', 'iyi');
  kaydet();
}

function dokumGuvenlikAl() {
  const D = S.dokum, sonraki = DOKUM_GUVENLIK[D.guvenlik + 1];
  if (!sonraki) return;
  if (S.para < sonraki.ucret) { toast('Yetersiz bakiye. ' + tl(sonraki.ucret) + ' lazım.', 'uyari'); return; }
  paraEkle(-sonraki.ucret);
  D.guvenlik++;
  bildir('İş güvenliği: ' + sonraki.ad + '. Kaza riski azaldı.', 'iyi');
  kaydet();
}

function dokumAdayUret(rol) {
  const r = DOKUM_ROLLER[rol];
  const seviye = rol === 'usta' ? sec([1, 2, 2, 3]) : sec([1, 1, 2, 2, 3]);
  const maas = Math.round(r.maas * (1 + 0.18 * (seviye - 1)) * sehir().maasCarpan * rastgele(0.92, 1.1) / 100) * 100;
  return { id: yeniId(), ad: sec(ISIMLER), rol, seviye, maas };
}

function dokumAdayYenile() {
  const D = S.dokum;
  for (const rol in DOKUM_ROLLER) D.adaylar[rol] = [dokumAdayUret(rol), dokumAdayUret(rol), dokumAdayUret(rol)];
  D.adayGunu = S.gun;
}

function dokumIseAl(rol, id) {
  const D = S.dokum, a = (D.adaylar[rol] || []).find(x => x.id === id);
  if (!a) return;
  if (dokumEkip(rol).length >= dokumRolMax(rol)) { toast(DOKUM_ROLLER[rol].ad + ' kadrosu dolu.', 'uyari'); return; }
  D.adaylar[rol] = D.adaylar[rol].filter(x => x.id !== id);
  D.ekip.push({ id: a.id, ad: a.ad, rol, maas: a.maas, xp: DOKUM_SEVIYE_XP[a.seviye], rapor: 0, sv: a.seviye });
  bildir(DOKUM_ROLLER[rol].ad + ' ' + a.ad + ' işe alındı. Maaşı ' + tl(a.maas) + '.', 'iyi');
  kaydet();
}

function dokumIstenCikar(id) {
  const D = S.dokum, e = D.ekip.find(x => x.id === id);
  if (!e) return;
  D.ekip = D.ekip.filter(x => x.id !== id);
  bildir(e.ad + ' (' + DOKUM_ROLLER[e.rol].ad + ') işten çıkarıldı.', 'bilgi');
  kaydet();
}

// ---------------------------------------------------------------------
// İşler
// ---------------------------------------------------------------------
function dokumTeklifUret() {
  const key = sec(Object.keys(DOKUM_MALZEME)), mal = DOKUM_MALZEME[key];
  const birim = Math.round(rastgele(mal.fiyat[0], mal.fiyat[1]) * sehir().fiyatCarpan * DOKUM_FIYAT_CARPAN);
  const musteri = sec(DOKUM_MUSTERILER);
  const buyuk = dokumHatSayisi() > 1;
  let adet = Math.round(rastgeleTam(mal.adet[0], mal.adet[1]) * (buyuk ? DOKUM_BUYUK_ADET : 1)), sure = rastgeleTam(mal.gun[0], mal.gun[1]);
  const adetEk = satisAdetEk();                                   // Satış: döküm siparişleri de büyür
  adet = Math.round(adet * (1 + adetEk));
  const t = { id: yeniId(), tur: 'dis', musteri, malzeme: key, adet, birim: Math.round(birim * (buyuk ? DOKUM_BUYUK_PRIM : 1) * (argeVar('alasim') ? 1.08 : 1)), geldi: S.gun, buyuk, satisPay: 0 };
  if (buyuk) sure = Math.ceil(sure * 1.35);
  if (sansli(0.4)) {                                             // döküm + işleme paketi
    const adaylar = PARCALAR.filter(p => p.malzeme === mal.ham && !p.sertifika);
    if (adaylar.length) {
      const p = sec(adaylar);
      adet = Math.min(adet, Math.max(p.adet[0], Math.round((p.adet[0] + p.adet[1]) / 2 * (buyuk ? 1.6 : 1))));
      const cnc = Math.round(p.fiyat * GENEL_FIYAT_CARPANI * sehir().fiyatCarpan);
      const makGun = adet * p.cycle / REFERANS_HIZ / (AYAR.mesaiBit - AYAR.mesaiBas);
      Object.assign(t, { tur: 'paket', adet, parca: p.ad, kategori: p.kategori, cycle: p.cycle, prog: p.prog, cncBirim: cnc,
        musteri: sec(sehir().musteriler[p.kategori] || p.musteriler) });
      sure = Math.ceil(adet / (DOKUM_TEMEL_HIZ * mal.hiz * 10 * 0.5)) + Math.ceil(makGun * 1.8) + 4;
      if (buyuk) sure = Math.ceil(sure * 1.2);
    }
  }
  t.sure = sure;
  t.fiyat = t.tur === 'paket' ? Math.round(adet * (t.cncBirim + birim * 0.9) * DOKUM_PAKET_PRIM * (argeVar('alasim') ? 1.04 : 1) / 10) * 10 : Math.round(adet * birim * (argeVar('alasim') ? 1.08 : 1) / 10) * 10;
  t.satisPay = adetEk ? Math.round(t.fiyat * adetEk / (1 + adetEk)) : 0;
  return t;
}

function dokumTeklifYenile(ilk) {
  const D = S.dokum;
  D.teklif = D.teklif.filter(t => t.geldi + DOKUM_TEKLIF_OMRU >= S.gun);
  const ts = dokumHatSayisi() > 1 ? DOKUM_TEKLIF_SAYISI_BUYUK : DOKUM_TEKLIF_SAYISI;
  const hedef = rastgeleTam(ts[0], ts[1]) + satisTeklifEk();        // Satış: daha çok döküm teklifi
  while (D.teklif.length < hedef) D.teklif.push(dokumTeklifUret());
}

// Tahmini kâr oranı (%): fiyat - malzeme - elektrik (hatalı parçalar dahil)
function dokumTeklifKar(t) {
  const mal = DOKUM_MALZEME[t.malzeme], h = dokumHataOrani();
  const deneme = t.adet / (1 - h);
  const saat = deneme / (DOKUM_TEMEL_HIZ * mal.hiz * Math.max(0.5, dokumHatHiz(0)));
  const elek = saat * (dokumOcakKw() + DOKUM_YARDIMCI_KW + (dokumKurulu('otokalip') ? DOKUM_BUYUK_EKIPMAN.otokalip.kw : 0)) * DOKUM_ELEKTRIK * 1.25;
  const malz = deneme * mal.mat * (1 - h * DOKUM_HURDA_GERI);
  const cnc = t.tur === 'paket' ? t.adet * 0.0 : 0;
  return (t.fiyat - malz - elek - cnc) / t.fiyat * 100;
}

function dokumCrewHiz(n) { n = Math.min(2, n === undefined ? dokumCalisan('dokumcu').length : n); return n >= 2 ? 1.7 : n === 1 ? 1 : 0; }
// Hat başına hız: dökümcüler hatlara bölünür; otomatik kalıp hızı artırır
function dokumHatHiz(i) {
  const L = dokumHatSayisi(), n = dokumCalisan('dokumcu').length;
  const k = Math.floor(n / L) + (i < n % L ? 1 : 0);
  return dokumCrewHiz(k) * (dokumKurulu('otokalip') ? DOKUM_OTOKALIP_HIZ : 1);
}

function dokumIsEkle(is) {
  const D = S.dokum;
  if (D.isler.length >= dokumSiraMax()) { toast('Döküm sırası dolu (' + dokumSiraMax() + ' iş).', 'uyari'); return false; }
  D.isler.push(Object.assign({ yapilan: 0, hurda: 0, baslangic: S.gun, bosluk: 0, catlak: 0, eksik: 0 }, is));
  return true;
}

function dokumTeklifKabul(id, sessiz) {
  const D = S.dokum, t = D.teklif.find(x => x.id === id);
  if (!t) return false;
  if (!dokumIsEkle(Object.assign({}, t, { sonGun: S.gun + t.sure }))) return false;
  D.teklif = D.teklif.filter(x => x.id !== id);
  if (!sessiz) bildir(t.musteri + ': ' + t.adet + ' adet ' + DOKUM_MALZEME[t.malzeme].ad.toLowerCase() + (t.tur === 'paket' ? ' döküm + işleme paketi' : ' döküm işi') + ' kabul edildi (' + tl(t.fiyat) + ').', 'iyi');
  kaydet();
  return true;
}

function dokumIcIs(key) {
  const D = S.dokum;
  if (!DOKUM_MALZEME[key]) return false;
  if (!dokumIsEkle({ id: yeniId(), tur: 'ic', musteri: 'Kendi siparişlerin', malzeme: key, adet: DOKUM_KIS_ADET, fiyat: 0, sure: 99, sonGun: S.gun + 99 })) return false;
  toast(DOKUM_KIS_ADET + ' adet ' + DOKUM_MALZEME[key].ad.toLowerCase() + ' ham parça sıraya alındı.', 'bilgi');
  kaydet();
  return true;
}

function dokumIsIptal(id) {
  const D = S.dokum, is = D.isler.find(x => x.id === id);
  if (!is) return;
  if (is.tur !== 'ic' && is.yapilan > 0) { toast('Başlamış dış iş iptal edilemez.', 'uyari'); return; }
  D.isler = D.isler.filter(x => x.id !== id);
  toast('İş sıradan çıkarıldı.', 'bilgi');
  kaydet();
}

function dokumIsBitir(is) {
  const D = S.dokum, mal = DOKUM_MALZEME[is.malzeme];
  D.isler = D.isler.filter(x => x.id !== is.id);
  if (is.tur === 'ic') {
    D.ham[mal.ham] += is.yapilan; D.stat.ic += is.yapilan;
    bildir(is.yapilan + ' adet ' + mal.ad.toLowerCase() + ' ham parça stoğa girdi (stok ' + D.ham[mal.ham] + ').', 'iyi');
    return;
  }
  const gec = S.gun - is.sonGun;
  if (is.tur === 'dis') {
    const tutar = Math.round(is.fiyat * (gec > 0 ? Math.max(0.5, 1 - 0.1 * gec) : 1) / 10) * 10;
    paraEkle(tutar); D.stat.gelir += tutar; D.stat.dis++; ofisGelir('dokum', tutar, is);
    S.itibar = sinirla(S.itibar + (gec > 0 ? -3 : 2), 0, 100);
    bildir('Döküm teslim edildi: ' + is.musteri + ', ' + is.adet + ' adet. ' + tl(tutar) + ' kasaya girdi' + (gec > 0 ? ' (' + gec + ' gün gecikmeli)' : '') + '.', gec > 0 ? 'uyari' : 'iyi');
    return;
  }
  // paket: dökülen ham parçalar işleme siparişine dönüşür (malzeme bedeli yok, ham parça bizden)
  D.stat.paket++;
  const sonGun = Math.max(is.sonGun, S.gun + 3);
  S.siparisler.aktif.push({
    id: yeniId(), musteri: is.musteri, parca: is.parca, malzeme: DOKUM_MALZEME[is.malzeme].ham, kategori: is.kategori, sertifika: false,
    adet: is.adet, fiyat: is.fiyat, vade: 0, sure: sonGun - S.gun, acil: false, cycle: is.cycle, mat: 0, prog: is.prog,
    geldi: S.gun, pazarlik: true, sonGun, programli: false, makineId: null, iyi: 0, hurda: 0, gecUyari: false, paket: true
  });
  bildir(is.musteri + ' paketi: dökümler hazır, ' + is.adet + ' adet ' + is.parca + ' işleme siparişi açıldı (' + tl(is.fiyat) + ').', 'iyi');
}

// Kendi dökümünü CNC siparişinde kullan: boşluk kontrolü sende, malzeme ucuz
function hamKullan(o) {
  if (o.paket) return true;
  if (!S.dokum) return false;
  if ((S.dokum.ham[o.malzeme] || 0) > 0) { S.dokum.ham[o.malzeme]--; return true; }
  return false;
}

// ---------------------------------------------------------------------
// Saatlik ve günlük
// ---------------------------------------------------------------------
function dokumElektrikHarca(kw) {
  const D = S.dokum;
  let kwh = kw, tutar = 0;
  while (kwh > 0) {
    const k = DOKUM_ELEKTRIK_KADEME.find(x => D.kwhAy < x.kwh);
    const pay = Math.min(kwh, k.kwh - D.kwhAy);
    tutar += pay * DOKUM_ELEKTRIK * k.carpan;
    D.kwhAy += pay; kwh -= pay;
  }
  tutar *= 1 - kompIndirim();
  paraEkle(-tutar); D.stat.elektrik += tutar;
}

function dokumSaat() {
  const D = S.dokum;
  if (!D) return;
  if (elektrikYok() || isgDokumDurdu()) return;
  if (!D.isler.length) return;
  if (!dokumHazir().ok) return;
  D.oranlar = D.oranlar || [D.oran || 0, 0];
  const hatlar = dokumHatSayisi();
  const aktif = D.isler.slice(0, hatlar).map((is, i) => ({ is, i, hiz: dokumHatHiz(i) })).filter(x => x.hiz > 0);
  if (!aktif.length) return;
  // Elektrik: yanan her ocak için fatura saatlik işler
  let kw = DOKUM_YARDIMCI_KW + (dokumKurulu('otokalip') ? DOKUM_BUYUK_EKIPMAN.otokalip.kw : 0);
  for (let k = 0; k < aktif.length; k++) kw += k === 0 ? dokumOcakKw() : DOKUM_BUYUK_EKIPMAN.ocak2.kw;
  dokumElektrikHarca(kw);
  // İş güvenliği
  const g = DOKUM_GUVENLIK[D.guvenlik];
  if (sansli(DOKUM_KAZA_SAAT * g.risk * isgKazaCarpan() * isgDokumRisk() * (aktif.length > 1 ? DOKUM_KAZA_HAT2 : 1))) {
    isgKazaHaberi();
    const kisi = sec(D.ekip);
    const gun = rastgeleTam(DOKUM_KAZA_RAPOR[0], DOKUM_KAZA_RAPOR[1]);
    kisi.rapor = S.gun + 1 + gun;
    paraEkle(-DOKUM_KAZA_TAZMINAT); D.stat.kaza++;
    S.itibar = sinirla(S.itibar - 2, 0, 100);
    bildir('Dökümhanede kaza! ' + kisi.ad + ' (' + DOKUM_ROLLER[kisi.rol].ad + ') yaralandı, ' + gun + ' gün rapor aldı. Tazminat ' + tl(DOKUM_KAZA_TAZMINAT) + '.' + (D.guvenlik < 2 ? ' İş güvenliği ekipmanı kazayı azaltır.' : ''), 'kotu', { git: { sekme: 'atolye', bolum: 'dokum' } });
    return;
  }
  if (D.guvenlik === 0 && sansli(DOKUM_YANGIN_OLASILIK)) {
    D.ocakBitis = S.gun + DOKUM_YANGIN_GUN; paraEkle(-DOKUM_YANGIN_ONARIM);
    bildir('Dökümhanede yangın çıktı! Ocak ' + DOKUM_YANGIN_GUN + ' gün devre dışı, onarım ' + tl(DOKUM_YANGIN_ONARIM) + '. Yangın sistemi şart.', 'kotu', { git: { sekme: 'atolye', bolum: 'dokum' } });
    return;
  }
  // Üretim (her hat kendi işini döker)
  const hata = dokumHataOrani();
  for (const x of aktif) {
    const is = x.is, mal = DOKUM_MALZEME[is.malzeme];
    D.oranlar[x.i] += DOKUM_TEMEL_HIZ * mal.hiz * x.hiz;
    while (D.oranlar[x.i] >= 1 && is.yapilan < is.adet) {
      D.oranlar[x.i] -= 1;
      const hamFiyat = malzemeMaliyeti(briketliMat(mal)); paraEkle(-hamFiyat); D.stat.malzeme += hamFiyat; D.stat.adet++;
      if (sansli(hata)) {
        is.hurda++; D.stat.hurda++;
        const r = Math.random(), tur = r < DOKUM_HATA_DAGILIM.bosluk ? 'bosluk' : r < DOKUM_HATA_DAGILIM.bosluk + DOKUM_HATA_DAGILIM.catlak ? 'catlak' : 'eksik';
        is[tur]++; D.stat[tur]++;
        paraEkle(Math.round(mal.mat * DOKUM_HURDA_GERI));        // hurda yeniden eritilir
      } else is.yapilan++;
    }
  }
  // Tecrübe
  for (const e of D.ekip) if (!(e.rapor && S.gun < e.rapor)) e.xp += (e.rol === 'usta' || e.rol === 'dokumcu') ? 1 : 0.5;
  // Biten işler (bitince hattın kesri sıfırlanır)
  for (const x of aktif) if (x.is.yapilan >= x.is.adet) { D.oranlar[x.i] = 0; dokumIsBitir(x.is); }
  D.oran = D.oranlar[0];
}

function dokumGunluk() {
  const D = S.dokum;
  if (!D) return;
  briketGunluk();
  if ((S.gun - 1) % AYAR.odemeDongusu === 0) D.kwhAy = 0;
  dokumTeklifYenile();
  if (S.gun - D.adayGunu >= DOKUM_ADAY_YENILE_GUN) dokumAdayYenile();
  for (const e of D.ekip) if (e.rapor && S.gun === e.rapor) { e.rapor = 0; bildir(e.ad + ' (' + DOKUM_ROLLER[e.rol].ad + ') işbaşı yaptı.', 'bilgi'); }
  if (D.ocakBitis && S.gun >= D.ocakBitis) { D.ocakBitis = 0; bildir('Ocak onarıldı.', 'iyi'); }
  // Seviye atlayan ekip
  for (const e of D.ekip) {
    const sv = dokumRolSeviye(e.xp);
    if (sv > (e.sv || 1)) { bildir(e.ad + ' (' + DOKUM_ROLLER[e.rol].ad + ') seviye atladı: ' + sv + '. Döküm hatası azalıyor.', 'iyi'); e.sv = sv; }
  }
}

// ---------------------------------------------------------------------
// Vardiya sorumlusu dökümhaneyi de yönetir
// ---------------------------------------------------------------------
function sorumluDokum(sr) {
  const D = S.dokum;
  if (!D || !K().dokumSorumlu || !dokumHazir().ok) return;
  const fmu = fabrikaMuduru();
  if (D.isler.length < dokumHatSayisi() + 1 && (!fmu || sr === fmu)) {   // fabrika müdürü varsa döküm teklifini o alır
    const uyan = D.teklif.filter(t => dokumTeklifKar(t) >= K().minKar).sort((a, b) => dokumTeklifKar(b) - dokumTeklifKar(a));
    if (uyan.length) {
      const t = uyan[0];
      if (dokumTeklifKabul(t.id, true)) { sr.dokum = (sr.dokum || 0) + 1; sLog((sr.unvan || 'Sorumlu') + ' ' + sr.ad + ', ' + t.musteri + ' döküm işini aldı: ' + tl(t.fiyat) + ' (tahmini kâr %' + Math.round(dokumTeklifKar(t)) + ')', 'iyi'); }
      return;
    }
  }
  if (!D.isler.length) {                                      // iş yoksa kendi ham parça stoğunu doldur
    const bekleyen = S.siparisler.aktif.filter(o => !o.makineId && !o.paket).map(o => o.malzeme);
    const aday = Object.keys(DOKUM_MALZEME).map(k => ({ k, stok: D.ham[DOKUM_MALZEME[k].ham] || 0, talep: bekleyen.filter(m => m === DOKUM_MALZEME[k].ham).length }));
    const hedef = aday.filter(a => a.stok < 25).sort((a, b) => (b.talep - a.talep) || (a.stok - b.stok))[0];
    if (hedef && dokumIcIs(hedef.k)) { sr.dokum = (sr.dokum || 0) + 1; sLog((sr.unvan || 'Sorumlu') + ' ' + sr.ad + ' ' + DOKUM_MALZEME[hedef.k].ad.toLowerCase() + ' ham parça dökümü başlattı.', 'bilgi'); }
  }
}

// ---------------------------------------------------------------------
// Ekran: Dökümhane bölümü (atölye ekranında ayrı sekme)
// ---------------------------------------------------------------------
const DOKUM_TUM_EKIPMAN = () => Object.assign({}, DOKUM_EKIPMAN, DOKUM_BUYUK_EKIPMAN);
const DOKUM_IKON = { ocak: 'simsek', kum: 'raf', maca: 'cantasi', kumlama: 'guc', ocak2: 'simsek', otokalip: 'fabrika' };

// Paket işlerde iki aşama: 1. Döküm -> 2. İşleme (asama: hangisinde olduğu, 0 = henüz başlamadı)
function paketAsama(asama) {
  return '<div class="asama"><span class="' + (asama === 1 ? 'acik' : asama > 1 ? 'bitti' : '') + '">1. Döküm</span><i>&rarr;</i><span class="' + (asama === 2 ? 'acik' : '') + '">2. İşleme</span></div>';
}

function dokumTeklifKarti(t) {
  const kar = dokumTeklifKar(t), kalan = t.geldi + DOKUM_TEKLIF_OMRU - S.gun, paket = t.tur === 'paket';
  return '<div class="kart bolum-dokum"><div class="kart-ust"><div><h3>' + t.musteri + '</h3><div class="alt">' + DOKUM_MALZEME[t.malzeme].ad + ' · ' + t.adet + ' adet' + (paket ? ' · ' + t.parca + ' işlenecek' : '') + '</div></div><div class="fiyat">' + tl(t.fiyat) + '</div></div>' +
    (paket ? paketAsama(0) : '') +
    '<div class="etiketler"><span class="et bolum-et dokum">' + (paket ? 'Paket' : 'Döküm') + '</span><span class="et">Teslim: ' + t.sure + ' gün</span><span class="et ' + (kar >= 30 ? 'iyi' : 'uyari') + '">Tahmini kâr %' + Math.round(kar) + '</span><span class="et">' + Math.max(0, kalan) + ' gün geçerli</span></div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="dokumteklif" data-id="' + t.id + '">Kabul et</button></div></div>';
}

function dokumIsKarti(is, i) {
  const kalan = is.sonGun - S.gun, yuzde = Math.min(100, Math.round(is.yapilan / is.adet * 100)), paket = is.tur === 'paket';
  return '<div class="kart bolum-dokum ' + (i === 0 ? 'vurgulu' : '') + '"><div class="kart-ust"><div><h3>' + (is.tur === 'ic' ? 'Kendi ham parçan' : is.musteri) + '</h3><div class="alt">' + DOKUM_MALZEME[is.malzeme].ad + ' · ' + is.yapilan + '/' + is.adet + ' adet' + (paket ? ' · ' + is.parca + ' işlenecek' : '') + '</div></div><div class="fiyat">' + (is.fiyat ? tl(is.fiyat) : 'Stok') + '</div></div>' +
    (paket ? paketAsama(1) : '') +
    '<div class="cubuk iyi"><i style="width:' + yuzde + '%"></i></div>' +
    '<div class="etiketler"><span class="et bolum-et dokum">' + (paket ? 'Paket' : 'Döküm') + '</span>' + (i < dokumHatSayisi() ? '<span class="et sari">Dökülüyor' + (dokumHatSayisi() > 1 ? ' · hat ' + (i + 1) : '') + '</span>' : '<span class="et">Sırada</span>') + (is.tur !== 'ic' ? '<span class="et ' + (kalan < 0 ? 'uyari' : '') + '">' + (kalan < 0 ? Math.abs(kalan) + ' gün gecikti' : kalan + ' gün kaldı') + '</span>' : '') +
    (is.hurda ? '<span class="et uyari">' + is.hurda + ' hatalı (boşluk ' + is.bosluk + ', çatlak ' + is.catlak + ', eksik ' + is.eksik + ')</span>' : '') + '</div>' +
    (is.tur === 'ic' || !is.yapilan ? '<div class="butonlar"><button class="btn kucuk" data-act="dokumiptal" data-id="' + is.id + '">Sıradan çıkar</button></div>' : '') + '</div>';
}

// Ekip yönetimi (işe alım dahil): Personel ekranındaki Dökümhane sekmesinde gösterilir
function dokumEkipBolumu() {
  const D = S.dokum;
  return '<div class="alt">Dökümhane ekibi sadece dökümhanede çalışır; CNC tezgâhlarına operatör olarak atanamaz. CNC personeli de döküm işine atanamaz.</div>' +
    Object.entries(DOKUM_ROLLER).map(([rol, r]) => {
      const kadro = dokumEkip(rol);
      const uyeler = kadro.map(e => '<div class="satir" style="flex-wrap:wrap"><span>' + e.ad + ' · seviye ' + dokumRolSeviye(e.xp) + (e.rapor && S.gun < e.rapor ? ' · raporlu' : '') + '</span><b>' + tl(e.maas) + '/ay</b>' +
        (D.sorumluId === e.id ? '<button class="btn kucuk birincil" style="flex:1 1 100%" data-act="dokumsorbirak">Dökümhane sorumlusu · görevden al</button>' : (e.rol === 'usta' && !D.sorumluId ? '<button class="btn kucuk" style="flex:1 1 100%" data-act="dokumsor" data-id="' + e.id + '">Dökümhane sorumlusu yap · maaş +%25</button>' : '')) + '<button class="btn kucuk" style="flex:1 1 100%" data-act="dokumcikar" data-id="' + e.id + '">İşten çıkar</button></div>').join('');
      const adaylar = '';   // adaylar tek işe alım ekranında (Personel > İşe al)
      return '<div class="kart bolum-dokum"><div class="kart-ust"><h3>' + r.ad + '</h3><span class="et ' + (kadro.length ? 'iyi' : r.zorunlu ? 'uyari' : '') + '">' + kadro.length + '/' + dokumRolMax(rol) + (r.zorunlu ? ' · şart' : '') + '</span></div>' + uyeler + adaylar + '</div>';
    }).join('');
}

// Dökümhane zemini: her ekipman bir karo; dokununca alt panel açılır
function dokumKaro(id, e) {
  const D = S.dokum, sev = D.ekipman[id] || 0, maxSev = e.max || 2, secili = UI.dokumSecili === id;
  const calisiyor = id === 'ocak' && sev && D.isler.length && dokumHazir().ok;
  const durum = sev === 0 ? (e.max ? 'Büyütme (isteğe bağlı)' : 'Kurulmadı') : calisiyor ? 'Yanıyor' : maxSev === 1 ? 'Kurulu' : sev === 1 ? 'Standart' : 'Kaliteli';
  const sinif = sev === 0 ? (e.max ? 'bekle' : 'uyari') : calisiyor ? 'iyi' : 'bekle';
  return '<div class="dk ' + (secili ? 'secili' : '') + (sev === 0 ? ' yok' : '') + '" data-act="dokumsec" data-id="' + id + '">' + ik(DOKUM_IKON[id] || 'fabrika') + '<b>' + e.ad + '</b><small class="' + sinif + '">' + durum + '</small></div>';
}

function dokumBolumu() {
  const D = S.dokum, h = dokumHazir(), hata = dokumHataOrani();
  const g = DOKUM_GUVENLIK[D.guvenlik], gs = DOKUM_GUVENLIK[D.guvenlik + 1];
  const karolar = Object.entries(DOKUM_TUM_EKIPMAN()).map(([id, e]) => dokumKaro(id, e)).join('');
  const ekipSayi = D.ekip.length;
  const isler = D.isler.map(dokumIsKarti).join('') || '<div class="bos-mesaj">Döküm sırası boş. Siparişler ekranından döküm işi al.</div>';
  const ham = Object.entries(DOKUM_MALZEME).map(([k, m]) => '<div class="satir"><span>' + m.ad + ' ham parça</span><b>' + (D.ham[m.ham] || 0) + ' adet</b></div><div class="butonlar"><button class="btn kucuk" data-act="dokumic" data-m="' + k + '">+' + DOKUM_KIS_ADET + ' adet döktür</button></div>').join('');
  return '<div class="zemin dokum">' +
    '<div class="duvar span6 dokum-resim">' + ART.dokumhaneResim() + '</div>' + karolar +
    '<div class="obje span6 kisi-obje dk-ekip" data-act="personeldokum"><b>Dökümhane ekibi: ' + ekipSayi + ' kişi · ' + tl(dokumMaas()) + '/ay</b><span>Ekibi Personel > Dökümhane sekmesinden yönet · dokun</span></div>' +
    '</div>' +
    '<div class="sayfa" style="padding-top:12px">' +
    '<div class="kart ' + (h.ok ? 'vurgulu' : '') + '"><div class="kart-ust"><h3>Dökümhane durumu</h3><span class="et ' + (h.ok ? 'iyi' : 'uyari') + '">' + (h.ok ? 'Hazır' : 'Eksik var') + '</span></div>' +
    (h.ok ? '<div class="alt">Ocak yanıyor: iş varken çalışır, elektrik faturası saatlik işler.</div>' : '<div class="alt kotu">Eksik: ' + h.eksik.join(', ') + '</div>') +
    '<div class="satir"><span>Hatalı döküm oranı</span><b class="' + (hata > 0.2 ? 'kotu' : 'iyi') + '">%' + Math.round(hata * 100) + '</b></div>' +
    '<div class="satir"><span>Bu ay elektrik</span><b>' + Math.round(D.kwhAy).toLocaleString('tr-TR') + ' kWh</b></div>' +
    '<div class="satir"><span>Toplam: elektrik / malzeme / hatalı</span><b>' + tlKisa(D.stat.elektrik) + ' / ' + tlKisa(D.stat.malzeme) + ' / ' + D.stat.hurda + '</b></div>' +
    '<div class="satir"><span>İş güvenliği</span><b>' + g.ad + '</b></div>' +
    (gs ? '<div class="butonlar"><button class="btn" data-act="dokumguvenlik">' + gs.ad + ' · ' + tl(gs.ucret) + '</button></div>' : '') + '</div>' +
    dokumKampusKart() +
    '<div class="alt-baslik">Döküm sırası</div>' + isler +
    '<div class="alt">Yeni döküm siparişleri: Siparişler ekranı, filtre "Döküm" / "Paket".</div>' +
    '<div class="alt-baslik">Kendi ham parçaların</div><div class="kart"><div class="alt">Kendi dökümünle işlediğinde malzeme bedeli %' + Math.round(DOKUM_HAM_MAT_PAYI * 100) + '\'e düşer ve boşluk riski şehir ortalamasına bağlı olmaz.</div>' + ham + '</div></div>';
}

// Seçili dökümhane ekipmanı için alt panel
function dokumSheetCiz() {
  const id = UI.dokumSecili, e = id && dokumEkipmanDef(id);
  if (!e || !S.dokum) return '';
  const D = S.dokum, sev = D.ekipman[id] || 0, maxSev = e.max || 2, kilit = e.once && !dokumKurulu(e.once);
  const ucret = sev === 0 ? e.ucret : Math.round(e.ucret * DOKUM_YUKSELT_ORAN / 100) * 100;
  const durum = sev === 0 ? 'Kurulu değil' : maxSev === 1 ? 'Kurulu' : sev === 1 ? 'Standart' : 'Kaliteli';
  return '<div class="sheet-tutamak"></div>' +
    '<div class="sheet-bas"><div class="ad"><h3>' + e.ad + '</h3><div class="dm ' + (sev ? 'iyi' : 'uyari') + '">' + durum + ' · ' + e.kw + ' kW</div></div>' +
    '<button class="kapat" data-act="sheetkapat" aria-label="Kapat">' + ik('kapat') + '</button></div>' +
    '<div class="alt" style="margin-bottom:10px">' + e.aciklama + '</div>' +
    '<div class="butonlar"><button class="btn ' + (sev >= maxSev || kilit ? 'pasif' : 'birincil') + '" data-act="dokumekip" data-id="' + id + '">' + (kilit ? 'Önce ' + dokumEkipmanDef(e.once).ad.toLowerCase() : sev >= maxSev ? 'Kurulu' : sev === 0 ? 'Kur · ' + tl(ucret) : 'Kaliteliye yükselt · ' + tl(ucret)) + '</button></div>';
}
