'use strict';
/* =====================================================================
   donem.js — orta oyun "sessizliğini" kıran düzenli olaylar (sanayi/dökümhane aşaması)
   Yaklaşık 22-34 günde bir: sektör haberi (ek teklifler), rakip hamlesi (haber), fuar daveti (karar penceresi),
   sıralama ödülü. Pencere yükünü artırmamak için yalnız fuar daveti pencere açar; gerisi defterde sessiz görünür.
   Durum: S.donem { son, sira {g, r}, fuarSon }
   ===================================================================== */
const DONEM_ARA = [22, 34];
const DONEM_ILK_GUN = 150;
const DONEM_FUAR_ARA = 120;
const DONEM_SEKTOR = [
  'Otomotiv yan sanayiinde yeni model hazırlığı başladı: bölgede parça talebi artıyor.',
  'Savunma sanayiinde yurt içi üretim şartı genişledi: hassas işleme için teklifler geliyor.',
  'Hidrolik sektörü sipariş yağdırıyor: takım tezgâhı atölyelerine talep arttı.',
  'Medikal cihaz üreticileri yerli tedarikçi arıyor: küçük seri talaşlı imalat işleri çıktı.',
  'Tarım makineleri sezonu açıldı: yedek parça siparişleri çoğaldı.',
  'Enerji santrali bakım dönemi: yedek parça ve flanş teklifleri piyasada.'
];
const DONEM_RAKIP = [
  '{ad} fiyat kırıyor: bölgede pazarlık sertleşti.',
  '{ad} yeni CNC yatırımı yaptı: sıralamada yükselişte.',
  '{ad} büyük bir otomotiv sözleşmesi aldı: sektörde konuşuluyor.',
  '{ad} ihracat için fuara hazırlanıyor.'
];
const donemS = () => (S.donem = S.donem || { son: 0, sira: null, fuarSon: -999 });
const donemFuarUcret = () => 15000 + 3000 * S.makineler.length;

function donemGunluk() {
  if (S.iflas || (typeof subedeMi === 'function' && subedeMi()) || dukkanMu() || S.gun < DONEM_ILK_GUN) return;
  const D = donemS();
  if (D.sira === null) D.sira = { g: S.gun, r: siraTrSira() };
  if (S.gun - D.son < DONEM_ARA[0]) return;
  if (S.gun - D.son < DONEM_ARA[1] && !sansli(0.15)) return;
  if (S.olaylar.length || UI.modal) return;                                         // pencere açıkken bekle (yük artmasın)
  D.son = S.gun;
  // sıralama ödülü: 60 günde 8+ basamak yükselme
  const r = siraTrSira();
  if (r !== null && D.sira.r !== null && S.gun - D.sira.g >= 60) {
    const yuk = D.sira.r - r; D.sira = { g: S.gun, r };
    if (yuk >= 8) { const odul = 20000 + 2000 * Math.min(yuk, 40); paraEkle(odul); bildir('Bölgenin yükselen atölyesi: Türkiye sıralamasında ' + yuk + ' basamak çıktın (şimdi ' + r + '.). Odanın ödülü: +' + tl(odul) + '.', 'iyi', { sev: 1, popup: false }); return; }
  }
  const t = sansli(0.5) ? 'sektor' : (sansli(0.5) && D.fuarSon + DONEM_FUAR_ARA <= S.gun && S.makineler.length >= 4 && S.para >= donemFuarUcret() * 3) ? 'fuar' : 'rakip';
  if (t === 'sektor') {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) S.siparisler.teklif.push(teklifUret(true));
    bildir(sec(DONEM_SEKTOR) + ' ' + n + ' yeni teklif geldi.', 'iyi', { sev: 1, popup: false });
  } else if (t === 'fuar') {
    D.fuarSon = S.gun;
    S.olaylar.push({ tip: 'donemfuar', ucret: donemFuarUcret() });
  } else {
    const rk = S.sira && S.sira.rakipler && S.sira.rakipler.length ? sec(S.sira.rakipler.filter(x => x.a)) : null;
    const ad = rk && rk.a ? rk.a : 'Bir rakip firma';
    bildir(sec(DONEM_RAKIP).replace('{ad}', ad), 'bilgi', { sev: 0, popup: false });
  }
}
function donemFuarKatil(evet) {
  const o = S.olaylar.find(x => x.tip === 'donemfuar');
  S.olaylar = S.olaylar.filter(x => x.tip !== 'donemfuar'); UI.modal = null;
  if (!evet || !o) return;
  if (S.para < o.ucret) { toast('Kasa yetmiyor (' + tl(o.ucret) + ').', 'uyari'); return; }
  paraEkle(-o.ucret);
  const n = 5 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) S.siparisler.teklif.push(teklifUret(true));
  bildir('Sanayi fuarına katıldın (' + tl(o.ucret) + '): ' + n + ' yeni müşteri teklifi geldi.', 'iyi', { sev: 1, popup: false });
  kaydet();
}
