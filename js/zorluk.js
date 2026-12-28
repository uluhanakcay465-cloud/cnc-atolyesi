'use strict';
/* =====================================================================
   zorluk.js — Geç oyun zorlukları (Aşama 4). Büyüklükle artar, küçük atölyeye dokunmaz, hepsi önceden haber verilir.
   Ölçek: tesislerdeki toplam makine 20 ve altı -> 0 (hiçbir zorluk yok), 50 -> 1.
   Zorluklar: sektörel durgunluk (haberli), enflasyon/maaş zammı talebi, rakip transferi (karşı teklif şansı),
   alacak riski (tek müşteri bağımlılığı uyarısı, ödeme gecikmesi, nadir konkordato; alacak sigortası ile korunma).
   Durum S.zorluk (tembel).
   ===================================================================== */
const ZOR = {
  BASLANGIC_MAKINE: 20, TAM_MAKINE: 50,
  KRIZ_ARA: 480, KRIZ_HABER: 30, KRIZ_SURE: [60, 90],
  ZAM_ARA: [200, 320], ZAM_HABER: 20, ZAM_KARAR: 15,
  TRANSFER_ARA: 160, TRANSFER_KARAR: 7, TRANSFER_ZAM: 0.2,
  BAGIMLI: 0.35, GECIKME_HABER: 20, GECIKME_SURE: 60, GECIKME_GUN: 30, SIGORTA_AYLIK: 40000
};
const zS = () => (S.zorluk || (S.zorluk = { sonKriz: 0, sonZam: 0, sonTransfer: 0, sonUyari: 0, sonGecik: 0, kriz: null, zam: null, tr: null, mus: {}, bekle: [], gecik: null, sigorta: false, redBaski: 0, zamSay: 0 }));
const zTesisMakine = () => krediTesisleri().reduce((t, V) => t + V.makineler.length, 0);
const zOlcek = () => sinirla((zTesisMakine() - ZOR.BASLANGIC_MAKINE) / (ZOR.TAM_MAKINE - ZOR.BASLANGIC_MAKINE), 0, 1);
// Büyük işletme vergisi: ciro büyüdükçe daha yüksek dilim (20 makine ve altı muaf). Aylık gidere katılır.
const zVergiOran = () => 0.15 * zOlcek();
function zVergiGider() {
  if (!S || subedeMi()) return 0;
  const o = zOlcek(); if (o <= 0) return 0;
  const h = (S.gelir30 || []).slice(-30);
  return Math.round(zVergiOran() * h.reduce((t, x) => t + x, 0) / 1000) * 1000;
}
const zorlukGider = () => ((S && S.zorluk && S.zorluk.sigorta && !subedeMi()) ? ZOR.SIGORTA_AYLIK : 0) + zVergiGider();
const zRastgele = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const zKrizAktif = () => { const k = S && S.zorluk && S.zorluk.kriz; return !!(k && S.gun >= k.bas && S.gun < k.bit); };
const zTalepCarpan = () => (zKrizAktif() ? 1 - S.zorluk.kriz.siddet : 1);

// ---- Sektörel durgunluk ----
function zKrizGunluk() {
  const Z = zS(), o = zOlcek();
  if (Z.kriz) {
    if (S.gun === Z.kriz.bas) bildir('Sektörde durgunluk başladı: ' + (Z.kriz.bit - Z.kriz.bas) + ' gün boyunca yeni iş teklifleri yaklaşık %' + Math.round(Z.kriz.siddet * 100) + ' azalacak. İhracat ve ana sanayi sözleşmeleri bundan az etkilenir.', 'uyari', { sev: 1, onemli: true });
    if (S.gun >= Z.kriz.bit) { bildir('Durgunluk sona erdi, sipariş akışı normale dönüyor.', 'iyi', { sev: 1 }); Z.sonKriz = S.gun; Z.kriz = null; }
    return;
  }
  if (o < 0.05 || S.gun < 500 || S.gun - Z.sonKriz < ZOR.KRIZ_ARA) return;
  if (!sansli(0.004 + 0.004 * o)) return;
  const sure = zRastgele(ZOR.KRIZ_SURE[0], ZOR.KRIZ_SURE[1]);
  Z.kriz = { bas: S.gun + ZOR.KRIZ_HABER, bit: S.gun + ZOR.KRIZ_HABER + sure, siddet: Math.round((0.10 + 0.15 * o) * 100) / 100 };
  bildir('Önümüzdeki ' + Math.round(sure / 30) + ' ay sektörde durgunluk bekleniyor (' + ZOR.KRIZ_HABER + ' gün sonra başlar). Nakit rezervi tutmak ve ihracat/yıllık sözleşmelere yönelmek iyi olur.', 'uyari', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
}

// ---- Enflasyon / maaş zammı ----
const zZamMaliyet = oran => S.personel.reduce((t, p) => t + p.maas, 0) * oran;
function zZamGunluk() {
  const Z = zS(), o = zOlcek();
  if (!Z.zam) {
    if (o < 0.05 || S.gun < 250 || S.gun - Z.sonZam < Z.zamAra) return;
    if (Z.zamAra === undefined) { Z.zamAra = zRastgele(ZOR.ZAM_ARA[0], ZOR.ZAM_ARA[1]); return; }
    Z.zam = { talep: S.gun + ZOR.ZAM_HABER, oran: Math.round((0.06 + 0.08 * o + Math.random() * 0.02) * 100) / 100, durum: 'haber' };
    bildir('Enflasyon yüksek: yaklaşık ' + ZOR.ZAM_HABER + ' gün içinde çalışanlar %' + Math.round(Z.zam.oran * 100) + ' maaş zammı isteyecek. Önceden bütçe ayır.', 'uyari', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
    return;
  }
  if (Z.zam.durum === 'haber' && S.gun >= Z.zam.talep) {
    Z.zam.durum = 'karar'; Z.zam.son = S.gun + ZOR.ZAM_KARAR;
    bildir('Maaş zammı talebi geldi: %' + Math.round(Z.zam.oran * 100) + ' (aylık +' + tl(Math.round(zZamMaliyet(Z.zam.oran))) + '). ' + ZOR.ZAM_KARAR + ' gün içinde karar ver (Ofis > Hedefler ve yatırımlar). Karar vermezsen reddedilmiş sayılır.', 'uyari', { sev: 1, onemli: true, popup: true, git: { sekme: 'ofis' } });
  } else if (Z.zam.durum === 'karar' && S.gun >= Z.zam.son && !CEVRIMDISI.aktif) zZamUygula('red', true);   // oyuncu yokken süre işlemez
}
function zZamUygula(secim, otomatik) {
  const Z = zS(); if (!Z.zam || Z.zam.durum !== 'karar') return;
  const oran = secim === 'tam' ? Z.zam.oran : secim === 'yarim' ? Z.zam.oran / 2 : 0;
  for (const p of S.personel) {
    if (oran > 0) p.maas = Math.round(p.maas * (1 + oran) / 100) * 100;
    if (secim === 'tam') { p.moral = sinirla(moralDeger(p) + 3, 0, 100); p.sadakat = sinirla((p.sadakat === undefined ? 60 : p.sadakat) + 4, 0, 100); }
    else if (secim === 'yarim') p.sadakat = sinirla((p.sadakat === undefined ? 60 : p.sadakat) + 1, 0, 100);
    else { p.moral = sinirla(moralDeger(p) - 3, 0, 100); p.sadakat = sinirla((p.sadakat === undefined ? 60 : p.sadakat) - 3, 0, 100); }
  }
  if (secim === 'red') Z.redBaski = S.gun + 120;
  Z.sonZam = S.gun; Z.zamAra = zRastgele(ZOR.ZAM_ARA[0], ZOR.ZAM_ARA[1]); Z.zamSay++;
  bildir(secim === 'red' ? (otomatik ? 'Zam talebine süre içinde cevap verilmedi: reddedildi. ' : 'Zam talebi reddedildi. ') + 'Moral biraz düştü; önümüzdeki 4 ay rakip firmalar ustalarına daha çok göz dikebilir.' : 'Maaşlara %' + Math.round(oran * 100) + ' zam yapıldı (aylık +' + tl(Math.round(zZamMaliyet(oran / (1 + oran)))) + '). Ekip memnun.', secim === 'red' ? 'uyari' : 'iyi', { sev: 1 });
  Z.zam = null; kaydet();
}

// ---- Rakip transferi ----
const ZOR_RAKIPLER = ['Marmara CNC Sanayi', 'Kuzey Tezgâh', 'Ege Hassas İmalat', 'Çelikkaya Makina', 'Doğu Freze'];
function zTransferAdaylari() { return S.personel.filter(p => !p.hamza && p.durum === 'ok' && (p.seviye >= 3 || camcilar().includes(p))); }
function zTransferGunluk() {
  const Z = zS(), o = zOlcek();
  if (Z.tr) {
    const p = personelBul(Z.tr.pid);
    if (!p) { Z.tr = null; return; }
    if (S.gun >= Z.tr.son && !CEVRIMDISI.aktif) {
      S.personel = S.personel.filter(x => x.id !== p.id);
      for (const m of S.makineler) { if (m.operatorId === p.id) m.operatorId = null; if (m.geceOperatorId === p.id) m.geceOperatorId = null; }
      bildir(p.ad + ' rakip firmaya (' + Z.tr.firma + ') geçti. İşe alım listesinde yeni adaylara bak.', 'uyari', { sev: 1 });
      Z.sonTransfer = S.gun; Z.tr = null; kaydet();
    }
    return;
  }
  if (o < 0.2 || S.gun - Z.sonTransfer < ZOR.TRANSFER_ARA) return;
  if (!sansli(0.012 * o * (Z.redBaski > S.gun ? 2 : 1))) return;
  const L = zTransferAdaylari().sort((a, b) => b.maas - a.maas).slice(0, 5);
  if (!L.length) return;
  const p = sec(L), firma = sec(ZOR_RAKIPLER);
  if ((p.sadakat === undefined ? 60 : p.sadakat) >= 75) { bildir(firma + ', ' + p.ad + '\'a teklif yaptı ama ' + p.ad + ' reddetti: ekibe bağlı.', 'iyi', { sev: 0 }); Z.sonTransfer = S.gun; return; }
  Z.tr = { pid: p.id, firma, maas: Math.round(p.maas * (1 + ZOR.TRANSFER_ZAM) / 100) * 100, son: S.gun + ZOR.TRANSFER_KARAR };
  bildir(firma + ', ' + p.ad + '\'a %' + Math.round(ZOR.TRANSFER_ZAM * 100) + ' fazla maaşla teklif yaptı. ' + ZOR.TRANSFER_KARAR + ' gün içinde karşı teklif verebilirsin (Ofis > Hedefler ve yatırımlar).', 'uyari', { sev: 1, onemli: true, popup: true, git: { sekme: 'ofis' } });
}
function zKarsiTeklif() {
  const Z = zS(); if (!Z.tr) return;
  const p = personelBul(Z.tr.pid); if (!p) { Z.tr = null; return; }
  p.maas = Z.tr.maas; p.sadakat = sinirla((p.sadakat === undefined ? 60 : p.sadakat) + 8, 0, 100);
  bildir(p.ad + ' karşı teklifi kabul etti, aramızda kaldı. Yeni maaş ' + tl(p.maas) + '.', 'iyi', { sev: 1 });
  Z.sonTransfer = S.gun; Z.tr = null; kaydet();
}
function zBirak() {
  const Z = zS(); if (!Z.tr) return;
  Z.tr.son = S.gun; zTransferGunluk(); kaydet();
}

// ---- Alacak riski ve tek müşteri bağımlılığı ----
function zorlukTeslim(tutar, o) {
  if (subedeMi() || !o || !o.musteri || !tutar) return tutar;
  const Z = zS();
  Z.mus[o.musteri] = (Z.mus[o.musteri] || 0) + tutar;
  const G = Z.gecik;
  if (G && G.musteri === o.musteri && S.gun >= G.bas && S.gun < G.bit) {
    const tut = Math.round(tutar * 0.5);
    Z.bekle.push({ gun: S.gun + G.gun, tutar: tut, musteri: o.musteri });
    return tutar - tut;
  }
  return tutar;
}
function zMusteriPay() {
  const Z = zS(), L = Object.entries(Z.mus), top = L.reduce((t, x) => t + x[1], 0);
  if (!L.length) return null;
  L.sort((a, b) => b[1] - a[1]);
  return { ad: L[0][0], pay: L[0][1] / Math.max(1, top), top };
}
function zAlacakGunluk() {
  const Z = zS(), o = zOlcek();
  if (S.gun % 30 === 0) for (const k in Z.mus) { Z.mus[k] = Math.round(Z.mus[k] * 0.7); if (Z.mus[k] < 1000) delete Z.mus[k]; }
  for (const b of Z.bekle.slice()) if (S.gun >= b.gun) { paraEkle(b.tutar); Z.bekle = Z.bekle.filter(x => x !== b); }
  const G = Z.gecik;
  if (G) {
    if (S.gun === G.bas) bildir(G.musteri + ' ödemeleri geciktirmeye başladı (' + G.gun + ' gün); tutarın yarısı ertelenecek.' + (Z.sigorta ? ' Alacak sigortan var.' : ''), 'uyari', { sev: 1, onemli: true });
    if (S.gun >= G.bit) {
      if (G.konk) {
        const bk = Z.bekle.filter(b => b.musteri === G.musteri), kayip = Z.sigorta ? 0 : Math.round(bk.reduce((t, b) => t + b.tutar, 0) * 0.4);
        for (const b of bk) b.tutar = Math.round(b.tutar * (Z.sigorta ? 1 : 0.6));
        delete Z.mus[G.musteri];
        bildir(G.musteri + ' konkordato ilan etti' + (kayip ? '; bekleyen alacaklarının ' + tl(kayip) + ' kadarı tahsil edilemeyecek.' : ', alacak sigortası sayesinde zarar yok.'), kayip ? 'kotu' : 'iyi', { sev: kayip ? 2 : 1, onemli: true });
      } else bildir(G.musteri + ' ödemelerini toparladı.', 'iyi', { sev: 0 });
      Z.sonGecik = S.gun; Z.gecik = null;
    }
    return;
  }
  const mp = zMusteriPay();
  if (!mp || mp.top < 3000000 || mp.pay < ZOR.BAGIMLI) return;
  if (S.gun - Z.sonUyari > 150) { Z.sonUyari = S.gun; bildir('Tek müşteri bağımlılığı: son dönem cirosunun %' + Math.round(mp.pay * 100) + '\'i ' + mp.ad + ' firmasından. Ödemede aksama olursa nakit akışı zorlanır; yeni müşteri çeşitlendirmesi ve alacak sigortası düşün.', 'uyari', { sev: 1, onemli: true, git: { sekme: 'ofis' } }); }
  if (o < 0.3 || S.gun - Z.sonGecik < 400 || S.gun < 600 || !sansli(0.008)) return;
  const konk = o >= 0.6 && mp.pay >= 0.4 && sansli(0.15);
  Z.gecik = { musteri: mp.ad, bas: S.gun + ZOR.GECIKME_HABER, bit: S.gun + ZOR.GECIKME_HABER + ZOR.GECIKME_SURE, gun: Z.sigorta ? 15 : ZOR.GECIKME_GUN, konk };
  bildir(mp.ad + ' firmasının mali durumu zayıflıyor: ' + ZOR.GECIKME_HABER + ' gün sonra ödemeleri geciktirebilir' + (konk ? ' (ciddi risk)' : '') + '. Alacak sigortası (aylık ' + tl(ZOR.SIGORTA_AYLIK) + ') riski karşılar.', 'uyari', { sev: 1, onemli: true, popup: true, git: { sekme: 'ofis' } });
}
function zSigortaDegistir() { const Z = zS(); Z.sigorta = !Z.sigorta; bildir(Z.sigorta ? 'Alacak sigortası yapıldı (aylık ' + tl(ZOR.SIGORTA_AYLIK) + ').' : 'Alacak sigortası iptal edildi.', 'bilgi'); kaydet(); }

function zorlukGunluk() {
  if (subedeMi() || !S.zorluk && zOlcek() <= 0) return;
  zKrizGunluk(); zZamGunluk(); zTransferGunluk(); zAlacakGunluk();
  const Z = zS();
  if (!Z.vergiHaber && zOlcek() >= 0.05) { Z.vergiHaber = true; bildir('İşletmen büyüdü: ciroya göre kademeli bir işletme vergisi aylık gidere eklenir (şu an %' + Math.round(zVergiOran() * 100) + ' ciro payı; 50 makinede %15). Hesaplar Ofis > Hedefler ve yatırımlar\'da.', 'uyari', { sev: 1, onemli: true, git: { sekme: 'ofis' } }); }
}

// ---- Savunma lisansı seviyeleri ----
const savSeviye = () => { const v = typeof sav === 'function' ? sav() : null; const t = v ? (v.top || 0) : 0; return 1 + (t >= 8 ? 1 : 0) + (t >= 24 ? 1 : 0); };
const savFiyatCarpan = () => 1 + 0.12 * (savSeviye() - 1);
const savHurdaEsik = () => SAV.hurdaAski - 0.02 * (savSeviye() - 1);
const savYillikUcret = () => Math.round(SAV.yillik * (1 + 0.25 * (savSeviye() - 1)) * ((sav().yilT || 0) < 2 * savSeviye() ? 1.5 : 1) / 1000) * 1000;

// ---- Arayüz ----
function zorlukKarti() {
  const Z = S.zorluk, o = zOlcek();
  let h = '';
  if (Z && Z.zam && Z.zam.durum === 'karar') {
    const z = Z.zam, m = Math.round(zZamMaliyet(z.oran));
    h += '<div class="kart vurgulu"><div class="kart-ust"><h3>Maaş zammı talebi</h3><span class="et sari">' + Math.max(0, z.son - S.gun) + ' gün</span></div><div class="alt">Çalışanlar %' + Math.round(z.oran * 100) + ' zam istiyor (aylık +' + tl(m) + '). Reddedersen moral biraz düşer ve rakipler ustalarına göz dikebilir.</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="zorzam" data-s="tam">Tam zam · +' + tlKisa(m) + '/ay</button><button class="btn" data-act="zorzam" data-s="yarim">Yarısı · +' + tlKisa(Math.round(m / 2)) + '/ay</button><button class="btn ikincil" data-act="zorzam" data-s="red">Reddet</button></div></div>';
  }
  if (Z && Z.tr) {
    const p = personelBul(Z.tr.pid);
    if (p) h += '<div class="kart vurgulu"><div class="kart-ust"><h3>Rakip teklifi</h3><span class="et sari">' + Math.max(0, Z.tr.son - S.gun) + ' gün</span></div><div class="alt">' + Z.tr.firma + ', ' + p.ad + '\'a ' + tl(Z.tr.maas) + '/ay teklif etti (şimdi ' + tl(p.maas) + ').</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="zkarsi">Karşı teklif · ' + tl(Z.tr.maas) + '</button><button class="btn ikincil" data-act="zbirak">Bırak</button></div></div>';
  }
  const hab = [];
  if (Z && Z.kriz) hab.push(S.gun < Z.kriz.bas ? 'Durgunluk ' + (Z.kriz.bas - S.gun) + ' gün sonra başlıyor (' + Math.round((Z.kriz.bit - Z.kriz.bas) / 30) + ' ay, teklifler %' + Math.round(Z.kriz.siddet * 100) + ' az).' : 'Sektörde durgunluk sürüyor: ' + (Z.kriz.bit - S.gun) + ' gün kaldı.');
  if (Z && Z.zam && Z.zam.durum === 'haber') hab.push('Maaş zammı talebi ' + Math.max(0, Z.zam.talep - S.gun) + ' gün sonra bekleniyor (%' + Math.round(Z.zam.oran * 100) + ').');
  if (Z && Z.gecik) hab.push(Z.gecik.musteri + ' ödemeleri ' + (S.gun < Z.gecik.bas ? (Z.gecik.bas - S.gun) + ' gün sonra' : 'şu an') + ' geciktirebilir.');
  const mp = Z ? zMusteriPay() : null;
  h += '<div class="kart"><div class="kart-ust"><div><h3>Zorluklar ve haberler</h3><div class="alt">Küçük atölyede yok; büyüdükçe artar ve her biri önceden haber verilir. Şu an zorluk düzeyi %' + Math.round(o * 100) + '.</div></div></div>' +
    (hab.length ? hab.map(x => '<div class="alt kotu">' + x + '</div>').join('') : '<div class="alt">Yaklaşan bir zorluk yok.</div>') +
    (o > 0 ? '<div class="satir"><span>İşletme vergisi (aylık)</span><b>' + tl(zVergiGider()) + ' · %' + Math.round(zVergiOran() * 100) + ' ciro</b></div>' : '') +
    (mp && mp.top >= 3000000 ? '<div class="satir"><span>En büyük müşteri payı</span><b class="' + (mp.pay >= ZOR.BAGIMLI ? 'kotu' : '') + '">' + mp.ad + ' · %' + Math.round(mp.pay * 100) + '</b></div>' : '') +
    (o >= 0.3 ? '<div class="satir"><span>Alacak sigortası</span><button class="btn kucuk ' + (Z && Z.sigorta ? 'birincil' : '') + '" data-act="zsigorta">' + (Z && Z.sigorta ? 'Açık · ' + tlKisa(ZOR.SIGORTA_AYLIK) + '/ay' : 'Yaptır · ' + tlKisa(ZOR.SIGORTA_AYLIK) + '/ay') + '</button></div>' : '') +
    '</div>';
  return h;
}
const zorlukBekleyen = () => { const Z = S && S.zorluk; return !!(Z && ((Z.zam && Z.zam.durum === 'karar') || Z.tr)); };
const ZOR_EYLEM = {
  zorzam: d => { zZamUygula(d.s, false); },
  zkarsi: () => { zKarsiTeklif(); },
  zbirak: () => { zBirak(); },
  zsigorta: () => { zSigortaDegistir(); }
};
