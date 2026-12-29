'use strict';
/* =====================================================================
   proje.js — Düzenli müşteriler ve büyük kalıp projeleri.
   Proje teklifini vardiya sorumlusu ASLA kendi başına kabul etmez: hep patrona sorulur.
   Proje partilere bölünür; her parti normal bir sipariş gibi makinede üretilir (o.projeId),
   ama ödemesi proje planına göre yapılır (avans, ara ödemeler, kalan).
   ===================================================================== */

// ---------------------------------------------------------------------
// Düzenli müşteriler
// ---------------------------------------------------------------------
function musteriKayit(ad) {
  if (!S.musteriler[ad]) S.musteriler[ad] = { teslim: 0, memnun: 100, hassas: +rastgele(0.6, 1.4).toFixed(2), kayip: false, kayipGun: 0 };
  return S.musteriler[ad];
}

// Teslim alan müşterinin memnuniyeti güncellenir (geç teslim düşürür)
function musteriTeslim(ad, gec) {
  const c = musteriKayit(ad);
  c.teslim++;
  c.memnun = sinirla(c.memnun + (gec ? -MUSTERI_GEC_DUSUS : MUSTERI_TESLIM_ARTIS), 0, 100);
}

// Teklif için müşteri seç: kaybedilenler gelmez; hepsi gittiyse yeni müşteri çıkar
function musteriSec(liste) {
  let acik = liste.filter(ad => !(S.musteriler[ad] && S.musteriler[ad].kayip));
  // yakın zamanda şikâyet eden müşteri bir süre az iş verir
  const taze = acik.filter(ad => !(S.musteriler[ad] && S.musteriler[ad].sikGun && S.gun - S.musteriler[ad].sikGun < 30 && Math.random() < 0.7));
  if (taze.length) acik = taze;
  return acik.length ? sec(acik) : sec(YENI_MUSTERILER);
}

function duzenliMusteriler() {
  return Object.keys(S.musteriler)
    .map(ad => Object.assign({ ad }, S.musteriler[ad]))
    .filter(c => c.teslim >= MUSTERI_DUZENLI_TESLIM && !c.kayip)
    .sort((a, b) => b.teslim - a.teslim);
}

// ---------------------------------------------------------------------
// Kapasite ve analiz
// ---------------------------------------------------------------------
const projeGunSaat = () => AYAR.mesaiBit - AYAR.mesaiBas;
const projeMakineler = (kopru, eksen) => S.makineler.filter(m => !m.atRezerve && S.gun >= m.kurulumGunu && (!kopru || makineDef(m).kopru) && (makineDef(m).eksenSeviye || 0) >= (eksen || 0));
const kopruVar = () => projeMakineler(true).length > 0;
const makineHizi = m => makineDef(m).hiz * m.carp.hiz * (1 + 0.08 * m.yukselt);

// Atölyenin boyutuna göre teklif üretir: adet, fiyat ve süre makine kapasitesine uyar
function projeTeklifUret() {
  const ozel = PROJE_TURLERI.filter(x => (x.kopru || x.eksen) && (!x.kopru || kopruVar()) && (!x.eksen || (S.sanayi && projeMakineler(false, x.eksen).length > 0)));
  const tur = (ozel.length && sansli(DEV_PROJE_ORAN)) ? sec(ozel) : sec(PROJE_TURLERI.filter(x => !x.kopru && !x.eksen));
  const mk = projeMakineler(tur.kopru, tur.eksen);
  const H = mk.reduce((t, m) => t + makineHizi(m), 0);
  const cycle = Math.round(rastgele(tur.cycle[0], tur.cycle[1]));
  const sure = sec(PROJE_SURELER);
  const yuk = rastgele(PROJE_YUK[0], PROJE_YUK[1]);
  const partiBoyu = 3;
  let adet = Math.round(yuk * H * projeGunSaat() * PROJE_VERIM * sure / (cycle * 1.1) / partiBoyu) * partiBoyu;
  adet = Math.max(partiBoyu * 3, adet);
  const sh = sehir();
  const birim = Math.round(cycle * PROJE_SAAT_FIYAT * GENEL_FIYAT_CARPANI * sh.fiyatCarpan * PROJE_FIYAT_PRIM * (S.sanayi ? SANAYI_PROJE_PRIM : 1) * (tur.fiyatCarpan || 1) * rastgele(0.96, 1.06) / 100) * 100;
  return {
    id: yeniId(), musteri: sec(tur.musteriler), parca: tur.parca, malzeme: tur.malzeme, kategori: 'kalip', kopru: !!tur.kopru, eksen: tur.eksen || 0,
    adet, partiBoyu, cycle, mat: Math.round(cycle * tur.matSaat / 10) * 10, prog: tur.prog,
    fiyat: Math.round(adet * birim / 1000) * 1000, sure,
    geldi: S.gun, bitis: S.gun + PROJE_TEKLIF_OMRU, pazarlik: false, kismen: false
  };
}

// Patrona gösterilecek analiz
function projeAnaliz(t) {
  const mk = projeMakineler(t.kopru, t.eksen).slice().sort((a, b) => makineHizi(b) - makineHizi(a));
  const H = mk.reduce((x, m) => x + makineHizi(m), 0) || 1;
  const gs = projeGunSaat(), saat = t.adet * t.cycle;
  const tamGun = Math.ceil(saat / (H * gs * PROJE_VERIM));            // bütün makineler projeye ayrılırsa
  const gereken = saat / (t.sure * gs * PROJE_VERIM);                  // teslime yetişmek için gereken toplam hız
  const yetmez = gereken > H;
  // Hangi makineler kaç gün dolu kalır (en hızlıdan başlayarak)
  let kalan = Math.min(gereken, H), dolu = [], makGun = 0;
  for (const m of mk) {
    if (kalan <= 0) break;
    const h = makineHizi(m), pay = Math.min(1, kalan / h);
    const gun = Math.min(yetmez ? tamGun : t.sure, Math.ceil((yetmez ? tamGun : t.sure) * pay));
    dolu.push({ ad: m.ad, gun, tam: pay >= 1 });
    makGun += gun; kalan -= h;
  }
  const yukOran = Math.min(1, gereken / H);
  const malzeme = Math.round(t.adet * t.mat * 1.06);
  const uc = Math.round(t.adet * PROJE_ASINMA / MATERYALLER[t.malzeme].omurParca * UCLAR.ucuz.fiyat);
  const ortMaas = S.personel.length ? S.personel.reduce((x, p) => x + p.maas, 0) / S.personel.length : 0;
  const iscilik = Math.round(makGun * ortMaas / AYAR.odemeDongusu);
  const kar = t.fiyat - malzeme - uc - iscilik;
  const araToplam = PROJE_ARA_ODEME.reduce((x, a) => x + a.oran, 0);
  const musteriler = duzenliMusteriler().slice(0, 4).map(c => {
    const son = c.memnun - PROJE_MEMNUN_DUSUS * 0.6 * t.sure * Math.max(0.35, yukOran);   // arada siparişlerini karşılarsan düşüş daha yavaş olur
    return { ad: c.ad, memnun: Math.round(c.memnun), risk: son < MUSTERI_KAYIP_ESIK + 15 ? 'yuksek' : son < 60 ? 'orta' : 'dusuk' };
  });
  return {
    tamGun, yetmez, dolu, yukOran, malzeme, uc, iscilik, kar, karOran: kar / t.fiyat * 100, musteriler,
    avans: Math.round(t.fiyat * PROJE_AVANS), son: Math.round(t.fiyat * (1 - PROJE_AVANS - araToplam)),
    ara: PROJE_ARA_ODEME.map(a => ({ esik: a.esik, tutar: Math.round(t.fiyat * a.oran) })),
    cezaGun: Math.round(t.fiyat * PROJE_CEZA_GUNLUK / 10) * 10
  };
}

// ---------------------------------------------------------------------
// Teklif ve karar
// ---------------------------------------------------------------------
function projeKaybet(sebep) {
  bildir(sebep, 'bilgi');
  S.projeTeklif = null; S.projeSon = S.gun;
}

function projePazarlik(tur) {
  const t = S.projeTeklif;
  if (!t || t.pazarlik) return;
  t.pazarlik = true;
  enerjiHarca(3);
  const ihtimal = sinirla(0.5 + S.itibar * 0.003 + sehir().pazarlik - (tur === 'sure' ? 0.05 : 0), 0.1, 0.85);
  if (sansli(ihtimal)) {
    if (tur === 'para') {
      const y = rastgele(PROJE_PAZARLIK_PARA[0], PROJE_PAZARLIK_PARA[1]);
      t.fiyat = Math.round(t.fiyat * (1 + y) / 1000) * 1000;
      toast(t.musteri + ' %' + Math.round(y * 100) + ' fazlasını kabul etti.', 'iyi');
    } else {
      const ek = Math.ceil(t.sure * rastgele(PROJE_PAZARLIK_SURE[0], PROJE_PAZARLIK_SURE[1]));
      t.sure += ek;
      toast(t.musteri + ' ' + ek + ' gün ek süre verdi.', 'iyi');
    }
  } else if (sansli(0.25)) {
    projeKaybet(t.musteri + ' pazarlığa kızıp projeyi başka atölyeye verdi.');
    toast('Proje uçtu: ' + t.musteri + ' başka atölyeye gitti.', 'kotu');
  } else {
    toast(t.musteri + ' ısrar etti: teklif aynen geçerli.', 'uyari');
  }
  kaydet();
}

// Adedin yarısını al: müşteri bazen "ya hep ya hiç" der
function projeKismen() {
  const t = S.projeTeklif;
  if (!t || t.kismen) return;
  t.kismen = true;
  if (!sansli(PROJE_KISMEN_KABUL)) { toast(t.musteri + ': "Ya hepsi ya hiç" dedi. Teklif aynen duruyor.', 'uyari'); kaydet(); return; }
  const adet = Math.max(t.partiBoyu * 2, Math.round(t.adet / 2 / t.partiBoyu) * t.partiBoyu);
  t.fiyat = Math.round(t.fiyat * adet / t.adet / 1000) * 1000;
  t.sure = Math.ceil(t.sure * 0.6);
  t.adet = adet;
  projeBaslat(t);
}

function projeReddet() {
  if (!S.projeTeklif) return;
  projeKaybet('Büyük proje teklifini reddettin.');
}

// Kalıp projesi kalıphane ister: en az KALIPHANE_MIN_KALIPCI kalıpçı yoksa kabul edilemez (aksi halde proje aylarca gecikip itibarı bitirir)
// Köprülü tezgâh isteyen iş/proje: köprülü makine yoksa kabul edilemez (eski teklif, makine satılmış olabilir)
const tornaEngel = o => (typeof savunmaEngel === 'function' && savunmaEngel(o)) || !(o && o.torna && !tornaMakineVar(o.torna)) ? (typeof savunmaEngel === 'function' ? savunmaEngel(o) : '') : (o.torna >= 2 ? 'Döner takımlı (C eksenli) torna gerekir. Mağaza > Torna (sanayi sitesi).' : 'Torna gerekir. Mağaza > Torna (sanayi sitesi).');
const kopruEngel = o => (o && o.kopru && !kopruVar()) ? 'Köprülü tezgâh gerekir. Mağaza > Köprülü tezgâh (sanayi sitesi, tavan vinci şart).' : (typeof kaliteIsEngeli === 'function' ? kaliteIsEngeli(o) : '');
function projeEngel(t) {
  const ke = kopruEngel(t || S.projeTeklif);
  if (ke) return ke;
  const n = kalipciler().length;
  return n < KALIPHANE_MIN_KALIPCI ? 'Bu proje en az ' + KALIPHANE_MIN_KALIPCI + ' kalıpçı gerektirir (şu an ' + n + '). Önce Personel > İşe alım bölümünden kalıpçı al.' : '';
}
function projeBaslat(t) {
  if (projeEngel()) { toast(projeEngel(), 'uyari'); return; }
  const avans = Math.round(t.fiyat * PROJE_AVANS);
  S.proje = {
    id: t.id, musteri: t.musteri, parca: t.parca, malzeme: t.malzeme, adet: t.adet, partiBoyu: t.partiBoyu, kopru: !!t.kopru, eksen: t.eksen || 0,
    cycle: t.cycle, mat: t.mat, prog: t.prog, fiyat: t.fiyat, sure: t.sure,
    basla: S.gun, sonGun: S.gun + t.sure, biten: 0, partiNo: 0, araOdendi: [], alinan: avans,
    ceza: 0, fason: [], hurda: 0, gecUyari: false
  };
  S.projeTeklif = null;
  paraEkle(avans); ses('kabul');
  bildir(t.musteri + ' projesi başladı: ' + t.adet + ' adet ' + t.parca + ', ' + t.sure + ' gün. Avans ' + tl(avans) + ' kasaya girdi.', 'iyi');
  S.proje.tasarimBitis = S.gun + tasarimSure(); S.proje.revKontrol = false;   // tasarım aşaması
  projePartiUret();
  kaydet();
}

// ---------------------------------------------------------------------
// Parti üretimi
// ---------------------------------------------------------------------
const projePartileri = () => S.siparisler.aktif.filter(o => S.proje && o.projeId === S.proje.id);

function projeKalanHavuz() {
  const P = S.proje;
  return P.adet - P.biten - projePartileri().reduce((t, o) => t + o.adet, 0) - P.fason.reduce((t, f) => t + f.adet, 0);
}

// Açık parti sayısı: makine sayısı + 1 bekleyen (fasona verilebilsin diye)
function projePartiUret() {
  const P = S.proje;
  if (!P) return;
  if (P.tasarimBitis && S.gun < P.tasarimBitis) return;                  // tasarım sürüyor
  const hedef = projeMakineler(P.kopru, P.eksen).length + 1;
  while (projePartileri().length < hedef && projeKalanHavuz() > 0) {
    const adet = Math.min(P.partiBoyu, projeKalanHavuz());
    P.partiNo++;
    S.siparisler.aktif.push({
      id: yeniId(), musteri: P.musteri, parca: P.parca + ' · parti ' + P.partiNo, malzeme: P.malzeme, kategori: 'kalip', sertifika: false,
      adet, fiyat: Math.round(P.fiyat * adet / P.adet / 10) * 10, vade: 0, sure: P.sure, acil: false,
      cycle: P.cycle, mat: P.mat, prog: P.prog, geldi: S.gun, pazarlik: true, asinma: PROJE_ASINMA,
      sonGun: P.sonGun, programli: false, makineId: null, iyi: 0, hurda: 0, gecUyari: false, projeId: P.id, kopru: !!P.kopru, eksenGerek: P.eksen || 0
    });
  }
}

// Bir parti teslim edildi (teslimEt buraya yönlendirir)
function projeParti(o, m) {
  S.siparisler.aktif = S.siparisler.aktif.filter(x => x.id !== o.id);
  if (m) { m.siparisId = null; m.ilerleme = 0; }
  const P = S.proje;
  if (!P || P.id !== o.projeId) return;
  P.biten += o.adet; P.hurda += o.hurda || 0;
  if (typeof kdParti === 'function') kdParti(o);
  S.istat.teslim++; ses('kasa');
  PROJE_ARA_ODEME.forEach((a, i) => {
    if (!P.araOdendi[i] && P.biten / P.adet >= a.esik) {
      const tutar = Math.round(P.fiyat * a.oran);
      P.araOdendi[i] = true; P.alinan += tutar; paraEkle(tutar); ofisGelir('cnc', tutar);
      bildir('Proje ara ödemesi: ' + P.musteri + ' %' + Math.round(a.esik * 100) + ' teslimat için ' + tl(tutar) + ' ödedi.', 'iyi');
    }
  });
  if (P.biten >= P.adet) { projeBitir(); return; }
  bildir(P.parca + ' partisi teslim edildi (' + P.biten + '/' + P.adet + ').', 'bilgi');
  projePartiUret();
}

function projeBitir() {
  const P = S.proje;
  const kalan = Math.round(P.fiyat * (1 - PROJE_AVANS - PROJE_ARA_ODEME.reduce((x, a) => x + a.oran, 0)));
  const net = Math.max(0, kalan - Math.round(P.ceza));
  paraEkle(net); ofisGelir('cnc', net);
  const gec = S.gun - P.sonGun;
  S.itibar = sinirla(S.itibar + (gec > 0 ? 3 : 10), 0, 100);
  bildir('Proje tamamlandı: ' + P.musteri + ' ' + P.adet + ' adet ' + P.parca + ' teslim aldı. Son ödeme ' + tl(net) + (P.ceza ? ' (gecikme cezası ' + tl(P.ceza) + ' kesildi)' : '') + '. Toplam ' + tl(P.alinan + net) + '.', 'iyi');
  S.istat.proje = (S.istat.proje || 0) + 1;
  S.proje = null; S.projeSon = S.gun;
  for (const o of S.siparisler.aktif.filter(x => x.projeId)) { const m = o.makineId ? makineBul(o.makineId) : null; if (m) { m.siparisId = null; m.ilerleme = 0; } }
  S.siparisler.aktif = S.siparisler.aktif.filter(o => !o.projeId);
}

// ---------------------------------------------------------------------
// Fason: bekleyen partiyi komşu atölyeye ver
// ---------------------------------------------------------------------
function projeFasonBilgi() {
  const P = S.proje;
  if (!P) return null;
  const o = projePartileri().find(x => !x.makineId && !x.bitti);
  if (!o) return null;
  const ucret = Math.round(o.fiyat * PROJE_FASON_MALIYET / 10) * 10;
  const gun = Math.ceil(o.adet * o.cycle / (1 * projeGunSaat() * PROJE_VERIM)) + 2;
  return { o, ucret, gun };
}

function projeFason() {
  const b = projeFasonBilgi();
  if (!b) { toast('Fasona verilecek boşta parti yok.', 'uyari'); return; }
  if (S.para < b.ucret) { toast('Fason ücreti için kasa yetmiyor: ' + tl(b.ucret), 'uyari'); return; }
  const P = S.proje;
  paraEkle(-b.ucret);
  S.siparisler.aktif = S.siparisler.aktif.filter(x => x.id !== b.o.id);
  P.fason.push({ adet: b.o.adet, donus: S.gun + b.gun, ucret: b.ucret });
  bildir('Komşu atölyeye ' + b.o.adet + ' adet fason verildi: ' + tl(b.ucret) + ', ' + b.gun + ' günde döner.', 'bilgi');
  projePartiUret();
  kaydet();
}

// ---------------------------------------------------------------------
// Günlük işler
// ---------------------------------------------------------------------
// Projeye ayrılmış makine oranı (düzenli müşterilere zaman kalmaz)
function projeYuk() {
  const mk = projeMakineler();
  if (!mk.length) return 0;
  const n = mk.filter(m => { const o = m.siparisId ? aktifSiparis(m.siparisId) : null; return o && o.projeId; }).length;
  return n / mk.length;
}

function projeGunluk() {
  if (S.iflas) return;
  // Teklifin süresi doldu mu
  if (S.projeTeklif && S.gun > S.projeTeklif.bitis && !CEVRIMDISI.aktif) {
    bildir(S.projeTeklif.musteri + ' kalıp projesi için beklemekten vazgeçti.', 'bilgi');
    S.projeTeklif = null; S.projeSon = S.gun;
    S.olaylar = S.olaylar.filter(o => o.tip !== 'proje' || (o.sube || SUBE_CUR) !== SUBE_CUR);
  }
  // Yeni teklif
  if (!S.proje && !S.projeTeklif && S.gun >= PROJE_ILK_GUN && S.gun - S.projeSon >= PROJE_ARA_GUN &&
      projeMakineler().length >= PROJE_MIN_MAKINE && sansli(PROJE_GUNLUK_OLASILIK * satisProjeCarpan())) {
    S.projeTeklif = projeTeklifUret();
    S.olaylar.push({ tip: 'proje' });
    bildir(S.projeTeklif.musteri + ' büyük bir kalıp projesi teklif etti: ' + S.projeTeklif.adet + ' adet, ' + tl(S.projeTeklif.fiyat) + '.', 'iyi', { sev: 2, popup: false });
    if (S.sorumlu) sLog('Sorumlu ' + S.sorumlu.ad + ': büyük proje teklifini kurallara bakmadan sana bıraktı. Karar senin.', 'bilgi');
  }
  const P = S.proje;
  if (P) {
    // Fasondan dönenler
    for (const f of P.fason.slice()) {
      if (S.gun < f.donus) continue;
      P.fason = P.fason.filter(x => x !== f);
      const bozuk = sansli(PROJE_FASON_HATA) ? 1 : 0;
      P.biten += f.adet - bozuk;
      bildir('Fasoncu ' + f.adet + ' adet ' + P.parca + ' teslim etti' + (bozuk ? ' (1 parçayı bozdu, yeniden yapılacak)' : '') + '.', bozuk ? 'uyari' : 'iyi');
      PROJE_ARA_ODEME.forEach((a, i) => {
        if (!P.araOdendi[i] && P.biten / P.adet >= a.esik) {
          const tutar = Math.round(P.fiyat * a.oran);
          P.araOdendi[i] = true; P.alinan += tutar; paraEkle(tutar);
          bildir('Proje ara ödemesi: ' + P.musteri + ' ' + tl(tutar) + ' ödedi.', 'iyi');
        }
      });
    }
    if (P.biten >= P.adet) { projeBitir(); }
    else {
      projeTasarimKontrol(P);
      projeDenemeKontrol(P);
      projePartiUret();
      // Gecikme cezası
      if (S.gun > P.sonGun) {
        P.ceza = Math.min(P.fiyat * PROJE_CEZA_TAVAN, P.ceza + P.fiyat * PROJE_CEZA_GUNLUK);
        if (!P.gecUyari) { P.gecUyari = true; S.itibar = sinirla(S.itibar - 4, 0, 100); bildir(P.musteri + ' projesinin teslim günü geçti! Her gün ceza işliyor (' + tl(Math.round(P.fiyat * PROJE_CEZA_GUNLUK)) + ').', 'kotu'); }
        else if ((S.gun - P.sonGun) % 5 === 0) S.itibar = sinirla(S.itibar - 1, 0, 100);
      } else if ((S.gun - P.basla) % 15 === 0) {
        bildir('Proje durumu: %' + Math.round(P.biten / P.adet * 100) + ' tamam, ' + (P.sonGun - S.gun) + ' gün kaldı.', 'bilgi', false);
      }
      // Proje süresince makinelere zaman ayrılamayan düzenli müşteriler küser
      const yuk = Math.max(0.35, projeYuk());
      for (const c of duzenliMusteriler()) {
        const kay = S.musteriler[c.ad];
        kay.memnun = Math.max(0, kay.memnun - PROJE_MEMNUN_DUSUS * kay.hassas * yuk);
        if (kay.memnun < MUSTERI_UYARI_ESIK && !kay.uyari) {
          kay.uyari = true;
          bildir(c.ad + ' sipariş veremiyor, sabrı azalıyor. Başka atölyeye kayabilir.', 'uyari');
        }
        if (kay.memnun < MUSTERI_KAYIP_ESIK) {
          kay.kayip = true; kay.kayipGun = S.gun; kay.uyari = false;
          S.siparisler.teklif = S.siparisler.teklif.filter(t => t.musteri !== c.ad);
          bildir(c.ad + ' başka atölyeyle çalışmaya başladı.', 'kotu', 1);
        }
      }
    }
  } else {
    // Proje yokken müşteriler yavaşça toparlanır
    for (const ad in S.musteriler) {
      const c = S.musteriler[ad];
      if (!c.kayip && c.memnun < 100) { c.memnun = Math.min(100, c.memnun + MUSTERI_TOPARLANMA); if (c.memnun >= MUSTERI_UYARI_ESIK) c.uyari = false; }
    }
  }
  // Kaybedilen müşteri bir süre sonra geri dönebilir
  for (const ad in S.musteriler) {
    const c = S.musteriler[ad];
    if (c.kayip && S.gun - c.kayipGun >= MUSTERI_GERI_GUN) {
      c.kayip = false; c.memnun = 60; c.uyari = false;
      bildir(ad + ' yeniden sipariş vermek istiyor.', 'iyi');
    }
  }
}
