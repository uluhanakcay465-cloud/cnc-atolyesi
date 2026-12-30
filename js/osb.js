'use strict';
/* =====================================================================
   osb.js — OSB fabrikası (Sanayi Sitesi'nden sonraki büyüme aşaması), v87
   Durum: S.sanayi.osb = { asama: 'insaat' | 'tasima' | 'aktif', bitis, tasinan: {bolum:true}, hol: 0|1|2, holBitis, ... }
   (S.sanayi içinde durduğu için şubelerde de aynı kodla, tesis başına ayrı çalışır)
   Açılma: Sanayi Sitesi son kademe, 18 makine (kiralıkta 16) ve %70 doluluk, kasa >= ₺7.000.000 (kiralıkta ₺2.500.000), ISO 9001 var.
   İki yol: KİRALIK hazır fabrika (depozito + aylık yüksek kira, 7 gün; sonradan kendi fabrikana geçilir, kira biter) ya da KENDİ fabrika
   (arsa peşin ya da %25 peşinat + 24 ay taksit, bina yapımı 28 gün). İsteğe bağlı ücretsiz Yatırım Teşvik Belgesi: OSB'de makine alımları %15 ucuz, yatırım kredisi faizi %15 düşük.
   İnşaat (arsa + bina, eski tesis çalışır) -> bölüm bölüm taşınma (makine 1-2 gün durur) -> OSB aktif (30 / 40 / 60 makine yeri)
   ===================================================================== */
const OSB = {
  PARA: 7000000, PARA_KIRALIK: 2500000, MIN_MAKINE: 18, MIN_MAKINE_KIRALIK: 16, MIN_DOLULUK: 0.65, BELGE: 'iso9001',   // kendi fabrika: doluluk %65; kiralıkta doluluk şartı yok (düşük doluluk OSB'nin artan teklifleriyle dolar)
  
  ARSA: 3000000, BINA: 5000000, INSAAT_GUN: 28,
  ARSA_PESINAT: 0.25, ARSA_AY: 24, ARSA_FAIZ: 0.10,                  // taksitli arsa: %25 peşinat, kalan 24 ay (toplam %10 vade farkı)
  KIRALIK_DEPOZITO: 1200000, KIRALIK_HAZIR_GUN: 7, KIRALIK_KIRA: 1.5,  // kiralık hazır fabrika: depozito (kendi fabrikaya geçince mahsup), kira x1,5
  TESVIK_GUN: 30, TESVIK_ORAN: 0.15, TESVIK_FAIZ: 0.85, TESVIK_PENCERE: 600,   // teşvik belgesi: başvuru süresi, makine indirimi, yatırım kredisi faiz çarpanı, OSB başlangıcından sonra geçerlilik (gün)
  HOL: [
    { ad: 'Ana fabrika', yer: 30, ucret: 0, gun: 0 },
    { ad: 'Yeni hol 1',  yer: 40, ucret: 3500000, gun: 14 },
    { ad: 'Yeni hol 2',  yer: 60, ucret: 7500000, gun: 21 }
  ],
  KIRA_TABAN: 0.9, KIRA_MAKINE: 0.035, KIRA_ALT: 22,   // kira/aidat çarpanı = taban + makine başına pay (kullanılan alana göre; en az 22 makine yeri sayılır)
  TEKLIF_ORAN: 1.5, BUYUK_IS: 150000, BUYUK_FIYAT: 1.15,   // OSB: teklif sayısı +%50, büyük işlerde fiyat +%15
  AKTIF_LIMIT: [34, 46, 68], TEKLIF_EK: [4, 8, 12], ADET_CARPAN: 1.7,
  TASI_MAKINE: 6000, TASI_KISI: 1500, TASI_SABIT: 150000, DURUS: [10, 20]   // taşınan makine 10-20 çalışma saati (1-2 gün) durur
};
const OSB_BOLUMLER = [
  { id: 'eks3',   ad: '3 eksen hattı',          kisa: '3 eksen' },
  { id: 'hassas', ad: '5 eksen / hassas bölüm', kisa: 'Hassas' },
  { id: 'kopru',  ad: 'Köprülü ve kalıphane',   kisa: 'Köprülü' },
  { id: 'robot',  ad: 'Robot hücresi bölümü',   kisa: 'Robot' },
  { id: 'montaj', ad: 'Montaj',                 kisa: 'Montaj' },
  { id: 'kalite', ad: 'Kalite / ölçüm',         kisa: 'Kalite' },
  { id: 'depo',   ad: 'Depo',                   kisa: 'Depo' }
];
const osbBolumAd = id => (OSB_BOLUMLER.find(b => b.id === id) || { ad: id }).ad;
// Her tesis kendi şehrindeki OSB'ye ayrı geçer (Bursa OSB, Ankara OSB...); bildirimlere şubede tesis adı eklenir
const osbAd = () => (typeof sehir === 'function' && sehir().ad ? sehir().ad : 'Şehir') + ' OSB';
const osbOn = () => (typeof subedeMi === 'function' && subedeMi() ? subeAd(SUBE_CUR) + ': ' : '');
function osbBildir(m, ...a) { return bildir(osbOn() + m, ...a); }
const osbS = () => (S && S.sanayi && S.sanayi.osb) || null;
const osbAsama = () => { const o = osbS(); return o ? o.asama : null; };
const osbAktif = () => osbAsama() === 'aktif';
const osbHol = () => (osbAktif() ? osbS().hol || 0 : 0);
const osbYer = () => OSB.HOL[osbHol()].yer;
const osbAktifLimit = () => OSB.AKTIF_LIMIT[osbHol()];
const osbTeklifEk = () => (osbAktif() ? OSB.TEKLIF_EK[osbHol()] : 0);
const osbAdetCarpan = () => (osbAktif() ? OSB.ADET_CARPAN : null);
const osbTeklifOran = () => (osbAktif() ? OSB.TEKLIF_ORAN : 1);
const osbBuyukFiyat = fiyat => (osbAktif() && fiyat >= OSB.BUYUK_IS ? OSB.BUYUK_FIYAT : 1);
const osbKiraEk = () => (OSB.KIRA_TABAN + OSB.KIRA_MAKINE * Math.max(OSB.KIRA_ALT, S.makineler.length)) * (osbKiralik() ? OSB.KIRALIK_KIRA : 1);
const osbKiralik = () => { const o = osbS(); return !!(o && o.kiralik); };
const osbArsaTaksit = () => Math.round(OSB.ARSA * (1 - OSB.ARSA_PESINAT) * (1 + OSB.ARSA_FAIZ) / OSB.ARSA_AY / 10) * 10;
const osbTaksitSart = () => osbKendiPesin(true) + 3 * aylikGider();   // taksitli kendi fabrika: ilk ödeme + 3 aylık sabit gider
const osbTasimaToplam = () => OSB_BOLUMLER.reduce((t, b) => t + osbTasimaMaliyet(b.id), 0);
// Geçiş sonrası kasa (ilk ödeme + tüm taşınma düşülür) ve 2 aylık gider
// Yedek = 2 aylık sabit gider + önümüzdeki 60 günde vadesi gelen taksit/borç ödemeleri
const osbYedek = () => 2 * aylikGider() + planliEkOdeme(60);
const osbGecisSonrasi = mod => ({ kasa: S.para - (mod === 'kiralik' ? OSB.KIRALIK_DEPOZITO : osbKendiPesin(mod === 'taksit')) - osbTasimaToplam(), gider2: 2 * aylikGider(), ek: planliEkOdeme(60), yedek: osbYedek() });
const osbKendiPesin = taksit => taksit ? OSB.BINA + Math.round(OSB.ARSA * OSB.ARSA_PESINAT) : OSB.ARSA + OSB.BINA;
// Yatırım Teşvik Belgesi (hayali): ücretsiz, başvurudan 30 gün sonra onaylanır; OSB'ye geçtikten sonra makine alımları %15 ucuz, yatırım kredisi faizi %15 düşük
const osbTesvikS = () => (S && S.sanayi && S.sanayi.osbTesvik) || null;
const osbTesvikDurum = () => { const t = osbTesvikS(); return !t ? 'yok' : t.onay ? 'onayli' : 'basvuru'; };
const osbTesvikAktif = () => { const t = osbTesvikS(), o = osbS(); return !!(t && t.onay && o && S.gun <= (o.basla || 0) + OSB.TESVIK_PENCERE); };
const osbTesvikCarpan = () => (osbTesvikAktif() ? 1 - OSB.TESVIK_ORAN : 1);
const osbTesvikFaizCarpan = () => (osbTesvikAktif() ? OSB.TESVIK_FAIZ : 1);
// Makinenin güncel alış fiyatı (teşvik indirimi dahil)
const makineFiyat = (d, ikinciEl) => Math.round((ikinciEl ? d.satin.ikinciEl.fiyat : d.satin.yeni.fiyat) * osbTesvikCarpan());
function osbTesvikBasvur() {
  const sy = S.sanayi;
  if (!sy || sy.osbTesvik) return false;
  sy.osbTesvik = { basvuru: S.gun, onay: 0, bitis: S.gun + OSB.TESVIK_GUN };
  osbBildir('Yatırım Teşvik Belgesi başvurusu yapıldı (ücretsiz). ' + OSB.TESVIK_GUN + ' gün sonra sonuçlanır; onaylanınca OSB\'de makine alımları %' + Math.round(OSB.TESVIK_ORAN * 100) + ' ucuz olur.', 'iyi', { sev: 1 });
  kaydet();
  return true;
}
// Makinenin bölümü (makine türüne göre; robotlu makine robot hücresi bölümünde)
function osbBolum(m) {
  if (m.robot) return 'robot';
  const t = makineTur(m);
  return t === 'kopru' ? 'kopru' : (t === 'eks5' || t === 'eks32') ? 'hassas' : 'eks3';
}
const osbBolumMakineleri = id => S.makineler.filter(m => osbBolum(m) === id);

function osbSartlar() {
  const sy = S.sanayi;
  const kad = !!sy && (sy.kademe || 0) >= SANAYI_KADEMELER.length - 1;
  const mak = S.makineler.length >= OSB.MIN_MAKINE, makK = S.makineler.length >= OSB.MIN_MAKINE_KIRALIK;
  const eski = !!(S.ayarlar && S.ayarlar.osbEski);   // gizli: eski kural (%70 doluluk, her yolda)
  const dolV = typeof geceDoluluk === 'function' ? geceDoluluk() : null, dol = dolV !== null && dolV >= (eski ? 0.70 : OSB.MIN_DOLULUK);
  const dolKir = eski ? (dolV !== null && dolV >= 0.70) : true;
  const para = S.para >= OSB.PARA, paraK = S.para >= OSB.PARA_KIRALIK;
  const belge = typeof belgeGecerli === 'function' && !!S.kalite && belgeGecerli(OSB.BELGE);
  const ortak = kad && belge && !(sy && sy.osb) && !tasiniyor();
  const kendi = ortak && dol && mak && para, kiralik = ortak && dolKir && makK && paraK;
  const taksit = ortak && dol && mak && S.para >= osbTaksitSart();
  return { kad, mak, makK, dol, dolKir, dolV, para, paraK, belge, kendi, taksit, kiralik, tamam: kendi || kiralik || taksit };
}
const osbAcik = () => osbSartlar().tamam;

const osbYatirim = () => OSB.ARSA + OSB.BINA;
// Kendi arsa, fabrika binası, hol ve altyapı yatırımı varlıktır: sıralama/net varlık hesabında bedeli değerinde kalır (siraYatirimDegeri; yatırım yapınca değer düşmez)
function osbGayrimenkulDegeri(V) {
  const O = V && V.sanayi && V.sanayi.osb;
  if (!O) return 0;
  let t = O.kiralik ? 0 : OSB.ARSA + OSB.BINA;
  if (O.alt) for (const id in O.alt) if (OSB_ALT[id]) t += OSB_ALT[id].ucret;
  for (let i = 1; i <= (O.asama === 'aktif' ? (O.hol || 0) : 0); i++) t += OSB.HOL[i].ucret;
  return Math.round(t);
}
function osbGunluk() {
  const sy = S.sanayi;
  if (!sy) return;
  const O = sy.osb;
  while (S.yerler.length < maxYer()) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });   // arka hol 24 yer oldu: eski kayıtlara yeni yerler eklenir
  if (sy.osbTesvik && !sy.osbTesvik.onay && S.gun >= sy.osbTesvik.bitis) { sy.osbTesvik.onay = S.gun; osbBildir('Yatırım Teşvik Belgesi onaylandı: OSB\'ye geçince makine alımları %' + Math.round(OSB.TESVIK_ORAN * 100) + ' ucuz, yatırım kredisi faizi %' + Math.round((1 - OSB.TESVIK_FAIZ) * 100) + ' düşük.', 'iyi', { sev: 1, onemli: true }); }
  if (!O) {
    if (!sy.osbHaber && osbAcik()) {
      sy.osbHaber = true;
      osbBildir('Babanın defterine yeni bir not düştü: OSB fabrikası. OSB\'ye geçiş şartları tamam: Ofis > Departmanlar > OSB\'ye geçiş yol haritası kartından kiralık ya da kendi fabrika kararını verebilirsin.', 'iyi', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
    }
    return;
  }
  if (O.kendi && S.gun >= O.kendi.bitis) {
    O.kiralik = false; O.kendi = null; paraEkle(-OSB.TASI_SABIT);
    osbBildir('Kendi OSB fabrikan tamamlandı: kira sona erdi, yer 40 ve 60 makineye genişletilebilir (taşınma ' + tl(OSB.TASI_SABIT) + ').', 'iyi', { sev: 1, onemli: true });
  }
  if (O.asama === 'insaat' && S.gun >= O.bitis) {
    O.asama = 'tasima';
    osbBildir(O.kiralik ? 'Kiralık OSB fabrikası hazır! Makineleri ve personeli bölüm bölüm taşıyabilirsin (Ofis > OSB\'ye geçiş). Taşınan makine 1-2 gün durur.' : 'OSB fabrika binası tamamlandı! Makineleri ve personeli bölüm bölüm taşıyabilirsin (Ofis > OSB\'ye geçiş). Taşınan makine 1-2 gün durur.', 'iyi', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
  }
  if (O.asama === 'aktif' && O.holBitis && S.gun >= O.holBitis) {
    O.hol = Math.min(OSB.HOL.length - 1, (O.hol || 0) + 1); O.holBitis = 0;
    while (S.yerler.length < maxYer()) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
    osbBildir(OSB.HOL[O.hol].ad + ' tamamlandı: artık ' + OSB.HOL[O.hol].yer + ' makine yeri var.', 'iyi', { sev: 1, onemli: true });
  }
}
function osbArsaBorc() {
  S.borclar.push({ id: yeniId(), tur: 'kredi', alt: 'isletme', ad: 'OSB arsa taksidi', tutar: Math.round(OSB.ARSA * (1 - OSB.ARSA_PESINAT)), ay: OSB.ARSA_AY, taksit: osbArsaTaksit(), kalanTaksit: OSB.ARSA_AY, gecikme: 0, geciken: 0, osbArsa: true });
}
// mod: 'kiralik' (hazır fabrika) | 'kendi' (arsa + bina); taksit: kendi arsada %25 peşinat + 24 ay
function osbBasla(mod, taksit) {
  const s = osbSartlar(), kir = mod === 'kiralik';
  if (!(kir ? s.kiralik : (taksit ? s.taksit : s.kendi))) { toast('OSB şartları tamam değil.', 'uyari'); return false; }
  const pesin = kir ? OSB.KIRALIK_DEPOZITO : osbKendiPesin(taksit);
  if (!yatirimYeter(pesin)) { toast((kir ? 'Depozito için ' : 'İlk ödeme için ') + tl(pesin) + ' lazım.', 'uyari'); return false; }
  yatirimOde(pesin);
  if (!kir && taksit) osbArsaBorc();
  S.sanayi.osb = { asama: 'insaat', bitis: S.gun + (kir ? OSB.KIRALIK_HAZIR_GUN : OSB.INSAAT_GUN), basla: S.gun, tasinan: {}, hol: 0, holBitis: 0, kiralik: kir, depozito: kir ? OSB.KIRALIK_DEPOZITO : 0, arsaTaksit: !kir && !!taksit };
  UI.osbOnay = false;
  osbBildir(kir ? 'OSB\'de kiralık hazır fabrika tutuldu (depozito ' + tl(pesin) + ', aylık kira x' + OSB.KIRALIK_KIRA + '). ' + OSB.KIRALIK_HAZIR_GUN + ' gün sonra taşınabilirsin; eski tesis çalışmaya devam eder.'
    : 'OSB\'de arsa alındı' + (taksit ? ' (peşinat + ' + OSB.ARSA_AY + ' ay taksit)' : '') + ', fabrika binası inşaatı başladı (' + OSB.INSAAT_GUN + ' gün, ilk ödeme ' + tl(pesin) + '). Bu sürede eski tesis çalışmaya devam eder.', 'iyi', { sev: 1, onemli: true });
  kaydet();
  return true;
}
// Kiralık fabrikadayken kendi fabrikaya geçiş: bina yapılırken kira sürer, bitince kira biter (depozito mahsup)
function osbKendiyeGec(taksit) {
  const O = osbS();
  if (!O || !O.kiralik || O.asama !== 'aktif' || O.kendi) return false;
  const pesin = Math.max(0, osbKendiPesin(taksit) - (O.depozito || 0));
  if (!yatirimYeter(pesin)) { toast('İlk ödeme ' + tl(pesin) + ' (depozito mahsup).', 'uyari'); return false; }
  yatirimOde(pesin);
  if (taksit) { osbArsaBorc(); O.arsaTaksit = true; }
  O.depozito = 0;
  O.kendi = { bitis: S.gun + OSB.INSAAT_GUN, basla: S.gun };
  osbBildir('Kendi OSB fabrikanın inşaatı başladı (' + OSB.INSAAT_GUN + ' gün, ilk ödeme ' + tl(pesin) + '). Bitince kira sona erer.', 'iyi', { sev: 1, onemli: true });
  kaydet();
  return true;
}
function osbTasimaMaliyet(id) {
  const ms = osbBolumMakineleri(id);
  if (!ms.length) return OSB.TASI_SABIT;
  const kisi = new Set(); ms.forEach(m => { if (m.operatorId) kisi.add(m.operatorId); if (m.geceOperatorId) kisi.add(m.geceOperatorId); });
  return ms.length * OSB.TASI_MAKINE + kisi.size * OSB.TASI_KISI;
}
function osbBolumTasi(id) {
  const O = osbS();
  if (!O || O.asama !== 'tasima' || O.tasinan[id]) return false;
  const ucret = osbTasimaMaliyet(id);
  if (S.para < ucret) { toast('Taşınma ' + tl(ucret), 'uyari'); return false; }
  paraEkle(-ucret);
  const ms = osbBolumMakineleri(id), kisi = new Set();
  for (const m of ms) {
    m.durSaat = (m.durSaat || 0) + rastgeleTam(OSB.DURUS[0], OSB.DURUS[1]); m.durSebep = 'OSB\'ye taşınıyor';
    if (m.operatorId) kisi.add(m.operatorId); if (m.geceOperatorId) kisi.add(m.geceOperatorId);
  }
  for (const pid of kisi) { const p = personelBul(pid); if (p) p.moral = sinirla(moralDeger(p) + 1, 0, 100); }   // yeni fabrikaya geçmek moral verir
  O.tasinan[id] = true;
  osbBildir(osbBolumAd(id) + ' OSB\'ye taşındı (' + ms.length + ' makine, ' + kisi.size + ' kişi; makineler 1-2 gün durur). ' + tl(ucret), 'iyi');
  if (OSB_BOLUMLER.every(b => O.tasinan[b.id])) osbTamamla();
  kaydet();
  return true;
}
function osbHepsiniTasi() {
  const O = osbS();
  if (!O || O.asama !== 'tasima') return;
  const kalan = OSB_BOLUMLER.filter(b => !O.tasinan[b.id]);
  const top = kalan.reduce((t, b) => t + osbTasimaMaliyet(b.id), 0);
  if (S.para < top) { toast('Toplu taşınma ' + tl(top), 'uyari'); return; }
  for (const b of kalan) osbBolumTasi(b.id);
}
function osbTamamla() {
  const O = osbS();
  O.asama = 'aktif'; O.hol = 0; O.tasimaBitis = S.gun;
  while (S.yerler.length < maxYer()) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
  osbBildir('OSB fabrikasına taşınma tamamlandı! Artık ' + osbYer() + ' makine yerin var; fabrika bölümlere ayrıldı.', 'iyi', { sev: 2, onemli: true });
  if (typeof kutla === 'function') kutla('OSB fabrikası açıldı', 'Yeni dönem başlıyor');
}
function osbHolAl() {
  const O = osbS();
  if (!O || O.asama !== 'aktif' || O.holBitis) return;
  if (O.kiralik) { toast('Kiralık fabrikada hol yapılmaz: önce kendi fabrikana geç.', 'uyari'); return; }
  const s = OSB.HOL[(O.hol || 0) + 1];
  if (!s) { toast('Fabrika zaten en büyük halinde.', 'bilgi'); return; }
  if (!yatirimYeter(s.ucret)) { toast('Yeni hol ' + tl(s.ucret), 'uyari'); return; }
  yatirimOde(s.ucret);
  O.holBitis = S.gun + s.gun;
  osbBildir(s.ad + ' inşaatı başladı (' + s.gun + ' gün, ' + tl(s.ucret) + '). Bitince ' + s.yer + ' makine yeri olacak.', 'iyi');
  kaydet();
}
// ---- Arayüz ----
function osbOfisKarti() {
  const sy = S.sanayi;
  if (!sy) return (typeof subedeMi === 'function' && subedeMi()) ? '<div class="kart"><div class="kart-ust"><h3>' + osbAd() + '</h3><span class="et">Henüz değil</span></div><div class="alt">Bu tesis OSB\'ye geçmek için önce sanayi tesisine dönüşmeli (Ofis > Şubeler), sonra Sanayi Sitesi kademeleri son kademeye kadar büyütülmeli. Her tesis kendi şehrinin OSB\'sine ayrı geçer.</div></div>' : '';
  const O = sy.osb, s = osbSartlar();
  const satir = (ad, ok, deger) => '<div class="satir"><span>' + ad + '</span><b class="' + (ok ? '' : 'kotu') + '">' + (ok ? '✓ ' : '○ ') + deger + '</b></div>';
  const ipucu = t => '<div class="alt">' + t + '</div>';
  if (!O) {
    const n = S.makineler.length, tv = osbTesvikDurum();
    const adimlar = [
      [s.kad, 'Sanayi Sitesi kademesi', ((sy.kademe || 0) + 1) + ' / ' + SANAYI_KADEMELER.length, 'Sanayi Sitesi\'ni son kademeye kadar büyüt.', 'magaza'],
      [s.makK, 'Makine', n + ' / ' + OSB.MIN_MAKINE_KIRALIK + ' (kendi: ' + OSB.MIN_MAKINE + ')', Math.max(0, (s.makK ? OSB.MIN_MAKINE : OSB.MIN_MAKINE_KIRALIK) - n) + ' makine daha al.', 'magaza'],
      [s.paraK, 'Kasa', tlKisa(S.para) + ' / ' + tlKisa(OSB.PARA_KIRALIK) + ' (kendi: ' + tlKisa(OSB.PARA) + ')', 'Kiralıkta ' + tlKisa(OSB.PARA_KIRALIK) + ', kendi fabrikada ' + tlKisa(OSB.PARA) + ' bulundur (' + tlKisa(Math.max(0, (s.paraK ? OSB.PARA : OSB.PARA_KIRALIK) - S.para)) + ' eksik); kredin varsa önce onu kapat.', 'kasa'],
      [s.belge, 'ISO 9001 belgesi', s.belge ? 'Var' : 'Yok', 'Kalite bölümünden ISO 9001 belgesini al.', 'kalite']
    ];
    const tamamSay = adimlar.filter(x => x[0]).length;
    const siradaki = adimlar.find(x => !x[0]);
    let h = '<div class="kart ' + (s.tamam ? 'proje-kart' : '') + '"><div class="kart-ust"><h3>' + osbAd() + '\'ye geçiş yol haritası</h3><span class="et ' + (s.tamam ? 'sari' : '') + '">' + tamamSay + '/' + adimlar.length + '</span></div>' +
      ipucu('Sanayi Sitesi dar kalınca OSB\'de fabrikaya geçersin: kiralık hazır fabrika (düşük başlangıç) ya da kendi fabrikan (arsa taksitli olabilir).') +
      ipucu('OSB\'de teklif +%' + Math.round((OSB.TEKLIF_ORAN - 1) * 100) + ', sipariş büyüklüğü x' + String(OSB.ADET_CARPAN).replace('.', ',') + ', büyük işlerde fiyat +%' + Math.round((OSB.BUYUK_FIYAT - 1) * 100) + ' ve ana sanayi sözleşmeleri (otomotiv, beyaz eşya, raylı sistem).') +
      '<div class="cubuk"><i style="width:' + Math.round(tamamSay / adimlar.length * 100) + '%"></i></div>' +
      adimlar.map(x => satir(x[1], x[0], x[2]) + (x[0] ? '' : '<div class="satir" style="flex-wrap:wrap"><span class="alt kucuk" style="flex:1">→ ' + x[3] + '</span><button class="btn kucuk birincil" data-act="osbgit" data-k="' + x[4] + '">Git</button></div>')).join('') +
      ipucu('Kiralık fabrika için doluluk şartı yok. Doluluğun düşükse OSB\'de artan teklifler ve ana sanayi sözleşmeleri makineleri doldurur.') +
      satir('Doluluk (yalnız kendi fabrika için)', s.dol, (s.dolV === null ? 'veri yok' : '%' + Math.round(s.dolV * 100)) + ' / %' + Math.round(OSB.MIN_DOLULUK * 100)) +
      satir('Yatırım Teşvik Belgesi (isteğe bağlı)', tv === 'onayli', tv === 'onayli' ? 'Onaylı' : tv === 'basvuru' ? 'Sonuç ' + Math.max(0, sy.osbTesvik.bitis - S.gun) + ' gün' : 'Başvurulmadı') +
      (tv === 'yok' ? ipucu('Ücretsiz, ' + OSB.TESVIK_GUN + ' gün sürer. OSB\'de makine alımları %' + Math.round(OSB.TESVIK_ORAN * 100) + ' ucuz, yatırım kredisi faizi %' + Math.round((1 - OSB.TESVIK_FAIZ) * 100) + ' düşük. Geçmeden önce başvur.') + '<div class="butonlar"><button class="btn" data-act="osbtesvik">Teşvik belgesine başvur</button></div>' : '');
    if (!s.tamam) return h + (siradaki ? '<div class="alt kotu">Sıradaki adım: ' + siradaki[3] + '</div>' : '') + '</div>';
    const kirOk = s.kiralik, kenOk = s.kendi;
    const tk = osbArsaTaksit();
    if (UI.osbOnay) {
      const mod = UI.osbOnay;
      const bil = mod === 'kiralik' ? 'Kiralık hazır fabrika: depozito ' + tl(OSB.KIRALIK_DEPOZITO) + ' (kendi fabrikana geçince mahsup edilir), ' + OSB.KIRALIK_HAZIR_GUN + ' gün sonra taşınırsın. Aylık kira normalin x' + OSB.KIRALIK_KIRA + ' katı. İstediğin an kendi fabrikanı yapabilirsin; o zaman kira biter.'
        : mod === 'taksit' ? 'Kendi fabrikan, taksitli arsa: ilk ödeme ' + tl(osbKendiPesin(true)) + ' (bina + %' + Math.round(OSB.ARSA_PESINAT * 100) + ' arsa peşinatı), arsanın kalanı ' + OSB.ARSA_AY + ' ay × ' + tl(tk) + '. İnşaat ' + OSB.INSAAT_GUN + ' gün; eski tesis çalışır.'
        : 'Kendi fabrikan, peşin arsa: arsa ' + tl(OSB.ARSA) + ' + bina ' + tl(OSB.BINA) + ' = ' + tl(osbYatirim()) + '. İnşaat ' + OSB.INSAAT_GUN + ' gün; eski tesis çalışır.';
      const tut = mod === 'kiralik' ? OSB.KIRALIK_DEPOZITO : osbKendiPesin(mod === 'taksit');
      const gs = osbGecisSonrasi(mod), uyar = mod !== 'pesin' && gs.kasa < gs.yedek;
      return h + '<div class="alt kotu">' + bil + '</div>' + (uyar ? '<div class="alt" style="color:var(--uyari)">Taşınma sonrası kasa ' + tl(Math.max(0, gs.kasa)) + ' kalacak, 2 aylık gider ' + tl(gs.gider2) + (gs.ek > 0 ? ' + 60 günde vadesi gelen ödemeler ' + tl(gs.ek) : '') + '.</div>' : '') + '<div class="butonlar"><button class="btn birincil" data-act="osbbasla" data-mod="' + mod + '">' + (uyar ? 'Yine de geç · ' : 'Evet, ') + tlKisa(tut) + ' öde</button><button class="btn" data-act="osbvazgec">Vazgeç</button></div></div>';
    }
    return h + '<div class="alt">Karar: nasıl geçeceksin?</div><div class="butonlar" style="flex-direction:column">' +
      (kirOk ? '<button class="btn birincil" data-act="osbonay" data-mod="kiralik">Kiralık fabrika · ' + tlKisa(OSB.KIRALIK_DEPOZITO) + ' depozito</button>' : '') +
      (s.taksit ? '<button class="btn birincil" data-act="osbonay" data-mod="taksit">Kendi fabrika · taksitli arsa · ' + tlKisa(osbKendiPesin(true)) + '</button>' : '') + (kenOk ? '<button class="btn" data-act="osbonay" data-mod="pesin">Kendi fabrika · peşin · ' + tlKisa(osbYatirim()) + '</button>' : '') + '</div>' +
      (s.dol ? '' : ipucu('Kendi fabrika için doluluk %' + Math.round(OSB.MIN_DOLULUK * 100) + ' gerekir (şu an ' + (s.dolV === null ? 'veri yok' : '%' + Math.round(s.dolV * 100)) + ').')) +
      (s.taksit ? '' : ipucu('Kendi fabrika (taksitli arsa) için ' + OSB.MIN_MAKINE + ' makine ve kasada ' + tl(osbTaksitSart()) + ' lazım (peşinat + bina + 3 aylık sabit gider).')) +
      (kenOk ? '' : ipucu('Peşin arsa için kasada ' + tl(OSB.PARA) + ' lazım.')) + '</div>';
  }
  const ilk3 = S.gun <= O.basla + 120 ? '<div class="alt" style="color:var(--uyari)"><b>İlk 3 ay:</b> Taşınma sonrası ilk aylarda kasada en az 2 aylık gider tut; makine alırken gider özetine bak.</div>' : '';
  if (O.asama === 'insaat') {
    const top = O.bitis - O.basla, gecen = Math.max(0, S.gun - O.basla), y = Math.min(100, Math.round(gecen / top * 100));
    return '<div class="kart"><div class="kart-ust"><h3>' + osbAd() + '</h3><span class="et sari">' + (O.kiralik ? 'Hazırlanıyor' : 'İnşaat sürüyor') + '</span></div><div class="alt">' + (O.kiralik ? 'Kiralık fabrika hazırlanıyor' : 'Fabrika binası yapılıyor') + '; eski tesis çalışmaya devam ediyor.</div>' +
      '<div class="satir"><span>İlerleme</span><b>%' + y + ' · ' + Math.max(0, O.bitis - S.gun) + ' gün</b></div><div class="cubuk"><i style="width:' + y + '%"></i></div>' + ilk3 + '</div>';
  }
  if (O.asama === 'tasima') {
    const kalan = OSB_BOLUMLER.filter(b => !O.tasinan[b.id]), top = kalan.reduce((t, b) => t + osbTasimaMaliyet(b.id), 0);
    return '<div class="kart proje-kart"><div class="kart-ust"><h3>' + osbAd() + ': taşınma</h3><span class="et sari">' + (OSB_BOLUMLER.length - kalan.length) + '/' + OSB_BOLUMLER.length + ' bölüm</span></div><div class="alt">Bölümleri tek tek taşı: taşınan makineler 1-2 gün durur, personel yeni fabrikaya geçer. Hepsi taşınınca fabrika açılır.</div>' + ilk3 +
      OSB_BOLUMLER.map(b => { const n = osbBolumMakineleri(b.id).length, t = O.tasinan[b.id]; return '<div class="satir"><span>' + b.ad + (n ? ' · ' + n + ' makine' : '') + '</span>' + (t ? '<b>✓ Taşındı</b>' : '<button class="btn kucuk ' + (S.para >= osbTasimaMaliyet(b.id) ? 'birincil' : 'pasif') + '" data-act="osbtasi" data-b="' + b.id + '">Taşı · ' + tlKisa(osbTasimaMaliyet(b.id)) + '</button>') + '</div>'; }).join('') +
      (kalan.length > 1 ? '<div class="butonlar"><button class="btn ' + (S.para >= top ? '' : 'pasif') + '" data-act="osbtasihepsi">Hepsini taşı · ' + tlKisa(top) + '</button></div>' : '') + '</div>';
  }
  const hol = osbHol(), sonraki = OSB.HOL[hol + 1];
  let kir = '';
  if (O.kiralik) {
    if (O.kendi) kir = '<div class="satir"><span>Kendi fabrika inşaatı</span><b>' + Math.max(0, O.kendi.bitis - S.gun) + ' gün</b></div>' + ipucu('Bitince kira sona erer.');
    else {
      const ps = Math.max(0, osbKendiPesin(false) - (O.depozito || 0)), pt = Math.max(0, osbKendiPesin(true) - (O.depozito || 0));
      kir = ipucu('Kiralık fabrikadasın (kira x' + OSB.KIRALIK_KIRA + '). Kendi fabrikanı yaparsan kira biter; depozito mahsup edilir.') +
        '<div class="butonlar"><button class="btn ' + (yatirimYeter(pt) ? 'birincil' : 'pasif') + '" data-act="osbkendi" data-mod="taksit">Kendi fabrikanı yap · taksitli arsa · ' + tlKisa(pt) + '</button><button class="btn ' + (yatirimYeter(ps) ? '' : 'pasif') + '" data-act="osbkendi" data-mod="pesin">Peşin arsa · ' + tlKisa(ps) + '</button></div>';
    }
  }
  const tvA = osbTesvikAktif() ? '<div class="satir"><span>Teşvik belgesi</span><b>✓ Makine -%' + Math.round(OSB.TESVIK_ORAN * 100) + ' · ' + Math.max(0, O.basla + OSB.TESVIK_PENCERE - S.gun) + ' gün</b></div>' : '';
  return '<div class="kart"><div class="kart-ust"><h3>' + osbAd() + '</h3><span class="et iyi">' + (O.kiralik ? 'Kiralık' : OSB.HOL[hol].ad) + '</span></div>' +
    '<div class="satir"><span>Makine yeri</span><b>' + S.makineler.length + ' / ' + osbYer() + '</b></div><div class="satir"><span>Kira / aidat</span><b>' + tl(kira()) + '/ay</b></div>' + tvA + ilk3 + kir +
    (O.kiralik ? '' : O.holBitis ? '<div class="satir"><span>Yeni hol inşaatı</span><b>' + Math.max(0, O.holBitis - S.gun) + ' gün</b></div>' : sonraki ? '<div class="butonlar"><button class="btn ' + (yatirimYeter(sonraki.ucret) ? 'birincil' : 'pasif') + '" data-act="osbhol">' + sonraki.ad + ' · ' + tlKisa(sonraki.ucret) + ' (' + sonraki.yer + ' yer)</button></div>' : '<div class="alt">Fabrika en büyük halinde.</div>') + '</div>';
}
// Tesisler tablosu için kısa OSB durumu (başka tesisin verisine bakar)
function osbTesisDurum(b) {
  const V = subeVeri(b), sa = V && V.sanayi;
  if (!sa) return '—';
  const O = sa.osb;
  if (!O) { try { return subeIcinde(b.id, () => osbSartlar().tamam) ? 'Hazır' : 'Yok'; } catch (e) { return 'Yok'; } }
  return O.asama === 'insaat' ? 'İnşaat' : O.asama === 'tasima' ? 'Taşınma' : (O.kiralik ? 'Kiralık' : 'Kendi');
}
function osbOzet() {
  const O = osbS();
  if (!S.sanayi) return 'Henüz değil';
  if (!O) { const s = osbSartlar(); return s.tamam ? 'Geçiş hazır' : 'Yok'; }
  return O.asama === 'insaat' ? 'İnşaat' : O.asama === 'tasima' ? 'Taşınma' : (O.kiralik ? 'Kiralık' : OSB.HOL[osbHol()].ad);
}
const OSB_EYLEM = {
  osbgit: d => { UI.modal = null; UI.secili = null; if ((d.k === 'kasa' || d.k === 'kalite') && typeof subedeMi === 'function' && subedeMi()) subeGor('ana');   // kasa ve ISO firma geneli: merkezde
    if (d.k === 'siparis') { UI.sekme = 'siparis'; UI.siparisSekme = 'teklif'; } else if (d.k === 'magaza') UI.sekme = 'magaza'; else { UI.sekme = 'ofis'; S.ayarlar.akor = S.ayarlar.akor || {}; S.ayarlar.akor['ofis.' + d.k] = true; } },
  osbonay: d => { UI.osbOnay = d.mod || 'pesin'; },
  osbtesvik: () => { osbTesvikBasvur(); },
  osbkendi: d => { osbKendiyeGec(d.mod === 'taksit'); },
  osbvazgec: () => { UI.osbOnay = false; },
  osbbasla: d => { osbBasla(d.mod === 'kiralik' ? 'kiralik' : 'kendi', d.mod === 'taksit'); },
  osbtasi: d => { osbBolumTasi(d.b); },
  osbtasihepsi: () => { osbHepsiniTasi(); },
  osbhol: () => { osbHolAl(); }
};

/* ---------------- Bölümler: sekmeler + bölüm sorumluları (v88) ---------------- */
const OSB_SOR_MAAS = [0, 55000, 85000, 120000];
const OSB_SOR_ETKI = {   // seviye başına etki (bölümün ne işe yaradığı)
  eks3: 'hurda -%8', hassas: 'hurda -%8', kopru: 'hurda -%8', robot: 'robot arızası -%7',
  montaj: 'montaj kapasitesi +1', kalite: 'kalite cezası -%15', depo: 'malzeme maliyeti -%3'
};
function osbSor(id) { const o = osbS(); return o && o.sor ? o.sor[id] || null : null; }
const osbSorSev = id => (osbAktif() && osbSor(id) ? osbSor(id).seviye : 0);
const osbSorMaas = () => { const o = osbS(); return o && o.sor && osbAktif() && S.fm ? Object.values(o.sor).reduce((t, s) => t + s.maas, 0) : 0; };
// Etkiler (oyun içi kancalar)
function osbHataCarpan(m) { const b = osbBolum(m); return ((b === 'eks3' || b === 'hassas' || b === 'kopru') ? 1 - 0.08 * osbSorSev(b) : 1) * (osbAlt('sogutma') ? 0.97 : 1); }
const osbRobotArizaCarpan = m => (m.robot && robotModu(m)) ? 1 - 0.07 * osbSorSev('robot') : 1;
const osbKaliteCezaCarpan = () => 1 - 0.15 * osbSorSev('kalite');
const osbMalzemeCarpan = () => (1 - 0.03 * osbSorSev('depo')) * (osbAlt('forklift') ? 0.98 : 1);
const osbMontajEk = () => osbSorSev('montaj');

function osbSorAta(id) {
  const o = osbS(); if (!o || !osbAktif() || !S.fm || osbSor(id)) return;
  if (!OSB_BOLUMLER.some(b => b.id === id)) return;
  const ad = ISIMLER[Math.floor(Math.random() * ISIMLER.length)];
  o.sor = o.sor || {}; o.sor[id] = { ad, seviye: 1, maas: OSB_SOR_MAAS[1], gun: S.gun };
  osbBildir(osbBolumAd(id) + ' sorumlusu olarak ' + ad + ' başladı (fabrika müdürü ' + S.fm.ad + '\'a bağlı). Aylık ' + tl(OSB_SOR_MAAS[1]) + '.', 'iyi', { sev: 1 });
}
function osbSorTerfi(id) {
  const s = osbSor(id); if (!s || s.seviye >= 3) return;
  s.seviye++; s.maas = OSB_SOR_MAAS[s.seviye];
  osbBildir(s.ad + ' ' + osbBolumAd(id) + ' sorumlusu olarak terfi etti. Aylık ' + tl(s.maas) + '.', 'iyi', { sev: 1 });
}
function osbSorCikar(id) { const o = osbS(); if (o && o.sor && o.sor[id]) { delete o.sor[id]; osbBildir(osbBolumAd(id) + ' sorumlusu görevden ayrıldı.', 'bilgi', { sev: 0 }); } }

function osbBolumDurum(id) {
  const ms = osbBolumMakineleri(id);
  const calisan = ms.filter(m => makineDurum(m).k === 'calisiyor').length;
  const sorun = ms.filter(m => m.arizaTur).length;
  return { ms, calisan, sorun };
}
function osbSekmeSatiri(sek) {
  const sat = (id, ad, ozet, sorun) => '<button class="ia-chip' + (sek === id ? ' secili' : '') + '" data-act="osbsekme" data-s="' + id + '">' + ad + ' <small>' + ozet + '</small>' + (sorun ? ' <i class="kirmizi-nokta" aria-label="Sorun var"></i>' : '') + '</button>';
  let h = '<div class="span6 ia-chips">' + sat('tum', 'Tümü', S.makineler.length, S.makineler.some(m => m.arizaTur));
  OSB_BOLUMLER.forEach(b => {
    const d = osbBolumDurum(b.id), makineli = ['eks3', 'hassas', 'kopru', 'robot'].includes(b.id);
    h += sat(b.id, b.kisa, makineli ? d.calisan + '/' + d.ms.length : (osbSor(b.id) ? '✓' : '—'), d.sorun > 0);
  });
  return h + '</div>';
}
function osbBolumKarti(id) {
  const b = OSB_BOLUMLER.find(x => x.id === id), d = osbBolumDurum(id), s = osbSor(id), makineli = ['eks3', 'hassas', 'kopru', 'robot'].includes(id);
  let h = '<div class="kart span6"><div class="kart-ust"><div><h3>' + b.ad + '</h3><div class="alt">' + (makineli ? d.ms.length + ' makine · ' + d.calisan + ' çalışıyor' + (d.sorun ? ' · ' + d.sorun + ' arızalı' : '') : OSB_BOLUMTEXT[id]) + '</div></div></div>';
  if (!S.fm) h += '<div class="alt">Bölüm sorumlusu fabrika müdürüne bağlı çalışır. Önce fabrika müdürü ata.</div>';
  else if (s) h += '<div class="satir"><span>Sorumlu</span><b>' + s.ad + ' · seviye ' + s.seviye + '</b></div><div class="satir"><span>Maaş</span><b>' + tl(s.maas) + '/ay</b></div><div class="alt">Etki: ' + OSB_SOR_ETKI[id] + ' (seviye başına)</div><div class="butonlar">' +
    (s.seviye < 3 ? '<button class="btn" data-act="osbsorterfi" data-b="' + id + '">Terfi (' + tl(OSB_SOR_MAAS[s.seviye + 1]) + '/ay)</button>' : '') + '<button class="btn ikincil" data-act="osbsorcikar" data-b="' + id + '">Görevden al</button></div>';
  else h += '<div class="alt">Sorumlu yok. Atarsan: ' + OSB_SOR_ETKI[id] + ' (seviye başına, en çok 3).</div><div class="butonlar"><button class="btn" data-act="osbsorata" data-b="' + id + '">Sorumlu ata (' + tl(OSB_SOR_MAAS[1]) + '/ay)</button></div>';
  return h + '</div>';
}
const OSB_BOLUMTEXT = {
  montaj: 'Anadolu Tezgâh montajı ve parça birleştirme burada yapılır.',
  kalite: 'Ölçüm odası, CMM ve kalite belgeleri burada.',
  depo: 'Malzeme ve mamul deposu, forklift alanı.'
};
function osbListeGrup(id) {
  const b = OSB_BOLUMLER.find(x => x.id === id), d = osbBolumDurum(id);
  return '<div class="lg"><div class="lg-baslik"><b>' + b.ad + '</b><span>' + d.calisan + '/' + d.ms.length + ' çalışıyor</span></div>' + d.ms.map(makineSatiri).join('') + '</div>';
}
// Tümü + harita: 60 makineyi ağır SVG kartlarla çizmek telefonu yorar (tick başına ~45 ms yama); küçük karolar kullanılır, ayrıntı için bölüm sekmesi ya da karoya dokun
function osbMiniHarita() {
  let h = '<div class="alt span6" style="padding:0 4px">Karoya dokun: makine ayrıntısı. Bölüm sekmesinde tam harita görünür.</div>', n = 0;
  for (const y of S.yerler) {
    if (yerIkinci(y)) continue;
    n++;
    if (y.makineId) {
      const m = makineBul(y.makineId), du = makineDurum(m), o = m.siparisId ? aktifSiparis(m.siparisId) : null;
      h += '<div class="mini ' + (du.sinif === 'iyi' ? 'iyi' : du.sinif === 'kotu' ? 'kotu' : du.sinif === 'uyari' ? 'uyari' : 'bekle') + (UI.secili === m.id ? ' secili' : '') + '" data-act="sec" data-id="' + m.id + '"><b>' + n + '</b><span>' + (o ? '%' + Math.min(100, Math.round(o.iyi / o.adet * 100)) : '—') + '</span></div>';
    } else if (y.gelen) h += '<div class="mini gelen"><b>' + n + '</b><span>yolda</span></div>';
    else h += '<div class="mini bos" data-act="bosyer"><b>' + n + '</b><span>boş</span></div>';
  }
  return h;
}
function osbAtolyeGovde(liste) {
  const sek = UI.osbSekme || 'tum';
  const makineli = ['eks3', 'hassas', 'kopru', 'robot'];
  let h = osbSekmeSatiri(sek);
  if (sek !== 'tum') h += osbBolumKarti(sek);
  if (sek !== 'tum' && !makineli.includes(sek)) return h;
  if (liste) {
    const ids = sek === 'tum' ? makineli : [sek];
    const bos = S.yerler.filter(y => !y.makineId).length;
    h += '<div class="liste span6">' + ids.map(osbListeGrup).join('') + (sek === 'tum' && bos ? '<div class="lg"><div class="lg-baslik"><b>Boş yerler</b><span>' + bos + '</span></div><div class="lr bos" data-act="bosyer"><i class="ld"></i><div class="lr-ad"><b>' + bos + ' boş yer</b><small>Mağaza\'dan makine al</small></div></div></div>' : '') + '</div>';
    return h;
  }
  if (sek === 'tum') return h + osbMiniHarita();
  return h + osbBolumDurum(sek).ms.map(makineKarti).join('');
}
Object.assign(OSB_EYLEM, {
  osbsekme: d => { UI.osbSekme = d.s; },
  osbsorata: d => { osbSorAta(d.b); },
  osbsorterfi: d => { osbSorTerfi(d.b); },
  osbsorcikar: d => { osbSorCikar(d.b); }
});

/* ---------------- OSB altyapısı (v89): trafo merkezi, merkezi soğutma+talaş, kompresör merkezi, forklift, yemekhane, servis ---------------- */
const OSB_ALT = {
  trafo1: { ad: 'Trafo merkezi', ucret: 1400000, gider: 0, kw: 600, ac: 'Kendi trafo merkezi: +600 kW elektrik kapasitesi (ek trafo başvurusu gerekmez). Büyüdükçe kademe kademe eklenir.' },
  trafo2: { ad: 'Trafo merkezi · 2. kademe', ucret: 1400000, gider: 0, kw: 600, on: 'trafo1', ac: 'İkinci kademe: 600 kW daha (toplam +1.200 kW).' },
  trafo3: { ad: 'Trafo merkezi · 3. kademe', ucret: 1600000, gider: 0, kw: 600, on: 'trafo2', ac: 'Üçüncü kademe: 600 kW daha (toplam +1.800 kW).' },
  sogutma: { ad: 'Merkezi soğutma ve talaş sistemi', ucret: 3500000, gider: 25000, kwKul: 40, ac: 'Talaş kovası dolmaz: talaş boru hattıyla toplanır ve otomatik satılır (kg fiyatının %80\'i). Soğutma sıvısı sabit, hurda -%3.' },
  kompmerkez: { ad: 'Kompresör merkezi', ucret: 1800000, gider: 8000, ac: 'Hava hattı merkezden: kompresör odası şartı karşılanır, kompresör elektriği yarıya iner.' },
  forklift: { ad: 'Forklift', ucret: 600000, gider: 20000, ac: 'Malzeme taşıma hızlanır, israf azalır: malzeme maliyeti -%2 (forklift sürücüsü maaşı dahil).' },
  yemekhane: { ad: 'Yemekhane', ucret: 1200000, gider: 0, kisiGider: 3000, ac: 'Sıcak yemek: her çalışanın morali her gün +0,3 (kişi başı ₺3.000/ay).' },
  servis: { ad: 'Servis aracı', ucret: 900000, gider: 30000, ac: 'Personel servisi: servisi kaçırıp geç kalma ihtimali %70 azalır.' }
};
const osbAlt = id => { const o = osbS(); return !!(osbAktif() && o.alt && o.alt[id]); };
const osbTrafoKw = () => ['trafo1', 'trafo2', 'trafo3'].reduce((t, id) => t + (osbAlt(id) ? OSB_ALT[id].kw * (osbS().trafoYeni ? 1 : 2) : 0), 0);   // eski kayıtlarda kademeler 1.200 kW'tı
const osbAltKw = () => (osbAlt('sogutma') ? OSB_ALT.sogutma.kwKul : 0);
function osbAltGider() {
  if (!osbAktif()) return 0;
  let t = 0;
  for (const id in OSB_ALT) if (osbAlt(id)) t += (OSB_ALT[id].gider || 0) + (OSB_ALT[id].kisiGider || 0) * (OSB_ALT[id].kisiGider ? S.personel.length : 0);
  return t;
}
const osbMoral = () => (osbAlt('yemekhane') ? 0.3 : 0);
const osbServisCarpan = () => (osbAlt('servis') ? 0.3 : 1);
const osbKompKwCarpan = () => (osbAlt('kompmerkez') ? 0.5 : 1);
// Merkezi talaş sistemi: kova dolmaz, talaş otomatik satılır
function osbTalasEmildi(u) {
  if (!osbAlt('sogutma')) return false;
  paraEkle(Math.round(u * AYAR.kovaKgFiyat * 0.8));
  return true;
}
function osbAltAl(id) {
  const o = osbS(), t = OSB_ALT[id];
  if (!o || !osbAktif() || !t) return;
  o.alt = o.alt || {};
  if (o.alt[id]) return;
  if (t.on && !o.alt[t.on]) { toast(OSB_ALT[t.on].ad + ' önce kurulmalı.', 'uyari'); return; }
  if (!yatirimYeter(t.ucret)) { toast(t.ad + ' ' + tl(t.ucret), 'uyari'); return; }
  yatirimOde(t.ucret);
  o.alt[id] = S.gun; if (id.startsWith('trafo') && !Object.keys(o.alt).some(k => k.startsWith('trafo') && k !== id)) o.trafoYeni = true;
  if (id === 'kompmerkez' && S.sanayi) S.sanayi.kompresor = true;
  osbBildir(t.ad + ' kuruldu (' + tl(t.ucret) + ').', 'iyi', { sev: 1 });
  kaydet();
}
function osbAltyapiKartlari() {
  if (!osbAktif()) return '';
  let h = '<div class="alt-baslik">OSB altyapısı</div>';
  for (const id in OSB_ALT) {
    const t = OSB_ALT[id], var_ = osbAlt(id), kilit = t.on && !osbAlt(t.on);
    const gid = t.kisiGider ? tl(t.kisiGider * S.personel.length) + '/ay (' + S.personel.length + ' kişi)' : t.gider ? tl(t.gider) + '/ay' : '';
    h += '<div class="kart"><div class="kart-ust"><div><h3>' + t.ad + '</h3><div class="alt">' + t.ac + (gid ? ' Gider: ' + gid + '.' : '') + '</div></div><div class="fiyat" style="font-size:15px">' + tl(t.ucret) + '</div></div>' +
      '<div class="butonlar"><button class="btn ' + (var_ || kilit ? 'pasif' : 'birincil') + '" data-act="osbalt" data-t="' + id + '">' + (var_ ? 'Kurulu' : kilit ? 'Önce ' + OSB_ALT[t.on].ad : 'Kur') + '</button></div></div>';
  }
  return h;
}
OSB_EYLEM.osbalt = d => { osbAltAl(d.t); };
