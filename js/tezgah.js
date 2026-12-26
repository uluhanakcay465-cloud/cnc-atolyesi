'use strict';
/* =====================================================================
   tezgah.js — Anadolu Tezgâh sonrası: "Tezgâh üreticisi" bölümü
   Bayi ağı (şehir şehir), yedek parça geliri, ihracat bölgeleri (Ortadoğu, Balkanlar, Avrupa),
   yeni model zinciri (3 eksen -> köprülü -> 3+2 -> 5 eksen; her biri AR-GE ister), ilk tezgâhın müzeye girmesi.
   Durum S.at içinde tembel alanlar: bayi {id: gün}, bolge {id: gün}, yedekToplam, muzeIlk
   ===================================================================== */
const TZ = { BAYI_UCRET: 350000, BAYI_ARTIS: 0.1, BAYI_GIDER: 20000, YEDEK_AYLIK: 900, YEDEK_BAYI: 0.15, YEDEK_OMUR: 1800 };
const TZ_BAYILER = {
  istanbul: 'İstanbul', ankara: 'Ankara', izmir: 'İzmir', bursa: 'Bursa', konya: 'Konya',
  kayseri: 'Kayseri', gaziantep: 'Gaziantep', samsun: 'Samsun', adana: 'Adana', trabzon: 'Trabzon'
};
const TZ_BOLGELER = {
  ortadogu: { ad: 'Ortadoğu', ucret: 300000, carpan: 1.0, sik: 0.035, yerler: ['Erbil', 'Bağdat', 'Dubai', 'Basra'], firmalar: ['Al Rafidain Industries', 'Gulf Machining Co.', 'Zagros Metalworks'] },
  balkan:   { ad: 'Balkanlar', ucret: 250000, carpan: 1.05, sik: 0.035, yerler: ['Sofya', 'Belgrad', 'Üsküp', 'Bükreş'], firmalar: ['Balkan Metal d.o.o.', 'Dunav Masini', 'Carpati Prelucrari'] },
  avrupa:   { ad: 'Avrupa bayi ağı', ucret: 700000, carpan: 1.15, sik: 0.04, belge: 'iso9001', fuar: true, yerler: ['Stuttgart', 'Torino', 'Lyon', 'Eindhoven'], firmalar: ['Kessler Fertigung', 'Ferrero Meccanica', 'Moulin Usinage', 'Van Rijn Techniek'] }
};
// Model zinciri: 3 eksen (AT-1000) -> köprülü -> 3+2 -> 5 eksen
Object.assign(AT_MODELLER, {
  atkopru: { ad: 'AT-K Köprülü', uzun: 'Anadolu Tezgâh AT-K Köprülü', maliyet: 120000, fiyat: 190000, arge: 'atkopru', aciklama: 'Büyük parçalar için köprülü işleme merkezi' }
});
ARGE_ARASTIRMALAR.atkopru = { dal: 'kendi', ad: 'AT-K (köprülü model)', ucret: 600000, sure: 70, on: ['at1000'], at: true, etki: 'Yeni model: Anadolu Tezgâh AT-K Köprülü üretilebilir.' };
ARGE_ARASTIRMALAR.at32.on = ['at1000'];
ARGE_ARASTIRMALAR.at5x.on = ['at32', 'atkopru', 'titresim'];

const atBayiS = () => (at2S().bayi || (at2S().bayi = {}));
const atBolgeS = () => (at2S().bolge || (at2S().bolge = {}));
const atBayiSay = () => (S.at && S.at.bayi ? Object.keys(S.at.bayi).length : 0);
const atBolgeSay = () => (S.at && S.at.bolge ? Object.keys(S.at.bolge).length : 0);
const atBayiCarpan = () => (1 + 0.12 * atBayiSay()) * harcSatisCarpan();
const atBayiUcret = () => Math.round(TZ.BAYI_UCRET * (1 + TZ.BAYI_ARTIS * atBayiSay()) / 10000) * 10000;
const tezgahGider = () => (S && S.at && S.at.tamam && !subedeMi()) ? atBayiSay() * TZ.BAYI_GIDER : 0;
const atYeniModelSay = () => ['atkopru', 'at32', 'at5x', 'at1000'].filter(atModelAcik).length;

function atBayiEngel(id) {
  const A = at2S();
  if (!A.tamam) return 'Önce ilk tezgâhı yap';
  if (A.bayi && A.bayi[id]) return 'Açık';
  if (atBayiSay() >= Object.keys(TZ_BAYILER).length) return 'Tamam';
  if (S.para < atBayiUcret()) return 'Ücret ' + tl(atBayiUcret());
  return '';
}
function atBayiKur(id) {
  const e = atBayiEngel(id); if (e) { toast(e, 'uyari'); return; }
  const u = atBayiUcret();
  paraEkle(-u); atBayiS()[id] = S.gun;
  A_ibare();
  bildir(TZ_BAYILER[id] + ' bayisi açıldı (' + tl(u) + '). Bayi başına sipariş sıklığı artar, yedek parça geliri büyür; aylık gider ' + tl(TZ.BAYI_GIDER) + '.', 'iyi', { sev: 1 });
  kaydet();
}
function A_ibare() { try { at2S().markaIt = sinirla(at2S().markaIt + 0.8, 0, 100); } catch (e) { } }
function atBolgeEngel(id) {
  const A = at2S(), b = TZ_BOLGELER[id];
  if (!A.tamam) return 'Önce ilk tezgâhı yap';
  if (A.bolge && A.bolge[id]) return 'Açık';
  if (!ofisUzman('disticaret')) return 'Dış ticaret uzmanı gerekir';
  if (b.belge && !(S.kalite && typeof belgeGecerli === 'function' && belgeGecerli(b.belge))) return 'ISO 9001 gerekir';
  if (b.fuar && !(A.fuar && A.fuar.son > 0)) return 'Önce bir fuara katıl';
  if (S.para < b.ucret) return 'Ücret ' + tl(b.ucret);
  return '';
}
function atBolgeAc(id) {
  const e = atBolgeEngel(id); if (e) { toast(e, 'uyari'); return; }
  paraEkle(-TZ_BOLGELER[id].ucret); atBolgeS()[id] = S.gun;
  bildir(TZ_BOLGELER[id].ad + ' pazarı açıldı. Bu bölgeden euro fiyatlı tezgâh siparişleri gelecek.', 'iyi', { sev: 1 });
  kaydet();
}
function atBolgeSiparis(id) {
  const A = at2S(), b = TZ_BOLGELER[id];
  const once = A.siparis.length;
  atSiparisUret(true);
  if (A.siparis.length <= once) return;
  const o = A.siparis[A.siparis.length - 1];
  o.firma = sec(b.firmalar); o.yer = sec(b.yerler); o.euro = Math.round(o.euro * b.carpan / 10) * 10; o.bolge = id; o.bitis += 15;
}
function atYedekParcaAylik() {
  const A = at2S();
  const taban = A.satilan.filter(x => S.gun - x.gun < TZ.YEDEK_OMUR).length;
  const g = Math.round(taban * TZ.YEDEK_AYLIK * (1 + TZ.YEDEK_BAYI * atBayiSay()) / 100) * 100;
  if (g <= 0) return;
  paraEkle(g); ofisGelir('cnc', g);
  A.yedekToplam = (A.yedekToplam || 0) + g; A.yedekAy = g;
}
// İlk Anadolu Tezgâh müzeye girer (babanın VM-600'ünün yanına)
function atIlkTezgahMuze() {
  const A = at2S();
  if (A.muzeIlk) return;
  const ml = Object.keys(A.stok).filter(m => A.stok[m].iyi > 0);
  if (!ml.length) return;
  A.stok[ml[0]].iyi--; A.muzeIlk = { gun: S.gun, model: ml[0] };
  S.itibar = sinirla(S.itibar + 1, 0, 100);
  S.personel.forEach(p => { p.sadakat = sinirla((p.sadakat || 0) + 3, 0, 100); });
  bildir('Hamza Usta tezgâhın etiketine ilk Anadolu Tezgâh\'ın seri numarasını kazıdı: 001. Satmadın; babanın VM-600\'ünün yanına, müze köşesine koydun. Levhada tek satır var: "Babamın tezgâhından, bizim ellerimizden."', 'iyi', { sev: 2, onemli: true, git: { sekme: 'ofis' } });
  kaydet();
}
function tezgahGunluk() {
  if (subedeMi()) return;
  const A = at2S();
  if (!A.tamam) return;
  atIlkTezgahMuze();
  if (S.gun % 30 === 0) atYedekParcaAylik();
  for (const id of Object.keys(A.bolge || {})) {
    if (A.siparis.filter(o => o.ab).length >= 3 + atBolgeSay()) break;
    if (sansli(TZ_BOLGELER[id].sik * (0.6 + A.markaIt / 150))) atBolgeSiparis(id);
  }
}
function tezgahKarti() {
  const A = at2S();
  let h = '<div class="alt">Ürettiğin tezgâhları atölyelere ve fabrikalara sat; bayi ağı kur, yedek parça ve servis geliri kazan, yeni pazarlara aç. Her yeni model AR-GE ister.</div>';
  h += '<div class="satir"><span>Yedek parça geliri (aylık)</span><b>' + tl(A.yedekAy || 0) + '</b></div><div class="satir"><span>Toplam yedek parça</span><b>' + tl(A.yedekToplam || 0) + '</b></div>';
  h += '<div class="alt-baslik">Model zinciri</div>' + ['vm600yn', 'at1000', 'atkopru', 'at32', 'at5x'].map(id => '<div class="satir"><span>' + (atModelAcik(id) ? '✓ ' : '○ ') + AT_MODELLER[id].ad + '</span><b style="font-size:11px">' + (atModelAcik(id) ? 'Üretilebilir' : (id === 'vm600yn' ? '' : 'AR-GE: ' + ARGE_ARASTIRMALAR[AT_MODELLER[id].arge].ad)) + '</b></div>').join('');
  h += '<div class="alt-baslik">İhracat bölgeleri</div>';
  for (const id of Object.keys(TZ_BOLGELER)) {
    const b = TZ_BOLGELER[id], e = atBolgeEngel(id), acik = A.bolge && A.bolge[id];
    h += '<div class="satir"><span>' + b.ad + '</span>' + (acik ? '<b class="iyi">Açık</b>' : '<button class="btn kucuk ' + (e ? 'pasif' : 'birincil') + '" data-act="tzbolge" data-b="' + id + '">' + (e || 'Aç · ' + tlKisa(b.ucret)) + '</button>') + '</div>';
  }
  h += '<div class="alt-baslik">Bayi ağı (' + atBayiSay() + '/' + Object.keys(TZ_BAYILER).length + ')</div><div class="alt">Her bayi sipariş sıklığını %12 artırır. Aylık gider ' + tl(TZ.BAYI_GIDER) + '/bayi. Sonraki bayi ' + tl(atBayiUcret()) + '.</div>';
  for (const id of Object.keys(TZ_BAYILER)) {
    const e = atBayiEngel(id), acik = A.bayi && A.bayi[id];
    h += '<div class="satir"><span>' + TZ_BAYILER[id] + '</span>' + (acik ? '<b class="iyi">Açık</b>' : '<button class="btn kucuk ' + (e ? 'pasif' : 'birincil') + '" data-act="tzbayi" data-b="' + id + '">' + (e ? (e.length > 22 ? 'Kapalı' : e) : 'Aç') + '</button>') + '</div>';
  }
  if (A.muzeIlk) h += '<div class="alt-baslik">Müze</div><div class="alt">İlk Anadolu Tezgâh (seri no 001, ' + AT_MODELLER[A.muzeIlk.model].ad + ') babanın tezgâhının yanında sergileniyor.</div>';
  return h;
}
const TEZGAH_EYLEM = {
  tzbayi: d => { atBayiKur(d.b); },
  tzbolge: d => { atBolgeAc(d.b); }
};
