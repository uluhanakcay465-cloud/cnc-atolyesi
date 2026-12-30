/* =====================================================================
   isbol.js — İş bölme ve boş makineye otomatik iş alma.
   - Büyük adetli / seri işler, uygun boş makine varsa birden çok makineye bölünür:
     program bir kez yazılır, ek makineye 1 saatte kopyalanır; her makine kendi
     partisini üretir (ortak sipariş sayacına yazar), teslim tek seferde yapılır.
   - Vardiya sorumlusu varsa bölme otomatik; yoksa iş kartında "Böl" düğmesi.
   - Ofis > Satış: "Boş makineye otomatik iş al" (kâr eşiği, kapasite ve teslim
     süresi kontrolüyle). Boş makinenin neden boş kaldığı makine kartında yazar.
   ===================================================================== */

const IB = { MIN_SAAT: 16, HEDEF_SAAT: 10, MAX_MAKINE: 4, BEKLEME_GUN: 2, KOPYA_SAAT: 1, OTO_KAR: 25, KAR_ADIM: 5, VADE_MAX: 60, SURE_PAY: 0.7 };

const ibAyar = () => S.ayarlar || (S.ayarlar = {});
const ibOtoBolAcik = () => ibAyar().otoBol !== false;
const ibOtoAlAcik = () => ibAyar().otoIsAl !== false;
const ibKarEsik = () => (ibAyar().otoKar !== undefined ? ibAyar().otoKar : IB.OTO_KAR);
// Satış tarafı var mı: satış uzmanı ya da gündüz karar verici (vardiya sorumlusu / müdür)
const ibSatisVar = () => !!(typeof ofisUzman === 'function' && ofisUzman('satis')) || !!gunduzSorumlu() || !!kararVerici('gunduz');

// Bölünebilen iş mi? (proje, savunma, paket ve duraklatılmış işler bölünmez)
function ibBolunur(o) {
  return !!o && !o.projeId && !o.sav && !o.paket && !o.savDur && !o.kesDur && !o.bitti && !o.montaj;
}
const ibOrtaklar = o => S.makineler.filter(m => m.ortakIs === o.id);
// Makinenin bu işte saatlik üretimi (parça): operatör çarpanları hariç yaklaşık değer
const ibHiz = m => makineDef(m).hiz * m.carp.hiz * (1 + 0.08 * m.yukselt) / 1;
// Üretilecek kalan adet (seri işte yalnız eldeki parti)
function ibKalanAdet(o) {
  if (o.seri) return Math.max(0, Math.min(o.seri.parti, o.adet - o.seri.teslim) - (o.iyi - o.seri.teslim));
  return Math.max(0, o.adet - o.iyi);
}
// Üretimdeki tüm makinelerle kalan makine-saat
function ibKalanSaat(o) {
  const mk = [o.makineId ? makineBul(o.makineId) : null].concat(ibOrtaklar(o)).filter(Boolean);
  const h = mk.reduce((t, m) => t + ibHiz(m), 0) || 1;
  return ibKalanAdet(o) * o.cycle / h;
}
// Boş ve işe uygun makineler: başka bekleyen işi olmayanlar (bölme yeni işin önüne geçmez)
function ibAdaylar(o) {
  return S.makineler.filter(m => makineMusait(m) && !m.ortakIs && !(S.gun - (m.ortakSon || -9) < IB.BEKLEME_GUN) && makineUygunIs(m, o) && !makineyeGercekIs(m));
}
function ibEngel(o) {
  if (!ibBolunur(o)) return 'Bu iş türü bölünemez.';
  if (!o.makineId || !o.programli) return 'Önce ana makinede program bitmeli.';
  if (1 + ibOrtaklar(o).length >= IB.MAX_MAKINE) return 'En çok ' + IB.MAX_MAKINE + ' makineye bölünür.';
  if (ibKalanSaat(o) < IB.MIN_SAAT / 2) return 'Kalan iş küçük: bölmeye değmez.';
  if (!ibAdaylar(o).length) return 'Uygun boş makine yok.';
  return '';
}
// Kaç ek makine eklenmeli (kalan saat hedef süreye insin)
function ibGerekEk(o) {
  const var_ = 1 + ibOrtaklar(o).length;
  const toplam = ibKalanSaat(o) * var_;                    // tek makine eşdeğeri
  const hedef = Math.min(IB.MAX_MAKINE, Math.ceil(toplam / IB.HEDEF_SAAT));
  return Math.max(0, hedef - var_);
}
function ibBol(oid, sessiz) {
  const o = aktifSiparis(oid);
  if (!o) return 0;
  const e = ibEngel(o);
  if (e) { if (!sessiz) toast(e, 'uyari'); return 0; }
  let n = Math.min(ibAdaylar(o).length, IB.MAX_MAKINE - 1 - ibOrtaklar(o).length, sessiz ? ibGerekEk(o) : Math.max(1, ibGerekEk(o)));
  if (n <= 0) return 0;
  const ad = ibAdaylar(o).sort((a, b) => ibHiz(b) - ibHiz(a)).slice(0, n);
  const anaM = makineBul(o.makineId); if (anaM) anaM.ortakAna = o.id;
  for (const m of ad) {
    m.siparisId = o.id; m.ortakIs = o.id; m.ilerleme = 0;
    m.durSaat = IB.KOPYA_SAAT; m.durSebep = 'Program kopyalanıyor';
  }
  const ek = ad.length;
  bildir(o.parca + ' işi ' + (1 + ibOrtaklar(o).length) + ' makineye bölündü (+' + ek + ' makine). Program kopyalanıyor, her makine kendi partisini üretir; teslim birlikte.', 'bilgi', { sev: 0, popup: false });
  kaydet();
  return ek;
}
// Her saat: iş bitmiş / bırakılmış / başka iş bekleyen ortak makineleri serbest bırak
function ibTemizle() {
  for (const m of S.makineler) {                           // ana makine: iş teslim/duraklatma ortak makineden tetiklendiyse bağı kendisi çözülmemiş olabilir
    if (!m.ortakAna) continue;
    const o = aktifSiparis(m.ortakAna);
    if (o && !o.bitti && o.makineId === m.id && m.siparisId === o.id) continue;
    if (m.siparisId === m.ortakAna && (!o || o.makineId !== m.id)) { m.siparisId = null; m.ilerleme = 0; }
    m.ortakAna = null;
  }
  for (const m of S.makineler) {
    if (!m.ortakIs) continue;
    const o = aktifSiparis(m.ortakIs);
    const birak = !o || o.bitti || !o.makineId || m.siparisId !== o.id || makineyeGercekIs(m) || (o.seri && !seriUretimGerek(o));
    if (!birak) continue;
    if (m.siparisId === m.ortakIs) { m.siparisId = null; m.ilerleme = 0; }
    m.ortakIs = null; m.ortakSon = S.gun;                    // bırakılan makineye iki gün yeniden kopya yapılmaz (gidip gelme önlenir)
  }
}
function isBolSaat() {
  ibTemizle(); isAzSay();
  if (!ibOtoBolAcik() || !gunduzSorumlu()) return;
  const isler = S.siparisler.aktif.filter(o => ibBolunur(o) && o.makineId && o.programli && ibKalanSaat(o) >= IB.MIN_SAAT).sort((a, b) => ibKalanSaat(b) - ibKalanSaat(a));
  for (const o of isler) if (ibGerekEk(o) > 0 && !ibEngel(o)) ibBol(o.id, true);
}

// ---------------------------------------------------------------------
// Boş makineye otomatik iş alma
// ---------------------------------------------------------------------
function ibTeklifEngel(t) {   // kabul edilemeyen teklifler (kilitli, köprü/torna şartı, seri koşulu)
  return sertifikaKilitli(t) || t.turNot || kopruEngel(t) || tornaEngel(t) || !seriOtoKabul(t);
}
function otoIsAlSaat() {
  if (!ibOtoAlAcik() || !ibSatisVar() || S.iflas) return;
  if (S.siparisler.aktif.filter(x => !x.projeId && !x.paket && !seriHazirBekler(x)).length >= aktifLimit()) return;
  let bos = S.makineler.filter(m => makineMusait(m) && !m.ortakIs && !makineyeGercekIs(m));
  if (!bos.length) return;
  const gs = AYAR.mesaiBit - AYAR.mesaiBas, esik = ibKarEsik();
  let kabul = 0;
  for (let i = 0; i < 3 && bos.length; i++) {
    const kq = turKuyruk();
    const aday = S.siparisler.teklif.filter(t => {
      if (ibTeklifEngel(t) || t.acil || t.vade > IB.VADE_MAX) return false;
      if (typeof cekAgirEngel === 'function' && cekAgirEngel(t)) return false;
      if (teklifKar(t) < esik) return false;
      if (!kapOk(t)) return false;                                               // kapasiteyi aşma (teslim süresine göre boş makine-saati)
      const mk = bos.filter(m => makineUygunIs(m, t) && !kopruKucukEngel(m, t));       // köprülü boşken küçük iş almaz
      if (!mk.length) return false;
      const hiz = Math.max(...mk.map(ibHiz));
      const gun = t.adet * t.cycle / hiz / gs + 1;                              // program dahil tahmini makine günü
      return gun <= t.sure * IB.SURE_PAY;                                       // teslim yetişmeli
    }).sort((a, b) => teklifKar(b) - teklifKar(a))[0];
    if (!aday) break;
    const onceki = S.siparisler.aktif.length, kar = Math.round(teklifKar(aday));
    const mk = bos.filter(m => makineUygunIs(m, aday) && !kopruKucukEngel(m, aday)).sort((a, b) => ibHiz(b) - ibHiz(a))[0];
    siparisKabul(aday.id, true);
    if (S.siparisler.aktif.length === onceki) break;
    kabul++;
    bos = bos.filter(m => m !== mk);
    bildir('Otomatik iş alma: ' + aday.musteri + ' ' + aday.parca + ' (' + aday.adet + ' adet, ' + tl(aday.fiyat) + ', tahmini kâr %' + kar + ') boş ' + mk.ad + ' için kabul edildi.', 'iyi', { grup: 'otoal', tutar: aday.fiyat });
  }
  if (kabul) kaydet();
}

// ---------------------------------------------------------------------
// Boşta kalma sebebi (makine kartı): { ad, sinif } ya da null
// ---------------------------------------------------------------------
function bosSebep(m) {
  if (m.ortakIs) return null;
  if (!(robotMu(m) || personelBul(m.operatorId) || (geceAcikMi() && personelBul(m.geceOperatorId)))) return { ad: 'Boş: operatör yok', uzun: 'Boşta: makineye operatör atanmamış', sinif: 'uyari' };
  const bekle = gercekBekleyenIs().filter(o => makineUygunIs(m, o));
  if (bekle.length && !bekle[0].onayBekler && (camcilar().length || (S.sorumlu && S.kurallar && S.kurallar.programSorumlu)) && !camciSec()) return { ad: 'CAM yetişmiyor · ' + bekle.length + ' iş', uzun: 'Program bekliyor: CAM yetişmiyor (sırada ' + bekle.length + ' iş)', sinif: 'uyari' };
  const ust = bosSebepUst(m, bekle); if (ust) return ust;
  if (bekle.length) return { ad: 'Boş: iş sırada', uzun: 'Boşta: ' + bekle.length + ' uygun iş sırada, ' + (bekle[0].onayBekler ? 'program onayını bekliyor' : 'atama bekliyor'), sinif: 'bekle' };
  const tk = S.siparisler.teklif.filter(t => !sertifikaKilitli(t) && makineUygunIs(m, t));
  if (tk.length) return { ad: 'Boş: ' + tk.length + ' teklif var', uzun: 'Boşta: ' + tk.length + ' uygun teklif var, kabul edilmemiş', sinif: 'uyari' };
  const hep = gercekBekleyenIs().length + S.siparisler.teklif.filter(t => !sertifikaKilitli(t)).length;
  if (hep) return { ad: 'Boş: iş uymuyor', uzun: 'Boşta: mevcut iş ve teklifler bu makineye uymuyor (' + isTurAdi(makineTur(m)) + ')', sinif: 'uyari' };
  return { ad: 'Boş: teklif yok', uzun: 'Boşta: şu an uygun teklif yok', sinif: 'uyari' };
}
// 5 eksen / 3+2 / köprülü tezgâh boşsa nedeni (makine kartı): kural, kâr eşiği, rezerv ya da iş türü
function bosSebepUst(m, bekle) {
  const tur = makineTur(m);
  if (tur !== 'eks5' && tur !== 'eks32' && tur !== 'kopru') return null;
  const ad = isTurAdi(tur);
  if (bekle.length) {
    if (tur === 'kopru' && bekle.every(o => kopruKucukEngel(m, o))) return { ad: 'Boş: köprülü büyük işe ayrıldı', uzun: 'Boşta: köprülü yalnız büyük parça alır; ' + bekle.length + ' küçük iş normal/5 eksen doluysa gelir', sinif: 'bekle' };
    if (bekle.every(o => !ustKazancli(m, o))) return { ad: 'Boş: sıradaki iş kârsız', uzun: 'Boşta: ' + bekle.length + ' iş burada yapılırsa kâr eşiğinin altında kalıyor', sinif: 'bekle' };
    return null;
  }
  const tk = S.siparisler.teklif.filter(t => !sertifikaKilitli(t) && makineUygunIs(m, t));
  if (!tk.length) return null;
  const tam = tk.some(t => isTur(t) === tur);
  const dolu = tk.filter(t => !kapUygun(t).ok);
  if (dolu.length && (tur === 'eks5' || tur === 'eks32') && kapRezerv(tur) > 0) {
    const eski = KAP_REZERV_SIFIR; KAP_REZERV_SIFIR = true;
    let kurtar = 0; try { kurtar = dolu.filter(t => kapUygun(t).ok).length; } finally { KAP_REZERV_SIFIR = eski; }
    if (kurtar) return { ad: 'Boş: %30 rezerve takıldı', uzun: 'Boşta: ' + kurtar + ' teklif, ' + ad + ' %30 rezervine takılıyor (sırada ' + ad + ' işi var)', sinif: 'uyari' };
  }
  if (!tam && tur !== 'kopru') return { ad: 'Boş: ' + ad + ' işi yok', uzun: 'Boşta: ' + ad + ' işi yok; ' + tk.length + ' sıradan teklif kabul edilirse buraya gelir', sinif: 'uyari' };
  if (tur === 'kopru' && !tam) return { ad: 'Boş: büyük iş yok', uzun: 'Boşta: büyük parça (dev kalıp) işi yok; küçük işler normal tezgâha gider', sinif: 'bekle' };
  // Uygun teklifler var ama alınmadı: en ilerleyen tekliften nedeni bul (otomatik iş alma süzgeci sırasıyla)
  const esik = ibKarEsik(), gs = AYAR.mesaiBit - AYAR.mesaiBas;
  let en = 0;
  for (const t of tk) {
    let d = 0;
    if (ibTeklifEngel(t)) d = 0; else if (t.acil || t.vade > IB.VADE_MAX) d = 1; else if (typeof cekAgirEngel === 'function' && cekAgirEngel(t)) d = 2; else if (teklifKar(t) < esik) d = 3;
    else if (!kapOk(t)) d = 4; else if (t.adet * t.cycle / ibHiz(m) / gs + 1 > t.sure * IB.SURE_PAY) d = 5; else d = 6;
    if (d > en) en = d;
  }
  const N = ['Boş: teklifler kilitli/engelli', 'Boş: teklifler acil/uzun vadeli', 'Boş: çek vadesi ağır', 'Boş: kâr eşiğin altında', 'Boş: kapasite dolu görünüyor', 'Boş: teslim süresi yetmiyor'];
  const U = ['sertifika/köprülü/seri koşulu var', 'acil ya da vadesi ' + IB.VADE_MAX + ' günden uzun', 'bekleyen çek çok', 'kârı %' + esik + ' eşiğinin altında', 'kapasite dolu görünüyor', 'teslim süresi yetişmiyor'];
  if (en < 6) return { ad: N[en], uzun: 'Boşta: ' + tk.length + ' ' + ad + ' uyumlu teklif var, ' + U[en], sinif: 'uyari' };
  if (!ibOtoAlAcik() || !ibSatisVar()) return { ad: 'Boş: oto iş alma kapalı', uzun: 'Boşta: ' + tk.length + ' teklif alınabilir; oto iş alma kapalı, sen kabul et', sinif: 'uyari' };
  return null;
}
const isTurAdi = t => (typeof TUR_AD !== 'undefined' && TUR_AD[t]) || t;

// ---------------------------------------------------------------------
// Arayüz parçaları ve eylemler
// ---------------------------------------------------------------------
function ibKartEk(o) {
  if (!ibBolunur(o)) return '';
  const ort = ibOrtaklar(o);
  let h = '';
  if (ort.length) h += '<div class="alt">Bölünmüş iş: ' + (o.makineId ? makineBul(o.makineId).ad : '') + ', ' + ort.map(m => m.ad).join(', ') + ' birlikte üretiyor.</div>';
  if (o.makineId && o.programli && !o.seri) {
    const e = ibEngel(o);
    if (!e) h += '<div class="butonlar"><button class="btn kucuk" data-act="isbol" data-id="' + o.id + '">Böl · ' + ibAdaylar(o).length + ' boş makine</button></div>';
  } else if (o.makineId && o.programli && o.seri && !ibEngel(o)) {
    h += '<div class="butonlar"><button class="btn kucuk" data-act="isbol" data-id="' + o.id + '">Böl · ' + ibAdaylar(o).length + ' boş makine</button></div>';
  }
  return h;
}
function ibOfisSatiri() {
  const s = ibSatisVar();
  return '<div class="alt-baslik">Boş makineye otomatik iş al</div>' +
    '<div class="satir"><span>Durum</span><b class="' + (ibOtoAlAcik() && s ? 'iyi' : '') + '">' + (ibOtoAlAcik() ? (s ? 'Açık' : 'Açık (satış uzmanı / sorumlu yok)') : 'Kapalı') + '</b></div>' +
    '<div class="satir" style="flex-wrap:wrap"><span>En düşük tahmini kâr</span><span>' + [15, 25, 35].map(v => '<button class="btn kucuk ' + (ibKarEsik() === v ? 'birincil' : '') + '" data-act="otokar" data-v="' + v + '">%' + v + '</button>').join(' ') + '</span></div>' +
    (![15, 25, 35].includes(ibKarEsik()) ? '<div class="alt">Şu an %' + ibKarEsik() + ' (eski ayar); yukarıdan birini seç.</div>' : '') +
    '<div class="alt">Yalnız boş makineye uyan, teslimi yetişecek, kapasiteyi aşmayan, ' + IB.VADE_MAX + ' güne kadar vadeli ve acil olmayan işleri alır; kabul edilenler bildirim olarak gelir.</div>' +
    '<div class="butonlar"><button class="btn ' + (ibOtoAlAcik() ? 'tehlike' : 'birincil') + '" data-act="otoal">' + (ibOtoAlAcik() ? 'Otomatik iş almayı kapat' : 'Otomatik iş almayı aç') + '</button></div>' +
    '<div class="satir"><span>Sorumlu varken işleri otomatik böl</span><b class="' + (ibOtoBolAcik() ? 'iyi' : '') + '">' + (ibOtoBolAcik() ? 'Açık' : 'Kapalı') + '</b></div>' +
    '<div class="butonlar"><button class="btn" data-act="otobol">' + (ibOtoBolAcik() ? 'Otomatik bölmeyi kapat' : 'Otomatik bölmeyi aç') + '</button></div>';
}
// ---------------------------------------------------------------------
// "İş az geliyor" teşhisi ve öneri kartı (Ofis üstü)
// Son 7 günde (tesis başına): mesai makine-saatinin %70'inden azı çalışıyor VE boş makine-saatlerinin yarıdan fazlasında
// boş makineye uyan teklif sayısı boş makine sayısından az.
// ---------------------------------------------------------------------
const IS_AZ = { GUN: 7, DOLULUK: 0.7, AZ_PAY: 0.5, MIN_MAKINE: 4 };
const isAzAnahtar = () => (typeof SUBE_CUR !== 'undefined' && SUBE_CUR) || 'ana';
function isAzKayit() { S.isAz = S.isAz || {}; return S.isAz[isAzAnahtar()] || (S.isAz[isAzAnahtar()] = { gun: [], bugun: { mh: 0, c: 0, bos: 0, az: 0 } }); }
function isAzSay() {
  const mk = S.makineler.filter(m => !m.atRezerve && S.gun >= m.kurulumGunu);
  if (mk.length < IS_AZ.MIN_MAKINE || haftaSonuMu()) return;
  const K = isAzKayit().bugun, bos = mk.filter(m => makineDurum(m).k === 'bos' && (robotMu(m) || personelBul(m.operatorId)));
  K.mh += mk.length; K.c += mk.filter(m => makineDurum(m).k === 'calisiyor').length;
  if (bos.length) {
    const tk = S.siparisler.teklif.filter(t => !sertifikaKilitli(t) && bos.some(m => makineUygunIs(m, t))).length;
    K.bos += bos.length; if (tk < bos.length) K.az += bos.length;
  }
}
function isAzGunluk() {
  const R = isAzKayit();
  if (R.bugun.mh) R.gun.push(Object.assign({ d: S.gun }, R.bugun));
  R.bugun = { mh: 0, c: 0, bos: 0, az: 0 };
  if (R.gun.length > IS_AZ.GUN) R.gun.shift();
}
function isAzDurum() {
  const R = isAzKayit(), T = R.gun.reduce((t, x) => ({ mh: t.mh + x.mh, c: t.c + x.c, bos: t.bos + x.bos, az: t.az + x.az }), { mh: 0, c: 0, bos: 0, az: 0 });
  if (R.gun.length < IS_AZ.GUN || !T.mh) return null;
  const dol = T.c / T.mh, azPay = T.bos ? T.az / T.bos : 0;
  return { dol, azPay, az: dol < IS_AZ.DOLULUK && azPay > IS_AZ.AZ_PAY };
}
function isAzKarti() {
  const d = isAzDurum();
  if (!d || !d.az) return '';
  const oner = [];
  const ofisVar = ofisKurulu(), sv = ofisVar ? ofisSeviye('satis') : 0;
  if (!ofisVar) oner.push(['dept', 'Ofis kur, satış uzmanı al', 'Satış uzmanı günlük ek teklif ve daha büyük sipariş getirir.']);
  else if (!sv) oner.push(['dept', 'Satış uzmanı al', 'Her gün ek teklif gelir, siparişler büyür, pazarlık kolaylaşır (Ofis > Departmanlar > Satış).']);
  else if (sv < 5) oner.push(['dept', 'Satış uzmanını geliştir', 'Şu an seviye ' + sv + '/5: seviye arttıkça günlük ek teklif ve sektör müşteri ağları açılır.']);
  if (ofisVar && S.sanayi && typeof ofisDepAc === 'function') {
    const dt = S.ofis.dep && S.ofis.dep.disticaret;
    if (!dt || !dt.acik) oner.push(['dept', 'İhracat aç', 'Dış ticaret departmanı euro ödemeli ihracat siparişleri getirir (kur ve nakliye riski var).']);
    else if (!ofisUzman('disticaret')) oner.push(['dept', 'Dış ticaret uzmanı al', 'Departman açık ama uzman yok: ihracat siparişleri için uzman gerekir.']);
  } else if (ofisVar && !S.sanayi) oner.push(['dept', 'İhracat (Sanayi Sitesi\'nde)', 'Dış ticaret departmanı Sanayi Sitesi\'ne geçince açılır.']);
  if (typeof osbAktif === 'function' && osbAktif()) oner.push(['siparis', 'Ana sanayi sözleşmesi', 'OSB\'de otomotiv, beyaz eşya ve raylı sistem firmalarının yıllık seri sözleşmeleri: Siparişler > Teklifler\'de "ana sanayi" teklifini ara (sıkı teslim, kalite şartı).']);
  { const fu = typeof fuarSonraki === 'function' && fuarMusait() ? fuarSonraki() : null;
    if (fu && fu.gun - S.gun <= FUAR_ONCE && !fuarS().kat[fu.gun]) oner.push(['siparis', 'Fuara katıl', fu.ad + ' ' + (fu.gun - S.gun) + ' gün sonra: ziyaretçi ücretsiz, stant ücretli; fuardan sonra 60-90 gün daha çok teklif gelir (Siparişler > Teklifler).']);
    else if (fu && !(fuarEtki() > 0)) oner.push(['siparis', 'Fuara hazırlan', fu.ad + ' ' + (fu.gun - S.gun) + ' gün sonra; kayıt ' + Math.max(0, fu.gun - FUAR_ONCE - S.gun) + ' gün sonra açılır.']); }
  if (S.at && S.at.tamam && typeof atFuarEngeli === 'function' && !atFuarEngeli()) oner.push(['anadolu', 'Tezgâh fuarına katıl', 'Anadolu tezgâh üreticisi fuarı (ayrı fuar): Avrupa siparişi ve marka itibarı (Ofis > ' + AT_ADI + ').']);
  const kd = typeof kdPuan === 'function' && typeof kdAktif === 'function' && kdAktif() ? ' · kalite puanı ' + Math.round(kdPuan()) : '';
  oner.push(['kalite', 'İtibar ve kalite puanını artır', 'İtibar ' + Math.round(S.itibar) + kd + ': yüksek itibar ve kalite puanı daha çok teklif ve daha iyi fiyat getirir (Ofis > Kalite).']);
  return '<div class="kart bolum-ofis"><div class="kart-ust"><div><h3>İş az geliyor</h3><div class="alt kotu">Son 7 günde makine doluluğu %' + Math.round(d.dol * 100) + '; boş makinelerin %' + Math.round(d.azPay * 100) + '\'i uygun teklif bulamadı.</div></div><span class="et uyari">Satış önerisi</span></div>' +
    oner.map((x, i) => '<div class="satir" style="flex-wrap:wrap"><span>' + (i + 1) + ') ' + x[1] + '<br><small style="color:var(--yazi2)">' + x[2] + '</small></span><button class="btn kucuk birincil" data-act="azgit" data-k="' + x[0] + '">Git</button></div>').join('') + '</div>';
}
const IB_EYLEM = {
  azgit: d => { UI.modal = null; if (d.k === 'siparis') { UI.sekme = 'siparis'; UI.siparisSekme = 'teklif'; UI.secili = null; } else { UI.sekme = 'ofis'; UI.secili = null; S.ayarlar.akor = S.ayarlar.akor || {}; S.ayarlar.akor['ofis.' + d.k] = true; } },
  isbol: d => { ibBol(+d.id, false); },
  otoal: () => { ibAyar().otoIsAl = !ibOtoAlAcik(); kaydet(); },
  otobol: () => { ibAyar().otoBol = !ibOtoBolAcik(); kaydet(); },
  otokar: d => { ibAyar().otoKar = sinirla(+d.v, 0, 60); kaydet(); }
};
