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
  ibTemizle();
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
  if (S.saat !== AYAR.mesaiBas && S.saat !== 12) return;        // günde iki kez: açılışta ve öğle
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
      const T = turSecim(t, kq);
      if (kq[T] !== undefined && kq[T] >= TUR_KUYRUK_GUN) return false;          // kapasiteyi aşma
      const mk = bos.filter(m => makineUygunIs(m, t));
      if (!mk.length) return false;
      const hiz = Math.max(...mk.map(ibHiz));
      const gun = t.adet * t.cycle / hiz / gs + 1;                              // program dahil tahmini makine günü
      return gun <= t.sure * IB.SURE_PAY;                                       // teslim yetişmeli
    }).sort((a, b) => teklifKar(b) - teklifKar(a))[0];
    if (!aday) break;
    const onceki = S.siparisler.aktif.length, kar = Math.round(teklifKar(aday));
    const mk = bos.filter(m => makineUygunIs(m, aday)).sort((a, b) => ibHiz(b) - ibHiz(a))[0];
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
  if (bekle.length) return { ad: 'Boş: iş sırada', uzun: 'Boşta: ' + bekle.length + ' uygun iş sırada, ' + (bekle[0].onayBekler ? 'program onayını bekliyor' : 'atama bekliyor'), sinif: 'bekle' };
  const tk = S.siparisler.teklif.filter(t => !sertifikaKilitli(t) && makineUygunIs(m, t));
  if (tk.length) return { ad: 'Boş: ' + tk.length + ' teklif var', uzun: 'Boşta: ' + tk.length + ' uygun teklif var, kabul edilmemiş', sinif: 'uyari' };
  const hep = gercekBekleyenIs().length + S.siparisler.teklif.filter(t => !sertifikaKilitli(t)).length;
  if (hep) return { ad: 'Boş: iş uymuyor', uzun: 'Boşta: mevcut iş ve teklifler bu makineye uymuyor (' + isTurAdi(makineTur(m)) + ')', sinif: 'uyari' };
  return { ad: 'Boş: teklif yok', uzun: 'Boşta: şu an uygun teklif yok', sinif: 'uyari' };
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
    '<div class="satir"><span>En düşük tahmini kâr</span><span><button class="btn kucuk" data-act="otokar" data-d="-1">-</button> %' + ibKarEsik() + ' <button class="btn kucuk" data-act="otokar" data-d="1">+</button></span></div>' +
    '<div class="alt">Yalnız boş makineye uyan, teslimi yetişecek, kapasiteyi aşmayan, ' + IB.VADE_MAX + ' güne kadar vadeli ve acil olmayan işleri alır; kabul edilenler bildirim olarak gelir.</div>' +
    '<div class="butonlar"><button class="btn ' + (ibOtoAlAcik() ? 'tehlike' : 'birincil') + '" data-act="otoal">' + (ibOtoAlAcik() ? 'Otomatik iş almayı kapat' : 'Otomatik iş almayı aç') + '</button></div>' +
    '<div class="satir"><span>Sorumlu varken işleri otomatik böl</span><b class="' + (ibOtoBolAcik() ? 'iyi' : '') + '">' + (ibOtoBolAcik() ? 'Açık' : 'Kapalı') + '</b></div>' +
    '<div class="butonlar"><button class="btn" data-act="otobol">' + (ibOtoBolAcik() ? 'Otomatik bölmeyi kapat' : 'Otomatik bölmeyi aç') + '</button></div>';
}
const IB_EYLEM = {
  isbol: d => { ibBol(+d.id, false); },
  otoal: () => { ibAyar().otoIsAl = !ibOtoAlAcik(); kaydet(); },
  otobol: () => { ibAyar().otoBol = !ibOtoBolAcik(); kaydet(); },
  otokar: d => { ibAyar().otoKar = sinirla(ibKarEsik() + (+d.d) * IB.KAR_ADIM, 0, 60); kaydet(); }
};
