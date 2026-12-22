'use strict';
/* =====================================================================
   anadolu2.js — Anadolu Tezgâh 2. parça: tezgâh üreticisi olmak.
   Üretim hattı (döküm → işleme → montaj), stok, satış (kendi fabrikan, sanal rakip firmalar,
   fuar ve Avrupa ihracatı), marka itibarı, satış sonrası servis (garanti, servis teknisyeni, servis noktaları),
   yeni modeller (AR-GE), rozetler, "Tezgâh üreticileri" listesi, babanın VM-600'ünü müzeye koyma.
   Durum S.at içinde tembel alanlar: uretim, stok, markaIt, siparis, satisKayit, satilan, servis, noktalar, fuar, uretici, rozet, muze...
   ===================================================================== */

const AT_MODELLER = {
  vm600yn: { ad: 'VM-600 Yeni Nesil', uzun: AT_MODEL_AD, maliyet: 36000, fiyat: 58000, arge: null, aciklama: '3 eksen dikey işleme' },
  at1000:  { ad: 'AT-1000', uzun: 'Anadolu Tezgâh AT-1000', maliyet: 58000, fiyat: 95000, arge: 'at1000', aciklama: 'Büyük tablalı 3 eksen' },
  at32:    { ad: 'AT-3+2', uzun: 'Anadolu Tezgâh AT-3+2', maliyet: 80000, fiyat: 125000, arge: 'at32', aciklama: 'Açılı yüzeyler için 3+2 eksen' },
  at5x:    { ad: 'AT-5X', uzun: 'Anadolu Tezgâh AT-5X', maliyet: 150000, fiyat: 230000, arge: 'at5x', aciklama: 'Yerli 5 eksen' }
};
const AT_SERVIS = 'Servis Teknisyeni', AT_SERVIS_MAAS = 1.3;
const AT_GARANTI_GUN = 360, AT_SERVIS_UCRET = 5000, AT_NOKTA_UCRET = 150000, AT_NOKTA_KIRA = 10000;
const AT_ASAMA_AD = ['Döküm', 'İşleme', 'Montaj'];
const AT_FUAR_UCRET = 250000, AT_FUAR_GUN = 90, AT_FUAR_ARA = 180;
const AT_MUZE = { parcalar: { kart: ['Orijinal kontrol kartı', 25000], yatak: ['Yatak seti', 18000], kapak: ['Döküm kapak (eski çizimden)', 12000] }, usta: 30000, gun: 30 };
const AT_ROZETLER = {
  yuz: { ad: '100. tezgâh satıldı', itibar: 3, para: 100000 },
  tr1: { ad: "Türkiye'nin en büyük tezgâh üreticisi", itibar: 5, para: 250000 },
  ab10: { ad: "Avrupa'da ilk 10 tezgâh üreticisi", itibar: 5, para: 250000 }
};
const AT_URETICI_TR = [['Kuzey Tezgâh', 260], ['Marmara CNC Sanayi', 210], ['Ege Takım Tezgâhları', 170], ['Çelikkaya Makina', 140], ['Doğu Freze', 115], ['Tezsan', 95], ['Bozkır CNC', 80], ['Karadeniz Hassas Tezgâh', 65], ['Toros Makine', 50], ['Altınova Tezgâh', 40], ['Yıldırım Takım Tezgâhı', 30], ['Trakya CNC', 22]];
const AT_URETICI_AB = [['Hartmann Werkzeugmaschinen', 1400], ['Bianchi Macchine Utensili', 1050], ['Dupont Machines-Outils', 820], ['Nordtakt Maschinenbau', 700], ['Weber Fräszentren', 560], ['Krone Präzision', 450], ['Rossi Utensili', 360], ['Van Dijk Machinebouw', 290], ['Novák Obráběcí stroje', 230], ['García Máquinas CNC', 190], ['Schneider Zerspanung', 150], ['Moreau Usinage', 120], ['Kowalski Obrabiarki', 95], ['Gruber Maschinenbau', 75], ['Costa Macchine', 60]];

// ---- Durum ----
function at2S() {
  const A = atS();
  if (A.uretim === undefined) Object.assign(A, { uretim: [], stok: {}, markaIt: 30, siparis: [], satisKayit: [], satilan: [], servis: [], noktalar: {}, fuar: { bitis: 0, son: -9999 }, uretici: null, rozet: {}, satisSay: 0, ihracSay: 0, uretSay: 0, muze: { durum: 'yok', parca: {}, usta: false, kalan: 0, toplam: AT_MUZE.gun }, govdeOwn: true, sonOneri: {} });
  return A;
}
const atModelAcik = id => id === 'vm600yn' ? !!atS().tamam : (!!AT_MODELLER[id] && argeVar(AT_MODELLER[id].arge) && !!atS().tamam);
const atStok = id => { const A = at2S(); if (!A.stok[id]) A.stok[id] = { iyi: 0, kusur: 0 }; return A.stok[id]; };
const atServisciler = () => S.personel.filter(p => p.gorev === AT_SERVIS && p.durum === 'ok');
const atMontajHiz = () => [0, 1, 1.4, 1.8, 2][Math.min(4, atMontajcilar().length)];
const atKapasite = () => Math.min(8, atMontajcilar().length * 2);
const atGovdeOwn = () => !!S.dokum && dokumHazir().ok;
const atUretimMaliyet = id => Math.round(AT_MODELLER[id].maliyet * (atGovdeOwn() ? 1 : 1.25) * (atS().atKontrol ? 0.88 : 1) / 100) * 100;
function atKusurOlasilik() {
  let p = 0.10;
  if (typeof kaliteSart === 'function' && kaliteSart('olcum', 'iso9001') >= 0.7) p -= 0.04;
  if (typeof kaliteKadroVar === 'function' && kaliteKadroVar('teknisyen')) p -= 0.02;
  if (argeVar('cmm')) p -= 0.03;
  if (atS().atKontrol) p -= 0.02;
  return sinirla(p, 0.02, 0.2);
}

// ---- Üretim hattı ----
function atUretimEkle(model, adet) {
  const A = at2S();
  if (!atModelAcik(model)) return;
  if (!bolumVar('montaj')) { toast('Önce montaj hattı gerekli.', 'uyari'); return; }
  if (!atMontajcilar().length) { toast('Montajcı gerekli.', 'uyari'); return; }
  const kuyruk = A.uretim.length;
  if (kuyruk + adet > 12) { toast('Üretim sırası dolu (en çok 12).', 'uyari'); return; }
  for (let i = 0; i < adet; i++) A.uretim.push({ id: yeniId(), model, asama: -1, kalan: 0, maliyet: 0 });
  kaydet();
}
function atUretimIptal(id) {
  const A = at2S(), u = A.uretim.find(x => x.id === id);
  if (!u || u.asama >= 0) return;
  A.uretim = A.uretim.filter(x => x.id !== id); kaydet();
}
function atAsamaSure(u) {
  if (u.asama === 0) return u.own ? 5 : 9;
  if (u.asama === 1) return bolumVar('hassas') ? 5 : 8;
  return 4;
}
function atUretimGunluk() {
  const A = at2S(), kap = atKapasite();
  let aktif = A.uretim.filter(u => u.asama >= 0).length;
  for (const u of A.uretim) {
    if (u.asama === -1) {
      const m = atUretimMaliyet(u.model);
      if (aktif < kap && S.para >= m) {
        paraEkle(-m); u.maliyet = m; u.own = atGovdeOwn(); u.asama = 0; u.kalan = atAsamaSure(u); aktif++;
      }
      continue;
    }
    const hiz = u.asama === 2 ? atMontajHiz() : 1;
    u.kalan -= hiz;
    if (u.kalan <= 0) {
      u.asama++;
      if (u.asama > 2) { u.bitti = true; continue; }
      u.kalan = atAsamaSure(u);
    }
  }
  const bitenler = A.uretim.filter(u => u.bitti);
  for (const u of bitenler) {
    const kusur = sansli(atKusurOlasilik());
    atStok(u.model)[kusur ? 'kusur' : 'iyi']++; A.uretSay++;
    if (kusur) bildir(AT_MODELLER[u.model].ad + ' hattan kusurlu çıktı (kalite kontrolde yakalandı). Stokta "kusurlu" olarak bekliyor; düzeltilmeden satılmaz.', 'uyari', { sev: 1, git: { sekme: 'ofis' } });
  }
  if (bitenler.length) { A.uretim = A.uretim.filter(u => !u.bitti); bildir(bitenler.length + ' tezgâh hattan indi.', 'iyi'); }
}
function atKusurDuzelt(model) {
  const s = atStok(model), m = Math.round(AT_MODELLER[model].maliyet * 0.25 / 100) * 100;
  if (!s.kusur) return;
  if (S.para < m) { toast('Kasa yetmiyor: ' + tl(m), 'uyari'); return; }
  paraEkle(-m); s.kusur--; s.iyi++;
  bildir(AT_MODELLER[model].ad + ' yeniden işlendi ve kalite kontrolden geçti (' + tl(m) + ').', 'iyi'); kaydet();
}
function atKendineKur(model) {
  const s = atStok(model);
  if (!s.iyi) return;
  const yer = S.yerler.find(y => !y.makineId && !y.gelen);
  if (!yer) { toast('Boş makine yeri yok.', 'uyari'); return; }
  if (typeof SUBE_CUR !== 'undefined' && SUBE_CUR !== 'ana') { toast('Üretim ana tesistedir; makineyi ana tesiste kur.', 'uyari'); return; }
  const m = makineOlustur(model, yer.id, false);
  m.kurulumGunu = 0; m.sonBakim = S.gun;
  S.makineler.push(m); yer.makineId = m.id; s.iyi--;
  const e = AT_MODELLER[model].fiyat;
  bildir(AT_MODELLER[model].ad + ' kendi atölyene kuruldu (maliyetine; piyasa değeri ' + tl(e) + ').', 'iyi'); kaydet();
}

// ---- Siparişler, fuar, ihracat ----
const atAcikModeller = () => Object.keys(AT_MODELLER).filter(atModelAcik);
function atMusteriSec(ab) {
  try { siraKur(); const L = siraAktif(ab ? 'AB' : 'TR'); if (L.length) { const r = sec(L); return { ad: r.a, yer: r.s }; } } catch (e) { }
  return ab ? { ad: 'Müller Maschinenbau', yer: 'Almanya' } : { ad: 'Ege Makina Atölyesi', yer: 'İzmir' };
}
function atSiparisUret(ab) {
  const A = at2S(), ml = atAcikModeller();
  if (!ml.length) return;
  const model = sec(ml), md = AT_MODELLER[model], k = atMusteriSec(ab);
  const adet = rastgeleTam(1, Math.max(1, Math.min(4, 1 + Math.floor(A.markaIt / 30))));
  const fiyat = Math.round(md.fiyat * (0.96 + Math.random() * 0.14) * (1 + A.markaIt / 500) / 100) * 100;
  const o = { id: yeniId(), firma: k.ad, yer: k.yer, model, adet, ab: !!ab, bitis: S.gun + rastgeleTam(ab ? 30 : 18, ab ? 50 : 36) };
  if (ab) o.euro = Math.round(fiyat * 1.15 / (S.kur || KUR_BAZ) / 10) * 10; else o.fiyat = fiyat;
  A.siparis.push(o);
  bildir(k.ad + ' ' + adet + ' adet ' + md.ad + ' istiyor' + (ab ? ' (ihracat)' : '') + '. Ofis > Tezgâh satışı.', 'bilgi', { sev: 1, git: { sekme: 'ofis' } });
}
const atSiparisTutar = o => o.ab ? Math.round(o.euro * o.adet * (S.kur || KUR_BAZ)) : o.fiyat * o.adet;
function atSiparisTeslim(id) {
  const A = at2S(), o = A.siparis.find(x => x.id === id);
  if (!o) return;
  const s = atStok(o.model);
  if (s.iyi < o.adet) { toast('Stokta yeterli sağlam tezgâh yok.', 'uyari'); return; }
  s.iyi -= o.adet;
  const tutar = atSiparisTutar(o);
  paraEkle(tutar);
  ofisGelir('cnc', tutar, o.ab ? { fiyat: tutar, ihr: true, kurFarki: 0 } : undefined);
  A.siparis = A.siparis.filter(x => x.id !== id);
  atSatisKaydet(o.firma, o.yer, o.model, o.adet, o.ab);
  A.markaIt = sinirla(A.markaIt + o.adet * (o.ab ? 1.5 : 1), 0, 100);
  bildir(o.firma + ' siparişi teslim edildi: ' + o.adet + ' × ' + AT_MODELLER[o.model].ad + ', ' + tl(tutar) + (o.ab ? ' (€' + o.euro * o.adet + ')' : '') + '.', 'iyi', { sev: 1 });
  kaydet();
}
function atSiparisRed(id) { const A = at2S(); A.siparis = A.siparis.filter(x => x.id !== id); kaydet(); }
function atSatisKaydet(firma, yer, model, adet, ab) {
  const A = at2S();
  A.satisSay += adet; if (ab) A.ihracSay += adet;
  A.satisKayit.push({ gun: S.gun, adet, ab: !!ab });
  for (let i = 0; i < adet; i++) A.satilan.push({ id: yeniId(), firma, yer, model, gun: S.gun, bitis: S.gun + AT_GARANTI_GUN, ab: !!ab, kusur: false });
}
function atFuarEngeli() {
  const A = at2S();
  if (!A.tamam) return 'Önce ilk tezgâhı yap';
  if (!ofisUzman('disticaret')) return 'Dış ticaret uzmanı gerekir (Ofis > Departmanlar)';
  if (S.gun < A.fuar.son + AT_FUAR_ARA) return 'Sonraki fuar ' + (A.fuar.son + AT_FUAR_ARA - S.gun) + ' gün sonra';
  if (S.para < AT_FUAR_UCRET) return 'Kasa yetmiyor (' + tl(AT_FUAR_UCRET) + ')';
  return null;
}
function atFuarKatil() {
  const A = at2S(), e = atFuarEngeli();
  if (e) { toast(e, 'uyari'); return; }
  paraEkle(-AT_FUAR_UCRET);
  A.fuar = { bitis: S.gun + AT_FUAR_GUN, son: S.gun };
  A.markaIt = sinirla(A.markaIt + 4, 0, 100);
  bildir('Tezgâh fuarına katıldın (' + tl(AT_FUAR_UCRET) + '). ' + AT_FUAR_GUN + ' gün boyunca Avrupa\'dan sipariş gelebilir.', 'iyi', { sev: 1, onemli: true });
  kaydet();
}

// ---- Satış sonrası servis ----
const atServisSehirler = () => {
  const c = {};
  try { siraKur(); siraAktif('TR').forEach(r => { c[r.s] = (c[r.s] || 0) + 1; }); } catch (e) { }
  return Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, 8);
};
function atNoktaAc(sehir) {
  const A = at2S();
  if (A.noktalar[sehir]) return;
  if (S.para < AT_NOKTA_UCRET) { toast('Kasa yetmiyor: ' + tl(AT_NOKTA_UCRET), 'uyari'); return; }
  paraEkle(-AT_NOKTA_UCRET); A.noktalar[sehir] = S.gun;
  bildir(sehir + ' servis noktası açıldı. O şehirdeki arızalara 1 günde ulaşılır (aylık ' + tl(AT_NOKTA_KIRA) + ').', 'iyi'); kaydet();
}
function atServisAday() {
  const A = at2S();
  if (!A.satilan.length || S.adaylar.some(a => a.gorev === AT_SERVIS) || S.personel.filter(p => p.gorev === AT_SERVIS).length >= 3 || !sansli(0.3)) return;
  const sv = sec([2, 2, 3]);
  S.adaylar.push({ id: yeniId(), ad: sec(ISIMLER), gorev: AT_SERVIS, maas: Math.round(SEVIYE_MAAS[sv] * AT_SERVIS_MAAS * sehir().maasCarpan / 100) * 100, seviye: sv, ozellik: sec(['usta', 'dakik', 'usta']) });
}
function atServisGunluk() {
  const A = at2S();
  A.satilan = A.satilan.filter(x => x.bitis > S.gun);
  for (const t of A.satilan) {
    const p = 0.0007 * (t.kusur ? 8 : 1) * (A.atKontrol ? 0.8 : 1);
    if (sansli(p)) {
      A.satilan = A.satilan.filter(x => x.id !== t.id);
      A.servis.push({ id: yeniId(), firma: t.firma, yer: t.yer, model: t.model, gun: S.gun, durum: 'bekle', kalan: 0 });
      bildir(t.firma + ' (' + t.yer + ') ' + AT_MODELLER[t.model].ad + ' için arıza bildirdi. Garanti kapsamında servis gönder.', 'uyari', { sev: 1, git: { sekme: 'ofis' } });
    }
  }
  const cap = atServisciler().length + Object.keys(A.noktalar).length;
  let calisan = A.servis.filter(r => r.durum === 'yolda').length;
  for (const r of A.servis) {
    if (r.durum === 'yolda') {
      r.kalan--;
      if (r.kalan <= 0) {
        r.bitti = true;
        const hizli = S.gun - r.gun <= 5;
        A.markaIt = sinirla(A.markaIt + (hizli ? 2 : 1), 0, 100);
        bildir(r.firma + ' tezgâhı onarıldı' + (hizli ? ' (hızlı servis, marka itibarı arttı)' : '') + '.', 'iyi');
      }
    } else if (r.durum === 'bekle') {
      if (calisan < cap) {
        r.durum = 'yolda'; r.kalan = A.noktalar[r.yer] ? 1 : 3; calisan++;
        paraEkle(-AT_SERVIS_UCRET);
      } else {
        const bek = S.gun - r.gun;
        if (bek > 7) A.markaIt = sinirla(A.markaIt - 0.3, 0, 100);
        if (bek >= 20) {
          r.bitti = true; paraEkle(-25000); A.markaIt = sinirla(A.markaIt - 4, 0, 100);
          bildir(r.firma + ' servis bekleyip bıkmış: ₺25.000 tazminat ödendi, marka itibarı düştü.', 'uyari', { sev: 1, onemli: true });
        }
      }
    }
  }
  A.servis = A.servis.filter(r => !r.bitti);
  if (S.gun % 30 === 0) { const n = Object.keys(A.noktalar).length; if (n) paraEkle(-n * AT_NOKTA_KIRA); }
}

// ---- Tezgâh üreticileri listesi ve rozetler ----
function atUreticiKur() {
  const A = at2S();
  if (A.uretici) return;
  const mk = (L, u) => L.map(([a, n]) => ({ a, u: Math.round(n * (0.85 + Math.random() * 0.3)) }));
  A.uretici = { tr: mk(AT_URETICI_TR), ab: mk(AT_URETICI_AB), yil: Math.floor(S.gun / 360) };
}
function atUreticiYilGuncelle() {
  const A = at2S(); atUreticiKur();
  const y = Math.floor(S.gun / 360);
  while (A.uretici.yil < y) { A.uretici.yil++; for (const L of [A.uretici.tr, A.uretici.ab]) L.forEach(r => { r.u = Math.max(5, Math.round(r.u * (0.95 + Math.random() * 0.17))); }); }
}
const atYilSatis = () => { const A = at2S(); return A.satisKayit.filter(k => k.gun > S.gun - 360).reduce((t, k) => t + k.adet, 0); };
const atYilIhrac = () => { const A = at2S(); return A.satisKayit.filter(k => k.ab && k.gun > S.gun - 360).reduce((t, k) => t + k.adet, 0); };
function atUreticiSira() {
  const A = at2S(); atUreticiKur();
  const mine = atYilSatis();
  const sira = L => 1 + L.filter(r => r.u > mine).length;
  return { mine, tr: sira(A.uretici.tr), ab: sira(A.uretici.ab), trN: A.uretici.tr.length + 1, abN: A.uretici.ab.length + 1 };
}
function atRozetVer(id) {
  const A = at2S(), r = AT_ROZETLER[id];
  if (A.rozet[id]) return;
  A.rozet[id] = S.gun; paraEkle(r.para); S.itibar = sinirla(S.itibar + r.itibar, 0, 100);
  bildir('★ Rozet: ' + r.ad + '! Ödül ' + tl(r.para) + ', itibar +' + r.itibar + '.', 'iyi', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
}
function atRozetKontrol() {
  const A = at2S();
  if (A.satisSay >= 100) atRozetVer('yuz');
  const d = atUreticiSira();
  if (d.mine >= 25 && d.tr === 1) atRozetVer('tr1');
  if (d.mine >= 10 && atYilIhrac() >= 10 && d.ab <= 10) atRozetVer('ab10');
}

// ---- Müze: babanın VM-600'ü ----
const atMuzeMakine = () => S.makineler.find(m => m.tip === 'vm600');
function atMuzeParca(k) {
  const A = at2S(), M = A.muze;
  if (M.durum !== 'yok' || M.parca[k]) return;
  if (!A.marka) { toast('Eski çizimler olmadan parça bulunamaz.', 'uyari'); return; }
  const c = AT_MUZE.parcalar[k][1];
  if (S.para < c) { toast('Kasa yetmiyor: ' + tl(c), 'uyari'); return; }
  paraEkle(-c); M.parca[k] = true; kaydet();
}
function atMuzeUsta() {
  const M = at2S().muze;
  if (M.durum !== 'yok' || M.usta) return;
  if (S.para < AT_MUZE.usta) { toast('Kasa yetmiyor: ' + tl(AT_MUZE.usta), 'uyari'); return; }
  paraEkle(-AT_MUZE.usta); M.usta = true; kaydet();
}
function atMuzeBasla() {
  const M = at2S().muze, m = atMuzeMakine();
  if (M.durum !== 'yok' || !M.usta || !Object.keys(AT_MUZE.parcalar).every(k => M.parca[k])) return;
  if (!m) { toast('Babanın VM-600\'ü atölyede değil.', 'uyari'); return; }
  if (m.siparisId || m.arizaTur) { toast('Tezgâh boşta ve sağlam olmalı.', 'uyari'); return; }
  m.atRezerve = true; M.durum = 'surer'; M.kalan = M.toplam = AT_MUZE.gun;
  bildir('Babanın VM-600\'ü restorasyona alındı (' + AT_MUZE.gun + ' gün).', 'bilgi'); kaydet();
}
function atMuzeGunluk() {
  const A = at2S(), M = A.muze;
  if (M.durum === 'surer') {
    M.kalan--;
    if (M.kalan <= 0) {
      const m = atMuzeMakine();
      if (m) { S.yerler.forEach(y => { if (y.makineId === m.id) y.makineId = null; }); S.makineler = S.makineler.filter(x => x.id !== m.id); }
      M.durum = 'bitti'; S.itibar = sinirla(S.itibar + 2, 0, 100);
      S.personel.forEach(p => { p.sadakat = sinirla((p.sadakat || 0) + 5, 0, 100); });
      bildir('Babanın VM-600\'ü restore edildi ve giriş holüne konuldu. Ustalar her gün önünden geçerken gururlanıyor (kalıcı moral artışı).', 'iyi', { sev: 1, onemli: true });
    }
  }
  if (M.durum === 'bitti' && S.gun % 30 === 0) S.personel.forEach(p => { p.sadakat = sinirla((p.sadakat || 0) + 1, 0, 100); });
}

// ---- Yönetim: fabrika müdürü montaj/servis kadrosunu yönetir, genel müdür öneri verir ----
function atYonetim() {
  const A = at2S();
  if (S.gun % 5 !== 0) return;
  const fmu = typeof fabrikaMuduru === 'function' ? fabrikaMuduru() : null;
  const ad = fmu ? 'Fabrika müdürü ' + (fmu.ad || '') : null;
  const ise = (gorev, say) => {
    const a = S.adaylar.find(x => x.gorev === gorev);
    if (!fmu || !a || S.personel.filter(p => p.gorev === gorev).length >= say || S.para < a.maas * 6) return false;
    iseAl(a.id); bildir(ad + ' ' + gorev.toLowerCase() + ' ' + a.ad + ' işe aldı.', 'bilgi', { sev: 1, onemli: true }); return true;
  };
  if (A.uretim.length && atKapasite() < Math.min(8, A.uretim.length)) ise(AT_MONTAJCI, 4);
  if (A.servis.some(r => r.durum === 'bekle')) ise(AT_SERVIS, 3);
  // genel müdür önerileri (en çok 1 öneri / 20 gün)
  if (!S.gm) return;
  const sOneri = (k, metin) => { if (S.gun - (A.sonOneri[k] || -999) < 40 || S.gun - (A.sonOneri._son || -999) < 20) return; A.sonOneri[k] = S.gun; A.sonOneri._son = S.gun; bildir('Genel müdür ' + S.gm.ad + ' öneriyor: ' + metin, 'uyari', { sev: 1, onemli: true, git: { sekme: 'ofis' } }); };
  const stokTop = Object.values(A.stok).reduce((t, s) => t + s.iyi, 0);
  if (A.tamam && !A.uretim.length && stokTop < 2 && bolumVar('montaj')) sOneri('uret', 'Stok bitti, hatta yeni tezgâh üretim emri verelim.');
  if (stokTop >= 6) sOneri('sat', 'Stokta ' + stokTop + ' tezgâh birikti; siparişlere ve fuara bakalım.');
  if (A.tamam && ofisUzman('disticaret') && !atFuarEngeli() && A.satisSay >= 5) sOneri('fuar', 'Tezgâh fuarına katılıp Avrupa\'dan sipariş toplayalım.');
  if (A.satisSay >= 8 && !Object.keys(A.noktalar).length) sOneri('nokta', 'Satışlar arttı; yoğun şehirlerde servis noktası açalım.');
  const yeni = Object.keys(ARGE_ARASTIRMALAR).find(id => ARGE_ARASTIRMALAR[id].at && !argeVar(id) && !(S.ofis && S.ofis.arge && S.ofis.arge.aktif) && !argeEngeli(id));
  if (A.tamam && A.satisSay >= 10 && yeni) sOneri('model', ARGE_ARASTIRMALAR[yeni].ad + ' modelini araştıralım (Ofis > AR-GE).');
}
function atModelKontrol() {
  const A = at2S();
  for (const id of Object.keys(AT_MODELLER)) {
    if (id === 'vm600yn' || A.model[id] || !atModelAcik(id)) continue;
    A.model[id] = { gun: S.gun };
    bildir('Yeni model hazır: ' + AT_MODELLER[id].uzun + ' artık üretilebilir.', 'iyi', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
  }
}

function at2Gunluk() {
  const A = atS();
  if (!A.tamam) return;
  at2S();
  {
    atModelKontrol();
    atUretimGunluk();
    const tazele = A.markaIt;
    const sik = (0.05 + A.markaIt / 900);
    if (A.siparis.length < 4 && sansli(sik)) atSiparisUret(false);
    if (S.gun < A.fuar.bitis && A.siparis.filter(o => o.ab).length < 3 && sansli(0.10 + A.markaIt / 1000)) atSiparisUret(true);
    A.siparis = A.siparis.filter(o => o.bitis >= S.gun);
    atServisAday();
    atServisGunluk();
    if (S.gun % 360 === 0) atUreticiYilGuncelle();
    atRozetKontrol();
    atYonetim();
  }
  atMuzeGunluk();
}

// ---- Arayüz ----
function atUretimKarti() {
  const A = at2S();
  let h = '<div style="margin:0 0 6px">' + ART.atMontajSvg() + '</div>';
  const n = atMontajcilar().length, kap = atKapasite();
  h += '<div class="kart"><div class="kart-ust"><div><h3>Montaj hattı</h3><div class="alt">Döküm → işleme → montaj. Her montajcı 2 tezgâhı aynı anda hatta tutar.</div></div><span class="et ' + (kap ? 'iyi' : 'sari') + '">Kapasite ' + kap + '</span></div>' +
    '<div class="satir"><span>Montajcı</span><b>' + n + (n < 4 ? '' : ' (tam)') + '</b></div>' +
    '<div class="satir"><span>Gövde</span><b>' + (atGovdeOwn() ? 'Kendi dökümhane (ucuz, hızlı)' : 'Dışarıdan döküm (+%25 maliyet)') + '</b></div>' +
    '<div class="satir"><span>İşleme</span><b>' + (bolumVar('hassas') ? 'Hassas bölüm' : 'Dışarıda (+3 gün)') + '</b></div>' +
    '<div class="satir"><span>Montaj hızı</span><b>' + atMontajHiz() + 'x</b></div>';
  const ad = S.adaylar.find(x => x.gorev === AT_MONTAJCI);
  if (ad && n < 4) h += '<button class="secenek" data-act="iseal" data-id="' + ad.id + '"><div><b>' + ad.ad + ' · Montajcı</b><small>Seviye ' + ad.seviye + ' · ' + tl(ad.maas) + '/ay</small></div><b>İşe al</b></button>';
  h += '<div class="alt">Personel alımını fabrika müdürün de yapar (montajcı eksikse).</div></div>';
  // model seçimi
  h += '<div class="kart"><div class="kart-ust"><h3>Üretim emri</h3></div>';
  h += atAcikModeller().map(id => { const m = AT_MODELLER[id], c = atUretimMaliyet(id), yok = !bolumVar('montaj') || !n;
    return '<div class="satir" style="flex-wrap:wrap;gap:6px"><span><b>' + m.ad + '</b><br><small style="color:var(--yazi2)">' + m.aciklama + ' · maliyet ' + tl(c) + '</small></span><span style="display:flex;gap:6px"><button class="btn kucuk ' + (yok ? 'pasif' : '') + '" data-act="aturet" data-m="' + id + '" data-n="1">+1</button><button class="btn kucuk ' + (yok ? 'pasif' : '') + '" data-act="aturet" data-m="' + id + '" data-n="3">+3</button></span></div>'; }).join('');
  h += '</div>';
  if (A.uretim.length) {
    h += '<div class="kart"><div class="kart-ust"><h3>Hat (' + A.uretim.filter(u => u.asama >= 0).length + '/' + kap + ')</h3></div>' + A.uretim.map(u => {
      const asama = u.asama < 0 ? 'Sırada' : AT_ASAMA_AD[u.asama] + ' · ' + Math.max(1, Math.ceil(u.kalan)) + ' gün';
      return '<div class="satir"><span>' + AT_MODELLER[u.model].ad + '</span><b>' + asama + (u.asama < 0 ? ' <button class="btn kucuk" data-act="atiptal" data-id="' + u.id + '">İptal</button>' : '') + '</b></div>'; }).join('') + '</div>';
  }
  // stok
  h += '<div class="kart"><div class="kart-ust"><h3>Stok</h3></div>' + atAcikModeller().map(id => { const s = atStok(id);
    return '<div class="satir" style="flex-wrap:wrap;gap:6px"><span>' + AT_MODELLER[id].ad + ' · <b>' + s.iyi + '</b> sağlam' + (s.kusur ? ' · <b style="color:var(--uyari)">' + s.kusur + ' kusurlu</b>' : '') + '</span><span style="display:flex;gap:6px">' +
      (s.kusur ? '<button class="btn kucuk" data-act="atduzelt" data-m="' + id + '">Düzelt ' + tlKisa(Math.round(AT_MODELLER[id].maliyet * 0.25)) + '</button>' : '') +
      '<button class="btn kucuk ' + (s.iyi ? '' : 'pasif') + '" data-act="atkendine" data-m="' + id + '">Atölyeme kur</button></span></div>'; }).join('') +
    '<div class="alt">Kendi atölyene maliyetine kurarsın; piyasada aynı sınıf tezgâh çok daha pahalıdır.</div></div>';
  return h;
}
const atUretimOzet = () => { const A = at2S(); const st = Object.values(A.stok).reduce((t, s) => t + s.iyi, 0); return A.uretim.length ? A.uretim.length + ' hatta · stok ' + st : 'Stok ' + st; };

function atSatisKarti() {
  const A = at2S(), d = atUreticiSira();
  let h = '<div class="kart vurgulu"><div class="kart-ust"><div><h3>Anadolu Tezgâh markası</h3><div class="alt">Kaliteli tezgâh itibarı artırır, kusurlu ve geç servis düşürür.</div></div><span class="et iyi">' + Math.round(A.markaIt) + '/100</span></div>' +
    '<div class="cubuk iyi"><i style="width:' + Math.round(A.markaIt) + '%"></i></div>' +
    '<div class="satir"><span>Toplam satılan</span><b>' + A.satisSay + ' (ihracat ' + A.ihracSay + ')</b></div>' +
    '<div class="satir"><span>Son 360 gün</span><b>' + d.mine + ' tezgâh</b></div>' +
    '<div class="satir"><span>Garantideki tezgâh</span><b>' + A.satilan.length + '</b></div></div>';
  // siparişler
  h += '<div class="kart"><div class="kart-ust"><h3>Siparişler</h3></div>';
  h += A.siparis.length ? A.siparis.map(o => { const s = atStok(o.model), yet = s.iyi >= o.adet;
    return '<div class="kart" style="background:var(--panel2)"><div class="kart-ust"><div><b>' + o.firma + '</b><div class="alt">' + o.yer + ' · ' + o.adet + ' × ' + AT_MODELLER[o.model].ad + ' · ' + (o.bitis - S.gun) + ' gün</div></div><div class="fiyat" style="font-size:14px">' + (o.ab ? '€' + o.euro * o.adet : tl(atSiparisTutar(o))) + '</div></div>' +
      '<div class="butonlar"><button class="btn birincil kucuk ' + (yet ? '' : 'pasif') + '" data-act="atteslim" data-id="' + o.id + '">' + (yet ? 'Stoktan teslim et' : 'Stok yetmiyor') + '</button><button class="btn kucuk" data-act="atred" data-id="' + o.id + '">Reddet</button></div></div>'; }).join('')
    : '<div class="alt">Şu an sipariş yok. Marka itibarı yükseldikçe daha sık gelir.</div>';
  h += '</div>';
  // fuar
  const fe = atFuarEngeli(), fuarda = S.gun < A.fuar.bitis;
  h += '<div class="kart"><div class="kart-ust"><div><h3>Tezgâh fuarı</h3><div class="alt">' + (fuarda ? 'Fuar etkisi sürüyor: ' + (A.fuar.bitis - S.gun) + ' gün, Avrupa siparişi gelebilir.' : 'Fuara katıl: marka itibarı ve 90 gün Avrupa ihracat siparişi.') + '</div></div></div>' +
    '<div class="butonlar"><button class="btn ' + (fe ? 'pasif' : 'birincil') + '" data-act="atfuar">Fuara katıl · ' + tl(AT_FUAR_UCRET) + '</button></div>' + (fe ? '<div class="alt">' + fe + '</div>' : '') + '</div>';
  // servis
  const cap = atServisciler().length + Object.keys(A.noktalar).length;
  h += '<div class="kart"><div class="kart-ust"><div><h3>Satış sonrası servis</h3><div class="alt">' + (AT_GARANTI_GUN / 30) + ' ay garanti. Kapasite ' + cap + ' (teknisyen + servis noktası).</div></div></div>';
  h += A.servis.length ? A.servis.map(r => '<div class="satir"><span>' + r.firma + ' · ' + r.yer + '</span><b>' + (r.durum === 'yolda' ? 'Yolda · ' + r.kalan + ' gün' : 'Bekliyor · ' + (S.gun - r.gun) + ' gün') + '</b></div>').join('') : '<div class="alt">Açık servis talebi yok.</div>';
  const sa = S.adaylar.find(x => x.gorev === AT_SERVIS);
  if (sa && atServisciler().length < 3) h += '<button class="secenek" data-act="iseal" data-id="' + sa.id + '"><div><b>' + sa.ad + ' · Servis teknisyeni</b><small>Seviye ' + sa.seviye + ' · ' + tl(sa.maas) + '/ay</small></div><b>İşe al</b></button>';
  h += '<div class="alt-baslik" style="margin:8px 0 4px">Servis noktaları</div><div class="etiketler">' + atServisSehirler().map(s => A.noktalar[s] ? '<span class="et iyi">' + s + ' ✓</span>' : '<button class="et" data-act="atnokta" data-s="' + s + '">' + s + ' · ' + tlKisa(AT_NOKTA_UCRET) + '</button>').join('') + '</div></div>';
  h += atRozetKarti();
  return h;
}
function atRozetKarti() {
  const A = at2S(), d = atUreticiSira();
  return '<div class="kart"><div class="kart-ust"><h3>Rozetler</h3></div>' + Object.keys(AT_ROZETLER).map(id => '<div class="satir"><span>' + (A.rozet[id] ? '<b class="iyi">★</b> ' : '○ ') + AT_ROZETLER[id].ad + '</span><b>' + (A.rozet[id] ? 'Alındı' : id === 'yuz' ? A.satisSay + '/100' : id === 'tr1' ? 'TR ' + d.tr + '. sıra' : 'AB ' + d.ab + '. · ihracat ' + atYilIhrac() + '/10') + '</b></div>').join('') + '</div>';
}
function atUreticiKarti() {
  const A = at2S();
  if (!A.tamam) return '';
  atUreticiYilGuncelle();
  const d = atUreticiSira();
  const liste = (L, n, ben) => { const R = L.map(r => ({ a: r.a, u: r.u })).concat([{ a: firmaAdi() + ' (Anadolu Tezgâh)', u: ben, ben: true }]).sort((x, y) => y.u - x.u);
    return R.slice(0, n).map((r, i) => '<div class="satir"' + (r.ben ? ' style="color:var(--vurgu)"' : '') + '><span>' + (i + 1) + '. ' + r.a + '</span><b>' + r.u + '</b></div>').join('') + (R.findIndex(r => r.ben) >= n ? '<div class="satir" style="color:var(--vurgu)"><span>' + (R.findIndex(r => r.ben) + 1) + '. ' + firmaAdi() + '</span><b>' + ben + '</b></div>' : ''); };
  let h = '<div class="kart"><div class="kart-ust"><div><h3>Tezgâh üreticileri</h3><div class="alt">Yıllık satılan tezgâh sayısı (son 360 gün)</div></div></div>' +
    '<div class="alt-baslik" style="margin:4px 0">Türkiye · sen ' + d.tr + '/' + d.trN + '</div>' + liste(A.uretici.tr, 5, d.mine) +
    '<div class="alt-baslik" style="margin:8px 0 4px">Avrupa · sen ' + d.ab + '/' + d.abN + '</div>' + liste(A.uretici.ab, 10, d.mine) + '</div>';
  return h;
}
const atSatisOzet = () => { const A = at2S(); return A.siparis.length ? A.siparis.length + ' sipariş' : 'İtibar ' + Math.round(A.markaIt); };
function atMuzeKarti() {
  const A = at2S(), M = A.muze;
  let h = '<div class="kart"><div class="kart-ust"><div><h3>Babanın VM-600\'ü</h3><div class="alt">Restore et, giriş holüne müze parçası olarak koy: kalıcı küçük moral artışı.</div></div>' + (M.durum === 'bitti' ? '<span class="et iyi">Müzede</span>' : '') + '</div>';
  h += '<div style="margin:4px 0">' + ART.atMuzeSvg(M.durum === 'bitti') + '</div>';
  if (M.durum === 'bitti') h += '<div class="alt">Giriş holünde sergileniyor. Her ay personel morali +1.</div>';
  else if (M.durum === 'surer') h += '<div class="satir"><span>Restorasyon</span><b>%' + Math.round((1 - M.kalan / M.toplam) * 100) + ' · ' + M.kalan + ' gün</b></div><div class="cubuk"><i style="width:' + Math.round((1 - M.kalan / M.toplam) * 100) + '%"></i></div>';
  else {
    h += Object.keys(AT_MUZE.parcalar).map(k => { const [ad, c] = AT_MUZE.parcalar[k]; return '<button class="secenek ' + (M.parca[k] ? 'secili' : '') + '" data-act="atmuzeparca" data-k="' + k + '"><div><b>' + ad + '</b><small>' + (M.parca[k] ? 'Bulundu' : tl(c) + ' · eski çizimlerle') + '</small></div><b>' + (M.parca[k] ? '✓' : 'Al') + '</b></button>'; }).join('');
    h += '<button class="secenek ' + (M.usta ? 'secili' : '') + '" data-act="atmuzeusta"><div><b>Restorasyon ustası</b><small>' + (M.usta ? 'Anlaşıldı' : tl(AT_MUZE.usta) + ' · eski Anadolu Tezgâh ustası') + '</small></div><b>' + (M.usta ? '✓' : 'Tut') + '</b></button>';
    const hazir = M.usta && Object.keys(AT_MUZE.parcalar).every(k => M.parca[k]);
    h += '<div class="butonlar"><button class="btn ' + (hazir && atMuzeMakine() ? 'birincil' : 'pasif') + '" data-act="atmuzebasla">Restorasyonu başlat (' + AT_MUZE.gun + ' gün)</button></div>' + (atMuzeMakine() ? '' : '<div class="alt">Babanın VM-600\'ü atölyede değil.</div>');
  }
  return h + '</div>';
}

Object.assign(ANADOLU_EYLEM, {
  aturet: d => atUretimEkle(d.m, +d.n || 1),
  atiptal: d => atUretimIptal(+d.id || d.id),
  atduzelt: d => atKusurDuzelt(d.m),
  atkendine: d => atKendineKur(d.m),
  atteslim: d => atSiparisTeslim(+d.id || d.id),
  atred: d => atSiparisRed(+d.id || d.id),
  atfuar: () => atFuarKatil(),
  atnokta: d => atNoktaAc(d.s),
  atmuzeparca: d => atMuzeParca(d.k),
  atmuzeusta: () => atMuzeUsta(),
  atmuzebasla: () => atMuzeBasla()
});

// Sıralama sekmesine "Tezgâh üreticileri" bölümü
const _siraOfisKarti0 = siraOfisKarti;
siraOfisKarti = function () { return _siraOfisKarti0() + (S.at && S.at.tamam ? '<div class="alt-baslik" style="margin:10px 0 4px">Tezgâh üreticileri</div>' + atUreticiKarti() : ''); };

// Test senaryosu: prototip hazır, tezgâh üreticisi aşaması
function atTest2Kur() {
  atTestKur();
  const A = atS();
  A.marka = true; A.cizim = true; A.tamam = true; A.defterSon = true; A.model = A.model || {}; A.model[AT_MODEL] = { gun: S.gun };
  A.ozet = { harcanan: 2000000, gun: 110, rev: 0, ce: 0, kontrol: 'nordtakt', govde: 'dis' };
  S.sanayi.bolumler.montaj = true;
  ['at1000'].forEach(id => { S.ofis.arge.biten[id] = S.gun; });
  at2S();
  for (let i = 0; i < 2; i++) { const a = personelOlustur('Montajcı ' + (i + 1), AT_MONTAJCI, 30000, 2, 'usta', 70); S.personel.push(a); }
  atStok('vm600yn').iyi = 3;
}
