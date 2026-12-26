'use strict';
/* =====================================================================
   ana.js — "Ana sanayi" müşteri sınıfı (OSB'de açılır)
   Hayali otomotiv, beyaz eşya ve raylı sistem firmaları: yıllık seri sözleşme, büyük hacim, düzenli gelir,
   sıkı teslim (2 aksama fesih) ve kalite (iade cezası x2). Yalnız OSB aktifken teklif gelir.
   Teklif seri.js seriTeklifUret('ana') ile üretilir; sözleşme akışı seri sözleşmeyle aynıdır (o.ana: true).
   ===================================================================== */
const ANA = { OLASILIK: 0.06, ADET_CARPAN: 1.8, FIYAT: 1.15, AKSAMA_FESIH: 2, IADE_CARPAN: 2, ITIBAR_AKSAMA: 4 };
const ANA_PARCALAR = [
  { ad: 'Şanzıman gövde kapağı',     kategori: 'otomotiv',  malzeme: 'aluminyum', cycle: 0.085, fiyat: 31, mat: 11, prog: 2, adet: [4000, 9000], fiks: 42000, musteriler: ['Karaova Otomotiv Grubu', 'Bozkurt Motor Sanayi'] },
  { ad: 'Fren diski göbeği',          kategori: 'otomotiv',  malzeme: 'celik',     cycle: 0.070, fiyat: 25, mat: 9,  prog: 2, adet: [5000, 11000], fiks: 38000, musteriler: ['Karaova Otomotiv Grubu', 'Bozkurt Motor Sanayi'] },
  { ad: 'Çamaşır makinesi tambur göbeği', kategori: 'beyazesya', malzeme: 'aluminyum', cycle: 0.075, fiyat: 27, mat: 10, prog: 2, adet: [5000, 10000], fiks: 40000, musteriler: ['Arçelan Beyaz Eşya', 'Vestoplan Ev Aletleri'] },
  { ad: 'Kompresör silindir bloğu',   kategori: 'beyazesya', malzeme: 'dokum',     cycle: 0.095, fiyat: 33, mat: 12, prog: 2.5, adet: [3500, 8000], fiks: 46000, musteriler: ['Arçelan Beyaz Eşya', 'Vestoplan Ev Aletleri'] },
  { ad: 'Raylı sistem tampon bağlantısı', kategori: 'hidrolik', malzeme: 'celik',   cycle: 0.110, fiyat: 42, mat: 15, prog: 3, adet: [3000, 7000], fiks: 52000, musteriler: ['Demiryolu Sistemleri A.Ş.', 'Anadolu Raylı Araçlar'] },
  { ad: 'Raylı sistem tekerlek göbeği', kategori: 'hidrolik', malzeme: 'celik',    cycle: 0.130, fiyat: 48, mat: 18, prog: 3, adet: [2500, 6000], fiks: 56000, musteriler: ['Demiryolu Sistemleri A.Ş.', 'Anadolu Raylı Araçlar'] }
];
const anaAcik = () => typeof osbAktif === 'function' && osbAktif();
// Günlük teklif ekleme: seriTeklifEkle'den çağrılır
function anaTeklifEkle() {
  if (!anaAcik()) return;
  const L = S.siparisler.teklif;
  if (L.some(o => o.ana) || S.siparisler.aktif.filter(o => o.ana && o.sozId).length >= 3) return;
  if (!sansli(ANA.OLASILIK)) return;
  L.push(seriTeklifUret('ana'));
}
